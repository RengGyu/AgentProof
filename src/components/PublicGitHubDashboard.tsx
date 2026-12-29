"use client";
import {reportCopy} from "./report-copy";
import { reportViewCopy } from "./report-view-copy";
import { ReportOriginalTextNote, ReportText, ReportTextScope, Verbatim } from "./ReportText";
import { useAppLanguage } from "./AppLanguageText";
import { reportDisplayLanguage } from "@/lib/report-display-language";
import { webWorkspaceClient, type WorkspaceClient } from "@/lib/workspace-client";
import { presentOrdinaryDocumentationSummary } from "@/lib/general-pr-documentation-presentation";
import { presentOrdinaryStaticSummary } from "@/lib/general-pr-static-types-presentation";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { RepositoryPullRequestWorkspace, type PullRequestWorkspaceCache } from "./RepositoryCommitBrowser";
import { ReportTopSummary, type CodeOrigin } from "./ReportTopSummary";
import { DiffEvidenceMark } from "./DiffEvidenceMark";
import { useDetailsMenuDismissal } from "./details-menu";
import { settingsCopy, type SettingsCopy } from "./settings-copy";
import { loadingState } from "./loading-state";
import { WorkspaceSignIn } from "./WorkspaceSignIn";
import { ReportCodeViewer, clearReportCodeCache } from "./ReportCodeViewer";
import { citedPurposeReferences, PurposeCodeEvidence, readablePurposeReferenceIds, type CodeSelection } from "./PurposeCodeEvidence";
import {
  ArrowLeft,
  Bell,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clipboard,
  Clock3,
  ExternalLink,
  FileCheck2,
  FolderGit2,
  Github,
  History,
  Info,
  Link2,
  Loader2,
  MoreHorizontal,
  Code2,
  RotateCw,
  Settings,
  Trash2,
  X,
  XCircle
} from "lucide-react";
import { activityStateLabel, type DashboardActivityEvent } from "@/lib/dashboard-activity";
import { uiText } from "@/lib/ui-text";
import {
  isActiveRepositoryGrant,
  dashboardAnalysisFailureMessage,
  observedCheckResults,
  toQuickSummary,
  toRepositoryWorkspaceRows,
  type DashboardReportDetail,
  type DashboardRepositoryGrant,
  type DashboardSavedReport
} from "@/lib/github-dashboard-view-model";
import { toDashboardRequirementViewModels } from "@/lib/dashboard-requirement-view-model";
import { presentGeneralPrAssessmentSummary } from "@/lib/general-pr-assessment-presentation";
import { RequirementEvidenceList } from "@/components/RequirementEvidenceList";
import { PrEvidenceReview } from "@/components/PrEvidenceReview";
import { buildDashboardPrEvidenceReview, buildDashboardCodeItems } from "@/lib/pr-evidence-review";
import {
  createRepositorySelectionGate,
  dashboardRepositoryLoadFailureMessage,
  githubAppSetupResultMessage,
  githubLoginResultMessage,
  githubOnboardingStartFailureMessage,
  githubRepositoryConnectionFailureMessage
} from "@/lib/github-onboarding-client";
import { AI_CONSENT_DECLINED_CODE, AI_CONSENT_DECLINED_MESSAGE } from "@/lib/ai-consent";
import {
  resolveRepositorySelectionLoad,
  type RepositorySelectionLoadResult
} from "@/lib/repository-selection-state";
import type { ReportLanguage } from "@/lib/tenant-report-language";
import { deviceLanguage, readStoredAppLanguage, storeAppLanguage } from "@/lib/app-language";
import { formatRelativeTime } from "@/lib/relative-time";
import { BackButton } from "./BackButton";
import { dashboardReportToJson, dashboardReportToMarkdown, selectedReportToText } from "@/lib/dashboard-report-export";
import { prepareCurrentDashboardDetailForCopy } from "@/lib/dashboard-copy-revalidation";
import { writeDeferredTextWithBrowserFallback, writeTextWithBrowserFallback } from "@/lib/browser-clipboard";
import { isCopyEligibleReport, partitionVisibleRepositoryReports, reportWorkspaceStatusLabel } from "@/lib/dashboard-report-list";

interface Repository { id: number; fullName: string; private: boolean; }
interface ExistingInstallation { installationId: number; accountLogin: string; }
type WorkspaceScreen = "repositories" | "settings";
type RepositorySetting = "analysisEnabled" | "saveReportsEnabled" | "commentEnabled" | "hybridPlannerConsent" | "reportLanguage";
const DASHBOARD_REFRESH_INTERVAL_MS = 60_000;
const DASHBOARD_REPORT_LIST_LIMIT = 5;

const PREVIEW_DEMO_REPOSITORIES: DashboardRepositoryGrant[] = [{
  installationId: 999,
  repositoryId: 101,
  repositoryFullName: "sample-org/checkout-service",
  enabled: true,
  analysisEnabled: true,
  saveReportsEnabled: true,
  commentEnabled: false
}];

const PREVIEW_DEMO_REPORTS: DashboardSavedReport[] = [{
  id: "preview-report-current",
  repositoryId: 101,
  pullRequestNumber: 42,
  headSha: "7cf2a98bf1d4c2508a0668da80c45151fca856d1",
  priority: "medium",
  createdAt: "2026-08-06T07:00:00.000Z",
  freshness: "current",
  copyEligible: true,
  verificationOutcome: "partial"
}, {
  id: "preview-report-stale",
  repositoryId: 101,
  pullRequestNumber: 42,
  headSha: "1b7a6e35b3ac00d94a7e7ea9d8e4bb178d5c7bd2",
  priority: "medium",
  createdAt: "2026-08-05T20:00:00.000Z",
  staleAt: "2026-08-06T07:00:00.000Z",
  freshness: "stale",
  copyEligible: false
}];

const PREVIEW_DEMO_DETAIL: DashboardReportDetail = {
  ...PREVIEW_DEMO_REPORTS[0],
  report: {
    requirements: [{ requirementId: "req_1", requirementText: "Requirement req_1", status: "partial", evidenceRefs: ["ev_12", "ev_18"], gaps: ["Evidence gap recorded."] }],
    testing: { ciStatus: "passed", lintStatus: "unknown", typecheckStatus: "pending" },
    reviewPriority: [{ path: "src/checkout/validation.ts", priority: "medium" }],
    evidenceIndex: [{ id: "ev_12", locator: "src/checkout/validation.ts" }],
    reprompt: { prompt: "Add bounded evidence for the requirement, then rerun the relevant check." },
    semantic: {
      requirement_evidence_relations: [],
      requirement_assessments: [{ requirement_id: "req_1", requirement_summary: "Validate the submitted checkout data before processing.", evidence_support: "partial_evidence_present", summary: "The supplied evidence covers the main validation path, but does not show focused coverage for the exceptional path.", evidence_ids: ["ev_12"], uncertainty: "medium" }],
      evidence_gaps: [{ requirement_id: "req_1", gap_type: "missing_test_evidence", priority: "high", description: "A focused test for the exceptional input path is not available.", review_impact: "The reviewer cannot trace that path from the supplied evidence.", needed_evidence: "A focused test or execution reference.", evidence_ids: ["ev_12"], uncertainty: "medium" }],
      review_targets: [{ target_type: "file", target_evidence_id: "ev_12", priority: "high", reason: "This file contains the validation branch relevant to the requirement.", inspection_goal: "Confirm how exceptional input is handled.", requirement_ids: ["req_1"], evidence_ids: ["ev_12"], uncertainty: "medium" }],
      remediation_requests: [{ requirement_id: "req_1", request_type: "add_or_update_test", priority: "high", instruction: "Add or link focused evidence for the exceptional input path.", rationale: "The supplied evidence does not directly exercise that path.", expected_evidence: "A focused test and its associated execution evidence.", evidence_ids: ["ev_12"], uncertainty: "medium" }],
      uncertainties: []
    }
  }
};

const PREVIEW_DEMO_ACTIVITY: DashboardActivityEvent[] = [{
  id: "report:preview-report-current",
  kind: "report_ready",
  occurredAt: "2026-08-06T07:00:00.000Z",
  state: "Analysis ready",
  repositoryId: 101,
  pullRequestNumber: 42,
  headShaPrefix: "7cf2a98bf1d4",
  reportId: "preview-report-current"
}, {
  id: "report:preview-report-stale",
  kind: "report_stale",
  occurredAt: "2026-08-06T07:00:00.000Z",
  state: "Report stale",
  repositoryId: 101,
  pullRequestNumber: 42,
  headShaPrefix: "1b7a6e35b3ac",
  reportId: "preview-report-stale"
}];

/** deviceSettings: native-only controls (push notifications) rendered inside Settings, not over the dashboard. */
export function PublicGitHubDashboard({ installationId, githubAppResult, loginResult, previewDemoEnabled = false, runtime = webWorkspaceClient, initialReportId, deviceSettings }: { installationId?: string; githubAppResult?: string; loginResult?: string; previewDemoEnabled?: boolean; runtime?: WorkspaceClient; initialReportId?: string; deviceSettings?: ReactNode }) {
  const [demoMode] = useState(previewDemoEnabled);
  const [signedIn, setSignedIn] = useState(previewDemoEnabled);
  const [sessionStatus, setSessionStatus] = useState<"checking" | "ready" | "error">(previewDemoEnabled ? "ready" : "checking");
  const [activeInstallationId, setActiveInstallationId] = useState(installationId);
  const [existingInstallations, setExistingInstallations] = useState<ExistingInstallation[]>([]);
  const [repositorySelection, setRepositorySelection] = useState<RepositorySelectionLoadResult>({ status: "idle", repositories: [], message: "" });
  const [repositorySelectionReload, setRepositorySelectionReload] = useState(0);
  const [connectedRepositories, setConnectedRepositories] = useState<DashboardRepositoryGrant[]>(previewDemoEnabled ? PREVIEW_DEMO_REPOSITORIES : []);
  const [repositoriesLoading, setRepositoriesLoading] = useState(!previewDemoEnabled);
  const [reportsLoading, setReportsLoading] = useState(!previewDemoEnabled);
  const [activityLoading, setActivityLoading] = useState(!previewDemoEnabled);
  const [repositoriesError, setRepositoriesError] = useState("");
  const [inboxActionError, setInboxActionError] = useState("");
  const [repositorySelectionPending, setRepositorySelectionPending] = useState(false);
  const [privateRepositoryChoice, setPrivateRepositoryChoice] = useState<Repository | null>(null);
  // Paid actions wait for an explicit yes: connecting a public repository (turns on automatic analysis) and clearing the inbox.
  const [publicRepositoryChoice, setPublicRepositoryChoice] = useState<Repository | null>(null);
  const [confirmClearInbox, setConfirmClearInbox] = useState(false);
  const clearInboxTrigger = useRef<HTMLButtonElement>(null);
  const privateChoiceRef = useRef<HTMLElement>(null);
  // Settings opens from the workspace menu; its Back returns focus there instead of dropping it.
  const menuTriggerRef = useRef<HTMLElement>(null);
  // The repository row that opened the private-analysis choice; Cancel and Escape return focus to it.
  const privateChoiceTrigger = useRef<HTMLElement | null>(null);
  // An aria-modal choice takes focus when it opens, which also brings it into view.
  useEffect(() => { if (privateRepositoryChoice) privateChoiceRef.current?.focus(); }, [privateRepositoryChoice?.id]);
  const [commentEnabledOnConnect, setCommentEnabledOnConnect] = useState(false);
  const [hybridPlannerConsentOnConnect, setHybridPlannerConsentOnConnect] = useState(false);
  const [privateAnalysisConsentOnConnect, setPrivateAnalysisConsentOnConnect] = useState(false);
  const [message, setMessage] = useState("");
  // The GitHub App callback's plain post-install result (?githubApp=), or a failed GitHub login (?login=); shown until the next setup attempt.
  const [setupNotice, setSetupNotice] = useState(() => githubAppSetupResultMessage(githubAppResult) || githubLoginResultMessage(loginResult));
  const [reportsError, setReportsError] = useState("");
  const [activityError, setActivityError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [selectedActivity, setSelectedActivity] = useState<DashboardActivityEvent | null>(null);
  const repositoriesRequest = useRef(0);
  const reportsRequest = useRef(0);
  const activityRequest = useRef(0);
  const detailRequest = useRef(0);
  const accountEpoch = useRef(0);
  const clearingInbox = useRef(false);
  const inboxCutoff = useRef<string | null>(null);
  const [inboxClearPending, setInboxClearPending] = useState(false);
  const [reportLoad, setReportLoad] = useState<{ id: string; state: "loading" | "unavailable" } | null>(null);
  const [reports, setReports] = useState<DashboardSavedReport[]>(previewDemoEnabled ? PREVIEW_DEMO_REPORTS : []);
  const [activity, setActivity] = useState<DashboardActivityEvent[]>(previewDemoEnabled ? PREVIEW_DEMO_ACTIVITY : []);
  const [loadedDetail, setDetail] = useState<DashboardReportDetail | null>(previewDemoEnabled ? PREVIEW_DEMO_DETAIL : null);
  const [selectedRepositoryId, setSelectedRepositoryId] = useState<number | undefined>(previewDemoEnabled ? 101 : undefined);
  const [screen, setScreen] = useState<WorkspaceScreen>("repositories");
  const [showDetailedEvidence, setShowDetailedEvidence] = useState(false);
  const [reportPickerOpen, setReportPickerOpen] = useState(false);
  const [repositoryPickerOpen, setRepositoryPickerOpen] = useState(false);
  const [inboxOpen, setInboxOpen] = useState(false);
  const [readActivityIds, setReadActivityIds] = useState<string[]>([]);
  // The latest read set, so marks made before the next render build on each other.
  const latestReadActivityIds = useRef<string[]>([]);
  const [githubReauthRequired, setGithubReauthRequired] = useState(false);
  const [settingsPending, setSettingsPending] = useState<string | null>(null);
  const [logoutPending, setLogoutPending] = useState(false);
  const [loginPending, setLoginPending] = useState(false);
  const loginStarted = useRef(false);
  const installStarted = useRef(false);
  const [reportListExpanded, setReportListExpanded] = useState(false);
  const [unavailableHistoryExpanded, setUnavailableHistoryExpanded] = useState(false);
  const repositorySelectionGate = useRef(createRepositorySelectionGate());
  // Load the per-browser read set after mount so server and first client render match.
  useEffect(() => { latestReadActivityIds.current = readStoredActivityIds(); setReadActivityIds(latestReadActivityIds.current); }, []);
  // Report language is one app-wide choice. The server still reads it per repository, so choosing it
  // saves it on every connected repository, and repositories connected later are brought in line.
  // appLanguagePref is only an explicit choice; before one, the screen follows the device language like the other
  // screens. Both are read after mount so server and client match. In the app the shown language is also the one
  // saved for new reports, chosen or not: an unsaved device default would show Korean and write English reports.
  const [appLanguagePref, setAppLanguagePref] = useState<ReportLanguage | null>(null);
  const [deviceAppLanguage, setDeviceAppLanguage] = useState<ReportLanguage | null>(null);
  useEffect(() => { setAppLanguagePref(readStoredAppLanguage()); setDeviceAppLanguage(deviceLanguage()); }, []);
  const languageAligned = useRef(new Set<string>());
  // The last repository used comes back after a restart instead of the first one in the list.
  useEffect(() => { if (!previewDemoEnabled && selectedRepositoryId) storeLastRepositoryId(selectedRepositoryId); }, [selectedRepositoryId]);
  useEffect(() => {
    // Drop the one-time result from the address so a reload does not repeat it.
    if ((!githubAppResult && !loginResult) || typeof window === "undefined") return;
    const url = new URL(window.location.href);
    if (!url.searchParams.has("githubApp") && !url.searchParams.has("login")) return;
    url.searchParams.delete("githubApp");
    url.searchParams.delete("login");
    window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
  }, [githubAppResult, loginResult]);
  const selectedReportRef = useRef<HTMLElement>(null);
  const focusSelectedReport = useRef(false);
  const prListRef = useRef<HTMLDivElement>(null);
  const focusPrList = useRef(false);
  // Where the PR list was scrolled when a report replaced it, so Back returns to the same place.
  const prListScroll = useRef<number | null>(null);
  const [prHistory, setPrHistory] = useState<DashboardSavedReport[]>([]);
  // In-memory only, for this signed-in page: reopening a PR list or report is instant.
  const prWorkspaceCache = useRef<PullRequestWorkspaceCache>(new Map());
  const reportDetailCache = useRef(new Map<string, DashboardReportDetail>());
  const repositorySelectionCache = useRef<{ installationId: string; reload: number; result: RepositorySelectionLoadResult } | null>(null);
  const [repositoryFilter, setRepositoryFilter] = useState("");
  const [wideLayout, setWideLayout] = useState(false);
  // The repository picker and the workspace menu close on an outside press, focus leaving, Escape and a choice.
  useDetailsMenuDismissal();

  const repositoryRows = useMemo(
    () => toRepositoryWorkspaceRows(connectedRepositories, reports),
    [connectedRepositories, reports]
  );
  const activeRepositoryRows = repositoryRows.filter(isActiveRepositoryGrant);
  const workspaceRepositoryRows = runtime.inPlacePrReports ? repositoryRows.filter(repository => repository.enabled) : activeRepositoryRows;
  const visibleRepositoryRows = screen === "settings" ? repositoryRows : workspaceRepositoryRows;
  const selectedRepository = visibleRepositoryRows.find((repository) => repository.repositoryId === selectedRepositoryId)
    ?? ((loadedDetail?.repositoryId === selectedRepositoryId || selectedActivity?.repositoryId === selectedRepositoryId)
      ? repositoryRows.find((repository) => repository.repositoryId === selectedRepositoryId) : undefined)
    ?? (loadedDetail?.repositoryId === selectedRepositoryId && loadedDetail ? undefined : visibleRepositoryRows[0]);
  const appLanguage: ReportLanguage = appLanguagePref ?? deviceAppLanguage ?? "en";
  const savedLanguage = appLanguagePref ?? (runtime.subscribeResume ? deviceAppLanguage : null); // only the app client has subscribeResume
  const ui = settingsCopy(appLanguage);
  const detail = loadedDetail && (loadedDetail.repositoryId === selectedRepositoryId || loadedDetail.repositoryId === selectedRepository?.repositoryId) ? loadedDetail : null;
  const readingReport = Boolean(detail || reportLoad) && !reportPickerOpen;
  const reportPartitions = partitionVisibleRepositoryReports(reports, detail?.repositoryId ?? selectedRepository?.repositoryId);
  const selectedReports = reportPartitions.primary;
  const unavailableHistoryReports = reportPartitions.unavailableHistory;
  const displayedReports = reportListExpanded
    ? selectedReports
    : selectedReports.slice(0, DASHBOARD_REPORT_LIST_LIMIT);
  const selectedRepositoryName = selectedRepository?.repositoryFullName ?? (detail?.repositoryId ? ui.repositoryNumber(detail.repositoryId) : undefined);
  const [workspaceResumeKey, setWorkspaceResumeKey] = useState(0);
  // Polling returns new arrays; only changed report metadata should reload PRs/history.
  const reportsRefreshKey = JSON.stringify(reports
    .filter(report => report.repositoryId === selectedRepository?.repositoryId)
    .sort((a, b) => a.id.localeCompare(b.id)));
  const quickSummary = detail
    ? toQuickSummary({ ...detail, repositoryFullName: repositoryLabel(detail.repositoryId, connectedRepositories, ui) })
    : null;
  const unreadActivityCount = activity.filter((event) => !readActivityIds.includes(event.id)).length;
  const failedReads = [["repositories", repositoriesError], ["reports", reportsError], ["activity", activityError]].filter(([, error]) => error);
  const sessionExpiredMessage = dashboardRepositoryLoadFailureMessage(401, undefined);
  const workspaceSessionExpired = failedReads.some(([, error]) => error === sessionExpiredMessage);
  const accessDeniedMessage = dashboardRepositoryLoadFailureMessage(403, undefined);
  const workspaceAccessDenied = failedReads.some(([, error]) => error === accessDeniedMessage);
  // What the empty reader is waiting for, in the same order as its error and empty texts below.
  const readerLoading = detail || reportLoad ? null
    : !selectedRepository && (repositoriesLoading || repositoriesError) ? (repositoriesError ? null : ui.loadingRepositories)
    : (!selectedRepository || (selectedReports.length === 0 && unavailableHistoryReports.length === 0)) && reportsLoading && !reportsError ? ui.loadingSavedReports : null;

  // Wide screens keep the PR list, version shelf and report side by side.
  const splitReader = Boolean(runtime.inPlacePrReports && !demoMode && wideLayout);
  // First connection: signed in, a successful read, and no repository yet. The guide replaces the empty PR area.
  const showConnectGuide = Boolean(signedIn && !demoMode && !repositoriesLoading && !repositoriesError && failedReads.length === 0 && connectedRepositories.length === 0 && workspaceRepositoryRows.length === 0);
  // Description + code: the PR navigation is hidden (kept mounted) so the report gets both reading areas.
  const codeWorkspaceOpen = Boolean(runtime.inPlacePrReports && !demoMode && showDetailedEvidence && detail?.report?.purposeReview);
  const detailVersions = detail?.id ? prHistory.filter(item => item.repositoryId === detail.repositoryId && item.pullRequestNumber === detail.pullRequestNumber) : [];
  const detailVersionIndex = detailVersions.findIndex(item => item.id === detail?.id);
  const latestDetailVersion = detailVersions.find(item => item.availability === "available");

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const query = window.matchMedia("(min-width: 1180px)");
    const update = () => setWideLayout(query.matches);
    update();
    query.addEventListener?.("change", update);
    return () => query.removeEventListener?.("change", update);
  }, []);

  useEffect(() => {
    setReportListExpanded(false);
    setUnavailableHistoryExpanded(false);
  }, [selectedRepository?.repositoryId]);

  useEffect(() => {
    if (demoMode) {
      setSignedIn(true);
      setSessionStatus("ready");
      setConnectedRepositories(PREVIEW_DEMO_REPOSITORIES);
      setReports(PREVIEW_DEMO_REPORTS);
      setActivity(PREVIEW_DEMO_ACTIVITY);
      setDetail(PREVIEW_DEMO_DETAIL);
      setSelectedRepositoryId(101);
      setRepositoriesLoading(false);
      setMessage("");
      return;
    }
    let cancelled = false;
    runtime.request("/api/dashboard/session", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("session_unavailable");
        return response.json();
      })
      .then((body) => {
        if (cancelled) return;
        setSignedIn(body?.signedIn === true);
        setSessionStatus("ready");
        if (body?.signedIn) {
          setMessage("");
          void refreshReports();
          void refreshActivity();
          void refreshConnectedRepositories();
        }
      })
      .catch(() => { if (!cancelled) setSessionStatus("error"); });
    return () => { cancelled = true; ++repositoriesRequest.current; ++reportsRequest.current; ++activityRequest.current; };
  }, [demoMode]);

  useEffect(() => {
    if (demoMode || !signedIn || !activeInstallationId) return;
    const cachedSelection = repositorySelectionCache.current;
    if (cachedSelection?.installationId === activeInstallationId && cachedSelection.reload === repositorySelectionReload) {
      setRepositorySelection(cachedSelection.result);
      return;
    }
    let cancelled = false;
    setRepositorySelection({ status: "loading", repositories: [], message: "" });
    runtime.request(`/api/github/onboarding/repositories?installationId=${encodeURIComponent(activeInstallationId)}`, { cache: "no-store" })
      .then(async (response) => ({
        status: response.status,
        payload: await response.json().catch(() => null)
      }))
      .then((result) => {
        if (cancelled) return;
        const next = resolveRepositorySelectionLoad(result);
        if (next.status === "ready") repositorySelectionCache.current = { installationId: activeInstallationId, reload: repositorySelectionReload, result: next };
        setRepositorySelection(next);
        setMessage(next.status === "error" ? next.message : "");
      })
      .catch(() => {
        if (cancelled) return;
        const next = resolveRepositorySelectionLoad({ status: 0, payload: null });
        setRepositorySelection(next);
        setMessage(next.status === "error" ? next.message : "");
      });
    return () => { cancelled = true; };
  }, [activeInstallationId, demoMode, repositorySelectionReload, signedIn]);

  useEffect(() => {
    setActiveInstallationId(installationId);
  }, [installationId]);

  useEffect(() => {
    if (demoMode || !signedIn) return;
    const refreshVisibleWorkspace = () => {
      if (document.visibilityState === "visible") {
        void refreshReports();
        void refreshActivity();
        void refreshConnectedRepositories();
      }
    };
    const stopNativeResume = runtime.subscribeResume?.(() => {
      setWorkspaceResumeKey(value => value + 1);
      void refreshReports(); void refreshActivity(); void refreshConnectedRepositories();
    });
    const intervalId = window.setInterval(refreshVisibleWorkspace, DASHBOARD_REFRESH_INTERVAL_MS);
    let wasHidden = document.visibilityState !== "visible";
    const refreshReturnedWorkspace = () => {
      if (document.visibilityState !== "visible") { wasHidden = true; return; }
      if (wasHidden) { wasHidden = false; setWorkspaceResumeKey(value => value + 1); }
      refreshVisibleWorkspace();
    };
    document.addEventListener("visibilitychange", refreshReturnedWorkspace);
    return () => {
      stopNativeResume?.();
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", refreshReturnedWorkspace);
    };
  }, [demoMode, signedIn, runtime]);

  useEffect(() => {
    if (signedIn && initialReportId && /^[A-Za-z0-9_-]{1,200}$/.test(initialReportId)) void openReport(initialReportId);
  }, [signedIn, initialReportId]);

  // A report that is on screen, however it was opened, has its notifications read. Following the activity list too
  // covers a list that arrives after the report, and a phone notification that could not be cleared yet or came later.
  const openedReportId = detail?.report ? detail.id : undefined;
  useEffect(() => {
    if (!openedReportId) return;
    markActivityRead(activity.filter((event) => event.reportId === openedReportId).map((event) => event.id));
    runtime.reportOpened?.(openedReportId);
  }, [openedReportId, activity]);

  function clearWorkspaceCaches() {
    prWorkspaceCache.current.clear();
    reportDetailCache.current.clear();
    repositorySelectionCache.current = null;
    clearReportCodeCache();
  }

  function cancelPrivateChoice() {
    setPrivateRepositoryChoice(null);
    setPublicRepositoryChoice(null);
    privateChoiceTrigger.current?.focus();
  }

  function closeRepositorySelection() {
    setRepositorySelection({ status: "idle", repositories: [], message: "" });
    setActiveInstallationId(undefined);
    setExistingInstallations([]);
    setPrivateRepositoryChoice(null);
    setPublicRepositoryChoice(null);
    setRepositoryFilter("");
  }

  async function refreshReports() {
    const request = ++reportsRequest.current;
    setReportsLoading(true);
    if (demoMode) { setReports(PREVIEW_DEMO_REPORTS); setReportsLoading(false); return; }
    try {
      const response = await runtime.request("/api/dashboard/reports", { cache: "no-store" });
      const body = await response.json().catch(() => null);
      if (request !== reportsRequest.current) return;
      if (response.status === 401 || response.status === 403) { ++detailRequest.current; clearWorkspaceCaches(); setReports([]); setDetail(null); setReportLoad(null); }
      if (response.status === 401 || response.status === 403) { setReportsError(dashboardRepositoryLoadFailureMessage(response.status, undefined)); return; }
      if (!response.ok || !Array.isArray(body?.reports)) throw new Error("reports_unavailable");
      if (request === reportsRequest.current) { setReports(body.reports); setReportsError(""); }
    } catch {
      if (request === reportsRequest.current) setReportsError("Reports could not be refreshed. Try again.");
    } finally {
      if (request === reportsRequest.current) setReportsLoading(false);
    }
  }

  async function refreshActivity() {
    const request = ++activityRequest.current;
    setActivityLoading(true);
    if (demoMode) { setActivity(PREVIEW_DEMO_ACTIVITY); setActivityLoading(false); return; }
    try {
      const response = await runtime.request("/api/dashboard/activity", { cache: "no-store" });
      const body = await response.json().catch(() => null);
      if (request !== activityRequest.current) return;
      if (response.status === 401 || response.status === 403) { setActivity([]); setSelectedActivity(null); setActivityError(dashboardRepositoryLoadFailureMessage(response.status, undefined)); return; }
      if (!response.ok || !Array.isArray(body?.activity)) throw new Error("activity_unavailable");
      if (request === activityRequest.current) {
        if (typeof body.dismissedThrough === "string" && Number.isFinite(Date.parse(body.dismissedThrough)) && (!inboxCutoff.current || Date.parse(body.dismissedThrough) > Date.parse(inboxCutoff.current))) inboxCutoff.current = body.dismissedThrough;
        setActivity(body.activity.filter((event: DashboardActivityEvent) => !inboxCutoff.current || Date.parse(event.occurredAt) > Date.parse(inboxCutoff.current)));
        setSelectedActivity(current => body.activity.find((event: DashboardActivityEvent) => event.id === current?.id) ?? null);
        setActivityError("");
      }
    } catch {
      if (request === activityRequest.current) setActivityError("Activity could not be refreshed. Try again.");
    } finally {
      if (request === activityRequest.current) setActivityLoading(false);
    }
  }

  async function refreshWorkspace() {
    setRefreshing(true);
    try { await Promise.all([refreshConnectedRepositories(), refreshReports(), refreshActivity()]); }
    finally { setRefreshing(false); }
  }

  async function clearInbox() {
    if (clearingInbox.current) return;
    clearingInbox.current = true;
    setInboxClearPending(true);
    const epoch = accountEpoch.current;
    ++activityRequest.current;
    setActivityLoading(false);
    try {
      const response = demoMode ? null : await runtime.request("/api/dashboard/activity", {
        method: "POST", headers: { "Content-Type": "application/json", "x-agentproof-csrf": "same-origin" }, body: "{}"
      });
      const body = demoMode ? { ok: true, dismissedThrough: new Date().toISOString() } : await response!.json().catch(() => null);
      if (epoch !== accountEpoch.current) return;
      if ((!demoMode && !response!.ok) || body?.ok !== true || typeof body.dismissedThrough !== "string" || !Number.isFinite(Date.parse(body.dismissedThrough))) throw new Error();
      ++activityRequest.current;
      setActivityLoading(false);
      inboxCutoff.current = body.dismissedThrough;
      setActivity(current => current.filter(event => Date.parse(event.occurredAt) > Date.parse(body.dismissedThrough)));
      setInboxActionError("");
    } catch {
      if (epoch === accountEpoch.current) setInboxActionError(settingsCopy(appLanguage).inboxClearFailed);
    } finally {
      if (epoch === accountEpoch.current) { clearingInbox.current = false; setInboxClearPending(false); }
    }
  }

  /** The inbox is its own screen over the workspace (not a panel pushing the PR list down). */
  function toggleInbox() {
    const opening = !inboxOpen;
    setInboxOpen(opening);
    if (opening) { setScreen("repositories"); menuTriggerRef.current?.closest("details")?.removeAttribute("open"); if (typeof window !== "undefined" && typeof window.scrollTo === "function") window.scrollTo({ top: 0 }); }
  }

  /** Opening a notification or its report marks it read; the read set survives refresh in this browser. */
  function markActivityRead(ids: string[]) {
    const added = ids.filter((id) => !latestReadActivityIds.current.includes(id));
    if (added.length === 0) return;
    const next = [...latestReadActivityIds.current, ...added].slice(-300);
    latestReadActivityIds.current = next;
    setReadActivityIds(next);
    try { window.localStorage.setItem(READ_ACTIVITY_KEY, JSON.stringify(next)); } catch { /* storage unavailable: state still updates */ }
  }

  async function openActivity(event: DashboardActivityEvent) {
    markActivityRead([event.id]);
    ++detailRequest.current;
    setInboxOpen(false);
    setScreen("repositories");
    setDetail(null);
    setReportLoad(null);
    setMessage("");
    setSelectedActivity(null);
    const repository = connectedRepositories.find((item) =>
      item.repositoryId === event.repositoryId || item.repositoryFullName === event.repositoryFullName
    );
    if (repository?.repositoryId) setSelectedRepositoryId(repository.repositoryId);
    if (event.reportId) {
      await openReport(event.reportId);
      return;
    }
    setSelectedActivity(event);
  }

  async function refreshConnectedRepositories() {
    const request = ++repositoriesRequest.current;
    setRepositoriesLoading(true);
    if (demoMode) {
      setConnectedRepositories(PREVIEW_DEMO_REPOSITORIES);
      setSelectedRepositoryId(101);
      setRepositoriesLoading(false);
      return;
    }
    try {
      const response = await runtime.request("/api/dashboard/repositories", { cache: "no-store" });
      const body = await response.json().catch(() => null);
      if (request !== repositoriesRequest.current) return;
      if (response.ok && Array.isArray(body?.repositories)) {
        setConnectedRepositories(body.repositories);
        setSelectedRepositoryId((current) => current ?? preferredRepositoryId(body.repositories));
        setRepositoriesError("");
      } else {
        if (response.status === 401 || response.status === 403) {
          ++detailRequest.current; clearWorkspaceCaches(); setConnectedRepositories([]); setDetail(null); setReportLoad(null);
        }
        setRepositoriesError(dashboardRepositoryLoadFailureMessage(response.status, body?.code));
      }
    } catch {
      if (request === repositoriesRequest.current) setRepositoriesError(dashboardRepositoryLoadFailureMessage(undefined, undefined));
    } finally {
      if (request === repositoriesRequest.current) setRepositoriesLoading(false);
    }
  }

  /** One sign-in start at a time: a second press while the first is pending does nothing, and the button shows it. */
  async function login() {
    if (loginStarted.current) return;
    loginStarted.current = true;
    setLoginPending(true);
    try { await startLogin(); }
    catch { setMessage(settingsCopy(appLanguage).signInUnavailable); }
    finally { loginStarted.current = false; setLoginPending(false); }
  }

  async function startLogin() {
    if (runtime.signIn) { await runtime.signIn(); return; }
    if (demoMode) return;
    const response = await runtime.request("/api/auth/github/start", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
    const body = await response.json().catch(() => null);
    if (body?.code === "github_oauth_callback_origin_mismatch" && typeof body?.dashboardUrl === "string") {
      setMessage(settingsCopy(appLanguage).openingConfiguredAddress);
      runtime.navigate(body.dashboardUrl);
      return;
    }
    if (typeof body?.authorizationUrl === "string") runtime.navigate(body.authorizationUrl);
    else setMessage(settingsCopy(appLanguage).signInUnavailable);
  }

  /** One repository setup at a time: a second press of "Add repositories" while the first is pending does nothing. */
  async function install() {
    if (installStarted.current) return;
    installStarted.current = true;
    setSetupNotice("");
    try { await startInstall(); }
    catch { setMessage(settingsCopy(appLanguage).repositorySetupFailed); }
    finally { installStarted.current = false; }
  }

  async function startInstall() {
    if (runtime.connectRepository) {
      try { await runtime.connectRepository(); } catch { setMessage(settingsCopy(appLanguage).repositorySetupFailed); }
      return;
    }
    if (demoMode) {
      setMessage("");
      return;
    }
    const existingResponse = await runtime.request("/api/github/onboarding/callback?existing=1", {
      headers: { "x-agentproof-csrf": "same-origin" }
    });
    const existing = await existingResponse.json().catch(() => null);
    if (existingResponse.ok && existing?.next === "select_repository" && typeof existing?.installationId === "number") {
      setExistingInstallations([]);
      repositorySelectionGate.current.reset();
      setRepositorySelectionPending(false);
      if (repositorySelectionCache.current?.installationId !== String(existing.installationId)) setRepositorySelection({ status: "loading", repositories: [], message: "" });
      setActiveInstallationId(String(existing.installationId));
      setMessage("");
      return;
    }
    if (existingResponse.ok && existing?.next === "choose_installation" && Array.isArray(existing?.installations)) {
      setExistingInstallations(existing.installations.filter(isExistingInstallation));
      setMessage("");
      return;
    }
    if (existingResponse.status === 401) {
      // The AgentProof session is still valid; only GitHub's short-lived installation access expired.
      setGithubReauthRequired(true);
      setMessage("");
      return;
    }
    setGithubReauthRequired(false);
    const response = await runtime.request("/api/github/onboarding/start", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
    const body = await response.json().catch(() => null);
    if (typeof body?.installUrl === "string") runtime.navigate(body.installUrl);
    else setMessage(githubOnboardingStartFailureMessage(body?.code));
  }

  async function activateExistingInstallation(existingInstallationId: number) {
    const response = await runtime.request(`/api/github/onboarding/callback?existing=1&installationId=${encodeURIComponent(existingInstallationId)}`, {
      headers: { "x-agentproof-csrf": "same-origin" }
    });
    const body = await response.json().catch(() => null);
    if (response.ok && body?.next === "select_repository" && typeof body?.installationId === "number") {
      setExistingInstallations([]);
      repositorySelectionGate.current.reset();
      setRepositorySelectionPending(false);
      if (repositorySelectionCache.current?.installationId !== String(body.installationId)) setRepositorySelection({ status: "loading", repositories: [], message: "" });
      setActiveInstallationId(String(body.installationId));
      setMessage("");
    } else setMessage(settingsCopy(appLanguage).installationUnverified);
  }

  async function selectRepository(repository: Repository, llmAnalysisMode: "essential" | "enhanced", privateAnalysisConsent = false) {
    if (!repositorySelectionGate.current.tryStart()) return;
    setRepositorySelectionPending(true);
    try {
      const response = await runtime.request("/api/github/onboarding/repositories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ installationId: Number(activeInstallationId), repositoryId: repository.id, saveReportsEnabled: true, commentEnabled: commentEnabledOnConnect, llmAnalysisMode, hybridPlannerConsent: repository.private && hybridPlannerConsentOnConnect, privateAnalysisConsent: repository.private && privateAnalysisConsent })
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        repositorySelectionGate.current.reset();
        setMessage(githubRepositoryConnectionFailureMessage(body?.code));
        return;
      }
      repositorySelectionGate.current.reset();
      setConnectedRepositories((current) => mergeConnectedRepository(current, {
        installationId: Number(activeInstallationId),
        repositoryId: repository.id,
        repositoryFullName: repository.fullName,
        enabled: true,
         analysisEnabled: body?.settings?.analysisEnabled === true,
         saveReportsEnabled: body?.settings?.saveReportsEnabled === true,
         commentEnabled: body?.settings?.commentEnabled === true,
         llmAnalysisMode: body?.settings?.llmAnalysisMode === "enhanced" ? "enhanced" : "essential",
         hybridPlannerConsentVersion: body?.settings?.hybridPlannerConsentVersion === "2026-08-12.v1" ? "2026-08-12.v1" : null,
         privateAnalysisConsentVersion: body?.settings?.privateAnalysisConsentVersion === "2026-09-24.v1" ? "2026-09-24.v1" : null,
         repositoryPrivate: repository.private
      }));
      setSelectedRepositoryId(repository.id);
      setRepositoriesLoading(false);
       setPrivateRepositoryChoice(null);
       setPublicRepositoryChoice(null);
       setHybridPlannerConsentOnConnect(false);
       setPrivateAnalysisConsentOnConnect(false);
       setMessage("");
    } catch {
      repositorySelectionGate.current.reset();
      setMessage(settingsCopy(appLanguage).repositoryConnectFailed);
    } finally {
      setRepositorySelectionPending(false);
    }
  }

  useEffect(() => {
    if (focusPrList.current && reportPickerOpen) {
      prListRef.current?.focus({ preventScroll: true });
      const savedScroll = prListScroll.current;
      prListScroll.current = null;
      if (savedScroll === null) prListRef.current?.scrollIntoView({ block: "start" });
      else {
        window.scrollTo({ top: savedScroll });
        // The selected PR's shelf may have changed the list's height; keep that row on screen.
        prListRef.current?.querySelector(".dashboard-pr-row.selected")?.scrollIntoView({ block: "nearest" });
      }
      focusPrList.current = false;
    }
    if ((detail || reportLoad) && focusSelectedReport.current) {
      selectedReportRef.current?.focus({ preventScroll: true });
      // A report that replaces the list opens at the very top, with the top bar in full view.
      if (runtime.inPlacePrReports && !splitReader && typeof window !== "undefined" && typeof window.scrollTo === "function") window.scrollTo({ top: 0 });
      else selectedReportRef.current?.scrollIntoView({ block: "start" });
      focusSelectedReport.current = false;
    }
  }, [detail, reportLoad, reportPickerOpen]);

  function returnToPrList() {
    ++detailRequest.current;
    focusSelectedReport.current = false;
    focusPrList.current = true;
    setReportPickerOpen(true);
    setReportLoad(null);
  }

  /** Brand/home: leave the selected PR, report and panels without reloading the session or page. */
  function goHome() {
    prListScroll.current = null;
    setInboxOpen(false);
    setScreen("repositories");
    setSelectedActivity(null);
    setShowDetailedEvidence(false);
    setDetail(null);
    returnToPrList();
  }

  function toggleReportEvidence() {
    setShowDetailedEvidence(current => !current);
    if (showDetailedEvidence) selectedReportRef.current?.querySelector<HTMLButtonElement>('[aria-controls="report-evidence-detail"]')?.focus();
  }

  /** Call before a report replaces the PR list on a narrow screen. */
  function rememberPrListScroll() {
    if (screen === "repositories" && !readingReport && !splitReader && typeof window.scrollY === "number") prListScroll.current = window.scrollY;
  }

  async function openReport(id: string) {
    const request = ++detailRequest.current;
    rememberPrListScroll();
    focusSelectedReport.current = true;
    setInboxOpen(false);
    setScreen("repositories");
    setSelectedActivity(null);
    setMessage("");
    setReportPickerOpen(false);
    // A report read earlier on this page opens at once; the server is still
    // asked quietly so a report that became unavailable is not kept on screen.
    const cachedDetail = reportDetailCache.current.get(id);
    if (cachedDetail) {
      setDetail(cachedDetail);
      setReportLoad(null);
      if (typeof cachedDetail.repositoryId === "number") setSelectedRepositoryId(cachedDetail.repositoryId);
      setShowDetailedEvidence(false);
    } else {
      setDetail(null);
      setReportLoad({ id, state: "loading" });
    }
    if (demoMode) {
      const report = PREVIEW_DEMO_REPORTS.find((item) => item.id === id);
      if (!report) { setReportLoad({ id, state: "unavailable" }); return; }
      setDetail(report.id === "preview-report-current" ? PREVIEW_DEMO_DETAIL : { ...PREVIEW_DEMO_DETAIL, ...report });
      setReportLoad(null);
      setShowDetailedEvidence(false);
      return;
    }
    try {
      const response = await runtime.request(`/api/dashboard/reports?id=${encodeURIComponent(id)}`, { cache: "no-store" });
      const body = await response.json().catch(() => null);
      if (request !== detailRequest.current) return;
      if (!response.ok || !body?.report || body.availability === "unavailable") throw new Error("report_unavailable");
      const nextDetail = { ...body, id };
      reportDetailCache.current.set(id, nextDetail);
      if (cachedDetail) {
        // Quiet revalidation must update status without resetting evidence or focus.
        if (JSON.stringify(cachedDetail) !== JSON.stringify(nextDetail)) setDetail(nextDetail);
        return;
      }
      focusSelectedReport.current = true;
      setDetail(nextDetail);
      setReportLoad(null);
      if (typeof body.repositoryId === "number") setSelectedRepositoryId(body.repositoryId);
      setShowDetailedEvidence(false);
    } catch {
      reportDetailCache.current.delete(id);
      if (request === detailRequest.current) { focusSelectedReport.current = true; setDetail(null); setReportLoad({ id, state: "unavailable" }); }
    }
  }

  function chooseWorkspaceRepository(repositoryId: number | undefined) {
    ++detailRequest.current;
    setSelectedRepositoryId(repositoryId);
    setSelectedActivity(null);
    setDetail(null);
    setReportLoad(null);
    setReportListExpanded(false);
    setRepositoryPickerOpen(false);
  }

  function showGeneratedReport(report: DashboardReportDetail) {
    ++detailRequest.current;
    rememberPrListScroll();
    for (const [id, cached] of reportDetailCache.current) if (cached.repositoryId === report.repositoryId && cached.pullRequestNumber === report.pullRequestNumber) reportDetailCache.current.delete(id);
    if (report.id) reportDetailCache.current.set(report.id, report);
    setSelectedActivity(null);
    setDetail(report);
    setReportLoad(null);
    setReportPickerOpen(false);
    setShowDetailedEvidence(false);
    focusSelectedReport.current = true;
    void refreshReports();
    void refreshActivity();
  }

  async function updateRepositorySetting(setting: RepositorySetting, nextValue: boolean | ReportLanguage, privateAnalysisConsent = false) {
    if (!selectedRepository?.repositoryId) return;
    if (demoMode) {
      setConnectedRepositories((current) => current.map((repository) => repository.repositoryId === selectedRepository.repositoryId && repository.installationId === selectedRepository.installationId
        ? { ...repository, [setting]: nextValue }
        : repository));
      setMessage("");
      return;
    }
    setSettingsPending(setting);
    try {
      const response = await runtime.request("/api/tenants/repositories", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", "x-agentproof-csrf": "same-origin" },
        body: JSON.stringify({
          installationId: selectedRepository.installationId,
          repositoryId: selectedRepository.repositoryId,
          settings: { [setting]: nextValue, ...(setting === "analysisEnabled" && nextValue && privateAnalysisConsent ? { privateAnalysisConsent: true } : {}) }
        })
      });
      const body = await response.json().catch(() => null);
      if (!response.ok || !body?.repository) {
        setMessage(body?.code === AI_CONSENT_DECLINED_CODE ? AI_CONSENT_DECLINED_MESSAGE : settingsCopy(appLanguage).saveFailed);
        return;
      }
      setConnectedRepositories((current) => current.map((repository) => repository.repositoryId === selectedRepository.repositoryId && repository.installationId === selectedRepository.installationId
        ? { ...repository, ...body.repository }
        : repository));
      setMessage("");
    } catch {
      setMessage(settingsCopy(appLanguage).saveFailed);
    } finally {
      setSettingsPending(null);
    }
  }

  async function saveRepositoryLanguage(repository: DashboardRepositoryGrant, language: ReportLanguage): Promise<{ saved: boolean; code?: string }> {
    try {
      const response = await runtime.request("/api/tenants/repositories", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", "x-agentproof-csrf": "same-origin" },
        body: JSON.stringify({ installationId: repository.installationId, repositoryId: repository.repositoryId, settings: { reportLanguage: language } })
      });
      const body = await response.json().catch(() => null);
      if (!response.ok || !body?.repository) return { saved: false, code: response.status === 401 ? "workspace_session_changed" : body?.code };
      setConnectedRepositories((current) => current.map((item) => item.repositoryId === repository.repositoryId && item.installationId === repository.installationId ? { ...item, ...body.repository } : item));
      return { saved: true };
    } catch { return { saved: false }; }
  }

  /** The web saves no language just for showing it, so starting a report does: the report comes out in the language on
   *  screen. Resolves to a failure code when the analysis must not start. */
  async function saveShownLanguageForReport(): Promise<string | null> {
    if (!selectedRepository?.repositoryId || (selectedRepository.reportLanguage ?? "en") === appLanguage) return null;
    const { saved, code } = await saveRepositoryLanguage(selectedRepository, appLanguage);
    // A member may analyze but not change repository settings: that report keeps the repository's language.
    return saved || code === "tenant_repository_settings_role_required" ? null : code ?? "report_language_unsaved";
  }

  /** New reports in every repository use this language; reports already made keep their own. */
  async function updateAppLanguage(language: ReportLanguage) {
    setAppLanguagePref(language);
    storeAppLanguage(language);
    if (demoMode) { setConnectedRepositories((current) => current.map((repository) => ({ ...repository, reportLanguage: language }))); setMessage(""); return; }
    const differing = connectedRepositories.filter((repository) => repository.repositoryId && repository.reportLanguage !== language);
    if (!differing.length) return;
    setSettingsPending("reportLanguage");
    const saved = await Promise.all(differing.map((repository) => saveRepositoryLanguage(repository, language)));
    setSettingsPending(null);
    setMessage(saved.every((result) => result.saved) ? "" : settingsCopy(language).languageSaveFailed);
  }
  // A repository connected later (or changed on another device) follows the app-wide language once per session;
  // a failed save is tried again at the next refresh.
  useEffect(() => {
    if (demoMode || !savedLanguage || settingsPending === "reportLanguage") return;
    for (const repository of connectedRepositories) {
      const key = `${repository.installationId}:${repository.repositoryId}`;
      if (!repository.repositoryId || repository.reportLanguage === savedLanguage || languageAligned.current.has(key)) continue;
      languageAligned.current.add(key);
      void saveRepositoryLanguage(repository, savedLanguage).then(({ saved }) => { if (!saved) languageAligned.current.delete(key); });
    }
  }, [connectedRepositories, savedLanguage]);

  async function logout() {
    if (demoMode) {
      setMessage("");
      return;
    }
    setLogoutPending(true);
    try {
      const response = await runtime.request("/api/tenants/auth/session", {
        method: "DELETE",
        headers: { "x-agentproof-csrf": "same-origin" }
      });
      if (!response.ok) {
        setMessage(settingsCopy(appLanguage).sessionEndFailed);
        return;
      }
      ++detailRequest.current;
      ++repositoriesRequest.current;
      ++reportsRequest.current;
      ++activityRequest.current;
      ++accountEpoch.current;
      clearWorkspaceCaches();
      clearingInbox.current = false;
      inboxCutoff.current = null;
      setInboxClearPending(false);
      setReportLoad(null);
      setSignedIn(false);
      setConnectedRepositories([]);
      setReports([]);
      setActivity([]);
      setDetail(null);
      setInboxOpen(false);
      setGithubReauthRequired(false);
      setMessage(settingsCopy(appLanguage).signedOut);
    } catch {
      setMessage(settingsCopy(appLanguage).sessionEndFailed);
    } finally {
      setLogoutPending(false);
    }
  }

  if (sessionStatus === "checking") return <section className="github-dashboard github-session-loading">{loadingState(ui.openingWorkspace)}</section>;
  if (sessionStatus === "error") return <section className="github-dashboard github-session-loading is-error" role="alert"><p>{ui.sessionLoadFailed}</p><button className="dashboard-secondary-action" onClick={() => window.location.reload()}>{ui.tryAgain}</button></section>;

  if (!signedIn) return <WorkspaceSignIn language={appLanguage} message={uiText(message || setupNotice, appLanguage)} onSignIn={login} pending={loginPending} />;
  const reportBackAction = runtime.inPlacePrReports && !splitReader ? <button className="dashboard-back-action" data-report-action="back" aria-label={reportCopy(appLanguage).backToPrList} onClick={returnToPrList} title={reportCopy(appLanguage).backToPrList}><ArrowLeft size={20} aria-hidden="true" /></button> : null;

  return <section className={`github-dashboard${readingReport && screen === "repositories" ? " is-reading-report" : ""}`} onClickCapture={(event) => {
    if (inboxOpen && !(event.target as HTMLElement).closest(".dashboard-inbox, .dashboard-inbox-action")) setInboxOpen(false);
  }} onKeyDown={(event) => {
    // The Inbox already closes on an outside press; Escape closes it too and returns to the menu that opened it.
    if (event.key === "Escape" && inboxOpen) { setInboxOpen(false); event.currentTarget.querySelector<HTMLElement>(".dashboard-tools > summary")?.focus(); }
  }}>
    <a className="dashboard-skip-link" href={runtime.inPlacePrReports && !readingReport && !splitReader ? "#dashboard-pr-list" : "#dashboard-reports"}>{ui.skipToReports}</a>
    <main className="dashboard-canvas">
      <header className="dashboard-topbar">
        {readingReport && screen === "repositories" ? reportBackAction : null}
        <a className="dashboard-brand" href="/dashboard" aria-label={ui.home} title="DiffEvidence" onClick={(event) => { if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return; event.preventDefault(); goHome(); }}><span className="dashboard-brand-mark"><DiffEvidenceMark /></span></a>
        {/* Repository choice sits in the one compact topbar; the existing disclosure and its picker are unchanged. */}
        <details className="dashboard-section dashboard-repository-strip" data-menu={selectedRepository ? "" : undefined} hidden={screen !== "repositories"} open={repositoryPickerOpen || (!selectedRepository && !repositoriesError && !repositoriesLoading && workspaceRepositoryRows.length > 0)} onToggle={(event) => { if (selectedRepository) setRepositoryPickerOpen(event.currentTarget.open); }}><summary aria-label={`${ui.repositoryPrefix}: ${selectedRepositoryName ?? ui.chooseRepository}`}><strong title={selectedRepositoryName}>{selectedRepositoryName ?? (repositoriesError ? ui.repositoriesUnavailable : repositoriesLoading ? null : ui.addARepository)}</strong>{selectedRepositoryName || repositoriesError || !repositoriesLoading ? <ChevronRight size={16} /> : null}</summary>
          {selectedRepository ? <div className="dashboard-sheet-backdrop" aria-hidden="true" onClick={() => setRepositoryPickerOpen(false)} /> : null}
          <div className="dashboard-repository-menu" aria-labelledby="connected-repositories-title"><div className="dashboard-section-heading"><div><h3 id="connected-repositories-title">{ui.connectedRepositories}</h3></div><div className="dashboard-heading-actions">{signedIn && !activeInstallationId && (!repositoriesError && !repositoriesLoading || connectedRepositories.length > 0) ? <button className="dashboard-text-action" onClick={install}><Link2 size={15} aria-hidden="true" /> {demoMode ? ui.sampleRepository : ui.addRepositories}</button> : null}{selectedRepository ? <button className="dashboard-icon-button" aria-label={ui.closeRepositoryList} title={ui.closeRepositoryList} onClick={() => setRepositoryPickerOpen(false)}><X size={17} /></button> : null}</div></div>
          {workspaceRepositoryRows.length > 0 ? <div className="repository-tabs">{workspaceRepositoryRows.map((repository) => <button key={`${repository.installationId}:${repository.repositoryId ?? repository.repositoryFullName}`} aria-pressed={repository.repositoryId === selectedRepository?.repositoryId} className={repository.repositoryId === selectedRepository?.repositoryId ? "repository-tab active" : "repository-tab"} onClick={() => chooseWorkspaceRepository(repository.repositoryId)}><span className="repository-tab-name">{repository.repositoryFullName}</span><RepositoryMeta analysisOn={isActiveRepositoryGrant(repository)} commentsOn={repository.commentsEnabled} privateRepository={repository.repositoryPrivate === true} copy={ui} /></button>)}</div> : repositoriesError ? <p className="dashboard-empty">{ui.connectedRepositoriesUnavailable}</p> : repositoriesLoading ? loadingState(ui.loadingRepositories, "block") : <p className="dashboard-empty">{ui.noActiveRepositories}</p>}
          </div>
        </details>
        <details className="dashboard-tools" data-menu><summary ref={menuTriggerRef} aria-label={ui.workspaceMenu} title={ui.workspaceMenu} aria-busy={refreshing || undefined}>{refreshing ? <Loader2 size={21} className="spin" aria-hidden="true" /> : <MoreHorizontal size={21} aria-hidden="true" />}{unreadActivityCount > 0 ? <span className="dashboard-unread-badge">{Math.min(unreadActivityCount, 9)}</span> : null}</summary><div className="dashboard-top-actions"><button className="dashboard-icon-button dashboard-inbox-action" aria-label={ui.openInbox} title={ui.inbox} aria-expanded={inboxOpen} onClick={toggleInbox}><Bell size={18} aria-hidden="true" />{unreadActivityCount > 0 ? <span className="dashboard-unread-badge">{Math.min(unreadActivityCount, 9)}</span> : null}</button><button className="dashboard-icon-button dashboard-settings-action" aria-label={screen === "settings" ? ui.showReports : ui.openSettings} title={screen === "settings" ? ui.showReports : ui.openSettings} aria-pressed={screen === "settings"} onClick={() => { setInboxOpen(false); setScreen(screen === "settings" ? "repositories" : "settings"); }}><Settings size={18} aria-hidden="true" /></button><button className="dashboard-icon-button" aria-label={ui.refreshAll} title={ui.refreshAll} disabled={refreshing} aria-busy={refreshing} onClick={refreshWorkspace}><RotateCw size={18} /></button></div></details>
      </header>
      {!demoMode && message ? <p className="dashboard-message" role="alert">{uiText(message, appLanguage)}</p> : !demoMode && setupNotice ? <p className="dashboard-message" role="status">{uiText(setupNotice, appLanguage)}</p> : null}
      {failedReads.length > 0 ? <div className="dashboard-message" role="status" aria-label={ui.refreshStatus}><p>{workspaceSessionExpired ? uiText(sessionExpiredMessage, appLanguage) : workspaceAccessDenied ? uiText(accessDeniedMessage, appLanguage) : `${ui.someDataFailed} ${failedReads.map(([name]) => name === "repositories" ? ui.readRepositories : name === "reports" ? ui.readReports : ui.readActivity).join(", ")}. ${ui.previousDataKept}`}</p>{workspaceSessionExpired ? <button className="dashboard-secondary-action" onClick={() => { void login(); }}>{ui.continueWithGitHub}</button> : <button className="dashboard-secondary-action" aria-label={ui.retryWorkspace} disabled={refreshing} onClick={() => { void refreshWorkspace(); }}>{ui.tryAgain}</button>}</div> : null}
      {githubReauthRequired && !showConnectGuide ? <p className="dashboard-reauth" role="status">{ui.guideReauthBody} <button className="dashboard-text-action" onClick={() => { void login(); }}>{ui.guideConfirm}</button></p> : null}
      {demoMode ? <p className="dashboard-demo-banner"><Info size={15} /> {ui.demoBanner}</p> : null}
      {inboxOpen ? <section className="dashboard-inbox dashboard-inbox-screen" aria-label={ui.inbox} lang={appLanguage === "ko" ? "ko" : undefined}>{inboxActionError ? <p role="alert">{inboxActionError}</p> : null}<div className="dashboard-section-heading dashboard-inbox-heading"><div className="dashboard-inbox-title"><BackButton className="inbox-back" label={ui.backToReports} onClick={() => { setInboxOpen(false); menuTriggerRef.current?.focus(); }} /><h3>{ui.recentActivity}</h3></div><div className="dashboard-inbox-tools"><button type="button" className="dashboard-icon-button" aria-label={ui.refreshActivity} title={ui.refreshActivity} disabled={activityLoading} aria-busy={activityLoading || undefined} onClick={() => { void refreshActivity(); }}>{activityLoading ? <Loader2 size={18} className="spin" aria-hidden="true" /> : <RotateCw size={18} aria-hidden="true" />}</button><button ref={clearInboxTrigger} type="button" className="dashboard-icon-button" aria-label={ui.clearInbox} title={ui.clearInbox} aria-haspopup="dialog" disabled={inboxClearPending || activity.length === 0} aria-busy={inboxClearPending || undefined} onClick={() => setConfirmClearInbox(true)}>{inboxClearPending ? <Loader2 size={18} className="spin" aria-hidden="true" /> : <Trash2 size={18} aria-hidden="true" />}</button></div></div>{activity.length > 0 ? <div className="installation-list">{activity.map((event) => <button className={`dashboard-list-row dashboard-activity-row ${readActivityIds.includes(event.id) ? "is-read" : "is-unread"}`} key={event.id} onClick={() => { void openActivity(event); }}>{event.kind === "report_stale" ? <span className="dashboard-activity-icon" aria-label={activityStateLabel("Report stale", appLanguage)} title={activityStateLabel("Report stale", appLanguage)}><History size={16} /></span> : <StatusToken label={event.state} text={activityStateLabel(event.state, appLanguage)} />}<span><strong>{readActivityIds.includes(event.id) ? null : <span className="sr-only">{ui.unread} · </span>}{event.repositoryFullName ?? repositoryLabel(event.repositoryId, connectedRepositories, ui) ?? ui.connectedRepository} · {formatPrNumber(event.pullRequestNumber, ui)}</strong><small>{event.kind === "report_stale" ? ui.previousResult : <time dateTime={event.occurredAt} title={formatCreatedAt(event.occurredAt, ui)}>{formatRelativeTime(event.occurredAt, appLanguage)}</time>}</small>{event.kind === "analysis_completed" && !event.reportId ? <small>{ui.noReportInRecent}</small> : null}{event.failure ? <small>{ui.analysisRefreshFailed} · {dashboardAnalysisFailureMessage(event.failure, appLanguage)}</small> : null}</span><ChevronRight size={16} /></button>)}</div> : activityLoading && !activityError ? loadingState(ui.loadingActivity) : <p className="dashboard-empty">{activityError ? ui.activityUnavailable : ui.noActivity}</p>}{confirmClearInbox ? <ConfirmDialog id="clear-inbox" title={ui.clearInboxTitle} body={ui.clearInboxBody} confirmLabel={ui.clearInboxConfirm} cancelLabel={ui.cancel} danger onConfirm={() => { setConfirmClearInbox(false); clearInboxTrigger.current?.focus(); void clearInbox(); }} onCancel={() => { setConfirmClearInbox(false); clearInboxTrigger.current?.focus(); }} /> : null}</section> : null}

      <div className="dashboard-repositories-view" hidden={screen !== "repositories" || inboxOpen}>

        {showConnectGuide ? <ConnectRepositoryGuide copy={ui} stage={githubReauthRequired ? "reauth" : existingInstallations.length > 0 ? "installation" : repositorySelection.status !== "idle" ? "repository" : "install"} onInstall={() => { void install(); }} onConfirm={() => { void login(); }} /> : null}
        {existingInstallations.length > 0 ? <section className="dashboard-section dashboard-repository-picker"><div className="dashboard-section-heading"><div><h3>{ui.chooseInstallation}</h3></div><button className="dashboard-icon-button" aria-label={ui.closeInstallationChoice} title={ui.closeInstallationChoice} onClick={closeRepositorySelection}><X size={17} /></button></div><div className="installation-list">{existingInstallations.map((installation) => <button key={installation.installationId} className="dashboard-list-row" onClick={() => { void activateExistingInstallation(installation.installationId); }}><Github size={17} /> {installation.accountLogin}<ChevronRight size={16} /></button>)}</div></section> : null}

         {repositorySelection.status !== "idle" ? <section className="dashboard-section dashboard-repository-picker" aria-label={ui.addRepositories}><div className="dashboard-section-heading"><div><h3>{ui.selectARepository}</h3></div><div className="dashboard-heading-actions">{repositorySelection.status === "ready" ? <button className="dashboard-icon-button" aria-label={ui.reloadRepositoryList} title={ui.reloadList} disabled={repositorySelectionPending} onClick={() => setRepositorySelectionReload((current) => current + 1)}><RotateCw size={16} /></button> : null}<button className="dashboard-icon-button" aria-label={ui.closeRepositorySelection} title={ui.closeRepositorySelection} onClick={closeRepositorySelection}><X size={17} /></button></div></div>{repositorySelection.status === "loading" ? loadingState(ui.loadingRepositories, "block") : null}{repositorySelection.status === "ready" ? (() => {
           const filter = repositoryFilter.trim().toLowerCase();
           const shown = filter ? repositorySelection.repositories.filter((repository) => repository.fullName.toLowerCase().includes(filter)) : repositorySelection.repositories;
           return <><div className="dashboard-picker-tools">{repositorySelection.repositories.length > 6 ? <input className="dashboard-picker-search" type="search" aria-label={ui.filterRepositories} placeholder={ui.filterRepositories} value={repositoryFilter} onChange={(event) => setRepositoryFilter(event.target.value)} /> : null}<label className="dashboard-inline-toggle" title={ui.summaryCommentsHint}><input type="checkbox" checked={commentEnabledOnConnect} onChange={(event) => setCommentEnabledOnConnect(event.target.checked)} /> {ui.summaryComments}</label></div><div className="installation-list">{shown.map((repository) => {
             const connected = connectedRepositories.some((item) => item.repositoryId === repository.id && item.enabled);
             return <button key={repository.id} className="dashboard-list-row" disabled={repositorySelectionPending || connected} onClick={(event) => { privateChoiceTrigger.current = event?.currentTarget ?? null; if (repository.private) setPrivateRepositoryChoice(repository); else setPublicRepositoryChoice(repository); }}><FolderGit2 size={17} /><span className="repository-tab-name">{repository.fullName}</span>{repository.private ? <span className="dashboard-chip">{ui.privateChip}</span> : null}{connected ? <span className="dashboard-status tone-ok"><i aria-hidden="true" />{ui.connected}</span> : <span className="dashboard-picker-add">{ui.connect}</span>}</button>;
           })}</div>{shown.length === 0 ? <p className="dashboard-empty">{ui.noMatchingRepository}</p> : null}</>;
         })() : null}{repositorySelection.status === "empty" ? <p className="dashboard-empty">{uiText(repositorySelection.message, appLanguage)}</p> : null}{repositorySelection.status === "error" ? <div className="dashboard-empty"><p>{uiText(repositorySelection.message, appLanguage)}</p><button className="dashboard-secondary-action" onClick={() => setRepositorySelectionReload((current) => current + 1)}>{ui.tryAgain}</button></div> : null}</section> : null}
         {privateRepositoryChoice ? <><div className="dashboard-dialog-backdrop" aria-hidden="true" onClick={repositorySelectionPending ? undefined : cancelPrivateChoice} /><section ref={privateChoiceRef} tabIndex={-1} className="analysis-choice-dialog" role="dialog" aria-modal="true" aria-labelledby="analysis-choice-title" lang={appLanguage === "ko" ? "ko" : undefined} onKeyDown={(event) => { if (event.key === "Escape" && !repositorySelectionPending) cancelPrivateChoice(); }}><div><p className="dashboard-eyebrow">{ui.privateEyebrow}</p><h3 id="analysis-choice-title">{ui.privateTitle}</h3><p>{ui.privateBody}</p><label className="dashboard-toggle-row"><span><strong>{ui.approvePrivateConnect}</strong><small>{ui.approvePrivateConnectDetail}</small></span><input type="checkbox" checked={privateAnalysisConsentOnConnect} onChange={(event) => setPrivateAnalysisConsentOnConnect(event.target.checked)} /></label><label className="dashboard-toggle-row"><span><strong>{ui.enhancedConsent}</strong><small>{ui.enhancedConsentConnectDetail}</small></span><input type="checkbox" checked={hybridPlannerConsentOnConnect} onChange={(event) => setHybridPlannerConsentOnConnect(event.target.checked)} /></label></div><div className="analysis-choice-actions"><button className="dashboard-text-action" disabled={repositorySelectionPending} onClick={cancelPrivateChoice}>{ui.cancel}</button><button className="dashboard-secondary-action" disabled={repositorySelectionPending} onClick={() => { void selectRepository(privateRepositoryChoice, "essential"); }}>{ui.connectAnalysisOff}</button><button className="dashboard-primary-action" disabled={repositorySelectionPending || !privateAnalysisConsentOnConnect} onClick={() => { void selectRepository(privateRepositoryChoice, "enhanced", true); }}>{ui.connectAnalysisOn}</button></div></section></> : null}
         {publicRepositoryChoice ? <ConfirmDialog id="connect-public" eyebrow={publicRepositoryChoice.fullName} title={ui.connectPublicTitle} body={ui.connectPublicBody} confirmLabel={ui.connectPublicConfirm} cancelLabel={ui.cancel} pending={repositorySelectionPending} language={appLanguage} onConfirm={() => { void selectRepository(publicRepositoryChoice, "enhanced"); }} onCancel={cancelPrivateChoice} /> : null}

        {showConnectGuide ? null : <>
        <div className={`dashboard-history-layout${splitReader ? " is-split" : ""}${codeWorkspaceOpen ? " is-code-open" : ""}`}>
        {!demoMode ? runtime.inPlacePrReports
          ? <div id="dashboard-pr-list" className="dashboard-pr-browser" ref={prListRef} tabIndex={-1} aria-label={ui.prList} hidden={(readingReport && !splitReader) || codeWorkspaceOpen}>{selectedRepository?.repositoryId ? <RepositoryPullRequestWorkspace key={selectedRepository.repositoryId} runtime={runtime} repositoryId={selectedRepository.repositoryId} repositoryFullName={selectedRepository.repositoryFullName} canGenerate={isActiveRepositoryGrant(selectedRepository)} reportLanguage={appLanguage} onBeforeGenerate={runtime.subscribeResume ? undefined : saveShownLanguageForReport} refreshKey={reportsRefreshKey} resumeKey={workspaceResumeKey} activeReportId={detail?.id ?? reportLoad?.id} cache={prWorkspaceCache.current} onOpenReport={id=>{void openReport(id);}} onGeneratedReport={showGeneratedReport} onHistoryChange={setPrHistory} /> : repositoriesLoading && !repositoriesError ? loadingState(ui.loadingRepositories) : <p className="dashboard-empty">{repositoriesError ? ui.connectedRepositoriesUnavailable : ui.connectToViewPrs}</p>}</div>
          : null : null}

        <section className={`dashboard-workspace${runtime.inPlacePrReports ? " dashboard-report-reader" : ""}`} id="dashboard-reports" aria-label={ui.reportReader} tabIndex={-1} hidden={Boolean(runtime.inPlacePrReports && !demoMode && !readingReport && !selectedActivity && !splitReader)}>
          {!runtime.inPlacePrReports ? <div className="dashboard-section-heading"><div><h3>{ui.repositoryReports}</h3></div></div> : null}
          {selectedActivity ? <p className="dashboard-boundary" role="status">{formatPrNumber(selectedActivity.pullRequestNumber, ui)} · {activityStateLabel(selectedActivity.state, appLanguage)}{selectedActivity.kind === "analysis_completed" ? ` · ${ui.noReportInRecent}` : ""}{selectedActivity.failure ? ` · ${dashboardAnalysisFailureMessage(selectedActivity.failure, appLanguage)}` : ""}</p> : null}
          {readerLoading ? loadingState(readerLoading) : !selectedRepository && !detail && !reportLoad ? <p className="dashboard-empty">{repositoriesError ? ui.connectedRepositoriesUnavailable : reportsError ? ui.savedReportsUnavailable : ui.connectToReview}</p> : selectedReports.length === 0 && unavailableHistoryReports.length === 0 && !detail && !reportLoad ? <p className="dashboard-empty"><FileCheck2 size={20} /> {reportsError ? ui.savedReportsUnavailable : runtime.inPlacePrReports ? ui.noSavedReportSelected : ui.noCurrentReports}</p> : <div className="dashboard-report-layout">
            <div className="dashboard-report-navigation" hidden={Boolean(runtime.inPlacePrReports && !demoMode)}>{detail ? <button className="dashboard-report-picker" aria-expanded={reportPickerOpen} aria-controls="dashboard-report-list" onClick={() => setReportPickerOpen((current) => !current)}><span>{formatPrNumber(detail.pullRequestNumber, ui)}</span><span>{reportPickerOpen ? ui.hideList : ui.changeReport} <ChevronRight size={14} /></span></button> : null}
            <div id="dashboard-report-list" className={`report-list${!reportPickerOpen && detail ? " mobile-collapsed" : ""}`} aria-label={ui.savedAnalysisReports}>{displayedReports.map((report) => <button key={report.id} aria-current={detail?.id === report.id ? "true" : undefined} className={detail?.pullRequestNumber === report.pullRequestNumber && detail?.headSha === report.headSha ? "report-row active" : "report-row"} disabled={report.availability === "unavailable" || report.availability === "analysis_failed"} title={report.availability === "unavailable" ? ui.reportCannotOpen : report.availability === "analysis_failed" ? ui.latestNotFinished : undefined} onClick={() => { setReportPickerOpen(false); void openReport(report.id); }}><span className="report-row-icon"><FileCheck2 size={17} /></span><span><strong>{report.availability === "unavailable" ? ui.reportUnavailable : formatPrNumber(report.pullRequestNumber, ui)}</strong><small>{formatCreatedAt(report.createdAt, ui)} · {ui.headPrefix} {headPrefix(report.headSha, ui)}</small>{report.freshness === "refresh_failed" ? <small>{ui.analysisRefreshFailed}{report.failure ? ` · ${dashboardAnalysisFailureMessage(report.failure, appLanguage)}` : "."}</small> : null}</span><span className="report-row-meta"><small><strong>{ui.reportLabel}</strong> {report.availability === "unavailable" ? ui.unavailable : report.availability === "analysis_failed" ? ui.notSaved : ui.saved}</small><StatusToken label={report.availability === "unavailable" ? "REPORT UNAVAILABLE" : reportWorkspaceStatusLabel(report.freshness)} text={report.availability === "unavailable" ? ui.reportUnavailable : appLanguage === "ko" ? REPORT_STATUS_KO[reportWorkspaceStatusLabel(report.freshness)] : undefined} title={report.availability === "unavailable" ? ui.reportCannotOpen : report.availability === "analysis_failed" ? ui.latestNotFinished : report.copyEligible ? ui.latestSavedReport : report.freshness === "refresh_failed" ? ui.newerFailed : ui.newerPreparing} /></span></button>)}{selectedReports.length > DASHBOARD_REPORT_LIST_LIMIT ? <button className="dashboard-secondary-action" aria-expanded={reportListExpanded} onClick={() => setReportListExpanded((current) => !current)}>{reportListExpanded ? ui.showFewerReports : ui.showAllReports(selectedReports.length)}</button> : null}</div>
            {unavailableHistoryReports.length > 0 ? <section className="dashboard-boundary" aria-label={ui.previousUnavailable}><button className="dashboard-secondary-action" aria-expanded={unavailableHistoryExpanded} onClick={() => setUnavailableHistoryExpanded((current) => !current)}>{unavailableHistoryExpanded ? ui.hidePreviousUnavailable : `${ui.previousUnavailable} (${unavailableHistoryReports.length})`}</button>{unavailableHistoryExpanded ? <><div className="report-list">{unavailableHistoryReports.map((report) => <button key={report.id} className="report-row" disabled title={ui.reportCannotOpen}><span className="report-row-icon"><FileCheck2 size={17} /></span><span><strong>{ui.reportUnavailable}</strong><small>{formatCreatedAt(report.createdAt, ui)} · {ui.headPrefix} {headPrefix(report.headSha, ui)}</small></span><span className="report-row-meta"><small><strong>{ui.reportLabel}</strong> {ui.unavailable}</small><StatusToken label="REPORT UNAVAILABLE" text={ui.reportUnavailable} title={ui.reportCannotOpen} /></span></button>)}</div><p><Info size={15} /> {ui.reportCannotOpen}</p></> : null}</section> : null}
            </div>
            {reportLoad ? <section ref={selectedReportRef} className="dashboard-selected-report dashboard-report-load" tabIndex={-1} aria-label={ui.selectedReport} role={reportLoad.state === "loading" ? undefined : "alert"} aria-busy={reportLoad.state === "loading" || undefined}>{reportLoad.state === "loading" ? loadingState(ui.openingReport) : <><h3>{ui.reportUnavailable}</h3><p>{ui.reportUnavailableBody}</p><button className="dashboard-secondary-action" onClick={() => { void openReport(reportLoad.id); }}>{ui.tryAgain}</button></>}</section> : detail?.report && quickSummary ? <section ref={selectedReportRef} className="dashboard-selected-report" tabIndex={-1} aria-label={ui.selectedReport}><QuickSummaryPanel key={detail.id} runtime={runtime} detail={{ ...detail, repositoryFullName: repositoryLabel(detail.repositoryId, connectedRepositories, ui) }} quickSummary={quickSummary} onShowDetail={toggleReportEvidence} showDetailedEvidence={showDetailedEvidence} demoMode={demoMode} versionContext={detailVersionIndex >= 0 ? <><span className="dashboard-version-tag">v{detailVersions.length - detailVersionIndex}</span>{latestDetailVersion && latestDetailVersion.id !== detail.id ? <span className="dashboard-version-banner" role="status"><span>{ui.earlierVersion}</span><button className="dashboard-text-action" onClick={() => { void openReport(latestDetailVersion.id); }}>{`${ui.openLatest} v${detailVersions.length - detailVersions.indexOf(latestDetailVersion)}`}</button></span> : null}</> : null} /></section> : <div className="dashboard-empty dashboard-summary-placeholder"><Info size={20} /> {runtime.inPlacePrReports ? ui.noSavedReportSelected : ui.noReportSelected}</div>}
          </div>}
        </section>
        </div>
        </>}
      </div>
      {screen === "settings" ? <SettingsPanel onBack={() => { setScreen("repositories"); menuTriggerRef.current?.focus(); }} repositories={repositoryRows} repository={selectedRepository} onSelectRepository={chooseWorkspaceRepository} pending={settingsPending} onUpdate={updateRepositorySetting} language={appLanguage} onLanguage={(value) => { void updateAppLanguage(value); }} deviceSettings={deviceSettings} onLogout={logout} logoutPending={logoutPending} /> : null}
    </main>

  </section>;
}

/**
 * versionContext: saved version/earlier-version controls from the dashboard, shown in the one context row.
 * The dashboard keys this panel by saved report, so opened rows, folds and forms start closed for another report or version.
 */
export function QuickSummaryPanel({ detail, quickSummary, onShowDetail, showDetailedEvidence, demoMode, runtime = webWorkspaceClient, versionContext }: { runtime?: WorkspaceClient; detail: DashboardReportDetail & { repositoryFullName?: string }; quickSummary: ReturnType<typeof toQuickSummary>; onShowDetail: () => void; showDetailedEvidence: boolean; demoMode: boolean; versionContext?: React.ReactNode }) {
  const report = detail.report;
  const ordinaryPrReview = buildDashboardPrEvidenceReview(detail);
  const githubUrl = quickSummary.githubUrl;
  const summaryRef = useRef<HTMLDivElement>(null);
  // Web purpose reports read as one workspace: description, then one code pane opened from a cited location.
  // Native/legacy reports keep the existing evidence toggle below the summary.
  const workspace = Boolean(report?.purposeReview && runtime.inPlacePrReports && !demoMode);
  const codeOpen = workspace && showDetailedEvidence;
  const mainRef = useRef<HTMLDivElement>(null);
  const paneRef = useRef<HTMLElement>(null);
  const codeButtonRef = useRef<HTMLButtonElement>(null);
  const triggerRef = useRef<HTMLElement | null>(null);
  const restoreRef = useRef<{ scrollY: number; readerTop: number } | null>(null);
  const focusAfterRender = useRef<"pane" | "trigger" | null>(null);
  // Selection belongs to this saved report; origin is the clicked description (clause + original array kind/index), if any.
  const [codeRef, setCodeRef] = useState<{ detailId?: string; id: string; origin?: CodeOrigin } | null>(null);
  const selected = codeRef && codeRef.detailId === detail.id ? codeRef : null;
  const codeSelection: CodeSelection = { id: selected?.id, onSelect: id => setCodeRef({ detailId: detail.id, id }) };
  const readableRefs = readablePurposeReferenceIds(ordinaryPrReview, Boolean(detail.id && !demoMode));
  const firstReadable = ordinaryPrReview ? citedPurposeReferences(ordinaryPrReview).find(ref => readableRefs.has(ref.id))?.id : undefined;
  const reader = () => mainRef.current?.closest<HTMLElement>(".dashboard-report-reader") ?? null;
  function openCode(id: string, origin?: CodeOrigin, trigger?: HTMLElement | null) {
    triggerRef.current = trigger ?? null;
    setCodeRef({ detailId: detail.id, id, origin });
    focusAfterRender.current = "pane";
    if (!showDetailedEvidence) { restoreRef.current = { scrollY: window.scrollY, readerTop: reader()?.scrollTop ?? 0 }; onShowDetail(); }
  }
  function closeCode() { focusAfterRender.current = "trigger"; onShowDetail(); }
  useEffect(() => {
    const next = focusAfterRender.current;
    if (next === "pane" && codeOpen && paneRef.current) {
      focusAfterRender.current = null;
      paneRef.current.focus({ preventScroll: true });
      // Narrow view replaces the description with the code; start the code view at its top.
      if (mainRef.current && getComputedStyle(mainRef.current).display === "none") paneRef.current.scrollIntoView({ block: "start" });
    } else if (next === "trigger" && !codeOpen) {
      focusAfterRender.current = null;
      const saved = restoreRef.current, pane = reader();
      if (saved) { window.scrollTo({ top: saved.scrollY }); if (pane) pane.scrollTop = saved.readerTop; restoreRef.current = null; }
      const target = triggerRef.current?.isConnected ? triggerRef.current : codeButtonRef.current;
      target?.focus({ preventScroll: true });
    }
  });
  const readCode = workspace && readableRefs.size ? { readable: readableRefs, selected: codeOpen && selected ? { id: selected.id, origin: selected.origin } : undefined, onRead: (id: string, origin?: CodeOrigin, trigger?: HTMLElement) => openCode(id, origin, trigger) } : undefined;
  const originText = (() => {
    const origin = codeOpen ? selected?.origin : undefined, clause = origin && report?.purposeReview?.clauses.find(c => c.clauseId === origin.clauseId);
    if (origin?.kind === "reader_summary") return report?.purposeReview?.readerSummary?.blocks[origin.index]?.text;
    if (!origin || !clause) return undefined;
    if (origin.kind === "summary") return clause.changeSummary?.text;
    const list = origin.kind === "reader_row_change" ? (clause.readerRow ? [clause.readerRow.change] : []) : origin.kind === "reader_row_note" ? clause.readerRow?.notes ?? [] : origin.kind === "change" ? clause.changeDescriptions : origin.kind === "test" ? clause.testDescriptions : origin.kind === "scope" ? clause.scopeNotes ?? [] : origin.kind === "unconfirmed" ? clause.unconfirmed ?? [] : origin.kind === "note" ? clause.evidenceNotes ?? [] : origin.kind === "reader_change" ? clause.readerPresentation?.changes ?? [] : origin.kind === "reader_essential" ? clause.readerPresentation?.essentials ?? [] : origin.kind === "reader_title" && clause.readerPresentation?.title ? [clause.readerPresentation.title] : [];
    return list[origin.index]?.text;
  })();
  const [copyFeedback, setCopyFeedback] = useState<{ detail: typeof detail; state: "copied" | "failed" } | null>(null);
  const [copying, setCopying] = useState(false);
  async function copySelectedReport() {
    setCopying(true);
    try {
      await writeTextWithBrowserFallback(selectedReportToText(detail, report?.purposeReview ? undefined : summaryRef.current?.innerText));
      setCopyFeedback({ detail, state: "copied" });
    } catch {
      setCopyFeedback({ detail, state: "failed" });
    } finally {
      setCopying(false);
    }
  }
  // Inside the report: the report's own language. App messages around it (refresh failure, copy result): the app language.
  const language = reportDisplayLanguage(report);
  const t = reportCopy(language);
  const appLanguage = useAppLanguage(), appText = reportCopy(appLanguage);
  const reportActions = <div className="summary-actions"><button className="dashboard-primary-action" aria-expanded={showDetailedEvidence} aria-controls="report-evidence-detail" onClick={onShowDetail}>{showDetailedEvidence ? t.hideEvidence : t.evidenceAndCode}</button><button className="dashboard-icon-button report-icon-action" aria-label={t.copySelected} title={t.copyReport} disabled={copying} onClick={copySelectedReport}><Clipboard size={18} aria-hidden="true" /></button>{githubUrl ? <a className="dashboard-icon-button report-icon-action dashboard-github-link" href={githubUrl} target="_blank" rel="noreferrer" aria-label="GitHub" title="GitHub"><Github size={18} aria-hidden="true" /></a> : null}</div>;
  const workspaceActions = <div className="summary-actions report-toolbar">{firstReadable ? <button ref={codeButtonRef} className="dashboard-primary-action" aria-controls="report-code-pane" aria-expanded={codeOpen} onClick={() => { if (codeOpen) paneRef.current?.focus(); else openCode(firstReadable, undefined, codeButtonRef.current); }} aria-label={t.viewCode} title={t.viewCode}><Code2 size={18} aria-hidden="true" /><span>{t.viewCode}</span></button> : null}<button className="dashboard-secondary-action" aria-label={t.copySelected} title={t.copyReport} disabled={copying} onClick={copySelectedReport}><Clipboard size={18} aria-hidden="true" /><span>{t.copyReport}</span></button>{githubUrl ? <a className="dashboard-secondary-action dashboard-github-link" href={githubUrl} target="_blank" rel="noreferrer" aria-label="GitHub" title="GitHub"><Github size={18} aria-hidden="true" /><span>GitHub</span></a> : null}</div>;
  const statusSummary = <div className="summary-status-grid">{detail.createdAt ? <SummaryState label={t.analyzedLabel} value={formatCreatedAt(detail.createdAt, settingsCopy(language))} /> : null}{quickSummary.aiEvidenceState !== "Not requested" ? <SummaryState label={t.analysisLabel} value={quickSummary.aiEvidenceState === "Available" ? t.aiAvailable : t.aiUnavailable} /> : null}</div>;
  return <ReportTextScope language={language} resetKey={report} placeNote={false}><article className={`quick-summary compact-report${workspace ? " report-workspace" : ""}${codeOpen ? " is-code-open" : ""}`} aria-label={t.evidenceReport(formatPrNumber(detail.pullRequestNumber, settingsCopy(language)))} lang={language === "ko" ? "ko" : undefined}>
    <header className="quick-summary-header report-context"><h2>{formatPrNumber(detail.pullRequestNumber)}</h2>{versionContext ?? null}<div className="summary-badges"><StatusToken label={quickSummary.freshness} text={(language === "ko" ? KO_FRESHNESS : EN_FRESHNESS)[quickSummary.freshness]} /></div></header>
    {detail.freshness === "refresh_failed" ? <p className="dashboard-boundary dashboard-notice" role="status" lang={appLanguage !== language ? appLanguage : undefined}>{appText.analysisRefreshFailed} {dashboardAnalysisFailureMessage(detail.failure, appLanguage)}</p> : null}
    <div className="report-workspace-main" ref={workspace ? mainRef : undefined}>
      <div ref={summaryRef}><ReportTopSummary report={report} review={ordinaryPrReview} stored omitVerdictNotice actions={report?.purposeReview ? (workspace ? workspaceActions : reportActions) : undefined} readCode={readCode} feedback={workspace && detail.id ? { reportId: detail.id, runtime } : undefined} /></div>
      {!report?.purposeReview ? reportActions : null}
      {copyFeedback?.detail === detail ? <p role={copyFeedback.state === "failed" ? "alert" : "status"} lang={appLanguage !== language ? appLanguage : undefined}>{copyFeedback.state === "copied" ? appText.reportCopied : appText.copyFailed}</p> : null}
      {workspace
        ? null
        : <div id="report-evidence-detail" hidden={!showDetailedEvidence}>{showDetailedEvidence ? <><DetailedEvidence runtime={runtime} detail={detail} demoMode={demoMode} leadInSummary codeSelection={codeSelection} /><button className="dashboard-text-action dashboard-close-evidence" onClick={onShowDetail}>{t.hideEvidence}</button></> : null}</div>}
      <details className="dashboard-supporting-details"><summary>{t.reportStatus}</summary>{statusSummary}</details>
      {report?.semanticAnalysis?.status === "unavailable" ? <p className="dashboard-boundary"><Info size={15} /> {t.someEvidenceUnavailable}</p> : null}
      {report?.purposeReview ? <p className="report-purpose-verdict-notice">{t.verdictEvidenceNotice}</p> : null}
      <ReportOriginalTextNote />
    </div>
    {codeOpen && ordinaryPrReview ? <section id="report-code-pane" className="report-code-pane" ref={paneRef} tabIndex={-1} aria-label={t.citedCode} lang={language === "ko" ? "ko" : undefined}>
      <div className="report-code-pane-bar">
        <button type="button" className="report-code-close" aria-label={t.backToReport} title={t.backToReport} onClick={closeCode}><ChevronLeft size={22} aria-hidden="true" /></button>
      </div>
      {originText ? <blockquote className="report-code-origin"><p className="report-code-origin-label">{t.selectedDescription}</p><p>{originText}</p></blockquote> : null}
      <PurposeCodeEvidence review={ordinaryPrReview} reportId={detail.id && !demoMode ? detail.id : undefined} runtime={runtime} selection={codeSelection} paneOwned />
    </section> : null}
  </article></ReportTextScope>;
}

export function DetailedEvidence({ detail, demoMode, runtime = webWorkspaceClient, leadInSummary = false, codeSelection, externalCodePane = false }: { runtime?: WorkspaceClient; detail: DashboardReportDetail & { repositoryFullName?: string }; demoMode: boolean; leadInSummary?: boolean; codeSelection?: CodeSelection; externalCodePane?: boolean }) {
  const ordinaryPrReview = buildDashboardPrEvidenceReview(detail);
  const codeContext = detail.id && !demoMode ? { reportId: detail.id, runtime } : undefined;
  const contractCode = !ordinaryPrReview && codeContext ? buildDashboardCodeItems(detail) : [];
  const report = ordinaryPrReview && detail.report
    ? { ...detail.report, reprompt: { prompt: ordinaryPrReview.nextInspection } }
    : detail.report;
  const language = reportDisplayLanguage(detail.report);
  const ordinaryPrAssessment = report?.generalPrAssessmentSummary
    ? presentGeneralPrAssessmentSummary(report.generalPrAssessmentSummary, language)
    : undefined;
  const semantic = report?.semantic;
  const requirementCards = toDashboardRequirementViewModels({
    report,
    requirements: report?.requirements,
    semantic,
    semanticAnalysis: report?.semanticAnalysis,
    verificationContract: report?.verificationContract
  });
  const t = reportCopy(language), v = reportViewCopy(language);
  const appLanguage = useAppLanguage(), appText = reportCopy(appLanguage);
  const [copiedFormat, setCopiedFormat] = useState<"markdown" | "json" | null>(null);
  const [copyError, setCopyError] = useState(false);
  const copyUnavailable = !demoMode && !isCopyEligibleReport(detail);
  const copyUnavailableMessage = detail.freshness === "refreshing" ? appText.copyRefreshing : appText.copyNotCurrent;

  async function copyReport(format: "markdown" | "json") {
    try {
      if (demoMode) {
        await writeTextWithBrowserFallback(format === "markdown" ? dashboardReportToMarkdown(detail) : dashboardReportToJson(detail));
      } else {
        if (!detail.id || !detail.repositoryFullName) throw new Error("dashboard_report_copy_identity_missing");
        const toText = (currentDetail: DashboardReportDetail & { repositoryFullName?: string }) => format === "markdown"
          ? dashboardReportToMarkdown(currentDetail)
          : dashboardReportToJson(currentDetail);
        await writeDeferredTextWithBrowserFallback({
          fallbackText: toText({ ...detail, repositoryFullName: detail.repositoryFullName }),
          loadText: async () => toText(await prepareCurrentDashboardDetailForCopy({
            id: detail.id!,
            repositoryFullName: detail.repositoryFullName!,
            fetchDetail: id => fetchDashboardCopyDetail(id, runtime)
          }))
        });
      }
      setCopyError(false);
      setCopiedFormat(format);
      window.setTimeout(() => setCopiedFormat(null), 1_600);
    } catch {
      setCopyError(true);
      setCopiedFormat(null);
    }
  }

  const checkResults = observedCheckResults(report?.testing);
  return <ReportTextScope language={language} resetKey={detail.report} placeNote={false}><section className={`detailed-evidence${ordinaryPrReview ? " evidence-overview" : ""}`} lang={language === "ko" ? "ko" : undefined}>{copyUnavailable ? <p className="dashboard-boundary" lang={appLanguage !== language ? appLanguage : undefined}><Info size={15} /> {copyUnavailableMessage}</p> : null}{copyError ? <p className="dashboard-boundary" lang={appLanguage !== language ? appLanguage : undefined}><Info size={15} /> {appText.copyFailed}</p> : null}{ordinaryPrReview ? <PrEvidenceReview review={ordinaryPrReview} language={language} compact codeContext={codeContext} leadInSummary={leadInSummary} codeSelection={codeSelection} externalCodePane={externalCodePane} /> : null}{contractCode.length && codeContext ? <details className="pr-evidence-context"><summary>{t.referencedCode}</summary>{contractCode.map(item => <div key={item.evidenceId}><code>{item.label}</code><ReportCodeViewer item={item} {...codeContext} locale={language} /></div>)}</details> : null}{!ordinaryPrReview || report?.ordinaryDocumentationSummary || report?.ordinaryStaticSummary ? <details className="dashboard-supporting-details" ><summary>{t.supportingEvidence}</summary><div className="detail-grid">{report?.ordinaryDocumentationSummary ? <section aria-label={v.scopedDocumentation}><h5>{v.documentationPredicate}</h5>{presentOrdinaryDocumentationSummary(report.ordinaryDocumentationSummary).map((line, index) => <p key={index}><ReportText text={line} /></p>)}</section> : null}{report?.ordinaryStaticSummary ? <section aria-label={v.scopedStatic}><h5>{v.staticPredicate}</h5>{presentOrdinaryStaticSummary(report.ordinaryStaticSummary).map((line, index) => <p key={index}><ReportText text={line} /></p>)}</section> : null}{!ordinaryPrReview ? <>{ordinaryPrAssessment ? <section><h5>{ordinaryPrAssessment.heading}</h5><div className="detail-row"><span>{v.result}</span><strong>{ordinaryPrAssessment.conclusionLabel}</strong></div><div className="detail-row"><span>{v.source}</span><strong>{ordinaryPrAssessment.sourceLabel}</strong></div><div className="detail-row"><span>{v.counts}</span><strong>{ordinaryPrAssessment.countsLabel}</strong></div>{ordinaryPrAssessment.reasonLabels.map((reason) => <div className="detail-row" key={reason}><span>{v.why}</span><strong>{reason}</strong></div>)}</section> : null}<section className="requirement-evidence-section"><h5>{v.requirementsAndObjectives}</h5>{requirementCards.length > 0 ? <RequirementEvidenceList requirements={requirementCards} language={language} /> : <p className="dashboard-empty">{v.unavailable}</p>}</section></> : null}{!ordinaryPrReview ? <section><h5>{v.checksAndCi}</h5>{checkResults.length ? checkResults.map((item) => <div className="detail-row" key={item.label}><span>{v.checkNames[item.label] ?? item.label}</span><strong>{language === "ko" ? v.checkStatus[item.status] : item.status}</strong></div>) : <p className="dashboard-empty">{v.noCheckResults}</p>}</section> : null}{!ordinaryPrReview ? <><section><h5>{v.priorityFiles}</h5>{report?.reviewPriority?.length ? report.reviewPriority.map((item) => <div className="detail-row" key={item.path}><code>{item.path}</code><span>{language === "ko" ? v.priority[item.priority] ?? item.priority : item.priority}</span></div>) : <p className="dashboard-empty">{v.unavailable}</p>}</section><section><h5>{v.suggestedNextStep}</h5><p className="agent-request">{report?.reprompt?.prompt !== undefined ? (ordinaryPrReview ? <ReportText text={report.reprompt.prompt} /> : <Verbatim text={report.reprompt.prompt} />) : v.unavailable}</p></section></> : null}</div></details> : null}<details className="dashboard-report-export"><summary>{t.exportReport}</summary><div className="dashboard-section-heading"><div className="detailed-evidence-actions"><button className="dashboard-secondary-action" disabled={copyUnavailable} onClick={() => { void copyReport("markdown"); }}><Clipboard size={15} /> {copiedFormat === "markdown" ? t.copied : t.copyReport}</button><button className="dashboard-secondary-action" disabled={copyUnavailable} onClick={() => { void copyReport("json"); }}><Clipboard size={15} /> {copiedFormat === "json" ? t.copied : t.copyJson}</button></div></div></details><ReportOriginalTextNote /></section></ReportTextScope>;
}

async function fetchDashboardCopyDetail(id: string, runtime: WorkspaceClient): Promise<DashboardReportDetail | null> {
  const response = await runtime.request(`/api/dashboard/reports?id=${encodeURIComponent(id)}`, { cache: "no-store" });
  const detail = await response.json().catch(() => null);
  return response.ok ? detail : null;
}

function SettingsPanel({ onBack, repositories, repository, onSelectRepository, pending, onUpdate, onLogout, logoutPending, language = "en", onLanguage, deviceSettings }: { language?: ReportLanguage; onLanguage?: (value: ReportLanguage) => void; deviceSettings?: ReactNode; onBack: () => void; repositories: ReturnType<typeof toRepositoryWorkspaceRows>; repository: ReturnType<typeof toRepositoryWorkspaceRows>[number] | undefined; onSelectRepository: (repositoryId: number | undefined) => void; pending: string | null; onUpdate: (setting: RepositorySetting, nextValue: boolean | ReportLanguage, privateAnalysisConsent?: boolean) => Promise<void>; onLogout: () => Promise<void>; logoutPending: boolean }) {
  const [privateConsentAccepted, setPrivateConsentAccepted] = useState(false);
  const needsPrivateConsent = repository?.repositoryPrivate === true && repository.privateAnalysisConsentVersion !== "2026-09-24.v1";
  const c = settingsCopy(language);
  return <section className="dashboard-workspace settings-panel" lang={language === "ko" ? "ko" : undefined}>
    <button type="button" className="dashboard-icon-button settings-back" aria-label={c.backToReports} title={c.backToReports} onClick={onBack}><ArrowLeft size={18} aria-hidden="true" /></button>
    {repositories.length > 1 ? <div className="dashboard-section"><div className="dashboard-section-heading"><div><h3>{c.connectedRepositories}</h3></div></div><div className="repository-tabs">{repositories.map((item) => <button key={`${item.installationId}:${item.repositoryId}`} className={item.repositoryId === repository?.repositoryId ? "repository-tab active" : "repository-tab"} aria-pressed={item.repositoryId === repository?.repositoryId} onClick={() => { setPrivateConsentAccepted(false); onSelectRepository(item.repositoryId); }}><span className="repository-tab-name">{item.repositoryFullName}</span><RepositoryMeta analysisOn={isActiveRepositoryGrant(item)} commentsOn={item.commentEnabled} privateRepository={item.repositoryPrivate === true} copy={c} /></button>)}</div></div> : null}
    {repository ? <><div className="dashboard-section-heading"><div><p className="dashboard-eyebrow">{repository.repositoryFullName}</p><h3>{c.repositorySettings}</h3></div></div>
      {/* Private repositories: the consent notice stays in one disclosure, open while consent is still needed; no always-on helper. */}
      {repository.repositoryPrivate === true ? <div className="settings-private">{needsPrivateConsent ? <label className="dashboard-toggle-row"><span><strong>{c.approvePrivate}</strong></span><input type="checkbox" checked={privateConsentAccepted} onChange={(event) => setPrivateConsentAccepted(event.target.checked)} /></label> : null}<details className="settings-private-details" open={needsPrivateConsent}><summary>{c.privateDetails}</summary><p>{c.privateNotice}</p></details></div> : null}
      <SettingToggle label={c.automaticAnalysis} detail={c.automaticAnalysisDetail} checked={isActiveRepositoryGrant(repository)} pending={pending === "analysisEnabled"} disabled={needsPrivateConsent && !privateConsentAccepted} onChange={(value) => { void onUpdate("analysisEnabled", value, value && needsPrivateConsent && privateConsentAccepted); }} />
      <SettingToggle label={c.savedReports} checked={repository.saveReportsEnabled} pending={pending === "saveReportsEnabled"} onChange={(value) => { void onUpdate("saveReportsEnabled", value); }} />
      <SettingToggle label={c.summaryComments} detail={repository.commentEnabled ? c.commentsEnabled : c.commentsOff} checked={repository.commentEnabled} pending={pending === "commentEnabled"} onChange={(value) => { void onUpdate("commentEnabled", value); }} />
      {repository.repositoryPrivate === true && repository.llmAnalysisMode === "enhanced" ? <SettingToggle label={c.enhancedConsent} detail={c.enhancedConsentDetail} checked={repository.hybridPlannerConsentVersion === "2026-08-12.v1"} pending={pending === "hybridPlannerConsent"} onChange={(value) => { void onUpdate("hybridPlannerConsent", value); }} /> : null}
    </> : <p className="dashboard-empty">{c.selectRepository}</p>}
    {onLanguage || deviceSettings ? <div className="dashboard-app-settings">
      <h3>{c.appSettings}</h3>
      {deviceSettings}
      {onLanguage ? <ReportLanguageSetting copy={c} value={language} pending={pending === "reportLanguage"} onChange={onLanguage} /> : null}
    </div> : null}
    <section className="dashboard-account-settings" aria-labelledby="settings-account-title">
      <h3 id="settings-account-title">{c.account}</h3>
      <ul className="settings-rows">
        <li><a href="/privacy">{c.privacyPolicy}<ChevronRight size={16} aria-hidden="true" /></a></li>
        <li><a href="/terms">{c.termsOfService}<ChevronRight size={16} aria-hidden="true" /></a></li>
        <li><button type="button" disabled={logoutPending} onClick={() => { void onLogout(); }}>{logoutPending ? c.signingOut : c.logOut}</button></li>
        <li><a className="is-danger" href="/account/delete">{c.deleteAccount}<ChevronRight size={16} aria-hidden="true" /></a></li>
      </ul>
    </section>
  </section>;
}

/** First-connection guide: the same three steps as the home page, with the current step's real action. */
export function ConnectRepositoryGuide({ stage, onInstall, onConfirm, copy = settingsCopy("en") }: { stage: "install" | "reauth" | "installation" | "repository"; onInstall: () => void; onConfirm: () => void; copy?: SettingsCopy }) {
  const current = stage === "reauth"
    ? { title: copy.guideReauthTitle, body: copy.guideReauthBody }
    : stage === "installation"
    ? { title: copy.guideInstallationTitle, body: "" }
    : stage === "repository"
      ? { title: copy.guideRepositoryTitle, body: "" }
      : { title: copy.guideInstallTitle, body: copy.guideInstallBody };
  return <section className="dashboard-connect-guide" aria-labelledby="connect-guide-title">
    <p className="dashboard-eyebrow">{copy.guideEyebrow}</p>
    <h2 id="connect-guide-title">{copy.guideTitle}</h2>
    <ol className="connect-steps">
      <li className="is-done"><span className="connect-step-mark" aria-hidden="true"><CheckCircle2 size={18} /></span><div><h3>{copy.guideSignedIn}</h3></div></li>
      <li className="is-current" aria-current="step"><span className="connect-step-mark" aria-hidden="true">2</span><div><h3>{current.title}</h3>{current.body ? <p>{current.body}</p> : null}{stage === "install" ? <button type="button" className="dashboard-primary-action" onClick={onInstall}><Github size={17} aria-hidden="true" /> {copy.addRepositories}</button> : stage === "reauth" ? <p className="connect-step-action" role="status"><button type="button" className="dashboard-primary-action" onClick={onConfirm}><Github size={17} aria-hidden="true" />{copy.guideConfirm}</button></p> : null}</div></li>
      <li><span className="connect-step-mark" aria-hidden="true">3</span><div><h3>{copy.guideOpenReport}</h3></div></li>
    </ol>
  </section>;
}

/** A yes/no step before an action that costs money or cannot be undone. Focus moves in on open; Escape and the backdrop cancel. */
function ConfirmDialog({ id, eyebrow, title, body, confirmLabel, cancelLabel, danger = false, pending = false, language, onConfirm, onCancel }: { id: string; eyebrow?: string; title: string; body: string; confirmLabel: string; cancelLabel: string; danger?: boolean; pending?: boolean; language?: ReportLanguage; onConfirm: () => void; onCancel: () => void }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => { ref.current?.focus(); }, []);
  return <>
    <div className="dashboard-dialog-backdrop" aria-hidden="true" onClick={pending ? undefined : onCancel} />
    <section ref={ref} tabIndex={-1} className="analysis-choice-dialog" role="alertdialog" aria-modal="true" aria-labelledby={`${id}-title`} aria-describedby={`${id}-body`} lang={language === "ko" ? "ko" : undefined} onKeyDown={(event) => { if (event.key === "Escape" && !pending) onCancel(); }}>
      <div>{eyebrow ? <p className="dashboard-eyebrow">{eyebrow}</p> : null}<h3 id={`${id}-title`}>{title}</h3><p id={`${id}-body`}>{body}</p></div>
      <div className="analysis-choice-actions"><button type="button" className="dashboard-text-action" disabled={pending} onClick={onCancel}>{cancelLabel}</button><button type="button" className={`dashboard-primary-action${danger ? " is-danger" : ""}`} disabled={pending} onClick={onConfirm}>{confirmLabel}</button></div>
    </section>
  </>;
}

/** One label scale for repository state wherever repositories are listed. */
function RepositoryMeta({ analysisOn, commentsOn, privateRepository, copy = settingsCopy("en") }: { analysisOn: boolean; commentsOn?: boolean; privateRepository?: boolean; copy?: SettingsCopy }) {
  return <span className="repository-meta"><span className={`dashboard-status tone-${analysisOn ? "ok" : "none"}`}><i aria-hidden="true" />{analysisOn ? copy.analysisOn : copy.analysisOff}</span><span className="repository-meta-item">{commentsOn ? copy.commentsOnChip : copy.commentsOffChip}</span>{privateRepository ? <span className="repository-meta-item">{copy.privateChip}</span> : null}</span>;
}

/** One app-wide choice, saved on every repository; the server freezes it into each new report, so existing reports keep their language. */
/** The device language is already checked before any choice, and a checked radio fires no change: pressing it must still save. */
function ReportLanguageSetting({ copy, value, pending, onChange }: { copy: SettingsCopy; value: ReportLanguage; pending: boolean; onChange: (value: ReportLanguage) => void }) {
  return <fieldset className="dashboard-language-setting" disabled={pending} aria-busy={pending}>
    <legend><strong>{copy.reportLanguage}</strong><small>{copy.reportLanguageDetail}</small></legend>
    <div className="dashboard-language-options">{([["en", "English"], ["ko", "한국어"]] as const).map(([code, label]) => <label key={code} className="dashboard-language-option"><input type="radio" name="report-language" value={code} checked={value === code} onChange={() => onChange(code)} onClick={() => { if (value === code) onChange(code); }} /><span lang={code}>{label}</span></label>)}</div>
  </fieldset>;
}

function SettingToggle({ label, detail, checked, pending, disabled = false, onChange }: { label: string; detail?: string; checked: boolean; pending: boolean; disabled?: boolean; onChange: (value: boolean) => void }) {
  return <label className="dashboard-toggle-row"><span><strong>{label}</strong>{detail ? <small>{detail}</small> : null}</span><input type="checkbox" role="switch" className="ui-switch" checked={checked} disabled={pending || disabled} onChange={(event) => onChange(event.target.checked)} /></label>;
}

function SummaryState({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return <div><p>{label}</p><strong className={mono ? "mono" : undefined}>{value}</strong></div>;
}

/** Korean reports show the saved-report status in Korean; the English label still picks the icon and tone. */
/** Freshness in sentence case: the stored value stays upper case, the reader sees a word, not a shout. */
const EN_FRESHNESS: Record<ReturnType<typeof toQuickSummary>["freshness"], string> = { CURRENT: "Current", REFRESHING: "Refreshing", "REFRESH FAILED": "Refresh failed", SUPERSEDED: "Earlier version", STALE: "Stale", SAVED: "Saved" };
const KO_FRESHNESS: Record<ReturnType<typeof toQuickSummary>["freshness"], string> = { CURRENT: "최신", REFRESHING: "갱신 중", "REFRESH FAILED": "갱신 실패", SUPERSEDED: "이전 버전", STALE: "오래됨", SAVED: "저장됨" };
function StatusToken({ label, title, text }: { label: string; title?: string; text?: string }) {
  const failed = /failed|attention/i.test(label);
  const pending = /pending|updating|refresh/i.test(label);
  const stale = /stale/i.test(label);
  const unknown = /unknown|unavailable/i.test(label);
  const Icon = failed ? XCircle : pending || stale ? Clock3 : unknown ? Info : CheckCircle2;
  const tone = failed ? "failed" : pending || stale ? "pending" : unknown ? "unknown" : "success";
  return <span className={`status-token ${tone}`} title={title}><Icon size={13} /> {text ?? label}</span>;
}

function isExistingInstallation(value: unknown): value is ExistingInstallation {
  if (!value || typeof value !== "object") return false;
  const candidate = value as ExistingInstallation;
  return Number.isSafeInteger(candidate.installationId) && candidate.installationId > 0 && typeof candidate.accountLogin === "string";
}

const REPORT_STATUS_KO: Record<string, string> = { UPDATING: "갱신 중", "NEEDS ATTENTION": "확인 필요", CURRENT: "최신", SAVED: "저장됨" };

function headPrefix(headSha?: string, copy: SettingsCopy = settingsCopy("en")): string {
  return headSha?.slice(0, 8) || copy.notRecorded;
}

function formatPrNumber(pullRequestNumber?: number | null, copy: SettingsCopy = settingsCopy("en")): string {
  return pullRequestNumber && Number.isSafeInteger(pullRequestNumber) ? `PR #${pullRequestNumber}` : copy.prNumberMissing;
}

function formatCreatedAt(createdAt: string, copy: SettingsCopy = settingsCopy("en")): string {
  const value = new Date(createdAt);
  return Number.isNaN(value.getTime()) ? copy.dateMissing : value.toLocaleString(copy === settingsCopy("ko") ? "ko-KR" : undefined);
}

function mergeConnectedRepository(current: DashboardRepositoryGrant[], next: DashboardRepositoryGrant): DashboardRepositoryGrant[] {
  const remaining = current.filter((repository) => repository.repositoryId !== next.repositoryId || repository.installationId !== next.installationId);
  return [...remaining, next];
}

function repositoryLabel(repositoryId: number | undefined, repositories: DashboardRepositoryGrant[], ui: Pick<SettingsCopy, "repositoryNumber">): string | undefined {
  return repositories.find((repository) => repository.repositoryId === repositoryId)?.repositoryFullName ?? (repositoryId ? ui.repositoryNumber(repositoryId) : undefined);
}

export { WorkspaceSignIn };

const LAST_REPOSITORY_KEY = "agentproof.workspace.repository.v1";
function storeLastRepositoryId(repositoryId: number) {
  try { window.localStorage.setItem(LAST_REPOSITORY_KEY, String(repositoryId)); } catch { /* storage unavailable: the first repository is used next time */ }
}
/** The stored repository when this account still has it, else the first connected one. */
export function preferredRepositoryId(repositories: Array<{ repositoryId?: number }>): number | undefined {
  let stored: number | undefined;
  try { stored = Number(window.localStorage.getItem(LAST_REPOSITORY_KEY)) || undefined; } catch { stored = undefined; }
  return repositories.find(repository => stored !== undefined && repository.repositoryId === stored)?.repositoryId ?? repositories[0]?.repositoryId;
}

const READ_ACTIVITY_KEY = "agentproof.inbox.read.v1";
/** Activity IDs are per report/job, so the stored set never marks another account's events. */
function readStoredActivityIds(): string[] {
  try {
    const value = JSON.parse(window.localStorage.getItem(READ_ACTIVITY_KEY) ?? "[]");
    return Array.isArray(value) ? value.filter((id): id is string => typeof id === "string").slice(-300) : [];
  } catch { return []; }
}
