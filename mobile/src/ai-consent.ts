import type { WorkspaceClient } from '../../src/lib/workspace-client';
import { isActiveRepositoryGrant, type DashboardRepositoryGrant } from '../../src/lib/github-dashboard-view-model';
import { AI_CONSENT_DECLINED_CODE, AI_CONSENT_DECLINED_MESSAGE } from '../../src/lib/ai-consent';

/** Kept on this device until sign-out. The value names the provider agreed to: a new provider must ask again. */
export const AI_CONSENT_KEY = 'agentproof.ai-consent.v1';
const PROVIDER = 'anthropic';

/** True for a request after which PR content goes to the AI provider: a run, or turning automatic analysis on. */
export function startsAiTransfer(path: string, init: RequestInit = {}): boolean {
  const pathname = path.split('?')[0], method = (init.method ?? 'GET').toUpperCase();
  if (method === 'POST' && (pathname === '/api/analyze' || pathname === '/api/dashboard/analyze')) return true;
  const connects = method === 'POST' && pathname === '/api/github/onboarding/repositories';
  const changesSettings = method === 'PATCH' && pathname === '/api/tenants/repositories';
  if (!connects && !changesSettings) return false;
  let body: Record<string, unknown> | null;
  try { body = JSON.parse(String(init.body)); } catch { return true; }
  if (changesSettings) return (body?.settings as { analysisEnabled?: unknown } | undefined)?.analysisEnabled === true;
  // Only a private repository connected with analysis off asks for "essential" without the private consent.
  return !(body?.llmAnalysisMode === 'essential' && body.privateAnalysisConsent !== true);
}

/** Asks once, and shares one open question between requests. show(true) opens the dialog; answer() closes it. */
export function createAiConsent(show: (open: boolean) => void) {
  let pending: Promise<boolean> | null = null;
  let settle: ((agreed: boolean) => void) | null = null;
  const stored = () => { try { return localStorage.getItem(AI_CONSENT_KEY) === PROVIDER; } catch { return false; } };
  const answer = (agreed: boolean) => {
    if (!settle) return;
    if (agreed) { try { localStorage.setItem(AI_CONSENT_KEY, PROVIDER); } catch { /* asked again next time */ } }
    const done = settle; settle = null; pending = null;
    show(false); done(agreed);
  };
  return {
    stored,
    ask(): Promise<boolean> {
      if (stored()) return Promise.resolve(true);
      return pending ??= new Promise<boolean>(resolve => { settle = resolve; show(true); });
    },
    answer,
    /** Sign-out: the next account on this device is asked itself. */
    forget() { answer(false); try { localStorage.removeItem(AI_CONSENT_KEY); } catch { /* storage unavailable */ } }
  };
}

type Grant = DashboardRepositoryGrant;
/** Automatic analysis turned on elsewhere (the web, an older app, another device) sends PR content without a request
 *  from this device. So a signed-in account that has it on is asked once; a refusal turns it off in every repository.
 *  Returns "failed" when the list could not be read or a repository could not be turned off. */
export async function settleAutomaticAnalysis(request: WorkspaceClient['request'], consent: Pick<ReturnType<typeof createAiConsent>, 'ask' | 'stored'>, current: () => boolean, onAsk: () => void = () => undefined): Promise<'agreed' | 'none' | 'turned-off' | 'failed' | 'stopped'> {
  if (consent.stored()) return 'agreed';
  let active: Grant[];
  try {
    const response = await request('/api/dashboard/repositories', { cache: 'no-store' });
    const body = await response.json() as { repositories?: Grant[] } | null;
    if (!response.ok || !Array.isArray(body?.repositories)) return 'failed';
    active = body.repositories.filter(isActiveRepositoryGrant);
  } catch { return 'failed'; }
  if (!current()) return 'stopped';
  if (!active.length) return 'none';
  onAsk();
  const agreed = await consent.ask();
  // Signing out also closes the question; that is not an answer about the account's repositories.
  if (!current()) return 'stopped';
  if (agreed) return 'agreed';
  const results = await Promise.all(active.map(async ({ installationId, repositoryId }) => {
    try {
      return (await request('/api/tenants/repositories', { method: 'PATCH', body: JSON.stringify({ installationId, repositoryId, settings: { analysisEnabled: false } }) })).ok;
    } catch { return false; }
  }));
  return results.every(Boolean) ? 'turned-off' : 'failed';
}

/** Holds every request that starts an AI transfer until the user agrees; a refusal sends nothing. */
export function withAiConsent(request: WorkspaceClient['request'], ask: () => Promise<boolean>): WorkspaceClient['request'] {
  return async (path, init) => {
    if (startsAiTransfer(path, init) && !await ask()) {
      return new Response(JSON.stringify({ code: AI_CONSENT_DECLINED_CODE, error: AI_CONSENT_DECLINED_MESSAGE, hint: '' }), { status: 403, headers: { 'Content-Type': 'application/json' } });
    }
    return request(path, init);
  };
}
