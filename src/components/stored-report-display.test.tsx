import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ReportTopSummary } from "./ReportTopSummary";
import { reportCopy } from "./report-copy";
import { formatPurposeReview, purposeDisplayedFit, purposeTableRows, purposeVerdict, purposeVerdictState } from "@/lib/shared-report-copy";
import { isPurposeReview } from "@/lib/purpose-summary";
import type { DashboardReportDetail } from "@/lib/github-dashboard-view-model";

/**
 * Real stored reports (E85 measurement, public PR text only) and the per-row verdicts the unmodified
 * screen derived from them at cf9e691d. Display changes must leave every one of these verdicts as it was.
 */
const dir = join(__dirname, "../lib/__fixtures__/e85-stored-reports");
const snapshot = JSON.parse(readFileSync(join(dir, "verdict-snapshot.json"), "utf8")) as {
  generatedFrom: string;
  reports: Record<string, { number: number; clauseId: string; verdict: [string, string]; purposeVerdict: [string, string]; state: string; shownLabel: string }[]>;
};
const files = readdirSync(dir).filter(file => /^[ab]-\d+\.json$/.test(file)).sort();
const load = (file: string) => JSON.parse(readFileSync(join(dir, file), "utf8"));
const asReport = (stored: Record<string, unknown>) => ({ requirements: [], testing: { ciStatus: "unknown", lintStatus: "unknown", typecheckStatus: "unknown" }, ...stored }) as unknown as DashboardReportDetail["report"];
// A fit row with open conditions shows two chips; together they read as the stored label.
const shownLabels = (html: string) => [...html.matchAll(/<span class="report-status-text">([^<]*)<\/span>(?:<span class="report-open-chip"><svg[\s\S]*?<\/svg>([^<]*)<\/span>)?/g)].map(match => match[2] ? `${match[1]} · ${match[2]}` : match[1]);

describe("stored reports keep their verdicts through display changes", () => {
  it("covers every verdict state, both languages and a limited report", () => {
    expect(snapshot.generatedFrom).toBe("cf9e691d");
    expect(files.map(file => file.replace(".json", ""))).toEqual(Object.keys(snapshot.reports).sort());
    const states = new Set(Object.values(snapshot.reports).flat().map(row => row.state));
    expect([...states].sort()).toEqual(["check", "conflict", "core", "fit"]);
    const locales = new Set(files.map(file => load(file).purposeReview.locale));
    expect([...locales].sort()).toEqual(["en", "ko"]);
    expect(files.some(file => load(file).purposeReview.completionFallbacks?.some((f: { origin: string }) => f.origin === "writer_cannot_write"))).toBe(true);
  });

  // E86 S1: the only intended difference from the cf9e691d display is a confirmed-core row with no contrary signal, shown as fit.
  const e86 = JSON.parse(readFileSync(join(dir, "verdict-snapshot-e86.json"), "utf8")) as { reports: typeof snapshot.reports };
  it.each(files)("%s: accepted, not mutated, and every row verdict equals the cf9e691d snapshot except promoted core rows", file => {
    const stored = load(file);
    const before = structuredClone(stored);
    const review = stored.purposeReview;
    expect(isPurposeReview(review)).toBe(true);
    const t = reportCopy(review.locale);
    const rows = purposeTableRows(review);
    const html = renderToStaticMarkup(<ReportTopSummary report={asReport(stored)} stored />);
    formatPurposeReview(review, { format: "markdown" });
    formatPurposeReview(review, { format: "text" });
    const key = file.replace(".json", "");
    const expected = snapshot.reports[key];
    const shown = rows.map(row => ({ number: row.number, clauseId: row.clause.clauseId, verdict: row.verdict, purposeVerdict: purposeVerdict(row.clause, t), state: purposeVerdictState(row.clause) }));
    const promoted = rows.map(row => purposeDisplayedFit(row.clause).promoted);
    expected.forEach((row, i) => {
      const { shownLabel: _shown, ...stable } = row;
      if (!promoted[i]) return expect(shown[i]).toEqual(stable);
      expect(row.state).toBe("core");
      expect(shown[i]).toMatchObject({ number: row.number, clauseId: row.clauseId, state: "fit" });
      expect(shown[i].verdict[0]).toBe("fit");
      expect(shown[i].verdict[1]).toMatch(review.locale === "ko" ? /^코드 일치 · 조건 \d+개 미확인$/ : /^Source aligned · \d+ conditions? not confirmed$/);
      expect(shown[i].purposeVerdict).toEqual(shown[i].verdict);
    });
    expect(shownLabels(html)).toEqual(expected.map((row, i) => promoted[i] ? shown[i].verdict[1] : row.shownLabel));
    // The displayed verdicts themselves are pinned by their own snapshot.
    expect(shown.map((row, i) => ({ ...row, shownLabel: shownLabels(html)[i] }))).toEqual(e86.reports[key]);
    expect(stored).toEqual(before);
  });
});
