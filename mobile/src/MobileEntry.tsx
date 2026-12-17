import { useEffect, useRef, useState, type MouseEvent } from 'react';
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
  const setScreen = (next: Screen) => { current.current = next; setScreenState(next); };
  const [started, setStarted] = useState(!reviewDemoEnabled);
  const [returnTo, setReturnTo] = useState<Screen>('welcome');
  const [termsReturn, setTermsReturn] = useState<Screen>('welcome');
  const [deletionReturn, setDeletionReturn] = useState<Screen>('welcome');
  const [deletionRequest, setDeletionRequest] = useState(0);
  // A device that kept its sign-in skips the welcome choice; MobileApp then restores without a browser.
  useEffect(() => {
    if (!reviewDemoEnabled) return;
    let live = true;
    void nativeSessionStore().load(apiOrigin).then(token => { if (live && token && current.current === 'welcome') { setStarted(true); setScreen('workspace'); } }, () => undefined);
    return () => { live = false; };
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
    {started ? <div hidden={screen !== 'workspace'}><MobileApp apiOrigin={apiOrigin} autoSignIn={reviewDemoEnabled} openDeletion={deletionRequest} onPrivacy={() => privacy('workspace')} onTerms={() => terms('workspace')} /></div> : null}
    {screen === 'welcome' ? <div className="native-shell"><WorkspaceSignIn message="" onSignIn={async () => { setStarted(true); setScreen('workspace'); }} onReviewDemo={reviewDemoEnabled ? () => setScreen('demo') : undefined} onPrivacy={() => privacy('welcome')} publicOrigin={apiOrigin} /></div> : null}
    {screen === 'demo' && reviewDemoEnabled && !started ? <div className="native-shell"><StoreReviewDemo locale={storeReviewSampleLocale(typeof navigator === 'undefined' ? undefined : navigator.language)} onExit={() => setScreen('welcome')} onPrivacy={() => privacy('demo')} /></div> : null}
    {screen === 'privacy' ? <div className="native-shell"><PrivacyPolicy publicOrigin={apiOrigin} publicUrls={publicUrls} onBack={() => setScreen(returnTo)} /></div> : null}
    {screen === 'terms' ? <div className="native-shell"><TermsOfService publicOrigin={apiOrigin} publicUrls={publicUrls} onBack={() => setScreen(termsReturn)} /></div> : null}
    {screen === 'deletion' ? <div className="native-shell"><nav className="native-navigation"><button className="dashboard-secondary-action" onClick={() => setScreen(deletionReturn)}>Back</button></nav><AccountDeletionPanel request={async () => ({ status: 'unauthorized' })} signIn={async () => { setStarted(true); setScreen('workspace'); }} /></div> : null}
  </div>;
}
