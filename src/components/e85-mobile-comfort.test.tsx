import { readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { ReportTopSummary } from "./ReportTopSummary";
import { ReportRowFeedback } from "./ReportRowFeedback";
import { reportCopy } from "./report-copy";
import { formatPurposeReview, purposeTableRows } from "@/lib/shared-report-copy";
import { isPurposeReview } from "@/lib/purpose-summary";
import { sendReportFeedback } from "@/lib/report-feedback";
import type { DashboardReportDetail } from "@/lib/github-dashboard-view-model";

/** Real stored reports from the E85 measurement; see stored-report-display.test.tsx for the verdict snapshot. */
const fixture = (run: string) => JSON.parse(readFileSync(join(__dirname, "../lib/__fixtures__/e85-stored-reports", run + ".json"), "utf8"));
const render = (stored: Record<string, unknown>) => renderToStaticMarkup(<ReportTopSummary report={{ requirements: [], testing: { ciStatus: "unknown", lintStatus: "unknown", typecheckStatus: "unknown" }, ...stored } as unknown as DashboardReportDetail["report"]} stored />);
const detailOf = (html: string, clauseId: string) => html.slice(html.indexOf(`id="purpose-row-${clauseId}"`));

describe("E85 fix 1: a closed phone card keeps its stored row note", () => {
  const css = readFileSync(join(__dirname, "../app/reading-workspace.css"), "utf8");
  const narrow = css.slice(css.indexOf("@container purpose-comparison (max-width: 560px)"));
  it("no longer hides the note of a closed card, clamps it to three lines and joins it to the card", () => {
    expect(narrow).not.toMatch(/\.report-purpose-row-context:not\(\.is-open\)[^{]*\{\s*display:\s*none/);
    expect(narrow).not.toMatch(/\.report-purpose-row-context\.note-condition\s*\{\s*display:\s*none/);
    expect(narrow).toMatch(/\.report-purpose-row-context:not\(\.is-open\) \.report-row-text \{[^}]*line-clamp: 3/);
    expect(narrow).toMatch(/tr\.report-purpose-row:not\(\.is-open\):has\(\+ tr\.report-purpose-row-context\) \{[^}]*border-bottom: 0/);
    // An opened core card still says its open conditions once: since E91 the list leaves out those the row note shows, so the note stays.
    expect(css).not.toMatch(/\.report-purpose-row-context\.note-condition\.is-open \{ display: none; \}/);
  });
  it("renders the stored note as its own row beside the closed card (a-26: one-check mismatch, b-01: open condition)", () => {
    const a26 = fixture("a-26"), b01 = fixture("b-01");
    const html26 = render(a26), html01 = render(b01);
    expect(html26).toContain(`id="purpose-context-${a26.purposeReview.clauses[0].clauseId}"`);
    expect(html26).toContain("One of the two checks found that this does not match the code");
    expect(html01).toMatch(/report-purpose-row-context note-condition state-fit/);
    // E86 S1: b-01 is a confirmed core without a contrary signal, so its closed card reads fit with the count and keeps the stored line.
    expect(html01).toContain("코드 일치 · 조건 1개 미확인");
    expect(html01).toContain("남은 확인: </span>included, remote, stdin Taskfile에서는 override를 로드하지 않음");
  });
});

describe("E85 fix 2: an opened core card lists its conditions before the evidence", () => {
  it.each(["a-04", "a-23", "b-01", "b-14"])("%s: the condition list comes right after the scope line", run => {
    const stored = fixture(run), html = render(stored);
    const core = purposeTableRows(stored.purposeReview).find(row => row.clause.claimFit)!;
    const detail = detailOf(html, core.clause.clauseId);
    const conditions = detail.indexOf("report-condition-states"), scope = detail.indexOf("report-detail-scope");
    expect(scope).toBeGreaterThanOrEqual(0);
    // E91: a row whose only conditions are the open ones its note already shows in full has no list to place.
    if (conditions < 0) { expect(core.verdictNotes[0]?.kind).toBe("condition"); for (const c of core.clause.claimFit!.conditions.filter(c => c.kind !== "additional_request")) { expect(c.state).toBe("open"); expect(html).toContain(c.text); } return; }
    expect(conditions).toBeGreaterThan(scope);
    for (const later of ["report-summary-evidence", "report-row-reader-evidence", "report-primary-changes\"><h4>", "report-row-feedback"]) {
      const at = detail.indexOf(later);
      if (at >= 0) expect(conditions).toBeLessThan(at);
    }
  });
});

describe("E85 fix 3: a row with nothing specific to check says so plainly", () => {
  it("a purpose whose PR body and linked issue disagree points to that stored pair (a-07, ko)", () => {
    const stored = fixture("a-07"), t = reportCopy("ko"), html = render(stored);
    const [row] = purposeTableRows(stored.purposeReview);
    expect(row.clause.sourceConflicts?.length).toBeGreaterThan(0);
    expect(row.verdictNotes).toEqual([{ kind: "focus", index: 0, label: t.checkFocus, text: "PR 본문과 연결 이슈가 이 목적을 다르게 적었습니다. 펼쳐서 두 문장을 비교하세요.", complete: false }]);
    expect(html).toContain("남은 확인: </span>PR 본문과 연결 이슈가 이 목적을 다르게 적었습니다.");
    expect(formatPurposeReview(stored.purposeReview, { format: "text", part: "main" })).toContain("확인할 부분: PR 본문과 연결 이슈가 이 목적을 다르게 적었습니다.");
  });
  it("a row without a stored focus, note or mismatch shows the same plain line on screen and in exports (b-03 without its one-check mismatch)", () => {
    const stored = fixture("b-03");
    delete stored.purposeReview.clauses[0].sampleConflict;
    expect(isPurposeReview(stored.purposeReview)).toBe(true);
    const plain = "따로 확인할 부분이 적혀 있지 않습니다. 근거 코드를 목적과 직접 비교하세요.";
    expect(purposeTableRows(stored.purposeReview)[0].verdictNotes[0].text).toBe(plain);
    expect(render(stored)).toContain(plain);
    expect(formatPurposeReview(stored.purposeReview, { format: "markdown", part: "main" })).toContain(plain);
    expect(reportCopy("en").checkFocusDefault).toBe("The stored analysis names no specific part to check. Compare the cited code with the purpose.");
    expect(render(fixture("b-03"))).not.toContain(plain);
  });
});

describe("E85 fix 4: a problem report that the server cannot store is not blamed on the connection", () => {
  const input = { reportId: "r1", rowId: "row", shownVerdict: "supports", category: "verdict_wrong" } as const;
  const status = (code: number) => ({ request: vi.fn(async () => new Response("{}", { status: code })) });
  it("maps a server error (the route answers 503 while the feedback table is missing) to its own result", async () => {
    expect(await sendReportFeedback(status(503), input)).toBe("unavailable");
    expect(await sendReportFeedback(status(500), input)).toBe("unavailable");
    expect(await sendReportFeedback(status(404), input)).toBe("failed");
    expect(await sendReportFeedback({ request: async () => { throw new TypeError("Response not received"); } }, input)).toBe("failed");
  });
  it("keeps a distinct message for each language", () => {
    const source = readFileSync(join(__dirname, "ReportRowFeedback.tsx"), "utf8");
    expect(source).toContain('unavailable: "Not sent. The server could not save problem reports right now. Please try again later."');
    expect(source).toContain('unavailable: "보내지 못했습니다. 서버가 지금 신고를 저장하지 못했습니다. 나중에 다시 시도해 주세요."');
    const clause = fixture("a-14").purposeReview.clauses[0];
    expect(renderToStaticMarkup(<ReportRowFeedback reportId="r1" clause={clause} locale="ko" runtime={status(503)} />)).toContain("이 행의 문제 신고");
  });
});
