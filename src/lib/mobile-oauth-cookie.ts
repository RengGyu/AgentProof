import { createHmac, timingSafeEqual } from "crypto";
import { validMobileChallenge } from "./mobile-auth";

/** The app sign-in's short-lived, signed state cookie, shared by /api/mobile/auth/start and its callback.
 *  (A route file may export only route handlers, so this lives outside the route.) */
export const MOBILE_OAUTH_COOKIE = "agentproof_mobile_oauth";
export const MOBILE_OAUTH_TTL = 15 * 60;
const COOKIE = MOBILE_OAUTH_COOKIE;

export function openMobileOAuthCookie(header: string | null, secret: string): { state: string; verifier: string; challenge: string } | null {
  const packed = header?.split(";").map(x => x.trim()).find(x => x.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1);
  if (!packed) return null;
  try {
    const [payload, signature] = packed.split(".");
    if (!payload || !signature || !safeEqual(sealSignature(payload, secret), signature)) return null;
    const data = JSON.parse(Buffer.from(payload, "base64url").toString()) as { state: string; verifier: string; challenge: string; expiresAt: number };
    return data.expiresAt > Date.now() && validMobileChallenge(data.challenge) ? data : null;
  } catch { return null; }
}

export function sealMobileOAuthCookie(payload: string, secret: string): string {
  const encoded = Buffer.from(payload).toString("base64url");
  return `${encoded}.${sealSignature(encoded, secret)}`;
}
function sealSignature(value: string, secret: string) { return createHmac("sha256", secret).update("mobile\0").update(value).digest("base64url"); }
function safeEqual(a: string, b: string) { const left = Buffer.from(a); const right = Buffer.from(b); return left.length === right.length && timingSafeEqual(left, right); }
