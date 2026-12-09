import { resolveWorkspaceAccess, validWorkspaceMutation, type WorkspaceSource } from "./access";
import { csrfFailureResponse } from "@/lib/csrf";
import { noStoreJson } from "@/lib/http";
import { redactSecrets } from "@/lib/redact";
import { REPORT_FEEDBACK_CATEGORIES, REPORT_FEEDBACK_MEMO_LIMIT, REPORT_FEEDBACK_VERDICTS, type ReportFeedbackInput } from "@/lib/report-feedback";
import { recordReportFeedback, ReportFeedbackStoreError } from "@/lib/report-feedback-store";
import { isPurposeReview } from "@/lib/purpose-summary";
import { purposeTableRows } from "@/lib/shared-report-copy";
import { getSavedReport, SavedReportStoreError } from "@/lib/server-report-store";
import { TenantAuthStoreError } from "@/lib/tenant-auth";

const MAX_BODY_BYTES = 8 * 1024;
const FIELDS = new Set(["reportId", "rowId", "shownVerdict", "category", "memo"]);

export async function POST(request: Request, source: WorkspaceSource = "web") {
  try {
    const access = await resolveWorkspaceAccess(request, source);
    if (!access.authorized || !access.tenantId || !access.memberId) return noStoreJson({ error: "Sign in again to send this report." }, { status: 401 });
    if (!validWorkspaceMutation(request, source)) return csrfFailureResponse();
    const input = await readInput(request);
    if (!input) return noStoreJson({ error: "The report could not be read." }, { status: 400 });
    // The row must exist in a report this workspace owns; nothing from the report is copied.
    const saved = await getSavedReport(input.reportId, { tenantId: access.tenantId });
    const review: unknown = saved && saved.tenantId === access.tenantId && saved.availability !== "unavailable"
      ? (saved.report as { purposeReview?: unknown }).purposeReview : undefined;
    if (!isPurposeReview(review) || !purposeTableRows(review).some(row => row.clause.clauseId === input.rowId)) {
      return noStoreJson({ error: "Report row was not found." }, { status: 404 });
    }
    const result = await recordReportFeedback({ ...input, tenantId: access.tenantId, memberId: access.memberId });
    return result === "limited"
      ? noStoreJson({ error: "Too many reports today. Try again tomorrow." }, { status: 429 })
      : noStoreJson({ ok: true });
  } catch (error) {
    if (error instanceof ReportFeedbackStoreError || error instanceof SavedReportStoreError || error instanceof TenantAuthStoreError) {
      return noStoreJson({ error: "The report could not be saved. Try again." }, { status: 503 });
    }
    throw error;
  }
}

async function readInput(request: Request): Promise<ReportFeedbackInput | null> {
  const text = await request.text();
  if (Buffer.byteLength(text) > MAX_BODY_BYTES) return null;
  let body: unknown;
  try { body = JSON.parse(text); } catch { return null; }
  if (!body || typeof body !== "object" || Array.isArray(body) || Object.keys(body).some(key => !FIELDS.has(key))) return null;
  const value = body as Record<string, unknown>;
  const category = REPORT_FEEDBACK_CATEGORIES.find(item => item === value.category);
  const shownVerdict = REPORT_FEEDBACK_VERDICTS.find(item => item === value.shownVerdict);
  if (!category || !shownVerdict || !identifier(value.reportId) || !identifier(value.rowId)) return null;
  if (value.memo !== undefined && typeof value.memo !== "string") return null;
  const typed = cleanMemo(value.memo ?? "");
  if ([...typed].length > REPORT_FEEDBACK_MEMO_LIMIT) return null;
  // Masking can lengthen the text; the stored limit still holds.
  const memo = [...redactSecrets(typed)].slice(0, REPORT_FEEDBACK_MEMO_LIMIT).join("").trim();
  return { reportId: value.reportId, rowId: value.rowId, shownVerdict, category, ...(memo ? { memo } : {}) };
}

function identifier(value: unknown): value is string {
  return typeof value === "string" && value.length > 0 && value.length <= 200;
}

/** Postgres text cannot hold NUL or lone surrogates; keep only tabs and line breaks among control characters. */
function cleanMemo(value: string): string {
  return value.replace(/[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g, "").replace(/\r\n?/g, "\n").replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, "").trim();
}
