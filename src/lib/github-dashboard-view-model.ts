import { AI_CONSENT_DECLINED_CODE, AI_CONSENT_DECLINED_MESSAGE, AI_CONSENT_DECLINED_MESSAGE_KO } from "./ai-consent";
import type { LlmSemanticOutput } from "./llm-semantic-output";
import type { EvidenceItem, EvidenceKind, GeneralPrAssessmentSummaryV1, HybridPlannerProvenance, RequirementAuthority, RequirementProofAxis, RequirementStatus } from "./types";
import type { VerificationContractStateV2 } from "./verification-contract-v2";

export interface DashboardRepositoryGrant {
  installationId: number;
  repositoryId?: number;
  repositoryFullName: string;
  enabled: boolean;
  analysisEnabled: boolean;
  saveReportsEnabled: boolean;
  commentEnabled: boolean;
  llmAnalysisMode?: "essential" | "enhanced";
  reportLanguage?: import("./tenant-report-language").ReportLanguage;
  hybridPlannerConsentVersion?: "2026-08-12.v1" | null;
  privateAnalysisConsentVersion?: "2026-09-24.v1" | null;
  repositoryPrivate?: boolean;
}

export interface DashboardSavedReport {
  id: string;
  repositoryId?: number;
  pullRequestNumber?: number;
  headSha?: string;
  priority: string;
  createdAt: string;
  staleAt?: string;
  freshness?: DashboardReportFreshness;
  copyEligible?: boolean;
  availability?: "available" | "unavailable" | "analysis_failed";
  verificationOutcome?: DashboardVerificationOutcome;
  failure?: {
    code?: string;
    summary?: string;
  };
}

export type DashboardVerificationOutcome =
  | "supported"
  | "partial"
  | "contract_missing"
  | "contract_invalid"
  | "unclear";

export type DashboardReportFreshness = "current" | "refreshing" | "refresh_failed" | "superseded" | "stale" | "unknown";

export interface DashboardReportDetail extends Omit<DashboardSavedReport, "id" | "priority" | "createdAt"> {
  id?: string;
  createdAt?: string;
  priority?: string;
  evidenceCapturedAt?: string;
  analysisContext?: "linked_issue" | "unlinked_pr" | "provided_requirement";
  report?: {
    requirements?: Array<{ requirementId: string; requirementText?: string; status: string; evidenceStatus?: RequirementStatus; sourceAuthority?: RequirementAuthority; evidenceRefs: string[]; gaps: string[]; proofAxes?: RequirementProofAxis[] }>;
    testing?: { ciStatus: string; lintStatus: string; typecheckStatus: string };
    reviewPriority?: Array<{ path: string; priority: string }>;
    evidenceIndex?: Array<{ id: string; kind?: EvidenceKind; locator?: string; codeLocation?: EvidenceItem["codeLocation"] }>;
    reprompt?: { prompt: string };
    semantic?: LlmSemanticOutput;
    semanticAnalysis?: { status: "included" | "unavailable"; attempts: 1 | 2 };
    planner?: HybridPlannerProvenance;
    reportSchemaVersion?: "verification-report.v2";
    verificationContract?: { state: VerificationContractStateV2 };
    generalPrAssessmentSummary?: GeneralPrAssessmentSummaryV1;
    authenticity?: import("./types").ReportAuthenticity;
    reviewCandidates?: import("./review-candidates").ReviewCandidatesV1;
    ordinaryDocumentationSummary?: import("./general-pr-documentation-presentation").OrdinaryDocumentationSummary;
    purposeReview?: import("./purpose-contract").PurposeReview;
  purposeAssessmentSummary?: import("./purpose-contract").PurposeAssessmentSummary;
    ordinaryStaticSummary?: import("./general-pr-static-types-presentation").OrdinaryStaticSummary;
  };
}

export interface RepositoryWorkspaceRow extends DashboardRepositoryGrant {
  reportCount: number;
  currentReportCount: number;
  latestReport?: DashboardSavedReport;
  commentsEnabled: boolean;
}

export interface QuickSummary {
  freshness: "CURRENT" | "REFRESHING" | "REFRESH FAILED" | "SUPERSEDED" | "STALE" | "SAVED";
  checkState: string;
  primaryEvidenceState: "Evidence found" | "Evidence missing" | "Some evidence linked" | "No verified evidence conclusion" | "Unavailable";
  primaryEvidenceDetail?: string;
  aiEvidenceState: "Available" | "Unavailable" | "Not requested";
  inspectFirst: string;
  githubUrl?: string;
}

const SAFE_REPOSITORY = /^[-.A-Za-z0-9_]+\/[-.A-Za-z0-9_]+$/;
const SAFE_LOCATOR = /^[A-Za-z0-9_.:@#/-]{1,240}$/;

export function isPreviewDemoEnabled(previewDemoAvailable: boolean, demo: string | undefined): boolean {
  return previewDemoAvailable && demo === "1";
}

export function toRequirementCoverageLabel(status: string): string {
  if (status === "met") return "Supported";
  if (status === "partial") return "Some evidence linked";
  if (status === "missing") return "Evidence missing";
  return "No verified evidence conclusion";
}

export function verificationOutcomeLabel(outcome: DashboardVerificationOutcome | undefined): string {
  if (outcome === "supported") return "SUPPORTED";
  if (outcome === "partial") return "PARTIALLY SUPPORTED";
  if (outcome === "contract_missing") return "CONTRACT MISSING";
  if (outcome === "contract_invalid") return "CONTRACT INVALID";
  return "UNCLEAR";
}

export function buildGitHubPullUrl(repositoryFullName: string | undefined, pullRequestNumber: number | undefined): string | undefined {
  if (!repositoryFullName || !SAFE_REPOSITORY.test(repositoryFullName) || typeof pullRequestNumber !== "number" || !Number.isSafeInteger(pullRequestNumber) || pullRequestNumber < 1) return undefined;
  return `https://github.com/${repositoryFullName}/pull/${pullRequestNumber}`;
}

export function toRepositoryWorkspaceRows(
  repositories: DashboardRepositoryGrant[],
  reports: DashboardSavedReport[]
): RepositoryWorkspaceRow[] {
  return repositories.map((repository) => {
    const scoped = reports
      .filter((report) => report.repositoryId === repository.repositoryId)
      .sort((left, right) => right.createdAt.localeCompare(left.createdAt));
    return {
      ...repository,
      reportCount: scoped.length,
      currentReportCount: scoped.filter((report) => report.copyEligible === true && report.freshness === "current").length,
      ...(scoped[0] ? { latestReport: scoped[0] } : {}),
      commentsEnabled: repository.commentEnabled
    };
  });
}

export function isActiveRepositoryGrant(repository: DashboardRepositoryGrant): boolean {
  return repository.enabled && repository.analysisEnabled &&
    (repository.repositoryPrivate !== true || repository.privateAnalysisConsentVersion === "2026-09-24.v1");
}

export function toQuickSummary(detail: DashboardReportDetail & { repositoryFullName?: string }): QuickSummary {
  const requirements = detail.report?.requirements ?? [];
  const firstRequirement = requirements.find((item) => item.gaps.length > 0) ?? requirements[0];
  const firstPriorityPath = detail.report?.reviewPriority?.map((item) => safeLocator(item.path)).find(Boolean);
  const firstEvidencePath = detail.report?.evidenceIndex?.map((item) => safeLocator(item.locator)).find(Boolean);
  const primaryEvidenceDetail = firstRequirement?.gaps[0] ??
    (firstRequirement?.status === "partial"
      ? "Some evidence is linked, but coverage is incomplete."
      : firstRequirement
        ? "Review the linked evidence for this requirement."
        : "No explicit requirement or PR objective was found.");

  return {
    freshness: freshnessLabel(detail.freshness, detail.staleAt),
    checkState: toCheckState(detail.report?.testing),
    primaryEvidenceState: toEvidenceState(firstRequirement?.status, firstRequirement?.gaps.length ?? 0),
    primaryEvidenceDetail,
    aiEvidenceState: toAiEvidenceState(detail.report),
    inspectFirst: firstPriorityPath ?? firstEvidencePath ?? "Unavailable",
    githubUrl: buildGitHubPullUrl(detail.repositoryFullName, detail.pullRequestNumber)
  };
}

function freshnessLabel(freshness: DashboardReportFreshness | undefined, staleAt: string | undefined): QuickSummary["freshness"] {
  if (freshness === "current") return "CURRENT";
  if (freshness === "refreshing") return "REFRESHING";
  if (freshness === "refresh_failed") return "REFRESH FAILED";
  if (freshness === "superseded") return "SUPERSEDED";
  if (freshness === "stale") return "STALE";
  if (freshness === "unknown") return "SAVED";
  if (staleAt) return "STALE";
  return "SAVED";
}

function toAiEvidenceState(report: DashboardReportDetail["report"]): QuickSummary["aiEvidenceState"] {
  if (report?.semantic) return "Available";
  if (report?.semanticAnalysis?.status === "unavailable") return "Unavailable";
  return "Not requested";
}

export function observedCheckResults(testing: NonNullable<DashboardReportDetail["report"]>["testing"]): Array<{ label: "CI" | "Lint" | "Typecheck"; status: "passed" | "failed" | "pending" }> {
  if (!testing) return [];
  const entries = [
    { label: "CI" as const, status: testing.ciStatus },
    { label: "Lint" as const, status: testing.lintStatus },
    { label: "Typecheck" as const, status: testing.typecheckStatus }
  ];
  return entries.filter((entry): entry is { label: "CI" | "Lint" | "Typecheck"; status: "passed" | "failed" | "pending" } =>
    entry.status === "passed" || entry.status === "failed" || entry.status === "pending");
}

function toCheckState(testing: NonNullable<DashboardReportDetail["report"]>["testing"]): QuickSummary["checkState"] {
  const observed = observedCheckResults(testing);
  const primary = observed.find((entry) => entry.status === "failed") ?? observed.find((entry) => entry.status === "pending") ?? observed[0];
  return primary ? `${primary.label} ${primary.status}` : "No check results collected";
}

function toEvidenceState(status: string | undefined, gapCount: number): QuickSummary["primaryEvidenceState"] {
  if (!status) return "Unavailable";
  if (status === "missing") return "Evidence missing";
  if (status === "partial") return "Some evidence linked";
  if (status === "unclear") return "No verified evidence conclusion";
  if (gapCount > 0) return "Evidence missing";
  return "Evidence found";
}

function safeLocator(value: string | undefined): string | undefined {
  return value && SAFE_LOCATOR.test(value) && !value.startsWith("/") && !value.includes("..") ? value : undefined;
}

// Keep private job codes/summaries in their existing store, not in reviewer-facing prose.
const ANALYSIS_FAILURE_MESSAGES: Readonly<Record<string, string>> = {
  "private-consent-required": "Private repository analysis is off until its code-analysis notice is accepted. Open repository settings to continue.",
  github_private_consent_required: "Private repository analysis is off until its code-analysis notice is accepted. Open repository settings to continue.",
  "analysis-disabled": "Analysis is off for this repository. Open repository settings to enable it.",
  "grant-disabled": "Repository access is off. Check the repository connection in Settings.",
  github_save_reports_disabled: "Saved reports are off for this repository. Open repository settings before generating a saved report.",
  github_connection_required: "Check the repository connection in Settings before generating a saved report.",
  github_install_required: "Connect this repository in Settings before generating a saved report.",
  github_private_denied: "Private repository access is unavailable. Check repository access in Settings.",
  github_reauth_required: "Sign in again before generating a saved report.",
  workspace_connection_required: "Check the repository connection in Settings before generating a saved report.",
  github_app_pr_head_changed: "The PR changed during analysis. Start a new analysis for its current version.",
  github_fetch_failed: "GitHub could not be reached. Try again shortly.",
  github_rate_limited: "GitHub is temporarily limiting requests. Wait before trying again.",
  github_secondary_rate_limited: "GitHub is temporarily limiting requests. Wait before trying again.",
  soft_stop: "The analysis limit has been reached. Wait before starting another analysis.",
  hard_pause: "Analysis is temporarily paused. Existing saved reports remain available.",
  duplicate: "Analysis is already in progress. Check saved reports before starting another.",
  analysis_limit_reached: "Your account reached its analysis limit. Existing saved reports remain available.",
  analysis_recently_requested: "This PR version was just submitted for analysis. Wait a few minutes before trying again.",
  analysis_limit_unavailable: "Analysis limits could not be checked, so no analysis was started. Try again shortly.",
  workspace_session_changed: "Sign in again before generating a saved report.",
  [AI_CONSENT_DECLINED_CODE]: AI_CONSENT_DECLINED_MESSAGE
};
const ANALYSIS_FAILURE_DEFAULT = "Analysis did not finish. Existing saved reports remain available.";

/** The same messages in Korean, chosen by the app language at display time. Servers keep sending the English text. */
const ANALYSIS_FAILURE_MESSAGES_KO: Readonly<Record<string, string>> = {
  "private-consent-required": "코드 분석 안내에 동의하기 전까지 비공개 저장소 분석은 꺼져 있습니다. 계속하려면 저장소 설정을 여세요.",
  github_private_consent_required: "코드 분석 안내에 동의하기 전까지 비공개 저장소 분석은 꺼져 있습니다. 계속하려면 저장소 설정을 여세요.",
  "analysis-disabled": "이 저장소는 분석이 꺼져 있습니다. 저장소 설정에서 켜세요.",
  "grant-disabled": "저장소 접근이 꺼져 있습니다. 설정에서 저장소 연결을 확인하세요.",
  github_save_reports_disabled: "이 저장소는 보고서 저장이 꺼져 있습니다. 저장된 보고서를 만들기 전에 저장소 설정을 여세요.",
  github_connection_required: "저장된 보고서를 만들기 전에 설정에서 저장소 연결을 확인하세요.",
  github_install_required: "저장된 보고서를 만들기 전에 설정에서 이 저장소를 연결하세요.",
  github_private_denied: "비공개 저장소에 접근할 수 없습니다. 설정에서 저장소 접근을 확인하세요.",
  github_reauth_required: "저장된 보고서를 만들기 전에 다시 로그인하세요.",
  workspace_connection_required: "저장된 보고서를 만들기 전에 설정에서 저장소 연결을 확인하세요.",
  github_app_pr_head_changed: "분석 중에 PR이 바뀌었습니다. 현재 버전으로 새 분석을 시작하세요.",
  github_fetch_failed: "GitHub에 연결하지 못했습니다. 잠시 후 다시 시도하세요.",
  github_rate_limited: "GitHub가 잠시 요청을 제한하고 있습니다. 조금 기다린 뒤 다시 시도하세요.",
  github_secondary_rate_limited: "GitHub가 잠시 요청을 제한하고 있습니다. 조금 기다린 뒤 다시 시도하세요.",
  soft_stop: "분석 한도에 도달했습니다. 다음 분석은 조금 기다린 뒤 시작하세요.",
  hard_pause: "분석이 잠시 멈춰 있습니다. 이미 저장된 보고서는 그대로 볼 수 있습니다.",
  duplicate: "이미 분석이 진행 중입니다. 새로 시작하기 전에 저장된 보고서를 확인하세요.",
  analysis_limit_reached: "계정의 분석 한도에 도달했습니다. 이미 저장된 보고서는 그대로 볼 수 있습니다.",
  analysis_recently_requested: "이 PR 버전은 방금 분석을 요청했습니다. 몇 분 뒤 다시 시도하세요.",
  analysis_limit_unavailable: "분석 한도를 확인하지 못해 분석을 시작하지 않았습니다. 잠시 후 다시 시도하세요.",
  workspace_session_changed: "저장된 보고서를 만들기 전에 다시 로그인하세요.",
  [AI_CONSENT_DECLINED_CODE]: AI_CONSENT_DECLINED_MESSAGE_KO
};
const ANALYSIS_FAILURE_DEFAULT_KO = "분석이 끝나지 않았습니다. 이미 저장된 보고서는 그대로 볼 수 있습니다.";

export function dashboardAnalysisFailureMessage(failure?: { code?: string; summary?: string }, language?: string): string {
  const ko = language === "ko";
  if (typeof failure?.code === "string" && Object.hasOwn(ANALYSIS_FAILURE_MESSAGES, failure.code)) return ko ? ANALYSIS_FAILURE_MESSAGES_KO[failure.code] : ANALYSIS_FAILURE_MESSAGES[failure.code];
  // A projected DTO has no code; accept only exact messages produced here, including legacy reads.
  if (!failure?.code && typeof failure?.summary === "string") {
    const code = Object.keys(ANALYSIS_FAILURE_MESSAGES).find(key => ANALYSIS_FAILURE_MESSAGES[key] === failure.summary || ANALYSIS_FAILURE_MESSAGES_KO[key] === failure.summary);
    if (code) return ko ? ANALYSIS_FAILURE_MESSAGES_KO[code] : ANALYSIS_FAILURE_MESSAGES[code];
  }
  return ko ? ANALYSIS_FAILURE_DEFAULT_KO : ANALYSIS_FAILURE_DEFAULT;
}

/** Safe queue acknowledgement/status; no provider payload or internal error is public. */
export interface DashboardAnalysisJob {
  id: string; revision: number; updatedAt: string;
  repositoryId: number; pullRequestNumber: number; headSha: string;
  status: 'queued' | 'running' | 'saved' | 'failed' | 'unknown' | 'superseded';
  reportId?: string;
  /** Queued because the PR's own checks are still running. */
  waitingChecks?: true;
}
export function isDashboardAnalysisJob(value: unknown): value is DashboardAnalysisJob {
  if(!value || typeof value!=='object')return false;
  const v=value as DashboardAnalysisJob;
  return typeof v.id==='string' && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v.id) &&
    Number.isSafeInteger(v.revision) && v.revision>0 && Number.isSafeInteger(v.repositoryId) && v.repositoryId>0 &&
    Number.isSafeInteger(v.pullRequestNumber) && v.pullRequestNumber>0 && /^[a-f0-9]{40}$/i.test(v.headSha) &&
    typeof v.updatedAt==='string' && Number.isFinite(Date.parse(v.updatedAt)) &&
    ['queued','running','saved','failed','unknown','superseded'].includes(v.status) &&
    (v.waitingChecks===undefined || v.waitingChecks===true) &&
    (v.reportId===undefined || typeof v.reportId==='string' && /^[a-zA-Z0-9_-]{1,180}$/.test(v.reportId));
}
