import { useCallback, useEffect, useRef, useState, type MouseEvent } from 'react';
import { App as NativeApp } from '@capacitor/app';
import { Browser } from '@capacitor/browser';
import { CapacitorHttp, Capacitor, registerPlugin } from '@capacitor/core';
import { PushNotifications } from '@capacitor/push-notifications';
import { clearDeliveredReport, createPushRegistration, pushDeviceId, reportFromPush, type PushState } from './push';
import { PublicGitHubDashboard, WorkspaceSignIn } from '../../src/components/PublicGitHubDashboard';
import { AnalyzeWorkspace } from '../../src/components/AnalyzeWorkspace';
import AccountDeletionPanel, { parseDeletionResult } from '../../src/components/AccountDeletionPanel';
import { createLoginAttempt, resolveInstallLink } from './auth-flow';
import { createNativeWorkspaceClient } from './workspace-client';
import { createDemoWorkspaceClient } from './demo-workspace';
import { clearReportCodeCache } from '../../src/components/ReportCodeViewer';
import { PrivacyPolicy } from '../../src/components/PrivacyPolicy';
import { BackButton } from '../../src/components/BackButton';
import { loadingState } from '../../src/components/loading-state';
import { nativeSessionStore } from './session-store';
import { onAppLanguageChange, readAppLanguage, type AppLanguage } from '../../src/lib/app-language';
import { WORKSPACE_LAYER_CONTROLS, closeTopLayer, workspaceLayers, type BackLayer } from './back-stack';
import { listenEdgeSwipeBack } from './edge-swipe';
import { createAiConsent, settleAutomaticAnalysis, withAiConsent } from './ai-consent';
import { AiConsentDialog } from './AiConsentDialog';

const DeviceNotifications=registerPlugin<{displayAllowed():Promise<{allowed:boolean}>}>('DeviceNotifications');
/** demo: the bundled sample workspace (demo-workspace), with no transport, push or stored sign-in. */
type Client = ReturnType<typeof createNativeWorkspaceClient> & { demo?: true };
/** Device keys the shared dashboard writes as it is used (last repository, read inbox events); the demo puts them back on exit. */
const DEMO_RESTORED_KEYS = ['agentproof.workspace.repository.v1', 'agentproof.inbox.read.v1'];
const DEMO_NOTICE_MS = 2600;
function base64url(bytes: Uint8Array) { return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }

/** Hardware Back leaves the innermost open layer first, each through that layer's own control:
 *  the cited-code list, an open menu, an analysis confirmation, the code view, the private-analysis choice,
 *  a generate confirmation, the Inbox screen, Settings, then the report (see back-stack). */
export const NATIVE_BACK_TARGETS=WORKSPACE_LAYER_CONTROLS.map(control=>control.selector);
const SIGN_IN_RETURN_GRACE_MS = 1500;
/** Native shell copy in the one app language (src/lib/app-language). */
const COPY = {
  en: { deleted: 'Your DiffEvidence account and associated live data have been deleted.', secureServer: 'A secure DiffEvidence server address is required.', openSignInFailed: 'Could not open GitHub sign-in.', statusUnverified: 'Account status could not be verified. Try again.', automaticOff: 'Automatic analysis is off for all repositories. You can turn it on in Settings.', automaticOffFailed: 'Automatic analysis could not be turned off. Turn it off in Settings.', signedOutDevice: 'Signed out on this device.', signedOutExpired: 'You were signed out. Sign in to continue.', repoSetupFailed: 'Repository setup could not be opened. Try again.', repoSetupIncomplete: 'GitHub did not finish the install. Try again.', signInCancelled: 'Sign-in was not completed.', signInFailed: 'Sign-in could not be completed.', linkFailed: 'Could not open the link.', dismiss: 'Dismiss notice', checkingSignIn: 'Checking sign-in…', checkingAccount: 'Checking account…', tryAgain: 'Try again', logOut: 'Log out', backToWorkspace: 'Back to workspace', backToSignIn: 'Back to sign in', deleteAccount: 'Delete account', notifications: 'Report notifications', notificationsDetail: 'Get a notice on this device when a report is ready.', on: 'On', off: 'Off', offInSystem: 'Off in system settings', couldNotUpdate: 'Could not update. Try again.', turnOff: 'Turn off', enable: 'Turn on', openedOnGitHub: 'Opening on GitHub…', demoBanner: 'Demo · sample data only', demoExit: 'Exit demo', demoBlocked: 'Not available in the demo. Sign in with GitHub to use it.', demoRun: 'Demo run: nothing is analyzed or counted. A prepared sample will appear.', demoRunDone: 'This is a prepared sample, not a real analysis.' },
  ko: { deleted: 'DiffEvidence 계정과 관련 운영 데이터가 삭제되었습니다.', secureServer: '보안 연결(https)된 DiffEvidence 서버 주소가 필요합니다.', openSignInFailed: 'GitHub 로그인을 열지 못했습니다.', statusUnverified: '계정 상태를 확인하지 못했습니다. 다시 시도하세요.', automaticOff: '모든 저장소의 자동 분석을 껐습니다. 설정에서 다시 켤 수 있습니다.', automaticOffFailed: '자동 분석을 끄지 못했습니다. 설정에서 꺼 주세요.', signedOutDevice: '이 기기에서 로그아웃했습니다.', signedOutExpired: '로그아웃되었습니다. 계속하려면 로그인하세요.', repoSetupFailed: '저장소 설정을 열지 못했습니다. 다시 시도하세요.', repoSetupIncomplete: 'GitHub 설치가 끝나지 않았습니다. 다시 시도하세요.', signInCancelled: '로그인이 완료되지 않았습니다.', signInFailed: '로그인을 완료하지 못했습니다.', linkFailed: '링크를 열지 못했습니다.', dismiss: '알림 닫기', checkingSignIn: '로그인 확인 중…', checkingAccount: '계정 확인 중…', tryAgain: '다시 시도', logOut: '로그아웃', backToWorkspace: '작업 화면으로 돌아가기', backToSignIn: '로그인으로 돌아가기', deleteAccount: '계정 삭제', notifications: '보고서 알림', notificationsDetail: '보고서가 준비되면 이 기기로 알려 드립니다.', on: '켜짐', off: '꺼짐', offInSystem: '시스템 설정에서 꺼짐', couldNotUpdate: '변경하지 못했습니다. 다시 시도하세요.', turnOff: '끄기', enable: '켜기', openedOnGitHub: 'GitHub에서 여는 중…', demoBanner: '데모 · 샘플 데이터만 사용', demoExit: '데모 나가기', demoBlocked: '데모에서는 쓸 수 없습니다. GitHub로 로그인하면 쓸 수 있습니다.', demoRun: '데모 실행: 실제 분석이나 한도 차감은 없습니다. 준비된 샘플이 나옵니다.', demoRunDone: '실제 분석이 아니라 준비된 샘플입니다.' }
} as const;
/** The device's report-notification switch, shown inside Settings. The switch is named by its row; its state is its checked value. */
export function NativePushSetting({ state, pending, onToggle, language }: { state: PushState; pending: boolean; onToggle: () => void; language: AppLanguage }) {
  const t = COPY[language];
  return <label className="dashboard-toggle-row native-push-settings">
    <span><strong>{t.notifications}</strong><small>{state === 'denied' ? t.offInSystem : state === 'unavailable' ? t.couldNotUpdate : t.notificationsDetail}</small></span>
    <input type="checkbox" role="switch" className="ui-switch" checked={state === 'on'} disabled={pending || state === 'denied'} aria-label={t.notifications} onChange={onToggle} />
  </label>;
}
/** Before a GitHub page opens in the browser tab, a short notice says where the user is going. */
const GITHUB_NOTICE_MS = 600;

/** registerBack: MobileEntry owns the one native Back listener and asks this workspace to close its top layer;
 *  the handler returns false at the workspace root. Without it, this shell listens itself and exits at the root. */
/** startDemo: open the demo instead of signing in when no stored sign-in is found (the welcome screen's demo choice). */
export function MobileApp({ apiOrigin, autoSignIn = false, startDemo = false, openDeletion = 0, onPrivacy, onTerms, backActive = true, registerBack }: { apiOrigin: string; autoSignIn?: boolean; startDemo?: boolean; openDeletion?: number; onPrivacy?: () => void; onTerms?: () => void; backActive?: boolean; registerBack?: (handler: () => boolean) => () => void }) {
  const [client, setClient] = useState<Client | null>(null);
  const [path, setPath] = useState('/dashboard');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [checking, setChecking] = useState(false);
  const [checkFailed, setCheckFailed] = useState(false);
  const [deletionPending, setDeletionPending] = useState(false);
  const checkingRef = useRef(false); checkingRef.current = checking || deletionPending;
  const session = useRef<Client | null>(null);
  const push = useRef<ReturnType<typeof createPushRegistration>|null>(null);
  const [pushState,setPushState]=useState<PushState>('unsupported');
  const [pushPending,setPushPending]=useState(false);
  const [notificationReport,setNotificationReport]=useState<string|undefined>();
  const epoch = useRef(0);
  const login = useRef(createLoginAttempt());
  const [publicPage, setPublicPage] = useState<'privacy' | 'deletion' | null>(null);
  const [restoring, setRestoring] = useState(true);
  const [language, setLanguage] = useState<AppLanguage>(() => readAppLanguage());
  const languageRef = useRef(language); languageRef.current = language;
  const t = COPY[language];
  const m = () => COPY[languageRef.current];
  const [toast, setToast] = useState('');
  // The one question before PR content first goes to the AI provider; the demo sends nothing and never asks.
  const [consentOpen, setConsentOpen] = useState(false);
  const aiConsent = useRef(createAiConsent(setConsentOpen));
  // The same question, asked because automatic analysis is already on for this account.
  const [consentAutomatic, setConsentAutomatic] = useState(false);
  const automaticAsked = useRef<Client | null>(null);
  // Set when GitHub hands an app-started install back: the dashboard then lists that installation's repositories.
  const [installation, setInstallation] = useState<string | undefined>();
  useEffect(() => onAppLanguageChange(setLanguage), []);
  // False while MobileEntry shows a public page over this (hidden) workspace: that page owns Back.
  const backOwned = useRef(backActive); backOwned.current = backActive;
  const backDelegated = useRef(Boolean(registerBack)); backDelegated.current = Boolean(registerBack);
  /** The workspace's open layers, top first: a bundled public page, then the shared screens' own layers,
   *  then a sub-screen (analysis, account deletion). The dashboard is the root; a pending deletion stays put. */
  const backHandler = useRef<() => boolean>(() => false);
  backHandler.current = () => {
    const layers: BackLayer[] = [];
    if (publicPage) layers.push({ id: 'public-page', close: () => setPublicPage(null) });
    else if (client && !checking) {
      if (consentOpen) layers.push({ id: 'ai-consent', close: () => aiConsent.current.answer(false) });
      layers.push(...workspaceLayers());
      if (path !== '/dashboard' && !(deletionPending && path === '/account/delete')) layers.push({ id: 'sub-screen', close: () => setPath('/dashboard') });
      // The demo was opened from the sign-in screen, so its root returns there.
      if (client.demo) layers.push({ id: 'demo', close: () => leaveDemo() });
    }
    return closeTopLayer(layers);
  };

  const clearLocal = useCallback(() => {
    epoch.current++;
    session.current?.close(); session.current = null;
    login.current.finish();
    // Sign-out, expiry and completed deletion all end here: the stored bearer goes with them.
    void nativeSessionStore().erase();
    aiConsent.current.forget();
    setClient(null); setNotificationReport(undefined); setInstallation(undefined); setPath('/dashboard'); setChecking(false); setDeletionPending(false); setBusy(false);
  }, []);
  const completed = useCallback(() => { clearLocal(); setMessage(m().deleted); }, [clearLocal]);

  const demoNotice = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const demoSaved = useRef<Array<[string, string | null]>>([]);
  /** A demo notice, wherever the user has scrolled; it goes away by itself unless it is kept for a run in progress. */
  function showDemoNotice(text: string, keep = false) {
    clearTimeout(demoNotice.current);
    setToast(text);
    if (!keep) demoNotice.current = setTimeout(() => setToast(''), DEMO_NOTICE_MS);
  }
  /** A refused demo action says why. */
  const showDemoBlocked = () => showDemoNotice(m().demoBlocked);
  /** Opens the workspace on bundled sample data. Nothing is stored, registered or sent; an app restart starts signed out. */
  function enterDemo() {
    if (login.current.active()) return;
    session.current?.close();
    try { demoSaved.current = DEMO_RESTORED_KEYS.map(key => [key, localStorage.getItem(key)]); } catch { demoSaved.current = []; }
    const next: Client = { ...createDemoWorkspaceClient({ locale: () => languageRef.current, onBlocked: showDemoBlocked,
      onRun: running => showDemoNotice(running ? m().demoRun : m().demoRunDone, running), onExit: () => leaveDemo(),
      navigate: destination => { if (destination.split('?')[0] === '/analyze') showDemoBlocked(); else setPath(destination); } }), demo: true };
    next.runtime.signIn = async () => { leaveDemo(); await signIn(); };
    next.runtime.connectRepository = async () => showDemoBlocked();
    session.current = next;
    setClient(next); setPath('/dashboard'); setMessage(''); setChecking(false); setDeletionPending(false);
  }
  /** Back to the sign-in screen with the demo's memory, code cache and device keys gone. */
  function leaveDemo() {
    if (!session.current?.demo) return;
    session.current.close(); session.current = null;
    clearReportCodeCache();
    try { for (const [key, value] of demoSaved.current) { if (value === null) localStorage.removeItem(key); else localStorage.setItem(key, value); } } catch { /* storage unavailable */ }
    demoSaved.current = [];
    clearTimeout(demoNotice.current);
    setClient(null); setNotificationReport(undefined); setInstallation(undefined); setPath('/dashboard'); setMessage(''); setToast('');
  }

  async function signIn() {
    if (!apiOrigin.startsWith('https://')) { setMessage(m().secureServer); return; }
    if (!login.current.begin()) return;
    setBusy(true); setMessage('');
    const attemptEpoch = epoch.current;
    try {
      const verifier = base64url(crypto.getRandomValues(new Uint8Array(48)));
      const challenge = base64url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))));
      if (attemptEpoch !== epoch.current) return;
      login.current.setVerifier(verifier);
      await Browser.open({ url: `${apiOrigin}/api/mobile/auth/start?challenge=${challenge}` });
    } catch { if (attemptEpoch === epoch.current) { login.current.finish(); setBusy(false); setMessage(m().openSignInFailed); } }
  }

  /** Once per sign-in; a list that could not be read, or a repository that could not be turned off, is tried again on return to the app. */
  async function settleAutomatic(active: Client) {
    if (active.demo || automaticAsked.current === active) return;
    automaticAsked.current = active;
    let asked = false;
    const result = await settleAutomaticAnalysis(active.runtime.request, aiConsent.current, () => session.current === active, () => { asked = true; setConsentAutomatic(true); });
    setConsentAutomatic(false);
    if (session.current !== active) return;
    if (result === 'failed') { automaticAsked.current = null; if (asked) setMessage(m().automaticOffFailed); }
    if (result === 'turned-off') { setMessage(m().automaticOff); active.resume(); }
  }

  const checkDeletion = useCallback(async (active: Client) => {
    setChecking(true); setCheckFailed(false);
    try {
      const response = await active.runtime.request('/api/mobile/account/deletion');
      if (session.current !== active) return;
      const result = parseDeletionResult(await response.json().catch(() => null));
      if (session.current !== active) return;
      if (result.status === 'completed') { completed(); return; }
      if (result.status === 'unauthorized') { setCheckFailed(true); return; }
      // Only a deletion in progress closes the workspace: a shared workspace (409) cannot be deleted here, and an
      // unavailable status check (503) says nothing about this account. The server still refuses a deleting account.
      if (result.status === 'pending') { setDeletionPending(true); setPath('/account/delete'); }
      setMessage(''); setChecking(false);
      if (result.status !== 'pending') void settleAutomatic(active);
    } catch { if (session.current === active) setCheckFailed(true); }
  }, [completed]);

  function startSession(token: string) {
    session.current?.close();
    const next = createNativeWorkspaceClient({
      origin: apiOrigin, token,
      send: options => CapacitorHttp.request(options),
      navigate: destination => setPath(destination),
      onClose:()=>{push.current?.dispose();push.current=null;setPushState('unsupported');setPushPending(false);},
      onExpired: reason => { clearLocal(); setMessage(reason === 'logout' ? m().signedOutDevice : m().signedOutExpired); }
    });
    next.runtime.signIn = signIn;
    next.runtime.request = withAiConsent(next.runtime.request, () => aiConsent.current.ask());
    if (Capacitor.getPlatform() === 'ios') next.runtime.reportOpened = report => void clearDeliveredReport(PushNotifications, report);
    // Add repositories opens GitHub's own install page; the server's setup redirect brings the user back here.
    next.runtime.connectRepository = async () => {
      const response = await next.runtime.request('/api/mobile/github-onboarding/start', { method: 'POST', body: '{}' });
      const body = await response.json().catch(() => null) as { installUrl?: unknown } | null;
      const installUrl = typeof body?.installUrl === 'string' ? body.installUrl : '';
      if (!response.ok || !installUrl.startsWith('https://github.com/')) { setMessage(m().repoSetupFailed); return; }
      setInstallation(undefined); setMessage('');
      setToast(m().openedOnGitHub);
      await new Promise(resolve => setTimeout(resolve, GITHUB_NOTICE_MS));
      setToast('');
      await Browser.open({ url: installUrl });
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
      const install = resolveInstallLink(url);
      if (install.kind !== 'ignored') {
        await Browser.close().catch(() => undefined);
        if (disposed || !session.current) return;
        if (install.kind === 'installed') { setInstallation(install.installationId); setPath('/dashboard'); setMessage(''); }
        else setMessage(m().repoSetupIncomplete);
        return;
      }
      const decision = login.current.callback(url);
      if (decision.kind === 'ignored') return;
      const attemptEpoch = epoch.current;
      await Browser.close().catch(() => undefined);
      if (decision.kind === 'cancelled') { setBusy(false); setMessage(m().signInCancelled); return; }
      try {
        const response = await CapacitorHttp.post({ url: `${apiOrigin}/api/mobile/auth/exchange`, headers: { 'Content-Type': 'application/json' }, data: { code: decision.code, verifier: decision.verifier }, connectTimeout: 10000, readTimeout: 20000 });
        if (disposed || epoch.current !== attemptEpoch) return;
        const value = response.data as { token?: unknown };
        if (response.status !== 200 || typeof value.token !== 'string' || !/^apm_[A-Za-z0-9_-]{43}$/.test(value.token)) throw new Error('Sign-in could not be completed.');
        startSession(value.token);
        void nativeSessionStore().save(apiOrigin, value.token);
      } catch { if (!disposed && epoch.current === attemptEpoch) setMessage(m().signInFailed); }
      finally { if (!disposed && epoch.current === attemptEpoch) { login.current.finish(); setBusy(false); } }
    }).then(keep);
    if(Capacitor.getPlatform()!=='web')void PushNotifications.addListener('pushNotificationActionPerformed', action => {
      const report=reportFromPush(action.notification.data);
      if(!disposed&&(report||action.notification.data?.eventKind==='analysis_failed')){setNotificationReport(report??undefined);setPath('/dashboard');}
      // No removeDeliveredNotifications here: a tapped tray notification is already dismissed, and its id is absent, which crashes the Android plugin (NPE in PushNotificationsPlugin.removeDeliveredNotifications).
    }).then(keep);
    void NativeApp.addListener('appStateChange', ({isActive})=>{
      if(isActive){session.current?.resume();void push.current?.resume();if(session.current&&!checkingRef.current)void settleAutomatic(session.current);}
    }).then(keep);
    void NativeApp.addListener('backButton',()=>{
      // Inside MobileEntry its one listener asks this workspace through registerBack instead.
      if(backDelegated.current||!backOwned.current)return;
      if(!backHandler.current()&&Capacitor.getPlatform()==='android')void NativeApp.exitApp();
    }).then(keep);
    // iOS: a left-edge swipe does what Android Back does (same ownership rules as above).
    if(Capacitor.getPlatform()==='ios'){const stop=listenEdgeSwipeBack(()=>{if(!backDelegated.current&&backOwned.current)backHandler.current();});keep({remove:async()=>stop()});}
    void Browser.addListener('browserFinished', () => {
      // Android can report the Custom Tab closed a few ms before the sign-in link arrives (GitHub already approved),
      // so give that link a moment before treating the close as a cancelled sign-in.
      if (login.current.active()) setTimeout(() => { if (!disposed && login.current.browserFinished()) setBusy(false); }, SIGN_IN_RETURN_GRACE_MS);
      // Returning from a GitHub page refreshes the open workspace in place: its report, scroll and search stay.
      if (session.current && !login.current.active()) session.current.resume();
    }).then(keep);
    return () => { disposed = true; epoch.current++; session.current?.close(); login.current.finish(); for (const listener of listeners) void listener.remove(); };
  }, [apiOrigin]);

  useEffect(() => registerBack?.(() => backHandler.current()), [registerBack]);

  useEffect(()=>{
    if(!client||client.demo)return;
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
      if (startDemo) { enterDemo(); return; }
      if (autoSignIn) void signIn();
    });
    return () => { live = false; };
  }, []);
  useEffect(() => {
    if (!openDeletion) return;
    if (client?.demo) showDemoBlocked();
    else if (client) { setPublicPage(null); setPath('/account/delete'); }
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
    // The demo's repository is fictional (no GitHub page) and it has no account to delete or analysis to run.
    if (client?.demo && (url.origin === apiOrigin ? ['/account/delete', '/analyze'].includes(url.pathname) : /(^|\.)github\.com$/i.test(url.hostname))) { showDemoBlocked(); return; }
    if (url.origin === apiOrigin && ['/', '/dashboard', '/analyze', '/account/delete'].includes(url.pathname)) {
      if (!deletionPending) setPath(url.pathname === '/' ? '/dashboard' : `${url.pathname}${url.search}`);
    } else if (url.protocol === 'https:') {
      const open = () => void Browser.open({ url: url.toString() }).catch(() => setMessage(m().linkFailed));
      if (/(^|\.)github\.com$/i.test(url.hostname)) { setToast(m().openedOnGitHub); setTimeout(() => { open(); setToast(''); }, GITHUB_NOTICE_MS); }
      else open();
    }
  }
  const analyzing = path.split('?')[0] === '/analyze';
  // Sign-out is local first (the client clears this device's session before the request). A failed server-side
  // release is only logged, without codes or tokens, and never blocks the user.
  const logOut = () => {
    if (!client) return;
    void client.runtime.request('/api/tenants/auth/session', { method: 'DELETE' })
      .then(response => { if (!response.ok) console.warn('mobile_logout_release_failed', { status: response.status }); })
      .catch((error: unknown) => console.warn('mobile_logout_release_failed', { error: error instanceof Error ? error.name : 'unknown' }));
  };
  const togglePush = () => { if (pushPending) return; const active = session.current; setPushPending(true); void (pushState === 'on' ? push.current?.disable() : push.current?.enable())?.finally(() => { if (session.current === active) setPushPending(false); }); };
  // Push lives in Settings (passed into the shared dashboard), not in a strip over the dashboard.
  const pushSettings = client && !client.demo && !checking && !deletionPending && pushState !== 'unsupported' ? <NativePushSetting state={pushState} pending={pushPending} onToggle={togglePush} language={language} /> : undefined;
  /** The shared native top bar: back arrow, screen title, and at most one quiet text action. */
  const topBar = (title: string, onBack?: () => void, action?: { label: string; run: () => void }, backLabel: string = t.backToWorkspace) => <header className="native-navigation native-topbar">
    {onBack ? <BackButton label={backLabel} onClick={onBack} /> : <span className="native-topbar-spacer" />}
    <strong className="native-topbar-title">{title}</strong>
    {action ? <button type="button" className="native-topbar-action" onClick={action.run}>{action.label}</button> : <span className="native-topbar-spacer" />}
  </header>;
  return <div className="native-shell" onClickCapture={openLink} lang={language === 'ko' ? 'ko' : undefined}>
    {toast ? <p className="native-toast" role="status">{toast}</p> : null}
    {consentOpen && client && !publicPage ? <AiConsentDialog language={language} automaticOn={consentAutomatic} onAnswer={agreed => aiConsent.current.answer(agreed)} /> : null}
    {publicPage ? <>{publicPage === 'privacy' ? <PrivacyPolicy publicOrigin={apiOrigin} onBack={() => setPublicPage(null)} /> : <>{topBar(t.deleteAccount, () => setPublicPage(null), undefined, t.backToSignIn)}<AccountDeletionPanel language={language} request={async () => ({ status: 'unauthorized' })} signIn={async () => { setPublicPage(null); await signIn(); }} /></>}</> : <>
    {message && <div className="native-message">
      <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><path d="M12 8v4M12 16h.01"/></svg>
      <span role="status">{message}</span>
      <button type="button" aria-label={t.dismiss} onClick={() => setMessage('')}>×</button>
    </div>}
    {!client && restoring ? <section className="github-dashboard github-session-loading">{loadingState(t.checkingSignIn)}</section> : !client ? <WorkspaceSignIn language={language} message="" onSignIn={signIn} pending={busy} onTryDemo={enterDemo} onPrivacy={onPrivacy ?? (() => setPublicPage('privacy'))} /> : checking ? <section className="github-dashboard github-session-loading">{checkFailed ? <p role="alert" className="loading-state is-screen">{t.statusUnverified}</p> : loadingState(t.checkingAccount)}<div className="github-session-actions">{checkFailed && <button className="dashboard-primary-action" onClick={() => void checkDeletion(client)}>{t.tryAgain}</button>}<button className="dashboard-secondary-action" onClick={logOut}>{t.logOut}</button></div></section> : path === '/account/delete' ? <>
      {topBar(t.deleteAccount, deletionPending ? undefined : () => setPath('/dashboard'), { label: t.logOut, run: logOut })}
      <AccountDeletionPanel language={language} request={deletionRequest} signIn={signIn} onCompleted={completed} />
    </> : analyzing ? <>
      <nav className="native-navigation"><BackButton label={t.backToWorkspace} onClick={() => setPath('/dashboard')} /></nav>
      <AnalyzeWorkspace key={path} runtime={client.runtime} launchNonce={new URLSearchParams(path.split('?')[1]).get('launch') ?? undefined} />
    </> : <>
      {client.demo ? <div className="native-demo-banner" role="note"><span>{t.demoBanner}</span><button type="button" onClick={leaveDemo}>{t.demoExit}</button></div> : null}
      <PublicGitHubDashboard runtime={client.runtime} installationId={installation} initialReportId={notificationReport} deviceSettings={pushSettings} />
    </>}
    </>}
  </div>;
}
