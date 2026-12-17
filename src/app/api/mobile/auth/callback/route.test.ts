import { afterEach, describe, expect, it, vi } from "vitest";
import { GET as start } from "../start/route";
import { GET as callback } from "./route";

vi.mock("@/lib/tenant-accounts", () => ({
  ensureGitHubOwnerTenant: vi.fn(async () => ({ tenantId: "gh_123", memberId: "github:123" })),
  TenantAccountStoreError: class TenantAccountStoreError extends Error {}
}));
vi.mock("@/lib/mobile-auth", async importOriginal => {
  const actual = await importOriginal<typeof import("@/lib/mobile-auth")>();
  return { ...actual, createMobileHandoff: vi.fn(async () => "h".repeat(43)) };
});

describe("mobile GitHub callback", () => {
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

  it("returns the verified handoff directly to the app after GitHub approves", async () => {
    vi.stubEnv("AGENTPROOF_GITHUB_APP_CLIENT_ID", "client-id");
    vi.stubEnv("AGENTPROOF_GITHUB_APP_CLIENT_SECRET", "client-secret");
    vi.stubEnv("AGENTPROOF_GITHUB_APP_OAUTH_CALLBACK_URL", "https://agentproof.example/api/auth/github/callback");
    vi.stubEnv("AGENTPROOF_PUBLIC_AUTH_SECRET", "s".repeat(40));
    vi.stubEnv("AGENTPROOF_TENANT_AUTH_ALLOW_MEMORY", "true");
    const begin = await start(new Request(`https://agentproof.example/api/mobile/auth/start?challenge=${"c".repeat(43)}`));
    expect(begin.status).toBe(302);
    const state = new URL(begin.headers.get("location")!).searchParams.get("state");
    const cookie = begin.headers.get("set-cookie")!.split(";")[0];
    vi.stubGlobal("fetch", vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ access_token: "github-test-token" }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: 123 }), { status: 200 })));

    const result = await callback(new Request(`https://agentproof.example/api/mobile/auth/callback?code=github-code&state=${state}`, { headers: { cookie } }));

    expect(result.status).toBe(302);
    expect(result.headers.get("location")).toBe(`agentproof://auth/callback?code=${"h".repeat(43)}`);
    expect(result.headers.get("cache-control")).toContain("no-store");
    expect(result.headers.get("set-cookie")).toContain("Max-Age=0");
    expect(await result.text()).not.toContain("github-test-token");
  });

  it("sends a failed sign-in back to the app instead of leaving the web page in the tab", async () => {
    vi.stubEnv("AGENTPROOF_GITHUB_APP_CLIENT_ID", "client-id");
    vi.stubEnv("AGENTPROOF_GITHUB_APP_CLIENT_SECRET", "client-secret");
    vi.stubEnv("AGENTPROOF_GITHUB_APP_OAUTH_CALLBACK_URL", "https://agentproof.example/api/auth/github/callback");
    vi.stubEnv("AGENTPROOF_PUBLIC_AUTH_SECRET", "s".repeat(40));
    const result = await callback(new Request("https://agentproof.example/api/mobile/auth/callback?code=x&state=y"));
    expect(result.status).toBe(401);
    const page = await result.text();
    expect(page).toContain('http-equiv="refresh" content="0;url=agentproof://auth/callback?error=sign_in_failed"');
    expect(page).toContain('href="agentproof://auth/callback?error=sign_in_failed"');
    expect(result.headers.get("content-security-policy")).toContain("default-src 'none'");
    expect(result.headers.get("set-cookie")).toContain("Max-Age=0");
  });

  it("sends a start error back to the app instead of a JSON page", async () => {
    vi.stubEnv("AGENTPROOF_GITHUB_APP_CLIENT_ID", "client-id");
    vi.stubEnv("AGENTPROOF_GITHUB_APP_CLIENT_SECRET", "client-secret");
    vi.stubEnv("AGENTPROOF_GITHUB_APP_OAUTH_CALLBACK_URL", "https://agentproof.example/api/auth/github/callback");
    vi.stubEnv("AGENTPROOF_PUBLIC_AUTH_SECRET", "s".repeat(40));
    vi.stubEnv("AGENTPROOF_TENANT_AUTH_ALLOW_MEMORY", "true");
    const result = await start(new Request("https://agentproof.example/api/mobile/auth/start?challenge=short"));
    expect(result.status).toBe(400);
    expect(result.headers.get("content-type")).toContain("text/html");
    expect(await result.text()).toContain("agentproof://auth/callback?error=sign_in_failed");
  });
});
