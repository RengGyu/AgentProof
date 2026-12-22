import type { WorkspaceClient } from '../../src/lib/workspace-client';
import type { DashboardAnalysisJob } from '../../src/lib/github-dashboard-view-model';
import { DEMO_REPOSITORY, DEMO_REPOSITORY_ID, demoActivity, demoPreparedReport, demoPullRequests, demoReportDetail, demoReports, demoRepositories, demoSource, type DemoLocale } from './demo-fixtures';

type Options = {
  /** The app language at the time of a read; report text and PR titles follow it. */
  locale: () => DemoLocale;
  /** A mutating or paid action was refused (nothing was sent anywhere). */
  onBlocked: () => void;
  /** A simulated run started (true), or the last one finished (false): the shell says that the result is a prepared sample. */
  onRun: (running: boolean) => void;
  /** Sign-out from Settings: leave the demo. */
  onExit: () => void;
  navigate: (path: string) => void;
  now?: () => number;
};

function memoryStorage(): Storage {
  const data = new Map<string, string>();
  return { get length() { return data.size; }, getItem: key => data.get(key) ?? null, setItem: (key, value) => { data.set(key, value); }, removeItem: key => { data.delete(key); }, clear: () => data.clear(), key: index => [...data.keys()][index] ?? null };
}
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
/** How long a simulated run stays in each of the real queue's two waiting states. */
export const DEMO_QUEUED_MS = 1500, DEMO_RUNNING_MS = 4500;
/** Refused with 403 and a closed code: no real response is imitated, and the shell shows why. */
const READ_ONLY = { code: 'demo_read_only', error: 'Not available in the demo.' };

/**
 * The demo's workspace: answers the reads the signed-in screens make from bundled fixtures, in memory.
 * It has no transport at all, so nothing reaches the AgentProof server, GitHub or a model: no analysis,
 * no push registration, no setting saved, no token. Writes are refused (onBlocked), except those that only
 * change this demo's own memory: the report language, clearing the inbox, and a simulated run for a pull
 * request without a report. A run moves a job through the real queue's states on a timer and ends by adding
 * a prepared report; closing the demo cancels it.
 */
export function createDemoWorkspaceClient(options: Options): { runtime: WorkspaceClient; close: () => void; resume: () => void } {
  const now = options.now ?? Date.now;
  const reports = demoReports(now());
  const repositories = demoRepositories();
  let activity = demoActivity(reports);
  const jobs: DashboardAnalysisJob[] = [];
  const timers = new Set<ReturnType<typeof setTimeout>>();
  let open = true;
  const storage = memoryStorage(), launchStorage = memoryStorage();
  const resumeListeners = new Set<() => void>();
  const close = () => { if (!open) return; open = false; for (const timer of timers) clearTimeout(timer); timers.clear(); storage.clear(); launchStorage.clear(); resumeListeners.clear(); };
  const blocked = () => { options.onBlocked(); return json(READ_ONLY, 403); };
  const resume = () => { if (open) for (const listener of [...resumeListeners]) listener(); };
  const after = (ms: number, work: () => void) => { const timer = setTimeout(() => { timers.delete(timer); work(); }, ms); timers.add(timer); };
  const activeJobs = () => jobs.filter(job => job.status === 'queued' || job.status === 'running');
  const runtime: WorkspaceClient = {
    inPlacePrReports: true, storage, launchStorage, navigate: options.navigate,
    subscribeResume(listener) { resumeListeners.add(listener); return () => { resumeListeners.delete(listener); }; },
    async request(path, init = {}) {
      if (!open) throw new Error('Session ended');
      if (init.signal?.aborted) throw new DOMException('Aborted', 'AbortError');
      const url = new URL(path, 'https://demo.invalid');
      const query = url.searchParams, method = (init.method ?? 'GET').toUpperCase();
      const repositoryId = Number(query.get('repositoryId'));
      switch (`${method} ${url.pathname}`) {
        case 'GET /api/dashboard/session': return json({ signedIn: true });
        case 'GET /api/dashboard/repositories': return json({ repositories });
        case 'GET /api/dashboard/activity': return json({ activity });
        case 'POST /api/dashboard/activity': {
          // Clearing the inbox only hides these sample events on this screen.
          const dismissedThrough = new Date(now()).toISOString();
          activity = [];
          return json({ ok: true, dismissedThrough });
        }
        case 'GET /api/dashboard/reports': {
          const id = query.get('id');
          if (id !== null) { const detail = demoReportDetail(id, options.locale(), reports); return detail ? json(detail) : json({ error: 'Report not found.' }, 404); }
          const items = query.has('repositoryId') ? reports.filter(report => report.repositoryId === repositoryId) : reports;
          return json(query.get('scope') === 'history' ? { reports: items, hasMore: false, jobs: repositoryId === DEMO_REPOSITORY_ID ? activeJobs() : [] } : { reports: items });
        }
        case 'GET /api/dashboard/pull-requests': {
          const pullRequests = repositoryId === DEMO_REPOSITORY_ID ? demoPullRequests(options.locale()) : [];
          if (!query.has('pullRequestNumber')) return json({ pullRequests });
          const found = pullRequests.find(pr => pr.number === Number(query.get('pullRequestNumber')));
          return found ? json({ pullRequest: found }) : json({ error: 'Pull request not found.' }, 404);
        }
        case 'POST /api/dashboard/analyze': return startRun(init.body);
        case 'GET /api/dashboard/analyze': {
          const job = jobs.find(item => item.id === query.get('jobId') && item.repositoryId === repositoryId);
          return job ? json({ ok: true, job }) : json({ error: 'Analysis was not found.' }, 404);
        }
        case 'GET /api/dashboard/report-code': return reportCode(query.get('reportId') ?? '', query.get('reference') ?? '');
        case 'PATCH /api/tenants/repositories': return repositorySetting(init.body);
        case 'DELETE /api/tenants/auth/session': close(); options.onExit(); return json({ ok: true });
        default: return blocked();
      }
    }
  };
  /** Answers like the real queue (202 and a job receipt). Only a pull request with a prepared report and none saved yet can run. */
  function startRun(body: RequestInit['body']) {
    let prUrl: unknown;
    try { prUrl = JSON.parse(typeof body === 'string' ? body : '{}').prUrl; } catch { /* refused below */ }
    const number = demoPullRequests('en').find(pr => prUrl === `https://github.com/${DEMO_REPOSITORY}/pull/${pr.number}`)?.number;
    // A repeated tap gets the run that is already going.
    const current = activeJobs().find(job => job.pullRequestNumber === number);
    if (current) return json({ ok: true, accepted: true, job: current }, 202);
    const prepared = number === undefined ? null : demoPreparedReport(number, now());
    if (!prepared || reports.some(report => report.id === prepared.id)) return blocked();
    const job: DashboardAnalysisJob = { id: crypto.randomUUID(), revision: 1, updatedAt: prepared.createdAt, repositoryId: DEMO_REPOSITORY_ID, pullRequestNumber: prepared.pullRequestNumber!, headSha: prepared.headSha!, status: 'queued' };
    jobs.push(job);
    // The workspace reads a job's status when it is resumed, so each step resumes it, as returning to the app does.
    const step = (change: Partial<DashboardAnalysisJob>) => { Object.assign(job, change, { updatedAt: new Date(now()).toISOString() }); resume(); };
    after(DEMO_QUEUED_MS, () => step({ status: 'running' }));
    after(DEMO_QUEUED_MS + DEMO_RUNNING_MS, () => {
      const report = demoPreparedReport(job.pullRequestNumber, now())!;
      reports.unshift(report);
      activity = [...demoActivity([report]), ...activity];
      step({ status: 'saved', reportId: report.id });
      if (!activeJobs().length) options.onRun(false);
    });
    options.onRun(true);
    return json({ ok: true, accepted: true, job }, 202);
  }
  /** The cited file at its exact revision, shaped like the server's excerpt (whole file; every demo file is short). */
  function reportCode(reportId: string, reference: string) {
    const [evidenceId, line] = reference.split(':');
    const entry = demoReportDetail(reportId, options.locale(), reports)?.report?.evidenceIndex?.find(item => item.id === evidenceId);
    const location = entry?.codeLocation;
    const lines = location?.revisionSha ? demoSource(location.revisionSha, location.path) : null;
    if (!location || !lines || line !== '0') return json({ error: 'Referenced code is not available.' }, 404);
    return json({ reference, path: location.path, revision: location.revisionSha, totalLines: lines.length, truncated: false, lines: lines.map((text, i) => ({ number: i + 1, text })) });
  }
  /** Only the report language (an app-wide display choice) changes, in memory. Repository switches are refused and stay as they were. */
  function repositorySetting(body: RequestInit['body']) {
    let request: { repositoryId?: unknown; settings?: Record<string, unknown> } = {};
    try { request = JSON.parse(typeof body === 'string' ? body : '{}'); } catch { /* treated as a refused change */ }
    const repository = repositories.find(item => item.repositoryId === request.repositoryId);
    const settings = request.settings ?? {};
    if (!repository) return json({ error: 'Repository not found.' }, 404);
    const language = settings.reportLanguage;
    if (Object.keys(settings).length === 1 && (language === 'en' || language === 'ko')) { repository.reportLanguage = language; return json({ repository }); }
    options.onBlocked();
    return json({ repository });
  }
  return { runtime, close, resume };
}
