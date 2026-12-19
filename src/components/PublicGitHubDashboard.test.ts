import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const source = readFileSync(new URL("./PublicGitHubDashboard.tsx", import.meta.url), "utf8");
const settingsSource = readFileSync(new URL("./settings-copy.ts", import.meta.url), "utf8");
// Screen text lives in the copy files (English and Korean); the component refers to it by key.
const copySource = settingsSource + readFileSync(new URL("./report-copy.ts", import.meta.url), "utf8") + readFileSync(new URL("./report-view-copy.ts", import.meta.url), "utf8");

describe("PublicGitHubDashboard saved reports", () => {
  it("checks for an existing verified App installation before opening GitHub installation", () => {
    expect(source).toContain('"/api/github/onboarding/callback?existing=1"');
    expect(source).toContain('existing?.next === "select_repository"');
    expect(source).toContain('existing?.next === "choose_installation"');
    expect(source).toContain('"/api/github/onboarding/start"');
    expect(source).toContain('signedIn && !activeInstallationId');
  });

  it("keeps current and updating reports visible in the repository list while stale history stays in Inbox", () => {
    expect(source).toContain("ui.repositoryNumber(repositoryId)");
    expect(source).toContain("PR #");
    expect(source).toContain("formatCreatedAt(report.createdAt, ui)");
    expect(source).toContain("headPrefix(report.headSha, ui)");
    expect(source).toContain("partitionVisibleRepositoryReports");
    expect(source).toContain("reportWorkspaceStatusLabel");
    expect(source).toContain("reportWorkspaceStatusLabel(report.freshness)");
    expect(source).toContain('event.kind === "report_stale"');
    expect(source).toContain('activityStateLabel("Report stale", appLanguage)');
    // Legacy report priority is not shown in the list or report status.
    expect(source).not.toContain("<strong>Priority:</strong>");
  });

  it("shows saved-report availability without a misleading verification verdict", () => {
    expect(source + copySource).toContain("Report:");
    expect(source).not.toContain("Verification:");
    expect(source).not.toContain("verificationOutcomeLabel(report.verificationOutcome)");
  });

  it("keeps the report list compact until the reviewer expands it", () => {
    expect(source).toContain("const DASHBOARD_REPORT_LIST_LIMIT = 5");
    expect(source).toContain("const [reportListExpanded, setReportListExpanded] = useState(false)");
    expect(source).toContain("selectedReports.slice(0, DASHBOARD_REPORT_LIST_LIMIT)");
    expect(source + copySource).toContain("Show all");
    expect(source + copySource).toContain("Show fewer");
  });

  it("keeps an undecodable saved-report row in separate history without allowing it to open or copy", () => {
    expect(source).toContain("REPORT UNAVAILABLE");
    expect(source + copySource).toContain("This saved report cannot be opened right now. Run the analysis again if the state does not recover.");
    expect(source).toContain('disabled={report.availability === "unavailable" || report.availability === "analysis_failed"}');
    expect(source).toContain('report.availability === "unavailable" ? "REPORT UNAVAILABLE"');
    expect(source).toContain("unavailableHistoryReports.map");
    expect(source + copySource).toContain("Previous unavailable reports");
  });

  it("keeps unavailable history separate from current report actions", () => {
    expect(source).toContain("partitionVisibleRepositoryReports");
    expect(source).toContain("unavailableHistoryReports");
    expect(source + copySource).toContain("Previous unavailable reports");
    expect(source).toContain("unavailableHistoryExpanded");
    expect(source).not.toContain("hasUnavailableSelectedReport");
  });

  it("separates connected repositories from previously saved reports and disables a pending selection", () => {
    expect(source + copySource).toContain("Connected repositories");
    expect(source + copySource).toContain("Repository reports");
    expect(source).toContain("disabled={repositorySelectionPending}");
    expect(source).toContain('"/api/dashboard/repositories"');
  });

  it("keeps report-level copy without a bulk-copy action", () => {
    expect(source).not.toContain("Copy all reports");
    expect(source).not.toContain("copySelectedRepositoryReports");
    expect(source).toContain("prepareCurrentDashboardDetailForCopy");
    expect(source).toContain("aria-label={t.copySelected}");
    expect(source).toContain("{t.copyReport}");
    expect(source).toContain("t.copyJson");
  });

  it("renders only the agreed sanitized detail categories", () => {
    expect(source).toContain("<h5>{v.requirementsAndObjectives}</h5>");
    expect(copySource).toContain('"Requirements and PR objectives"');
    expect(source).toContain("RequirementEvidenceList");
    expect(source).toContain("toDashboardRequirementViewModels");
    expect(source).toContain("<h5>{v.priorityFiles}</h5>");
    expect(source).toContain("<h5>{v.suggestedNextStep}</h5>");
    expect(source).not.toContain(">Limitations<");
    expect(source).not.toContain("rawDiff");
    expect(source).not.toContain("rawLog");
    expect(source).not.toContain("pullRequestBody");
    expect(source).not.toContain("issueBody");
  });

  it("uses AgentProof analysis language without exposing provider details", () => {
    expect(source).toContain('label={t.analysisLabel}');
    expect(source + copySource).toContain("Some evidence is unavailable.");
    expect(source).not.toContain("AI explanation");
    expect(source).not.toContain("AI guidance");
    expect(source).not.toContain("provider response must not persist");
  });

  it("omits internal planner policy copy from the reading flow", () => {
    expect(source).not.toContain("Enhanced planning policy");
    expect(source).not.toContain("hybrid_requirement_planner");
    expect(source).not.toContain("gpt-5-mini");
  });

  it("reserves the browser clipboard gesture before waiting for a detail revalidation", () => {
    expect(source).toContain("writeDeferredTextWithBrowserFallback");
    expect(source).toContain("prepareCurrentDashboardDetailForCopy");
    expect(source).not.toContain("copyRevalidatedDashboardDetail");
  });

  it("renders the evidence workspace without inventing issue grouping", () => {
    expect(source + copySource).toContain("Repository reports");
    expect(source + copySource).toContain("No current saved reports in this list.");
    expect(source).toContain('aria-label={ui.reportReader}');
    expect(source).toContain("t.evidenceAndCode");
    expect(source).toContain("report_stale");
    expect(source + copySource).toContain("Saved analysis reports");
    expect(source).not.toContain("Unlinked PRs");
  });

  it("uses the tenant-safe activity endpoint for Inbox events and opens linked reports", () => {
    expect(source).toContain('"/api/dashboard/activity"');
    expect(source).toContain("Inbox");
    expect(source).toContain("ui.recentActivity");
    expect(settingsSource).toContain('recentActivity: "Recent activity"');
    expect(source).toContain("openActivity");
    expect(source).not.toContain("Issue grouping and inbox are unavailable");
  });

  it("keeps navigation copy concise without confusing completed jobs with saved reports", () => {
    expect(source).not.toContain("Reports remain available while an update runs.");
    expect(source).not.toContain("New analyses, pending work, and previous-result notices");
    expect(source).not.toContain("New PR events will appear here after analysis.");
    expect(source + copySource).toContain("No report in recent saved reports");
    expect(source + copySource).toContain("Refresh reports and activity");
    expect(source).toContain("<RotateCw size={18} />");
  });

  it("shows a safe refresh-failure explanation in the existing dashboard workspace", () => {
    expect(source + copySource).toContain("Analysis refresh failed");
    expect(source).toContain("dashboardAnalysisFailureMessage(event.failure, appLanguage)");
    expect(source).not.toContain("event.failure?.code");
    expect(source + copySource).toContain("This saved report remains available.");
  });

  it("opens the saved previous report when a stale Inbox item is selected", () => {
    expect(source).toMatch(/if \(event\.reportId\) \{\s*await openReport\(event\.reportId\);/);
  });

  it("refreshes visible signed-in workspaces and gives the owner a session-only logout", () => {
    expect(source).toContain("DASHBOARD_REFRESH_INTERVAL_MS");
    expect(source).toContain("document.visibilityState === \"visible\"");
    expect(source).toContain("window.setInterval");
    expect(source).toContain("window.clearInterval");
    expect(source).toContain('"/api/tenants/auth/session"');
    expect(source).toContain('method: "DELETE"');
    expect(source).toContain("c.logOut");
    expect(settingsSource).toContain('logOut: "Log out"');
  });

  it("moves an ephemeral preview to the configured OAuth host before starting sign-in", () => {
    expect(source).toContain("github_oauth_callback_origin_mismatch");
    expect(source + copySource).toContain("Opening the configured DiffEvidence address for secure GitHub sign-in.");
  });

  it("keeps repository summary comments opt-in through the existing tenant settings endpoint", () => {
    expect(source).toContain("{ui.summaryComments}");
    expect(settingsSource).toContain('summaryComments: "Summary comments"');
    expect(source).toContain('"/api/tenants/repositories"');
    expect(source).toContain('method: "PATCH"');
    expect(source).toContain("c.commentsOff");
    expect(settingsSource).toContain("Comments are off");
  });

  it("asks for an explicit ON/OFF private analysis choice only when a private repository is selected", () => {
    expect(settingsSource).toContain('connectAnalysisOff: "Connect with analysis OFF"');
    expect(settingsSource).toContain('connectAnalysisOn: "Connect with analysis ON"');
    expect(settingsSource).toContain("selected changed-code excerpts");
    expect(source).toContain("{ui.connectAnalysisOff}");
    expect(source).toContain("{ui.connectAnalysisOn}");
    expect(source).toContain("privateAnalysisConsentOnConnect");
    expect(source).toContain("repository.private ?");
  });

  it("requires an explicit private enhanced-planning consent checkbox with the approved disclosure", () => {
    expect(settingsSource).toContain("Separately allow bounded redacted private Issue and PR source spans for enhanced planning.");
    expect(source).toContain("hybridPlannerConsent");
    expect(settingsSource).toContain("Private enhanced planning consent");
    expect(source).toContain('repository.repositoryPrivate === true && repository.llmAnalysisMode === "enhanced"');
  });
});

describe("concise settings and report status", () => {
  it("uses short private/automatic labels that match the real triggers, and keeps the consent notice in one disclosure", () => {
    expect(settingsSource).toContain('approvePrivate: "Allow private PR analysis"');
    expect(settingsSource).toContain('approvePrivate: "비공개 PR 분석 허용"');
    // shouldHandlePullRequestAction: opened, reopened, synchronize (new commits), ready_for_review.
    // The toggle also says that each report uses the paid analysis allowance.
    expect(settingsSource).toContain('automaticAnalysisDetail: "Creates a report when a PR is opened or gets new commits. Each report uses the paid analysis allowance."');
    expect(settingsSource).toContain('automaticAnalysisDetail: "PR을 열거나 새 커밋이 올라오면 보고서를 자동으로 만듭니다. 보고서마다 유료 분석 한도가 사용됩니다."');
    expect(settingsSource).not.toContain("reportLanguageHelp");
    expect(settingsSource).not.toContain("approvePrivateHelp");
    // The legal notice text is unchanged and still reachable; it is open while consent is needed.
    expect(settingsSource).toContain("Turning on private analysis sends bounded private PR goal text");
    expect(source).toContain('<details className="settings-private-details" open={needsPrivateConsent}><summary>{c.privateDetails}</summary><p>{c.privateNotice}</p></details>');
  });
  it("does not show legacy priority or requirement-evidence fields in the report status", () => {
    expect(source).not.toContain('<SummaryState label="Priority"');
    expect(source).not.toContain('<SummaryState label="Evidence"');
    expect(source).toContain('<SummaryState label={t.analyzedLabel}');
  });
});
