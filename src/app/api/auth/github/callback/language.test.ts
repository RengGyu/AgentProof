import { afterEach, expect, it, vi } from "vitest";
import { GET } from "./route";
import { findGitHubOwnerTenant } from "@/lib/tenant-accounts";
import { finishGitHubOAuth, GitHubOAuthError } from "@/lib/public-github-auth";

vi.mock("@/lib/tenant-accounts", () => ({ findGitHubOwnerTenant: vi.fn(), ensureGitHubOwnerTenant: vi.fn(async () => ({ tenantId: "gh_123", memberId: "github:123", deletionPending: false })), TenantAccountStoreError: class extends Error {} }));
vi.mock("@/lib/tenant-auth", () => ({ clearTenantAuthSessionCookie: () => "session=deleted", createTenantAuthSessionForMember: vi.fn(async () => ({ sessionCookie: "session=opaque" })), saveGitHubUserCredentials: vi.fn(), revokeTenantAuthSession: vi.fn(), TenantAuthError: class extends Error {}, TenantAuthStoreError: class extends Error {} }));
vi.mock("@/lib/public-github-auth", () => {
  class GitHubOAuthError extends Error {}
  return { GitHubOAuthError, getGitHubOAuthConfig: () => ({}), finishGitHubOAuth: vi.fn(async () => ({ githubUserId: "123", returnTo: "/dashboard", credentials: {} })), clearGitHubOAuthStateCookie: () => "state=deleted", clearGitHubOAuthInstallCookie: () => "install=deleted", bindGitHubInstallationAuthorization: vi.fn(() => "install=bound") };
});
afterEach(() => vi.clearAllMocks());

const callback = (headers: Record<string, string>) => GET(new Request("https://app.invalid/api/auth/github/callback?error=access_denied&state=s", { headers }));

it("sends a browser page back to the workspace with a login-failed flag and keeps JSON for other callers", async () => {
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
  vi.mocked(finishGitHubOAuth).mockRejectedValue(new GitHubOAuthError("cancelled"));
  for (const headers of [{ accept: "text/html" }, { "sec-fetch-dest": "document" }] as Record<string, string>[]) {
    const page = await callback(headers);
    expect(page.status).toBe(303);
    expect(page.headers.get("location")).toBe("/dashboard?login=failed");
    expect(page.headers.get("set-cookie")).toContain("state=deleted");
    expect(page.headers.get("set-cookie")).toContain("install=deleted");
    expect(page.headers.get("cache-control")).toBe("private, no-store");
    expect(await page.text()).toBe("");
  }
  const json = await callback({ accept: "application/json" });
  expect(json.status).toBe(401);
  expect(json.headers.get("set-cookie")).toContain("state=deleted");
  expect(await json.json()).toEqual({ error: "GitHub login could not be completed.", code: "github_oauth_callback_failed" });
});

it("writes the continuing page in Korean for a Korean browser and keeps the English page unchanged", async () => {
  vi.mocked(finishGitHubOAuth).mockResolvedValue({ githubUserId: "123", returnTo: "/dashboard", credentials: {} } as any);
  const english = await (await callback({ accept: "text/html", "accept-language": "en-US,en;q=0.9" })).text();
  expect(english).toBe('<!doctype html><html lang="en"><head><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=/dashboard"><title>Continuing to DiffEvidence</title></head><body><p>Continuing to <a href="/dashboard">DiffEvidence</a>…</p></body></html>');
  const korean = await (await callback({ accept: "text/html", "accept-language": "ko-KR,ko;q=0.9,en;q=0.8" })).text();
  expect(korean).toContain('<html lang="ko">');
  expect(korean).toContain("url=/dashboard");
  expect(korean).toContain("DiffEvidence로 이동 중");
  expect(korean).not.toContain("Continuing");
});

it("explains a missing account in Korean for a Korean browser without creating one", async () => {
  vi.mocked(finishGitHubOAuth).mockResolvedValue({ githubUserId: "123", returnTo: "/account/delete" } as any);
  vi.mocked(findGitHubOwnerTenant).mockResolvedValue(null);
  const korean = await callback({ accept: "text/html", "accept-language": "ko" });
  const body = await korean.text();
  expect(body).toContain('<html lang="ko">');
  expect(body).toContain("DiffEvidence 계정이 없습니다");
  expect(body).toContain("새 계정은 만들지 않았습니다.");
  expect(korean.headers.get("set-cookie")).toContain("session=deleted");
  const english = await (await callback({ accept: "text/html" })).text();
  expect(english).toBe('<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Account status</title></head><body><h1>No DiffEvidence account found</h1><p>No account is linked to the GitHub identity you just verified. No new account was created.</p><a href="/">Return to DiffEvidence</a></body></html>');
});
