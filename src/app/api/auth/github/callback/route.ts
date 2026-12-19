import { ensureGitHubOwnerTenant, findGitHubOwnerTenant, TenantAccountStoreError } from "@/lib/tenant-accounts";
import { clearTenantAuthSessionCookie, createTenantAuthSessionForMember, revokeTenantAuthSession, saveGitHubUserCredentials, TenantAuthError, TenantAuthStoreError } from "@/lib/tenant-auth";
import { bindGitHubInstallationAuthorization, clearGitHubOAuthInstallCookie, clearGitHubOAuthStateCookie, finishGitHubOAuth, getGitHubOAuthConfig, GitHubOAuthError } from "@/lib/public-github-auth";
import { noStoreJson } from "@/lib/http";
import { requestLanguage } from "@/lib/request-language";
import type { AppLanguage } from "@/lib/app-language";

export async function GET(request: Request) {
  const url = new URL(request.url);
  let stage = "config";
  try {
    const config = getGitHubOAuthConfig();
    if (!config) return oauthFailure(request, "github_oauth_not_configured", 501);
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
      return new Response(requestLanguage(request.headers) === "ko"
        ? '<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>계정 상태</title></head><body><h1>DiffEvidence 계정이 없습니다</h1><p>방금 확인한 GitHub 계정에 연결된 계정이 없습니다. 새 계정은 만들지 않았습니다.</p><a href="/">DiffEvidence로 돌아가기</a></body></html>'
        : '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Account status</title></head><body><h1>No DiffEvidence account found</h1><p>No account is linked to the GitHub identity you just verified. No new account was created.</p><a href="/">Return to DiffEvidence</a></body></html>', { headers });
    }
    if (owner.deletionPending || deletionLogin) {
      const session = await createTenantAuthSessionForMember(owner);
      const headers = privateHeadersWithCookies(clearGitHubOAuthStateCookie(), clearGitHubOAuthInstallCookie(), session.sessionCookie);
      return isDocumentNavigation(request) ? dashboardNavigationResponse(headers, "/account/delete", requestLanguage(request.headers)) : noStoreJson({ ok: true, next: "/account/delete" }, { headers });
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
      return dashboardNavigationResponse(headers, provisional.returnTo, requestLanguage(request.headers));
    }
    return noStoreJson({ ok: true, next: "install_github_app", privacy: "encrypted-github-credential-in-revocable-session" }, { headers });
  } catch (error) {
    if (error instanceof GitHubOAuthError || error instanceof TenantAccountStoreError || error instanceof TenantAuthError || error instanceof TenantAuthStoreError) {
      console.warn("github_oauth_callback_failed", { stage, error: error.name });
      return oauthFailure(request, "github_oauth_callback_failed", 401);
    }
    throw error;
  }
}

function isDocumentNavigation(request: Request) {
  return (request.headers.get("accept") ?? "").includes("text/html")
    || request.headers.get("sec-fetch-dest") === "document";
}

// The server cannot read the app language chosen on the device, so these pages follow the browser's language.
function dashboardNavigationResponse(headers: Headers, returnTo: "/analyze" | "/dashboard" | "/account/delete", language: AppLanguage) {
  headers.set("Content-Type", "text/html; charset=utf-8");
  return new Response(language === "ko"
    ? `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=${returnTo}"><title>DiffEvidence로 이동 중</title></head><body><p><a href="${returnTo}">DiffEvidence</a>로 이동 중…</p></body></html>`
    : `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=${returnTo}"><title>Continuing to DiffEvidence</title></head><body><p>Continuing to <a href="${returnTo}">DiffEvidence</a>…</p></body></html>`, { headers });
}

/** A browser page (for example after Cancel on GitHub) goes back to the workspace, which explains the failure
 *  in the app language; fetch callers keep the JSON body. Both clear the temporary OAuth cookies. */
function oauthFailure(request: Request, code: string, status: number) {
  const headers = privateHeadersWithCookies(clearGitHubOAuthStateCookie(), clearGitHubOAuthInstallCookie());
  if (isDocumentNavigation(request)) {
    headers.set("Location", "/dashboard?login=failed");
    return new Response(null, { status: 303, headers });
  }
  return noStoreJson({ error: "GitHub login could not be completed.", code }, { status, headers });
}

function privateHeadersWithCookies(...cookies: string[]) {
  const headers = new Headers({ "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" });
  for (const cookie of cookies) headers.append("Set-Cookie", cookie);
  return headers;
}
