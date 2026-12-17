import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { App as NativeApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { BackButton } from '../../src/components/BackButton';
import { readAppLanguage } from '../../src/lib/app-language';
import { MobileApp } from './MobileApp';
import { WorkspaceSignIn } from '../../src/components/WorkspaceSignIn';
import { StoreReviewDemo } from '../../src/components/StoreReviewDemo';
import { storeReviewSampleLocale } from '../../src/lib/store-review-demo';
import { PrivacyPolicy } from '../../src/components/PrivacyPolicy';
import { TermsOfService } from '../../src/components/TermsOfService';
import AccountDeletionPanel from '../../src/components/AccountDeletionPanel';
import { nativeSessionStore } from './session-store';

type Screen = 'welcome' | 'workspace' | 'demo' | 'privacy' | 'terms' | 'deletion';
/** A review build can open its sample without ever mounting the native auth/push shell. */
export function MobileEntry({ apiOrigin, reviewDemoEnabled = false, publicUrls }: { apiOrigin: string; reviewDemoEnabled?: boolean; publicUrls?: { privacy: string; deletion: string } }) {
  const [screen, setScreenState] = useState<Screen>(reviewDemoEnabled ? 'welcome' : 'workspace');
  // Read by the stored-session check, which must see a choice made before React re-renders.
  const current = useRef(screen);
  // The workspace stays mounted while a public page covers it: leaving keeps its scroll, returning restores it,
  // and every other screen opens at the top instead of at the workspace's drag position.
  const workspaceScroll = useRef(0);
  const setScreen = (next: Screen) => {
    const previous = current.current;
    current.current = next; setScreenState(next);
    if (previous === next || typeof window === 'undefined') return;
    if (previous === 'workspace') workspaceScroll.current = window.scrollY;
    const top = next === 'workspace' ? workspaceScroll.current : 0;
    if (next !== 'workspace') window.scrollTo(0, 0);
    // After React has swapped the screens, so the restored offset fits the workspace's height.
    window.requestAnimationFrame(() => window.scrollTo(0, top));
  };
  const [started, setStarted] = useState(!reviewDemoEnabled);
  const [returnTo, setReturnTo] = useState<Screen>('welcome');
  const [termsReturn, setTermsReturn] = useState<Screen>('welcome');
  const [deletionReturn, setDeletionReturn] = useState<Screen>('welcome');
  const [deletionRequest, setDeletionRequest] = useState(0);
  // Privacy and terms show one language at a time, starting in the app language.
  const [documentLanguage, setDocumentLanguage] = useState<'ko' | 'en'>(readAppLanguage());
  const switchDocumentLanguage = (next: 'ko' | 'en') => { setDocumentLanguage(next); if (typeof window !== 'undefined') window.scrollTo(0, 0); };
  // A device that kept its sign-in skips the welcome choice; MobileApp then restores without a browser.
  useEffect(() => {
    if (!reviewDemoEnabled) return;
    let live = true;
    void nativeSessionStore().load(apiOrigin).then(token => { if (live && token && current.current === 'welcome') { setStarted(true); setScreen('workspace'); } }, () => undefined);
    return () => { live = false; };
  }, []);
  // Hardware Back and the edge-swipe gesture: each public screen returns to where it was opened from.
  // The workspace's own layers are handled by MobileApp; only the first screen may close the app.
  const back = useRef(() => {});
  back.current = () => {
    const now = current.current;
    if (now === 'privacy') setScreen(returnTo);
    else if (now === 'terms') setScreen(termsReturn);
    else if (now === 'deletion') setScreen(deletionReturn);
    else if (now === 'demo') setScreen('welcome');
    else if (now === 'welcome' && Capacitor.getPlatform() === 'android') void NativeApp.exitApp();
  };
  useEffect(() => {
    let disposed = false, listener: { remove(): Promise<void> } | undefined;
    void NativeApp.addListener('backButton', () => back.current()).then(handle => { if (disposed) void handle.remove(); else listener = handle; }, () => undefined);
    return () => { disposed = true; void listener?.remove(); };
  }, []);
  const privacy = (from: Screen) => { setReturnTo(from); setScreen('privacy'); };
  const terms = (from: Screen) => { setTermsReturn(from); setScreen('terms'); };
  function openPublicLink(event: MouseEvent<HTMLDivElement>) {
    if (screen === 'workspace') return;
    const href = (event.target as HTMLElement).closest('a')?.getAttribute('href');
    const publicPath = href?.startsWith('/') ? href : href?.startsWith(`${apiOrigin}/`) ? href.slice(apiOrigin.length) : '';
    if (publicPath === '/privacy') { event.preventDefault(); privacy(screen); }
    if (publicPath === '/terms') { event.preventDefault(); terms(screen); }
    if (publicPath === '/account/delete') {
      event.preventDefault();
      if (started) { setDeletionRequest(deletionRequest + 1); setScreen('workspace'); }
      else { setDeletionReturn(screen); setScreen('deletion'); }
    }
  }
  return <div onClickCapture={openPublicLink}>
    {started ? <div hidden={screen !== 'workspace'}><MobileApp apiOrigin={apiOrigin} backActive={screen === 'workspace'} autoSignIn={reviewDemoEnabled} openDeletion={deletionRequest} onPrivacy={() => privacy('workspace')} onTerms={() => terms('workspace')} /></div> : null}
    {screen === 'welcome' ? <div className="native-shell"><WorkspaceSignIn language={readAppLanguage()} message="" onSignIn={async () => { setStarted(true); setScreen('workspace'); }} onReviewDemo={reviewDemoEnabled ? () => setScreen('demo') : undefined} onPrivacy={() => privacy('welcome')} publicOrigin={apiOrigin} /></div> : null}
    {screen === 'demo' && reviewDemoEnabled && !started ? <div className="native-shell"><StoreReviewDemo locale={storeReviewSampleLocale(typeof navigator === 'undefined' ? undefined : navigator.language)} onExit={() => setScreen('welcome')} onPrivacy={() => privacy('demo')} /></div> : null}
    {screen === 'privacy' ? <div className="native-shell"><PrivacyPolicy publicOrigin={apiOrigin} publicUrls={publicUrls} language={documentLanguage} onLanguage={switchDocumentLanguage} onBack={() => setScreen(returnTo)} /></div> : null}
    {screen === 'terms' ? <div className="native-shell"><TermsOfService publicOrigin={apiOrigin} publicUrls={publicUrls} language={documentLanguage} onLanguage={switchDocumentLanguage} onBack={() => setScreen(termsReturn)} /></div> : null}
    {screen === 'deletion' ? <div className="native-shell"><nav className="native-navigation"><BackButton onClick={() => setScreen(deletionReturn)} /></nav><AccountDeletionPanel language={readAppLanguage()} request={async () => ({ status: 'unauthorized' })} signIn={async () => { setStarted(true); setScreen('workspace'); }} /></div> : null}
  </div>;
}
