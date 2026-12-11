import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ReportTopSummary } from "./ReportTopSummary";
import { formatPurposeReview } from "@/lib/shared-report-copy";
import { shownReportVerdict } from "@/lib/report-feedback";
import type { DashboardReportDetail } from "@/lib/github-dashboard-view-model";

/**
 * E87: stored reports without a description check must render byte for byte as before the check existed.
 * The hashes were taken at 0c596e58 (before any E87 code); E87_WRITE_DISPLAY_BYTES=1 rewrites them.
 */
const dir = join(__dirname, "../lib/__fixtures__/e85-stored-reports");
const bytesFile = join(dir, "display-bytes-e86.json");
const files = readdirSync(dir).filter(file => /^[ab]-\d+\.json$/.test(file)).sort();
const load = (file: string) => JSON.parse(readFileSync(join(dir, file), "utf8"));
const asReport = (stored: Record<string, unknown>) => ({ requirements: [], testing: { ciStatus: "unknown", lintStatus: "unknown", typecheckStatus: "unknown" }, ...stored }) as unknown as DashboardReportDetail["report"];
const sha = (text: string) => createHash("sha256").update(text).digest("hex");
function surfaces(stored: { purposeReview: Parameters<typeof formatPurposeReview>[0] }) {
  const review = stored.purposeReview;
  return {
    html: sha(renderToStaticMarkup(<ReportTopSummary report={asReport(stored)} stored />)),
    markdown: sha(formatPurposeReview(review, { format: "markdown" })),
    text: sha(formatPurposeReview(review, { format: "text" })),
    main: sha(formatPurposeReview(review, { format: "markdown", part: "main" })),
    details: sha(formatPurposeReview(review, { format: "markdown", part: "details" })),
    feedback: review.clauses.map(shownReportVerdict),
  };
}

describe("stored reports display byte-identically", () => {
  if (process.env.E87_WRITE_DISPLAY_BYTES === "1") {
    it("writes the pinned hashes", () => {
      writeFileSync(bytesFile, JSON.stringify({ generatedFrom: "0c596e58", reports: Object.fromEntries(files.map(file => [file.replace(".json", ""), surfaces(load(file))])) }, null, 1) + "\n");
    });
    return;
  }
  const pinned = JSON.parse(readFileSync(bytesFile, "utf8")) as { generatedFrom: string; reports: Record<string, ReturnType<typeof surfaces>> };
  it("pins every stored fixture", () => {
    expect(pinned.generatedFrom).toBe("0c596e58");
    expect(Object.keys(pinned.reports)).toEqual(files.map(file => file.replace(".json", "")));
  });
  it.each(files)("%s: screen, Markdown, text and feedback values equal the pre-E87 bytes", file => {
    expect(surfaces(load(file))).toEqual(pinned.reports[file.replace(".json", "")]);
  });
});
