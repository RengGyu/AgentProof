import { expect, it } from "vitest";
import { formatRelativeTime } from "./relative-time";

const now = Date.parse("2026-12-18T12:00:00Z");
it("shows inbox times relative to now, in the app language, without seconds", () => {
  expect(formatRelativeTime("2026-12-18T11:59:40Z", "en", now)).toBe("just now");
  expect(formatRelativeTime("2026-12-18T11:59:40Z", "ko", now)).toBe("방금");
  expect(formatRelativeTime("2026-12-18T11:15:00Z", "en", now)).toBe("45 minutes ago");
  expect(formatRelativeTime("2026-12-15T12:00:00Z", "en", now)).toBe("3 days ago");
  expect(formatRelativeTime("2026-12-15T12:00:00Z", "ko", now)).toBe("3일 전");
  expect(formatRelativeTime("2026-12-17T12:00:00Z", "ko", now)).toBe("어제");
  expect(formatRelativeTime("not a date", "en", now)).toBe("Time not recorded");
});
