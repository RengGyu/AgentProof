import { afterEach, expect, it, vi } from 'vitest';
vi.mock('next/navigation', () => ({ notFound: () => { throw Error('404'); } }));
import ReviewDemoPage from './page';
import { StoreReviewDemo } from '@/components/StoreReviewDemo';
afterEach(() => vi.unstubAllEnvs());
it('returns 404 by default and on query-shaped configuration; only the explicit server setting opens the isolated sample', () => {
  for (const value of ['', 'false', '1', '?demo=1']) { vi.stubEnv('AGENTPROOF_STORE_REVIEW_DEMO_ENABLED', value); expect(() => ReviewDemoPage()).toThrow('404'); }
  vi.stubEnv('AGENTPROOF_STORE_REVIEW_DEMO_ENABLED', 'true'); expect(ReviewDemoPage().type).toBe(StoreReviewDemo);
});
