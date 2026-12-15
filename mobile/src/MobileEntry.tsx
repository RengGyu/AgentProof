import { useState, type MouseEvent } from 'react';
import { MobileApp } from './MobileApp';
import { WorkspaceSignIn } from '../../src/components/WorkspaceSignIn';
import { StoreReviewDemo } from '../../src/components/StoreReviewDemo';
import { storeReviewSampleLocale } from '../../src/lib/store-review-demo';
import { PrivacyPolicy } from '../../src/components/PrivacyPolicy';
import AccountDeletionPanel from '../../src/components/AccountDeletionPanel';

type Screen = 'welcome' | 'workspace' | 'demo' | 'privacy' | 'deletion';
/** A review build can open its sample without ever mounting the native auth/push shell. */
export function MobileEntry({ apiOrigin, reviewDemoEnabled = false, publicUrls }: { apiOrigin: string; reviewDemoEnabled?: boolean; publicUrls?: { privacy: string; deletion: string } }) {
  const [screen, setScreen] = useState<Screen>(reviewDemoEnabled ? 'welcome' : 'workspace');
  const [started, setStarted] = useState(!reviewDemoEnabled);
  const [returnTo, setReturnTo] = useState<Screen>('welcome');
  const [deletionReturn, setDeletionReturn] = useState<Screen>('welcome');
  const [deletionRequest, setDeletionRequest] = useState(0);
  const privacy = (from: Screen) => { setReturnTo(from); setScreen('privacy'); };
  function openPublicLink(event: MouseEvent<HTMLDivElement>) {
    if (screen === 'workspace') return;
    const href = (event.target as HTMLElement).closest('a')?.getAttribute('href');
    const publicPath = href?.startsWith('/') ? href : href?.startsWith(`${apiOrigin}/`) ? href.slice(apiOrigin.length) : '';
    if (publicPath === '/privacy') { event.preventDefault(); privacy(screen); }
    if (publicPath === '/account/delete') {
      event.preventDefault();
      if (started) { setDeletionRequest(deletionRequest + 1); setScreen('workspace'); }
      else { setDeletionReturn(screen); setScreen('deletion'); }
    }
  }
  return <div onClickCapture={openPublicLink}>
    {started ? <div hidden={screen !== 'workspace'}><MobileApp apiOrigin={apiOrigin} autoSignIn={reviewDemoEnabled} openDeletion={deletionRequest} onPrivacy={() => privacy('workspace')} /></div> : null}
    {screen === 'welcome' ? <div className="native-shell"><WorkspaceSignIn message="" onSignIn={async () => { setStarted(true); setScreen('workspace'); }} onReviewDemo={reviewDemoEnabled ? () => setScreen('demo') : undefined} onPrivacy={() => privacy('welcome')} publicOrigin={apiOrigin} /></div> : null}
    {screen === 'demo' && reviewDemoEnabled && !started ? <div className="native-shell"><StoreReviewDemo locale={storeReviewSampleLocale(typeof navigator === 'undefined' ? undefined : navigator.language)} onExit={() => setScreen('welcome')} onPrivacy={() => privacy('demo')} /></div> : null}
    {screen === 'privacy' ? <div className="native-shell"><PrivacyPolicy publicOrigin={apiOrigin} publicUrls={publicUrls} onBack={() => setScreen(returnTo)} /></div> : null}
    {screen === 'deletion' ? <div className="native-shell"><nav className="native-navigation"><button className="dashboard-secondary-action" onClick={() => setScreen(deletionReturn)}>Back</button></nav><AccountDeletionPanel request={async () => ({ status: 'unauthorized' })} signIn={async () => { setStarted(true); setScreen('workspace'); }} /></div> : null}
  </div>;
}
