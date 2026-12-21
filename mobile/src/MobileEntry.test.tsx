import { beforeEach, expect, it, vi } from 'vitest';
const hooks = vi.hoisted(() => ({ slots: [] as any[], index: 0, stored: null as string | null }));
vi.mock('react', async original => ({ ...await original<typeof import('react')>(), useState(initial: any) { const i = hooks.index++; if (!(i in hooks.slots)) hooks.slots[i] = initial; return [hooks.slots[i], (v: any) => hooks.slots[i] = v]; }, useRef(initial: any) { const i = hooks.index++; return hooks.slots[i] ??= { current: initial }; }, useEffect(work: any) { const i = hooks.index++; if (!(i in hooks.slots)) { hooks.slots[i] = true; work(); } } }));
vi.mock('./session-store', () => ({ nativeSessionStore: () => ({ load: async () => hooks.stored }) }));
vi.mock('./MobileApp', () => ({ MobileApp: vi.fn(() => null) }));
const native = vi.hoisted(() => ({ back: undefined as undefined | (() => void), exitApp: vi.fn(async () => {}) }));
vi.mock('@capacitor/app', () => ({ App: { addListener: async (name: string, callback: () => void) => { if (name === 'backButton') native.back = callback; return { remove: async () => {} }; }, exitApp: native.exitApp } }));
vi.mock('@capacitor/core', () => ({ Capacitor: { getPlatform: () => 'android' } }));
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
const page = { scrollY: 0, scrollTo: vi.fn((_x: number, y: number) => { page.scrollY = y; }), requestAnimationFrame: (work: () => void) => { work(); return 0; } };
beforeEach(() => { hooks.slots = []; hooks.index = 0; hooks.stored = null; native.back = undefined; page.scrollY = 0; vi.clearAllMocks(); vi.stubGlobal('window', page); });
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

it('returns from the privacy and terms pages with the Android back gesture instead of closing the app', async () => {
  let tree = render(false); await Promise.resolve();
  expect(find(tree, MobileApp).props.backActive).toBe(true);
  find(tree, MobileApp).props.onPrivacy(); tree = render(false);
  expect(find(tree, PrivacyPolicy)).toBeDefined();
  // The hidden workspace must not also act on this Back (its listener would exit at the dashboard root).
  expect(find(tree, MobileApp).props.backActive).toBe(false);
  native.back!(); tree = render(false);
  expect(find(tree, PrivacyPolicy)).toBeUndefined(); expect(find(tree, MobileApp).props.backActive).toBe(true);
  find(tree, MobileApp).props.onTerms(); tree = render(false); native.back!(); tree = render(false);
  expect(find(tree, TermsOfService)).toBeUndefined();
  expect(native.exitApp).not.toHaveBeenCalled();
});
it('walks back through public screens to the welcome screen, and only the welcome screen exits', async () => {
  let tree = render(); await Promise.resolve();
  find(tree, WorkspaceSignIn).props.onReviewDemo(); tree = render();
  find(tree, StoreReviewDemo).props.onPrivacy(); tree = render();
  native.back!(); tree = render(); expect(find(tree, StoreReviewDemo)).toBeDefined();
  native.back!(); tree = render(); expect(find(tree, WorkspaceSignIn)).toBeDefined();
  expect(native.exitApp).not.toHaveBeenCalled();
  native.back!(); expect(native.exitApp).toHaveBeenCalledOnce();
});
it('opens the privacy and terms pages at the top and restores the workspace position on return', () => {
  let tree = render(false); page.scrollY = 640;
  find(tree, MobileApp).props.onPrivacy(); tree = render(false);
  expect(page.scrollY).toBe(0);
  find(tree, PrivacyPolicy).props.onBack(); tree = render(false);
  expect(page.scrollY).toBe(640);
  page.scrollY = 300; find(tree, MobileApp).props.onTerms(); tree = render(false);
  expect(page.scrollY).toBe(0);
});
it('goes back through welcome → privacy → terms → privacy to welcome instead of looping between the documents', async () => {
  let tree = render(); await Promise.resolve();
  find(tree, WorkspaceSignIn).props.onPrivacy(); tree = render();
  tree.props.onClickCapture({ target: { closest: () => ({ getAttribute: () => '/terms' }) }, preventDefault: vi.fn() }); tree = render();
  expect(find(tree, TermsOfService)).toBeDefined();
  tree.props.onClickCapture({ target: { closest: () => ({ getAttribute: () => '/privacy' }) }, preventDefault: vi.fn() }); tree = render();
  expect(find(tree, PrivacyPolicy)).toBeDefined();
  native.back!(); tree = render(); expect(find(tree, WorkspaceSignIn)).toBeDefined();
  expect(native.exitApp).not.toHaveBeenCalled();
  native.back!(); expect(native.exitApp).toHaveBeenCalledOnce();
});
it('lets the workspace close its own top layer first and exits only once it is at its root', () => {
  let tree = render(false);
  let open = 2; const handler = vi.fn(() => open-- > 0);
  find(tree, MobileApp).props.registerBack(handler);
  native.back!(); native.back!(); expect(handler).toHaveBeenCalledTimes(2); expect(native.exitApp).not.toHaveBeenCalled();
  native.back!(); expect(native.exitApp).toHaveBeenCalledOnce();
  // A public page over the workspace is closed by Back without asking the hidden workspace.
  find(tree, MobileApp).props.onPrivacy(); tree = render(false); handler.mockClear();
  native.back!(); tree = render(false);
  expect(handler).not.toHaveBeenCalled(); expect(find(tree, PrivacyPolicy)).toBeUndefined(); expect(find(tree, MobileApp).props.backActive).toBe(true);
});
it('follows app-language changes on the welcome screen and in the privacy and terms pages', async () => {
  const target = new EventTarget();
  vi.stubGlobal('addEventListener', target.addEventListener.bind(target));
  vi.stubGlobal('removeEventListener', target.removeEventListener.bind(target));
  vi.stubGlobal('dispatchEvent', target.dispatchEvent.bind(target));
  vi.stubGlobal('navigator', { language: 'en-US' });
  const { storeAppLanguage } = await import('../../src/lib/app-language');
  let tree = render(); expect(find(tree, WorkspaceSignIn).props.language).toBe('en');
  storeAppLanguage('ko'); tree = render();
  expect(find(tree, WorkspaceSignIn).props.language).toBe('ko');
  find(tree, WorkspaceSignIn).props.onPrivacy(); tree = render();
  expect(find(tree, PrivacyPolicy).props.language).toBe('ko');
  storeAppLanguage('en'); tree = render();
  expect(find(tree, PrivacyPolicy).props.language).toBe('en');
  vi.unstubAllGlobals();
});
it('opens the demo from the welcome screen as the workspace, never the store sample', () => {
  let tree = render(); find(tree, WorkspaceSignIn).props.onTryDemo(); tree = render();
  expect(find(tree, MobileApp)?.props.startDemo).toBe(true); expect(find(tree, StoreReviewDemo)).toBeUndefined();
});
