import { createHmac, randomBytes, timingSafeEqual } from "crypto";
import { createGitHubAppJwt, GitHubAppTokenError } from "./github-app";
import { normalizeAppSlug } from "./github-onboarding";

/** GitHub's setup redirect returns here when the install started in the app. */
export const MOBILE_INSTALL_RETURN = "agentproof://github/installed";
const STATE_PREFIX = "app";
const STATE_TTL_MS = 30 * 60 * 1000;
const LOOKUP_TIMEOUT_MS = 10_000;

/**
 * The GitHub App install page, opened from the app.  Its state carries no tenant
 * and grants nothing: it only tells the setup callback to hand the user back to
 * the app.  Ownership is proved afterwards by the app's own bearer request.
 */
export function createMobileGitHubInstallUrl(env = process.env, now = Date.now()): string | null {
  const slug = normalizeAppSlug(env.AGENTPROOF_GITHUB_APP_SLUG);
  const secret = env.AGENTPROOF_ONBOARDING_STATE_SECRET?.trim();
  if (!slug || !secret) return null;
  const payload = `${now + STATE_TTL_MS}.${randomBytes(16).toString("base64url")}`;
  const url = new URL(`https://github.com/apps/${slug}/installations/new`);
  url.searchParams.set("state", `${STATE_PREFIX}.${payload}.${sign(payload, secret)}`);
  return url.toString();
}

export function isMobileGitHubInstallState(state: string | null, env = process.env, now = Date.now()): boolean {
  const secret = env.AGENTPROOF_ONBOARDING_STATE_SECRET?.trim();
  const match = /^app\.(\d{1,15})\.([A-Za-z0-9_-]{22})\.([A-Za-z0-9_-]{43})$/.exec(state ?? "");
  if (!secret || !match) return false;
  const payload = `${match[1]}.${match[2]}`;
  return safeEqual(sign(payload, secret), match[3]) && Number(match[1]) > now;
}

/** Only the installation id goes back to the app; it is public metadata, never a credential. */
export function mobileInstallReturnUrl(installationId: number | null): string {
  const url = new URL(MOBILE_INSTALL_RETURN);
  if (installationId) url.searchParams.set("installation_id", String(installationId));
  else url.searchParams.set("result", "invalid");
  return url.toString();
}

export type InstallationOwnerProof =
  | { ok: true; accountId: number; accountLogin: string | null; accountType: "User" }
  | { ok: false; reason: "not_found" | "not_owner" | "suspended" };

/**
 * App sessions hold no GitHub user token, so ownership is read with the App's
 * own JWT: the installation must be on the signed-in member's personal GitHub
 * account.  This is the same personal-owner rule the web flow enforces.
 */
export async function proveMobileInstallationOwner(
  input: { installationId: number; memberId?: string },
  env = process.env,
  fetchImpl: typeof fetch = fetch
): Promise<InstallationOwnerProof> {
  const githubUserId = /^github:(\d{1,20})$/.exec(input.memberId ?? "")?.[1];
  if (!githubUserId) return { ok: false, reason: "not_owner" };
  const response = await fetchImpl(`https://api.github.com/app/installations/${input.installationId}`, {
    headers: { Accept: "application/vnd.github+json", Authorization: `Bearer ${createGitHubAppJwt(env)}`, "X-GitHub-Api-Version": "2022-11-28" },
    cache: "no-store",
    signal: AbortSignal.timeout(LOOKUP_TIMEOUT_MS)
  });
  if (response.status === 404) return { ok: false, reason: "not_found" };
  if (!response.ok) throw new GitHubAppTokenError(`GitHub App installation lookup failed with HTTP ${response.status}.`);
  const body = await response.json().catch(() => null) as { id?: unknown; suspended_at?: unknown; account?: { id?: unknown; login?: unknown; type?: unknown } } | null;
  if (body?.id !== input.installationId) return { ok: false, reason: "not_found" };
  if (body.suspended_at) return { ok: false, reason: "suspended" };
  const accountId = body.account?.id;
  if (body.account?.type !== "User" || typeof accountId !== "number" || String(accountId) !== githubUserId) return { ok: false, reason: "not_owner" };
  const login = body.account.login;
  return { ok: true, accountId, accountLogin: typeof login === "string" && /^[A-Za-z0-9-]{1,39}$/.test(login) ? login : null, accountType: "User" };
}

function sign(payload: string, secret: string): string {
  return createHmac("sha256", secret).update("mobile-install\0").update(payload).digest("base64url");
}
function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a); const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}
