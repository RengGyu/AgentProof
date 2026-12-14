import type { DashboardReportDetail } from './github-dashboard-view-model';
import type { WorkspaceClient } from './workspace-client';

/** Explicit configuration only. URL/query values never enter this decision. */
export function storeReviewDemoEnabled(value: unknown): boolean { return value === 'true'; }

type SampleLocale = 'en' | 'ko';
type SampleReview = NonNullable<NonNullable<DashboardReportDetail['report']>['purposeReview']>;
type SampleClause = SampleReview['clauses'][number];

/** Fictional repository "sample-org/report-service", modeled on a per-account usage-limit change; every path, sentence and hash below is invented. */
const HEAD = '5a3f0c1e9b7d2468ace013579bdf2468ace01357', BASE = '7c1e3a5b9d0f2468ace013579bdf2468ace0135a';
const ref = (id: string, path: string, startLine: number, endLine: number, side: 'head' | 'base' = 'head') => ({ id, path, side, revision: side === 'head' ? HEAD : BASE, startLine, endLine });
const references = [
  ref('pe_5a1c0e9b7d24680000000001', 'src/api/analyze.ts', 34, 58),
  ref('pe_5a1c0e9b7d24680000000002', 'src/api/analyze.ts', 34, 45, 'base'),
  ref('pe_5a1c0e9b7d24680000000003', 'src/limits/quota.ts', 18, 61),
  ref('pe_5a1c0e9b7d24680000000004', 'src/api/mobile-analyze.ts', 26, 47),
  ref('pe_5a1c0e9b7d24680000000005', 'src/limits/repeat-guard.ts', 12, 38),
  ref('pe_5a1c0e9b7d24680000000006', 'test/limits/quota.test.ts', 8, 49)
] as const;
const [ANALYZE, ANALYZE_BASE, QUOTA, MOBILE, REPEAT, QUOTA_TEST] = references.map(r => r.id);

type Text = Record<SampleLocale, string>;
const t = (locale: SampleLocale, text: Text) => text[locale];
function clause(locale: SampleLocale, n: number, parts: { purpose: Text; title: Text; change: Text; notes?: Text[]; implementation: 'supports' | 'unknown' | 'contradicts'; refs: string[]; changes: { text: Text; refs: string[] }[] }): SampleClause {
  const id = (prefix: string, k = n) => `${prefix}_5a1c0e9b7d2468000000${String(k).padStart(4, '0')}`;
  return {
    changeSummary: { text: t(locale, parts.title), evidenceRefs: parts.refs.slice(0, 2) },
    clauseId: id('pc'), goalId: id('pg'), purpose: t(locale, parts.purpose),
    intentMembers: [{ clauseId: id('pc', n + 50), purpose: t(locale, parts.purpose), conditions: [], exceptions: [] }],
    implementation: parts.implementation,
    changeDescriptions: parts.changes.map(c => ({ text: t(locale, c.text), evidenceRefs: c.refs })),
    testDescriptions: [],
    sourceAssessment: { version: 1, scope: 'collected_source_at_snapshot', additionalRequirements: [], excludedClaims: [] },
    evidenceRefs: parts.refs,
    readerRow: { version: 1, change: { text: t(locale, parts.change), from: ['change:0'], evidenceRefs: parts.changes[0].refs },
      notes: (parts.notes ?? []).map((note, i) => ({ text: t(locale, note), from: [`change:${Math.min(i + 1, parts.changes.length - 1)}`], evidenceRefs: parts.changes[Math.min(i + 1, parts.changes.length - 1)].refs })) }
  } as SampleClause;
}

/** Sample PR title, shown above the report. */
export const storeReviewSampleTitle: Text = { en: 'Add per-account analysis limits', ko: '계정별 분석 횟수 제한 추가' };
export const storeReviewSamplePullRequest = 27;

/** One row of each verdict kind, written like a stored report of the current flow (reader rows, claim fit, check focus). */
function sampleReview(locale: SampleLocale): SampleReview {
  const fit = clause(locale, 1, {
    purpose: { en: 'Allow at most 10 analyses per account per day.', ko: '계정마다 하루 분석은 최대 10번까지만 허용한다.' },
    title: { en: 'Daily limit of 10 analyses', ko: '하루 분석 10번 제한' },
    change: { en: 'Before starting an analysis, the analyze route reserves one use from the account’s daily quota and answers 429 once 10 are used.', ko: '분석을 시작하기 전에 분석 경로가 계정의 하루 사용량에서 1번을 예약하고, 10번을 다 쓰면 429로 응답한다.' },
    notes: [{ en: 'The added test sends 11 requests for one account and expects the 11th to be refused; it is a static assertion, not an executed run.', ko: '추가된 테스트는 한 계정으로 11번 요청해 11번째가 거절되기를 기대한다. 실행 결과가 아니라 정적 단언이다.' }],
    implementation: 'supports', refs: [ANALYZE, ANALYZE_BASE, QUOTA, QUOTA_TEST],
    changes: [{ text: { en: 'In the head, the handler calls reserveAnalysis(account) before running and quota.ts compares the day’s count with dailyLimit 10; the base started the analysis without a check.', ko: 'head의 핸들러는 실행 전에 reserveAnalysis(account)를 호출하고 quota.ts가 그날 횟수를 dailyLimit 10과 비교한다. base는 확인 없이 분석을 시작했다.' }, refs: [ANALYZE, ANALYZE_BASE, QUOTA] },
      { text: { en: 'quota.test.ts sends 11 requests for one account and asserts that the 11th returns limit_reached.', ko: 'quota.test.ts는 한 계정으로 11번 요청하고 11번째가 limit_reached를 돌려주는지 단언한다.' }, refs: [QUOTA_TEST] }]
  });
  const core = clause(locale, 2, {
    purpose: { en: 'Apply one monthly limit of 50 analyses to both web and mobile requests.', ko: '웹과 모바일 요청 모두에 한 달 50번이라는 하나의 한도를 적용한다.' },
    title: { en: 'One monthly limit for web and mobile', ko: '웹·모바일 공통 월 한도' },
    change: { en: 'The web and mobile analyze routes both reserve from the same monthly quota of 50, keyed by account and month.', ko: '웹과 모바일 분석 경로가 모두 계정·월 단위로 묶인 같은 월 사용량(50번)에서 예약한다.' },
    notes: [{ en: 'quota.ts counts every reservation; the cited lines do not show whether a queued retry of a failed analysis reserves again.', ko: 'quota.ts는 예약할 때마다 횟수를 센다. 실패한 분석을 대기열이 다시 시도할 때 또 예약하는지는 인용 범위에 나오지 않는다.' }],
    implementation: 'unknown', refs: [MOBILE, QUOTA],
    changes: [{ text: { en: 'mobile-analyze.ts calls the same reserveAnalysis with the signed-in account before starting.', ko: 'mobile-analyze.ts는 시작 전에 로그인한 계정으로 같은 reserveAnalysis를 호출한다.' }, refs: [MOBILE, QUOTA] },
      { text: { en: 'quota.ts keys monthly usage by account ID and calendar month and refuses the 51st reservation.', ko: 'quota.ts는 월 사용량을 계정 ID와 달력 월로 묶고 51번째 예약을 거절한다.' }, refs: [QUOTA] }]
  });
  core.claimFit = { version: 1, status: 'core_supported', conditions: [
    { text: t(locale, { en: 'Web and mobile requests count toward the same monthly limit.', ko: '웹과 모바일 요청이 같은 월 한도에 함께 계산된다.' }), kind: 'condition', state: 'confirmed' },
    { text: t(locale, { en: 'A retried analysis is not counted twice.', ko: '다시 시도한 분석은 두 번 계산되지 않는다.' }), kind: 'condition', state: 'open' }] } as SampleClause['claimFit'];
  core.intentMembers![0].conditions = core.claimFit!.conditions.map(c => c.text);
  const check = clause(locale, 3, {
    purpose: { en: 'Do not analyze the same commit again within 10 minutes.', ko: '같은 커밋은 10분 안에 다시 분석하지 않는다.' },
    title: { en: 'Skip repeat analysis of the same commit', ko: '같은 커밋 반복 분석 건너뛰기' },
    change: { en: 'repeat-guard.ts skips a new analysis when the same PR head was analyzed within options.repeatWindowMs.', ko: 'repeat-guard.ts는 같은 PR head를 options.repeatWindowMs 안에 분석한 적이 있으면 새 분석을 건너뛴다.' },
    notes: [{ en: 'The window length is read from options.repeatWindowMs; its default value is set outside the cited lines.', ko: '기간은 options.repeatWindowMs에서 읽으며, 기본값은 인용 범위 밖에서 정해진다.' }],
    implementation: 'unknown', refs: [REPEAT],
    changes: [{ text: { en: 'repeat-guard.ts compares the head SHA and the last analysis time with options.repeatWindowMs.', ko: 'repeat-guard.ts는 head SHA와 마지막 분석 시각을 options.repeatWindowMs와 비교한다.' }, refs: [REPEAT] },
      { text: { en: 'The default of options.repeatWindowMs is not in the selected source.', ko: 'options.repeatWindowMs의 기본값은 읽은 코드에 없다.' }, refs: [REPEAT] }]
  });
  check.checkFocus = { text: t(locale, { en: 'Where options.repeatWindowMs gets its default, and whether that default is 10 minutes', ko: 'options.repeatWindowMs의 기본값이 어디서 정해지고 10분인지' }), kind: 'condition' } as SampleClause['checkFocus'];
  const conflict = clause(locale, 4, {
    purpose: { en: 'Tell the user when the limit resets.', ko: '한도에 걸리면 언제 다시 쓸 수 있는지 알려 준다.' },
    title: { en: 'Reset time missing from the limit response', ko: '한도 응답에 초기화 시각 없음' },
    change: { en: 'When the limit is reached the route returns 429 with only error: limit_reached, so the requested reset time is not sent.', ko: '한도에 걸리면 경로가 error: limit_reached만 담은 429를 돌려줘, 요청한 초기화 시각은 보내지 않는다.' },
    implementation: 'contradicts', refs: [ANALYZE],
    changes: [{ text: { en: 'In the head, the 429 response body carries the error code and no reset time or Retry-After header.', ko: 'head의 429 응답 본문에는 오류 코드만 있고 초기화 시각이나 Retry-After 헤더가 없다.' }, refs: [ANALYZE] }]
  });
  conflict.counterEvidenceRefs = [ANALYZE];
  conflict.unconfirmed = [{ text: t(locale, { en: 'The request asks for the reset time, but the cited response has only the error code.', ko: '요청은 초기화 시각 안내인데, 인용한 응답에는 오류 코드만 있다.' }), evidenceRefs: [ANALYZE] }];
  return { comparisonBasis: { version: 1, policy: 'pr_body_first_v1', primaryKind: 'pr_body' }, version: 1, flow: 'explore_final_v1', locale, headSha: HEAD, baseSha: BASE,
    clauses: [fit, core, check, conflict], references: references.map(r => ({ ...r })) } as SampleReview;
}

function sampleDetail(locale: SampleLocale): DashboardReportDetail {
  return { id: 'store-review-sample', pullRequestNumber: storeReviewSamplePullRequest, freshness: 'current',
    report: { requirements: [], testing: { ciStatus: 'unknown', lintStatus: 'unknown', typecheckStatus: 'unknown' }, purposeReview: sampleReview(locale) } };
}
const samples: Record<SampleLocale, DashboardReportDetail> = { en: sampleDetail('en'), ko: sampleDetail('ko') };

/** The device language picks the sample's language; anything other than Korean reads the English sample. */
export function storeReviewSampleLocale(language: unknown): SampleLocale {
  return typeof language === 'string' && /^ko\b/i.test(language) ? 'ko' : 'en';
}

/** Return an isolated, summary-only fixture, never a server report or user-supplied ID. */
export function getStoreReviewSample(id = 'store-review-sample', locale: SampleLocale = 'en'): DashboardReportDetail | null {
  return id === samples.en.id ? structuredClone(samples[locale === 'ko' ? 'ko' : 'en']) : null;
}

/** Defense in depth for reused readers: there is no HTTP, credential or storage fallback. */
export function createStoreReviewClient(): WorkspaceClient & { readSample: typeof getStoreReviewSample } {
  const denied = () => { throw new Error('Read-only sample: service access and storage are disabled.'); };
  const storage: Storage = { length: 0, key: () => null, getItem: () => null, setItem: denied, removeItem: denied, clear: denied };
  return { readSample: getStoreReviewSample, storage, launchStorage: storage, request: async () => denied(), navigate: denied, signIn: async () => denied(), connectRepository: async () => denied() };
}
