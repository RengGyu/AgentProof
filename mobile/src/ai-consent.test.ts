import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { AI_CONSENT_KEY, createAiConsent, settleAutomaticAnalysis, startsAiTransfer, withAiConsent } from './ai-consent';

const connect = (body: object) => ({ method: 'POST', body: JSON.stringify(body) });
const patch = (settings: object) => ({ method: 'PATCH', body: JSON.stringify({ repositoryId: 1, settings }) });
let store: Map<string, string>;
beforeEach(() => {
  store = new Map();
  vi.stubGlobal('localStorage', { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => { store.set(key, value); }, removeItem: (key: string) => { store.delete(key); } });
});
afterEach(() => { vi.unstubAllGlobals(); });

it('covers every request that starts or turns on an analysis', () => {
  expect(startsAiTransfer('/api/dashboard/analyze', { method: 'POST', body: '{}' })).toBe(true);
  expect(startsAiTransfer('/api/analyze', { method: 'post', body: '{}' })).toBe(true);
  expect(startsAiTransfer('/api/tenants/repositories', patch({ analysisEnabled: true }))).toBe(true);
  // A public connection turns automatic analysis on; so does a private one with its consent.
  expect(startsAiTransfer('/api/github/onboarding/repositories', connect({ llmAnalysisMode: 'enhanced', privateAnalysisConsent: false }))).toBe(true);
  expect(startsAiTransfer('/api/github/onboarding/repositories', connect({ llmAnalysisMode: 'enhanced', privateAnalysisConsent: true }))).toBe(true);
  // A body that cannot be read is treated as a transfer.
  expect(startsAiTransfer('/api/github/onboarding/repositories', { method: 'POST', body: 'not json' })).toBe(true);
});

it('leaves reads and settings that send nothing alone', () => {
  expect(startsAiTransfer('/api/dashboard/analyze?jobId=1')).toBe(false);
  expect(startsAiTransfer('/api/dashboard/reports?id=1')).toBe(false);
  expect(startsAiTransfer('/api/tenants/repositories', patch({ analysisEnabled: false }))).toBe(false);
  expect(startsAiTransfer('/api/tenants/repositories', patch({ reportLanguage: 'ko' }))).toBe(false);
  expect(startsAiTransfer('/api/github/onboarding/repositories', connect({ llmAnalysisMode: 'essential', privateAnalysisConsent: false }))).toBe(false);
});

it('sends nothing until the user agrees, asks once, and asks again after sign-out', async () => {
  const show = vi.fn(), send = vi.fn(async () => new Response('{}'));
  const consent = createAiConsent(show), request = withAiConsent(send, consent.ask);
  const run = () => request('/api/dashboard/analyze', { method: 'POST', body: '{}' });

  const first = run(), second = run(); await Promise.resolve();
  expect(show.mock.calls).toEqual([[true]]);
  expect(send).not.toHaveBeenCalled();
  consent.answer(false);
  for (const refused of await Promise.all([first, second])) { expect(refused.status).toBe(403); expect(await refused.json()).toMatchObject({ code: 'ai_consent_declined' }); }
  expect(send).not.toHaveBeenCalled(); expect(store.size).toBe(0);

  const agreed = run(); await Promise.resolve(); consent.answer(true); await agreed; await run();
  expect(send).toHaveBeenCalledTimes(2); expect(show.mock.calls).toEqual([[true], [false], [true], [false]]);
  expect(store.get(AI_CONSENT_KEY)).toBe('anthropic');

  consent.forget(); expect(store.size).toBe(0);
  void run(); await Promise.resolve(); expect(show).toHaveBeenLastCalledWith(true); expect(send).toHaveBeenCalledTimes(2);
});

it('asks again when the stored agreement names another provider', async () => {
  store.set(AI_CONSENT_KEY, 'other');
  const show = vi.fn(); void createAiConsent(show).ask();
  expect(show).toHaveBeenCalledWith(true);
});

const grant = (repositoryId: number, analysisEnabled = true) => ({ installationId: 42, repositoryId, repositoryFullName: `o/r${repositoryId}`, enabled: true, analysisEnabled, saveReportsEnabled: true, commentEnabled: false });
function account(repositories: unknown[], patchOk = () => true) {
  return vi.fn(async (path: string, init: RequestInit = {}) => {
    void path;
    return init.method === 'PATCH' ? Response.json({}, { status: patchOk() ? 200 : 503 }) : Response.json({ repositories });
  });
}
const sentPatches = (send: ReturnType<typeof account>) => send.mock.calls.filter(([, init]) => init?.method === 'PATCH').map(([path, init]) => [path, JSON.parse(String(init!.body))]);

it('asks an account whose automatic analysis is already on, and turns only that off when refused', async () => {
  const show = vi.fn(), consent = createAiConsent(show), send = account([grant(1), grant(2, false), grant(3)]);
  const result = settleAutomaticAnalysis(send, consent, () => true);
  await vi.waitFor(() => expect(show).toHaveBeenCalledWith(true));
  expect(sentPatches(send)).toEqual([]);
  consent.answer(false);
  expect(await result).toBe('turned-off');
  expect(sentPatches(send)).toEqual([1, 3].map(repositoryId => ['/api/tenants/repositories', { installationId: 42, repositoryId, settings: { analysisEnabled: false } }]));
  expect(store.size).toBe(0);
});

it('changes nothing when the user agrees, has agreed before, or has no automatic analysis', async () => {
  const show = vi.fn(), consent = createAiConsent(show), off = account([grant(1, false)]);
  expect(await settleAutomaticAnalysis(off, consent, () => true)).toBe('none'); expect(show).not.toHaveBeenCalled();
  const send = account([grant(1)]), asked = settleAutomaticAnalysis(send, consent, () => true);
  await vi.waitFor(() => expect(show).toHaveBeenCalledWith(true)); consent.answer(true);
  expect(await asked).toBe('agreed'); expect(sentPatches(send)).toEqual([]);
  expect(await settleAutomaticAnalysis(send, consent, () => true)).toBe('agreed'); expect(send).toHaveBeenCalledTimes(1);
});

it('does not take sign-out as a refusal, and reports a repository that could not be turned off', async () => {
  const show = vi.fn(), consent = createAiConsent(show), send = account([grant(1)], () => false);
  let signedIn = true;
  const left = settleAutomaticAnalysis(send, consent, () => signedIn);
  await vi.waitFor(() => expect(show).toHaveBeenCalledWith(true)); signedIn = false; consent.forget();
  expect(await left).toBe('stopped'); expect(sentPatches(send)).toEqual([]);
  show.mockClear();
  const refused = settleAutomaticAnalysis(send, consent, () => true);
  await vi.waitFor(() => expect(show).toHaveBeenCalledWith(true)); consent.answer(false);
  expect(await refused).toBe('failed');
});
