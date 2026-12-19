import { createHash, randomBytes } from "crypto";
import { getGitHubOAuthConfig, GitHubOAuthError } from "@/lib/public-github-auth";
import { mobileAuthConfigured, validMobileChallenge } from "@/lib/mobile-auth";
import { mobileSignInFailure } from "@/lib/mobile-auth-return";
import { requestLanguage } from "@/lib/request-language";
import { MOBILE_OAUTH_COOKIE as COOKIE, MOBILE_OAUTH_TTL as TTL, sealMobileOAuthCookie as seal } from "@/lib/mobile-oauth-cookie";

export async function GET(request: Request) {
  // Opened only in the app's sign-in tab: errors send the user back to the app, not a JSON page.
  const fail = (status: number) => mobileSignInFailure(new Headers(), status, requestLanguage(request.headers));
  try {
    const config = getGitHubOAuthConfig();
    if (!config || !mobileAuthConfigured()) return fail(503);
    const url = new URL(request.url);
    if (url.origin !== new URL(config.callbackUrl).origin || (url.protocol !== "https:" && url.hostname !== "localhost")) return fail(409);
    const challenge = url.searchParams.get("challenge");
    if (!validMobileChallenge(challenge)) return fail(400);
    const state = randomBytes(32).toString("base64url");
    const verifier = randomBytes(48).toString("base64url");
    const payload = JSON.stringify({ state, verifier, challenge, expiresAt: Date.now() + TTL * 1000 });
    const packed = seal(payload, config.secret);
    const authorizationUrl = new URL("https://github.com/login/oauth/authorize");
    authorizationUrl.searchParams.set("client_id", config.clientId);
    authorizationUrl.searchParams.set("redirect_uri", new URL("/api/mobile/auth/callback", url.origin).toString());
    authorizationUrl.searchParams.set("state", state);
    authorizationUrl.searchParams.set("code_challenge", createHash("sha256").update(verifier).digest("base64url"));
    authorizationUrl.searchParams.set("code_challenge_method", "S256");
    const headers = new Headers({ Location: authorizationUrl.toString(), "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" });
    headers.append("Set-Cookie", `${COOKIE}=${packed}; Path=/api/mobile/auth/callback; HttpOnly; Secure; SameSite=Lax; Max-Age=${TTL}`);
    return new Response(null, { status: 302, headers });
  } catch (error) {
    if (error instanceof GitHubOAuthError) return fail(503);
    throw error;
  }
}
