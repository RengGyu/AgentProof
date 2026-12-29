import { after } from "next/server";
import { getControlPlaneSupabaseEnv } from "./control-plane-supabase";
import { isAllowedSlackWebhookUrl, SLACK_NOTIFICATION_TIMEOUT_MS } from "./slack";

/** Same limits as public.agentproof_paid_budget; amounts are milli-KRW. */
const SOFT_STOP_MILLI_KRW = 30_000_000;
const WARNING_PERCENTS = [90, 70];
const PRICE_EXPIRY_WARNING_DAYS = 14;
const DAY_MS = 24 * 60 * 60 * 1000;
const BUDGET_READ_TIMEOUT_MS = 10_000;
const REPEAT_WINDOW_MS = 60 * 60 * 1000;

/** The user's own push, setting or access change ended these; the service did not fail. */
const USER_CAUSED_CODES = new Set([
  "github_app_pr_head_changed", "github_head_changed", "github_base_changed", "github_source_changed",
  "private-consent-required", "purpose_private_consent_required", "localization_private_access_changed",
  "grant-missing", "grant-disabled", "analysis-disabled", "github_app_grant_denied", "github_save_reports_disabled",
  "github_app_repo_not_allowed", "github_app_billing_subscription_blocked", "tenant-deletion-active"
]);
const recentCodes = new Map<string, number>();

export interface OpsFailure {
  code: string;
  attempts?: number;
  now?: Date;
}

/** Sends after the response, so Slack can neither delay nor fail an analysis. */
export function scheduleOpsFailureAlert(failure: OpsFailure): void {
  const text = opsFailureText(failure);
  if (!text) return;
  if (!process.env.SLACK_WEBHOOK_URL?.trim()) {
    logUndelivered("not_configured");
    return;
  }
  try {
    after(async () => { await sendOpsAlert(text); });
  } catch {
    logUndelivered("no_request_context");
  }
}

/** Direct requests have no job row to bound them: one alert per code per hour in each server instance. */
export function scheduleOpsRequestFailureAlert(failure: OpsFailure): void {
  const now = (failure.now ?? new Date()).getTime();
  if (now - (recentCodes.get(failure.code) ?? -Infinity) < REPEAT_WINDOW_MS) return;
  recentCodes.set(failure.code, now);
  scheduleOpsFailureAlert(failure);
}

export function opsFailureText({ code, attempts, now = new Date() }: OpsFailure): string | null {
  if (USER_CAUSED_CODES.has(code)) return null;
  const safeCode = /^[a-z0-9_-]{1,80}$/i.test(code) ? code : "unknown";
  return [
    `[DiffEvidence] ${failureTitle(safeCode)}`,
    `코드: ${safeCode}`,
    ...(attempts ? [`시도: ${attempts}회`] : []),
    `시각: ${koreanTime(now)}`
  ].join("\n");
}

/** Runs once a day from the report cleanup cron. A condition repeats daily until it clears. Never throws. */
export async function runDailyOpsCheck(now = new Date(), env = process.env): Promise<void> {
  const { url, serviceRoleKey } = getControlPlaneSupabaseEnv(env);
  if (!url || !serviceRoleKey) return;
  let warnings: string[];
  try {
    warnings = await readBudgetWarnings(url.replace(/\/+$/, ""), serviceRoleKey, now);
  } catch {
    console.warn("agentproof_ops_budget_check_failed");
    warnings = ["예산 상태를 읽지 못했습니다. 사용액과 단가표 만료를 확인할 수 없습니다."];
  }
  const delivered = warnings.length === 0 ||
    await sendOpsAlert(["[DiffEvidence] 예산 점검", ...warnings, `시각: ${koreanTime(now)}`].join("\n"), env);
  console.info("agentproof_ops_budget_check", JSON.stringify({ warnings: warnings.length, delivered }));
}

export async function sendOpsAlert(text: string, env = process.env): Promise<boolean> {
  const webhookUrl = env.SLACK_WEBHOOK_URL?.trim();
  if (!webhookUrl) return logUndelivered("not_configured");
  if (!isAllowedSlackWebhookUrl(webhookUrl)) return logUndelivered("webhook_invalid");
  try {
    const response = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
      signal: AbortSignal.timeout(SLACK_NOTIFICATION_TIMEOUT_MS)
    });
    return response.ok || logUndelivered(`http_${response.status}`);
  } catch {
    return logUndelivered("network");
  }
}

async function readBudgetWarnings(url: string, key: string, now: Date): Promise<string[]> {
  const signal = AbortSignal.timeout(BUDGET_READ_TIMEOUT_MS);
  const read = async (path: string): Promise<Array<Record<string, unknown>>> => {
    const response = await fetch(`${url}/rest/v1/${path}`, {
      cache: "no-store", headers: { apikey: key, Authorization: `Bearer ${key}` }, signal
    });
    const rows: unknown = response.ok ? await response.json() : null;
    if (!Array.isArray(rows)) throw new Error("budget_read_failed");
    return rows;
  };

  const [settings] = await read("agentproof_paid_budget_settings?select=config,paused");
  const config = settings?.config as { timeZone?: string; validUntil?: string } | null | undefined;
  if (!config?.timeZone || !config.validUntil) return ["예산 설정이 없어 모든 분석이 중단된 상태입니다."];

  const period = new Intl.DateTimeFormat("sv-SE", { timeZone: config.timeZone, year: "numeric", month: "2-digit" }).format(now);
  const [month] = await read(`agentproof_paid_budget_months?period=eq.${period}&select=paused`);
  let spent = 0;
  // PostgREST caps a page, so read until an empty one instead of trusting a page size.
  for (let offset = 0; ;) {
    const calls = await read(`agentproof_paid_budget_calls?period=eq.${period}&select=charged_milli_krw,reserved_milli_krw&order=call_id&offset=${offset}`);
    if (calls.length === 0) break;
    offset += calls.length;
    for (const call of calls) spent += Number(call.charged_milli_krw ?? call.reserved_milli_krw);
  }
  if (!Number.isFinite(spent)) throw new Error("budget_read_failed");

  const warnings: string[] = [];
  const percent = Math.floor(spent / SOFT_STOP_MILLI_KRW * 100);
  const usage = `이번 달 사용액 ${Math.round(spent / 1000).toLocaleString("en-US")}원 (30,000원의 ${percent}%)`;
  const reached = WARNING_PERCENTS.find((threshold) => percent >= threshold);
  if (settings.paused === true || month?.paused === true) warnings.push(`분석이 일시정지된 상태입니다. ${usage}`);
  else if (percent >= 100) warnings.push(`월 예산에 도달해 새 분석을 거절하는 중입니다. ${usage}`);
  else if (reached) warnings.push(`월 예산 ${reached}%를 넘었습니다. ${usage}`);

  const daysLeft = Math.ceil((Date.parse(config.validUntil) - now.getTime()) / DAY_MS);
  if (!(daysLeft > 0)) warnings.push("단가표가 만료되어 모든 분석이 중단된 상태입니다.");
  else if (daysLeft <= PRICE_EXPIRY_WARNING_DAYS) warnings.push(`단가표가 ${daysLeft}일 안에 만료됩니다. 만료되면 모든 분석이 멈춥니다.`);
  return warnings;
}

function failureTitle(code: string): string {
  if (code === "soft_stop") return "월 예산 30,000원 도달로 새 분석 거절";
  if (code === "hard_pause") return "예산 일시정지로 분석 중단";
  if (code.startsWith("budget_") && code !== "budget_call_timeout") return "예산을 확인하지 못해 분석 중단";
  return "분석 실패";
}

function koreanTime(now: Date): string {
  return `${new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Seoul", dateStyle: "short", timeStyle: "short" }).format(now)} KST`;
}

/** Fixed reason words only: never the webhook URL, message or provider body. */
function logUndelivered(reason: string): false {
  console.warn("agentproof_ops_alert_undelivered", reason);
  return false;
}
