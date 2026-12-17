import { useCallback, useEffect, useRef, useState, type MouseEvent } from 'react';
import { App as NativeApp } from '@capacitor/app';
import { Browser } from '@capacitor/browser';
import { CapacitorHttp, Capacitor, registerPlugin } from '@capacitor/core';
import { PushNotifications } from '@capacitor/push-notifications';
import { createPushRegistration, pushDeviceId, reportFromPush, type PushState } from './push';
import { PublicGitHubDashboard, WorkspaceSignIn } from '../../src/components/PublicGitHubDashboard';
import { AnalyzeWorkspace } from '../../src/components/AnalyzeWorkspace';
import AccountDeletionPanel, { parseDeletionResult } from '../../src/components/AccountDeletionPanel';
import { createLoginAttempt } from './auth-flow';
import { createNativeWorkspaceClient } from './workspace-client';
import { PrivacyPolicy } from '../../src/components/PrivacyPolicy';
import { BackButton } from '../../src/components/BackButton';
import { nativeSessionStore } from './session-store';

const DeviceNotifications=registerPlugin<{displayAllowed():Promise<{allowed:boolean}>}>('DeviceNotifications');
type Client = ReturnType<typeof createNativeWorkspaceClient>;
function base64url(bytes: Uint8Array) { return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }

/** Hardware Back leaves the innermost open layer first, each through that layer's own control:
 *  an open menu, the code view, the private-analysis choice, the Inbox screen, Settings, then the report. */
export const NATIVE_BACK_TARGETS=['details[data-menu][open] > summary','.report-code-close','.analysis-choice-actions > .dashboard-text-action:not(:disabled)','.inbox-back','.dashboard-inbox-action[aria-expanded="true"]','.settings-back','[data-report-action="back"]'];
const SIGN_IN_RETURN_GRACE_MS = 1500;

export function MobileApp({ apiOrigin, autoSignIn = false, openDeletion = 0, onPrivacy, onTerms, backActive = true }: { apiOrigin: string; autoSignIn?: boolean; openDeletion?: number; onPrivacy?: () => void; onTerms?: () => void; backActive?: boolean }) {
  const [client, setClient] = useState<Client | null>(null);
  const [path, setPath] = useState('/dashboard');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [checking, setChecking] = useState(false);
  const [deletionPending, setDeletionPending] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const session = useRef<Client | null>(null);
  const push = useRef<ReturnType<typeof createPushRegistration>|null>(null);
  const [pushState,setPushState]=useState<PushState>('unsupported');
  const [pushPending,setPushPending]=useState(false);
  const [notificationReport,setNotificationReport]=useState<string|undefined>();
  const route=useRef(path);route.current=path;
  const epoch = useRef(0);
  const login = useRef(createLoginAttempt());
  const [publicPage, setPublicPage] = useState<'privacy' | 'deletion' | null>(null);
  const publicOpen=useRef(publicPage);publicOpen.current=publicPage;
  const [restoring, setRestoring] = useState(true);
  // False while MobileEntry shows a public page over this (hidden) workspace: that page owns Back.
  const backOwned = useRef(backActive); backOwned.current = backActive;

  const clearLocal = useCallback(() => {
    epoch.current++;
    session.current?.close(); session.current = null;
    login.current.finish();
    // Sign-out, expiry and completed deletion all end here: the stored bearer goes with them.
    void nativeSessionStore().erase();
    setClient(null); setNotificationReport(undefined); setPath('/dashboard'); setChecking(false); setDeletionPending(false); setBusy(false);
  }, []);
  const completed = useCallback(() => { clearLocal(); setMessage('Your DiffEvidence account and associated live data have been deleted.'); }, [clearLocal]);

  async function signIn() {
    if (!apiOrigin.startsWith('https://')) { setMessage('A secure DiffEvidence server address is required.'); return; }
    if (!login.current.begin()) return;
    setBusy(true); setMessage('');
    const attemptEpoch = epoch.current;
    try {
      const verifier = base64url(crypto.getRandomValues(new Uint8Array(48)));
      const challenge = base64url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))));
      if (attemptEpoch !== epoch.current) return;
      login.current.setVerifier(verifier);
      await Browser.open({ url: `${apiOrigin}/api/mobile/auth/start?challenge=${challenge}` });
    } catch { if (attemptEpoch === epoch.current) { login.current.finish(); setBusy(false); setMessage('Could not open GitHub sign-in.'); } }
  }

  const checkDeletion = useCallback(async (active: Client) => {
    setChecking(true);
    try {
      const response = await active.runtime.request('/api/mobile/account/deletion');
      if (session.current !== active) return;
      const result = parseDeletionResult(await response.json());
      if (result.status === 'completed') { completed(); return; }
      if (result.status === 'pending') { setDeletionPending(true); setPath('/account/delete'); }
      if (!response.ok || result.status === 'unavailable' || result.status === 'unauthorized') {
        setMessage('Account status could not be verified. Try again.');
        return;
      }
      setChecking(false);
    } catch { if (session.current === active) setMessage('Account status could not be verified. Try again.'); }
  }, [completed]);

  function startSession(token: string) {
    session.current?.close();
    const next = createNativeWorkspaceClient({
      origin: apiOrigin, token,
      send: options => CapacitorHttp.request(options),
      navigate: destination => setPath(destination),
      onClose:()=>{push.current?.dispose();push.current=null;setPushState('unsupported');setPushPending(false);},
      onExpired: reason => { clearLocal(); setMessage(reason === 'logout' ? 'Signed out on this device.' : 'You were signed out. Sign in to continue.'); }
    });
    next.runtime.signIn = signIn;
    next.runtime.connectRepository = async () => {
      setMessage('Repository setup opens in your browser. Use the same GitHub account, then return here and refresh.');
      await Browser.open({ url: `${apiOrigin}/dashboard` });
    };
    session.current = next;
    setClient(next); setPath('/dashboard'); setMessage('');
    void checkDeletion(next);
  }

  useEffect(() => {
    let disposed = false;
    const listeners: Array<{ remove(): Promise<void> }> = [];
    const keep = (listener: { remove(): Promise<void> }) => { if (disposed) void listener.remove(); else listeners.push(listener); };
    void NativeApp.addListener('appUrlOpen', async ({ url }) => {
      const decision = login.current.callback(url);
      if (decision.kind === 'ignored') return;
      const attemptEpoch = epoch.current;
      await Browser.close().catch(() => undefined);
      if (decision.kind === 'cancelled') { setBusy(false); setMessage('Sign-in was not completed.'); return; }
      try {
        const response = await CapacitorHttp.post({ url: `${apiOrigin}/api/mobile/auth/exchange`, headers: { 'Content-Type': 'application/json' }, data: { code: decision.code, verifier: decision.verifier }, connectTimeout: 10000, readTimeout: 20000 });
        if (disposed || epoch.current !== attemptEpoch) return;
        const value = response.data as { token?: unknown };
        if (response.status !== 200 || typeof value.token !== 'string' || !/^apm_[A-Za-z0-9_-]{43}$/.test(value.token)) throw new Error('Sign-in could not be completed.');
        startSession(value.token);
        void nativeSessionStore().save(apiOrigin, value.token);
      } catch { if (!disposed && epoch.current === attemptEpoch) setMessage('Sign-in could not be completed.'); }
      finally { if (!disposed && epoch.current === attemptEpoch) { login.current.finish(); setBusy(false); } }
    }).then(keep);
    if(Capacitor.getPlatform()!=='web')void PushNotifications.addListener('pushNotificationActionPerformed', action => {
      const report=reportFromPush(action.notification.data);
      if(!disposed&&(report||action.notification.data?.eventKind==='analysis_failed')){setNotificationReport(report??undefined);setPath('/dashboard');void PushNotifications.removeDeliveredNotifications({notifications:[action.notification]}).catch(()=>{});}
    }).then(keep);
    void NativeApp.addListener('appStateChange', ({isActive})=>{
      if(isActive){session.current?.resume();void push.current?.resume();}
    }).then(keep);
    void NativeApp.addListener('backButton',()=>{
      if(!backOwned.current)return;
      // The bundled privacy / deletion pages sit above every other screen: back closes them first.
      if(publicOpen.current){setPublicPage(null);return;}
      const back=NATIVE_BACK_TARGETS.map(selector=>document.querySelector<HTMLElement>(selector)).find(Boolean);
      if(back){back.click();return;}
      if(route.current!=='/dashboard'){setPath('/dashboard');return;}
      if(Capacitor.getPlatform()==='android')void NativeApp.exitApp();
    }).then(keep);
    void Browser.addListener('browserFinished', () => {
      // Android can report the Custom Tab closed a few ms before the sign-in link arrives (GitHub already approved),
      // so give that link a moment before treating the close as a cancelled sign-in.
      if (login.current.active()) setTimeout(() => { if (!disposed && login.current.browserFinished()) setBusy(false); }, SIGN_IN_RETURN_GRACE_MS);
      if (session.current) setRefresh(value => value + 1);
    }).then(keep);
    return () => { disposed = true; epoch.current++; session.current?.close(); login.current.finish(); for (const listener of listeners) void listener.remove(); };
  }, [apiOrigin]);

  useEffect(()=>{
    if(!client)return;
    const platform=Capacitor.getPlatform();if(platform!=='ios'&&platform!=='android')return;
    const registration=createPushRegistration({plugin:PushNotifications,runtime:client.runtime,platform,deviceId:pushDeviceId(localStorage),onState:setPushState,...(platform==='android'?{canDisplay:async()=> (await DeviceNotifications.displayAllowed()).allowed}:{})});
    push.current=registration;void registration.resume();
    return ()=>{registration.dispose();if(push.current===registration)push.current=null;};
  },[client]);

  // A stored sign-in is checked by the server like any request: an expired or revoked bearer
  // gets 401, which clears it and returns to sign-in. Auto sign-in runs only without one.
  useEffect(() => {
    let live = true;
    const attemptEpoch = epoch.current;
    void nativeSessionStore().load(apiOrigin).catch(() => null).then(token => {
      if (!live) return;
      setRestoring(false);
      if (attemptEpoch !== epoch.current || session.current || login.current.active()) return;
      if (token) { try { startSession(token); return; } catch { void nativeSessionStore().erase(); } }
      if (autoSignIn) void signIn();
    });
    return () => { live = false; };
  }, []);
  useEffect(() => {
    if (!openDeletion) return;
    if (client) { setPublicPage(null); setPath('/account/delete'); }
    else setPublicPage('deletion');
  }, [openDeletion]);

  const deletionRequest = useCallback(async (remove: boolean) => {
    if (!client) return { status: 'unauthorized' as const };
    const response = await client.runtime.request('/api/mobile/account/deletion', { method: remove ? 'POST' : 'GET', ...(remove ? { body: JSON.stringify({ confirmation: 'DELETE' }) } : {}) });
    const result = parseDeletionResult(await response.json());
    if (session.current === client && result.status === 'pending') { setDeletionPending(true); setPath('/account/delete'); }
    return result;
  }, [client]);

  function openLink(event: MouseEvent<HTMLDivElement>) {
    const anchor = (event.target as HTMLElement).closest('a');
    const href = anchor?.getAttribute('href');
    if (!href || href.startsWith('#')) return;
    event.preventDefault();
    const url = new URL(href, apiOrigin);
    if (url.origin === apiOrigin && url.pathname === '/privacy') { if (onPrivacy) onPrivacy(); else setPublicPage('privacy'); return; }
    // The terms render inside the app: a browser tab here led on to the whole web site.
    if (url.origin === apiOrigin && url.pathname === '/terms' && onTerms) { onTerms(); return; }
    if (url.origin === apiOrigin && url.pathname === '/account/delete' && !client) { setPublicPage('deletion'); return; }
    if (url.origin === apiOrigin && ['/', '/dashboard', '/analyze', '/account/delete'].includes(url.pathname)) {
      if (!deletionPending) setPath(url.pathname === '/' ? '/dashboard' : `${url.pathname}${url.search}`);
    } else if (url.protocol === 'https:') void Browser.open({ url: url.toString() }).catch(() => setMessage('Could not open the link.'));
  }
  const analyzing = path.split('?')[0] === '/analyze';
  return <div className="native-shell" onClickCapture={openLink}>
    {publicPage ? <>{publicPage === 'privacy' ? <PrivacyPolicy publicOrigin={apiOrigin} onBack={() => setPublicPage(null)} /> : <><nav className="native-navigation"><BackButton label="Back to sign in" onClick={() => setPublicPage(null)} /></nav><AccountDeletionPanel request={async () => ({ status: 'unauthorized' })} signIn={async () => { setPublicPage(null); await signIn(); }} /></>}</> : <>
    {client&&!checking&&!deletionPending&&pushState!=='unsupported'&&<section className="native-push-settings" aria-label="Device notifications">
      <span>Report notifications · {pushState==='on'?'On':pushState==='denied'?'Off in system settings':pushState==='unavailable'?'Could not update. Try again.':'Off'}</span>
      <button className="dashboard-secondary-action" disabled={pushPending} onClick={()=>{if(pushPending)return;const active=session.current;setPushPending(true);void (pushState==='on'?push.current?.disable():push.current?.enable())?.finally(()=>{if(session.current===active)setPushPending(false);});}}>{pushState==='on'?'Turn off':'Enable notifications'}</button>
    </section>}
    {message && <div className="native-message">
      <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><path d="M12 8v4M12 16h.01"/></svg>
      <span role="status">{message}</span>
      <button type="button" aria-label="Dismiss notice" onClick={() => setMessage('')}>×</button>
    </div>}
    {!client && restoring ? <section className="github-dashboard github-session-loading"><p role="status">Checking sign-in…</p></section> : !client ? <WorkspaceSignIn message="" onSignIn={signIn} pending={busy} onPrivacy={onPrivacy ?? (() => setPublicPage('privacy'))} /> : checking ? <section className="github-dashboard github-session-loading"><p role="status">Checking account…</p>{message && <button className="dashboard-secondary-action" onClick={() => void checkDeletion(client)}>Try again</button>}<button className="dashboard-secondary-action" onClick={() => void client.runtime.request('/api/tenants/auth/session', { method: 'DELETE' }).catch(() => undefined)}>Log out</button></section> : path === '/account/delete' ? <>
      <nav className="native-navigation">{!deletionPending && <BackButton label="Back to workspace" onClick={() => setPath('/dashboard')} />}<button className="dashboard-secondary-action" onClick={() => void client.runtime.request('/api/tenants/auth/session', { method: 'DELETE' }).catch(() => undefined)}>Log out</button></nav>
      <AccountDeletionPanel request={deletionRequest} signIn={signIn} onCompleted={completed} />
    </> : analyzing ? <>
      <nav className="native-navigation"><BackButton label="Back to workspace" onClick={() => setPath('/dashboard')} /></nav>
      <AnalyzeWorkspace key={path} runtime={client.runtime} launchNonce={new URLSearchParams(path.split('?')[1]).get('launch') ?? undefined} />
    </> : <PublicGitHubDashboard key={refresh} runtime={client.runtime} initialReportId={notificationReport} />}
    </>}
  </div>;
}
