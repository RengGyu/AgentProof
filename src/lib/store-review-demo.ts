import type { DashboardReportDetail } from './github-dashboard-view-model';
import type { WorkspaceClient } from './workspace-client';

/** Explicit configuration only. URL/query values never enter this decision. */
export function storeReviewDemoEnabled(value: unknown): boolean { return value === 'true'; }

const sample: DashboardReportDetail = {
  id: 'store-review-sample', pullRequestNumber: 12, freshness: 'current',
  report: {
    requirements: [], testing: { ciStatus: 'unknown', lintStatus: 'unknown', typecheckStatus: 'unknown' },
    purposeReview: {
      version: 1, flow: 'explore_final_v1', locale: 'en', headSha: 'a'.repeat(40), baseSha: 'b'.repeat(40),
      clauses: [{ clauseId: 'sample_retry', goalId: 'sample_goal', purpose: 'Retry temporary upload failures.', implementation: 'unknown',
        conditions: ['Stop after three retries.'],
        changeDescriptions: [{ text: 'The fictional upload helper adds a bounded retry loop.', evidenceRefs: ['sample_path'] }],
        testDescriptions: [{ text: 'No test or CI execution was performed for this fictional sample.', evidenceRefs: [] }],
        unconfirmed: [{ text: 'This sample demonstrates the report layout; it does not verify a repository.', evidenceRefs: [] }]
      }],
      references: [{ id: 'sample_path', path: 'src/uploads/retry.ts', side: 'head', revision: 'a'.repeat(40), startLine: 1, endLine: 8 }]
    }
  }
};

/** Return an isolated, summary-only fixture, never a server report or user-supplied ID. */
export function getStoreReviewSample(id = 'store-review-sample'): DashboardReportDetail | null {
  return id === sample.id ? structuredClone(sample) : null;
}

/** Defense in depth for reused readers: there is no HTTP, credential or storage fallback. */
export function createStoreReviewClient(): WorkspaceClient & { readSample: typeof getStoreReviewSample } {
  const denied = () => { throw new Error('Read-only sample: service access and storage are disabled.'); };
  const storage: Storage = { length: 0, key: () => null, getItem: () => null, setItem: denied, removeItem: denied, clear: denied };
  return { readSample: getStoreReviewSample, storage, launchStorage: storage, request: async () => denied(), navigate: denied, signIn: async () => denied(), connectRepository: async () => denied() };
}
