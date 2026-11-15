"use client";

import { ReportTopSummary } from './ReportTopSummary';
import { createStoreReviewClient } from '@/lib/store-review-demo';

export function StoreReviewDemo({ onExit, onPrivacy }: { onExit?: () => void; onPrivacy?: () => void }) {
  const detail = createStoreReviewClient().readSample()!;
  return <main className="github-dashboard store-information">
    <nav className="store-information-links" aria-label="Sample navigation">
      {onExit ? <button className="dashboard-secondary-action" onClick={onExit}>Back to sign in</button> : <a className="dashboard-secondary-action" href="/">Back to sign in</a>}
      {onPrivacy ? <button className="dashboard-secondary-action" onClick={onPrivacy}>Privacy policy</button> : <a className="dashboard-secondary-action" href="/privacy">Privacy policy</a>}
    </nav>
    <h1>Sample evidence report</h1>
    <p className="dashboard-demo-banner" role="note">Fictional sample · Read only · No GitHub login, service requests, analysis, account changes or notifications.</p>
    <p>This bundled saved-report sample contains invented summaries and file references. It contains no user data, raw source, credentials or recorded passing checks.</p>
    <article className="quick-summary compact-report" aria-label="Sample PR #12 evidence report">
      <header className="quick-summary-header"><h2>PR #12 · Upload retry example</h2></header>
      <ReportTopSummary report={detail.report} stored />
    </article>
    <p>Expand the report row to inspect its conditions, limitations and sample reference. The sample cannot generate reports or open real repository data.</p>
    <p>To use your own repositories, return to sign in. This sample does not demonstrate live analysis or completed account deletion.</p>
  </main>;
}
