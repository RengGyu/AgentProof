/* Screenshot harness, not part of the app build (mobile/index.html is the app).
   Renders the app's own screens inside .native-shell with the app's stylesheets,
   against an in-memory mock API: no sign-in, no network, no analysis.
   ?screen=welcome | dashboard | privacy   (see UI-CAPTURE.md) */
import React from 'react';
import { createRoot } from 'react-dom/client';
import * as MobileAppModule from '../src/MobileApp';
import { PublicGitHubDashboard } from '../../src/components/PublicGitHubDashboard';
import { WorkspaceSignIn } from '../../src/components/WorkspaceSignIn';
import { PrivacyPolicy } from '../../src/components/PrivacyPolicy';
import AccountDeletionPanel from '../../src/components/AccountDeletionPanel';
import { getStoreReviewSample } from '../../src/lib/store-review-demo';
import type { WorkspaceClient } from '../../src/lib/workspace-client';
import '../../src/app/globals.css';
import '../../src/app/reading-workspace.css';
import '../src/style.css';

const ORIGIN = 'https://diffevidence.example';
const day = (d: number, h = 9) => new Date(Date.UTC(2026, 11, d, h)).toISOString();
const sha = (c: string) => c.repeat(40).slice(0, 40);

const repositories = [
  { installationId: 7, repositoryId: 101, repositoryFullName: 'sample-org/report-service', enabled: true, analysisEnabled: true, saveReportsEnabled: true, commentEnabled: false, llmAnalysisMode: 'enhanced', reportLanguage: 'en', repositoryPrivate: false },
  { installationId: 7, repositoryId: 102, repositoryFullName: 'sample-org/mobile-client', enabled: true, analysisEnabled: true, saveReportsEnabled: true, commentEnabled: true, llmAnalysisMode: 'enhanced', reportLanguage: 'en', repositoryPrivate: true, privateAnalysisConsentVersion: '2026-09-24.v1' },
  { installationId: 7, repositoryId: 103, repositoryFullName: 'sample-org/billing-worker', enabled: true, analysisEnabled: false, saveReportsEnabled: true, commentEnabled: false, llmAnalysisMode: 'essential', reportLanguage: 'en', repositoryPrivate: true }
];
const pullRequests = [
  { number: 27, title: 'Add per-account analysis limits', state: 'open', headSha: sha('5a3f') },
  { number: 26, title: 'Retry webhook delivery with backoff', state: 'open', headSha: sha('9c1e') },
  { number: 25, title: 'Show the reset time when a limit is reached', state: 'open', headSha: sha('2b7d') },
  { number: 24, title: 'Move report rendering into a worker', state: 'closed', headSha: sha('e4a0') },
  { number: 23, title: 'Document the mobile sign-in flow', state: 'closed', headSha: sha('71c3') }
];
const saved = [
  { id: 'cap-27-v2', repositoryId: 101, pullRequestNumber: 27, headSha: sha('5a3f'), priority: 'medium', createdAt: day(17, 10), freshness: 'current', copyEligible: true, availability: 'available' },
  { id: 'cap-27-v1', repositoryId: 101, pullRequestNumber: 27, headSha: sha('3d90'), priority: 'medium', createdAt: day(16, 15), freshness: 'stale', copyEligible: false, availability: 'available' },
  { id: 'cap-26-v1', repositoryId: 101, pullRequestNumber: 26, headSha: sha('9c1e'), priority: 'low', createdAt: day(15, 11), freshness: 'current', copyEligible: true, availability: 'available' }
];
const activity = [
  { id: 'report:cap-27-v2', kind: 'report_ready', occurredAt: day(17, 10), state: 'Analysis ready', repositoryId: 101, repositoryFullName: 'sample-org/report-service', pullRequestNumber: 27, headShaPrefix: '5a3f5a3f5a3f', reportId: 'cap-27-v2' },
  { id: 'job:cap-25', kind: 'analysis_failed', occurredAt: day(17, 8), state: 'Needs attention', repositoryId: 101, repositoryFullName: 'sample-org/report-service', pullRequestNumber: 25, failure: { code: 'provider_timeout' } },
  { id: 'report:cap-27-v1', kind: 'report_stale', occurredAt: day(16, 15), state: 'Report stale', repositoryId: 101, repositoryFullName: 'sample-org/report-service', pullRequestNumber: 27, headShaPrefix: '3d903d903d90', reportId: 'cap-27-v1' },
  { id: 'report:cap-26-v1', kind: 'report_ready', occurredAt: day(15, 11), state: 'Analysis ready', repositoryId: 101, repositoryFullName: 'sample-org/report-service', pullRequestNumber: 26, headShaPrefix: '9c1e9c1e9c1e', reportId: 'cap-26-v1' }
];

function detail(id: string) {
  const meta = saved.find(item => item.id === id);
  const sample = getStoreReviewSample(undefined, 'en');
  if (!meta || !sample) return null;
  return { ...sample, ...meta, id };
}
function memoryStorage(): Storage {
  const data = new Map<string, string>();
  return { get length() { return data.size; }, getItem: k => data.get(k) ?? null, setItem: (k, v) => { data.set(k, v); }, removeItem: k => { data.delete(k); }, clear: () => data.clear(), key: i => [...data.keys()][i] ?? null };
}
const json = (body: unknown, status = 200) => Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));
const runtime: WorkspaceClient = {
  inPlacePrReports: true,
  storage: memoryStorage(),
  launchStorage: memoryStorage(),
  navigate: () => undefined,
  subscribeResume: () => () => undefined,
  async request(path, init = {}) {
    const url = new URL(path, ORIGIN);
    const method = (init.method ?? 'GET').toUpperCase();
    const q = url.searchParams;
    switch (url.pathname) {
      case '/api/dashboard/session': return json({ signedIn: true });
      case '/api/dashboard/repositories': return json({ repositories });
      case '/api/dashboard/activity': return method === 'POST' ? json({ ok: true, dismissedThrough: new Date().toISOString() }) : json({ activity });
      case '/api/dashboard/pull-requests': return json({ pullRequests: q.get('repositoryId') === '101' ? pullRequests : pullRequests.slice(1, 3) });
      case '/api/dashboard/reports': {
        if (q.get('id')) { const found = detail(q.get('id')!); return found ? json(found) : json({ error: 'not_found' }, 404); }
        const repositoryId = Number(q.get('repositoryId'));
        const items = q.get('repositoryId') ? saved.filter(item => item.repositoryId === repositoryId) : saved;
        return json(q.get('scope') === 'history' ? { reports: items, hasMore: false, jobs: [] } : { reports: items });
      }
      // Add repositories: one installation with a public and a private repository (nothing is connected).
      case '/api/github/onboarding/callback':
        if (params.get('onboarding') === 'error') throw new TypeError('capture: setup unavailable');
        return json({ next: 'select_repository', installationId: 7 });
      case '/api/github/onboarding/repositories': return json({ repositories: [{ id: 201, fullName: 'sample-org/docs-site', private: false }, { id: 202, fullName: 'sample-org/payments-api', private: true }] });
      case '/api/tenants/repositories': { const body = JSON.parse(String(init.body ?? '{}')); const repo = repositories.find(r => r.repositoryId === body.repositoryId) ?? repositories[0]; Object.assign(repo, body.settings ?? {}); return json({ repository: repo }); }
      default: return json({ error: 'capture_mock_unavailable' }, 404);
    }
  }
};

/** The native push row lives in MobileApp; use its own component when the variant exports one, else the base markup. */
function PushSetting() {
  const Exported = (MobileAppModule as Record<string, unknown>).NativePushSetting as React.ComponentType<{ state: 'on' | 'off'; pending: boolean; onToggle: () => void; language: 'en' | 'ko' }> | undefined;
  const [on, setOn] = React.useState(true);
  if (Exported) return <Exported state={on ? 'on' : 'off'} pending={false} onToggle={() => setOn(!on)} language="en" />;
  return <label className="dashboard-toggle-row native-push-settings" aria-label="Report notifications">
    <span><strong>Report notifications</strong><small>Get a notice on this device when a report is ready.</small></span>
    <input type="checkbox" checked={on} aria-label={on ? 'Turn off' : 'Turn on'} onChange={() => setOn(!on)} />
  </label>;
}

const params = new URLSearchParams(location.search);
const screen = params.get('screen') ?? 'dashboard';
// ?lang=ko: the app language chosen on this device (the dashboard and signed-out screens read it after mount).
if (params.get('lang') === 'ko' || params.get('lang') === 'en') localStorage.setItem('agentproof.app.report-language.v1', params.get('lang')!);
const view = screen === 'welcome'
  ? <div className="native-shell"><WorkspaceSignIn language={params.get('lang') === 'ko' ? 'ko' : 'en'} message="" onSignIn={async () => undefined} onPrivacy={() => undefined} publicOrigin={ORIGIN} /></div>
  : screen === 'deletion'
    ? <main className="account-deletion-page"><a className="account-deletion-home" href="#">DiffEvidence</a><AccountDeletionPanel request={async () => ({ status: 'ready' })} signIn={async () => undefined} /></main>
  : screen === 'privacy'
    ? <div className="native-shell"><PrivacyPolicy publicOrigin={ORIGIN} publicUrls={{ privacy: `${ORIGIN}/privacy`, deletion: `${ORIGIN}/account/delete` }} language="en" onLanguage={() => undefined} onBack={() => undefined} /></div>
    : <div className="native-shell"><PublicGitHubDashboard runtime={runtime} deviceSettings={<PushSetting />} /></div>;
createRoot(document.getElementById('root')!).render(<React.StrictMode>{view}</React.StrictMode>);
