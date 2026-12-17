/** One app language for the interface and for new reports. It is stored on this device; the server keeps the same
 *  choice per repository for report generation (see PublicGitHubDashboard). Before any choice, the device language decides. */
export type AppLanguage = "en" | "ko";
export const APP_LANGUAGE_KEY = "agentproof.app.report-language.v1";
export const APP_LANGUAGE_EVENT = "agentproof:app-language";

function storage(): Storage | undefined {
  try { return (globalThis as { window?: { localStorage?: Storage } }).window?.localStorage ?? globalThis.localStorage; } catch { return undefined; }
}
export function readStoredAppLanguage(): AppLanguage | null {
  try { const value = storage()?.getItem(APP_LANGUAGE_KEY); return value === "en" || value === "ko" ? value : null; } catch { return null; }
}
export function deviceLanguage(): AppLanguage {
  const language = typeof navigator === "undefined" ? "" : navigator.language ?? "";
  return /^ko\b/i.test(language) ? "ko" : "en";
}
export function readAppLanguage(): AppLanguage { return readStoredAppLanguage() ?? deviceLanguage(); }
export function storeAppLanguage(language: AppLanguage) {
  try { storage()?.setItem(APP_LANGUAGE_KEY, language); } catch { /* storage unavailable: the repositories still keep the choice */ }
  try { globalThis.dispatchEvent?.(new CustomEvent(APP_LANGUAGE_EVENT, { detail: language })); } catch { /* no event target (tests, server) */ }
}
/** Calls back whenever the app language is chosen on this device. */
export function onAppLanguageChange(listener: (language: AppLanguage) => void): () => void {
  const handler = (event: Event) => { const value = (event as CustomEvent).detail; if (value === "en" || value === "ko") listener(value); };
  try { globalThis.addEventListener?.(APP_LANGUAGE_EVENT, handler); } catch { return () => {}; }
  return () => { try { globalThis.removeEventListener?.(APP_LANGUAGE_EVENT, handler); } catch { /* ignore */ } };
}
