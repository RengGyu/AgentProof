import { createHash } from "crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  clearTenantAuthSessionsForTests,
  createTenantAuthSessionForMember,
  createTenantAuthSessionForMobileMember,
  MOBILE_AUTH_SESSION_COOKIE,
  resolveTenantAuthAccess,
  revokeTenantAuthSession
} from "./tenant-auth";

const day = 24 * 60 * 60 * 1000;
const start = Date.UTC(2026, 11, 15);
const account = (status = "active", memberStatus = "active") => JSON.stringify([{ tenantId: "gh_123", name: "Personal", status, plan: "beta", members: [{ memberId: "github:123", role: "owner", status: memberStatus }] }]);

function stubEnv() {
  vi.stubEnv("AGENTPROOF_TENANT_AUTH_ALLOW_MEMORY", "true");
  vi.stubEnv("AGENTPROOF_TENANT_ACCOUNTS", account());
}
const mobile = (now = start) => createTenantAuthSessionForMobileMember({ tenantId: "gh_123", memberId: "github:123" }, process.env, now);
const use = (cookieHeader: string, now: number) => resolveTenantAuthAccess({ cookieHeader, expectedSource: "mobile" }, process.env, now);
const mobileCookie = (sessionCookie: string) => sessionCookie.split(";")[0];
const storedExpiry = () => Array.from(((globalThis as typeof globalThis & { __agentproofTenantAuthSessions?: Map<string, { expiresAt: string }> }).__agentproofTenantAuthSessions ?? new Map()).values())[0]?.expiresAt;

afterEach(() => { clearTenantAuthSessionsForTests(); vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

describe("mobile session lifetime", () => {
  it("gives mobile sign-ins 90 days while GitHub web sign-ins keep their 30-day idle expiry", async () => {
    stubEnv();
    const app = await mobile();
    const web = await createTenantAuthSessionForMember({ tenantId: "gh_123", memberId: "github:123" }, process.env, start);
    expect(Date.parse(app.expiresAt) - start).toBe(90 * day);
    expect(Date.parse(web.expiresAt) - start).toBe(30 * day);
    expect(await use(mobileCookie(app.sessionCookie), start + 89 * day)).toMatchObject({ authorized: true });
    clearTenantAuthSessionsForTests();
    const idle = await mobile();
    expect(await use(mobileCookie(idle.sessionCookie), start + 90 * day)).toEqual({ authorized: false });
    const idleWeb = await createTenantAuthSessionForMember({ tenantId: "gh_123", memberId: "github:123" }, process.env, start);
    expect(await resolveTenantAuthAccess({ cookieHeader: idleWeb.sessionCookie }, process.env, start + 31 * day)).toEqual({ authorized: false });
  });

  it("slides 90 days from the last use, writing back at most about once a day", async () => {
    stubEnv();
    const cookie = mobileCookie((await mobile()).sessionCookie);
    expect(await use(cookie, start + 12 * 60 * 60 * 1000)).toMatchObject({ authorized: true });
    expect(storedExpiry()).toBe(new Date(start + 90 * day).toISOString());
    expect(await use(cookie, start + 60 * day)).toMatchObject({ authorized: true });
    expect(storedExpiry()).toBe(new Date(start + 150 * day).toISOString());
    expect(await use(cookie, start + 149 * day)).toMatchObject({ authorized: true });
    expect(await use(cookie, start + 238 * day)).toMatchObject({ authorized: true });
    expect(storedExpiry()).toBe(new Date(start + 328 * day).toISOString());
    expect(await use(cookie, start + 328 * day)).toEqual({ authorized: false });
  });

  it("stops one year after sign-in even with regular use", async () => {
    stubEnv();
    const cookie = mobileCookie((await mobile()).sessionCookie);
    for (let at = 30; at <= 360; at += 30) expect(await use(cookie, start + at * day)).toMatchObject({ authorized: true });
    expect(storedExpiry()).toBe(new Date(start + 365 * day).toISOString());
    expect(await use(cookie, start + 364 * day)).toMatchObject({ authorized: true });
    expect(await use(cookie, start + 365 * day)).toEqual({ authorized: false });
  });

  it("ends a renewed session immediately on sign-out, member removal or account suspension", async () => {
    stubEnv();
    const signedOut = mobileCookie((await mobile()).sessionCookie);
    expect(await use(signedOut, start + 60 * day)).toMatchObject({ authorized: true });
    await revokeTenantAuthSession({ cookieHeader: signedOut, source: "mobile" }, process.env, start + 61 * day);
    expect(await use(signedOut, start + 61 * day + 1)).toEqual({ authorized: false });

    for (const accounts of [account("active", "disabled"), account("suspended")]) {
      clearTenantAuthSessionsForTests();
      vi.stubEnv("AGENTPROOF_TENANT_ACCOUNTS", account());
      const cookie = mobileCookie((await mobile()).sessionCookie);
      expect(await use(cookie, start + 60 * day)).toMatchObject({ authorized: true });
      vi.stubEnv("AGENTPROOF_TENANT_ACCOUNTS", accounts);
      expect(await use(cookie, start + 60 * day + 1)).toEqual({ authorized: false });
    }
  });

  it("renews in the database only while the stored mobile row is unrevoked and unexpired", async () => {
    vi.stubEnv("AGENTPROOF_TENANT_ACCOUNTS", account());
    vi.stubEnv("AGENTPROOF_TENANT_AUTH_SESSIONS_SUPABASE_URL", "https://db.example.test");
    vi.stubEnv("AGENTPROOF_TENANT_AUTH_SESSIONS_SUPABASE_SERVICE_ROLE_KEY", "service-role");
    const token = "t".repeat(43);
    const row = { id: "session-id-123456", token_hash: createHash("sha256").update(token).digest("hex"), tenant_id: "gh_123", member_id: "github:123", created_at: new Date(start).toISOString(), expires_at: new Date(start + 90 * day).toISOString(), revoked_at: null, auth_source: "mobile" };
    const patches: { url: string; body: string }[] = [];
    let renewed = true;
    vi.stubGlobal("fetch", vi.fn(async (url: string, init: RequestInit) => {
      if (init.method === "PATCH") { patches.push({ url, body: String(init.body) }); return Response.json(renewed ? [{ id: row.id }] : []); }
      return Response.json([row]);
    }));
    const cookie = `${MOBILE_AUTH_SESSION_COOKIE}=${token}`;
    expect(await use(cookie, start + 12 * 60 * 60 * 1000)).toMatchObject({ authorized: true });
    expect(patches).toHaveLength(0);
    expect(await use(cookie, start + 30 * day)).toMatchObject({ authorized: true });
    const query = new URL(patches[0].url).searchParams;
    expect(query.get("revoked_at")).toBe("is.null");
    expect(query.get("auth_source")).toBe("eq.mobile");
    expect(query.get("expires_at")).toBe(`gt.${new Date(start + 30 * day).toISOString()}`);
    expect(JSON.parse(patches[0].body)).toEqual({ expires_at: new Date(start + 120 * day).toISOString() });
    renewed = false;
    expect(await use(cookie, start + 30 * day)).toEqual({ authorized: false });
  });
});
