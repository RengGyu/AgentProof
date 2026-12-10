import type { DashboardReportDetail } from './github-dashboard-view-model';
import type { WorkspaceClient } from './workspace-client';

/** Explicit configuration only. URL/query values never enter this decision. */
export function storeReviewDemoEnabled(value: unknown): boolean { return value === 'true'; }

type SampleLocale = 'en' | 'ko';
type SampleReview = NonNullable<NonNullable<DashboardReportDetail['report']>['purposeReview']>;
type SampleClause = SampleReview['clauses'][number];

/** Fictional repository "sample-org/upload-kit"; every path, sentence and hash below is invented. */
const HEAD = '5a3f0c1e9b7d2468ace013579bdf2468ace01357', BASE = '7c1e3a5b9d0f2468ace013579bdf2468ace0135a';
const ref = (id: string, path: string, startLine: number, endLine: number, side: 'head' | 'base' = 'head') => ({ id, path, side, revision: side === 'head' ? HEAD : BASE, startLine, endLine });
const references = [
  ref('pe_5a1c0e9b7d24680000000001', 'src/uploads/retry.ts', 18, 46),
  ref('pe_5a1c0e9b7d24680000000002', 'src/uploads/retry.ts', 18, 39, 'base'),
  ref('pe_5a1c0e9b7d24680000000003', 'src/uploads/progress.ts', 12, 58),
  ref('pe_5a1c0e9b7d24680000000004', 'src/uploads/scheduler.ts', 30, 64),
  ref('pe_5a1c0e9b7d24680000000005', 'src/uploads/queue.ts', 41, 72),
  ref('pe_5a1c0e9b7d24680000000006', 'test/uploads/retry.test.ts', 10, 54)
] as const;
const [RETRY, RETRY_BASE, PROGRESS, SCHEDULER, QUEUE, RETRY_TEST] = references.map(r => r.id);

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

/** One row of each verdict kind, written like a stored report of the current flow (reader rows, claim fit, check focus). */
function sampleReview(locale: SampleLocale): SampleReview {
  const fit = clause(locale, 1, {
    purpose: { en: 'Keep the original file name when an upload is retried.', ko: '업로드를 다시 시도해도 처음 파일 이름을 유지한다.' },
    title: { en: 'Retry keeps the first file name', ko: '재시도 시 처음 파일 이름 유지' },
    change: { en: 'The retry request now reuses the file name saved from the first attempt instead of reading it from the form again.', ko: '재시도 요청이 폼에서 이름을 다시 읽지 않고 첫 시도에 저장한 파일 이름을 그대로 쓴다.' },
    notes: [{ en: 'The added test retries a failed upload after the form field changes and expects the first name; it is a static assertion, not an executed run.', ko: '추가된 테스트는 폼 값을 바꾼 뒤 실패한 업로드를 재시도해 처음 이름을 기대한다. 실행 결과가 아니라 정적 단언이다.' }],
    implementation: 'supports', refs: [RETRY, RETRY_BASE, RETRY_TEST],
    changes: [{ text: { en: 'In the head, retryUpload passes attempt.fileName from the first attempt; the base read form.fileName on every retry.', ko: 'head의 retryUpload는 첫 시도의 attempt.fileName을 넘기고, base는 재시도마다 form.fileName을 읽었다.' }, refs: [RETRY, RETRY_BASE] },
      { text: { en: 'retry.test.ts changes the form field before the retry and asserts the first file name.', ko: 'retry.test.ts는 재시도 전에 폼 값을 바꾸고 처음 파일 이름을 단언한다.' }, refs: [RETRY_TEST] }]
  });
  const core = clause(locale, 2, {
    purpose: { en: 'Show upload progress for files over 10 MB without slowing other uploads.', ko: '10 MB가 넘는 파일의 업로드 진행률을 보여 주되 다른 업로드를 느리게 하지 않는다.' },
    title: { en: 'Progress bar for large uploads', ko: '큰 파일 업로드 진행률 표시' },
    change: { en: 'The upload form shows a progress bar driven by chunk events, only for files larger than 10 MB.', ko: '업로드 폼이 10 MB보다 큰 파일에만 청크 이벤트로 갱신되는 진행률 막대를 보여 준다.' },
    notes: [{ en: 'Progress events are sent from the same scheduler loop that starts other uploads; the cited lines do not show whether that loop waits for them.', ko: '진행률 이벤트는 다른 업로드를 시작하는 스케줄러 루프에서 보낸다. 인용 범위에는 그 루프가 이벤트를 기다리는지 나오지 않는다.' }],
    implementation: 'unknown', refs: [PROGRESS, SCHEDULER],
    changes: [{ text: { en: 'progress.ts subscribes to chunk events and renders the bar when file.size is above 10 MB.', ko: 'progress.ts는 청크 이벤트를 구독하고 file.size가 10 MB를 넘을 때 막대를 그린다.' }, refs: [PROGRESS] },
      { text: { en: 'scheduler.ts emits a progress event inside the loop that also starts queued uploads.', ko: 'scheduler.ts는 대기 중인 업로드를 시작하는 같은 루프 안에서 진행률 이벤트를 보낸다.' }, refs: [SCHEDULER] }]
  });
  core.claimFit = { version: 1, status: 'core_supported', conditions: [
    { text: t(locale, { en: 'Progress appears only for files over 10 MB.', ko: '진행률은 10 MB가 넘는 파일에만 표시된다.' }), kind: 'condition', state: 'confirmed' },
    { text: t(locale, { en: 'Other uploads keep their current speed while progress is shown.', ko: '진행률을 보여 주는 동안 다른 업로드 속도는 그대로다.' }), kind: 'condition', state: 'open' }] } as SampleClause['claimFit'];
  core.intentMembers![0].conditions = core.claimFit!.conditions.map(c => c.text);
  const check = clause(locale, 3, {
    purpose: { en: 'Retry temporary upload failures at most three times.', ko: '일시적인 업로드 실패는 최대 세 번까지 다시 시도한다.' },
    title: { en: 'Bounded retry loop for uploads', ko: '업로드 재시도 횟수 제한' },
    change: { en: 'retryUpload wraps the request in a loop that retries on network and 5xx errors.', ko: 'retryUpload가 네트워크 오류와 5xx 오류에서 요청을 다시 보내는 반복문을 감싼다.' },
    notes: [{ en: 'The limit is read from options.maxRetries; its default value is set outside the cited lines.', ko: '횟수 제한은 options.maxRetries에서 읽으며, 기본값은 인용 범위 밖에서 정해진다.' }],
    implementation: 'unknown', refs: [RETRY],
    changes: [{ text: { en: 'retryUpload loops while attempt < options.maxRetries and the error is a network or 5xx error.', ko: 'retryUpload는 attempt < options.maxRetries이고 오류가 네트워크·5xx일 때 반복한다.' }, refs: [RETRY] },
      { text: { en: 'The default of options.maxRetries is not in the selected source.', ko: 'options.maxRetries의 기본값은 선택한 소스에 없다.' }, refs: [RETRY] }]
  });
  check.checkFocus = { text: t(locale, { en: 'Where options.maxRetries gets its default, and whether that default is 3', ko: 'options.maxRetries의 기본값이 어디서 정해지고 3인지' }), kind: 'condition' } as SampleClause['checkFocus'];
  const conflict = clause(locale, 4, {
    purpose: { en: 'Remove cancelled uploads from the queue.', ko: '취소한 업로드는 대기열에서 제거한다.' },
    title: { en: 'Cancelled uploads stay in the queue', ko: '취소한 업로드가 대기열에 남음' },
    change: { en: 'Cancelling sets entry.cancelled = true and leaves the entry in the queue, so the requested removal is not implemented.', ko: '취소하면 entry.cancelled = true만 설정하고 항목을 대기열에 남겨, 요청한 제거가 구현되지 않았다.' },
    implementation: 'contradicts', refs: [QUEUE],
    changes: [{ text: { en: 'In the head, cancelUpload marks the queue entry as cancelled and does not call queue.remove.', ko: 'head의 cancelUpload는 대기열 항목에 취소 표시만 하고 queue.remove를 호출하지 않는다.' }, refs: [QUEUE] }]
  });
  conflict.counterEvidenceRefs = [QUEUE];
  conflict.unconfirmed = [{ text: t(locale, { en: 'The request asks for removal, but the cited lines only mark the entry as cancelled.', ko: '요청은 제거인데, 인용한 줄은 항목에 취소 표시만 한다.' }), evidenceRefs: [QUEUE] }];
  return { comparisonBasis: { version: 1, policy: 'pr_body_first_v1', primaryKind: 'pr_body' }, version: 1, flow: 'explore_final_v1', locale, headSha: HEAD, baseSha: BASE,
    clauses: [fit, core, check, conflict], references: references.map(r => ({ ...r })) } as SampleReview;
}

function sampleDetail(locale: SampleLocale): DashboardReportDetail {
  return { id: 'store-review-sample', pullRequestNumber: 12, freshness: 'current',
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
