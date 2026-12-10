import { expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { ReportRowFeedback } from "./ReportRowFeedback";
import { sendReportFeedback, shownReportVerdict } from "@/lib/report-feedback";
import { reportFeedbackReview } from "@/lib/test-support/report-feedback-fixture";

const review = reportFeedbackReview(), clause = review.clauses[0];
const runtime = (status: number) => ({ request: vi.fn(async (_path: string, _init?: RequestInit) => new Response("{}", { status })) });

it("offers the four choices, a 500-character note and a disclosure, in the report's language", () => {
  const en = renderToStaticMarkup(<ReportRowFeedback reportId="r1" clause={clause} locale="en" runtime={runtime(200)} />);
  const ko = renderToStaticMarkup(<ReportRowFeedback reportId="r1" clause={clause} locale="ko" runtime={runtime(200)} />);
  for (const text of ["The verdict is wrong", "The explanation is wrong", "Something is missing", "Other", "Do not include code", 'maxLength="500"', `data-feedback-row="${clause.clauseId}"`]) expect(en).toContain(text);
  for (const text of ["판정이 틀림", "설명이 틀림", "빠진 내용 있음", "기타", "개인정보는 적지 마세요"]) expect(ko).toContain(text);
  expect(en.match(/type="radio"/g)).toHaveLength(4);
  expect(en).toMatch(/<button type="submit" disabled="">/);
});
it("names the verdict the row shows", () => {
  expect(review.clauses.map(shownReportVerdict)).toEqual(["supports", "contradicts", "unknown"]);
  const unknown = review.clauses[2];
  expect(shownReportVerdict({ ...unknown, claimFit: { core: "supports", conditions: [{ text: "c", state: "open" }] } } as never)).toBe("core_supported");
  const promoted = { ...unknown, claimFit: { version: 1, status: "core_supported", conditions: [{ text: "c", kind: "condition", state: "open" }] } } as never;
  expect(shownReportVerdict(promoted)).toBe("core_supported");
  expect(shownReportVerdict({ ...clause, sourceConflicts: [{}] } as never)).toBe("intent_conflict");
  expect(shownReportVerdict({ ...clause, changeDescriptions: [], testDescriptions: [] })).toBe("unknown");
});
it("sends only the agreed fields and reports the outcome truthfully", async () => {
  const input = { reportId: "r1", rowId: clause.clauseId, shownVerdict: "supports", category: "missing", memo: "  note " } as const;
  const ok = runtime(200);
  expect(await sendReportFeedback(ok, input)).toBe("saved");
  const [path, init] = ok.request.mock.calls[0];
  expect(path).toBe("/api/dashboard/report-feedback");
  expect(JSON.parse(String(init?.body))).toEqual({ reportId: "r1", rowId: clause.clauseId, shownVerdict: "supports", category: "missing", memo: "note" });
  expect(await sendReportFeedback(runtime(429), input)).toBe("limited");
  expect(await sendReportFeedback(runtime(503), input)).toBe("unavailable");
  expect(await sendReportFeedback(runtime(400), input)).toBe("failed");
  expect(await sendReportFeedback({ request: async () => { throw new Error("offline"); } }, input)).toBe("failed");
});
