import type { PurposeReview } from "./purpose-contract";
import { purposeClauseHasInterpretation } from "./purpose-summary";
import { sourceFitImplementation } from "./purpose-source-assessment";
import { purposeDisplayedFit, purposeVerdict } from "./shared-report-copy";
import { reportCopy } from "@/components/report-copy";
import type { WorkspaceClient } from "./workspace-client";

export const REPORT_FEEDBACK_CATEGORIES = ["verdict_wrong", "explanation_wrong", "missing", "other"] as const;
export type ReportFeedbackCategory = (typeof REPORT_FEEDBACK_CATEGORIES)[number];
export const REPORT_FEEDBACK_VERDICTS = ["supports", "core_supported", "contradicts", "intent_conflict", "unknown"] as const;
export type ReportFeedbackVerdict = (typeof REPORT_FEEDBACK_VERDICTS)[number];
export const REPORT_FEEDBACK_MEMO_LIMIT = 500;
export type ReportFeedbackInput = { reportId: string; rowId: string; shownVerdict: ReportFeedbackVerdict; category: ReportFeedbackCategory; memo?: string };

/** Names the verdict the row displays; the display rule itself stays in purposeVerdict. A core row shown as fit (with open conditions
 * stated) still reports the stored value "core_supported", so feedback can tell it from a row that is plainly supported. A row lowered
 * by the E87 description check sends the value it would show without that check. A row shown as a conflict for a contradicted additional
 * request (E88) likewise sends the value it showed before that display ("core_supported" or "unknown"); the row id lets triage
 * recompute the current display from the stored row. */
export function shownReportVerdict(row: PurposeReview["clauses"][number]): ReportFeedbackVerdict {
  // E87: a row the description check lowered still reports the value it showed before the check; the form's choices stay the same.
  const { descriptionCheck: _descriptionCheck, ...clause } = row;
  const before = { beforeRequestConflict: true } as const;
  if (purposeDisplayedFit(clause, before).promoted) return "core_supported";
  const [tone] = purposeVerdict(clause, reportCopy("en"), before);
  if (tone === "fit") return "supports";
  if (tone === "conflict") return "contradicts";
  if (clause.sourceConflicts?.length) return "intent_conflict";
  return clause.claimFit && purposeClauseHasInterpretation(clause) && sourceFitImplementation(clause) === "unknown" ? "core_supported" : "unknown";
}

/** unavailable: the server answered but could not store the report (e.g. its storage is not set up); failed: no answer or a rejected request. */
export type ReportFeedbackResult = "saved" | "limited" | "unavailable" | "failed";
export async function sendReportFeedback(runtime: Pick<WorkspaceClient, "request">, input: ReportFeedbackInput): Promise<ReportFeedbackResult> {
  try {
    const memo = input.memo?.trim();
    const response = await runtime.request("/api/dashboard/report-feedback", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-agentproof-csrf": "same-origin" },
      body: JSON.stringify({ reportId: input.reportId, rowId: input.rowId, shownVerdict: input.shownVerdict, category: input.category, ...(memo ? { memo } : {}) })
    });
    return response.ok ? "saved" : response.status === 429 ? "limited" : response.status >= 500 ? "unavailable" : "failed";
  } catch {
    return "failed";
  }
}
