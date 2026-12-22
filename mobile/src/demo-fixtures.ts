import type { DashboardReportDetail, DashboardRepositoryGrant, DashboardSavedReport } from '../../src/lib/github-dashboard-view-model';
import type { DashboardActivityEvent } from '../../src/lib/dashboard-activity';
import { getStoreReviewSample, storeReviewSamplePullRequest, storeReviewSampleTitle } from '../../src/lib/store-review-demo';

/**
 * Bundled data for the app's demo mode: one fictional repository, five pull requests and three saved
 * reports with different outcomes. Every name, sentence, hash and line of code here is invented.
 *  - PR #27 reuses the store-review sample (one fit, two open rows, one conflict),
 *  - PR #25 is a follow-up whose two rows fit,
 *  - PR #26 has only open rows (a core-supported claim with an open condition, and a check focus),
 *  - PRs #24 and #23 start without a report; a simulated run in the demo adds their prepared ones.
 * The reports carry a purpose summary and collected-file entries so the reader's cited code opens in place.
 */
export type DemoLocale = 'en' | 'ko';
type Text = Record<DemoLocale, string>;
type Review = NonNullable<NonNullable<DashboardReportDetail['report']>['purposeReview']>;
type Clause = Review['clauses'][number];
type Ref = Review['references'][number];

export const DEMO_REPOSITORY_ID = 9101;
export const DEMO_REPOSITORY = 'sample-org/report-service';
const sha = (seed: string) => seed.repeat(40).slice(0, 40);
const sample = getStoreReviewSample(undefined, 'en')!;
const HEAD_27 = sample.report!.purposeReview!.headSha, HEAD_25 = sha('2b7d'), BASE_25 = sha('8e41'), HEAD_26 = sha('9c1e'), BASE_26 = sha('4f06');
const HEAD_24 = sha('e4a0'), BASE_24 = sha('d27c'), HEAD_23 = sha('71c3'), BASE_23 = sha('5b90');

export function demoRepositories(): DashboardRepositoryGrant[] {
  return [{ installationId: 9001, repositoryId: DEMO_REPOSITORY_ID, repositoryFullName: DEMO_REPOSITORY, enabled: true, analysisEnabled: true, saveReportsEnabled: true, commentEnabled: false, llmAnalysisMode: 'enhanced', reportLanguage: 'en', repositoryPrivate: false }];
}

const titles: Record<number, Text> = {
  27: storeReviewSampleTitle,
  26: { en: 'Retry webhook delivery with backoff', ko: '웹훅 전달 실패 시 간격을 늘려 재시도' },
  25: { en: 'Include the reset time in the limit response', ko: '한도 응답에 초기화 시각 포함' },
  24: { en: 'Move report rendering into a worker', ko: '보고서 렌더링을 워커로 이동' },
  23: { en: 'Document the mobile sign-in flow', ko: '모바일 로그인 흐름 문서화' }
};
const heads: Record<number, string> = { 27: HEAD_27, 26: HEAD_26, 25: HEAD_25, 24: HEAD_24, 23: HEAD_23 };
export function demoPullRequests(locale: DemoLocale) {
  return [27, 26, 25, 24, 23].map(number => ({ number, title: titles[number][locale], state: number > 24 ? 'open' : 'closed', headSha: heads[number] }));
}

/** Saved-report metadata, newest first; times are relative to when the demo opened. */
export function demoReports(now: number): DashboardSavedReport[] {
  const at = (hours: number) => new Date(now - hours * 3_600_000).toISOString();
  return [
    { id: 'demo-report-27', repositoryId: DEMO_REPOSITORY_ID, pullRequestNumber: storeReviewSamplePullRequest, headSha: HEAD_27, priority: 'medium', createdAt: at(2), freshness: 'current', copyEligible: true, availability: 'available' },
    { id: 'demo-report-26', repositoryId: DEMO_REPOSITORY_ID, pullRequestNumber: 26, headSha: HEAD_26, priority: 'medium', createdAt: at(26), freshness: 'current', copyEligible: true, availability: 'available' },
    { id: 'demo-report-25', repositoryId: DEMO_REPOSITORY_ID, pullRequestNumber: 25, headSha: HEAD_25, priority: 'low', createdAt: at(74), freshness: 'current', copyEligible: true, availability: 'available' }
  ];
}

/** Metadata for the prepared report a simulated run ends with; null for a pull request that has none to add. */
export function demoPreparedReport(pullRequestNumber: number, now: number): DashboardSavedReport | null {
  if (pullRequestNumber !== 24 && pullRequestNumber !== 23) return null;
  return { id: `demo-report-${pullRequestNumber}`, repositoryId: DEMO_REPOSITORY_ID, pullRequestNumber, headSha: heads[pullRequestNumber], priority: pullRequestNumber === 24 ? 'medium' : 'low', createdAt: new Date(now).toISOString(), freshness: 'current', copyEligible: true, availability: 'available' };
}

export function demoActivity(reports: DashboardSavedReport[]): DashboardActivityEvent[] {
  return reports.map(report => ({ id: `report:${report.id}`, kind: 'report_ready', occurredAt: report.createdAt, state: 'Analysis ready', repositoryId: DEMO_REPOSITORY_ID, repositoryFullName: DEMO_REPOSITORY, pullRequestNumber: report.pullRequestNumber, headShaPrefix: report.headSha!.slice(0, 12), reportId: report.id }));
}

// ---- Fictional source, one file per revision and path. Cited ranges index into these lines. ----
const SOURCE: Record<string, string[]> = {
  [`${HEAD_27}:src/api/analyze.ts`]: [
    "import { NextResponse } from 'next/server';", "import { readAccount } from '../auth/account';", "import { reserveAnalysis } from '../limits/quota';",
    "import { shouldSkipRepeat } from '../limits/repeat-guard';", "import { runAnalysis } from '../analysis/run';", "import { parsePullRequestUrl } from '../github/pull-url';", '',
    'type AnalyzeBody = { prUrl?: unknown };', '', 'function badRequest(code: string) {', '  return NextResponse.json({ error: code }, { status: 400 });', '}', '',
    'async function readBody(request: Request): Promise<AnalyzeBody> {', '  try {', '    return (await request.json()) as AnalyzeBody;', '  } catch {', '    return {};', '  }', '}', '',
    '/**', ' * Starts one analysis for a pull request URL.', ' * The caller must be signed in; the limits below', ' * apply per account.', ' */',
    'export async function POST(request: Request) {', '  const account = await readAccount(request);', '  if (!account) {', "    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });", '  }',
    '  const body = await readBody(request);', '  const target = parsePullRequestUrl(body.prUrl);', "  if (!target) return badRequest('invalid_pr_url');", '',
    '  if (await shouldSkipRepeat(target)) {', "    return NextResponse.json({ status: 'skipped_repeat' });", '  }', '',
    '  const reservation = await reserveAnalysis(account);', '  if (!reservation.ok) {', '    return NextResponse.json(', "      { error: 'limit_reached' },", '      { status: 429 }', '    );', '  }', '',
    '  try {', '    const report = await runAnalysis(target, {', '      account,', '      reservationId: reservation.id,', '    });', '    return NextResponse.json({ report });',
    '  } catch (error) {', '    await reservation.release();', '    throw error;', '  }', '}'
  ],
  [`${HEAD_27}:src/limits/quota.ts`]: [
    "import { db } from '../db';", '', 'export const dailyLimit = 10;', 'export const monthlyLimit = 50;', '', 'type Account = { id: string };', 'export type Reservation =',
    '  | { ok: true; id: string; release(): Promise<void> }', "  | { ok: false; error: 'limit_reached'; scope: 'daily' | 'monthly' };", '',
    'function dayKey(now: Date) {', '  return now.toISOString().slice(0, 10);', '}', '', 'function monthKey(now: Date) {', '  return now.toISOString().slice(0, 7);', '}', '',
    '/**', ' * Reserves one analysis for the account.', ' * Every call counts, for the day and the month.', ' */', 'export async function reserveAnalysis(', '  account: Account,',
    '  now = new Date()', '): Promise<Reservation> {', '  const day = dayKey(now);', '  const month = monthKey(now);', '  return db.transaction(async (tx) => {',
    '    const daily = await tx.countUsage({ accountId: account.id, day });', '    if (daily >= dailyLimit) {', "      return { ok: false, error: 'limit_reached', scope: 'daily' };", '    }',
    '    const monthly = await tx.countUsage({', '      accountId: account.id,', '      month,', '    });', '    if (monthly >= monthlyLimit) {',
    "      return { ok: false, error: 'limit_reached', scope: 'monthly' };", '    }', '    const id = await tx.insertUsage({', '      accountId: account.id,', '      day,', '      month,', '    });',
    '    return {', '      ok: true,', '      id,', '      release: () => releaseReservation(id),', '    };', '  });', '}', '', '/** Returns a reserved use after a failed run. */',
    'export async function releaseReservation(id: string) {', '  await db.deleteUsage({ id });', '}', '',
    '/** Uses counted so far today. */', 'export const usedToday = (account: Account, now = new Date()) =>', '  db.countUsage({ accountId: account.id, day: dayKey(now) });'
  ],
  [`${HEAD_27}:src/api/mobile-analyze.ts`]: [
    "import { NextResponse } from 'next/server';", "import { readMobileAccount } from '../auth/mobile-session';", "import { reserveAnalysis } from '../limits/quota';",
    "import { runAnalysis } from '../analysis/run';", "import { parsePullRequestUrl } from '../github/pull-url';", '', 'type MobileAnalyzeBody = {', '  prUrl?: unknown;', '  deviceId?: unknown;', '};', '',
    'async function readBody(', '  request: Request', '): Promise<MobileAnalyzeBody> {', '  try {', '    return (await request.json()) as MobileAnalyzeBody;', '  } catch {', '    return {};', '  }', '}', '',
    "/**", " * The mobile app's analyze route. It uses the", ' * same account quota as the web route.', ' */',
    'export async function POST(request: Request) {', '  const account = await readMobileAccount(request);', '  if (!account) {', "    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });", '  }',
    '  const body = await readBody(request);', '  const target = parsePullRequestUrl(body.prUrl);', '  if (!target) {', "    return NextResponse.json({ error: 'invalid_pr_url' }, { status: 400 });", '  }',
    '  const reservation = await reserveAnalysis(account);', '  if (!reservation.ok) {', "    return NextResponse.json({ error: 'limit_reached' }, { status: 429 });", '  }',
    '  try {', '    const report = await runAnalysis(target, {', '      account,', '      reservationId: reservation.id,', '    });', '    return NextResponse.json({ report });',
    '  } catch (error) {', '    await reservation.release();', '    throw error;', '  }', '}'
  ],
  [`${HEAD_27}:src/limits/repeat-guard.ts`]: [
    "import { db } from '../db';", "import { config } from '../config';", '', 'type Target = {', '  repositoryId: number;', '  pullRequestNumber: number;', '  headSha: string;', '};', '',
    'export type RepeatOptions = { repeatWindowMs: number };', '', '/**', ' * True when the same pull request head was', ' * analyzed within options.repeatWindowMs.', ' */',
    'export async function shouldSkipRepeat(', '  target: Target,', '  options: RepeatOptions = readRepeatOptions(),', '  now = Date.now()', '): Promise<boolean> {',
    '  const last = await db.lastAnalysis({', '    repositoryId: target.repositoryId,', '    pullRequestNumber: target.pullRequestNumber,', '  });',
    '  if (!last || last.headSha !== target.headSha) {', '    return false;', '  }', '  return now - last.finishedAt < options.repeatWindowMs;', '}', '',
    '/** The window comes from the deployment config. */', 'function readRepeatOptions(): RepeatOptions {', '  return {', '    repeatWindowMs: config.limits.repeatWindowMs,', '  };', '}', '', ''
  ],
  [`${HEAD_27}:test/limits/quota.test.ts`]: [
    "import { beforeEach, describe, expect, it } from 'vitest';", "import { reserveAnalysis } from '../../src/limits/quota';", "import { resetTestDb } from '../helpers/db';", '',
    "const account = { id: 'acct_test' };", "const noon = new Date('2026-03-02T12:00:00Z');", '', "describe('reserveAnalysis', () => {", '  beforeEach(async () => {', '    await resetTestDb();', '  });', '',
    "  it('allows 10 analyses a day', async () => {", '    for (let i = 0; i < 10; i++) {', '      const result = await reserveAnalysis(account, noon);', '      expect(result.ok).toBe(true);', '    }', '  });', '',
    "  it('refuses the 11th analysis of the day', async () => {", '    for (let i = 0; i < 10; i++) {', '      await reserveAnalysis(account, noon);', '    }',
    '    const eleventh = await reserveAnalysis(account, noon);', '    expect(eleventh).toEqual({', '      ok: false,', "      error: 'limit_reached',", "      scope: 'daily',", '    });', '  });', '',
    "  it('counts a new day separately', async () => {", '    for (let i = 0; i < 10; i++) {', '      await reserveAnalysis(account, noon);', '    }',
    "    const nextDay = new Date('2026-03-03T09:00:00Z');", '    const result = await reserveAnalysis(account, nextDay);', '    expect(result.ok).toBe(true);', '  });', '',
    "  it('returns a use when the run fails', async () => {", '    const first = await reserveAnalysis(account, noon);', "    if (!first.ok) throw new Error('expected a reservation');",
    '    await first.release();', '    // The released use can be reserved again.', '    const again = await reserveAnalysis(account, noon);', '    expect(again.ok).toBe(true);', '  });', '});'
  ],
  [`${HEAD_25}:src/api/limit-response.ts`]: [
    "import { NextResponse } from 'next/server';", "import type { Reservation } from '../limits/quota';", '', 'type Refused = Extract<Reservation, { ok: false }>;', '',
    '/** The next UTC midnight, or the first day of next month. */', 'export function resetAt(refused: Refused, now = new Date()) {', "  const monthly = refused.scope === 'monthly';",
    '  return new Date(Date.UTC(', '    now.getUTCFullYear(),', '    now.getUTCMonth() + (monthly ? 1 : 0),', '    monthly ? 1 : now.getUTCDate() + 1', '  ));', '}', '',
    '/** The 429 that both analyze routes return. */', 'export function limitResponse(refused: Refused, now = new Date()) {', '  const reset = resetAt(refused, now);',
    '  const seconds = Math.max(1, Math.ceil((reset.getTime() - now.getTime()) / 1000));', '  return NextResponse.json(', '    {', "      error: 'limit_reached',", '      scope: refused.scope,',
    '      resetAt: reset.toISOString(),', '    },', "    { status: 429, headers: { 'Retry-After': String(seconds) } }", '  );', '}'
  ],
  [`${HEAD_25}:test/api/limit-response.test.ts`]: [
    "import { describe, expect, it } from 'vitest';", "import { limitResponse } from '../../src/api/limit-response';", '', "const noon = new Date('2026-03-02T12:00:00Z');", '',
    "describe('limitResponse', () => {", "  it('resets a daily limit at the next UTC midnight', async () => {", '    const response = limitResponse(',
    "      { ok: false, error: 'limit_reached', scope: 'daily' },", '      noon', '    );', '    expect(response.status).toBe(429);', "    expect(response.headers.get('Retry-After')).toBe('43200');",
    '    expect(await response.json()).toMatchObject({', "      resetAt: '2026-03-03T00:00:00.000Z',", '    });', '  });', '',
    "  it('resets a monthly limit on the first of next month', async () => {", '    const response = limitResponse(', "      { ok: false, error: 'limit_reached', scope: 'monthly' },", '      noon', '    );',
    '    expect(await response.json()).toMatchObject({', "      scope: 'monthly',", "      resetAt: '2026-04-01T00:00:00.000Z',", '    });', '  });', '});'
  ],
  [`${HEAD_26}:src/webhooks/deliver.ts`]: [
    "import { backoffDelay, type BackoffOptions } from './backoff';", "import { sendWebhook } from './send';", "import { sleep } from '../util/sleep';", '',
    'export type Delivery = {', '  url: string;', '  payload: unknown;', '  attempt: number;', '};', '', '/** Sends one webhook, retrying failed attempts. */', 'export async function deliver(',
    '  delivery: Delivery,', '  options: BackoffOptions & { maxAttempts?: number } = {}', ') {', '  const maxAttempts = options.maxAttempts ?? 5;', '  let attempt = delivery.attempt;', '  for (;;) {',
    '    const result = await sendWebhook(delivery.url, delivery.payload);', '    if (result.ok) return { ok: true, attempts: attempt + 1 };', '    attempt += 1;',
    '    if (attempt >= maxAttempts || !result.retryable) {', '      return { ok: false, attempts: attempt, status: result.status };', '    }',
    '    await sleep(backoffDelay(attempt, options));', '  }', '}'
  ],
  [`${HEAD_26}:src/webhooks/backoff.ts`]: [
    "import { defaults } from './config';", '', 'export type BackoffOptions = {', '  baseMs?: number;', '  maxMs?: number;', '};', '', '/** Delay before retry number `attempt` (1-based). */',
    'export function backoffDelay(attempt: number, options: BackoffOptions) {', '  const base = options.baseMs ?? defaults.baseMs;', '  const max = options.maxMs ?? defaults.maxMs;',
    '  return Math.min(max, base * 2 ** (attempt - 1));', '}'
  ],
  [`${HEAD_24}:src/api/reports.ts`]: [
    "import { NextResponse } from 'next/server';", "import { readAccount } from '../auth/account';", "import { enqueueRender } from '../worker/queue';", '',
    '/** Queues one report for rendering and answers at once. */', 'export async function POST(request: Request) {', '  const account = await readAccount(request);', '  if (!account) {',
    "    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });", '  }', '  const { reportId } = await request.json();', "  if (typeof reportId !== 'string') {",
    "    return NextResponse.json({ error: 'invalid_report_id' }, { status: 400 });", '  }', '  await enqueueRender({ accountId: account.id, reportId });',
    "  return NextResponse.json({ status: 'queued' }, { status: 202 });", '}'
  ],
  [`${HEAD_24}:src/worker/render-report.ts`]: [
    "import { renderReport } from '../render/report';", "import { readReportData, saveRenderedReport } from '../reports/store';", "import type { RenderJob } from './queue';", '',
    '/** Renders one queued report and saves the result. */', 'export async function handleRenderJob(job: RenderJob) {', '  const data = await readReportData(job.accountId, job.reportId);',
    "  if (!data) return { status: 'missing' as const };", '  const html = renderReport(data);', '  await saveRenderedReport(job.reportId, html);', "  return { status: 'saved' as const };", '}'
  ],
  [`${HEAD_23}:docs/mobile-sign-in.md`]: [
    '# Mobile sign-in', '', 'How the app signs a user in with GitHub.', '', '## Steps', '',
    '1. The app creates a one-time verifier and opens GitHub in the browser.', '2. The user approves access on GitHub.', '3. The app receives a short-lived code.',
    '4. The app sends the code and the verifier to the server.', '5. The server answers with a session token.', "6. The app keeps the token in the device's secure storage.", '',
    '## When sign-in does not finish', '', '- Cancelled: the app returns to the sign-in screen and stores nothing.', '- Expired code: the app asks the user to sign in again.', '',
    '## Where this lives', '', 'The app side is `src/auth/mobile-session.ts`.'
  ]
};

/** The stored excerpt for one exact revision and path, or null when the demo has none (e.g. a base-side file). */
export function demoSource(revision: string, path: string): string[] | null {
  return SOURCE[`${revision}:${path}`] ?? null;
}

// ---- Report bodies ----
function clause(pr: string, n: number, locale: DemoLocale, parts: { purpose: Text; title: Text; change: Text; notes?: Text[]; implementation: 'supports' | 'unknown' | 'contradicts'; refs: string[]; changes: { text: Text; refs: string[] }[] }): Clause {
  const id = (prefix: string, k = n) => `${prefix}_${pr}${'0'.repeat(22 - pr.length)}${String(k).padStart(2, '0')}`;
  const last = parts.changes.length - 1;
  return {
    changeSummary: { text: parts.title[locale], evidenceRefs: parts.refs.slice(0, 2) },
    clauseId: id('pc'), goalId: id('pg'), purpose: parts.purpose[locale],
    intentMembers: [{ clauseId: id('pc', n + 50), purpose: parts.purpose[locale], conditions: [], exceptions: [] }],
    implementation: parts.implementation,
    changeDescriptions: parts.changes.map(c => ({ text: c.text[locale], evidenceRefs: c.refs })),
    testDescriptions: [],
    sourceAssessment: { version: 1, scope: 'collected_source_at_snapshot', additionalRequirements: [], excludedClaims: [] },
    evidenceRefs: parts.refs,
    readerRow: { version: 1, change: { text: parts.change[locale], from: ['change:0'], evidenceRefs: parts.changes[0].refs },
      notes: (parts.notes ?? []).map((note, i) => ({ text: note[locale], from: [`change:${Math.min(i + 1, last)}`], evidenceRefs: parts.changes[Math.min(i + 1, last)].refs })) }
  } as Clause;
}
const peId = (pr: string, n: number) => `pe_${pr}${'0'.repeat(22 - pr.length)}${String(n).padStart(2, '0')}`;
const ref = (id: string, path: string, revision: string, startLine: number, endLine: number, side: Ref['side'] = 'head'): Ref => ({ id, path, side, revision, startLine, endLine });

function review25(locale: DemoLocale): Review {
  const [RESET, RESPONSE, TEST] = [peId('25', 1), peId('25', 2), peId('25', 3)];
  const references = [ref(RESET, 'src/api/limit-response.ts', HEAD_25, 6, 14), ref(RESPONSE, 'src/api/limit-response.ts', HEAD_25, 16, 28), ref(TEST, 'test/api/limit-response.test.ts', HEAD_25, 6, 29)];
  const reset = clause('25', 1, locale, {
    purpose: { en: 'When the limit is reached, tell the user when it resets.', ko: '한도에 걸리면 언제 다시 쓸 수 있는지 알려 준다.' },
    title: { en: 'Reset time in the limit response', ko: '한도 응답에 초기화 시각' },
    change: { en: 'limitResponse() answers 429 with resetAt in the body and a Retry-After header in seconds.', ko: 'limitResponse()는 본문에 resetAt을, Retry-After 헤더에 남은 초를 담아 429로 응답한다.' },
    implementation: 'supports', refs: [RESET, RESPONSE],
    changes: [{ text: { en: 'resetAt() moves to the next UTC midnight for the daily scope and to the first day of next month for the monthly scope.', ko: 'resetAt()은 하루 한도면 다음 UTC 자정으로, 월 한도면 다음 달 1일로 정한다.' }, refs: [RESET] },
      { text: { en: 'limitResponse() puts error, scope and resetAt in the body and sets Retry-After from the same time.', ko: 'limitResponse()는 본문에 error, scope, resetAt을 넣고 같은 시각으로 Retry-After를 정한다.' }, refs: [RESPONSE] }]
  });
  const tests = clause('25', 2, locale, {
    purpose: { en: 'Cover both the daily and the monthly reset with tests.', ko: '하루·월 한도 초기화를 모두 테스트로 확인한다.' },
    title: { en: 'Tests for daily and monthly reset', ko: '하루·월 초기화 테스트' },
    change: { en: 'limit-response.test.ts checks Retry-After and resetAt for a daily refusal, and resetAt for a monthly one.', ko: 'limit-response.test.ts는 하루 한도 거절의 Retry-After와 resetAt, 월 한도 거절의 resetAt을 확인한다.' },
    notes: [{ en: 'These are static assertions; this report does not include a run of the tests.', ko: '정적 단언이다. 이 보고서에는 테스트 실행 결과가 없다.' }],
    implementation: 'supports', refs: [TEST],
    changes: [{ text: { en: 'The daily case expects status 429, Retry-After 43200 and resetAt at the next midnight.', ko: '하루 한도 경우는 상태 429, Retry-After 43200, 다음 자정의 resetAt을 기대한다.' }, refs: [TEST] },
      { text: { en: 'The monthly case expects resetAt on the first day of the next month.', ko: '월 한도 경우는 다음 달 1일의 resetAt을 기대한다.' }, refs: [TEST] }]
  });
  return { comparisonBasis: { version: 1, policy: 'pr_body_first_v1', primaryKind: 'pr_body' }, version: 1, flow: 'explore_final_v1', locale, headSha: HEAD_25, baseSha: BASE_25, clauses: [reset, tests], references } as Review;
}

function review26(locale: DemoLocale): Review {
  const [LOOP, WAIT, BACKOFF] = [peId('26', 1), peId('26', 2), peId('26', 3)];
  const references = [ref(LOOP, 'src/webhooks/deliver.ts', HEAD_26, 11, 27), ref(WAIT, 'src/webhooks/deliver.ts', HEAD_26, 25, 25), ref(BACKOFF, 'src/webhooks/backoff.ts', HEAD_26, 8, 13)];
  const retries = clause('26', 1, locale, {
    purpose: { en: 'Retry a failed delivery at most 5 times.', ko: '전달에 실패하면 최대 5번까지 다시 시도한다.' },
    title: { en: 'Up to 5 delivery attempts', ko: '전달 최대 5번 시도' },
    change: { en: 'deliver() keeps sending until it succeeds, the failure is not retryable, or attempt reaches maxAttempts (default 5).', ko: 'deliver()는 성공하거나, 재시도할 수 없는 실패이거나, attempt가 maxAttempts(기본 5)에 닿을 때까지 다시 보낸다.' },
    notes: [{ en: 'attempt starts from delivery.attempt; the cited lines do not show what a re-queued delivery sets it to.', ko: 'attempt는 delivery.attempt에서 시작한다. 다시 대기열에 들어간 전달이 이 값을 무엇으로 정하는지는 인용 범위에 없다.' }],
    implementation: 'unknown', refs: [LOOP],
    changes: [{ text: { en: 'The loop returns on success, on a non-retryable failure, or once attempt reaches maxAttempts, which defaults to 5.', ko: '반복은 성공, 재시도 불가 실패, 또는 attempt가 기본값 5인 maxAttempts에 닿으면 끝난다.' }, refs: [LOOP] },
      { text: { en: 'attempt starts from delivery.attempt, which the caller supplies.', ko: 'attempt는 호출한 쪽이 넘긴 delivery.attempt에서 시작한다.' }, refs: [LOOP] }]
  });
  retries.claimFit = { version: 1, status: 'core_supported', conditions: [
    { text: { en: 'A failed delivery is sent again.', ko: '실패한 전달을 다시 보낸다.' }[locale], kind: 'condition', state: 'confirmed' },
    { text: { en: 'No more than 5 attempts are made in total, including deliveries re-queued from an earlier run.', ko: '이전 실행에서 다시 대기열에 들어간 전달을 포함해 전체 시도가 5번을 넘지 않는다.' }[locale], kind: 'condition', state: 'open' }] } as Clause['claimFit'];
  retries.intentMembers![0].conditions = retries.claimFit!.conditions.map(c => c.text);
  const backoff = clause('26', 2, locale, {
    purpose: { en: 'Wait longer before each retry.', ko: '다시 시도할 때마다 더 오래 기다린다.' },
    title: { en: 'Growing wait between retries', ko: '재시도 간격 늘리기' },
    change: { en: 'Before each retry deliver() waits backoffDelay(attempt), which doubles baseMs per attempt up to maxMs.', ko: 'deliver()는 재시도 전에 backoffDelay(attempt)만큼 기다리고, 이 값은 시도마다 baseMs를 두 배로 늘리되 maxMs를 넘지 않는다.' },
    notes: [{ en: 'baseMs and maxMs fall back to defaults from ./config, which is not in the selected source.', ko: 'baseMs와 maxMs의 기본값은 ./config에서 오며, 이 파일은 읽은 코드에 없다.' }],
    implementation: 'unknown', refs: [WAIT, BACKOFF],
    changes: [{ text: { en: 'deliver() sleeps for backoffDelay(attempt, options) after each failed, retryable attempt.', ko: 'deliver()는 재시도할 수 있는 실패마다 backoffDelay(attempt, options)만큼 쉰다.' }, refs: [WAIT] },
      { text: { en: 'backoffDelay() returns min(maxMs, baseMs × 2^(attempt − 1)); both values default to defaults from ./config.', ko: 'backoffDelay()는 min(maxMs, baseMs × 2^(attempt − 1))을 돌려주며, 두 값의 기본값은 ./config의 defaults다.' }, refs: [BACKOFF] }]
  });
  backoff.checkFocus = { text: { en: 'What defaults.baseMs and defaults.maxMs are in ./config', ko: './config의 defaults.baseMs와 defaults.maxMs 값' }[locale], kind: 'condition' } as Clause['checkFocus'];
  return { comparisonBasis: { version: 1, policy: 'pr_body_first_v1', primaryKind: 'pr_body' }, version: 1, flow: 'explore_final_v1', locale, headSha: HEAD_26, baseSha: BASE_26, clauses: [retries, backoff], references } as Review;
}

function review24(locale: DemoLocale): Review {
  const [ROUTE, WORKER, ROUTE_BASE] = [peId('24', 1), peId('24', 2), peId('24', 3)];
  const references = [ref(ROUTE, 'src/api/reports.ts', HEAD_24, 5, 17), ref(WORKER, 'src/worker/render-report.ts', HEAD_24, 5, 12), ref(ROUTE_BASE, 'src/api/reports.ts', BASE_24, 5, 21, 'base')];
  const move = clause('24', 1, locale, {
    purpose: { en: 'Render reports in a worker, not inside the request.', ko: '보고서를 요청 안이 아니라 워커에서 렌더링한다.' },
    title: { en: 'Rendering moved to a worker', ko: '렌더링을 워커로 이동' },
    change: { en: 'The reports route now queues a render job and answers 202; handleRenderJob() renders the report and saves it.', ko: '보고서 경로는 이제 렌더링 작업을 대기열에 넣고 202로 응답하며, handleRenderJob()이 보고서를 렌더링해 저장한다.' },
    notes: [{ en: 'src/worker/queue.ts is not in the selected source, so what happens to a failed render job is not shown.', ko: 'src/worker/queue.ts는 읽은 코드에 없어, 렌더링 작업이 실패하면 어떻게 되는지는 나오지 않는다.' }],
    implementation: 'supports', refs: [ROUTE, WORKER, ROUTE_BASE],
    changes: [{ text: { en: 'In the head, the route calls enqueueRender() and returns 202 without rendering; the base called renderReport() before answering.', ko: 'head의 경로는 enqueueRender()를 호출하고 렌더링 없이 202를 돌려준다. base는 응답 전에 renderReport()를 호출했다.' }, refs: [ROUTE, ROUTE_BASE] },
      { text: { en: 'handleRenderJob() reads the report data, calls renderReport() and saves the result.', ko: 'handleRenderJob()은 보고서 데이터를 읽고 renderReport()를 호출해 결과를 저장한다.' }, refs: [WORKER] }]
  });
  const same = clause('24', 2, locale, {
    purpose: { en: 'Keep the rendered report the same as before.', ko: '렌더링된 보고서는 이전과 같게 유지한다.' },
    title: { en: 'Same rendered report', ko: '렌더링 결과 유지' },
    change: { en: 'The worker calls renderReport(), the function the route called before this change.', ko: '워커는 이 변경 전에 경로가 호출하던 renderReport()를 그대로 호출한다.' },
    notes: [{ en: 'The worker gets its data from readReportData(), whose code is not in the selected source.', ko: '워커는 readReportData()에서 데이터를 받으며, 이 함수의 코드는 읽은 코드에 없다.' }],
    implementation: 'unknown', refs: [WORKER, ROUTE_BASE],
    changes: [{ text: { en: 'The base route and the head worker both call renderReport().', ko: 'base의 경로와 head의 워커가 모두 renderReport()를 호출한다.' }, refs: [WORKER, ROUTE_BASE] },
      { text: { en: 'handleRenderJob() passes the result of readReportData() to renderReport().', ko: 'handleRenderJob()은 readReportData()의 결과를 renderReport()에 넘긴다.' }, refs: [WORKER] }]
  });
  same.claimFit = { version: 1, status: 'core_supported', conditions: [
    { text: { en: 'The worker uses the same render function as the route did.', ko: '워커가 경로와 같은 렌더링 함수를 쓴다.' }[locale], kind: 'condition', state: 'confirmed' },
    { text: { en: 'The worker passes the same report data as the route did.', ko: '워커가 경로와 같은 보고서 데이터를 넘긴다.' }[locale], kind: 'condition', state: 'open' }] } as Clause['claimFit'];
  same.intentMembers![0].conditions = same.claimFit!.conditions.map(c => c.text);
  return { comparisonBasis: { version: 1, policy: 'pr_body_first_v1', primaryKind: 'pr_body' }, version: 1, flow: 'explore_final_v1', locale, headSha: HEAD_24, baseSha: BASE_24, clauses: [move, same], references } as Review;
}

function review23(locale: DemoLocale): Review {
  const [STEPS, UNFINISHED, LOCATION] = [peId('23', 1), peId('23', 2), peId('23', 3)];
  const references = [ref(STEPS, 'docs/mobile-sign-in.md', HEAD_23, 5, 12), ref(UNFINISHED, 'docs/mobile-sign-in.md', HEAD_23, 14, 17), ref(LOCATION, 'docs/mobile-sign-in.md', HEAD_23, 19, 21)];
  const steps = clause('23', 1, locale, {
    purpose: { en: 'Describe each step of mobile sign-in, including a cancelled one.', ko: '취소된 경우를 포함해 모바일 로그인의 각 단계를 설명한다.' },
    title: { en: 'Sign-in steps in the document', ko: '문서에 로그인 단계 추가' },
    change: { en: 'docs/mobile-sign-in.md lists six steps, from opening GitHub to keeping the session token.', ko: 'docs/mobile-sign-in.md는 GitHub를 여는 단계부터 세션 토큰을 보관하는 단계까지 6단계를 적는다.' },
    notes: [{ en: 'A separate section covers a cancelled sign-in and an expired code.', ko: '취소된 로그인과 만료된 코드는 별도 절에서 다룬다.' }],
    implementation: 'supports', refs: [STEPS, UNFINISHED],
    changes: [{ text: { en: 'The Steps section lists six numbered steps.', ko: 'Steps 절은 번호를 붙인 6단계를 적는다.' }, refs: [STEPS] },
      { text: { en: 'The next section says what the app does when sign-in is cancelled or the code has expired.', ko: '다음 절은 로그인이 취소되거나 코드가 만료됐을 때 앱이 무엇을 하는지 적는다.' }, refs: [UNFINISHED] }]
  });
  const match = clause('23', 2, locale, {
    purpose: { en: 'Match the description to the current app code.', ko: '설명을 현재 앱 코드와 맞춘다.' },
    title: { en: 'Pointer to the app code', ko: '앱 코드 위치 표시' },
    change: { en: 'The document names src/auth/mobile-session.ts as the app side of sign-in.', ko: '문서는 로그인의 앱 쪽 코드로 src/auth/mobile-session.ts를 적는다.' },
    notes: [{ en: 'That file is not in the selected source, so the steps were not compared with the code.', ko: '이 파일은 읽은 코드에 없어, 문서의 단계를 코드와 비교하지 못했다.' }],
    implementation: 'unknown', refs: [LOCATION, STEPS],
    changes: [{ text: { en: 'The last section names src/auth/mobile-session.ts.', ko: '마지막 절은 src/auth/mobile-session.ts를 적는다.' }, refs: [LOCATION] },
      { text: { en: 'The six steps are stated in the document only; the selected source has no app code for them.', ko: '6단계는 문서에만 적혀 있고, 읽은 코드에는 해당 앱 코드가 없다.' }, refs: [STEPS] }]
  });
  match.checkFocus = { text: { en: 'Whether src/auth/mobile-session.ts follows these six steps', ko: 'src/auth/mobile-session.ts가 이 6단계를 따르는지' }[locale], kind: 'condition' } as Clause['checkFocus'];
  return { comparisonBasis: { version: 1, policy: 'pr_body_first_v1', primaryKind: 'pr_body' }, version: 1, flow: 'explore_final_v1', locale, headSha: HEAD_23, baseSha: BASE_23, clauses: [steps, match], references } as Review;
}

const reviews: Record<number, (locale: DemoLocale) => Review> = {
  27: locale => getStoreReviewSample(undefined, locale)!.report!.purposeReview!,
  26: review26, 25: review25, 24: review24, 23: review23
};

/** A goal per row, graded no higher than the row: a fit is evidence-assessed, never deterministically checked. */
function summaryFor(review: Review) {
  const goals = review.clauses.map(c => ({ goalId: c.goalId, authority: 'author_claim' as const,
    achievement: c.implementation === 'supports' ? 'partial' as const : c.implementation === 'contradicts' ? 'not_fulfilled' as const : 'unclear' as const,
    assurance: c.implementation === 'unknown' ? 'insufficient' as const : 'evidence_assessed' as const,
    implementation: c.implementation, testRelation: 'unknown' as const, execution: 'not_observed' as const }));
  const states = goals.map(g => g.achievement);
  const overall = states.includes('not_fulfilled') ? 'not_fulfilled' : states.some(s => s === 'partial') ? 'partial' : 'unclear';
  return { version: 1 as const, flow: 'explore_final_v1' as const, scope: 'stated_purpose_at_snapshot' as const, state: 'complete' as const, overall, goals, limitations: [] };
}

/** One collected-file entry per head-side path the review cites, so those locations open in the code reader. */
function collectedFiles(review: Review) {
  const paths = [...new Set(review.references.filter(r => r.side === 'head').map(r => r.path))];
  return paths.map((path, i) => ({ id: `ev_demo_${i + 1}`, kind: path.startsWith('test/') ? 'test' as const : 'changed_file' as const, locator: path, codeLocation: { path, side: 'head' as const, revisionSha: review.headSha } }));
}

/** The full saved report for an ID from demoReports, in the given language; null for any other ID. */
export function demoReportDetail(id: string, locale: DemoLocale, reports: DashboardSavedReport[]): DashboardReportDetail | null {
  const meta = reports.find(report => report.id === id);
  if (!meta) return null;
  const review = reviews[meta.pullRequestNumber!](locale);
  const body = { requirements: [], testing: { ciStatus: 'unknown', lintStatus: 'unknown', typecheckStatus: 'unknown' }, evidenceIndex: collectedFiles(review), purposeAssessmentSummary: summaryFor(review), purposeReview: review };
  return { ...meta, report: demoPreparedReport(meta.pullRequestNumber!, 0) ? fullReport(meta, body) : body } as DashboardReportDetail;
}

/**
 * The rest of the stored report schema. The workspace checks a report that has just finished against the whole schema
 * (validateRuntimeReportBoundary), so a prepared one needs every field; they say plainly that nothing was analyzed.
 */
function fullReport(meta: DashboardSavedReport, body: { testing: object; evidenceIndex: ReturnType<typeof collectedFiles> }) {
  return {
    ...body,
    reportSchemaVersion: 'verification-report.v2', analysisId: meta.id, createdAt: meta.createdAt, analysisContext: 'unlinked_pr',
    source: { title: 'Prepared demo sample' },
    summary: { oneLine: 'Prepared demo sample; no analysis was run.', confidence: 0, priority: meta.priority, evidenceCoverage: 0, topRisks: [] },
    claims: [], scope: { suspected: false, outOfScopeFiles: [], reasons: [] }, reviewPriority: [],
    testing: { ...body.testing, missingTests: [] },
    proofGraph: { version: 1, nodes: [], context: [], summary: { requirementCount: 0, requirementsWithImplementation: 0, requirementsWithTargetedTests: 0, requirementsWithExecution: 0, requirementsWithGaps: 0, gapCount: 0 } },
    reprompt: { targetAgent: 'claude_code', prompt: 'Prepared demo sample; there is nothing to fix.' },
    evidenceIndex: body.evidenceIndex.map(item => ({ ...item, label: item.locator, summary: 'Fictional file in the demo repository.', confidence: 0 })),
    limitations: ['Prepared demo sample; no analysis was run.'],
    verificationContract: { version: 2, policy: 'strict_typed_contract', state: 'absent', source: null, gaps: [{ kind: 'verification_contract_missing', message: 'The demo has no verification contract.' }], objectives: [] }
  };
}
