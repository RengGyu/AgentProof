import { getControlPlaneSupabaseEnv } from "./control-plane-supabase";
import type { ReportFeedbackInput } from "./report-feedback";

export class ReportFeedbackStoreError extends Error {}

export async function recordReportFeedback(input: ReportFeedbackInput & { tenantId: string; memberId: string }, env = process.env): Promise<"saved" | "limited"> {
  const shared = getControlPlaneSupabaseEnv(env);
  const url = shared.url.replace(/\/+$/, "");
  if (!url || !shared.serviceRoleKey) throw new ReportFeedbackStoreError("Report feedback requires durable storage.");
  const response = await fetch(`${url}/rest/v1/rpc/agentproof_record_report_feedback`, {
    method: "POST", cache: "no-store", signal: AbortSignal.timeout(8000),
    headers: { apikey: shared.serviceRoleKey, Authorization: `Bearer ${shared.serviceRoleKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      p_tenant: input.tenantId, p_member: input.memberId, p_report: input.reportId, p_row: input.rowId,
      p_verdict: input.shownVerdict, p_category: input.category, p_memo: input.memo ?? null
    })
  }).catch(() => { throw new ReportFeedbackStoreError("Report feedback could not be saved."); });
  const result: unknown = await response.json().catch(() => null);
  if (!response.ok || (result !== "saved" && result !== "limited")) throw new ReportFeedbackStoreError("Report feedback could not be saved.");
  return result;
}
