import { afterEach, beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ after: vi.fn() }));
vi.mock("next/server", () => ({ after: mocks.after }));
import { claimNextAnalysisJob, clearAnalysisJobsForTests, enqueueAnalysisJob, failAnalysisJob } from "./analysis-jobs";
import { opsFailureText, runDailyOpsCheck, scheduleOpsFailureAlert, scheduleOpsRequestFailureAlert, sendOpsAlert } from "./ops-alert";
import { operatorFailureCode } from "./purpose-failure";
import { PurposeAnalysisError } from "./purpose-runtime";

const WEBHOOK = "https://hooks.slack.com/services/T/B/secret-part";
const NOW = new Date("2026-12-29T05:03:00Z");
const ENV = { NODE_ENV: "test", SUPABASE_URL: "https://db.example", SUPABASE_SERVICE_ROLE_KEY: "service-key", SLACK_WEBHOOK_URL: WEBHOOK } as NodeJS.ProcessEnv;
let warn: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  mocks.after.mockReset();
  clearAnalysisJobsForTests();
  warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
  vi.spyOn(console, "info").mockImplementation(() => undefined);
  vi.stubEnv("SLACK_WEBHOOK_URL", WEBHOOK);
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

/** Fake PostgREST with a two-row page cap, plus Slack. */
function stubNetwork(input: { config?: unknown; paused?: boolean; monthPaused?: boolean; calls?: Array<[number | null, number]>; slackStatus?: number; dbStatus?: number }) {
  const slack: string[] = [];
  const reads: string[] = [];
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    if (url === WEBHOOK) {
      slack.push(JSON.parse(String(init?.body)).text);
      return new Response("", { status: input.slackStatus ?? 200 });
    }
    reads.push(`${init?.method ?? "GET"} ${url}`);
    if (input.dbStatus) return new Response("[]", { status: input.dbStatus });
    if (url.includes("budget_settings")) return Response.json([{ config: input.config === undefined ? { timeZone: "Asia/Seoul", validUntil: "2027-03-31T15:00:00Z" } : input.config, paused: input.paused ?? false }]);
    if (url.includes("budget_months")) return Response.json([{ paused: input.monthPaused ?? false }]);
    const offset = Number(new URL(url).searchParams.get("offset"));
    return Response.json((input.calls ?? []).slice(offset, offset + 2).map(([charged, reserved]) => ({ charged_milli_krw: charged, reserved_milli_krw: reserved })));
  }));
  return { slack, reads };
}

it("alerts once when a job fails for good, not when it will be retried", async () => {
  vi.stubEnv("AGENTPROOF_ANALYSIS_JOB_QUEUE_ENABLED", "true");
  vi.stubEnv("AGENTPROOF_ANALYSIS_JOBS_ALLOW_MEMORY", "true");
  const { slack } = stubNetwork({});
  const { id } = await enqueueAnalysisJob({
    tenantId: "tenant_a", idempotencyKey: "key-1", deliveryId: "123e4567-e89b-12d3-a456-426614174300", event: "pull_request", action: "opened", installationId: 1, repositoryId: 2,
    repositoryFullName: "private-owner/private-repo", pullRequestNumber: 7,
    pullRequestUrl: "https://github.com/private-owner/private-repo/pull/7", headSha: "a".repeat(40), saveReport: true, comment: false
  });
  const later = (minutes: number) => new Date(Date.now() + minutes * 60_000);
  const fail = async (minutes: number) => {
    const { job } = await claimNextAnalysisJob({ now: later(minutes) });
    const input = { id, claimGeneration: job!.claim_generation!, retryable: true, code: "github_fetch_failed", operatorCode: "provider_credit_balance_exhausted", summary: "private-summary", now: later(minutes + 1), maxAttempts: 2 };
    expect(await failAnalysisJob(input)).toBe(true);
    return input;
  };

  await fail(5);
  expect(mocks.after).not.toHaveBeenCalled();
  const last = await fail(30);
  expect(await failAnalysisJob(last)).toBe(false);
  expect(mocks.after).toHaveBeenCalledTimes(1);

  await mocks.after.mock.calls[0][0]();
  expect(slack).toHaveLength(1);
  expect(slack[0]).toContain("코드: provider_credit_balance_exhausted\n시도: 2회");
  expect(slack[0]).not.toMatch(/private|github\.com/);
});

it("names budget refusals, skips user-caused endings and never forwards an unsafe code", () => {
  expect(opsFailureText({ code: "soft_stop", now: NOW })).toBe("[DiffEvidence] 월 예산 30,000원 도달로 새 분석 거절\n코드: soft_stop\n시각: 2026-12-29 14:03 KST");
  expect(opsFailureText({ code: "hard_pause", now: NOW })).toContain("예산 일시정지");
  expect(opsFailureText({ code: "budget_unavailable", now: NOW })).toContain("예산을 확인하지 못해");
  for (const code of ["github_app_pr_head_changed", "github_source_changed", "private-consent-required", "grant-disabled", "tenant-deletion-active"]) {
    expect(opsFailureText({ code })).toBeNull();
  }
  expect(opsFailureText({ code: "owner/repo leaked <!channel>" })).toContain("코드: unknown");
});

it("reads the closed cause behind a generic analysis error", () => {
  expect(operatorFailureCode(new PurposeAnalysisError(new Error("provider_credit_balance_exhausted")))).toBe("provider_credit_balance_exhausted");
  expect(operatorFailureCode(new PurposeAnalysisError(new Error("free text")))).toBe("purpose_unavailable");
});

it("repeats a direct-request failure code at most hourly", () => {
  const at = (minutes: number) => new Date(NOW.getTime() + minutes * 60_000);
  scheduleOpsRequestFailureAlert({ code: "soft_stop", now: at(0) });
  scheduleOpsRequestFailureAlert({ code: "soft_stop", now: at(59) });
  scheduleOpsRequestFailureAlert({ code: "hard_pause", now: at(59) });
  expect(mocks.after).toHaveBeenCalledTimes(2);
  scheduleOpsRequestFailureAlert({ code: "soft_stop", now: at(60) });
  expect(mocks.after).toHaveBeenCalledTimes(3);
});

it("logs an undelivered alert without throwing or exposing the webhook", async () => {
  mocks.after.mockImplementation(() => { throw new Error("outside a request"); });
  expect(() => scheduleOpsFailureAlert({ code: "analysis_worker_failed" })).not.toThrow();
  stubNetwork({ slackStatus: 404 });
  expect(await sendOpsAlert("x")).toBe(false);
  vi.stubGlobal("fetch", vi.fn(async () => { throw new TypeError(WEBHOOK); }));
  expect(await sendOpsAlert("x")).toBe(false);
  expect(await sendOpsAlert("x", { NODE_ENV: "test" } as NodeJS.ProcessEnv)).toBe(false);
  expect(warn.mock.calls.map((call: unknown[]) => call[1])).toEqual(["no_request_context", "http_404", "network", "not_configured"]);
  expect(JSON.stringify(warn.mock.calls)).not.toContain("secret-part");
});

it.each([
  ["69%", { calls: [[20_999_999, 1]] }, undefined],
  ["70% across pages, counting unsettled reservations", { calls: [[10_000_000, 1], [10_000_000, 1], [null, 1_000_000]] }, "월 예산 70%를 넘었습니다. 이번 달 사용액 21,000원 (30,000원의 70%)"],
  ["90%", { calls: [[27_000_000, 1]] }, "월 예산 90%를 넘었습니다"],
  ["100%", { calls: [[30_000_000, 1]] }, "새 분석을 거절하는 중입니다"],
  ["month paused", { monthPaused: true }, "일시정지된 상태입니다"],
  ["manual pause", { paused: true }, "일시정지된 상태입니다"],
  ["15 days left", { config: { timeZone: "Asia/Seoul", validUntil: "2027-01-13T05:03:00Z" } }, undefined],
  ["14 days left", { config: { timeZone: "Asia/Seoul", validUntil: "2027-01-12T05:03:00Z" } }, "단가표가 14일 안에 만료됩니다"],
  ["expired", { config: { timeZone: "Asia/Seoul", validUntil: "2026-12-29T05:03:00Z" } }, "단가표가 만료되어"],
  ["no config", { config: null }, "예산 설정이 없어"],
  ["store down", { dbStatus: 503 }, "예산 상태를 읽지 못했습니다"]
] as Array<[string, Parameters<typeof stubNetwork>[0], string | undefined]>)("daily check: %s", async (_name, input, expected) => {
  const { slack, reads } = stubNetwork(input);
  await runDailyOpsCheck(NOW, ENV);
  expect(slack).toHaveLength(expected ? 1 : 0);
  if (expected) expect(slack[0]).toContain(expected);
  expect(reads.every((read) => read.startsWith("GET "))).toBe(true);
});

it("uses the budget calendar's month, and a dead Slack channel does not throw", async () => {
  const { reads } = stubNetwork({ calls: [[27_000_000, 1]], slackStatus: 500 });
  await expect(runDailyOpsCheck(new Date("2026-12-31T15:00:00Z"), ENV)).resolves.toBeUndefined();
  expect(reads.some((read) => read.includes("budget_calls?period=eq.2027-01&"))).toBe(true);
  expect(warn).toHaveBeenCalledWith("agentproof_ops_alert_undelivered", "http_500");
});
