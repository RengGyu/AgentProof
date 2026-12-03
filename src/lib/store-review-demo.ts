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
      }, { clauseId: 'sample_progress', goalId: 'sample_goal', purpose: 'Show upload progress for large files without slowing other uploads.', implementation: 'unknown',
        conditions: ['Progress appears only for files over 10 MB.', 'Other uploads keep their current speed while progress is shown.', 'Progress stops when the upload is cancelled.'],
        claimFit: { version: 1, status: 'core_supported', conditions: [{ text: 'Progress appears only for files over 10 MB.', kind: 'condition', state: 'confirmed' }, { text: 'Other uploads keep their current speed while progress is shown.', kind: 'condition', state: 'open' }, { text: 'Progress stops when the upload is cancelled.', kind: 'condition', state: 'open' }] },
        changeSummary: { text: 'The fictional upload form renders a progress bar from chunk events for files over 10 MB', evidenceRefs: ['sample_progress_path'] },
        changeDescriptions: [{ text: 'The fictional upload form renders a progress bar from chunk events for files over 10 MB.', evidenceRefs: ['sample_progress_path'] }],
        testDescriptions: []
      }, { clauseId: 'sample_name', goalId: 'sample_goal', purpose: 'Keep the original file name after a retry.', implementation: 'supports',
        changeSummary: { text: 'The fictional retry request reuses the file name from the first attempt', evidenceRefs: ['sample_path'] },
        changeDescriptions: [{ text: 'The fictional retry request reuses the file name from the first attempt.', evidenceRefs: ['sample_path'] }],
        testDescriptions: []
      }, { clauseId: 'sample_cancel', goalId: 'sample_goal', purpose: 'Remove cancelled uploads from the queue.', implementation: 'contradicts',
        changeSummary: { text: 'Cancelling marks the fictional queue entry and leaves it in place', evidenceRefs: ['sample_queue_path'] },
        changeDescriptions: [{ text: 'Cancelling marks the fictional queue entry and leaves it in place.', evidenceRefs: ['sample_queue_path'] }],
        unconfirmed: [{ text: 'The request asks for removal, but the cited lines only set a cancelled mark.', evidenceRefs: ['sample_queue_path'] }],
        testDescriptions: [], counterEvidenceRefs: ['sample_queue_path']
      }],
      references: [{ id: 'sample_path', path: 'src/uploads/retry.ts', side: 'head', revision: 'a'.repeat(40), startLine: 1, endLine: 8 },
        { id: 'sample_progress_path', path: 'src/uploads/progress.ts', side: 'head', revision: 'a'.repeat(40), startLine: 12, endLine: 30 },
        { id: 'sample_queue_path', path: 'src/uploads/queue.ts', side: 'head', revision: 'a'.repeat(40), startLine: 41, endLine: 52 }]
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
