import { afterEach, expect, it, vi } from 'vitest';
import { purposeVerdictState } from './shared-report-copy';
import { createStoreReviewClient, getStoreReviewSample, storeReviewDemoEnabled } from './store-review-demo';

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
  expect(getStoreReviewSample()!.report!.purposeReview!.clauses[0].purpose).toBe('Retry temporary upload failures.');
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
it('shows each of the four verdict states once, in fictional rows with their own references', () => {
  const review = getStoreReviewSample()!.report!.purposeReview!;
  expect(review.clauses.map(purposeVerdictState)).toEqual(['check', 'core', 'fit', 'conflict']);
  const ids = new Set(review.references.map(reference => reference.id));
  for (const clause of review.clauses) for (const item of [...clause.changeDescriptions, ...(clause.unconfirmed ?? [])]) for (const ref of item.evidenceRefs) expect(ids.has(ref)).toBe(true);
});
