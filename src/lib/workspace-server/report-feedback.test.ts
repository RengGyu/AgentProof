import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createTenantAuthSessionForMember, createTenantAuthSessionForMobileMember, clearTenantAuthSessionsForTests, MOBILE_AUTH_SESSION_COOKIE } from "@/lib/tenant-auth";
import { isPurposeReview } from "@/lib/purpose-summary";
import { reportFeedbackReview } from "@/lib/test-support/report-feedback-fixture";

const tenant = "tenant_a", member = "github:1";
const stored = new Map<string, unknown>();
vi.mock("@/lib/server-report-store", async original => ({
  ...await original<typeof import("@/lib/server-report-store")>(),
  getSavedReport: vi.fn(async (id: string, access: { tenantId?: string }) => {
    const saved = stored.get(id) as { tenantId: string } | undefined;
    return saved && saved.tenantId === access.tenantId ? saved : null;
  })
}));
import { POST as web } from "@/app/api/dashboard/report-feedback/route";
import { POST as native } from "@/app/api/mobile/report-feedback/route";

let sessions: Array<Record<string, unknown>>, cookie: string, otherCookie: string, rpc: Array<Record<string, unknown>>, reply: () => Response;
const review = reportFeedbackReview();
const row = review.clauses[0].clauseId;
const valid = { reportId: "report_1", rowId: row, shownVerdict: "supports", category: "verdict_wrong", memo: "The limit is 10, not 20." };
const post = (body: unknown = valid, headers: Record<string, string> = {}) => web(new Request("http://localhost/api/dashboard/report-feedback", {
  method: "POST", headers: { cookie, origin: "http://localhost", ...headers }, body: typeof body === "string" ? body : JSON.stringify(body)
}));

beforeEach(async () => {
  stored.clear(); sessions = []; rpc = []; reply = () => Response.json("saved");
  stored.set("report_1", { id: "report_1", tenantId: tenant, availability: "available", report: { purposeReview: review, secretSource: "const hidden = 1" } });
  stored.set("report_2", { id: "report_2", tenantId: "tenant_b", availability: "available", report: { purposeReview: review } });
  for (const name of ["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY", "AGENTPROOF_ONBOARDING_SUPABASE_URL", "AGENTPROOF_ONBOARDING_SUPABASE_SERVICE_ROLE_KEY"]) vi.stubEnv(name, "");
  vi.stubEnv("AGENTPROOF_TENANT_AUTH_ALLOW_MEMORY", "true");
  vi.stubEnv("AGENTPROOF_CONTROL_PLANE_SUPABASE_URL", "https://store.invalid");
  vi.stubEnv("AGENTPROOF_CONTROL_PLANE_SUPABASE_SERVICE_ROLE_KEY", "test-key");
  vi.stubEnv("AGENTPROOF_TENANT_ACCOUNTS_SUPABASE_URL", "https://store.invalid");
  vi.stubEnv("AGENTPROOF_TENANT_ACCOUNTS_SUPABASE_SERVICE_ROLE_KEY", "test-key");
  vi.stubGlobal("fetch", vi.fn(async (input: string, init?: RequestInit) => {
    const url = new URL(String(input)), tenantId = url.searchParams.get("tenant_id")?.slice(3);
    if (url.pathname.endsWith("/agentproof_tenants")) return Response.json([{ tenant_id: tenantId, name: "Fixture", status: "active", plan: "beta" }]);
    if (url.pathname.endsWith("/agentproof_tenant_members")) return Response.json([{ tenant_id: tenantId, member_id: member, role: "owner", status: "active" }]);
    if (url.pathname.endsWith("/agentproof_tenant_auth_sessions")) {
      if (init?.method === "POST") { sessions.push(JSON.parse(String(init.body))); return Response.json({}, { status: 201 }); }
      return Response.json(sessions.filter(item => `eq.${item.token_hash}` === url.searchParams.get("token_hash")));
    }
    expect(url.href).toBe("https://store.invalid/rest/v1/rpc/agentproof_record_report_feedback");
    rpc.push(JSON.parse(String(init?.body)));
    return reply();
  }));
  cookie = (await createTenantAuthSessionForMember({ tenantId: tenant, memberId: member })).sessionCookie;
  otherCookie = (await createTenantAuthSessionForMember({ tenantId: "tenant_b", memberId: member })).sessionCookie;
});
afterEach(() => { clearTenantAuthSessionsForTests(); vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

it("stores only the IDs, the shown verdict, the choice, the memo and the account", async () => {
  expect(isPurposeReview(review)).toBe(true);
  expect((await post()).status).toBe(200);
  expect(rpc).toEqual([{ p_tenant: tenant, p_member: member, p_report: "report_1", p_row: row, p_verdict: "supports", p_category: "verdict_wrong", p_memo: "The limit is 10, not 20." }]);
  expect(JSON.stringify(rpc)).not.toContain("hidden");
});
it("accepts every category without a memo and treats a blank memo as none", async () => {
  for (const category of ["verdict_wrong", "explanation_wrong", "missing", "other"]) expect((await post({ ...valid, category, memo: "  \n " })).status).toBe(200);
  expect(rpc.map(item => [item.p_category, item.p_memo])).toEqual([["verdict_wrong", null], ["explanation_wrong", null], ["missing", null], ["other", null]]);
});
it("accepts 500 characters, rejects 501, and masks a credential before storing", async () => {
  expect((await post({ ...valid, memo: "가".repeat(500) })).status).toBe(200);
  expect((await post({ ...valid, memo: "가".repeat(501) })).status).toBe(400);
  const token = "ghp_" + "a1B2".repeat(9);
  expect((await post({ ...valid, memo: `token ${token} \u0000end` })).status).toBe(200);
  expect(rpc).toHaveLength(2);
  expect(String(rpc[1].p_memo)).not.toContain(token);
  expect(String(rpc[1].p_memo)).not.toContain("\u0000");
  expect([...String(rpc[1].p_memo)].length).toBeLessThanOrEqual(500);
});
it("rejects malformed bodies and unknown fields before storage", async () => {
  for (const body of ["not json", "[]", "null", { ...valid, category: "spam" }, { ...valid, shownVerdict: "fit" }, { ...valid, rowId: "" }, { ...valid, reportId: 5 }, { ...valid, memo: 5 }, { ...valid, code: "const a = 1" }, { ...valid, memo: "x".repeat(9000) }]) {
    expect((await post(body)).status).toBe(400);
  }
  expect(rpc).toEqual([]);
});
it("refuses unsigned, cross-site, other-workspace and unknown-row requests", async () => {
  expect((await post(valid, { cookie: "" })).status).toBe(401);
  expect((await post(valid, { origin: "https://evil.example" })).status).toBe(403);
  expect((await post(valid, { cookie: otherCookie })).status).toBe(404);
  expect((await post({ ...valid, reportId: "report_2" })).status).toBe(404);
  expect((await post({ ...valid, rowId: "pc_unknown" })).status).toBe(404);
  stored.set("report_1", { id: "report_1", tenantId: tenant, availability: "unavailable", report: { purposeReview: review } });
  expect((await post()).status).toBe(404);
  expect(rpc).toEqual([]);
});
it("reports the daily limit and a storage failure without claiming success", async () => {
  reply = () => Response.json("limited");
  expect((await post()).status).toBe(429);
  reply = () => Response.json({ message: "missing function" }, { status: 404 });
  expect((await post()).status).toBe(503);
  vi.stubEnv("AGENTPROOF_CONTROL_PLANE_SUPABASE_URL", "");
  expect((await post()).status).toBe(503);
});
it("requires a mobile session on the mobile route; a web cookie is not enough", async () => {
  const response = await native(new Request("http://localhost/api/mobile/report-feedback", { method: "POST", headers: { cookie, origin: "http://localhost" }, body: JSON.stringify(valid) }));
  expect(response.status).toBe(401);
  expect(rpc).toEqual([]);
});
it("stores a report sent with a mobile session", async () => {
  const session = (await createTenantAuthSessionForMobileMember({ tenantId: tenant, memberId: member })).sessionCookie;
  const bearer = "apm_" + session.slice(MOBILE_AUTH_SESSION_COOKIE.length + 1).split(";")[0];
  const response = await native(new Request("http://localhost/api/mobile/report-feedback", { method: "POST", headers: { Authorization: `Bearer ${bearer}` }, body: JSON.stringify(valid) }));
  expect(response.status, await response.clone().text()).toBe(200);
  expect(rpc).toHaveLength(1);
});
