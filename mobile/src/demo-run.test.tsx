import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { RepositoryPullRequestWorkspace } from '../../src/components/RepositoryCommitBrowser';
import { validateRuntimeReportBoundary } from '../../src/lib/report-runtime-validation';
import { createDemoWorkspaceClient, DEMO_QUEUED_MS, DEMO_RUNNING_MS } from './demo-workspace';
import { DEMO_REPOSITORY, DEMO_REPOSITORY_ID } from './demo-fixtures';

// The hook host of the shared workspace's own tests: the real PR list runs against the real demo client.
const hooks = vi.hoisted(() => ({ slots: [] as any[], index: 0, effects: [] as Array<() => void> }));
vi.mock('react', async original => ({
  ...await original<typeof import('react')>(),
  useState(initial: any) {
    const index = hooks.index++;
    if (!(index in hooks.slots)) hooks.slots[index] = typeof initial === 'function' ? initial() : initial;
    return [hooks.slots[index], (next: any) => { hooks.slots[index] = typeof next === 'function' ? next(hooks.slots[index]) : next; }];
  },
  useRef(initial: any) { const index = hooks.index++; return hooks.slots[index] ??= { current: initial }; },
  useEffect(work: () => any, deps: any[]) {
    const index = hooks.index++, old = hooks.slots[index];
    if (!old || deps.some((value, i) => value !== old.deps[i])) hooks.effects.push(() => { old?.cleanup?.(); hooks.slots[index] = { deps, cleanup: work() }; });
  }
}));

let fetch: ReturnType<typeof vi.fn>;
let client: ReturnType<typeof createDemoWorkspaceClient>;
let tree: any, resumeKey = 0, language: 'en' | 'ko' = 'en';
const onBlocked = vi.fn(), onRun = vi.fn(), onGeneratedReport = vi.fn(), request = vi.fn();

function nodes(value: any = tree): any[] { return Array.isArray(value) ? value.flatMap(n => nodes(n)) : value?.props ? [value, ...nodes(value.props.children ?? null)] : []; }
function text(value: any = tree): string { return Array.isArray(value) ? value.map(text).join(' ') : value?.props ? text(value.props.children ?? null) : typeof value === 'string' || typeof value === 'number' ? String(value) : ''; }
function render() {
  hooks.index = 0;
  tree = RepositoryPullRequestWorkspace({ repositoryId: DEMO_REPOSITORY_ID, repositoryFullName: DEMO_REPOSITORY, runtime: client.runtime, reportLanguage: language, resumeKey, onOpenReport: vi.fn(), onGeneratedReport });
  hooks.effects.splice(0).forEach(work => work());
}
async function settle() { for (let round = 0; round < 4; round++) { for (let i = 0; i < 24; i++) await Promise.resolve(); render(); } }
const button = (label: string) => nodes().find(n => n.type === 'button' && n.props['aria-label'] === label);
const row = (number: number) => text(nodes().find(n => n.type === 'li' && n.key === String(number)));
const posts = () => request.mock.calls.filter(([, init]) => init?.method === 'POST');
/** Opens the demo with an empty screen, as entering it from sign-in does. */
async function enter() {
  hooks.slots = []; hooks.effects = []; resumeKey = 0;
  client = createDemoWorkspaceClient({ locale: () => language, onBlocked, onRun, onExit: vi.fn(), navigate: vi.fn() });
  const send = client.runtime.request;
  client.runtime.request = (path, init) => { request(path, init); return send(path, init); };
  // The dashboard's own resume wiring: a resume signal re-reads a job's status.
  client.runtime.subscribeResume!(() => { resumeKey++; });
  render(); await settle();
}
async function run(number: number) {
  button(`Select PR #${number}`).props.onClick(); render();
  button(`Generate report for PR #${number}`).props.onClick(); render();
  button(`Start analysis for PR #${number}`).props.onClick(); render(); await settle();
}
async function pass(ms: number) { await vi.advanceTimersByTimeAsync(ms); await settle(); }

beforeEach(async () => { vi.useFakeTimers(); vi.clearAllMocks(); language = 'en'; fetch = vi.fn(); vi.stubGlobal('fetch', fetch); await enter(); });
afterEach(() => { client.close(); expect(fetch).not.toHaveBeenCalled(); vi.useRealTimers(); vi.unstubAllGlobals(); });

it.each([24, 23])('runs a simulated analysis for PR #%i through the normal states and opens its prepared report, with no network call', async number => {
  expect(row(number)).toContain('No saved report');
  await run(number);
  expect(onRun).toHaveBeenCalledExactlyOnceWith(true);
  expect(row(number)).toContain('Generating…'); expect(row(number)).toContain('Analysis queued…');
  expect(button(`Generate report for PR #${number}`).props.disabled).toBe(true);
  await pass(DEMO_QUEUED_MS);
  expect(row(number)).toContain('Analyzing on the server…');
  expect(onGeneratedReport).not.toHaveBeenCalled();
  await pass(DEMO_RUNNING_MS);
  // The shared workspace accepted the finished report by its own checks, opened it, and lists it.
  expect(onGeneratedReport).toHaveBeenCalledTimes(1);
  expect(onGeneratedReport.mock.calls[0][0]).toMatchObject({ id: `demo-report-${number}`, pullRequestNumber: number });
  expect(row(number)).toContain('Report available'); expect(row(number)).not.toContain('Generating…');
  expect(onRun.mock.calls).toEqual([[true], [false]]);
  expect(onBlocked).not.toHaveBeenCalled();
  const activity = (await (await client.runtime.request('/api/dashboard/activity')).json()).activity;
  expect(activity[0]).toMatchObject({ kind: 'report_ready', reportId: `demo-report-${number}` });
  expect(vi.getTimerCount()).toBe(0);
});

it.each(['en', 'ko'] as const)('keeps the prepared %s reports valid for the whole stored-report schema and says they were not analyzed', async locale => {
  await run(24); await pass(DEMO_QUEUED_MS + DEMO_RUNNING_MS); await run(23); await pass(DEMO_QUEUED_MS + DEMO_RUNNING_MS);
  language = locale;
  for (const number of [24, 23]) {
    const { report } = await (await client.runtime.request(`/api/dashboard/reports?id=demo-report-${number}`)).json();
    expect(validateRuntimeReportBoundary({ boundary: 'signed_summary_read', projection: 'tenant', report })).toMatchObject({ valid: true });
    expect(report.purposeReview.locale).toBe(locale);
    expect(report.limitations).toEqual(['Prepared demo sample; no analysis was run.']);
    expect(report.authenticity).toBeUndefined();
  }
});

it('does not start a second run when the action is repeated', async () => {
  button('Select PR #24').props.onClick(); render();
  button('Generate report for PR #24').props.onClick(); render();
  const start = button('Start analysis for PR #24').props.onClick;
  start(); start(); await settle();
  expect(posts()).toHaveLength(1);
  expect(button('Start analysis for PR #24')).toBeUndefined();
  button('Generate report for PR #24').props.onClick(); await settle();
  expect(button('Start analysis for PR #24')).toBeUndefined(); expect(posts()).toHaveLength(1);
  // The client itself answers a repeated request with the run in progress.
  const { job } = await (await client.runtime.request('/api/dashboard/analyze', posts()[0][1])).json();
  const again = await (await client.runtime.request('/api/dashboard/analyze', posts()[0][1])).json();
  expect(again.job.id).toBe(job.id);
  // The run's own two timers, and the open screen reading its status.
  expect(onRun).toHaveBeenCalledTimes(1); expect(vi.getTimerCount()).toBe(3);
  await pass(DEMO_QUEUED_MS + DEMO_RUNNING_MS);
  const { reports } = await (await client.runtime.request('/api/dashboard/reports')).json();
  expect(reports.map((report: any) => report.pullRequestNumber)).toEqual([24, 27, 26, 25]);
});

it('ends a run with the demo and starts fresh when it is opened again', async () => {
  await run(24); await pass(DEMO_QUEUED_MS);
  const resumed = resumeKey;
  client.close();
  // Only the still-open screen's status read is left; it stops when the screen closes.
  expect(vi.getTimerCount()).toBe(1);
  await vi.advanceTimersByTimeAsync(60_000);
  expect(resumeKey).toBe(resumed); expect(onRun.mock.calls).toEqual([[true]]); expect(onGeneratedReport).not.toHaveBeenCalled();
  await enter();
  expect(row(24)).toContain('No saved report');
  await run(24); await pass(DEMO_QUEUED_MS + DEMO_RUNNING_MS);
  expect(onGeneratedReport).toHaveBeenCalledTimes(1);
});

it('refuses a run for a pull request that already has a report, another repository or an unknown number', async () => {
  for (const path of [`${DEMO_REPOSITORY}/pull/27`, `${DEMO_REPOSITORY}/pull/99`, 'someone/else/pull/24']) {
    onBlocked.mockClear();
    const response = await client.runtime.request('/api/dashboard/analyze', { method: 'POST', body: JSON.stringify({ prUrl: `https://github.com/${path}` }) });
    expect([path, response.status]).toEqual([path, 403]); expect(onBlocked).toHaveBeenCalledTimes(1);
  }
  expect(onRun).not.toHaveBeenCalled(); expect(vi.getTimerCount()).toBe(0);
});
