import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ReportTopSummary } from "./ReportTopSummary";
import { reportCopy } from "./report-copy";
import { formatPurposeReview, purposeTableRows, purposeVerdict, purposeVerdictState } from "@/lib/shared-report-copy";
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
const shownLabels = (html: string) => [...html.matchAll(/<span class="report-status-text">([^<]*)<\/span>/g)].map(match => match[1]);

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

  it.each(files)("%s: accepted, not mutated, and every row verdict equals the cf9e691d snapshot", file => {
    const stored = load(file);
    const before = structuredClone(stored);
    const review = stored.purposeReview;
    expect(isPurposeReview(review)).toBe(true);
    const t = reportCopy(review.locale);
    const rows = purposeTableRows(review);
    const html = renderToStaticMarkup(<ReportTopSummary report={asReport(stored)} stored />);
    formatPurposeReview(review, { format: "markdown" });
    formatPurposeReview(review, { format: "text" });
    const expected = snapshot.reports[file.replace(".json", "")];
    expect(rows.map(row => ({ number: row.number, clauseId: row.clause.clauseId, verdict: row.verdict, purposeVerdict: purposeVerdict(row.clause, t), state: purposeVerdictState(row.clause) })))
      .toEqual(expected.map(({ shownLabel: _shown, ...row }) => row));
    expect(shownLabels(html)).toEqual(expected.map(row => row.shownLabel));
    expect(stored).toEqual(before);
  });
});
