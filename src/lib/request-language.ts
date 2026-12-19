import type { AppLanguage } from "./app-language";

/**
 * The language a server-written page can know: the first Accept-Language tag, which is the device language.
 * The app's own choice is kept on the device (src/lib/app-language) and is not sent with requests, so this is
 * the app's default language; a page that can run in the app reads the stored choice instead.
 */
export function requestLanguage(headers: Headers): AppLanguage {
  const first = (headers.get("accept-language") ?? "").split(",")[0]?.trim() ?? "";
  return /^ko\b/i.test(first) ? "ko" : "en";
}
