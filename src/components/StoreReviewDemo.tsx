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
    <p className="dashboard-demo-banner" role="note">Fictional sample · Read only</p>
    <article className="quick-summary compact-report" aria-label="Sample PR #12 evidence report">
      <header className="quick-summary-header"><h2>PR #12 · Upload retry example</h2></header>
      <ReportTopSummary report={detail.report} stored />
    </article>
  </main>;
}
