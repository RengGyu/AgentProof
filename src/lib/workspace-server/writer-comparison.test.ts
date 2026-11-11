import {beforeEach,afterEach,it,expect,vi} from 'vitest';
import {createWriterComparisonHandlers} from './writer-comparison';
import {createTenantAuthSessionForMember,clearTenantAuthSessionsForTests,revokeTenantAuthSession} from '../tenant-auth';
import {writerComparisonCases} from '../../../scripts/purpose-writer-comparison-fixtures';
let cookie:string,other:string,member:string;
const id='12345678-1234-4234-8234-123456789abc';
const body=()=>({topic:'behavior',locale:'ko',mode:'both',runId:id,confirmed:true});
function req(method='POST',value:unknown=body(),session=cookie,headers:Record<string,string>={}){
 return new Request('https://app.test/api/experiments/writer'+(method==='GET'&&value?'?runId='+String(value):''),{method,headers:{origin:'https://app.test','content-type':'application/json',cookie:session,'x-agentproof-csrf':'same-origin',...headers},...(method==='POST'?{body:JSON.stringify(value)}:{})});
}
function reply(init?:RequestInit){
 const p=JSON.parse(String(init?.body)),view=JSON.parse(p.input[1].content);let value:any;
 if(p.text.format.name==='reader_comparison_v1')value={status:'ok',units:view.units.map((u:any)=>({clauseId:u.clauseId,title:null,changes:[{text:u.statements[0].text,from:[u.statements[0].address]}],essentials:[]}))};
 else {const s=writerComparisonCases().find(s=>(s.finalRequest.spec as any).sourceBundleHash===view.spec.sourceBundleHash)!;value=structuredClone(s.baselineWire);value.units.forEach((u:any)=>u.readerPresentation={title:null,changes:[{text:u.readerPoints[0].text,from:['change:0']}],essentials:[]});}
 return Response.json({model:'deepseek-flash',status:'completed',usage:{input_tokens:100,output_tokens:20,total_tokens:120,output_tokens_details:{reasoning_tokens:12}},output:[{type:'message',content:[{type:'output_text',text:JSON.stringify(value)}]}]});
}
beforeEach(async()=>{
 vi.stubEnv('AGENTPROOF_TENANT_AUTH_ALLOW_MEMORY','true');
 for(const k of ['AGENTPROOF_CONTROL_PLANE_SUPABASE_URL','AGENTPROOF_ONBOARDING_SUPABASE_URL','SUPABASE_URL','AGENTPROOF_TENANT_ACCOUNTS_SUPABASE_URL'])vi.stubEnv(k,'');
 vi.stubEnv('AGENTPROOF_BILLING_BETA_ENFORCEMENT_ENABLED','false');vi.stubEnv('AGENTPROOF_USAGE_QUOTA_ENFORCEMENT_ENABLED','false');
 vi.stubEnv('AGENTPROOF_TENANT_ACCOUNTS',JSON.stringify(['tenant_a','tenant_b'].map(tenantId=>({tenantId,name:'Fixture',status:'active',plan:'beta',members:[{memberId:'github:1',role:'owner',status:'active'},{memberId:'github:2',role:'member',status:'active'}]}))));
 cookie=(await createTenantAuthSessionForMember({tenantId:'tenant_a',memberId:'github:1'})).sessionCookie;
 other=(await createTenantAuthSessionForMember({tenantId:'tenant_b',memberId:'github:1'})).sessionCookie;
 member=(await createTenantAuthSessionForMember({tenantId:'tenant_a',memberId:'github:2'})).sessionCookie;
});
afterEach(()=>{clearTenantAuthSessionsForTests();vi.unstubAllEnvs();vi.restoreAllMocks();vi.useRealTimers();});
it('requires current durable login/admin and CSRF; safe catalog reads cost0',async()=>{
 const fetchFn=vi.fn(async(_u,init)=>reply(init)),h=createWriterComparisonHandlers({apiKey:()=> 'mock-key',fetchFn});
 expect((await h.GET(req('GET',null,''))).status).toBe(401);
 expect((await h.POST(req('POST',body(),''))).status).toBe(401);
 expect((await h.POST(req('POST',body(),cookie,{origin:'https://evil.test'}))).status).toBe(403);
 expect((await h.POST(req('POST',body(),member))).status).toBe(403);
 const r=await h.GET(req('GET',null));expect(r.status).toBe(200);const c=await r.json();expect(c).toMatchObject({source:'synthetic',supportsStoredReports:false,maxCalls:2});expect(c.cases).toHaveLength(6);
 expect(fetchFn).not.toHaveBeenCalled();await revokeTenantAuthSession({cookieHeader:cookie});expect((await h.POST(req())).status).toBe(401);
});
it.each([{prompt:'arbitrary private code'},{tenantId:'tenant_b'},{reportId:'private-report'},{repositoryId:123},{source:'private'},{confirmed:false},{mode:'batch12'},{locale:'ja'},{topic:'PR45'}])('denies arbitrary/private selectors and missing confirmation %j',async extra=>{
 const fetchFn=vi.fn(),h=createWriterComparisonHandlers({apiKey:()=> 'mock',fetchFn});expect((await h.POST(req('POST',{...body(),...extra}))).status).toBe(400);expect(fetchFn).not.toHaveBeenCalled();
});
it('runs actual harness B+C exactly2 with shared packet hash; result GET is member/tenant isolated and no-store',async()=>{
 const fetchFn=vi.fn(async(_u,init)=>reply(init)),h=createWriterComparisonHandlers({apiKey:()=> 'mock-key',fetchFn});
 const response=await h.POST(req());expect(response.status).toBe(200);const r=await response.json();expect(r).toMatchObject({runId:id,state:'complete',source:'synthetic',mode:'both',model:'deepseek-flash',effort:'high',maxOutputTokens:32768});
 expect(r.results).toHaveLength(2);expect(r.results.every((x:any)=>x.metrics.outcome==='ok')).toBe(true);expect(fetchFn).toHaveBeenCalledTimes(2);
 expect(r.packetHash).toMatch(/^[a-f0-9]{64}$/);expect(r.results.map((x:any)=>x.metrics.analysisHash)).toEqual([r.analysisHash,r.analysisHash]);
 expect(r.results[0].metrics).toMatchObject({wallMs:expect.any(Number),providerMs:expect.any(Number),usage:{input:100,output:20,reasoning:12}});
 expect(response.headers.get('cache-control')).toBe('private, no-store');expect(JSON.stringify(r)).not.toMatch(/mock-key|Authorization|reasoning_text|tenant_a/);
 expect((await h.GET(req('GET',id,other))).status).toBe(404);expect((await h.GET(req('GET',id))).status).toBe(200);
 expect((await h.POST(req())).status).toBe(409);expect(fetchFn).toHaveBeenCalledTimes(2);
});
it.each(['B','C'])('explicit single mode %s makes only1 call',async mode=>{
 const fetchFn=vi.fn(async(_u,init)=>reply(init)),h=createWriterComparisonHandlers({apiKey:()=> 'mock',fetchFn});
 expect((await (await h.POST(req('POST',{...body(),mode}))).json()).results).toHaveLength(1);expect(fetchFn).toHaveBeenCalledTimes(1);
});
it('locks concurrent clicks/another run and reports checking state; never resends after network abort',async()=>{
 const pending:Array<()=>void>=[],fetchFn=vi.fn((_u,init)=>new Promise<Response>(resolve=>pending.push(()=>resolve(reply(init))))),h=createWriterComparisonHandlers({apiKey:()=> 'mock',fetchFn});
 const running=h.POST(req());for(let i=0;i<100&&pending.length<2;i++)await new Promise(r=>setTimeout(r,1));expect(pending).toHaveLength(2);
 expect((await h.POST(req())).status).toBe(409);expect((await h.POST(req('POST',{...body(),runId:'12345678-1234-4234-8234-123456789abd'}))).status).toBe(409);
 expect(await (await h.GET(req('GET',id))).json()).toMatchObject({state:'running'});pending.forEach(f=>f());await running;expect(fetchFn).toHaveBeenCalledTimes(2);
});
it('missing key, payload bounds and existing billing gate fail before model calls',async()=>{
 const fetchFn=vi.fn(),h=createWriterComparisonHandlers({apiKey:()=>'',fetchFn});expect((await h.POST(req())).status).toBe(503);
 expect((await h.POST(req('POST',{...body(),extra:'x'.repeat(3000)}))).status).toBe(413);
 const enabled=createWriterComparisonHandlers({apiKey:()=> 'mock',fetchFn});vi.stubEnv('AGENTPROOF_BILLING_BETA_ENFORCEMENT_ENABLED','true');expect((await enabled.POST(req())).status).toBe(403);expect(fetchFn).not.toHaveBeenCalled();
});
it('revocation during calls withholds results; provider JSON failures remain bounded and no retry',async()=>{
 const fetchFn=vi.fn(async(_u,init)=>{await revokeTenantAuthSession({cookieHeader:cookie});return reply(init);}),h=createWriterComparisonHandlers({apiKey:()=> 'mock',fetchFn});
 expect((await h.POST(req())).status).toBe(401);expect(fetchFn).toHaveBeenCalledTimes(2);
 cookie=(await createTenantAuthSessionForMember({tenantId:'tenant_a',memberId:'github:1'})).sessionCookie;
 const badFetch=vi.fn(async()=>Response.json({model:'deepseek-flash',status:'completed',usage:{input_tokens:100,output_tokens:20,total_tokens:120},output:[{type:'message',content:[{type:'output_text',text:'RAW_PRIVATE_CANARY'}]}]}));
 const broken=createWriterComparisonHandlers({apiKey:()=> 'mock',fetchFn:badFetch});const r=await broken.POST(req());expect(r.status).toBe(200);const text=await r.text();expect(text).toContain('invalid_output');expect(text).not.toContain('RAW_PRIVATE_CANARY');expect(badFetch).toHaveBeenCalledTimes(2);
});
it('uses one shared300s window and records timeout/unknown usage without serial extra time',async()=>{
 vi.useFakeTimers();const fetchFn=vi.fn(()=>new Promise<Response>(()=>{})),h=createWriterComparisonHandlers({apiKey:()=> 'mock',fetchFn});
 const pending=h.POST(req());for(let i=0;i<100;i++)await Promise.resolve();await vi.advanceTimersByTimeAsync(300000);
 const r=await (await pending).json();expect(r.results.map((x:any)=>x.metrics.outcome)).toEqual(['deadline','deadline']);expect(r.results.every((x:any)=>x.metrics.usage===null)).toBe(true);expect(fetchFn).toHaveBeenCalledTimes(2);
});
