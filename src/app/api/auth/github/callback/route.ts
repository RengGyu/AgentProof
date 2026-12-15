import { ensureGitHubOwnerTenant, findGitHubOwnerTenant, TenantAccountStoreError } from "@/lib/tenant-accounts";
import { clearTenantAuthSessionCookie, createTenantAuthSessionForMember, revokeTenantAuthSession, saveGitHubUserCredentials, TenantAuthError, TenantAuthStoreError } from "@/lib/tenant-auth";
import { bindGitHubInstallationAuthorization, clearGitHubOAuthInstallCookie, clearGitHubOAuthStateCookie, finishGitHubOAuth, getGitHubOAuthConfig, GitHubOAuthError } from "@/lib/public-github-auth";
import { noStoreJson } from "@/lib/http";

export async function GET(request: Request) {
  const url = new URL(request.url);
  let stage = "config";
  try {
    const config = getGitHubOAuthConfig();
    if (!config) return oauthFailure("github_oauth_not_configured", 501);
    // The identity is read before creating any tenant row. It is used only for
    // the immutable numeric mapping, never returned to the browser.
    stage = "oauth";
    const provisional = await finishGitHubOAuth({ code: url.searchParams.get("code"), state: url.searchParams.get("state"), cookieHeader: request.headers.get("cookie"), tenantId: "pending" }, config);
    stage = "tenant";
    const deletionLogin = provisional.returnTo === "/account/delete";
    const owner = deletionLogin
      ? await findGitHubOwnerTenant({ githubUserId: provisional.githubUserId })
      : await ensureGitHubOwnerTenant({ githubUserId: provisional.githubUserId, allowDeletionResume: true });
    if (!owner) {
      const headers = privateHeadersWithCookies(clearGitHubOAuthStateCookie(), clearGitHubOAuthInstallCookie(), clearTenantAuthSessionCookie());
      if (!isDocumentNavigation(request)) return noStoreJson({ ok: true, next: "account_not_found" }, { headers });
      headers.set("Content-Type", "text/html; charset=utf-8");
      return new Response('<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Account status</title></head><body><h1>No DiffEvidence account found</h1><p>No account is linked to the GitHub identity you just verified. No new account was created.</p><a href="/">Return to DiffEvidence</a></body></html>', { headers });
    }
    if (owner.deletionPending || deletionLogin) {
      const session = await createTenantAuthSessionForMember(owner);
      const headers = privateHeadersWithCookies(clearGitHubOAuthStateCookie(), clearGitHubOAuthInstallCookie(), session.sessionCookie);
      return isDocumentNavigation(request) ? dashboardNavigationResponse(headers, "/account/delete") : noStoreJson({ ok: true, next: "/account/delete" }, { headers });
    }
    stage = "installation";
    const installCookie = bindGitHubInstallationAuthorization({ cookieHeader: provisional.installCookie, tenantId: owner.tenantId }, config);
    if (!installCookie) throw new GitHubOAuthError("GitHub install authorization could not be bound.");
    stage = "session";
    const session = await createTenantAuthSessionForMember(owner);
    stage = "credential";
    try {
      await saveGitHubUserCredentials({ sessionCookie: session.sessionCookie, githubUserId: provisional.githubUserId, ...provisional.credentials });
    } catch (error) {
      await revokeTenantAuthSession({ cookieHeader: session.sessionCookie }).catch(() => undefined);
      throw error;
    }
    const headers = privateHeadersWithCookies(clearGitHubOAuthStateCookie(), installCookie, session.sessionCookie);
    if (isDocumentNavigation(request)) {
      return dashboardNavigationResponse(headers, provisional.returnTo);
    }
    return noStoreJson({ ok: true, next: "install_github_app", privacy: "encrypted-github-credential-in-revocable-session" }, { headers });
  } catch (error) {
    if (error instanceof GitHubOAuthError || error instanceof TenantAccountStoreError || error instanceof TenantAuthError || error instanceof TenantAuthStoreError) {
      console.warn("github_oauth_callback_failed", { stage, error: error.name });
      return oauthFailure("github_oauth_callback_failed", 401);
    }
    throw error;
  }
}

function isDocumentNavigation(request: Request) {
  return (request.headers.get("accept") ?? "").includes("text/html")
    || request.headers.get("sec-fetch-dest") === "document";
}

function dashboardNavigationResponse(headers: Headers, returnTo: "/analyze" | "/dashboard" | "/account/delete") {
  headers.set("Content-Type", "text/html; charset=utf-8");
  return new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=${returnTo}"><title>Continuing to DiffEvidence</title></head><body><p>Continuing to <a href="${returnTo}">DiffEvidence</a>…</p></body></html>`, { headers });
}

function oauthFailure(code: string, status: number) {
  return noStoreJson({ error: "GitHub login could not be completed.", code }, {
    status,
    headers: privateHeadersWithCookies(clearGitHubOAuthStateCookie(), clearGitHubOAuthInstallCookie())
  });
}

function privateHeadersWithCookies(...cookies: string[]) {
  const headers = new Headers({ "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" });
  for (const cookie of cookies) headers.append("Set-Cookie", cookie);
  return headers;
}
