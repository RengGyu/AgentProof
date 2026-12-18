import type { TenantAnalysisJobSummary } from "./analysis-jobs";
import { dashboardAnalysisFailureMessage } from "./github-dashboard-view-model";
import type { DashboardSavedReport } from "./github-dashboard-view-model";

export type DashboardActivityKind =
  | "report_ready"
  | "report_stale"
  | "analysis_pending"
  | "analysis_needs_attention"
  | "analysis_completed";

export interface DashboardActivityEvent {
  id: string;
  kind: DashboardActivityKind;
  occurredAt: string;
  state: "Analysis ready" | "Report stale" | "Analysis pending" | "Needs attention" | "Analysis completed";
  repositoryId?: number;
  repositoryFullName?: string;
  pullRequestNumber?: number;
  headShaPrefix?: string;
  reportId?: string;
  failure?: {
    code?: string;
    summary?: string;
  };
}

/** The stored state stays English (it also picks the icon and tone); the reader sees it in the app language. */
const ACTIVITY_STATE_KO: Readonly<Record<DashboardActivityEvent["state"], string>> = {
  "Analysis ready": "분석 완료",
  "Report stale": "이전 결과",
  "Analysis pending": "분석 대기 중",
  "Needs attention": "확인 필요",
  "Analysis completed": "분석 끝남"
};
export function activityStateLabel(state: DashboardActivityEvent["state"], language?: string): string {
  return language === "ko" ? ACTIVITY_STATE_KO[state] ?? state : state;
}

export function buildDashboardActivity(input: {
  reports: DashboardSavedReport[];
  jobs: TenantAnalysisJobSummary[];
  repositories?: Array<{ repositoryId?: number; repositoryFullName: string }>;
  limit?: number;
}): DashboardActivityEvent[] {
  const repositoryNames = new Map((input.repositories ?? [])
    .filter((repository) => typeof repository.repositoryId === "number")
    .map((repository) => [repository.repositoryId!, repository.repositoryFullName]));
  const reportKeys = new Set(input.reports.map((report) => reportKey(report)));
  const events = [
    ...input.reports.map((report) => reportEvent(report, repositoryNames)),
    ...input.jobs.flatMap((job) => jobEvents(job, reportKeys, repositoryNames))
  ];

  return events
    .sort((left, right) => right.occurredAt.localeCompare(left.occurredAt))
    .slice(0, normalizeLimit(input.limit));
}

function reportEvent(report: DashboardSavedReport, repositoryNames: Map<number, string>): DashboardActivityEvent {
  const stale = Boolean(report.staleAt);
  return {
    id: `report:${report.id}`,
    kind: stale ? "report_stale" : "report_ready",
    occurredAt: stale ? report.staleAt! : report.createdAt,
    state: stale ? "Report stale" : "Analysis ready",
    repositoryId: report.repositoryId,
    repositoryFullName: report.repositoryId ? repositoryNames.get(report.repositoryId) : undefined,
    pullRequestNumber: report.pullRequestNumber,
    headShaPrefix: safeHeadPrefix(report.headSha),
    reportId: report.id
  };
}

function jobEvents(job: TenantAnalysisJobSummary, reportKeys: Set<string>, repositoryNames: Map<number, string>): DashboardActivityEvent[] {
  if (job.status === "completed" && reportKeys.has(jobKey(job, repositoryNames))) return [];

  if (job.status === "queued" || job.status === "processing") {
    return [jobEvent(job, "analysis_pending", "Analysis pending")];
  }

  if (job.status === "failed_retryable" || job.status === "failed_terminal") {
    return [jobEvent(job, "analysis_needs_attention", "Needs attention")];
  }

  return [jobEvent(job, "analysis_completed", "Analysis completed")];
}

function jobEvent(
  job: TenantAnalysisJobSummary,
  kind: DashboardActivityKind,
  state: DashboardActivityEvent["state"]
): DashboardActivityEvent {
  return {
    id: `job:${job.id}`,
    kind,
    occurredAt: job.completedAt ?? job.updatedAt,
    state,
    repositoryId: job.repositoryId,
    repositoryFullName: job.repositoryFullName,
    pullRequestNumber: job.pullRequestNumber,
    headShaPrefix: safeHeadPrefix(job.headShaPrefix),
    ...((job.status === "failed_retryable" || job.status === "failed_terminal") && (job.errorCode || job.errorSummary)
      ? {
        failure: {
          summary: dashboardAnalysisFailureMessage({ code: job.errorCode })
        }
      }
      : {})
  };
}

function reportKey(report: DashboardSavedReport): string {
  return `repository:${report.repositoryId ?? "unknown"}:${report.pullRequestNumber ?? "unknown"}:${safeHeadPrefix(report.headSha) ?? "unknown"}`;
}

function jobKey(job: TenantAnalysisJobSummary, repositoryNames: Map<number, string>): string {
  const repositoryId = job.repositoryId ?? [...repositoryNames].find(([, name]) => name.toLowerCase() === job.repositoryFullName.toLowerCase())?.[0];
  // Old job summaries may lack an ID; resolve their name only when the grant supplies one.
  return `${repositoryId ? `repository:${repositoryId}` : job.repositoryFullName.toLowerCase()}:${job.pullRequestNumber}:${safeHeadPrefix(job.headShaPrefix) ?? "unknown"}`;
}

function safeHeadPrefix(value: string | undefined): string | undefined {
  const normalized = value?.trim().toLowerCase();
  return normalized && /^[a-f0-9]{6,64}$/.test(normalized) ? normalized.slice(0, 12) : undefined;
}

function normalizeLimit(value: number | undefined): number {
  return Number.isFinite(value) ? Math.min(Math.max(Math.trunc(value!), 1), 25) : 12;
}
