import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {MobileApp,NATIVE_BACK_TARGETS} from './MobileApp';
const hooks=vi.hoisted(()=>({slots:[] as any[],index:0,effects:[] as Array<()=>void>,listeners:{} as Record<string,(value:any)=>unknown>,requests:[] as any[],vault:new Map<string,string>()}));
vi.mock('react',async original=>({...await original<typeof import('react')>(),useState(initial:any){const i=hooks.index++;if(!(i in hooks.slots))hooks.slots[i]=typeof initial==='function'?initial():initial;return [hooks.slots[i],(value:any)=>hooks.slots[i]=typeof value==='function'?value(hooks.slots[i]):value];},useRef(initial:any){const i=hooks.index++;return hooks.slots[i]??={current:initial};},useCallback(fn:any){return fn;},useEffect(work:any,deps:any[]){const i=hooks.index++,prior=hooks.slots[i];if(!prior||deps.some((v,j)=>v!==prior.deps[j]))hooks.effects.push(()=>{prior?.cleanup?.();hooks.slots[i]={deps,cleanup:work()};});}}));
vi.mock('@capacitor/app',()=>({App:{addListener:async(name:string,callback:any)=>{hooks.listeners[name]=callback;return {remove:async()=>{}};}}}));
vi.mock('@capacitor/push-notifications',()=>({PushNotifications:{addListener:async(name:string,callback:any)=>{hooks.listeners[name]=callback;return {remove:async()=>{}};},unregister:vi.fn(async()=>{}),removeAllDeliveredNotifications:vi.fn(async()=>{}),getDeliveredNotifications:vi.fn(async()=>({notifications:[]})),removeDeliveredNotifications:vi.fn(async()=>{}),checkPermissions:vi.fn(async()=>({receive:'prompt'}))}}));
vi.mock('@capacitor/browser',()=>({Browser:{open:vi.fn(async()=>{}),close:vi.fn(async()=>{}),addListener:async(name:string,callback:any)=>{hooks.listeners[name]=callback;return {remove:async()=>{}};}}}));
vi.mock('@capacitor/core',()=>({Capacitor:{getPlatform:()=> 'ios'},registerPlugin:()=>({displayAllowed:async()=>({allowed:true})}),CapacitorHttp:{post:vi.fn(async(options:any)=>{hooks.requests.push(options);return {status:200,data:{token:'apm_'+'a'.repeat(43)}};}),request:vi.fn(async(options:any)=>{hooks.requests.push(options);return {status:200,data:options.url.endsWith('/deletion')?{status:'ready'}:{signedIn:true}};})}}));
// OS secure storage (Android Keystore / iOS Keychain) is the only place a bearer may persist.
vi.mock('@aparajita/capacitor-secure-storage',()=>({SecureStorage:{getItem:vi.fn(async(key:string)=>hooks.vault.get(key)??null),setItem:vi.fn(async(key:string,value:string)=>{hooks.vault.set(key,value);}),removeItem:vi.fn(async(key:string)=>{hooks.vault.delete(key);})}}));
// Child screens retain their own consumer tests; this harness exercises the actual shell lifecycle.
vi.mock('../../src/components/PublicGitHubDashboard',()=>({PublicGitHubDashboard:()=>null,WorkspaceSignIn:()=>null}));
vi.mock('../../src/components/AnalyzeWorkspace',()=>({AnalyzeWorkspace:()=>null}));
vi.mock('../../src/components/AccountDeletionPanel',()=>({default:()=>null,parseDeletionResult:(value:any)=>value}));
import {Browser} from '@capacitor/browser';
import {PushNotifications} from '@capacitor/push-notifications';
import {Capacitor,CapacitorHttp} from '@capacitor/core';
import {SecureStorage} from '@aparajita/capacitor-secure-storage';
import {SESSION_STORAGE_TIMEOUT_MS} from './session-store';
let tree:any;
function nodes(value:any=tree):any[]{return Array.isArray(value)?value.flatMap(nodes):value?.props?[value,...nodes(value.props.children??null)]:[];}
function render(options:Partial<Parameters<typeof MobileApp>[0]>={}){hooks.index=0;tree=MobileApp({apiOrigin:'https://agentproof-pearl.vercel.app',...options});hooks.effects.splice(0).forEach(fn=>fn());return tree;}
async function settle(){await new Promise(r=>setTimeout(r,0));render();}
function screen(name:string){return nodes().find(n=>typeof n.type==='function'&&n.type.name===name);}
beforeEach(async()=>{hooks.slots=[];hooks.index=0;hooks.effects=[];hooks.listeners={};hooks.requests=[];hooks.vault.clear();vi.clearAllMocks();vi.stubGlobal('localStorage',{getItem:()=>null,setItem:vi.fn()});render();await settle();});
afterEach(()=>{hooks.slots.forEach(item=>item?.cleanup?.());vi.unstubAllGlobals();});
it('keeps the signed-in dashboard locally bundled after a native callback and routes PR launch into the shared analysis screen',async()=>{
 await screen('WorkspaceSignIn')?.props.onSignIn();await settle();
 expect(Browser.open).toHaveBeenCalledWith({url:expect.stringContaining('/api/mobile/auth/start?challenge=')});
 await hooks.listeners.appUrlOpen({url:'agentproof://auth/callback?code='+'c'.repeat(43)});await settle();await settle();
 const dashboard=screen('PublicGitHubDashboard');expect(dashboard).toBeDefined();
 dashboard.props.runtime.navigate('/analyze?launch=launch-id');render();
 expect(screen('AnalyzeWorkspace')?.props.launchNonce).toBe('launch-id');
 expect(screen('AnalyzeWorkspace')?.props.runtime).toBe(dashboard.props.runtime);
 expect(hooks.requests[0].data.verifier).toMatch(/^[\w-]{64}$/);
 expect(JSON.stringify(hooks.requests)).not.toContain('cookie');
});
it('drops the account screen immediately on logout even when server revocation fails',async()=>{
 await screen('WorkspaceSignIn')?.props.onSignIn();await hooks.listeners.appUrlOpen({url:'agentproof://auth/callback?code='+'c'.repeat(43)});await settle();await settle();
 const dashboard=screen('PublicGitHubDashboard');expect(dashboard).toBeDefined();
 vi.mocked(CapacitorHttp.request).mockRejectedValueOnce(new Error('offline'));
 const call=dashboard.props.runtime.request('/api/tenants/auth/session',{method:'DELETE'});
 await expect(call).rejects.toThrow();render();
 expect(screen('WorkspaceSignIn')).toBeDefined();expect(screen('PublicGitHubDashboard')).toBeUndefined();
});
it('does not exchange unsolicited callbacks or cancel an exchange when the browser closes',async()=>{
 await hooks.listeners.appUrlOpen?.({url:'agentproof://auth/callback?code='+'c'.repeat(43)});expect(CapacitorHttp.post).not.toHaveBeenCalled();
 await screen('WorkspaceSignIn')?.props.onSignIn();
 let resolve!:(value:any)=>void;
 vi.mocked(CapacitorHttp.post).mockImplementationOnce(()=>new Promise(r=>{resolve=r;}));
 const exchange=hooks.listeners.appUrlOpen?.({url:'agentproof://auth/callback?code='+'c'.repeat(43)});await Promise.resolve();await Promise.resolve();
 hooks.listeners.browserFinished?.({});resolve({status:200,data:{token:'apm_'+'a'.repeat(43)}});await exchange;await settle();await settle();
 expect(screen('PublicGitHubDashboard')).toBeDefined();
});

it('still signs in when Android reports the browser closed just before the sign-in link returns',async()=>{
 await screen('WorkspaceSignIn')?.props.onSignIn();
 hooks.listeners.browserFinished?.({});
 await hooks.listeners.appUrlOpen?.({url:'agentproof://auth/callback?code='+'c'.repeat(43)});await settle();await settle();
 expect(CapacitorHttp.post).toHaveBeenCalled();expect(screen('PublicGitHubDashboard')).toBeDefined();
});
it('re-enables sign-in shortly after the user closes the browser without signing in',async()=>{
 await screen('WorkspaceSignIn')?.props.onSignIn();render();expect(screen('WorkspaceSignIn')?.props.pending).toBe(true);
 hooks.listeners.browserFinished?.({});await new Promise(r=>setTimeout(r,1600));render();
 expect(screen('WorkspaceSignIn')?.props.pending).toBe(false);
 await hooks.listeners.appUrlOpen?.({url:'agentproof://auth/callback?code='+'c'.repeat(43)});expect(CapacitorHttp.post).not.toHaveBeenCalled();
});
it('reuses foreground subscriptions without replacing the signed-in dashboard or rerunning analysis',async()=>{
 await screen('WorkspaceSignIn')?.props.onSignIn();await hooks.listeners.appUrlOpen({url:'agentproof://auth/callback?code='+'c'.repeat(43)});await settle();await settle();
 const before=screen('PublicGitHubDashboard');const resumed=vi.fn();before.props.runtime.subscribeResume(resumed);
 hooks.listeners.appStateChange({isActive:true});await settle();expect(resumed).toHaveBeenCalledTimes(1);expect(screen('PublicGitHubDashboard').props.runtime).toBe(before.props.runtime);
 expect(hooks.requests.some(r=>r.url.endsWith('/analyze'))).toBe(false);
});
it('keeps a cold push target opaque through login and passes it to the authenticated report reader',async()=>{
 hooks.listeners.pushNotificationActionPerformed({notification:{id:'notice',data:{reportId:'tenant_a_report_123'}}});render();expect(screen('WorkspaceSignIn')).toBeDefined();
 await screen('WorkspaceSignIn')?.props.onSignIn();await hooks.listeners.appUrlOpen({url:'agentproof://auth/callback?code='+'c'.repeat(43)});await settle();await settle();
 expect(screen('PublicGitHubDashboard').props.initialReportId).toBe('tenant_a_report_123');
});

it('clears an opened report\'s delivered notifications on iOS and never touches them on Android',async()=>{
 const signIn=async()=>{await screen('WorkspaceSignIn')?.props.onSignIn();await hooks.listeners.appUrlOpen({url:'agentproof://auth/callback?code='+'c'.repeat(43)});await settle();await settle();return screen('PublicGitHubDashboard').props.runtime;};
 const notice={id:'notice',data:{reportId:'report_1'}};vi.mocked(PushNotifications.getDeliveredNotifications).mockResolvedValue({notifications:[notice,{id:'other',data:{reportId:'report_2'}}]});
 (await signIn()).reportOpened('report_1');await settle();
 expect(vi.mocked(PushNotifications.removeDeliveredNotifications).mock.calls).toEqual([[{notifications:[notice]}]]);
 hooks.slots.forEach(item=>item?.cleanup?.());hooks.slots=[];hooks.effects=[];hooks.vault.clear();vi.clearAllMocks();
 const platform=vi.spyOn(Capacitor,'getPlatform').mockReturnValue('android');
 try{render();await settle();const runtime=await signIn();expect(runtime).toBeDefined();runtime.reportOpened?.('report_1');await settle();
  expect(PushNotifications.getDeliveredNotifications).not.toHaveBeenCalled();expect(PushNotifications.removeDeliveredNotifications).not.toHaveBeenCalled();
 }finally{platform.mockRestore();}
});

it('uses a language-neutral report back action for native back navigation',async()=>{
 await screen('WorkspaceSignIn')?.props.onSignIn();await hooks.listeners.appUrlOpen({url:'agentproof://auth/callback?code='+'c'.repeat(43)});await settle();await settle();
 const click=vi.fn(),querySelector=vi.fn((selector:string)=>selector==='[data-report-action="back"]'?{click}:null);vi.stubGlobal('document',{querySelector});hooks.listeners.backButton({});expect(querySelector).toHaveBeenCalledWith('[data-report-action="back"]');expect(click).toHaveBeenCalledTimes(1);
});

it('leaves the innermost open layer first on native back: code list, menu, confirmations, code view, private choice, Inbox, Settings, then the report',async()=>{
 await screen('WorkspaceSignIn')?.props.onSignIn();await hooks.listeners.appUrlOpen({url:'agentproof://auth/callback?code='+'c'.repeat(43)});await settle();await settle();
 expect(NATIVE_BACK_TARGETS).toEqual(['dialog.report-code-sheet[open] .report-code-sheet-close','details[data-menu][open] > summary','.analyze-confirm [data-confirm-action="cancel"]','.report-code-close','.analysis-choice-actions > .dashboard-text-action:not(:disabled)','.dashboard-shelf-confirm .dashboard-text-action','.inbox-back','.dashboard-inbox-action[aria-expanded="true"]','.settings-back','[data-report-action="back"]']);
 // Whatever is open, exactly one control is pressed: the first open layer in that order.
 for(let open=0;open<NATIVE_BACK_TARGETS.length;open++){
  const clicks:string[]=[];
  vi.stubGlobal('document',{querySelector:(selector:string)=>NATIVE_BACK_TARGETS.indexOf(selector)>=open?{click:()=>clicks.push(selector)}:null});
  hooks.listeners.backButton({});
  expect(clicks).toEqual([NATIVE_BACK_TARGETS[open]]);
 }
});

it('closes the cited-code list and a generate confirmation before the report, skips hidden controls, and exits only at the root',async()=>{
 const {App}=await import('@capacitor/app');(App as any).exitApp=vi.fn();
 await screen('WorkspaceSignIn')?.props.onSignIn();await hooks.listeners.appUrlOpen({url:'agentproof://auth/callback?code='+'c'.repeat(43)});await settle();await settle();
 const platform=vi.spyOn(Capacitor,'getPlatform').mockReturnValue('android');
 const open=new Set(['dialog.report-code-sheet[open] .report-code-sheet-close','.dashboard-shelf-confirm .dashboard-text-action','[data-report-action="back"]']);
 const clicks:string[]=[];
 // The settings screen's back sits inside a hidden part of the page: not an open layer.
 const control=(selector:string)=>({click:()=>{clicks.push(selector);open.delete(selector);},closest:(query:string)=>query==='[hidden]'&&selector==='.settings-back'?{}:null});
 vi.stubGlobal('document',{querySelectorAll:(selector:string)=>open.has(selector)||selector==='.settings-back'?[control(selector)]:[]});
 for(let press=0;press<3;press++)hooks.listeners.backButton({});
 expect(clicks).toEqual(['dialog.report-code-sheet[open] .report-code-sheet-close','.dashboard-shelf-confirm .dashboard-text-action','[data-report-action="back"]']);
 expect((App as any).exitApp).not.toHaveBeenCalled();
 // An analysis screen goes back to the dashboard; the dashboard is the root.
 screen('PublicGitHubDashboard').props.runtime.navigate('/analyze?launch=x');render();
 hooks.listeners.backButton({});render();expect(screen('PublicGitHubDashboard')).toBeDefined();
 expect((App as any).exitApp).not.toHaveBeenCalled();
 hooks.listeners.backButton({});expect((App as any).exitApp).toHaveBeenCalledOnce();
 platform.mockRestore();
});

it('answers Back through MobileEntry when it owns the one native listener',async()=>{
 const {App}=await import('@capacitor/app');(App as any).exitApp=vi.fn();
 let handler:(()=>boolean)|undefined;const registerBack=vi.fn((next:()=>boolean)=>{handler=next;return ()=>{handler=undefined;};});
 render({registerBack});
 await screen('WorkspaceSignIn')?.props.onSignIn();await hooks.listeners.appUrlOpen({url:'agentproof://auth/callback?code='+'c'.repeat(43)});await settle();await settle();
 render({registerBack});
 const click=vi.fn();vi.stubGlobal('document',{querySelector:(selector:string)=>selector==='.settings-back'?{click}:null});
 // Its own listener stays out of the way, so one press never acts twice.
 const platform=vi.spyOn(Capacitor,'getPlatform').mockReturnValue('android');
 hooks.listeners.backButton({});expect(click).not.toHaveBeenCalled();expect((App as any).exitApp).not.toHaveBeenCalled();
 expect(handler!()).toBe(true);expect(click).toHaveBeenCalledOnce();
 vi.stubGlobal('document',{querySelector:()=>null});
 expect(handler!()).toBe(false);expect((App as any).exitApp).not.toHaveBeenCalled();
 platform.mockRestore();
});

it('refreshes the open workspace in place when a GitHub page closes, without remounting it',async()=>{
 await screen('WorkspaceSignIn')?.props.onSignIn();await hooks.listeners.appUrlOpen({url:'agentproof://auth/callback?code='+'c'.repeat(43)});await settle();await settle();
 const before=screen('PublicGitHubDashboard');const resumed=vi.fn();before.props.runtime.subscribeResume(resumed);
 hooks.listeners.browserFinished({});await settle();
 const after=screen('PublicGitHubDashboard');
 // Same element identity: no key change, so the open report, scroll and search survive.
 expect(after.key).toBe(before.key);expect(after.key).toBeNull();
 expect(after.props.runtime).toBe(before.props.runtime);
 expect(resumed).toHaveBeenCalledTimes(1);
});

it('opens bundled privacy and pre-login deletion without a browser or service request',async()=>{
 screen('WorkspaceSignIn').props.onPrivacy();render();expect(screen('PrivacyPolicy')).toBeDefined();
 screen('PrivacyPolicy').props.onBack();render();expect(screen('PrivacyPolicy')).toBeUndefined();
 const root=tree;root.props.onClickCapture({target:{closest:()=>({getAttribute:()=>'/account/delete'})},preventDefault:vi.fn()});render();
 expect(await screen('default').props.request()).toEqual({status:'unauthorized'});
 expect(CapacitorHttp.request).not.toHaveBeenCalled();expect(CapacitorHttp.post).not.toHaveBeenCalled();expect(Browser.open).not.toHaveBeenCalled();
});

it('closes the bundled privacy and deletion pages on native back instead of exiting the app',async()=>{
 const {App}=await import('@capacitor/app');(App as any).exitApp=vi.fn();
 vi.stubGlobal('document',{querySelector:()=>null});
 for(const open of [()=>screen('WorkspaceSignIn').props.onPrivacy(),()=>tree.props.onClickCapture({target:{closest:()=>({getAttribute:()=>'/account/delete'})},preventDefault:vi.fn()})]){
  const publicPage=()=>Boolean(screen('PrivacyPolicy'))||nodes().some(n=>n.props.className==='native-navigation native-topbar');
  open();render();expect(publicPage()).toBe(true);
  const platform=vi.spyOn(Capacitor,'getPlatform').mockReturnValue('android');
  hooks.listeners.backButton({});platform.mockRestore();render();
  expect(publicPage()).toBe(false);expect(screen('WorkspaceSignIn')).toBeDefined();
 }
 expect((App as any).exitApp).not.toHaveBeenCalled();
});

it('opens deletion from privacy with the existing signed-in runtime instead of a synthetic signed-out panel',async()=>{
 await screen('WorkspaceSignIn').props.onSignIn();await hooks.listeners.appUrlOpen({url:'agentproof://auth/callback?code='+'c'.repeat(43)});await settle();await settle();
 render({openDeletion:1});render({openDeletion:1});
 const panel=nodes().find(n=>n.props.request&&n.props.signIn);expect(panel).toBeDefined();
 expect(await panel.props.request(false)).toEqual({status:'ready'});
 expect(CapacitorHttp.request).toHaveBeenLastCalledWith(expect.objectContaining({url:'https://agentproof-pearl.vercel.app/api/mobile/account/deletion',method:'GET'}));
});

const ORIGIN='https://agentproof-pearl.vercel.app',TOKEN='apm_'+'a'.repeat(43),STORED='apm_'+'s'.repeat(43),KEY='agentproof.mobile-session.v1';
async function signInThroughBrowser(){await screen('WorkspaceSignIn').props.onSignIn();await hooks.listeners.appUrlOpen({url:'agentproof://auth/callback?code='+'c'.repeat(43)});await settle();await settle();}
/** Simulates a cold launch: the previous process is gone, only the secure-storage entry remains. */
async function relaunch(options:Partial<Parameters<typeof MobileApp>[0]>={}){hooks.slots.forEach(item=>item?.cleanup?.());hooks.slots=[];hooks.effects=[];hooks.listeners={};hooks.requests=[];vi.clearAllMocks();render(options);await settle();await settle();}

it('keeps the bearer only in OS secure storage, bound to the server origin',async()=>{
 await signInThroughBrowser();
 expect(SecureStorage.setItem).toHaveBeenCalledWith(KEY,JSON.stringify({origin:ORIGIN,token:TOKEN}));
 expect(vi.mocked(localStorage.setItem).mock.calls.flat().join()).not.toContain(TOKEN);
});
it('restores the signed-in workspace after the app is closed without opening GitHub again',async()=>{
 await signInThroughBrowser();
 await relaunch();
 expect(screen('PublicGitHubDashboard')).toBeDefined();
 expect(Browser.open).not.toHaveBeenCalled();expect(CapacitorHttp.post).not.toHaveBeenCalled();
 expect(hooks.requests[0]).toMatchObject({url:ORIGIN+'/api/mobile/account/deletion',headers:{Authorization:'Bearer '+TOKEN}});
});
it('does not start an automatic browser sign-in when a stored session exists',async()=>{
 hooks.vault.set(KEY,JSON.stringify({origin:ORIGIN,token:STORED}));
 await relaunch({autoSignIn:true});
 expect(Browser.open).not.toHaveBeenCalled();expect(screen('PublicGitHubDashboard')).toBeDefined();
});
it('returns an expired or revoked stored session to sign-in and erases it',async()=>{
 hooks.vault.set(KEY,JSON.stringify({origin:ORIGIN,token:STORED}));
 vi.mocked(CapacitorHttp.request).mockImplementationOnce(async(options:any)=>{hooks.requests.push(options);return {status:401,data:{status:'unauthorized'},headers:{},url:options.url};});
 hooks.slots.forEach(item=>item?.cleanup?.());hooks.slots=[];hooks.effects=[];render();await settle();await settle();await settle();
 expect(screen('WorkspaceSignIn')).toBeDefined();expect(screen('PublicGitHubDashboard')).toBeUndefined();
 expect(nodes().find(n=>n.props.role==='status')?.props.children).toBe('You were signed out. Sign in to continue.');
 nodes().find(n=>n.props['aria-label']==='Dismiss notice').props.onClick();render();
 expect(nodes().find(n=>n.props.role==='status'&&n.props.className!=='github-session-loading'&&typeof n.props.children==='string'&&n.props.children.startsWith('You were'))).toBeUndefined();
 expect(hooks.vault.has(KEY)).toBe(false);
});
it('falls back to sign-in when stored data is unreadable, malformed or from another server',async()=>{
 for(const prepare of [()=>vi.mocked(SecureStorage.getItem).mockRejectedValueOnce(new Error('key invalidated')),()=>hooks.vault.set(KEY,'not json'),()=>hooks.vault.set(KEY,JSON.stringify({origin:'https://other.example',token:STORED}))]){
  hooks.vault.clear();hooks.vault.set(KEY,'placeholder');prepare();
  await relaunch();
  expect(screen('WorkspaceSignIn')).toBeDefined();expect(hooks.requests).toEqual([]);expect(hooks.vault.has(KEY)).toBe(false);
 }
});
it('shows sign-in instead of hanging when secure storage never answers',async()=>{
 vi.useFakeTimers();
 try{
  hooks.slots.forEach(item=>item?.cleanup?.());hooks.slots=[];hooks.effects=[];
  vi.mocked(SecureStorage.getItem).mockImplementationOnce(()=>new Promise(()=>{}));
  render();expect(screen('WorkspaceSignIn')).toBeUndefined();
  await vi.advanceTimersByTimeAsync(SESSION_STORAGE_TIMEOUT_MS);render();
  expect(screen('WorkspaceSignIn')).toBeDefined();expect(hooks.requests).toEqual([]);
 }finally{vi.useRealTimers();}
});
it('erases the stored session on sign-out even when server revocation fails',async()=>{
 await signInThroughBrowser();expect(hooks.vault.has(KEY)).toBe(true);
 vi.mocked(CapacitorHttp.request).mockRejectedValueOnce(new Error('offline'));
 await expect(screen('PublicGitHubDashboard').props.runtime.request('/api/tenants/auth/session',{method:'DELETE'})).rejects.toThrow();await settle();
 expect(hooks.vault.has(KEY)).toBe(false);
 await relaunch();expect(screen('WorkspaceSignIn')).toBeDefined();
});
it('erases the stored session when account deletion completes',async()=>{
 await signInThroughBrowser();
 render({openDeletion:1});render({openDeletion:1});
 const panel=nodes().find(n=>n.props.request&&n.props.signIn);panel.props.onCompleted();await settle();
 expect(hooks.vault.has(KEY)).toBe(false);expect(screen('WorkspaceSignIn')).toBeDefined();
});

it('leaves Back to the public page MobileEntry shows over the hidden workspace',async()=>{
 const {App}=await import('@capacitor/app');(App as any).exitApp=vi.fn();
 const querySelector=vi.fn(()=>null);vi.stubGlobal('document',{querySelector});
 const platform=vi.spyOn(Capacitor,'getPlatform').mockReturnValue('android');
 render({backActive:false});hooks.listeners.backButton({});
 expect(querySelector).not.toHaveBeenCalled();expect((App as any).exitApp).not.toHaveBeenCalled();
 render({backActive:true});hooks.listeners.backButton({});platform.mockRestore();
 expect((App as any).exitApp).toHaveBeenCalledOnce();
});

it('shows the signed-out screens in the stored app language and keeps push out of a strip over the dashboard',async()=>{
 vi.stubGlobal('localStorage',{getItem:(key:string)=>key==='agentproof.app.report-language.v1'?'ko':null,setItem:vi.fn()});
 hooks.slots=[];hooks.effects=[];render();await settle();
 expect(screen('WorkspaceSignIn')?.props.language).toBe('ko');
 const {WorkspaceSignIn}=await vi.importActual<typeof import('../../src/components/WorkspaceSignIn')>('../../src/components/WorkspaceSignIn');
 const html=JSON.stringify(WorkspaceSignIn({message:'',onSignIn:async()=>{},language:'ko'}));
 expect(html).toContain('GitHub로 계속하기');expect(html).not.toContain('Continue with GitHub');
 await screen('WorkspaceSignIn')?.props.onSignIn();await hooks.listeners.appUrlOpen({url:'agentproof://auth/callback?code='+'c'.repeat(43)});await settle();await settle();
 expect(screen('PublicGitHubDashboard')).toBeDefined();
 expect(nodes().some(n=>n.props['aria-label']==='Device notifications')).toBe(false);
});

it('opens GitHub\'s install page from Add repositories and shows that installation when GitHub hands back',async()=>{
 await signInThroughBrowser();
 vi.mocked(CapacitorHttp.request).mockImplementationOnce(async(options:any)=>{hooks.requests.push(options);return {status:200,headers:{},url:options.url,data:{ok:true,installUrl:'https://github.com/apps/diffevidence/installations/new?state=app.1.x.y'}};});
 await screen('PublicGitHubDashboard').props.runtime.connectRepository();
 expect(hooks.requests.at(-1)).toMatchObject({url:ORIGIN+'/api/mobile/github-onboarding/start',method:'POST',headers:expect.objectContaining({Authorization:'Bearer '+TOKEN})});
 expect(Browser.open).toHaveBeenLastCalledWith({url:'https://github.com/apps/diffevidence/installations/new?state=app.1.x.y'});
 expect(JSON.stringify(vi.mocked(Browser.open).mock.calls)).not.toContain(TOKEN.slice(4));
 await hooks.listeners.appUrlOpen({url:'agentproof://github/installed?installation_id=321'});render();
 expect(Browser.close).toHaveBeenCalled();
 expect(screen('PublicGitHubDashboard').props.installationId).toBe('321');
});
it('does not open a non-GitHub install address and reports an unfinished install',async()=>{
 await signInThroughBrowser();vi.mocked(Browser.open).mockClear();
 vi.mocked(CapacitorHttp.request).mockImplementationOnce(async()=>({status:200,headers:{},url:'',data:{installUrl:'https://evil.example/install'}}));
 await screen('PublicGitHubDashboard').props.runtime.connectRepository();render();
 expect(Browser.open).not.toHaveBeenCalled();
 expect(JSON.stringify(tree)).toContain('Repository setup could not be opened');
 await hooks.listeners.appUrlOpen({url:'agentproof://github/installed?result=invalid'});render();
 expect(screen('PublicGitHubDashboard').props.installationId).toBeUndefined();
 expect(JSON.stringify(tree)).toContain('GitHub did not finish the install');
});

it('names the deletion back control by where it returns: sign-in when signed out, the workspace when signed in',async()=>{
 const back=()=>nodes().find(n=>typeof n.type==='function'&&n.type.name==='BackButton');
 tree.props.onClickCapture({target:{closest:()=>({getAttribute:()=>'/account/delete'})},preventDefault:vi.fn()});render();
 expect(back()?.props.label).toBe('Back to sign in');
 back()!.props.onClick();render();expect(screen('WorkspaceSignIn')).toBeDefined();
 await screen('WorkspaceSignIn').props.onSignIn();await hooks.listeners.appUrlOpen({url:'agentproof://auth/callback?code='+'c'.repeat(43)});await settle();await settle();
 render({openDeletion:1});render({openDeletion:1});await settle();
 expect(back()?.props.label).toBe('Back to workspace');
});

it('logs a failed server session release on logout without blocking or showing a message',async()=>{
 const warn=vi.spyOn(console,'warn').mockImplementation(()=>undefined);
 await screen('WorkspaceSignIn').props.onSignIn();await hooks.listeners.appUrlOpen({url:'agentproof://auth/callback?code='+'c'.repeat(43)});await settle();await settle();
 render({openDeletion:1});render({openDeletion:1});await settle();
 vi.mocked(CapacitorHttp.request).mockRejectedValueOnce(new Error('offline'));
 const logout=nodes().find(n=>n.type==='button'&&n.props.className==='native-topbar-action');expect(logout).toBeDefined();
 logout.props.onClick();await settle();await settle();
 expect(screen('WorkspaceSignIn')).toBeDefined();
 expect(warn).toHaveBeenCalledWith('mobile_logout_release_failed',{error:expect.any(String)});
 expect(JSON.stringify(warn.mock.calls)).not.toMatch(/apm_|offline/);
 // Only the usual local sign-out notice; the failed release adds nothing for the user.
 expect(nodes().filter(n=>n.props.role==='status').map(n=>n.props.children)).toEqual(['Signed out on this device.']);
 warn.mockRestore();
});

it('opens the demo from sign-in with no request, push registration or stored token, refuses paid actions, and leaves on Back',async()=>{
 const fetch=vi.fn();vi.stubGlobal('fetch',fetch);
 const {PushNotifications}=await import('@capacitor/push-notifications');
 screen('WorkspaceSignIn').props.onTryDemo();render();await settle();
 const dashboard=screen('PublicGitHubDashboard');expect(dashboard).toBeDefined();
 expect(nodes().some(n=>n.props.className==='native-demo-banner')).toBe(true);
 expect(dashboard.props.deviceSettings).toBeUndefined();
 expect(await (await dashboard.props.runtime.request('/api/dashboard/session')).json()).toEqual({signedIn:true});
 // A paid action is refused in place, with the reason shown.
 const refused=await dashboard.props.runtime.request('/api/dashboard/analyze',{method:'POST',body:'{}'});render();
 expect(refused.status).toBe(403);
 expect(nodes().find(n=>n.props.className==='native-toast')?.props.children).toBe('Not available in the demo. Sign in with GitHub to use it.');
 await dashboard.props.runtime.connectRepository();
 dashboard.props.runtime.navigate('/analyze?launch=x');render();expect(screen('AnalyzeWorkspace')).toBeUndefined();
 // Account deletion and the fictional repository's GitHub pages stay closed.
 const click=(href:string)=>{const event={target:{closest:()=>({getAttribute:()=>href})},preventDefault:vi.fn()};tree.props.onClickCapture(event);render();};
 click('/account/delete');click('https://github.com/sample-org/report-service/pull/27');
 expect(Browser.open).not.toHaveBeenCalled();expect(screen('PublicGitHubDashboard')).toBeDefined();
 expect(CapacitorHttp.request).not.toHaveBeenCalled();expect(CapacitorHttp.post).not.toHaveBeenCalled();expect(fetch).not.toHaveBeenCalled();
 expect(PushNotifications.checkPermissions).not.toHaveBeenCalled();
 expect(SecureStorage.setItem).not.toHaveBeenCalled();expect(hooks.vault.size).toBe(0);
 // Back at the demo's root returns to sign-in; the demo's client answers nothing afterwards.
 hooks.listeners.backButton({});render();
 expect(screen('WorkspaceSignIn')).toBeDefined();expect(screen('PublicGitHubDashboard')).toBeUndefined();
 await expect(dashboard.props.runtime.request('/api/dashboard/session')).rejects.toThrow('Session ended');
});
it('says a demo run gives a prepared sample while it runs and when it ends, and drops the run on leaving',async()=>{
 vi.useFakeTimers();
 try{
  const toast=()=>nodes().find(n=>n.props.className==='native-toast')?.props.children;
  const analyze=()=>screen('PublicGitHubDashboard').props.runtime.request('/api/dashboard/analyze',{method:'POST',body:JSON.stringify({prUrl:'https://github.com/sample-org/report-service/pull/24'})});
  screen('WorkspaceSignIn').props.onTryDemo();render();
  expect((await analyze()).status).toBe(202);render();
  expect(toast()).toBe('Demo run: nothing is analyzed or counted. A prepared sample will appear.');
  await vi.advanceTimersByTimeAsync(5900);render();expect(toast()).toContain('Demo run');
  await vi.advanceTimersByTimeAsync(200);render();expect(toast()).toBe('This is a prepared sample, not a real analysis.');
  await vi.advanceTimersByTimeAsync(3000);render();expect(toast()).toBeUndefined();
  // Leaving during a run: no timer survives, nothing changes on the sign-in screen, and the next demo has no run or report for it.
  nodes().find(n=>n.props.className==='native-demo-banner').props.children[1].props.onClick();render();
  screen('WorkspaceSignIn').props.onTryDemo();render();expect((await analyze()).status).toBe(202);render();
  const resumed=vi.fn();screen('PublicGitHubDashboard').props.runtime.subscribeResume(resumed);
  nodes().find(n=>n.props.className==='native-demo-banner').props.children[1].props.onClick();render();
  expect(vi.getTimerCount()).toBe(0);
  const slots=[...hooks.slots];await vi.advanceTimersByTimeAsync(60_000);render();
  expect(hooks.slots).toEqual(slots);expect(resumed).not.toHaveBeenCalled();expect(toast()).toBeUndefined();expect(screen('WorkspaceSignIn')).toBeDefined();
  screen('WorkspaceSignIn').props.onTryDemo();render();
  const runtime=screen('PublicGitHubDashboard').props.runtime;
  expect((await (await runtime.request('/api/dashboard/reports?repositoryId=9101&scope=history&offset=0')).json())).toMatchObject({jobs:[],reports:[{pullRequestNumber:27},{pullRequestNumber:26},{pullRequestNumber:25}]});
  expect(CapacitorHttp.request).not.toHaveBeenCalled();
 }finally{vi.useRealTimers();}
});
it('leaves the demo from its banner and from Settings sign-out',async()=>{
 screen('WorkspaceSignIn').props.onTryDemo();render();
 nodes().find(n=>n.props.className==='native-demo-banner').props.children[1].props.onClick();render();
 expect(screen('WorkspaceSignIn')).toBeDefined();
 screen('WorkspaceSignIn').props.onTryDemo();render();
 expect((await screen('PublicGitHubDashboard').props.runtime.request('/api/tenants/auth/session',{method:'DELETE'})).ok).toBe(true);render();
 expect(screen('WorkspaceSignIn')).toBeDefined();expect(CapacitorHttp.request).not.toHaveBeenCalled();
});
it('starts in the demo when the welcome screen chose it and no sign-in is stored',async()=>{
 hooks.slots=[];render({startDemo:true});await settle();
 expect(screen('PublicGitHubDashboard')).toBeDefined();expect(Browser.open).not.toHaveBeenCalled();
 expect(nodes().some(n=>n.props.className==='native-demo-banner')).toBe(true);
});
it('asks before the first analysis leaves the device, and Back or sign-out counts as no',async()=>{
 await screen('WorkspaceSignIn')?.props.onSignIn();await hooks.listeners.appUrlOpen({url:'agentproof://auth/callback?code='+'c'.repeat(43)});await settle();await settle();
 const runtime=screen('PublicGitHubDashboard').props.runtime;hooks.requests=[];
 const run=()=>runtime.request('/api/dashboard/analyze',{method:'POST',body:'{}'});
 const analyses=()=>hooks.requests.filter(r=>r.url.endsWith('/dashboard-analyze')).length;
 let call=run();await settle();
 expect(screen('AiConsentDialog')).toBeDefined();expect(analyses()).toBe(0);
 hooks.listeners.backButton?.({});
 expect((await call).status).toBe(403);render();
 expect(screen('AiConsentDialog')).toBeUndefined();expect(screen('PublicGitHubDashboard')).toBeDefined();expect(analyses()).toBe(0);
 call=run();await settle();screen('AiConsentDialog').props.onAnswer(true);
 expect((await call).status).toBe(200);render();expect(analyses()).toBe(1);expect(screen('AiConsentDialog')).toBeUndefined();
 // This harness stores nothing, so the next run asks again; signing out closes the question unsent.
 call=run();await settle();expect(screen('AiConsentDialog')).toBeDefined();
 await runtime.request('/api/tenants/auth/session',{method:'DELETE'});expect((await call).status).toBe(403);render();
 expect(analyses()).toBe(1);expect(screen('AiConsentDialog')).toBeUndefined();expect(screen('WorkspaceSignIn')).toBeDefined();
});

it.each([[409,'shared_workspace'],[503,'unavailable']])('opens the workspace when the deletion check answers %s %s',async(status,value)=>{
 hooks.vault.set(KEY,JSON.stringify({origin:ORIGIN,token:STORED}));
 vi.mocked(CapacitorHttp.request).mockImplementationOnce(async(options:any)=>({status,data:{status:value},headers:{},url:options.url}));
 hooks.slots.forEach(item=>item?.cleanup?.());hooks.slots=[];hooks.effects=[];render();await settle();await settle();await settle();
 expect(screen('PublicGitHubDashboard')).toBeDefined();
});
it('keeps an account whose deletion is in progress on the deletion screen',async()=>{
 hooks.vault.set(KEY,JSON.stringify({origin:ORIGIN,token:STORED}));
 vi.mocked(CapacitorHttp.request).mockImplementationOnce(async(options:any)=>({status:202,data:{status:'pending'},headers:{},url:options.url}));
 hooks.slots.forEach(item=>item?.cleanup?.());hooks.slots=[];hooks.effects=[];render();await settle();await settle();await settle();
 expect(screen('PublicGitHubDashboard')).toBeUndefined();
});
it('asks after sign-in when automatic analysis is already on, and turns it off on refusal',async()=>{
 const original=vi.mocked(CapacitorHttp.request).getMockImplementation()!;
 vi.mocked(CapacitorHttp.request).mockImplementation(async(options:any)=>{
  hooks.requests.push(options);
  if(options.url.endsWith('/repositories'))return {status:200,data:{repositories:[{installationId:42,repositoryId:9,repositoryFullName:'o/r',enabled:true,analysisEnabled:true}]},headers:{},url:options.url};
  return {status:200,data:options.url.endsWith('/deletion')?{status:'ready'}:{},headers:{},url:options.url};
 });
 try{
  await signInThroughBrowser();await settle();await settle();
  expect(screen('AiConsentDialog')?.props.automaticOn).toBe(true);
  screen('AiConsentDialog').props.onAnswer(false);await settle();await settle();await settle();
  expect(hooks.requests.filter(r=>r.method==='PATCH').map(r=>[r.url,r.data])).toEqual([[ORIGIN+'/api/mobile/repository-settings',{installationId:42,repositoryId:9,settings:{analysisEnabled:false}}]]);
  expect(screen('AiConsentDialog')).toBeUndefined();
  expect(nodes().find(n=>n.props.role==='status')?.props.children).toBe('Automatic analysis is off for all repositories. You can turn it on in Settings.');
 }finally{vi.mocked(CapacitorHttp.request).mockImplementation(original);}
});
it('stops the spinner when the account check fails, and starts it again on retry',async()=>{
 hooks.vault.set(KEY,JSON.stringify({origin:ORIGIN,token:STORED}));
 vi.mocked(CapacitorHttp.request).mockImplementationOnce(async()=>{throw new Error('offline');});
 hooks.slots.forEach(item=>item?.cleanup?.());hooks.slots=[];hooks.effects=[];render();await settle();await settle();await settle();
 const spinning=()=>nodes().some(n=>n.props.className==='spin'),button=(label:string)=>nodes().find(n=>n.type==='button'&&n.props.children===label);
 expect(screen('PublicGitHubDashboard')).toBeUndefined();
 expect(spinning()).toBe(false);
 const said=()=>nodes().filter(n=>n.props.children==='Account status could not be verified. Try again.');
 expect(said()).toHaveLength(1);expect(button('Log out')).toBeDefined();
 button('Try again').props.onClick();render();
 expect(spinning()).toBe(true);expect(said()).toHaveLength(0);
 await settle();await settle();
 expect(screen('PublicGitHubDashboard')).toBeDefined();
});
