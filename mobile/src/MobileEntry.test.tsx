import { beforeEach, expect, it, vi } from 'vitest';
const hooks = vi.hoisted(() => ({ slots: [] as any[], index: 0, stored: null as string | null }));
vi.mock('react', async original => ({ ...await original<typeof import('react')>(), useState(initial: any) { const i = hooks.index++; if (!(i in hooks.slots)) hooks.slots[i] = initial; return [hooks.slots[i], (v: any) => hooks.slots[i] = v]; }, useRef(initial: any) { const i = hooks.index++; return hooks.slots[i] ??= { current: initial }; }, useEffect(work: any) { const i = hooks.index++; if (!(i in hooks.slots)) { hooks.slots[i] = true; work(); } } }));
vi.mock('./session-store', () => ({ nativeSessionStore: () => ({ load: async () => hooks.stored }) }));
vi.mock('./MobileApp', () => ({ MobileApp: vi.fn(() => null) }));
import { MobileEntry } from './MobileEntry';
import { MobileApp } from './MobileApp';
import { WorkspaceSignIn } from '../../src/components/WorkspaceSignIn';
import { StoreReviewDemo } from '../../src/components/StoreReviewDemo';
import { PrivacyPolicy } from '../../src/components/PrivacyPolicy';
import { TermsOfService } from '../../src/components/TermsOfService';
import AccountDeletionPanel from '../../src/components/AccountDeletionPanel';
function nodes(n: any): any[] { return Array.isArray(n) ? n.flatMap(nodes) : n?.props ? [n, ...nodes(n.props.children)] : []; }
function render(enabled = true) { hooks.index = 0; return MobileEntry({ apiOrigin: 'https://example.invalid', reviewDemoEnabled: enabled }); }
function find(tree: any, type: any) { return nodes(tree).find(n => n.type === type); }
beforeEach(() => { hooks.slots = []; hooks.index = 0; hooks.stored = null; vi.clearAllMocks(); });
it('keeps default native auth behavior and offers no sample when the build flag is off', () => {
  const tree = render(false); expect(find(tree, MobileApp)).toBeDefined(); expect(find(tree, StoreReviewDemo)).toBeUndefined();
});
it('never mounts the bridge/auth/push shell during sample, privacy and pre-login deletion navigation', async () => {
  const fetch = vi.fn(); vi.stubGlobal('fetch', fetch);
  let tree = render(); expect(find(tree, MobileApp)).toBeUndefined();
  find(tree, WorkspaceSignIn).props.onReviewDemo(); tree = render(); expect(find(tree, StoreReviewDemo)).toBeDefined(); expect(find(tree, MobileApp)).toBeUndefined();
  find(tree, StoreReviewDemo).props.onPrivacy(); tree = render(); expect(find(tree, PrivacyPolicy)).toBeDefined();
  tree.props.onClickCapture({ target: { closest: () => ({ getAttribute: () => '/account/delete' }) }, preventDefault: vi.fn() });
  tree = render(); expect(await find(tree, AccountDeletionPanel).props.request()).toEqual({ status: 'unauthorized' });
  expect(find(tree, MobileApp)).toBeUndefined(); expect(fetch).not.toHaveBeenCalled(); vi.unstubAllGlobals();
});
it('mounts native auth only after an explicit sign-in action', async () => {
  const tree = render(); await find(tree, WorkspaceSignIn).props.onSignIn(); const next = render();
  expect(find(next, MobileApp)?.props.autoSignIn).toBe(true);
});

it('routes a privacy deletion link back to an already mounted native session',()=>{
 let tree=render(false);find(tree,MobileApp).props.onPrivacy();tree=render(false);
 tree.props.onClickCapture({target:{closest:()=>({getAttribute:()=>'/account/delete'})},preventDefault:vi.fn()});tree=render(false);
 expect(find(tree,MobileApp).props.openDeletion).toBe(1);expect(find(tree,AccountDeletionPanel)).toBeUndefined();
});

it('resolves absolute public-origin policy/deletion links without leaving the native privacy flow', async () => {
  let tree = render(); find(tree, WorkspaceSignIn).props.onPrivacy(); tree = render();
  expect(find(tree, PrivacyPolicy).props.publicOrigin).toBe('https://example.invalid');
  const preventDefault = vi.fn();
  tree.props.onClickCapture({ target: { closest: () => ({ getAttribute: () => 'https://example.invalid/account/delete' }) }, preventDefault });
  tree = render(); expect(preventDefault).toHaveBeenCalledOnce();
  expect(await find(tree, AccountDeletionPanel).props.request()).toEqual({ status: 'unauthorized' });
  expect(find(tree, MobileApp)).toBeUndefined();
});

it('skips the welcome choice when this device kept its sign-in', async () => {
  hooks.stored = 'apm_' + 'a'.repeat(43);
  render(); await new Promise(r => setTimeout(r, 0)); const tree = render();
  expect(find(tree, MobileApp)?.props.autoSignIn).toBe(true); expect(find(tree, WorkspaceSignIn)).toBeUndefined();
});
it('keeps the welcome choice without a stored sign-in and does not interrupt an opened sample', async () => {
  let tree = render(); await new Promise(r => setTimeout(r, 0)); tree = render();
  expect(find(tree, MobileApp)).toBeUndefined(); expect(find(tree, WorkspaceSignIn)).toBeDefined();
  hooks.slots = []; hooks.stored = 'apm_' + 'a'.repeat(43);
  tree = render(); find(tree, WorkspaceSignIn).props.onReviewDemo(); await new Promise(r => setTimeout(r, 0)); tree = render();
  expect(find(tree, StoreReviewDemo)).toBeDefined(); expect(find(tree, MobileApp)).toBeUndefined();
});
it('opens the terms inside the app from the welcome screen and returns there', () => {
  let tree = render(); expect(find(tree, WorkspaceSignIn).props.publicOrigin).toBe('https://example.invalid');
  const preventDefault = vi.fn();
  tree.props.onClickCapture({ target: { closest: () => ({ getAttribute: () => 'https://example.invalid/terms' }) }, preventDefault });
  tree = render(); expect(preventDefault).toHaveBeenCalledOnce();
  const terms = find(tree, TermsOfService); expect(terms.props.publicOrigin).toBe('https://example.invalid');
  expect(find(tree, WorkspaceSignIn)).toBeUndefined();
  terms.props.onBack(); expect(find(render(), WorkspaceSignIn)).toBeDefined();
});
it('opens the terms from a signed-in session inside the app and returns to the workspace', () => {
  let tree = render(false); find(tree, MobileApp).props.onTerms(); tree = render(false);
  expect(find(tree, TermsOfService)).toBeDefined();
  find(tree, TermsOfService).props.onBack(); tree = render(false);
  expect(find(tree, TermsOfService)).toBeUndefined(); expect(find(tree, MobileApp)).toBeDefined();
});
