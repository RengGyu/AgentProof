"use client";
import { webWorkspaceClient, type WorkspaceClient } from "@/lib/workspace-client";

import {
  AlertTriangle,
  ClipboardCheck,
  Database,
  GitPullRequest,
  History,
  Play,
  RotateCcw,
  ShieldCheck,
  Trash2
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { readAnalyzeResponse } from "@/lib/analyze-response";
import { ReportView } from "@/components/ReportView";
import { clearReportHistory, readReportHistory, saveReportToHistory, type StoredReport } from "@/lib/report-history";
import type { AnalyzeRequest, VerificationReport } from "@/lib/types";
import { onAppLanguageChange, readAppLanguage, type AppLanguage } from "@/lib/app-language";
import { uiServerText } from "@/lib/ui-text";

type AnalysisLaunch = { prUrl: string; listedHeadSha: string };
/** An analysis waiting for the user's go-ahead; prUrl is set when it came from a selected PR. */
type PendingRun = { prUrl?: string };

/** Workspace copy in the one app language (src/lib/app-language). Server error messages pass through uiServerText. */
const COPY = {
  en: {
    noReport: "No report",
    evidence: (coverage: number) => `${coverage}% evidence`,
    historyUnavailable: "Browser history is unavailable. You can still generate and download a report.",
    launchFailed: "Selected PR analysis could not be started.",
    launchFailedHint: "Return to the PR list and select Analyze current PR head again.",
    signInUnavailable: "GitHub sign-in is temporarily unavailable.",
    tryAgainShortly: "Please try again in a moment.",
    installUnavailable: "GitHub App installation is temporarily unavailable.",
    installHint: "Open the dashboard to connect your repository.",
    mismatch: "Analysis response did not match the selected PR.",
    mismatchHint: "Refresh the PR list and try again.",
    historyNotSaved: "Report generated, but browser history could not be saved. Keep this page open or download the report.",
    unreachable: "Could not reach the analysis service.",
    unreachableHint: "Check your connection, then retry. Your PR URL and pasted context remain in the form.",
    historyNotCleared: "Browser history could not be cleared. Check this browser’s storage permissions.",
    workspace: "Workspace",
    intake: "Evidence intake",
    pullRequest: "Pull request",
    prUrl: "PR URL",
    requestEvidence: "Request evidence",
    requestNote: "Optional context only. Use issue/task summaries, not private code, secrets, tokens, or full logs.",
    taskText: "Issue or task text",
    prDescription: "PR description",
    executionEvidence: "Execution evidence",
    executionNote: "Prefer file paths and check summaries. Do not paste raw diffs, full logs, or secret-bearing output.",
    changedFiles: "Changed files",
    changedFilesPlaceholder: "One file path per line",
    checks: "Checks",
    logs: "Logs",
    logsPlaceholder: "Short result summary only; no full logs",
    generating: "Generating",
    generate: "Generate report",
    clear: "Clear",
    confirmRun: "Run a new analysis? It usually takes 1–3 minutes and uses one analysis from your paid allowance.",
    confirmLaunch: "Analyze this PR's current head? It usually takes 1–3 minutes and uses one analysis from your paid allowance.",
    startAnalysis: "Start analysis",
    cancel: "Cancel",
    earlierReport: "The report below is from an earlier analysis.",
    signIn: "Sign in with GitHub",
    install: "Install GitHub App",
    repositorySettings: "Open repository settings",
    usePasted: "Use pasted evidence instead",
    recent: "Recent",
    clearRecent: "Clear recent reports",
    recentNote: "Local summary-only history. Raw evidence is not saved here.",
    saved: (when: string) => `Saved ${when}`,
    saveTimeUnavailable: "Save time unavailable",
    noSaved: "No saved reports.",
    capturedCurrent: "Report captured the current PR head",
    capturedNewer: "PR head changed since the list was loaded; report captured the newer current head",
    listedHead: "Listed head",
    shownHere: " This report is shown here. Recent keeps a local summary when browser storage is available; this action does not add a repository saved report.",
    reopened: "Reopened local summary. Original code evidence and recommendations are not retained here; generate a new report to inspect them.",
    emptyTitle: "Paste a GitHub PR URL",
    emptyBody: "DiffEvidence will show the top risk, missing proof, first files, test/build status, and next agent ask in one 30-second card.",
    requestFailed: "Analysis request could not be completed."
  },
  ko: {
    noReport: "보고서 없음",
    evidence: (coverage: number) => `근거 ${coverage}%`,
    historyUnavailable: "브라우저 기록을 쓸 수 없습니다. 보고서 생성과 다운로드는 계속할 수 있습니다.",
    launchFailed: "선택한 PR 분석을 시작하지 못했습니다.",
    launchFailedHint: "PR 목록으로 돌아가 현재 PR head 분석을 다시 선택하세요.",
    signInUnavailable: "지금은 GitHub 로그인을 쓸 수 없습니다.",
    tryAgainShortly: "잠시 후 다시 시도하세요.",
    installUnavailable: "지금은 GitHub App을 설치할 수 없습니다.",
    installHint: "대시보드에서 저장소를 연결하세요.",
    mismatch: "분석 결과가 선택한 PR과 맞지 않습니다.",
    mismatchHint: "PR 목록을 새로 고친 뒤 다시 시도하세요.",
    historyNotSaved: "보고서는 만들었지만 브라우저 기록에 저장하지 못했습니다. 이 화면을 열어 두거나 보고서를 다운로드하세요.",
    unreachable: "분석 서비스에 연결하지 못했습니다.",
    unreachableHint: "연결을 확인한 뒤 다시 시도하세요. 입력한 PR URL과 내용은 그대로 남아 있습니다.",
    historyNotCleared: "브라우저 기록을 지우지 못했습니다. 이 브라우저의 저장소 권한을 확인하세요.",
    workspace: "작업 공간",
    intake: "근거 입력",
    pullRequest: "풀 리퀘스트",
    prUrl: "PR URL",
    requestEvidence: "요청 근거",
    requestNote: "선택 입력입니다. 이슈·작업 요약만 쓰고, 비공개 코드·비밀값·토큰·전체 로그는 넣지 마세요.",
    taskText: "이슈 또는 작업 내용",
    prDescription: "PR 설명",
    executionEvidence: "실행 근거",
    executionNote: "파일 경로와 검사 요약을 쓰세요. 원본 diff, 전체 로그, 비밀값이 담긴 출력은 붙여 넣지 마세요.",
    changedFiles: "변경된 파일",
    changedFilesPlaceholder: "한 줄에 파일 경로 하나",
    checks: "검사",
    logs: "로그",
    logsPlaceholder: "짧은 결과 요약만, 전체 로그는 넣지 마세요",
    generating: "생성 중",
    generate: "보고서 생성",
    clear: "지우기",
    confirmRun: "새 분석을 실행할까요? 보통 1~3분 걸리고 유료 분석 한도에서 1회가 차감됩니다.",
    confirmLaunch: "이 PR의 현재 head를 분석할까요? 보통 1~3분 걸리고 유료 분석 한도에서 1회가 차감됩니다.",
    startAnalysis: "분석 시작",
    cancel: "취소",
    earlierReport: "아래 보고서는 이전 분석 결과입니다.",
    signIn: "GitHub로 로그인",
    install: "GitHub App 설치",
    repositorySettings: "저장소 설정 열기",
    usePasted: "붙여 넣은 근거로 분석",
    recent: "최근",
    clearRecent: "최근 보고서 지우기",
    recentNote: "요약만 이 기기에 남습니다. 원본 근거는 저장하지 않습니다.",
    saved: (when: string) => `${when} 저장`,
    saveTimeUnavailable: "저장 시각 없음",
    noSaved: "저장된 보고서가 없습니다.",
    capturedCurrent: "보고서가 현재 PR head를 기준으로 만들어졌습니다",
    capturedNewer: "목록을 불러온 뒤 PR head가 바뀌어, 보고서는 더 새로운 현재 head를 기준으로 만들어졌습니다",
    listedHead: "목록의 head",
    shownHere: " 이 보고서는 여기에만 표시됩니다. 브라우저 저장소를 쓸 수 있으면 최근 목록에 요약이 남고, 저장소의 저장된 보고서에는 추가되지 않습니다.",
    reopened: "이 기기에 남은 요약을 다시 열었습니다. 원래 코드 근거와 권장 사항은 남아 있지 않으니, 확인하려면 새 보고서를 만드세요.",
    emptyTitle: "GitHub PR URL을 붙여 넣으세요",
    emptyBody: "DiffEvidence가 가장 큰 위험, 빠진 증명, 먼저 볼 파일, 테스트·빌드 상태, 에이전트에게 다음에 요청할 내용을 30초 카드 하나로 보여 줍니다.",
    requestFailed: "분석 요청을 완료하지 못했습니다."
  }
} as const;

export function AnalyzeWorkspace({ initialReport = null, launchNonce, runtime = webWorkspaceClient }: { initialReport?: VerificationReport | null; launchNonce?: string; runtime?: WorkspaceClient }) {
  const [form, setForm] = useState<AnalyzeRequest>({
    prUrl: "",
    taskText: "",
    prDescription: "",
    changedFiles: "",
    checks: "",
    logs: ""
  });
  const [report, setReport] = useState<VerificationReport | null>(initialReport);
  const [historyWarning, setHistoryWarning] = useState<string | null>(null);
  const [isHistoryReport, setIsHistoryReport] = useState(false);
  const [history, setHistory] = useState<StoredReport[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<{ message: string; hint?: string; guidance?: string[]; loginRequired?: boolean; installRequired?: boolean; connectionRequired?: boolean } | null>(null);
  const [focusReportAfterLoad, setFocusReportAfterLoad] = useState(false);
  const [launchContext, setLaunchContext] = useState<AnalysisLaunch | null>(null);
  const reportRegionRef = useRef<HTMLDivElement | null>(null);
  const analysisInFlight = useRef(false);
  const launchStarted = useRef(false);
  // No analysis starts without this go-ahead: each run uses the paid analysis allowance.
  const [pendingRun, setPendingRun] = useState<PendingRun | null>(null);
  // English until mounted (matches the server render), then the app language as it changes.
  const [language, setLanguage] = useState<AppLanguage>("en");
  const languageRef = useRef<AppLanguage>("en");
  languageRef.current = language;
  const t = COPY[language];
  /** Copy for messages set after an await, in the language chosen by then. */
  const m = () => COPY[languageRef.current ?? "en"];

  const statusLabel = useMemo(() => {
    if (!report) return t.noReport;
    return `${report.summary.priority.toUpperCase()} - ${t.evidence(report.summary.evidenceCoverage)}`;
  }, [report, t]);

  useEffect(() => {
    try {
      setHistory(readReportHistory(runtime.storage));
    } catch {
      setHistoryWarning(COPY[readAppLanguage()].historyUnavailable);
    }
  }, []);

  useEffect(() => {
    setLanguage(readAppLanguage());
    return onAppLanguageChange(setLanguage);
  }, []);

  useEffect(() => {
    if (!report || !focusReportAfterLoad) return;

    reportRegionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    reportRegionRef.current?.focus({ preventScroll: true });
    setFocusReportAfterLoad(false);
  }, [focusReportAfterLoad, report]);

  useEffect(() => {
    if (!launchNonce || launchStarted.current) return;
    launchStarted.current = true;
    try {
      const raw = runtime.launchStorage.getItem("agentproof.pendingAnalysis.v1");
      runtime.launchStorage.removeItem("agentproof.pendingAnalysis.v1");
      const pending: unknown = raw ? JSON.parse(raw) : null;
      if (!pending || typeof pending !== "object" || !("nonce" in pending) || pending.nonce !== launchNonce
        || !("prUrl" in pending) || typeof pending.prUrl !== "string"
        || !/^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/pull\/[1-9]\d*$/.test(pending.prUrl)
        || !("listedHeadSha" in pending) || typeof pending.listedHeadSha !== "string"
        || !/^[a-f0-9]{40}$/i.test(pending.listedHeadSha)) throw new Error("invalid launch");
      const selected = { prUrl: pending.prUrl, listedHeadSha: pending.listedHeadSha };
      setForm(current => ({ ...current, prUrl: selected.prUrl }));
      setLaunchContext(selected);
      setPendingRun({ prUrl: selected.prUrl });
    } catch {
      const copy = COPY[readAppLanguage()];
      setError({ message: copy.launchFailed, hint: copy.launchFailedHint });
    }
  }, [launchNonce]);

  async function signInForAnalysis() {
    if (runtime.signIn) { await runtime.signIn(); return; }
    setLoading(true);
    try {
      const response = await runtime.request("/api/auth/github/start", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-agentproof-csrf": "same-origin" },
        body: JSON.stringify({ returnTo: "/analyze" })
      });
      const body = await response.json().catch(() => null);
      if (!response.ok || typeof body?.authorizationUrl !== "string") throw new Error("Sign-in unavailable");
      runtime.navigate(body.authorizationUrl);
    } catch {
      setError({ message: m().signInUnavailable, hint: m().tryAgainShortly, loginRequired: true });
    } finally {
      setLoading(false);
    }
  }

  async function installForAnalysis() {
    if (runtime.connectRepository) { await runtime.connectRepository(); return; }
    setLoading(true);
    try {
      const response = await runtime.request("/api/github/onboarding/start", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-agentproof-csrf": "same-origin" },
        body: "{}"
      });
      const body = await response.json().catch(() => null);
      if (!response.ok || typeof body?.installUrl !== "string") throw new Error("Installation unavailable");
      runtime.navigate(body.installUrl);
    } catch {
      setError({ message: m().installUnavailable, hint: m().installHint });
    } finally {
      setLoading(false);
    }
  }

  async function runAnalysis(launchedPrUrl?: string) {
    if (analysisInFlight.current) return;
    analysisInFlight.current = true;
    setLoading(true);
    setError(null);
    if (!launchedPrUrl) setLaunchContext(null);

    try {
      const payload: AnalyzeRequest = launchedPrUrl ? { ...form, prUrl: launchedPrUrl } : form;
      const response = await runtime.request("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-agentproof-csrf": "same-origin", "x-agentproof-analysis-key": crypto.randomUUID() },
        body: JSON.stringify(payload)
      });
      const json = await readAnalyzeResponse(response);
      if (json.error) {
        setError({ message: json.error, hint: json.hint, guidance: json.guidance, loginRequired: json.loginRequired, installRequired: json.installRequired, connectionRequired: json.connectionRequired });
        return;
      }

      if (!json.report) {
        throw new Error("Analysis response did not include a report.");
      }

      const nextReport = json.report;
      if (launchedPrUrl && (nextReport.source.url !== launchedPrUrl || nextReport.source.provenance?.origin !== "github_snapshot" || !/^[a-f0-9]{40,64}$/i.test(nextReport.source.provenance.headSha ?? ""))) {
        setError({ message: m().mismatch, hint: m().mismatchHint });
        return;
      }
      setReport(nextReport);
      setIsHistoryReport(false);
      try {
        setHistory(saveReportToHistory(runtime.storage, nextReport));
        setHistoryWarning(null);
      } catch {
        setHistoryWarning(m().historyNotSaved);
      }
      setFocusReportAfterLoad(true);
    } catch {
      setError({ message: m().unreachable, hint: m().unreachableHint });
    } finally {
      analysisInFlight.current = false;
      setLoading(false);
    }
  }

  /** Runs the analysis the user just confirmed. */
  function confirmRun() {
    const run = pendingRun;
    setPendingRun(null);
    if (!run) return;
    return run.prUrl ? runAnalysis(run.prUrl) : runAnalysis();
  }

  function updateForm<K extends keyof AnalyzeRequest>(key: K, value: AnalyzeRequest[K]) {
    if (key === "prUrl") { setLaunchContext(null); setPendingRun(null); }
    setForm((current) => ({ ...current, [key]: value }));
  }

  function clearHistory() {
    try {
      setHistory(clearReportHistory(runtime.storage));
      setHistoryWarning(null);
    } catch {
      setHistoryWarning(m().historyNotCleared);
    }
  }

  const confirmation = pendingRun ? (
    <div className="notice analyze-confirm" role="alertdialog" aria-labelledby="analyze-confirm-text">
      <p id="analyze-confirm-text">{pendingRun.prUrl ? t.confirmLaunch : t.confirmRun}</p>
      {pendingRun.prUrl ? <p><code>{pendingRun.prUrl}</code></p> : null}
      <div className="button-row">
        <button className="button primary" data-confirm-action="start" disabled={loading} onClick={() => confirmRun()}>
          <Play size={16} />
          {t.startAnalysis}
        </button>
        <button className="button" data-confirm-action="cancel" onClick={() => setPendingRun(null)}>{t.cancel}</button>
      </div>
    </div>
  ) : null;

  return (
    <main className="app-shell" lang={language === "ko" ? "ko" : undefined}>
      <header className="topbar">
        <div className="brand">
          <div className="brand-mark" aria-hidden="true">
            <ShieldCheck size={18} />
          </div>
          <div className="brand-copy">
            <span>DiffEvidence</span>
          </div>
        </div>
        <div className="topbar-actions">
          <span className="status-chip">
            <ClipboardCheck size={14} />
            {statusLabel}
          </span>
        </div>
      </header>

      <div className={report ? "layout has-report" : "layout"}>
        <aside className="panel intake">
          <div className="intake-head">
            <div>
              <p className="eyebrow">{t.workspace}</p>
              <h2 className="section-title">{t.intake}</h2>
            </div>
            <Database size={18} aria-hidden="true" />
          </div>

          {/* A selected PR asks first, at the top of the screen it opens on. */}
          {pendingRun?.prUrl ? confirmation : null}

          <section className="input-section" aria-labelledby="pull-request-title">
            <h3 id="pull-request-title">{t.pullRequest}</h3>
            <div className="field">
              <label htmlFor="prUrl">{t.prUrl}</label>
              <input
                id="prUrl"
                className="input"
                value={form.prUrl}
                disabled={loading}
                onChange={(event) => updateForm("prUrl", event.target.value)}
                placeholder="https://github.com/org/repo/pull/123"
              />
            </div>
          </section>

          <section className="input-section" aria-labelledby="request-evidence-title">
            <h3 id="request-evidence-title">{t.requestEvidence}</h3>
            <p className="muted small input-privacy-note">
              {t.requestNote}
            </p>
            <div className="field">
              <label htmlFor="taskText">{t.taskText}</label>
              <textarea
                id="taskText"
                className="textarea"
                value={form.taskText}
                onChange={(event) => updateForm("taskText", event.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="prDescription">{t.prDescription}</label>
              <textarea
                id="prDescription"
                className="textarea"
                value={form.prDescription}
                onChange={(event) => updateForm("prDescription", event.target.value)}
              />
            </div>
          </section>

          <section className="input-section" aria-labelledby="execution-evidence-title">
            <h3 id="execution-evidence-title">{t.executionEvidence}</h3>
            <p className="muted small input-privacy-note">
              {t.executionNote}
            </p>
            <div className="field">
              <label htmlFor="changedFiles">{t.changedFiles}</label>
              <textarea
                id="changedFiles"
                className="textarea"
                value={form.changedFiles}
                onChange={(event) => updateForm("changedFiles", event.target.value)}
                placeholder={t.changedFilesPlaceholder}
              />
            </div>
            <div className="field">
              <label htmlFor="checks">{t.checks}</label>
              <textarea
                id="checks"
                className="textarea compact-textarea"
                value={form.checks}
                onChange={(event) => updateForm("checks", event.target.value)}
                placeholder="test: passed"
              />
            </div>
            <div className="field">
              <label htmlFor="logs">{t.logs}</label>
              <textarea
                id="logs"
                className="textarea compact-textarea"
                value={form.logs}
                onChange={(event) => updateForm("logs", event.target.value)}
                placeholder={t.logsPlaceholder}
              />
            </div>
          </section>

          <div className="button-row">
            <button className="button primary" onClick={() => setPendingRun({})} disabled={loading}>
              <Play size={16} />
              {loading ? t.generating : t.generate}
            </button>
            <button className="button" onClick={() => setReport(null)} disabled={loading}>
              <RotateCcw size={16} />
              {t.clear}
            </button>
          </div>

          {pendingRun && !pendingRun.prUrl ? confirmation : null}

          {error ? (
            <div className="intake-error" role="alert">
              <AlertTriangle size={14} />
              <div className="intake-error-body">
                <strong>{uiServerText(error.message, language, COPY.ko.requestFailed)}</strong>
                {report ? <span>{t.earlierReport}</span> : null}
                {error.hint && uiServerText(error.hint, language, "") ? <span>{uiServerText(error.hint, language, "")}</span> : null}
                {error.loginRequired ? <button className="button primary" disabled={loading} onClick={signInForAnalysis}>{t.signIn}</button> : null}
                {error.installRequired ? <button className="button primary" disabled={loading} onClick={installForAnalysis}>{t.install}</button> : null}
                {error.connectionRequired ? <a className="button primary" href="/dashboard">{t.repositorySettings}</a> : null}
                <button className="button" disabled={loading} onClick={() => {
                  setForm((current) => ({ ...current, prUrl: "" }));
                  setError(null);
                }}>{t.usePasted}</button>
                {error.guidance && error.guidance.some((item) => uiServerText(item, language, "")) ? (
                  <ul className="intake-error-actions">
                    {error.guidance.filter((item) => uiServerText(item, language, "")).map((item) => (
                      <li key={item}>{uiServerText(item, language, "")}</li>
                    ))}
                  </ul>
                ) : null}
              </div>
            </div>
          ) : null}

          <div className="history-block">
            <div className="history-head">
              <h3>
                <History size={14} />
                {t.recent}
              </h3>
              <button className="icon-button" onClick={clearHistory} aria-label={t.clearRecent}>
                <Trash2 size={14} />
              </button>
            </div>
            <p className="muted small">{t.recentNote}</p>
            {historyWarning ? <p role="status" className="muted small">{historyWarning}</p> : null}
            {history.length > 0 ? (
              <ul className="history-list">
                {history.map((item) => (
                  <li key={item.id}>
                    <button onClick={() => {
                      setReport(item.report);
                      setIsHistoryReport(true);
                      setError(null);
                      setFocusReportAfterLoad(true);
                    }}>
                      <span>{item.title}</span>
                      <small>{item.priority.toUpperCase()} - {item.evidenceCoverage}%</small>
                      <small>{Number.isFinite(Date.parse(item.savedAt)) ? t.saved(new Date(item.savedAt).toLocaleString(language === "ko" ? "ko-KR" : "en-US")) : t.saveTimeUnavailable}</small>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted small">{t.noSaved}</p>
            )}
          </div>
        </aside>

        {report ? (
          <div ref={reportRegionRef} tabIndex={-1} className="report-focus-target">
            <>
              {!isHistoryReport && launchContext && report.source.url === launchContext.prUrl && report.source.provenance?.origin === "github_snapshot" && report.source.provenance.headSha ? <p className="notice" role="status">
                {report.source.provenance.headSha === launchContext.listedHeadSha ? t.capturedCurrent : t.capturedNewer}: <code>{report.source.provenance.headSha}</code>. {t.listedHead}: <code>{launchContext.listedHeadSha}</code>.
                <span>{t.shownHere}</span>
              </p> : null}
              {isHistoryReport ? <p className="notice" role="status">{t.reopened}</p> : null}
              <ReportView key={report.analysisId} report={report} mode={isHistoryReport ? "summary" : "full"} />
            </>
          </div>
        ) : (
          <section className="panel empty-state">
            <div>
              <GitPullRequest size={36} />
              <h1>{t.emptyTitle}</h1>
              <p>{t.emptyBody}</p>
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
