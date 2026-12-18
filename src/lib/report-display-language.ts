import { isReportLanguage, type ReportLanguage } from "./tenant-report-language";

/**
 * The language a stored report is read in: its body and every label inside it.
 * It never follows the app language setting; the page around a report does.
 *
 * Rule, in order:
 * 1. `purposeReview.locale` when stored ("en" or "ko").
 * 2. A report without that field (older format) is Korean when its generated reading text contains a
 *    Hangul syllable (U+AC00–U+D7A3), otherwise English. Generated reading text is the purpose review's
 *    written sentences (purposes, change and test descriptions, reader rows and summary), or, for a
 *    report without a purpose review, the requirement reviewer notes.
 *    Quoted source text (PR title, requirement text, source quotations) is not looked at: a Korean PR
 *    can still have produced an English report.
 * 3. Anything else reads as English.
 */
export function reportDisplayLanguage(report: unknown): ReportLanguage {
  const value = record(report) ? report : {};
  const review = record(value.purposeReview) ? value.purposeReview : undefined;
  if (review && isReportLanguage(review.locale)) return review.locale;
  return generatedText(value, review).some(text => HANGUL_SYLLABLE.test(text)) ? "ko" : "en";
}

/** Same rule for a bare purpose review (components that only hold `purposeReview`). */
export function purposeReviewDisplayLanguage(review: unknown): ReportLanguage {
  return reportDisplayLanguage({ purposeReview: review });
}

const HANGUL_SYLLABLE = /[가-힣]/;

function generatedText(report: Record<string, unknown>, review: Record<string, unknown> | undefined): string[] {
  if (review) {
    const clauses = Array.isArray(review.clauses) ? review.clauses.filter(record) : [];
    const summary = record(review.readerSummary) && Array.isArray(review.readerSummary.blocks) ? review.readerSummary.blocks : [];
    return [
      ...texts(summary),
      ...clauses.flatMap(clause => [
        ...strings(clause.purpose),
        ...texts(clause.changeDescriptions),
        ...texts(clause.testDescriptions),
        ...(record(clause.readerRow) ? [...texts([clause.readerRow.change]), ...texts(clause.readerRow.notes)] : [])
      ])
    ];
  }
  const requirements = Array.isArray(report.requirements) ? report.requirements.filter(record) : [];
  return requirements.flatMap(requirement => strings(requirement.reviewerNote));
}

function texts(value: unknown): string[] {
  return Array.isArray(value) ? value.flatMap(item => record(item) ? strings(item.text) : []) : [];
}
function strings(value: unknown): string[] {
  return typeof value === "string" ? [value] : [];
}
function record(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}
