import type { PushNotificationsPlugin } from '@capacitor/push-notifications';
import type { WorkspaceClient } from '../../src/lib/workspace-client';
import { readAppLanguage } from '../../src/lib/app-language';
/** unsupported: the server has no push credentials for this platform, so the app shows no notification control. */
export type PushState='off'|'on'|'denied'|'unavailable'|'unsupported';
let osCleanup:Promise<unknown>=Promise.resolve();
// Android's unregister() needs Firebase and throws natively (crashing the app) when push was never set up.
// Only undo a registration this process actually started.
let nativeRegistered=false;
const stopNative=(plugin:PushNotificationsPlugin)=>{if(!nativeRegistered)return Promise.resolve(true);nativeRegistered=false;return plugin.unregister().then(()=>true,()=>false);};
/** How long a resume leaves a just-enabled registration alone while its token is on the way. */
const TOKEN_WAIT_MS=15_000;
const reportId=(v:unknown):v is string=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,200}$/.test(v);
/** Only the random installation ID is durable locally. Provider/session tokens stay out of JS storage. */
export function pushDeviceId(storage:Storage) {
 const existing=storage.getItem('agentproof.push.device.v1');
 if(existing&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(existing))return existing;
 const id=crypto.randomUUID();storage.setItem('agentproof.push.device.v1',id);return id;
}
export function createPushRegistration(options:{plugin:PushNotificationsPlugin;runtime:WorkspaceClient;platform:'ios'|'android';deviceId:string;onState:(s:PushState)=>void;canDisplay?:()=>Promise<boolean>}) {
 let disposed=false,enabled=false,version=0,chain=Promise.resolve();
 // The OS permission dialog closing makes the app active again. That resume must not overtake the enable it
 // belongs to: the server still says off, and the first token would be thrown away.
 let enablingUntil=0;
 const listeners:Array<{remove():Promise<void>}>=[];
 const request=async(method:string,token?:string)=>{
  const r=await options.runtime.request('/api/mobile/push-devices'+(method==='GET'?'?deviceId='+options.deviceId+'&platform='+options.platform:''),{method,...(method==='GET'?{}:{body:JSON.stringify({deviceId:options.deviceId,...(token?{platform:options.platform,token}:{})})})});
  if(!r.ok)throw Error('push_settings_unavailable');return r.json();
 };
 const set=(s:PushState)=>{if(!disposed)options.onState(s);};
 const registration=async({value}:{value:string})=>{
  const own=version;
  // Serial writes ensure late rotation cannot put the old token back after disable.
  chain=chain.catch(()=>{}).then(async()=>{if(disposed||!enabled||own!==version)return;
   try{const stored=await request('POST',value);if(stored.enabled!==true||stored.available!==true)throw Error('push_settings_unavailable');if(!disposed&&enabled&&own===version)set('on');}catch{if(own===version)set('unavailable');}
   finally{enablingUntil=0;}
  });await chain;
 };
 let listenersReady=true;
 const ready=(async()=>{
  await osCleanup;
  for(const [event,callback] of [['registration',registration],['registrationError',()=>{enablingUntil=0;if(enabled)set('unavailable');}]] as const){
   const listener=await options.plugin.addListener(event as 'registration',callback as (token:{value:string})=>void);
   if(disposed)void listener.remove();else listeners.push(listener);
  }
 })().catch(()=>{listenersReady=false;set('unavailable');});
 async function disable() {
  ++version;enabled=false;enablingUntil=0;
  const stopped=stopNative(options.plugin);
  // Stop OS delivery now; serialize OFF after any in-flight server registration.
  chain=chain.catch(()=>{}).then(async()=>{await request('DELETE');});
  let failed=false;try{await chain;}catch{failed=true;}
  if(!await stopped)failed=true;
  await options.plugin.removeAllDeliveredNotifications().catch(()=>{});
  set(failed?'unavailable':'off');
 }
 async function resume() {
  if(Date.now()<enablingUntil)return;
  const own=++version;await ready;if(disposed||!listenersReady)return;
  try {
   const stored=await request('GET');if(disposed||own!==version)return;
   if(stored.available!==true){set('unsupported');return;}
   enabled=stored.enabled===true;
   if(!enabled){set('off');return;}
   const permission=await options.plugin.checkPermissions();if(disposed||own!==version)return;
   if(permission.receive!=='granted'||options.canDisplay&&!await options.canDisplay()){await disable();set('denied');return;}
   nativeRegistered=true;await options.plugin.register();
  }catch{set('unavailable');}
 }
 async function enable() {
  const own=++version;enablingUntil=Infinity;let waitingForToken=false;
  try {
   await ready;if(disposed||!listenersReady)return;
   const stored=await request('GET');if(disposed||own!==version)return;
   if(stored.available!==true){set('unsupported');return;}
   let permission=await options.plugin.checkPermissions();
   if(permission.receive==='prompt'||permission.receive==='prompt-with-rationale')permission=await options.plugin.requestPermissions();
   if(disposed||own!==version)return;
   if(permission.receive!=='granted'){enabled=false;set('denied');return;}
   if(options.canDisplay&&!await options.canDisplay()){await disable();set('denied');return;}
   enabled=true;
   if(options.platform==='android')await options.plugin.createChannel({id:'reports',name:readAppLanguage()==='ko'?'보고서':'Reports',importance:4,visibility:0});
   nativeRegistered=true;waitingForToken=true;enablingUntil=Date.now()+TOKEN_WAIT_MS;await options.plugin.register();
  }catch{waitingForToken=false;set('unavailable');}
  finally{if(!waitingForToken)enablingUntil=0;}
 }
 function dispose() {
  if(disposed)return;disposed=true;enabled=false;++version;
  for(const listener of listeners)void listener.remove();
  // Best-effort OS cleanup; offline server/OS revocation can remain unconfirmed.
  osCleanup=osCleanup.catch(()=>{}).then(()=>stopNative(options.plugin)).then(()=>options.plugin.removeAllDeliveredNotifications().catch(()=>{}));
 }
 return {resume,enable,disable,dispose};
}
export function reportFromPush(data:unknown):string|null {
 if(!data||typeof data!=='object'||!('reportId' in data))return null;
 const id=(data as {reportId?:unknown}).reportId;return reportId(id)?id:null;
}
/** iOS only: Android's removeDeliveredNotifications crashes on a notification without an ID.
 *  Rejects until this process has registered for push; the dashboard asks again with its next activity refresh. */
export async function clearDeliveredReport(plugin:PushNotificationsPlugin,report:string) {
 try {
  const {notifications}=await plugin.getDeliveredNotifications();
  const own=notifications.filter(n=>n.id&&reportFromPush(n.data)===report);
  if(own.length)await plugin.removeDeliveredNotifications({notifications:own});
 }catch{/* The notification stays in the notification centre. */}
}
