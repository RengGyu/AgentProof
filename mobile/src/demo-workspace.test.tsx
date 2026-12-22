import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createDemoWorkspaceClient, DEMO_QUEUED_MS, DEMO_RUNNING_MS } from './demo-workspace';
import { DEMO_REPOSITORY, DEMO_REPOSITORY_ID } from './demo-fixtures';
import { QuickSummaryPanel } from '../../src/components/PublicGitHubDashboard';
import { buildDashboardPrEvidenceReview } from '../../src/lib/pr-evidence-review';
import { citedPurposeReferences, purposeCodeItem, readablePurposeReferenceIds } from '../../src/components/PurposeCodeEvidence';
import { reportCodeReference } from '../../src/lib/report-code-reference';
import { isPurposeReviewForSummary, purposeReviewFailure, purposeSummaryFailure } from '../../src/lib/purpose-summary';
import { toQuickSummary } from '../../src/lib/github-dashboard-view-model';

let fetch: ReturnType<typeof vi.fn>;
let locale: 'en' | 'ko' = 'en';
const onBlocked = vi.fn(), onRun = vi.fn(), onExit = vi.fn();
const client = () => createDemoWorkspaceClient({ locale: () => locale, onBlocked, onRun, onExit, navigate: vi.fn() });
const read = async (c: ReturnType<typeof client>, path: string, init?: RequestInit) => { const response = await c.runtime.request(path, init); return { status: response.status, body: await response.json() }; };
/** A demo whose two simulated runs have finished, so all five pull requests have a report. */
const finishedClient = async () => {
  vi.useFakeTimers();
  try {
    const c = client();
    for (const number of [24, 23]) expect((await read(c, '/api/dashboard/analyze', { method: 'POST', body: JSON.stringify({ prUrl: `https://github.com/${DEMO_REPOSITORY}/pull/${number}` }) })).status).toBe(202);
    await vi.advanceTimersByTimeAsync(DEMO_QUEUED_MS + DEMO_RUNNING_MS);
    return c;
  } finally { vi.useRealTimers(); }
};
beforeEach(() => { locale = 'en'; vi.clearAllMocks(); fetch = vi.fn(); vi.stubGlobal('fetch', fetch); });
afterEach(() => { expect(fetch).not.toHaveBeenCalled(); vi.unstubAllGlobals(); });

it('serves every workspace read from bundled data without any network call', async () => {
  const c = client();
  expect((await read(c, '/api/dashboard/session')).body).toEqual({ signedIn: true });
  expect((await read(c, '/api/dashboard/repositories')).body.repositories).toEqual([expect.objectContaining({ repositoryId: DEMO_REPOSITORY_ID, repositoryFullName: DEMO_REPOSITORY, analysisEnabled: true })]);
  const { reports } = (await read(c, '/api/dashboard/reports')).body;
  expect(reports.map((r: any) => r.pullRequestNumber)).toEqual([27, 26, 25]);
  expect((await read(c, `/api/dashboard/reports?repositoryId=${DEMO_REPOSITORY_ID}&scope=history&offset=0`)).body).toEqual({ reports, hasMore: false, jobs: [] });
  expect((await read(c, '/api/dashboard/activity')).body.activity.map((e: any) => e.reportId)).toEqual(reports.map((r: any) => r.id));
  expect((await read(c, `/api/dashboard/pull-requests?repositoryId=${DEMO_REPOSITORY_ID}`)).body.pullRequests).toHaveLength(5);
  expect((await read(c, `/api/dashboard/pull-requests?repositoryId=${DEMO_REPOSITORY_ID}&pullRequestNumber=24`)).body.pullRequest.state).toBe('closed');
  expect((await read(c, `/api/dashboard/pull-requests?repositoryId=${DEMO_REPOSITORY_ID}&pullRequestNumber=99`)).status).toBe(404);
  expect((await read(c, '/api/dashboard/reports?id=someone-elses-report')).status).toBe(404);
  expect(onBlocked).not.toHaveBeenCalled();
});

it('has a passing, a conflicting and an open-only report, each valid for the report reader in both languages, and so are the two prepared ones', async () => {
  const c = await finishedClient();
  const { reports } = (await read(c, '/api/dashboard/reports')).body;
  const outcomes: Record<number, string[]> = {};
  for (const language of ['en', 'ko'] as const) {
    locale = language;
    for (const meta of reports) {
      const detail = (await read(c, `/api/dashboard/reports?id=${meta.id}`)).body;
      const review = detail.report.purposeReview, summary = detail.report.purposeAssessmentSummary;
      expect(review.locale).toBe(language);
      expect(purposeReviewFailure(review)).toBeNull();
      expect(purposeSummaryFailure(summary)).toBeNull();
      expect(isPurposeReviewForSummary(review, summary)).toBe(true);
      outcomes[meta.pullRequestNumber] = review.clauses.map((clause: any) => clause.implementation);
      const withRepo = { ...detail, id: meta.id, repositoryFullName: DEMO_REPOSITORY };
      const html = renderToStaticMarkup(<QuickSummaryPanel runtime={c.runtime} detail={withRepo} quickSummary={toQuickSummary(withRepo)} onShowDetail={() => undefined} showDetailedEvidence={false} demoMode={false} />);
      for (const clause of review.clauses) expect(html).toContain(clause.purpose);
    }
  }
  expect(outcomes[25]).toEqual(['supports', 'supports']);
  expect(outcomes[27]).toContain('contradicts');
  expect(outcomes[26]).toEqual(['unknown', 'unknown']);
  expect(outcomes[24]).toEqual(['supports', 'unknown']);
  expect(outcomes[23]).toEqual(['supports', 'unknown']);
});

it('opens each cited after-change location in the code reader with an excerpt the reader accepts', async () => {
  const c = await finishedClient();
  const { reports } = (await read(c, '/api/dashboard/reports')).body;
  expect(reports).toHaveLength(5);
  for (const meta of reports) {
    const detail = (await read(c, `/api/dashboard/reports?id=${meta.id}`)).body;
    const review = buildDashboardPrEvidenceReview({ ...detail, id: meta.id, repositoryFullName: DEMO_REPOSITORY })!;
    const heads = citedPurposeReferences(review).filter(ref => ref.side === 'head');
    expect([...readablePurposeReferenceIds(review, true)].sort()).toEqual(heads.map(ref => ref.id).sort());
    for (const ref of heads) {
      const item = purposeCodeItem(review, ref)!;
      const query = new URLSearchParams({ reportId: meta.id, reference: reportCodeReference(item), compare: 'base' });
      const { status, body } = await read(c, `/api/dashboard/report-code?${query}`);
      expect(status).toBe(200);
      // The same checks ReportCodeViewer applies before showing an excerpt.
      expect(body.reference).toBe(reportCodeReference(item));
      expect(body.path).toBe(item.label);
      expect(body.revision).toBe(new URL(item.url!).pathname.split('/')[4]);
      expect(body.focusLine).toBe(item.line);
      expect(body.lines.length).toBeLessThanOrEqual(80);
      expect(body.lines.map((line: any) => line.number)).toEqual(body.lines.map((_: unknown, i: number) => i + 1));
      expect(ref.endLine).toBeLessThanOrEqual(body.totalLines);
      expect(body.lines[ref.startLine - 1].text.length + body.lines[ref.endLine - 1].text.length).toBeGreaterThan(0);
    }
  }
  expect((await read(c, '/api/dashboard/report-code?reportId=demo-report-27&reference=missing:0')).status).toBe(404);
});

it('refuses every action that would write, analyze, register or cost money, and tells the shell', async () => {
  const c = client();
  for (const [path, method] of [['/api/dashboard/analyze', 'POST'], ['/api/analyze', 'POST'], ['/api/dashboard/report-feedback', 'POST'], ['/api/mobile/push-devices', 'POST'],
    ['/api/mobile/account/deletion', 'POST'], ['/api/mobile/account/deletion', 'GET'], ['/api/mobile/github-onboarding/start', 'POST'], ['/api/github/onboarding/repositories', 'GET'], ['/api/auth/github/start', 'POST']]) {
    onBlocked.mockClear();
    const { status, body } = await read(c, path, { method, body: '{}' });
    expect([path, status, body.code]).toEqual([path, 403, 'demo_read_only']);
    expect(onBlocked).toHaveBeenCalledTimes(1);
  }
  onBlocked.mockClear();
  const patch = (settings: object) => read(c, '/api/tenants/repositories', { method: 'PATCH', body: JSON.stringify({ installationId: 9001, repositoryId: DEMO_REPOSITORY_ID, settings }) });
  expect((await patch({ analysisEnabled: false })).body.repository.analysisEnabled).toBe(true);
  expect(onBlocked).toHaveBeenCalledTimes(1);
  // The report language is an app-wide display choice: it changes in memory, without a notice.
  expect((await patch({ reportLanguage: 'ko' })).body.repository.reportLanguage).toBe('ko');
  expect(onBlocked).toHaveBeenCalledTimes(1);
  // Clearing the inbox only empties this demo's own list.
  expect((await read(c, '/api/dashboard/activity', { method: 'POST', body: '{}' })).body.ok).toBe(true);
  expect((await read(c, '/api/dashboard/activity')).body.activity).toEqual([]);
});

it('leaves the demo on sign-out and answers nothing afterwards', async () => {
  const c = client();
  c.runtime.storage.setItem('k', 'v');
  expect((await read(c, '/api/tenants/auth/session', { method: 'DELETE' })).status).toBe(200);
  expect(onExit).toHaveBeenCalledTimes(1);
  expect(c.runtime.storage.length).toBe(0);
  await expect(c.runtime.request('/api/dashboard/session')).rejects.toThrow('Session ended');
});
