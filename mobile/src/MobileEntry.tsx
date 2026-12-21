import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { App as NativeApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { BackButton } from '../../src/components/BackButton';
import { onAppLanguageChange, readAppLanguage, type AppLanguage } from '../../src/lib/app-language';
import { MobileApp } from './MobileApp';
import { WorkspaceSignIn } from '../../src/components/WorkspaceSignIn';
import { StoreReviewDemo } from '../../src/components/StoreReviewDemo';
import { storeReviewSampleLocale } from '../../src/lib/store-review-demo';
import { PrivacyPolicy } from '../../src/components/PrivacyPolicy';
import { TermsOfService } from '../../src/components/TermsOfService';
import AccountDeletionPanel from '../../src/components/AccountDeletionPanel';
import { nativeSessionStore } from './session-store';
import { closeScreen, openScreen, topScreen } from './back-stack';
import { listenEdgeSwipeBack } from './edge-swipe';

type Screen = 'welcome' | 'workspace' | 'demo' | 'privacy' | 'terms' | 'deletion';
/** Shell copy in the app language (src/lib/app-language). */
const COPY = { en: { back: 'Back' }, ko: { back: '뒤로' } } as const;
/** A review build can open its sample without ever mounting the native auth/push shell. */
export function MobileEntry({ apiOrigin, reviewDemoEnabled = false, publicUrls }: { apiOrigin: string; reviewDemoEnabled?: boolean; publicUrls?: { privacy: string; deletion: string } }) {
  const root: Screen = reviewDemoEnabled ? 'welcome' : 'workspace';
  // The screen history: Back closes the top entry, and only the root (welcome, or the workspace once started) exits.
  const [stack, setStackState] = useState<Screen[]>([root]);
  // Read by the stored-session check and the Back listener, which must see a choice made before React re-renders.
  const history = useRef<Screen[]>(stack);
  const screen = topScreen(stack);
  // The workspace stays mounted while a public page covers it: leaving keeps its scroll, returning restores it,
  // and every other screen opens at the top instead of at the workspace's drag position.
  const workspaceScroll = useRef(0);
  const setStack = (next: Screen[]) => {
    const previous = topScreen(history.current), now = topScreen(next);
    history.current = next; setStackState(next);
    if (previous === now || typeof window === 'undefined') return;
    if (previous === 'workspace') workspaceScroll.current = window.scrollY;
    const top = now === 'workspace' ? workspaceScroll.current : 0;
    if (now !== 'workspace') window.scrollTo(0, 0);
    // After React has swapped the screens, so the restored offset fits the workspace's height.
    window.requestAnimationFrame(() => window.scrollTo(0, top));
  };
  /** Opens a screen on top of the history; a screen already in it is returned to instead. */
  const open = (next: Screen) => setStack(openScreen(history.current, next));
  /** Entering the workspace starts a new history: the welcome choice is behind it, not under it. */
  const enterWorkspace = () => { setStarted(true); setStack(['workspace']); };
  const [started, setStarted] = useState(!reviewDemoEnabled);
  // The welcome screen's demo choice: the workspace then opens on sample data instead of signing in.
  const [demoChosen, setDemoChosen] = useState(false);
  const [deletionRequest, setDeletionRequest] = useState(0);
  // The shell and its documents follow the app language as it changes.
  const [language, setLanguage] = useState<AppLanguage>(readAppLanguage());
  // Privacy and terms show one language at a time, starting in the app language.
  const [documentLanguage, setDocumentLanguage] = useState<AppLanguage>(language);
  useEffect(() => onAppLanguageChange(next => { setLanguage(next); setDocumentLanguage(next); }), []);
  const switchDocumentLanguage = (next: AppLanguage) => { setDocumentLanguage(next); if (typeof window !== 'undefined') window.scrollTo(0, 0); };
  // A device that kept its sign-in skips the welcome choice; MobileApp then restores without a browser.
  useEffect(() => {
    if (!reviewDemoEnabled) return;
    let live = true;
    void nativeSessionStore().load(apiOrigin).then(token => { if (live && token && topScreen(history.current) === 'welcome') enterWorkspace(); }, () => undefined);
    return () => { live = false; };
  }, []);
  // The one listener for hardware Back and the edge-swipe gesture. The workspace closes its own layers first
  // (through registerBack); every other screen returns to the one under it; only the root may close the app.
  const workspaceBack = useRef<(() => boolean) | null>(null);
  const registerWorkspaceBack = useRef((handler: () => boolean) => { workspaceBack.current = handler; return () => { if (workspaceBack.current === handler) workspaceBack.current = null; }; });
  const back = useRef(() => {});
  back.current = () => {
    const now = topScreen(history.current);
    if (now === 'workspace' && workspaceBack.current?.()) return;
    if (history.current.length > 1) { setStack(closeScreen(history.current)); return; }
    if (Capacitor.getPlatform() === 'android') void NativeApp.exitApp();
  };
  useEffect(() => {
    let disposed = false, listener: { remove(): Promise<void> } | undefined;
    void NativeApp.addListener('backButton', () => back.current()).then(handle => { if (disposed) void handle.remove(); else listener = handle; }, () => undefined);
    const stopSwipe = Capacitor.getPlatform() === 'ios' ? listenEdgeSwipeBack(() => back.current()) : undefined;
    return () => { disposed = true; void listener?.remove(); stopSwipe?.(); };
  }, []);
  /** An on-screen back arrow does what Back does on that screen. */
  const goBack = () => setStack(closeScreen(history.current));
  function openPublicLink(event: MouseEvent<HTMLDivElement>) {
    if (screen === 'workspace') return;
    const href = (event.target as HTMLElement).closest('a')?.getAttribute('href');
    const publicPath = href?.startsWith('/') ? href : href?.startsWith(`${apiOrigin}/`) ? href.slice(apiOrigin.length) : '';
    if (publicPath === '/privacy') { event.preventDefault(); open('privacy'); }
    if (publicPath === '/terms') { event.preventDefault(); open('terms'); }
    if (publicPath === '/account/delete') {
      event.preventDefault();
      if (started) { setDeletionRequest(deletionRequest + 1); open('workspace'); }
      else open('deletion');
    }
  }
  return <div onClickCapture={openPublicLink}>
    {started ? <div hidden={screen !== 'workspace'}><MobileApp apiOrigin={apiOrigin} backActive={screen === 'workspace'} registerBack={registerWorkspaceBack.current} autoSignIn={reviewDemoEnabled} startDemo={demoChosen} openDeletion={deletionRequest} onPrivacy={() => open('privacy')} onTerms={() => open('terms')} /></div> : null}
    {screen === 'welcome' ? <div className="native-shell"><WorkspaceSignIn language={language} message="" onSignIn={async () => enterWorkspace()} onTryDemo={() => { setDemoChosen(true); enterWorkspace(); }} onReviewDemo={reviewDemoEnabled ? () => open('demo') : undefined} onPrivacy={() => open('privacy')} publicOrigin={apiOrigin} /></div> : null}
    {screen === 'demo' && reviewDemoEnabled && !started ? <div className="native-shell"><StoreReviewDemo locale={storeReviewSampleLocale(typeof navigator === 'undefined' ? undefined : navigator.language)} onExit={() => open('welcome')} onPrivacy={() => open('privacy')} /></div> : null}
    {screen === 'privacy' ? <div className="native-shell"><PrivacyPolicy publicOrigin={apiOrigin} publicUrls={publicUrls} language={documentLanguage} onLanguage={switchDocumentLanguage} onBack={goBack} /></div> : null}
    {screen === 'terms' ? <div className="native-shell"><TermsOfService publicOrigin={apiOrigin} publicUrls={publicUrls} language={documentLanguage} onLanguage={switchDocumentLanguage} onBack={goBack} /></div> : null}
    {screen === 'deletion' ? <div className="native-shell"><nav className="native-navigation"><BackButton label={COPY[language].back} onClick={goBack} /></nav><AccountDeletionPanel language={language} request={async () => ({ status: 'unauthorized' })} signIn={async () => enterWorkspace()} /></div> : null}
  </div>;
}
