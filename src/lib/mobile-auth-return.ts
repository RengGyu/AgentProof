import type { AppLanguage } from "./app-language";

/** Where the app's sign-in tab lands when sign-in cannot finish: a short page that hands the
 *  user back to the app (the app treats a callback without a code as cancelled and closes the
 *  tab), instead of leaving them on the web site inside the tab. */
export const MOBILE_SIGN_IN_FAILED = "agentproof://auth/callback?error=sign_in_failed";

/** language: the sign-in tab is a separate browser that cannot read the app's stored choice, so callers pass the
 *  request's browser language (src/lib/request-language). */
export function mobileSignInFailure(headers: Headers, status: number, language: AppLanguage = "en") {
  headers.set("Content-Type", "text/html; charset=utf-8");
  headers.set("Cache-Control", "private, no-store");
  headers.set("Referrer-Policy", "no-referrer");
  headers.set("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'");
  headers.set("X-Robots-Tag", "noindex");
  const t = language === "ko"
    ? { lang: "ko", title: "로그인 실패", body: "로그인을 완료하지 못했습니다.", back: "DiffEvidence로 돌아가기" }
    : { lang: "en", title: "Sign-in failed", body: "Sign-in could not be completed.", back: "Return to DiffEvidence" };
  const body = `<!doctype html><html lang="${t.lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="refresh" content="0;url=${MOBILE_SIGN_IN_FAILED}"><title>${t.title}</title></head>`
    + `<body style="font-family:system-ui,sans-serif;margin:0;padding:48px 24px;text-align:center"><p>${t.body}</p>`
    + `<p><a href="${MOBILE_SIGN_IN_FAILED}" style="display:inline-block;padding:12px 20px;border-radius:8px;background:#111;color:#fff;text-decoration:none">${t.back}</a></p></body></html>`;
  return new Response(body, { status, headers });
}
