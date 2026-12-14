import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as github from "@/lib/github";
import { PaidBudgetError } from "@/lib/paid-budget";
import { demoScenarios } from "@/lib/sample-data";
import { clearUsageQuotaForTests } from "@/lib/usage-quota";
import { POST as analyze } from "@/app/api/analyze/route";
import { POST as enqueue } from "@/app/api/dashboard/analyze/route";

const state = vi.hoisted(() => ({
  credential: { ok: true, token: "server-selected-test-token", kind: "installation", installationId: 321, repositoryId: 100, reportLanguage: "en" } as Record<string, unknown>,
  paid: vi.fn(),
  enqueue: vi.fn()
}));
vi.mock("@/lib/tenant-auth", async original => ({ ...await original<typeof import("@/lib/tenant-auth")>(), resolveTenantAuthAccess: async () => ({ authorized: true, tenantId: "gh_123", memberId: "github:123" }) }));
vi.mock("@/lib/github-analysis-access", () => ({ resolveGitHubAnalysisCredential: vi.fn(async () => state.credential) }));
vi.mock("@/lib/paid-budget", async original => ({ ...await original<typeof import("@/lib/paid-budget")>(), withPaidAnalysis: state.paid }));
vi.mock("@/lib/analysis-jobs", async original => ({ ...await original<typeof import("@/lib/analysis-jobs")>(), getAnalysisJobQueueStatus: () => ({ durable: true }), enqueueAnalysisJob: state.enqueue }));
vi.mock("@/lib/server-report-store", async original => ({ ...await original<typeof import("@/lib/server-report-store")>(), getSavedReportStoreStatus: () => ({ durable: true }) }));
vi.mock("@/lib/analysis-job-wake", () => ({ scheduleAnalysisJobWake: vi.fn() }));

const PR = "https://github.com/acme/repo/pull/7";
let head = "a".repeat(40);

function analyzeRequest(prUrl = PR) {
  return new Request("http://localhost/api/analyze", {
    method: "POST",
    headers: { Origin: "http://localhost", "Content-Type": "application/json", "x-agentproof-analysis-key": crypto.randomUUID() },
    body: JSON.stringify({ prUrl })
  });
}

function enqueueRequest(prUrl = PR) {
  return new Request("http://localhost/api/dashboard/analyze", {
    method: "POST",
    headers: { Origin: "http://localhost", "Content-Type": "application/json", "x-agentproof-analysis-key": crypto.randomUUID() },
    body: JSON.stringify({ prUrl })
  });
}

beforeEach(() => {
  vi.stubEnv("AGENTPROOF_TENANT_ANALYSIS_LIMIT_DISABLED", "");
  vi.stubEnv("AGENTPROOF_TENANT_ANALYSIS_DAILY_LIMIT", "2");
  head = "a".repeat(40);
  state.credential = { ok: true, token: "server-selected-test-token", kind: "installation", installationId: 321, repositoryId: 100, reportLanguage: "en" };
  // The paid scope is where provider calls start; a blocked request must never reach it.
  state.paid.mockReset().mockRejectedValue(new PaidBudgetError("hard_pause"));
  state.enqueue.mockReset().mockImplementation(async () => ({ id: crypto.randomUUID(), status: "queued", store: "supabase", durable: true, revision: 1, updatedAt: "2026-12-14T00:00:00.000Z" }));
  const input = () => ({ ...demoScenarios.clean, url: PR, repositoryPrivate: false, sourceProvenance: { origin: "github_snapshot", headSha: head } }) as unknown as Awaited<ReturnType<typeof github.buildPullRequestInput>>;
  vi.spyOn(github, "buildPullRequestInput").mockImplementation(async () => input());
  vi.spyOn(github, "buildGitHubPullRequestInput").mockImplementation(async () => input());
  vi.spyOn(github, "fetchGitHubPullRequestAnchor").mockImplementation(async () => ({ headSha: head }) as Awaited<ReturnType<typeof github.fetchGitHubPullRequestAnchor>>);
});

afterEach(() => {
  clearUsageQuotaForTests();
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe("tenant analysis limit on interactive analysis", () => {
  it("refuses a repeat of the same PR version before the paid scope, even with a new client key", async () => {
    const first = await analyze(analyzeRequest());
    expect(first.status).toBe(503);
    expect(state.paid).toHaveBeenCalledTimes(1);

    state.credential = { ...state.credential, reportLanguage: "ko" };
    const repeat = await analyze(analyzeRequest());
    const json = await repeat.json();
    expect(repeat.status).toBe(429);
    expect(json).toMatchObject({ code: "analysis_recently_requested" });
    expect(json.error).toContain("같은 PR 버전");
    expect(JSON.stringify(json)).not.toContain("acme/repo");
    expect(state.paid).toHaveBeenCalledTimes(1);

    head = "b".repeat(40);
    expect((await analyze(analyzeRequest())).status).toBe(503);
    expect(state.paid).toHaveBeenCalledTimes(2);
  });

  it("stops at the daily tenant limit across web and dashboard paths", async () => {
    await analyze(analyzeRequest());
    head = "b".repeat(40);
    const queued = await enqueue(enqueueRequest());
    expect(queued.status).toBe(202);
    expect(state.enqueue).toHaveBeenCalledTimes(1);

    head = "c".repeat(40);
    const blockedQueue = await enqueue(enqueueRequest());
    expect(blockedQueue.status).toBe(429);
    expect(await blockedQueue.json()).toMatchObject({ code: "analysis_limit_reached", error: expect.stringContaining("today's analysis limit (2)") });
    expect(state.enqueue).toHaveBeenCalledTimes(1);

    const blockedWeb = await analyze(analyzeRequest());
    expect(blockedWeb.status).toBe(429);
    expect(await blockedWeb.json()).toMatchObject({ code: "analysis_limit_reached" });
    expect(state.paid).toHaveBeenCalledTimes(1);
  });

  it("refuses a repeated dashboard request for the same head before enqueue", async () => {
    expect((await enqueue(enqueueRequest())).status).toBe(202);
    const repeat = await enqueue(enqueueRequest());
    expect(repeat.status).toBe(429);
    expect(await repeat.json()).toMatchObject({ code: "analysis_recently_requested" });
    expect(state.enqueue).toHaveBeenCalledTimes(1);
  });

  it("fails closed without starting analysis when the limit store is unavailable", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const web = await analyze(analyzeRequest());
    expect(web.status).toBe(503);
    expect(await web.json()).toMatchObject({ code: "analysis_limit_unavailable" });
    const queued = await enqueue(enqueueRequest());
    expect(queued.status).toBe(503);
    expect(await queued.json()).toMatchObject({ code: "analysis_limit_unavailable" });
    expect(state.paid).not.toHaveBeenCalled();
    expect(state.enqueue).not.toHaveBeenCalled();
  });
});
