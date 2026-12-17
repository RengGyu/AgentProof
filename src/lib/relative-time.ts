import type { AppLanguage } from "./app-language";

/** "3 days ago" / "3일 전": the inbox shows when something happened, not a timestamp to the second. */
export function formatRelativeTime(value: string, language: AppLanguage, now = Date.now()): string {
  const time = Date.parse(value);
  if (!Number.isFinite(time)) return language === "ko" ? "시간 기록 없음" : "Time not recorded";
  const seconds = Math.round((time - now) / 1000);
  const steps: Array<[Intl.RelativeTimeFormatUnit, number]> = [["year", 31536000], ["month", 2592000], ["week", 604800], ["day", 86400], ["hour", 3600], ["minute", 60]];
  const format = new Intl.RelativeTimeFormat(language, { numeric: "auto" });
  for (const [unit, size] of steps) if (Math.abs(seconds) >= size) return format.format(Math.round(seconds / size), unit);
  return language === "ko" ? "방금" : "just now";
}
