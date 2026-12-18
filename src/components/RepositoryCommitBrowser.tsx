"use client";

import {startAnalysisClientDiagnostic,analysisClientErrorKind} from '@/lib/analysis-client-diagnostics';

import { webWorkspaceClient, type WorkspaceClient } from "@/lib/workspace-client";
import { FileCheck2, Loader2, RotateCw, Search, X } from "lucide-react";
import { searchPullRequests } from "@/lib/pr-search";
import { useEffect, useRef, useState } from "react";
import { readReportHistory, type StoredReport } from "@/lib/report-history";
import { dashboardAnalysisFailureMessage, isDashboardAnalysisJob, type DashboardAnalysisJob } from "@/lib/github-dashboard-view-model";
import type { DashboardRepositoryGrant, DashboardSavedReport, DashboardReportDetail } from "@/lib/github-dashboard-view-model";
import { validateRuntimeReportBoundary } from "@/lib/report-runtime-validation";

type PullRequest = { number: number; title: string; state: string; headSha: string };

/** PR workspace copy, in the one app language. */
const PR_COPY = {
  en: { heading: "Pull requests", recent: "Recent 20 PRs", search: "Search PR # or title", clear: "Clear search", lookingUp: "Looking up…", openThis: "Open this PR", notListed: "Not in the recent list · look up on GitHub", noMatch: "No matching pull request in the recent list.", none: "No pull requests found.", loading: "Loading pull requests…", generating: "Generating…", available: "Report available", previousHead: "Previous head report", statusLoading: "Loading…", statusUnavailable: "Status unavailable", noReport: "No saved report", versions: (n: number) => `${n} versions`, analysisOff: "Analysis is off for this repository (Settings).", savedVersions: "Saved versions", saved: (n: number) => `${n} saved`, regenerate: "Regenerate", generate: "Generate report", regenerateTitle: "Saves a new version. Existing versions are kept.", sameHead: (sha: string) => `Already saved for this commit (${sha}). Regenerate only if checks or settings changed.`, regenerateAnyway: "Regenerate anyway", confirmGenerate: "Run a new analysis for this PR? It usually takes 1–3 minutes and counts toward your analysis limit.", startAnalysis: "Start analysis", cancel: "Cancel", loadingVersions: "Loading versions…", noSaved: "No saved report yet.", latest: "Latest", viewing: "Viewing", unavailable: "Unavailable", previousHeadShort: "Previous head", otherReports: (n: number) => `Other PRs with saved reports (${n})`, otherRepo: (repo: string) => `That pull request belongs to ${repo}. Select that repository first.`, refresh: "Refresh pull requests", closed: "Closed", savedHead: (sha: string) => `Saved · analyzed head ${sha}`, checkingSaved: "Checking saved reports. Server completion is not yet confirmed.", loadFailed: "Could not load pull requests. Check repository access and try again.", jobsUnavailable: "Analysis status could not be checked. Saved reports remain available.", noResponse: "Response not received. Server completion is unknown. Check saved reports before generating again.", historyFailed: "Saved report history could not be loaded. Try again.", signInAgain: "Sign in again to use this workspace.", openSettings: "Open repository settings to continue.", superseded: "Another analysis replaced this request. Check saved reports.", busyMessage: "Generating an evidence report from the PR’s current GitHub head…", mismatch: "The result could not be matched to this PR. Previous reports are unchanged.", notSaved: "Report generated, but it could not be saved. Previous reports are unchanged. Try again.", otherRepository: "That pull request belongs to another repository. Select that repository first.", noMatchLookup: "No matching pull request in the recent list. Enter a PR number to look it up.", notFound: "Pull request not found or not accessible with this repository connection.", checkingResults: "Checking results…", checkSaved: "Check saved reports", timeNotRecorded: "Time not recorded", workspaceLabel: "Pull requests and reports", lookupInput: "Pull request number or URL", lookingUpPr: "Looking up pull request", lookUpPr: (n: number) => `Look up PR #${n}`, selectPr: (n: number) => `Select PR #${n}`, generateFor: (n: number, again: boolean) => `${again ? "Regenerate" : "Generate"} report for PR #${n}`, regenerateAnywayFor: (n: number) => `Regenerate anyway for PR #${n}`, startAnalysisFor: (n: number) => `Start analysis for PR #${n}`, checkSavedFor: (n: number) => `Check saved reports for PR #${n}`, viewReportFor: (n: number) => `View report for PR #${n}`, viewVersion: (id: string) => `View report version ${id}`, foundAfterNoResponse: "A new saved report was found. The earlier response was not confirmed." },
  ko: { heading: "풀 리퀘스트", recent: "최근 PR 20개", search: "PR 번호나 제목 검색", clear: "검색 지우기", lookingUp: "찾는 중…", openThis: "이 PR 열기", notListed: "최근 목록에 없음 · GitHub에서 찾기", noMatch: "최근 목록에 맞는 PR이 없습니다.", none: "PR이 없습니다.", loading: "PR 불러오는 중…", generating: "생성 중…", available: "보고서 있음", previousHead: "이전 커밋 보고서", statusLoading: "불러오는 중…", statusUnavailable: "상태 확인 불가", noReport: "보고서 없음", versions: (n: number) => `버전 ${n}개`, analysisOff: "이 저장소는 분석이 꺼져 있습니다(설정).", savedVersions: "저장된 버전", saved: (n: number) => `${n}개 저장됨`, regenerate: "다시 생성", generate: "보고서 생성", regenerateTitle: "새 버전으로 저장합니다. 기존 버전은 유지됩니다.", sameHead: (sha: string) => `이 커밋(${sha})의 보고서가 이미 있습니다. 검사나 설정이 바뀐 경우에만 다시 생성하세요.`, regenerateAnyway: "그래도 다시 생성", confirmGenerate: "이 PR을 새로 분석할까요? 보통 1~3분 걸리고 분석 한도에 포함됩니다.", startAnalysis: "분석 시작", cancel: "취소", loadingVersions: "버전 불러오는 중…", noSaved: "저장된 보고서가 아직 없습니다.", latest: "최신", viewing: "보는 중", unavailable: "열 수 없음", previousHeadShort: "이전 커밋", otherReports: (n: number) => `저장된 보고서가 있는 다른 PR (${n})`, otherRepo: (repo: string) => `이 PR은 ${repo} 저장소에 있습니다. 먼저 그 저장소를 선택하세요.`, refresh: "PR 새로고침", closed: "닫힘", savedHead: (sha: string) => `저장됨 · 분석한 커밋 ${sha}`, checkingSaved: "저장된 보고서를 확인하는 중입니다. 서버 완료는 아직 확인되지 않았습니다.", loadFailed: "PR을 불러오지 못했습니다. 저장소 접근을 확인하고 다시 시도하세요.", jobsUnavailable: "분석 상태를 확인하지 못했습니다. 저장된 보고서는 그대로 볼 수 있습니다.", noResponse: "응답을 받지 못했습니다. 서버 완료 여부를 알 수 없습니다. 다시 생성하기 전에 저장된 보고서를 확인하세요.", historyFailed: "저장된 보고서 기록을 불러오지 못했습니다. 다시 시도하세요.", signInAgain: "이 작업공간을 쓰려면 다시 로그인하세요.", openSettings: "계속하려면 저장소 설정을 여세요.", superseded: "다른 분석이 이 요청을 대신했습니다. 저장된 보고서를 확인하세요.", busyMessage: "PR의 현재 GitHub 커밋으로 근거 보고서를 만드는 중…", mismatch: "결과를 이 PR과 맞추지 못했습니다. 이전 보고서는 그대로입니다.", notSaved: "보고서를 만들었지만 저장하지 못했습니다. 이전 보고서는 그대로입니다. 다시 시도하세요.", otherRepository: "이 PR은 다른 저장소에 있습니다. 먼저 그 저장소를 선택하세요.", noMatchLookup: "최근 목록에 맞는 PR이 없습니다. PR 번호를 입력해 찾으세요.", notFound: "PR을 찾지 못했거나 이 저장소 연결로 접근할 수 없습니다.", checkingResults: "결과 확인 중…", checkSaved: "저장된 보고서 확인", timeNotRecorded: "시간 기록 없음", workspaceLabel: "PR과 보고서", lookupInput: "PR 번호 또는 URL", lookingUpPr: "PR 찾는 중", lookUpPr: (n: number) => `PR #${n} 찾기`, selectPr: (n: number) => `PR #${n} 선택`, generateFor: (n: number, again: boolean) => `PR #${n} 보고서 ${again ? "다시 만들기" : "만들기"}`, regenerateAnywayFor: (n: number) => `PR #${n} 그래도 다시 만들기`, startAnalysisFor: (n: number) => `PR #${n} 분석 시작`, checkSavedFor: (n: number) => `PR #${n} 저장된 보고서 확인`, viewReportFor: (n: number) => `PR #${n} 보고서 보기`, viewVersion: (id: string) => `보고서 버전 ${id} 보기`, foundAfterNoResponse: "새로 저장된 보고서를 찾았습니다. 앞선 요청의 응답은 확인하지 못했습니다." }
} as const;
type Generation = {
  repositoryId: number; number: number; status: "busy" | "queued" | "running" | "checking" | "saved" | "unsaved" | "error"; message: string;
  requestKey: string; startedAt: number; headSha: string; knownReportIds: string[]; historyRecoveryAllowed: boolean; transportFailure?: boolean; job?: DashboardAnalysisJob; jobChecking?: boolean; selectionVersion?: number;
};
type Commit = { sha: string; message: string; url: string };

/** Last loaded list per repository for this signed-in page, so returning to a
 * repository or from Settings shows it at once while a quiet refresh runs. */
export type PullRequestWorkspaceCache = Map<number, { pullRequests: PullRequest[]; history?: DashboardSavedReport[]; selected: number; extra?: PullRequest[] }>;
type History = { pullRequests?: PullRequest[]; commits?: Commit[]; truncated?: boolean; pullRequestUrl?: string; analysisPrUrl?: string; headSha?: string };

/** Controlled by the dashboard's single repository selection. No browser
 * history stores reports here: only the tenant's durable API is authoritative. */
export function RepositoryPullRequestWorkspace({ repositoryId, repositoryFullName, canGenerate = true, reportLanguage = "en", refreshKey, resumeKey, activeReportId, cache, onOpenReport, onGeneratedReport, onHistoryChange, runtime = webWorkspaceClient }: {
  repositoryId: number; repositoryFullName: string; canGenerate?: boolean; reportLanguage?: "en" | "ko"; refreshKey?: unknown; resumeKey?: number;
  cache?: PullRequestWorkspaceCache;
  /** Report currently open in the reader, marked "Viewing" on the shelf. */
  activeReportId?: string;
  onOpenReport: (id: string) => void;
  onHistoryChange?: (items: DashboardSavedReport[]) => void;
  onGeneratedReport: (detail: DashboardReportDetail) => void;
  runtime?: WorkspaceClient;
}) {
  const t = PR_COPY[reportLanguage === "ko" ? "ko" : "en"];
  const [reload, setReload] = useState(0);
  const cached = cache?.get(repositoryId);
  const [selected, setSelected] = useState(cached?.selected ?? 0);
  const [prState, setPrState] = useState<{ repositoryId: number; items: PullRequest[]; error?: string } | null>(cached ? { repositoryId, items: cached.pullRequests } : null);
  // `loaded` stays true through quiet refreshes so rows never flash a loading state.
  const [history, setHistory] = useState<{ repositoryId: number; items: DashboardSavedReport[]; loading: boolean; loaded?: boolean; error?: string } | null>(cached?.history ? { repositoryId, items: cached.history, loading: false, loaded: true } : null);
  const [generations, setGenerations] = useState<Record<string, Generation>>({});
  // Narrow screens show one column at a time: the PR list or one PR's shelf.
  const [pane, setPane] = useState<"list" | "shelf">("list");
  // The selected PR's saved versions open in place under its row; closed by default.
  const [versionsOpenFor, setVersionsOpenFor] = useState(0);
  // PRs opened by number/URL from outside the recent list, and a pending same-head regeneration.
  const [extraPrs, setExtraPrs] = useState<{ repositoryId: number; items: PullRequest[] } | null>(cached?.extra?.length ? { repositoryId, items: cached.extra } : null);
  const [lookup, setLookup] = useState({ value: "", error: "", busy: false });
  const [confirmRegenerate, setConfirmRegenerate] = useState(0);
  const regenerateButton = useRef<HTMLButtonElement>(null);
  const lookupRequest = useRef(0);
  const running = useRef(new Map<string, AbortController>());
  const generationKey = (number: number) => `${repositoryId}:${number}`;
  const historyRequest = useRef(0);
  // Immediate handler guard; values identify the history read that owns each lock.
  const checkingHistory = useRef(new Map<string, number>());
  const jobReads = useRef(new Map<string, AbortController>());
  const jobBackoff = useRef(new Map<string, {failures:number;next:number}>());
  const forceJobChecks = useRef(new Set<string>());
  const selection = useRef({ repositoryId, number: cached?.selected ?? 0, version: 0 });
  // Invalidate synchronously so an old promise cannot win before effects run.
  if (selection.current.repositoryId !== repositoryId) {
    selection.current = { repositoryId, number: 0, version: selection.current.version + 1 };
  }

  useEffect(() => {
    setSelected(cache?.get(repositoryId)?.selected ?? 0);
    setPane("list");
    setGenerations(previous => Object.fromEntries(Object.entries(previous).filter(([key]) => key.startsWith(`${repositoryId}:`))));
    return () => {
      for (const [key, controller] of running.current) {
        if (key.startsWith(`${repositoryId}:`)) { controller.abort(); running.current.delete(key); }
      }
      for (const key of checkingHistory.current.keys()) if (key.startsWith(`${repositoryId}:`)) checkingHistory.current.delete(key);
      for(const [key,controller] of jobReads.current)if(key.startsWith(`${repositoryId}:`)){controller.abort();jobReads.current.delete(key);jobBackoff.current.delete(key);forceJobChecks.current.delete(key);}
    };
  }, [repositoryId]);

  useEffect(() => {
    const controller = new AbortController();
    const requestId = ++historyRequest.current;
    const failedRequests = new Map(Object.entries(generations)
      .filter(([, g]) => g.repositoryId === repositoryId && ["error", "checking"].includes(g.status) && g.transportFailure)
      .map(([key, g]) => [key, g.requestKey]));
    const valid = () => !controller.signal.aborted && selection.current.repositoryId === repositoryId;
    // A suspended page checks once when visible again, using the dashboard's existing resume event.
    if (failedRequests.size && !runtime.subscribeResume && typeof document !== "undefined" && document.visibilityState === "hidden") return () => controller.abort();
    for (const key of failedRequests.keys()) if (!running.current.has(key)) checkingHistory.current.set(key, requestId);
    setGenerations(previous => {
      let next = previous;
      for (const [key, requestKey] of failedRequests) {
        const failed = previous[key];
        if (failed?.requestKey === requestKey && failed.transportFailure && !running.current.has(key))
          next = { ...next, [key]: { ...failed, status: "checking", message: t.checkingSaved } };
      }
      return next;
    });
    setHistory(previous => previous?.repositoryId === repositoryId ? { ...previous, loading: true, error: undefined } : { repositoryId, items: [], loading: true });
    void (async () => {
      try {
        const response = await runtime.request(`/api/dashboard/pull-requests?repositoryId=${repositoryId}`, { cache: "no-store", signal: controller.signal });
        const body = await response.json();
        if (!response.ok || !Array.isArray(body.pullRequests)) throw new Error();
        if (valid()) setPrState({ repositoryId, items: body.pullRequests });
      } catch {
        if (valid()) setPrState(previous => ({ repositoryId, items: previous?.repositoryId === repositoryId ? previous.items : [], error: t.loadFailed }));
      }
    })();
    void (async () => {
      try {
        const items = new Map<string, DashboardSavedReport>();
        const activeJobs:DashboardAnalysisJob[]=[];
        let offset = 0;
        let jobsUnavailable=false;
        // Fixed-size metadata pages keep every retained version reachable;
        // there is no browser-history cap or current-head-only filter.
        while (valid() && historyRequest.current === requestId) {
          const response = await runtime.request(`/api/dashboard/reports?repositoryId=${repositoryId}&scope=history&offset=${offset}`, { cache: "no-store", signal: controller.signal });
          const body = await response.json();
          if (!response.ok || !Array.isArray(body.reports)) throw new Error();
          if(body.jobsUnavailable===true)jobsUnavailable=true;
          if(offset===0&&Array.isArray(body.jobs))for(const job of body.jobs)if(isDashboardAnalysisJob(job)&&job.repositoryId===repositoryId&&['queued','running'].includes(job.status))activeJobs.push(job);
          for (const report of body.reports) if (report.repositoryId === repositoryId) items.set(report.id, report);
          if (!body.hasMore) break;
          if (!Number.isSafeInteger(body.nextOffset) || body.nextOffset <= offset) throw new Error();
          offset = body.nextOffset;
        }
        if (valid() && historyRequest.current === requestId) {
          const savedReports = [...items.values()].sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
          setHistory({ repositoryId, items: savedReports, loading: false, loaded: true, ...(jobsUnavailable?{error:t.jobsUnavailable}:{}) });
          setGenerations(previous => {
            let next = previous;
            for (const [key, requestKey] of failedRequests) {
              const failed = previous[key];
              if (!failed || failed.requestKey !== requestKey || !["error", "checking"].includes(failed.status) || !failed.transportFailure || running.current.has(key)) continue;
              const found = failed.historyRecoveryAllowed && savedReports.some(report => report.repositoryId === failed.repositoryId && report.pullRequestNumber === failed.number &&
                report.headSha === failed.headSha && report.availability === "available" && report.freshness === "current" && !report.staleAt &&
                typeof report.id === "string" && report.id.length > 0 && !failed.knownReportIds.includes(report.id) &&
                Number.isFinite(Date.parse(report.createdAt)) && Date.parse(report.createdAt) >= failed.startedAt);
              // A saved version confirms availability, not delivery of the failed POST.
              if (found) next = { ...next, [key]: { ...failed, status: "saved", transportFailure: false,
                message: t.foundAfterNoResponse } };
              else next = { ...next, [key]: { ...failed, status: "error", message: t.noResponse } };
            }
            for(const job of activeJobs){
              const key=generationKey(job.pullRequestNumber),previous=next[key];
              if(previous?.status==='busy'||previous?.job?.id===job.id&&previous.job.revision===job.revision||previous&&Date.parse(job.updatedAt)<previous.startedAt)continue;
              next={...next,[key]:{repositoryId,number:job.pullRequestNumber,headSha:job.headSha,requestKey:`job:${job.id}:${job.revision}`,startedAt:Date.parse(job.updatedAt),knownReportIds:savedReports.filter(r=>r.pullRequestNumber===job.pullRequestNumber).map(r=>r.id),historyRecoveryAllowed:false,status:job.status==='running'?'running':'queued',job,message:jobMessage(job.status)}};
            }
            return next;
          });
        }
      } catch {
        if (valid() && historyRequest.current === requestId) {
          setHistory(previous => ({ repositoryId, items: previous?.repositoryId === repositoryId ? previous.items : [], loading: false, loaded: previous?.repositoryId === repositoryId && previous.loaded, error: t.historyFailed }));
          setGenerations(previous => {
            let next = previous;
            for (const [key, requestKey] of failedRequests) {
              const failed = previous[key];
              if (failed?.requestKey === requestKey && failed.status === "checking" && failed.transportFailure && !running.current.has(key))
                next = { ...next, [key]: { ...failed, status: "error", message: t.noResponse } };
            }
            return next;
          });
        }
      } finally {
        for (const key of failedRequests.keys()) if (checkingHistory.current.get(key) === requestId) checkingHistory.current.delete(key);
      }
    })();
    return () => {
      controller.abort();
      for (const key of failedRequests.keys()) if (checkingHistory.current.get(key) === requestId) checkingHistory.current.delete(key);
    };
  }, [repositoryId, runtime, reload, refreshKey, resumeKey]);

  const activeJobSignature=Object.entries(generations).filter(([,g])=>g.repositoryId===repositoryId&&g.job&&['queued','running','checking'].includes(g.status)).map(([key,g])=>`${key}:${g.requestKey}`).sort().join('|');
  const lastJobResume=useRef(resumeKey);
  useEffect(()=>{
    const returned=lastJobResume.current!==resumeKey;lastJobResume.current=resumeKey;
    const controllers:Array<[string,AbortController]>=[];
    if(!runtime.subscribeResume&&typeof document!=='undefined'&&document.visibilityState==='hidden')return;
    for(const [key,g] of Object.entries(generations)){
      if(g.repositoryId!==repositoryId||!g.job||!['queued','running','checking'].includes(g.status))continue;
      const forced=forceJobChecks.current.delete(key)||returned,backoff=jobBackoff.current.get(key);
      if(!forced&&backoff&&(backoff.failures>=3||Date.now()<backoff.next))continue;
      const controller=new AbortController();controllers.push([key,controller]);jobReads.current.set(key,controller);
      const current=()=>!controller.signal.aborted&&selection.current.repositoryId===repositoryId&&jobReads.current.get(key)===controller;
      const update=(change:Partial<Generation>)=>{if(current())setGenerations(previous=>previous[key]?.requestKey===g.requestKey?{...previous,[key]:{...previous[key]!,...change}}:previous);};
      update({jobChecking:true});
      void(async()=>{
        try{
          const response=await runtime.request(`/api/dashboard/analyze?jobId=${encodeURIComponent(g.job!.id)}&repositoryId=${repositoryId}&revision=${g.job!.revision}`,{cache:'no-store',signal:controller.signal});
          if(!current())return;
          if(response.status===401||response.status===403){update({status:'error',message:response.status===401?t.signInAgain:t.openSettings});return;}
          const body=await response.json();const job=body?.job;
          if(!response.ok||!isDashboardAnalysisJob(job)||job.id!==g.job!.id||job.repositoryId!==repositoryId||job.pullRequestNumber!==g.number||job.headSha!==g.headSha)throw new Error('job_status_unavailable');
          if(!current())return;
          if(job.status==='superseded'||job.revision!==g.job!.revision){update({status:'error',message:t.superseded});return;}
          if(job.status==='saved'){
            if(!job.reportId)throw new Error('job_saved_ack_missing');
            const detailResponse=await runtime.request(`/api/dashboard/reports?id=${encodeURIComponent(job.reportId)}`,{cache:'no-store',signal:controller.signal});
            const detail=await detailResponse.json();
            if(!current())return;
            // Persisted tenant summaries omit source provenance. Their signed purpose
            // review retains the snapshot SHA; require every available anchor to agree.
            const sourceHead=detail.report?.source?.provenance?.headSha;
            const reviewHead=detail.report?.purposeReview?.headSha;
            const boundHead=(sourceHead===g.headSha||reviewHead===g.headSha)&&
              (sourceHead===undefined||sourceHead===g.headSha)&&(reviewHead===undefined||reviewHead===g.headSha);
            if(!detailResponse.ok||detail.id!==job.reportId||detail.repositoryId!==repositoryId||detail.pullRequestNumber!==g.number||detail.headSha!==g.headSha||detail.availability!=='available'||!Number.isFinite(Date.parse(detail.createdAt))||!validateRuntimeReportBoundary({boundary:'signed_summary_read',projection:'tenant',report:detail.report}).valid||!boundHead)throw new Error('job_saved_result_invalid');
            update({status:'saved',transportFailure:false,message:t.savedHead(g.headSha.slice(0,12))});
            ++historyRequest.current;
            setHistory(previous=>({repositoryId,items:[{...detail},...(previous?.repositoryId===repositoryId?previous.items.filter(r=>r.id!==detail.id):[])].sort((a,b)=>b.createdAt.localeCompare(a.createdAt)),loading:false,loaded:true}));
            if(selection.current.number===g.number&&selection.current.version===g.selectionVersion)onGeneratedReport(detail);
          }else if(job.status==='failed')update({status:'error',message:dashboardAnalysisFailureMessage(undefined, reportLanguage),transportFailure:false});
          else if(job.status==='unknown')update({status:'error',job,message:reportLanguage==='ko'?'분석은 종료됐지만 저장된 결과를 확인하지 못했습니다. 저장된 보고서를 확인하세요.':'Analysis ended without a confirmed saved result. Check saved reports.',transportFailure:false});
          else update({status:job.status==='running'?'running':job.status==='queued'?'queued':'checking',message:jobMessage(job.status)});
          jobBackoff.current.delete(key);
        }catch{
          if(current()){
            const failures=(jobBackoff.current.get(key)?.failures??0)+1;
            jobBackoff.current.set(key,{failures,next:Date.now()+Math.min(60_000,5_000*2**(failures-1))});
            update({status:'checking',message:reportLanguage==='ko'?'상태를 확인하지 못했습니다. 저장된 보고서를 다시 확인하세요.':'Status could not be checked. Check saved reports again.'});
          }
        }finally{update({jobChecking:false});if(jobReads.current.get(key)===controller)jobReads.current.delete(key);}
      })();
    }
    return()=>{for(const[key,controller]of controllers){controller.abort();if(jobReads.current.get(key)===controller)jobReads.current.delete(key);}};
  },[repositoryId,runtime,reload,refreshKey,resumeKey,activeJobSignature]);

  function jobMessage(status:string){return status==='running'?(reportLanguage==='ko'?'서버에서 분석 중…':'Analyzing on the server…'):status==='queued'?(reportLanguage==='ko'?'분석 대기 중…':'Analysis queued…'):(reportLanguage==='ko'?'완료 여부가 아직 확인되지 않았습니다.':'Completion is not yet confirmed.');}

  useEffect(() => {
    if (history?.repositoryId === repositoryId && history.loaded) onHistoryChange?.(history.items);
  }, [history, repositoryId]);

  useEffect(() => {
    if (!cache || prState?.repositoryId !== repositoryId) return;
    cache.set(repositoryId, { pullRequests: prState.items, history: history?.repositoryId === repositoryId && history.loaded ? history.items : cache.get(repositoryId)?.history, selected, extra: extraPrs?.repositoryId === repositoryId ? extraPrs.items : [] });
  }, [prState, history, selected, extraPrs, repositoryId]);

  function selectPr(number: number) {
    selection.current = { repositoryId, number, version: selection.current.version + 1 };
    setSelected(number);
    // A pending same-head confirmation belongs to the moment it was asked; any new selection or opened version drops it.
    setConfirmRegenerate(0);
  }

  function cancelRegenerate() {
    setConfirmRegenerate(0);
    regenerateButton.current?.focus({ preventScroll: true });
  }

  async function generate(pr: PullRequest) {
    const key = generationKey(pr.number);
    if (running.current.has(key) || checkingHistory.current.has(key) || ["checking","queued","running"].includes(generations[key]?.status??"") || !canGenerate) return;
    selectPr(pr.number);
    const version = selection.current.version;
    const controller = new AbortController();
    const attempt = { repositoryId, number: pr.number, requestKey: crypto.randomUUID(), startedAt: Date.now(), headSha: pr.headSha,
      // History has no origin request ID: overlapping unknown deliveries cannot be attributed safely.
      selectionVersion:version,
      historyRecoveryAllowed: generations[key]?.historyRecoveryAllowed !== false && !generations[key]?.transportFailure,
      knownReportIds: history?.repositoryId === repositoryId ? history.items.filter(r => r.pullRequestNumber === pr.number).map(r => r.id) : [] };
    let diagnostic:ReturnType<typeof startAnalysisClientDiagnostic>;
    const recordAbort=()=>diagnostic?.record('abort');
    running.current.set(key, controller);
    setGenerations(previous => ({ ...previous, [key]: { ...attempt, status: "busy", message: t.busyMessage } }));
    const valid = () => !controller.signal.aborted && running.current.get(key) === controller && selection.current.repositoryId === repositoryId;
    let failureMessage = dashboardAnalysisFailureMessage(undefined, reportLanguage);
    let responseStatus:number|undefined;let receivePhase:'transport'|'body'|'validation'|'display'='transport';
    try {
      const clientRequestId=attempt.requestKey;
      diagnostic=startAnalysisClientDiagnostic(clientRequestId,version);
      if(diagnostic)controller.signal.addEventListener('abort',recordAbort,{once:true});
      const response = await runtime.request("/api/dashboard/analyze", {
        method: "POST", signal: controller.signal,
        headers: { "Content-Type": "application/json", "x-agentproof-csrf": "same-origin", "x-agentproof-analysis-key": clientRequestId },
        body: JSON.stringify({ prUrl: `https://github.com/${repositoryFullName}/pull/${pr.number}` })
      });
      responseStatus=response.status;receivePhase='body';
      diagnostic?.headers(response);
      const body = await response.json().catch(error => {
        diagnostic?.record('body_failed');
        // A known HTTP failure stays a failure; a lost successful body leaves delivery unknown.
        if (response.ok && error instanceof TypeError) throw error;
        return null;
      });
      if(body!==null)diagnostic?.record('body_parsed');
      receivePhase='validation';
      if (!valid()) {diagnostic?.record('view_ignored');return;}
      if (!response.ok) diagnostic?.record('http_error',{status:response.status});
      if (!response.ok) {
        failureMessage = dashboardAnalysisFailureMessage({ code: response.status === 401 ? "workspace_session_changed" : body?.code }, reportLanguage);
        throw new Error("analysis_http_failure");
      }
      if(response.status===202){
        const job=body?.job;
        if(!isDashboardAnalysisJob(job)||job.repositoryId!==repositoryId||job.pullRequestNumber!==pr.number)throw new Error('analysis_receipt_invalid');
        setGenerations(previous=>({...previous,[key]:{...attempt,headSha:job.headSha,status:job.status==='running'?'running':'queued',message:jobMessage(job.status),job}}));
        setPrState(previous=>previous?.repositoryId===repositoryId?{...previous,items:previous.items.map(p=>p.number===pr.number?{...p,headSha:job.headSha}:p)}:previous);
        setReload(value=>value+1);
        return;
      }
      const target = body?.target;
      let validReport = false;
      try {
        validReport = Boolean(body?.report && validateRuntimeReportBoundary({ boundary: "signed_summary_read", projection: "tenant", report: body.report }).valid);
      } catch { /* Malformed JSON structures must not reach report rendering. */ }
      if (target?.repositoryId !== repositoryId || target?.pullRequestNumber !== pr.number || !/^[a-f0-9]{40}$/i.test(target?.headSha ?? "") ||
          !validReport || body.report.source?.provenance?.origin !== "github_snapshot" || body.report.source.provenance.headSha !== target.headSha ||
          !["saved", "failed"].includes(body.persistence?.status) ||
          (body.persistence.status === "saved" && (typeof body.persistence.id !== "string" || !Number.isFinite(Date.parse(body.persistence.createdAt))))) {
        failureMessage = t.mismatch;
        throw new Error("analysis_result_invalid");
      }
      const saved = body.persistence.status === "saved";
      if(saved)diagnostic?.saved(body.persistence.id,body.persistence.createdAt);
      const detail: DashboardReportDetail = {
        ...target, report: body.report, id: saved ? body.persistence.id : undefined,
        createdAt: saved ? body.persistence.createdAt : undefined,
        priority: body.report.summary.priority, availability: "available",
        freshness: saved ? "current" : "unknown", copyEligible: saved
      };
      setPrState(previous => previous?.repositoryId === repositoryId ? { ...previous, items: previous.items.map(item=>item.number === pr.number ? { ...item, headSha: target.headSha } : item) } : previous);
      setExtraPrs(previous => previous?.repositoryId === repositoryId ? { ...previous, items: previous.items.map(item=>item.number === pr.number ? { ...item, headSha: target.headSha } : item) } : previous);
      if (saved) {
        ++historyRequest.current;
        setHistory(previous => ({ repositoryId, loading: false, loaded: true, items: [
          { ...detail, id: detail.id!, createdAt: detail.createdAt!, priority: detail.priority! },
          ...(previous?.repositoryId === repositoryId ? previous.items.filter(item=>item.id !== detail.id).map(item=>item.pullRequestNumber === pr.number ? { ...item, staleAt: detail.createdAt, freshness: "stale" as const, copyEligible: false } : item) : [])
        ] }));
      }
      setGenerations(previous => ({ ...previous, [key]: { ...attempt, status: saved ? "saved" : "unsaved",
        message: saved ? t.savedHead(target.headSha.slice(0,12)) : t.notSaved } }));
      receivePhase='display';
      diagnostic?.record(selection.current.version===version?'view_selected':'view_ignored',{version:selection.current.version});
      if (selection.current.version === version) onGeneratedReport(detail);
    } catch (error) {
      diagnostic?.record(controller.signal.aborted?'abort':responseStatus&&responseStatus>=400?'http_error':receivePhase==='transport'?'network_error':receivePhase==='display'?'view_error':'validation_error',{errorKind:analysisClientErrorKind(error),aborted:controller.signal.aborted});
      const transportFailure = (receivePhase === 'transport' || receivePhase === 'body') && !controller.signal.aborted && error instanceof TypeError;
      if (valid()) {
        setGenerations(previous => ({ ...previous, [key]: { ...attempt, status: transportFailure ? "checking" : "error", transportFailure,
          message: transportFailure ? t.checkingSaved : failureMessage } }));
        // Metadata GET only, once; no POST retry and no polling loop.
        if (transportFailure) setReload(value => value + 1);
      }
    } finally {
      if(diagnostic)controller.signal.removeEventListener('abort',recordAbort);
      if (running.current.get(key) === controller) running.current.delete(key);
    }
  }

  const recent = prState?.repositoryId === repositoryId ? prState : null;
  const extras = extraPrs?.repositoryId === repositoryId ? extraPrs.items.filter(pr => !recent?.items.some(item => item.number === pr.number)) : [];
  const prs = recent ? { ...recent, items: [...recent.items, ...extras] } : null;
  const savedHistory = history?.repositoryId === repositoryId ? history : null;
  const busy = Object.values(generations).some(g => g.repositoryId === repositoryId && g.status === "busy");
  const otherReports = savedHistory?.items.filter(item => !prs?.items.some(pr=>pr.number === item.pullRequestNumber)) ?? [];
  const versionsFor = (number: number) => savedHistory?.items.filter(item=>item.pullRequestNumber === number) ?? [];
  // Nothing is expanded until the user picks a PR: no generate control shows unasked.
  const activeGeneration = (number: number) => ['busy','queued','running','checking'].includes(generations[generationKey(number)]?.status ?? '');
  // A PR whose analysis is already running on the server shows its progress; that shelf has no enabled generate control.
  const shelfPr = prs?.items.find(pr=>pr.number === selected) ?? (selected ? undefined : prs?.items.find(pr=>activeGeneration(pr.number)));
  const shelfVersions = shelfPr ? versionsFor(shelfPr.number) : [];
  const shelfLatest = shelfVersions.find(item=>item.availability === "available");
  const shelfProgress = shelfPr ? generations[generationKey(shelfPr.number)] : undefined;
  const shelfBusy = ['busy','checking','queued','running'].includes(shelfProgress?.status??'');
  const versionLabel = (index: number) => `v${shelfVersions.length - index}`;

  function openPr(pr: PullRequest) {
    selectPr(pr.number);
    setConfirmRegenerate(0);
    setPane("shelf");
    const latest = versionsFor(pr.number).find(item=>item.availability === "available");
    if (latest) onOpenReport(latest.id);
  }

  const search = prs ? searchPullRequests(prs.items, lookup.value, repositoryFullName) : null;
  const visiblePrs = search?.matches ?? [];

  /** Enter opens the best match; a number outside the loaded list uses the existing single-PR lookup. */
  function submitSearch(event: { preventDefault(): void }) {
    event.preventDefault();
    if (lookup.busy || !search || !lookup.value.trim()) return;
    if (search.otherRepository) { setLookup(previous => ({ ...previous, error: t.otherRepository })); return; }
    const best = search.matches[0];
    if (best && (search.lookupNumber === undefined || best.number === search.lookupNumber)) { openPr(best); return; }
    if (search.lookupNumber !== undefined) { void lookupPr(search.lookupNumber); return; }
    setLookup(previous => ({ ...previous, error: t.noMatchLookup }));
  }

  /** Uses the existing single-PR lookup, so tenant, installation and live repository checks still apply. */
  async function lookupPr(number: number) {
    if (lookup.busy) return;
    const raw = lookup.value;
    const listed = prs?.items.find(pr => pr.number === number);
    if (listed) { openPr(listed); return; }
    const request = ++lookupRequest.current;
    // A late response must not change a newer lookup or a different repository's list.
    const current = () => request === lookupRequest.current && selection.current.repositoryId === repositoryId;
    setLookup({ value: raw, error: "", busy: true });
    try {
      const response = await runtime.request(`/api/dashboard/pull-requests?repositoryId=${repositoryId}&pullRequestNumber=${number}`, { cache: "no-store" });
      const body = await response.json().catch(() => null);
      if (!current()) return;
      const pr = body?.pullRequest;
      if (!response.ok || pr?.number !== number || typeof pr.title !== "string" || typeof pr.state !== "string" || !/^[a-f0-9]{40}$/i.test(pr.headSha ?? "")) throw new Error();
      const found: PullRequest = { number, title: pr.title, state: pr.state, headSha: pr.headSha };
      setExtraPrs(previous => ({ repositoryId, items: [...(previous?.repositoryId === repositoryId ? previous.items.filter(item => item.number !== number) : []), found] }));
      setLookup({ value: raw, error: "", busy: false });
      openPr(found);
    } catch {
      if (current()) setLookup({ value: raw, error: t.notFound, busy: false });
    }
  }

  function checkSavedReports(number: number) {
    const key = generationKey(number), failed = generations[key];
    if(failed?.job&&(['queued','running','checking'].includes(failed.status)||failed.job.status==='unknown')){
      if(jobReads.current.has(key)||forceJobChecks.current.has(key))return;
      forceJobChecks.current.add(key);setGenerations(previous=>previous[key]?.requestKey===failed.requestKey?{...previous,[key]:{...previous[key]!,status:'checking'}}:previous);setReload(value=>value+1);return;
    }
    if (checkingHistory.current.has(key) || failed?.status !== "error" || !failed.transportFailure) return;
    checkingHistory.current.set(key, -1);
    setGenerations(previous => previous[key]?.requestKey === failed.requestKey
      ? { ...previous, [key]: { ...previous[key]!, status: "checking" } } : previous);
    setReload(value => value + 1);
  }

  /** Every analysis is confirmed in place first (paid); opening a version is a separate action. */
  function requestGenerate(pr: PullRequest, latest: DashboardSavedReport | undefined, confirmed = false) {
    const key = generationKey(pr.number);
    if (running.current.has(key) || checkingHistory.current.has(key) || ["checking","queued","running"].includes(generations[key]?.status??"") || !canGenerate) return;
    if (!confirmed) { setConfirmRegenerate(pr.number); return; }
    setConfirmRegenerate(0);
    void generate(pr);
  }

  const historyPending = !savedHistory || (!savedHistory.loaded && !savedHistory.error);
  return <section className={`dashboard-section dashboard-pr-workspace pane-${pane}`} aria-label={t.workspaceLabel}>
    <div className="dashboard-pr-column dashboard-pr-index">
      <div className="dashboard-section-heading"><div><h3>{t.heading}</h3><p className="dashboard-section-copy">{t.recent}</p></div><button className="dashboard-icon-button" aria-label={t.refresh} title={t.refresh} onClick={()=>setReload(value=>value+1)} disabled={busy} aria-busy={savedHistory?.loading || undefined}><RotateCw size={16} className={savedHistory?.loading ? "spin" : undefined} /></button></div>
      <form className="dashboard-pr-lookup" role="search" onSubmit={submitSearch}><Search size={16} aria-hidden="true" className="dashboard-pr-lookup-icon" /><input type="search" enterKeyHint="search" aria-label={t.lookupInput} placeholder={t.search} value={lookup.value} disabled={lookup.busy} onChange={event=>setLookup(previous => previous.busy ? previous : { value: event.target.value, error: "", busy: false })} />{lookup.busy ? <Loader2 size={16} className="spin dashboard-pr-lookup-busy" aria-label={t.lookingUpPr} /> : lookup.value ? <button type="button" className="dashboard-pr-lookup-clear" aria-label={t.clear} title={t.clear} onClick={()=>setLookup({ value: "", error: "", busy: false })}><X size={16} aria-hidden="true" /></button> : null}</form>
      {lookup.error ? <p role="alert" className="dashboard-inline-alert">{lookup.error}</p> : null}
      {!prs ? <p role="status" className="dashboard-shelf-note"><Loader2 className="spin" size={14} /> {t.loading}</p> : null}
      {prs?.error ? <p role="alert" className="dashboard-inline-alert">{prs.error}</p> : null}
      {savedHistory?.error ? <p role="alert" className="dashboard-inline-alert">{savedHistory.error}</p> : null}
      {prs && !prs.error && !prs.items.length && !lookup.value.trim() ? <p className="dashboard-empty">{t.none}</p> : null}
      {search?.otherRepository ? <p role="status" className="dashboard-shelf-note">{t.otherRepo(search.otherRepository)}</p> : null}
      {prs && lookup.value.trim() && !search?.otherRepository && !visiblePrs.length && search?.lookupNumber === undefined ? <p role="status" className="dashboard-empty">{t.noMatch}</p> : null}
      <ul className="dashboard-pr-list">{search?.lookupNumber !== undefined ? <li className="dashboard-pr-row dashboard-pr-lookup-row" key="lookup">
          <button className="dashboard-pr-title" aria-label={t.lookUpPr(search.lookupNumber!)} disabled={lookup.busy} onClick={()=>{void lookupPr(search.lookupNumber!);}}>
            <span className="dashboard-pr-line"><span className="dashboard-pr-number">#{search.lookupNumber}</span><strong>{lookup.busy ? t.lookingUp : t.openThis}</strong></span>
            <span className="dashboard-pr-meta"><span>{t.notListed}</span></span>
          </button>
        </li> : null}{visiblePrs.map(pr => {
        const versions = versionsFor(pr.number);
        const latest = versions.find(item=>item.availability === "available");
        const generating = ['busy','queued','running','checking'].includes(generations[generationKey(pr.number)]?.status??'');
        const [tone, status] = generating ? ["wait", t.generating]
          : latest ? latest.headSha === pr.headSha ? ["ok", t.available] : ["wait", t.previousHead]
          : historyPending ? ["none", t.statusLoading] : savedHistory?.error ? ["fail", t.statusUnavailable] : ["none", t.noReport];
        return <li className={`dashboard-pr-row${shelfPr?.number === pr.number ? " selected" : ""}`} key={pr.number}>
          <button className="dashboard-pr-title" aria-label={t.selectPr(pr.number)} aria-current={shelfPr?.number === pr.number ? "true" : undefined} onClick={()=>openPr(pr)}>
            <span className="dashboard-pr-line"><span className="dashboard-pr-number">#{pr.number}</span><strong>{pr.title}</strong></span>
            <span className="dashboard-pr-meta"><span className={`dashboard-status tone-${tone}`}>{generating ? <Loader2 size={12} className="spin" aria-hidden="true" /> : <i aria-hidden="true" />}{status}</span>{versions.length > 1 ? <span>{t.versions(versions.length)}</span> : null}{pr.state === "open" ? null : <span className={`dashboard-pr-state state-${pr.state}`}>{pr.state === "closed" ? t.closed : pr.state}</span>}</span>
          </button>
          {shelfPr?.number === pr.number ? (() => {
            const sameHead = Boolean(shelfLatest && shelfLatest.headSha === shelfPr.headSha);
            // Every analysis is paid: the button is secondary and always asks once before posting.
            const generateControls = <>
              <button ref={regenerateButton} className="dashboard-secondary-action dashboard-shelf-generate" aria-label={t.generateFor(shelfPr.number, Boolean(shelfLatest))} title={shelfLatest ? t.regenerateTitle : undefined} disabled={shelfBusy || !canGenerate} onClick={()=>requestGenerate(shelfPr, shelfLatest)}>{shelfProgress?.status === "busy" ? <><Loader2 size={15} className="spin" /> {t.generating}</> : <><RotateCw size={15} aria-hidden="true" /> {shelfLatest ? t.regenerate : t.generate}</>}</button>
              {confirmRegenerate === shelfPr.number ? <div className="dashboard-shelf-confirm" role="status"><p>{sameHead ? t.sameHead(shelfLatest!.headSha?.slice(0,7) ?? "") : t.confirmGenerate}</p><div><button className="dashboard-primary-action" aria-label={sameHead ? t.regenerateAnywayFor(shelfPr.number) : t.startAnalysisFor(shelfPr.number)} disabled={shelfBusy || !canGenerate} onClick={()=>requestGenerate(shelfPr, shelfLatest, true)}>{sameHead ? t.regenerateAnyway : t.startAnalysis}</button><button className="dashboard-text-action" onClick={cancelRegenerate}>{t.cancel}</button></div></div> : null}
            </>;
            return <div className="dashboard-pr-shelf" onKeyDown={event => { if (event.key === "Escape" && confirmRegenerate === pr.number) cancelRegenerate(); }}>
            {/* Kept visible in the selected PR area: no-report generation, same-head confirmation, progress and errors. */}
          {!canGenerate ? <p className="dashboard-shelf-note">{t.analysisOff}</p> : null}
          {shelfProgress && shelfProgress.status !== "busy" ? <p role={(shelfProgress.status === "error" && !shelfProgress.transportFailure) || shelfProgress.status === "unsaved" ? "alert" : "status"} className={`dashboard-shelf-note${shelfProgress.status === "saved" ? " tone-ok" : shelfProgress.status === "error" && !shelfProgress.transportFailure || shelfProgress.status === "unsaved" ? " tone-fail" : ""}`} aria-busy={shelfProgress.jobChecking || shelfProgress.status === "checking" && !shelfProgress.job && savedHistory?.loading || undefined}>{shelfProgress.jobChecking || shelfProgress.status === "checking" && !shelfProgress.job && savedHistory?.loading ? <><Loader2 size={14} className="spin" aria-hidden={true} />{reportLanguage === "ko" ? "결과 확인 중…" : t.checkingResults}</> : shelfProgress.message}</p> : null}
          {/* How long to expect while the report is being made: the 39-run E85 measurement took 53-171 s (median 92 s). */}
          {shelfProgress && ['busy','queued','running'].includes(shelfProgress.status) ? <p className="dashboard-shelf-note dashboard-duration-hint">{reportLanguage === "ko" ? "분석은 보통 1~3분 걸립니다." : "Analysis usually takes 1–3 minutes."}</p> : null}
          {shelfProgress && (shelfProgress.status === "error" && shelfProgress.transportFailure || shelfProgress.job && (['queued','running','checking'].includes(shelfProgress.status)||shelfProgress.job.status==='unknown')) ? <button className="dashboard-text-action" aria-label={t.checkSavedFor(shelfPr.number)} disabled={shelfProgress.job ? shelfProgress.jobChecking : savedHistory?.loading} onClick={() => checkSavedReports(shelfPr.number)}>{reportLanguage === "ko" ? "저장된 보고서 확인" : "Check saved reports"}</button> : null}
            {shelfVersions.length ? <details className="dashboard-pr-versions" open={versionsOpenFor === pr.number} onToggle={event => { const open = event.currentTarget.open; setVersionsOpenFor(current => open ? pr.number : current === pr.number ? 0 : current); if (!open) setConfirmRegenerate(current => current === pr.number ? 0 : current); }}>
              <summary>{t.savedVersions} · {(() => { const viewing = shelfVersions.findIndex(item => item.id === activeReportId); return viewing >= 0 ? `${versionLabel(viewing)} / ${shelfVersions.length}` : shelfVersions.length; })()}</summary>
          <div className="dashboard-shelf-heading"><p><span className="dashboard-pr-number">PR #{shelfPr.number}</span> · {t.saved(shelfVersions.length)}</p><h4>{shelfPr.title}</h4></div>
          {generateControls}
              <ol className="dashboard-version-list">{shelfVersions.map((item, index)=>{
          const viewing = item.id === activeReportId;
          const unavailable = item.availability !== "available";
          return <li key={item.id} className={viewing ? "viewing" : undefined}>
            <button className="dashboard-version-card" aria-label={item === shelfLatest ? t.viewReportFor(shelfPr.number) : t.viewVersion(item.id)} aria-current={viewing ? "true" : undefined} disabled={unavailable} onClick={()=>{selectPr(shelfPr.number);onOpenReport(item.id);}}>
              <span className="dashboard-version-badges"><span className="dashboard-version-tag">{versionLabel(index)}</span>{item === shelfLatest ? <span className="dashboard-version-latest">{t.latest}</span> : null}{viewing ? <span className="dashboard-version-viewing">{t.viewing}</span> : null}</span>
              <span className="dashboard-version-meta"><time dateTime={item.createdAt}>{formatVersionTime(item.createdAt, t.timeNotRecorded)}</time><code>{item.headSha?.slice(0,7) ?? "no head"}</code></span>
              {unavailable ? <span className="dashboard-status tone-fail"><i aria-hidden="true" />{t.unavailable}</span> : item.headSha !== shelfPr.headSha ? <span className="dashboard-status tone-wait"><i aria-hidden="true" />{t.previousHeadShort}</span> : null}
            </button>
          </li>;
        })}</ol>
            </details> : <div className="dashboard-shelf-empty">{historyPending ? <p role="status" className="dashboard-shelf-note"><Loader2 className="spin" size={14} /> {t.loadingVersions}</p> : <p className="dashboard-shelf-note">{t.noSaved}</p>}{generateControls}</div>}
          </div>; })() : null}
        </li>;
      })}</ul>
      {otherReports.length ? <details className="dashboard-pr-history"><summary>{t.otherReports(otherReports.length)}</summary>{otherReports.map(item=><button key={item.id} className="dashboard-list-row" aria-label={t.viewVersion(item.id)} disabled={item.availability !== "available"} onClick={()=>{selectPr(item.pullRequestNumber ?? 0);onOpenReport(item.id);}}><FileCheck2 size={15} /><span>PR #{item.pullRequestNumber} · {formatVersionTime(item.createdAt, t.timeNotRecorded)}<small>head {item.headSha?.slice(0,7) ?? "not recorded"}{item.availability !== "available" ? " · Unavailable" : ""}</small></span></button>)}</details> : null}
    </div>
  </section>;
}

function formatVersionTime(value: string, missing = "Time not recorded") {
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : missing;
}

export function RepositoryCommitBrowser({ repositories, runtime = webWorkspaceClient }: { repositories: DashboardRepositoryGrant[]; runtime?: WorkspaceClient }) {
  const connected = repositories.filter((repo): repo is DashboardRepositoryGrant & { repositoryId: number } => repo.enabled && typeof repo.repositoryId === "number");
  const [repositoryId, setRepositoryId] = useState(0);
  const repository = connected.find(repo => repo.repositoryId === repositoryId);
  return <section className="dashboard-section" aria-label="Browse GitHub commits">
    <div className="dashboard-section-heading"><div><h3>PRs and commits</h3></div></div>
    <label>Connected repository <select className="select" aria-label="Repository for commit browsing" value={repository?.repositoryId ?? 0} onChange={event => setRepositoryId(Number(event.target.value))}>
      <option value={0}>Select a repository</option>
      {connected.map(repo => <option key={repo.repositoryId} value={repo.repositoryId}>{repo.repositoryFullName}</option>)}
    </select></label>
    {connected.length === 0 ? <p className="dashboard-empty">Connect a repository to browse its pull requests.</p> : null}
    {repository ? <PullRequestBrowser runtime={runtime} key={repository.repositoryId} repositoryId={repository.repositoryId} repositoryFullName={repository.repositoryFullName} /> : null}
  </section>;
}

export function PullRequestBrowser({ repositoryId, repositoryFullName = "", runtime = webWorkspaceClient }: { repositoryId: number; repositoryFullName?: string; runtime?: WorkspaceClient }) {
  const [pullRequestNumber, setPullRequestNumber] = useState(0);
  const [reload, setReload] = useState(0);
  const [pullRequests, setPullRequests] = useState<PullRequest[]>([]);
  const [result, setResult] = useState<{ query: string; data?: History; error?: string } | null>(null);
  const [selectedSha, setSelectedSha] = useState("");
  const [localReports, setLocalReports] = useState<StoredReport[]>([]);
  const analysisStarted = useRef(false);
  useEffect(() => { setLocalReports(readReportHistory(runtime.storage)); }, []);
  const localSummaryFor = (prUrl: string, headSha: string) => localReports.find(item =>
    item.report?.source?.url?.toLowerCase() === prUrl.toLowerCase()
    && item.report.source.provenance?.origin === "github_snapshot"
    && item.report.source.provenance.headSha?.toLowerCase() === headSha.toLowerCase()
    && Number.isFinite(Date.parse(item.savedAt)));
  const query = `/api/dashboard/pull-requests?repositoryId=${repositoryId}${pullRequestNumber ? `&pullRequestNumber=${pullRequestNumber}` : ""}`;
  useEffect(() => {
    const controller = new AbortController();
    setResult(null);
    setSelectedSha("");
    analysisStarted.current = false;
    void (async () => {
      try {
        const response = await runtime.request(query, { cache: "no-store", signal: controller.signal });
        if (!response.ok) throw new Error();
        const data: History = await response.json();
        if (controller.signal.aborted) return;
        if (data.pullRequests) setPullRequests(data.pullRequests);
        setResult({ query, data });
      } catch {
        if (!controller.signal.aborted) setResult({ query, error: "Could not load GitHub history. Check repository access and try again." });
      }
    })();
    return () => controller.abort();
  }, [query, reload]);
  // Never render a previous request's links while a new selection is loading.
  const current = result?.query === query ? result : null;
  const commits = current?.data?.commits ?? [];
  const selectedCommit = commits.find(commit => commit.sha === selectedSha);
  const selectedLocalSummary = current?.data?.analysisPrUrl && current.data.headSha
    ? localSummaryFor(current.data.analysisPrUrl, current.data.headSha) : null;
  return <div>
    <label>Recent pull request <select className="select" aria-label="Recent pull request" value={pullRequestNumber} onChange={event => { setPullRequestNumber(Number(event.target.value)); setSelectedSha(""); }}>
      <option value={0}>Select a pull request</option>
      {pullRequests.map(pr => <option key={pr.number} value={pr.number}>#{pr.number} · {pr.title} · {pr.state}{repositoryFullName && localSummaryFor(`https://github.com/${repositoryFullName}/pull/${pr.number}`, pr.headSha) ? " · Local summary" : ""}</option>)}
    </select></label>
    {!current ? <p role="status">Loading GitHub history…</p> : current.error ? <p role="alert">{current.error}</p> : !pullRequestNumber && pullRequests.length === 0 ? <p>No pull requests found.</p> : null}
    {current ? <button className="dashboard-text-action" onClick={() => setReload(value => value + 1)}>Refresh GitHub history</button> : null}
    {current?.data?.commits ? <>
      {selectedLocalSummary ? <p className="dashboard-boundary"><FileCheck2 size={16} aria-label="Local summary available" /> Local summary saved {new Date(selectedLocalSummary.savedAt).toLocaleString()} · <a href="/analyze">View in Recent</a></p> : null}
      {current.data.analysisPrUrl && /^[a-f0-9]{40}$/i.test(current.data.headSha ?? "") ? <p>
        <button type="button" className="dashboard-text-action" disabled={analysisStarted.current} onClick={() => {
          if (analysisStarted.current) return;
          try {
            const nonce = crypto.randomUUID();
            runtime.launchStorage.setItem("agentproof.pendingAnalysis.v1", JSON.stringify({ nonce, prUrl: current.data!.analysisPrUrl, listedHeadSha: current.data!.headSha }));
            analysisStarted.current = true;
            runtime.navigate(`/analyze?launch=${nonce}`);
          } catch {
            setResult({ query, error: "Could not start analysis in this browser. Open the PR URL in the analysis workspace." });
          }
        }}>Analyze current PR head</button>
        <span className="dashboard-boundary"> Analysis fetches the PR's current head; it does not analyze the selected historical commit.</span>
      </p> : null}
      {commits.length ? <label>Commit <select className="select" aria-label="Commit to open" value={selectedCommit?.sha ?? ""} onChange={event => setSelectedSha(event.target.value)}>
        <option value="">Select a commit</option>
        {commits.map(commit => <option key={commit.sha} value={commit.sha}>{commit.sha.slice(0, 12)} · {commit.message}</option>)}
      </select></label> : <p>No commits found.</p>}
      {selectedCommit ? <p><code style={{ overflowWrap: "anywhere" }}>{selectedCommit.sha}</code> <a className="dashboard-text-action" href={selectedCommit.url} target="_blank" rel="noopener noreferrer">Open exact commit on GitHub</a></p> : null}
      {current.data.truncated ? <p className="dashboard-boundary">Showing the current head and up to the first 100 PR commits. <a href={current.data.pullRequestUrl} target="_blank" rel="noopener noreferrer">View all PR commits on GitHub</a></p> : null}
    </> : null}
  </div>;
}
