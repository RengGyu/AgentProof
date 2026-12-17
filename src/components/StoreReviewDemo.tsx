"use client";

import { ArrowLeft } from 'lucide-react';
import { BackButton } from './BackButton';
import { ReportTopSummary } from './ReportTopSummary';
import { createStoreReviewClient, storeReviewSamplePullRequest, storeReviewSampleTitle } from '@/lib/store-review-demo';

const copy = {
  en: { back: 'Back to sign in', privacy: 'Privacy policy', nav: 'Sample navigation', title: 'Sample evidence report', banner: 'Fictional sample · Read only', report: `Sample PR #${storeReviewSamplePullRequest} evidence report` },
  ko: { back: '로그인으로 돌아가기', privacy: '개인정보처리방침', nav: '샘플 탐색', title: '샘플 근거 보고서', banner: '가상 샘플 · 읽기 전용', report: `샘플 PR #${storeReviewSamplePullRequest} 근거 보고서` }
} as const;

/** A store-review build's read-only sample, on the same report renderer as a saved report. locale follows the device language (mobile) and defaults to English. */
export function StoreReviewDemo({ onExit, onPrivacy, locale = 'en' }: { onExit?: () => void; onPrivacy?: () => void; locale?: 'en' | 'ko' }) {
  const detail = createStoreReviewClient().readSample(undefined, locale)!;
  const t = copy[locale];
  return <main className="github-dashboard store-information" lang={locale}>
    <nav className="store-information-links" aria-label={t.nav}>
      {onExit ? <BackButton onClick={onExit} label={t.back} /> : <a className="app-back-button" href="/" aria-label={t.back} title={t.back}><ArrowLeft size={22} aria-hidden="true" /></a>}
      {onPrivacy ? <button className="dashboard-secondary-action" onClick={onPrivacy}>{t.privacy}</button> : <a className="dashboard-secondary-action" href="/privacy">{t.privacy}</a>}
    </nav>
    <h1>{t.title}</h1>
    <p className="dashboard-demo-banner" role="note">{t.banner}</p>
    <article className="quick-summary compact-report" aria-label={t.report}>
      <header className="quick-summary-header report-context"><h2>PR #{storeReviewSamplePullRequest}</h2></header>
      <p className="store-sample-title">{storeReviewSampleTitle[locale]}</p>
      <ReportTopSummary report={detail.report} stored />
    </article>
  </main>;
}
