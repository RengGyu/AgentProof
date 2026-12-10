import { afterEach, expect, it, vi } from 'vitest';
import { purposeVerdictState } from './shared-report-copy';
import { createStoreReviewClient, getStoreReviewSample, storeReviewDemoEnabled, storeReviewSampleLocale } from './store-review-demo';
import { isPurposeReview } from './purpose-summary';
import { purposeTableRows } from './shared-report-copy';
import { reportCopy } from '@/components/report-copy';

afterEach(() => vi.unstubAllGlobals());
it('enables the sample only for exact explicit configuration, never query or truthy values', () => {
  expect(storeReviewDemoEnabled('true')).toBe(true);
  for (const value of [undefined, null, false, true, 'false', '1', '?demo=1', '?reviewDemo=true', 'TRUE', ' true ']) expect(storeReviewDemoEnabled(value)).toBe(false);
});
it('returns only a detached fictional sanitized sample, without fetching reports or reading credentials', () => {
  const fetch = vi.fn(), getItem = vi.fn(() => { throw Error('do not read user storage'); });
  vi.stubGlobal('fetch', fetch); vi.stubGlobal('localStorage', { getItem }); vi.stubGlobal('sessionStorage', { getItem });
  for (const id of ['real-report', '../store-review-sample', 'https://server/report', '']) expect(getStoreReviewSample(id)).toBeNull();
  const a = getStoreReviewSample()!; a.report!.purposeReview!.clauses[0].purpose = 'mutated';
  expect(getStoreReviewSample()!.report!.purposeReview!.clauses[0].purpose).toBe('Keep the original file name when an upload is retried.');
  expect(JSON.stringify(getStoreReviewSample())).not.toMatch(/token|ciphertext|rawDiff|reprompt|evidenceIndex|github_access|passed/);
  expect(fetch).not.toHaveBeenCalled(); expect(getItem).not.toHaveBeenCalled();
});
it('refuses service reads, paid analysis, mutations, authentication and storage with zero fetches', async () => {
  const fetch = vi.fn(); vi.stubGlobal('fetch', fetch);
  const client = createStoreReviewClient();
  for (const path of ['/api/dashboard/reports?id=real', '/api/analyze', '/api/dashboard/analyze', '/api/auth/github/start', '/api/mobile/auth/exchange', '/api/mobile/push-devices', '/api/account/deletion', '/api/tenants/repositories', 'https://outside.example']) {
    for (const method of ['GET', 'POST', 'PATCH', 'DELETE']) await expect(client.request(path, { method, headers: { Authorization: 'do-not-forward' }, body: method === 'GET' ? undefined : '{}' })).rejects.toThrow('Read-only sample');
  }
  await expect(client.signIn!()).rejects.toThrow(); await expect(client.connectRepository!()).rejects.toThrow();
  expect(() => client.navigate('/analyze')).toThrow();
  for (const storage of [client.storage, client.launchStorage]) { expect(storage.getItem('credential')).toBeNull(); expect(() => storage.setItem('report', 'data')).toThrow(); }
  expect(fetch).not.toHaveBeenCalled();
});
it('shows fit, fit with a stated open condition, needs-confirmation and conflict rows, in fictional rows with their own references', () => {
  const review = getStoreReviewSample()!.report!.purposeReview!;
  expect(review.clauses.map(purposeVerdictState)).toEqual(['fit', 'fit', 'check', 'conflict']);
  const ids = new Set(review.references.map(reference => reference.id));
  for (const clause of review.clauses) for (const item of [...clause.changeDescriptions, ...(clause.unconfirmed ?? [])]) for (const ref of item.evidenceRefs) expect(ids.has(ref)).toBe(true);
});

it.each(['en', 'ko'] as const)('the %s sample is a valid current purpose review with one row of each verdict kind and a stated thing to check', locale => {
  const review = getStoreReviewSample(undefined, locale)!.report!.purposeReview!;
  const t = reportCopy(locale);
  expect(isPurposeReview(review)).toBe(true);
  expect(review.locale).toBe(locale);
  expect(review.flow).toBe('explore_final_v1');
  // Written like a current stored report: every row has its reader row and change summary, as 56 of 60 rows of the E85 reports do.
  for (const clause of review.clauses) { expect(clause.readerRow).toBeTruthy(); expect(clause.changeSummary).toBeTruthy(); expect(clause.sourceAssessment).toBeTruthy(); }
  const rows = purposeTableRows(review);
  expect(rows.map(row => row.verdict[1])).toEqual([t.fit.supports, t.fitOneConditionOpen.replace('{n}', '1'), t.fit.unknown, t.fit.contradicts]);
  expect(rows.map(row => row.verdictNotes[0]?.kind ?? null)).toEqual([null, 'condition', 'focus', 'unconfirmed']);
  expect(rows[2].verdictNotes[0].text).not.toBe(t.checkFocusDefault);
  expect(rows.every(row => !/\d+ change descriptions|수정 설명/.test(row.change))).toBe(true);
});
it('keeps the sample visibly fictional: one invented repository, no third-party names or real hashes', () => {
  const text = JSON.stringify([getStoreReviewSample(undefined, 'en'), getStoreReviewSample(undefined, 'ko')]);
  expect(text).not.toMatch(/github\.com|@[a-z]|https?:/i);
  for (const review of [getStoreReviewSample(undefined, 'en')!, getStoreReviewSample(undefined, 'ko')!].map(d => d.report!.purposeReview!)) expect(review.references.every(r => r.path.startsWith('src/uploads/') || r.path.startsWith('test/uploads/'))).toBe(true);
});
it('reads the Korean sample only for a Korean device language', () => {
  expect(storeReviewSampleLocale('ko-KR')).toBe('ko'); expect(storeReviewSampleLocale('ko')).toBe('ko');
  for (const value of ['en-US', 'kok', 'fr', undefined, null, 3]) expect(storeReviewSampleLocale(value)).toBe('en');
});
