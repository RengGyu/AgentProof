import { generateKeyPairSync } from "crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearGitHubOnboardingSessionsForTests } from "@/lib/github-onboarding";
import { clearTenantGitHubInstallationsForTests, countTenantGitHubInstallations } from "@/lib/github-installations";
import { clearMobileCodesForTests, createMobileHandoff, exchangeMobileHandoff, hashMobileVerifier } from "@/lib/mobile-auth";
import { createMobileGitHubInstallUrl } from "@/lib/mobile-github-onboarding";
import { clearTenantAuthSessionsForTests, createTenantAuthSessionForMember } from "@/lib/tenant-auth";
import { clearTenantRepositoryGrantsForTests } from "@/lib/tenant-control-plane";
import { GET as callback } from "../../github/onboarding/callback/route";
import { POST as webStart } from "../../github/onboarding/start/route";
import { DELETE as logout } from "../session/route";
import { GET as listRepositories, POST as connectRepository } from "./repositories/route";
import { POST as start } from "./start/route";

const verifier = "v".repeat(64);
const DAY = 24 * 60 * 60 * 1000;
let logs: string[] = [];

describe("app GitHub App setup (bearer session)", () => {
  beforeEach(() => {
    stubEnv();
    logs = [];
    for (const level of ["log", "info", "warn", "error"] as const) {
      vi.spyOn(console, level).mockImplementation((...args: unknown[]) => { logs.push(args.map(String).join(" ")); });
    }
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    clearMobileCodesForTests();
    clearTenantAuthSessionsForTests();
    clearGitHubOnboardingSessionsForTests();
    clearTenantGitHubInstallationsForTests();
    clearTenantRepositoryGrantsForTests();
  });

  it("returns the GitHub App install page for a valid app session, with no token or cookie", async () => {
    const token = await appToken("tenant_a", "github:1");
    const response = await start(bearer("/api/mobile/github-onboarding/start", token, { method: "POST", body: "{}" }));
    const json = await response.json();
    expect(response.status).toBe(200);
    const url = new URL(json.installUrl);
    expect(url.origin + url.pathname).toBe("https://github.com/apps/diffevidence/installations/new");
    expect(url.searchParams.get("state")).toMatch(/^app\./);
    expect(json.installUrl).not.toContain(token.slice(4));
    expect(response.headers.get("Set-Cookie")).toBeNull();
    expect(logs.join("\n")).not.toContain("apm_");
  });

  it("refuses a missing, expired, unknown, revoked, browser-carried or non-admin app session", async () => {
    const post = (headers: Record<string, string>) => start(new Request("http://localhost/api/mobile/github-onboarding/start", { method: "POST", headers, body: "{}" }));
    expect((await post({})).status).toBe(401);
    const expired = await appToken("tenant_a", "github:1", Date.now() - 400 * DAY);
    expect((await post({ Authorization: `Bearer ${expired}` })).status).toBe(401);
    expect((await post({ Authorization: "Bearer apm_" + "x".repeat(43) })).status).toBe(401);
    const token = await appToken("tenant_a", "github:1");
    expect((await post({ Authorization: `Bearer ${token}`, Origin: "https://evil.example" })).status).toBe(401);
    expect((await post({ Authorization: `Bearer ${token}`, cookie: "a=b" })).status).toBe(401);
    await logout(new Request("http://localhost/api/mobile/session", { method: "DELETE", headers: { Authorization: `Bearer ${token}` } }));
    expect((await post({ Authorization: `Bearer ${token}` })).status).toBe(401);
    const member = await appToken("tenant_c", "github:3");
    const denied = await post({ Authorization: `Bearer ${member}` });
    expect(denied.status).toBe(403);
    await expect(denied.json()).resolves.toMatchObject({ code: "github_onboarding_role_required" });
    expect(logs.join("\n")).not.toContain("apm_");
  });

  it("keeps the web route on its cookie session: a web session starts, a bearer alone does not", async () => {
    const session = await createTenantAuthSessionForMember({ tenantId: "tenant_a", memberId: "github:1" });
    const web = await webStart(new Request("http://localhost/api/github/onboarding/start", { method: "POST", headers: { Origin: "http://localhost", cookie: session.sessionCookie }, body: "{}" }));
    expect(web.status).toBe(200);
    const token = await appToken("tenant_a", "github:1");
    const bearerOnly = await webStart(new Request("http://localhost/api/github/onboarding/start", { method: "POST", headers: { Origin: "http://localhost", Authorization: `Bearer ${token}` }, body: "{}" }));
    expect(bearerOnly.status).not.toBe(200);
  });

  it("hands an app-started install back to the app with only the installation id", async () => {
    const state = new URL(createMobileGitHubInstallUrl()!).searchParams.get("state")!;
    const response = await callback(new Request(`http://localhost/api/github/onboarding/callback?installation_id=321&setup_action=install&state=${state}`, { headers: { accept: "text/html" } }));
    expect(response.status).toBe(302);
    expect(response.headers.get("Location")).toBe("agentproof://github/installed?installation_id=321");
    expect(response.headers.get("Set-Cookie")).toBeNull();
    const tampered = await callback(new Request(`http://localhost/api/github/onboarding/callback?installation_id=321&setup_action=install&state=${state.slice(0, -2)}xx`, { headers: { accept: "text/html" } }));
    expect(tampered.headers.get("Location") ?? "").not.toContain("agentproof://");
    const old = new URL(createMobileGitHubInstallUrl(process.env, Date.now() - DAY)!).searchParams.get("state")!;
    const expired = await callback(new Request(`http://localhost/api/github/onboarding/callback?installation_id=321&setup_action=install&state=${old}`, { headers: { accept: "text/html" } }));
    expect(expired.headers.get("Location") ?? "").not.toContain("agentproof://");
  });

  it("lists and connects repositories only for an installation on the member's own account", async () => {
    vi.stubGlobal("fetch", githubFetch({ 321: { id: 1, type: "User" } }));
    const token = await appToken("tenant_a", "github:1");
    const list = await listRepositories(bearer("/api/mobile/github-onboarding/repositories?installationId=321", token));
    expect(list.status).toBe(200);
    await expect(list.json()).resolves.toMatchObject({ ok: true, tenantId: "tenant_a", installationId: 321, repositories: [{ id: 100, fullName: "RengGyu/AgentProof" }] });

    const connect = await connectRepository(bearer("/api/mobile/github-onboarding/repositories", token, { method: "POST", body: JSON.stringify({ installationId: 321, repositoryId: 100, saveReportsEnabled: true, tenantId: "tenant_b" }) }));
    expect(connect.status).toBe(200);
    await expect(connect.json()).resolves.toMatchObject({ ok: true, tenantId: "tenant_a", installationId: 321, repositoryId: 100 });
    await expect(countTenantGitHubInstallations({ tenantId: "tenant_a" })).resolves.toMatchObject({ count: 1 });
    await expect(countTenantGitHubInstallations({ tenantId: "tenant_b" })).resolves.toMatchObject({ count: 0 });
  });

  it("refuses another user's, an organization's or a missing installation without ending the app sign-in", async () => {
    const fetchMock = githubFetch({ 321: { id: 1, type: "User" }, 654: { id: 1, type: "Organization" } });
    vi.stubGlobal("fetch", fetchMock);
    const other = await appToken("tenant_b", "github:2");
    for (const installationId of [321, 654, 999]) {
      const listed = await listRepositories(bearer(`/api/mobile/github-onboarding/repositories?installationId=${installationId}`, other));
      expect(listed.status).toBe(403);
      await expect(listed.json()).resolves.toMatchObject({ code: "github_installation_owner_required" });
    }
    const connect = await connectRepository(bearer("/api/mobile/github-onboarding/repositories", other, { method: "POST", body: JSON.stringify({ installationId: 321, repositoryId: 100 }) }));
    expect(connect.status).toBe(403);
    expect(fetchMock.mock.calls.map(([url]) => String(url)).some((url) => url.includes("access_tokens"))).toBe(false);
    await expect(countTenantGitHubInstallations({ tenantId: "tenant_b" })).resolves.toMatchObject({ count: 0 });
  });

  it("refuses repository setup with an expired app session before calling GitHub", async () => {
    const fetchMock = githubFetch({ 321: { id: 1, type: "User" } });
    vi.stubGlobal("fetch", fetchMock);
    const expired = await appToken("tenant_a", "github:1", Date.now() - 400 * DAY);
    expect((await listRepositories(bearer("/api/mobile/github-onboarding/repositories?installationId=321", expired))).status).toBe(401);
    expect((await connectRepository(bearer("/api/mobile/github-onboarding/repositories", expired, { method: "POST", body: JSON.stringify({ installationId: 321, repositoryId: 100 }) }))).status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(logs.join("\n")).not.toContain("apm_");
  });
});

async function appToken(tenantId: string, memberId: string, now = Date.now()): Promise<string> {
  const code = await createMobileHandoff({ verifierChallenge: hashMobileVerifier(verifier), tenantId, memberId }, process.env, now);
  const token = await exchangeMobileHandoff({ code, verifier }, process.env, now);
  if (!token) throw new Error("token");
  return token;
}

function bearer(path: string, token: string, init: RequestInit = {}) {
  return new Request(`http://localhost${path}`, { ...init, headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" } });
}

function githubFetch(installations: Record<number, { id: number; type: string }>) {
  return vi.fn(async (url: string | URL | Request) => {
    const href = String(url);
    const lookup = /^https:\/\/api\.github\.com\/app\/installations\/(\d+)$/.exec(href);
    if (lookup) {
      const account = installations[Number(lookup[1])];
      return account ? Response.json({ id: Number(lookup[1]), account: { ...account, login: "RengGyu" }, suspended_at: null }) : new Response("{}", { status: 404 });
    }
    if (href === "https://api.github.com/app/installations/321/access_tokens") return Response.json({ token: "installation-token" });
    if (href === "https://api.github.com/installation/repositories?per_page=100&page=1") {
      return Response.json({ repositories: [{ id: 100, full_name: "RengGyu/AgentProof", private: false, default_branch: "main" }] });
    }
    return new Response("{}", { status: 404 });
  });
}

function stubEnv() {
  vi.stubEnv("AGENTPROOF_TENANT_AUTH_ALLOW_MEMORY", "true");
  vi.stubEnv("AGENTPROOF_TENANT_ACCOUNTS", JSON.stringify([
    { tenantId: "tenant_a", name: "A", status: "active", plan: "beta", members: [{ memberId: "github:1", role: "owner", status: "active" }] },
    { tenantId: "tenant_b", name: "B", status: "active", plan: "beta", members: [{ memberId: "github:2", role: "owner", status: "active" }] },
    { tenantId: "tenant_c", name: "C", status: "active", plan: "beta", members: [{ memberId: "github:3", role: "member", status: "active" }] }
  ]));
  vi.stubEnv("AGENTPROOF_GITHUB_APP_SLUG", "diffevidence");
  vi.stubEnv("AGENTPROOF_ONBOARDING_STATE_SECRET", "state-secret-value-with-enough-entropy");
  vi.stubEnv("AGENTPROOF_ONBOARDING_ALLOW_MEMORY", "true");
  vi.stubEnv("GITHUB_APP_ID", "123");
  vi.stubEnv("GITHUB_PRIVATE_KEY", generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey.export({ type: "pkcs8", format: "pem" }).toString());
  vi.stubEnv("AGENTPROOF_TENANT_CONTROL_PLANE_ENABLED", "true");
  vi.stubEnv("AGENTPROOF_TENANT_GRANTS_ALLOW_MEMORY", "true");
  vi.stubEnv("AGENTPROOF_GITHUB_INSTALLATIONS_ALLOW_MEMORY", "true");
}
