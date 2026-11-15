import {afterEach, beforeEach, expect, it, vi} from 'vitest';
import {paidBudgetCheckDiagnostics, paidProviderCall, withPaidAnalysis} from './paid-budget';

const config={timeZone:'Asia/Seoul',krwPerUsd:'1500',validUntil:'2099-01-01T00:00:00Z',prices:{'openai/gpt-6-luna':{inputUsdPerMillion:'0.1',outputUsdPerMillion:'0.5',callReserveKrw:'50',source:'https://developers.openai.com/api/docs/pricing'}}};
type Check=()=>Promise<Response>;
beforeEach(()=>vi.useFakeTimers());
afterEach(()=>{vi.useRealTimers();vi.unstubAllGlobals();vi.unstubAllEnvs();});

async function active(check:Check){
 vi.stubEnv('AGENTPROOF_CONTROL_PLANE_SUPABASE_URL','https://budget.invalid');
 vi.stubEnv('AGENTPROOF_CONTROL_PLANE_SUPABASE_SERVICE_ROLE_KEY','PRIVATE_KEY');
 const actions:Record<string,unknown>[]=[],checks:number[]=[];
 vi.stubGlobal('fetch',vi.fn(async(_url,init)=>{
  const b=JSON.parse(String(init?.body));actions.push(b);
  if(b.p_action==='config')return Response.json({allowed:true,config});
  if(b.p_action==='check'){checks.push(Date.now());return check();}
  return Response.json({allowed:true});
 }));
 let signal!:AbortSignal,finish!:(value:string)=>void,started!:()=>void,diagnostics:ReturnType<typeof paidBudgetCheckDiagnostics>;
 const ready=new Promise<void>(resolve=>started=resolve);
 const invoke=vi.fn(async(s:AbortSignal)=>{signal=s;started();return new Promise<string>(resolve=>finish=resolve);});
 const result=withPaidAnalysis('PRIVATE_REQUEST',async()=>{
  try{return await paidProviderCall({provider:'openai',model:'gpt-6-luna',invoke,usage:()=>({input:100,output:50})});}
  finally{diagnostics=paidBudgetCheckDiagnostics();}
 }).then(value=>({value}),error=>({error}));
 await ready;
 return {actions,checks,invoke,signal,result,finish,diagnostics:()=>diagnostics};
}

const faults:Record<string,Check>={
 connection:async()=>{throw new TypeError('PRIVATE_NETWORK_DETAILS');},
 timeout:async()=>{throw new DOMException('PRIVATE_TIMEOUT_DETAILS','TimeoutError');},
 malformed:async()=>new Response('PRIVATE_INVALID_JSON'),
 abnormal:async()=>Response.json({allowed:true},{status:500}),
 conflict:async()=>Response.json({error:'PRIVATE_SQL_DETAILS'},{status:409})
};

it.each(Object.entries(faults).flatMap(([kind,fail])=>[1,2].map(count=>({kind,fail,count}))))('tolerates $count consecutive $kind failures at the existing cadence',async({fail,count})=>{
 const f=await active(fail);
 await vi.advanceTimersByTimeAsync(999);expect(f.checks).toHaveLength(0);
 await vi.advanceTimersByTimeAsync(count*1000-999);
 expect(f.checks).toHaveLength(count);expect(f.signal.aborted).toBe(false);
 expect(f.checks.slice(1).every((t,i)=>t-f.checks[i]===1000)).toBe(true);
 f.finish('ok');expect(await f.result).toEqual({value:'ok'});
 expect(f.diagnostics()).toEqual({transientFailures:count,toleratedFailures:count});
 expect(f.actions.filter(a=>a.p_action==='settle')).toEqual([expect.objectContaining({p_charge:53})]);
 expect(vi.getTimerCount()).toBe(0);
 expect(paidBudgetCheckDiagnostics()).toBeUndefined();
});

it('aborts at the third consecutive transient and retains the full unknown reservation',async()=>{
 const sequence=[faults.connection,faults.malformed,faults.abnormal];
 const f=await active(()=>sequence.shift()!());
 await vi.advanceTimersByTimeAsync(2999);expect(f.signal.aborted).toBe(false);expect(f.checks).toHaveLength(2);
 await vi.advanceTimersByTimeAsync(1);
 expect(await f.result).toMatchObject({error:{code:'budget_store_unavailable'}});
 expect(f.signal.aborted).toBe(true);expect(f.checks).toHaveLength(3);
 expect(f.diagnostics()).toEqual({transientFailures:3,toleratedFailures:2});
 expect(f.actions.filter(a=>a.p_action==='settle')).toEqual([expect.objectContaining({p_charge:null})]);
 // A provider ignoring abort cannot convert the unknown settlement into known usage later.
 f.finish('late');await vi.advanceTimersByTimeAsync(10_000);
 expect(f.actions.filter(a=>a.p_action==='settle')).toHaveLength(1);expect(f.checks).toHaveLength(3);
 expect(JSON.stringify(f.diagnostics())).not.toContain('PRIVATE');
});

it('resets consecutive failures after every successful allowed check',async()=>{
 let n=0;const f=await active(async()=>++n%3===0?Response.json({allowed:true}):faults.connection());
 await vi.advanceTimersByTimeAsync(6000);
 expect(f.signal.aborted).toBe(false);expect(f.checks).toHaveLength(6);
 f.finish('ok');expect(await f.result).toEqual({value:'ok'});
 expect(f.diagnostics()).toEqual({transientFailures:4,toleratedFailures:4});
});

it.each([
 {reason:'hard_pause',status:200,code:'hard_pause'},
 {reason:'soft_stop',status:200,code:'soft_stop'},
 {reason:'duplicate',status:200,code:'duplicate'},
 {reason:'unsupported_background',status:200,code:'unsupported_background'},
 {reason:'other_denial',status:200,code:'budget_unavailable'},
 {reason:'hard_pause',status:409,code:'hard_pause'}
])('aborts immediately on explicit $reason denial (HTTP $status)',async({reason,status,code})=>{
 const f=await active(async()=>Response.json({allowed:false,reason},{status}));
 await vi.advanceTimersByTimeAsync(1000);
 expect(await f.result).toMatchObject({error:{code}});expect(f.checks).toHaveLength(1);
 expect(f.diagnostics()).toEqual({transientFailures:0,toleratedFailures:0});
 expect(f.actions.find(a=>a.p_action==='settle')).toMatchObject({p_charge:null});
});

it('ignores a check failure arriving after provider completion',async()=>{
 let reject!:(error:Error)=>void;
 const f=await active(()=>new Promise((_resolve,r)=>reject=r));
 await vi.advanceTimersByTimeAsync(1000);expect(f.checks).toHaveLength(1);
 f.finish('ok');expect(await f.result).toEqual({value:'ok'});
 reject(Error('PRIVATE_LATE_FAILURE'));await vi.advanceTimersByTimeAsync(10_000);
 expect(f.diagnostics()).toEqual({transientFailures:0,toleratedFailures:0});expect(f.signal.aborted).toBe(false);
 expect(f.actions.filter(a=>a.p_action==='settle')).toHaveLength(1);expect(f.checks).toHaveLength(1);
});
