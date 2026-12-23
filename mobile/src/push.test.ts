import {expect,it,vi} from 'vitest';
import {clearDeliveredReport,createPushRegistration,reportFromPush} from './push';
const id='00000000-0000-4000-8000-000000000001';
function fixture(){const callbacks:any={},states:string[]=[],writes:any[]=[];const plugin:any={addListener:vi.fn(async(n:string,f:any)=>{callbacks[n]=f;return {remove:vi.fn(async()=>{})};}),checkPermissions:vi.fn(async()=>({receive:'granted'})),requestPermissions:vi.fn(async()=>({receive:'granted'})),register:vi.fn(async()=>{}),unregister:vi.fn(async()=>{}),removeAllDeliveredNotifications:vi.fn(async()=>{}),createChannel:vi.fn(async()=>{})};const runtime:any={request:vi.fn(async(p:string,i:any)=>{writes.push([p,i]);return Response.json({enabled:i.method==='POST',available:true});})};const registration=createPushRegistration({plugin,runtime,platform:'android',deviceId:id,onState:s=>states.push(s)});return {plugin,runtime,callbacks,states,writes,registration};}
it('does not prompt on login/resume; only an explicit enable requests OS permission',async()=>{
 const x=fixture();await x.registration.resume();expect(x.plugin.requestPermissions).not.toHaveBeenCalled();expect(x.plugin.register).not.toHaveBeenCalled();
 x.plugin.checkPermissions.mockResolvedValue({receive:'prompt'});await x.registration.enable();expect(x.plugin.requestPermissions).toHaveBeenCalledTimes(1);
 await x.callbacks.registration({value:'first-token'});await x.callbacks.registration({value:'rotated-token'});
 expect(x.writes.filter(([,i])=>i.method==='POST').map(([,i])=>JSON.parse(i.body).token)).toEqual(['first-token','rotated-token']);expect(x.states.at(-1)).toBe('on');
 await x.registration.disable();expect(x.writes.at(-1)[1].method).toBe('DELETE');expect(x.plugin.unregister).toHaveBeenCalledTimes(1);
});
it('does not send a token after denied permission, logout, or late registration',async()=>{
 const x=fixture();x.plugin.checkPermissions.mockResolvedValue({receive:'denied'});await x.registration.enable();await x.callbacks.registration({value:'private-token'});
 expect(x.writes.every(([,i])=>i.method==='GET')).toBe(true);expect(x.states.at(-1)).toBe('denied');
 x.registration.dispose();await x.callbacks.registration({value:'private-token'});expect(x.writes.every(([,i])=>i.method==='GET')).toBe(true);expect(x.plugin.unregister).not.toHaveBeenCalled();
});
it('never calls the native unregister when this process did not register (Android crashes without Firebase)',async()=>{
 const x=fixture();x.runtime.request.mockResolvedValue(Response.json({enabled:true,available:true}));x.plugin.checkPermissions.mockResolvedValue({receive:'denied'});
 await x.registration.resume();x.registration.dispose();await new Promise(r=>setTimeout(r,0));
 const y=fixture();x.runtime.request.mockResolvedValue(Response.json({enabled:false,available:false}));await y.registration.disable();y.registration.dispose();await new Promise(r=>setTimeout(r,0));
 expect(x.plugin.unregister).not.toHaveBeenCalled();expect(y.plugin.unregister).not.toHaveBeenCalled();
});
it('turns an OS permission revocation into a server opt-out without prompting again',async()=>{
 const x=fixture();x.runtime.request.mockResolvedValue(Response.json({enabled:true,available:true}));x.plugin.checkPermissions.mockResolvedValue({receive:'denied'});await x.registration.resume();
 expect(x.plugin.requestPermissions).not.toHaveBeenCalled();expect(x.writes.filter(([,i])=>i.method==='POST')).toHaveLength(0);expect(x.runtime.request.mock.calls.some(([,i]:any)=>i.method==='DELETE')).toBe(true);expect(x.states.at(-1)).toBe('denied');
});
it('keeps registry failures visible without exposing arbitrary exception text',async()=>{
 const x=fixture();x.runtime.request.mockRejectedValue(new Error('private-secret-canary'));await x.registration.resume();expect(x.states.at(-1)).toBe('unavailable');expect(JSON.stringify(x.states)).not.toContain('private-secret');
});
it('accepts only an opaque report ID, never a notification URL, path or session',()=>{
 expect(reportFromPush({reportId:'tenant_a_report_123',url:'https://evil.example'})).toBe('tenant_a_report_123');
 for(const data of [null,{url:'/reports/x'},{reportId:'../admin'},{reportId:'https://evil.example'}])expect(reportFromPush(data)).toBeNull();
});

it('does not claim On from a 200 registry response that did not acknowledge registration',async()=>{
 const x=fixture();await x.registration.enable();x.runtime.request.mockResolvedValueOnce(Response.json({enabled:false,available:true}));await x.callbacks.registration({value:'token'});expect(x.states.at(-1)).toBe('unavailable');
});
it('checks Android display permission even when the OS runtime permission API reports granted',async()=>{
 const x=fixture();const registration=createPushRegistration({plugin:x.plugin,runtime:x.runtime,platform:'android',deviceId:id,onState:s=>x.states.push(s),canDisplay:async()=>false});
 await registration.enable();expect(x.plugin.register).not.toHaveBeenCalled();expect(x.states.at(-1)).toBe('denied');
});

it('reports unsupported, not a failure, when the server has no push credentials for this platform',async()=>{
 const x=fixture();x.runtime.request.mockImplementation(async()=>Response.json({enabled:false,available:false}));
 await x.registration.resume();expect(x.states.at(-1)).toBe('unsupported');
 await x.registration.enable();expect(x.states.at(-1)).toBe('unsupported');
});

it('keeps the first registration when closing the permission dialog resumes the app, before and after the prompt answers',async()=>{
 const x=fixture();x.plugin.checkPermissions.mockResolvedValue({receive:'prompt'});let answer!:(v:any)=>void;x.plugin.requestPermissions.mockReturnValue(new Promise(r=>{answer=r;}));
 const enabling=x.registration.enable();await new Promise(r=>setTimeout(r,0));
 await x.registration.resume();answer({receive:'granted'});await enabling;await x.registration.resume();
 await x.callbacks.registration({value:'first-token'});
 expect(x.writes.filter(([,i])=>i.method==='POST').map(([,i])=>JSON.parse(i.body).token)).toEqual(['first-token']);expect(x.states.at(-1)).toBe('on');expect(x.states).not.toContain('off');
 // Once the token is stored, a later resume checks the server again.
 const before=x.runtime.request.mock.calls.length;await x.registration.resume();expect(x.runtime.request.mock.calls.length).toBeGreaterThan(before);
});
it('checks the server again on resume after a denied prompt or a failed registration',async()=>{
 const x=fixture();x.plugin.checkPermissions.mockResolvedValue({receive:'denied'});await x.registration.enable();
 let before=x.runtime.request.mock.calls.length;await x.registration.resume();expect(x.runtime.request.mock.calls.length).toBeGreaterThan(before);
 const y=fixture();await y.registration.enable();y.callbacks.registrationError({error:'x'});expect(y.states.at(-1)).toBe('unavailable');
 before=y.runtime.request.mock.calls.length;await y.registration.resume();expect(y.runtime.request.mock.calls.length).toBeGreaterThan(before);
});
it('removes only the opened report\'s delivered notifications, and never one without an ID',async()=>{
 const same={id:'same',data:{reportId:'report_1',eventKind:'report_ready'}},again={id:'again',data:{reportId:'report_1'}};
 const plugin:any={getDeliveredNotifications:vi.fn(async()=>({notifications:[same,{id:'other',data:{reportId:'report_2'}},{id:'failed',data:{eventKind:'analysis_failed'}},{data:{reportId:'report_1'}},{id:'',data:{reportId:'report_1'}},{id:'no-data'},again]})),removeDeliveredNotifications:vi.fn(async()=>{})};
 await clearDeliveredReport(plugin,'report_1');expect(plugin.removeDeliveredNotifications.mock.calls).toEqual([[{notifications:[same,again]}]]);
 await clearDeliveredReport(plugin,'report_3');expect(plugin.removeDeliveredNotifications).toHaveBeenCalledTimes(1);
});
it('stays silent when the notification centre cannot be read or changed',async()=>{
 const plugin:any={getDeliveredNotifications:vi.fn(async()=>{throw Error('not registered');}),removeDeliveredNotifications:vi.fn(async()=>{throw Error('refused');})};
 await expect(clearDeliveredReport(plugin,'report_1')).resolves.toBeUndefined();expect(plugin.removeDeliveredNotifications).not.toHaveBeenCalled();
 plugin.getDeliveredNotifications.mockResolvedValue({notifications:[{id:'same',data:{reportId:'report_1'}}]});
 await expect(clearDeliveredReport(plugin,'report_1')).resolves.toBeUndefined();expect(plugin.removeDeliveredNotifications).toHaveBeenCalledTimes(1);
});
