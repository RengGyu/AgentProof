import { beforeAll, beforeEach, afterEach, afterAll, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { createHash, randomUUID } from 'node:crypto';
import {withPaidAnalysis} from './paid-budget';
import {createRuntimePurposeOptions} from './purpose-runtime';

// Optional local PostgreSQL WASM engine; never connects to the configured service DB.
// Set AGENTPROOF_TEST_PGLITE_MODULE to an installed PGlite ESM entrypoint.
const modulePath=process.env.AGENTPROOF_TEST_PGLITE_MODULE;
const config={timeZone:'Asia/Seoul',krwPerUsd:'1000',validUntil:'2099-01-01T00:00:00Z',prices:{'openai/gpt-6-luna':{inputUsdPerMillion:'1',outputUsdPerMillion:'5',callReserveKrw:'1',source:'https://fixture.invalid'}}};
type DB={exec:(sql:string)=>Promise<unknown>;query:(sql:string,args?:unknown[])=>Promise<{rows:Record<string,any>[]}>;close:()=>Promise<void>};
let db:DB;
const key=(value:string)=>createHash('sha256').update(value).digest('hex');
const owner=randomUUID();
const call=async(action:string,run:string|null=null,id:string|null=null,reserve:number|null=null,charge:number|null=null,who=owner)=>{
 const result=await db.query('select public.agentproof_paid_budget($1,$2,$3,$4,$5,$6,$7) as result',[action,run?key(run):null,who,id,reserve,charge,config]);
 return result.rows[0].result;
};

describe.skipIf(!modulePath)('durable paid budget SQL',()=>{
 beforeAll(async()=>{
  const {PGlite}=await import(/* @vite-ignore */ modulePath!);
  db=new PGlite();
  await db.exec('create role anon; create role authenticated; create role service_role;');
  await db.exec(readFileSync('supabase/migrations/202609220001_paid_analysis_budget.sql','utf8'));
  await db.exec(readFileSync('supabase/migrations/202611200001_paid_generation_retry.sql','utf8'));
  await db.exec(readFileSync('supabase/migrations/202612150001_paid_generation_retry_rate_limit.sql','utf8'));
 });
 beforeEach(async()=>{
  await db.exec('truncate public.agentproof_paid_generation_attempts,public.agentproof_paid_budget_calls,public.agentproof_paid_budget_runs,public.agentproof_paid_budget_months;');
  await db.query('update public.agentproof_paid_budget_settings set config=$1,paused=false',[config]);
 });
 afterEach(()=>{vi.unstubAllGlobals();vi.unstubAllEnvs();});
 afterAll(async()=>db?.close());
 it('admits below 30,000, blocks at/after it, but allows an existing run to finish',async()=>{
  const first=randomUUID();
  expect((await call('reserve','old',first,29_000_000)).allowed).toBe(true);
  expect((await call('reserve','new',randomUUID(),1_000_000)).allowed).toBe(true);
  expect(await call('reserve','blocked',randomUUID(),1)).toMatchObject({allowed:false,reason:'soft_stop',reservedMilliKrw:30_000_000});
  expect((await call('reserve','old',randomUUID(),1_000_000)).allowed).toBe(true);
  expect((await call('settle','old',first,null,29_000_000)).allowed).toBe(true);
  expect((await call('close','old')).allowed).toBe(true);
 });
 it('does not let two concurrent admissions spend the same remaining budget',async()=>{
  await call('reserve','seed',randomUUID(),29_000_000);
  const results=await Promise.all(['a','b'].map(run=>call('reserve',run,randomUUID(),1_000_000)));
  expect(results.filter(r=>r.allowed)).toHaveLength(1);
 });
 it('rejects duplicate owners, duplicate call IDs, and replay of a closed run',async()=>{
  const id=randomUUID();await call('reserve','same',id,1000);
  expect((await call('reserve','same',randomUUID(),1000,null,randomUUID())).reason).toBe('duplicate');
  expect((await call('reserve','same',id,1000)).reason).toBe('duplicate');
  await call('close','same');
  expect((await call('reserve','same',randomUUID(),1000)).reason).toBe('duplicate');
 });
 it('latches a 50,000 pause on settlement and blocks existing calls and retries',async()=>{
  const id=randomUUID();await call('reserve','active',id,1000);
  await call('settle','active',id,null,50_000_000);
  expect((await call('check','active',id)).reason).toBe('hard_pause');
  expect((await call('reserve','active',randomUUID(),1000)).reason).toBe('hard_pause');
  expect((await call('reserve','new',randomUUID(),1000)).reason).toBe('hard_pause');
 });
 it('retains unknown/pending reservations and settles known usage only once',async()=>{
  const unknown=randomUUID(),known=randomUUID();
  await call('reserve','a',unknown,20_000_000);await call('settle','a',unknown);
  await call('settle','a',unknown,null,0);
  await call('reserve','a',known,1000);await call('settle','a',known,null,500);
  await call('settle','a',known,null,100);
  const rows=(await db.query('select state,charged_milli_krw,reserved_milli_krw from public.agentproof_paid_budget_calls order by reserved_milli_krw desc')).rows;
  expect(rows).toEqual([{state:'unknown',charged_milli_krw:null,reserved_milli_krw:20_000_000},{state:'known',charged_milli_krw:500,reserved_milli_krw:1000}]);
 });
 it('fails closed for missing config and immutable calendar changes',async()=>{
  await db.exec('update public.agentproof_paid_budget_settings set config=null');
  expect((await call('config')).allowed).toBe(false);
  await db.query('update public.agentproof_paid_budget_settings set config=$1',[config]);
  await call('reserve','a',randomUUID(),1000);
  await db.query('update public.agentproof_paid_budget_settings set config=$1',[{...config,timeZone:'UTC'}]);
  expect((await call('config')).allowed).toBe(false);
 });
 it('uses the configured calendar and rechecks admission for a run crossing a month',async()=>{
  const id=randomUUID();await call('reserve','old',id,29_000_000);
  const expected=(await db.query("select to_char(clock_timestamp() at time zone 'Asia/Seoul','YYYY-MM') as month")).rows[0].month;
  expect((await db.query('select period from public.agentproof_paid_budget_calls')).rows[0].period).toBe(expected);
  await db.exec("update public.agentproof_paid_budget_runs set period='2000-01'");
  expect((await call('reserve','old',randomUUID(),2_000_000)).reason).toBe('soft_stop');
 });
 it.each(['elapsed','aborted'] as const)('persists the ordinary runtime retry, money holds and %s backoff without an observer',async outcome=>{
  const signals=new AbortController(),calls:string[]=[],rpcBodies:Record<string,any>[]=[];
  const input={repositoryPrivate:false,url:'https://github.com/owner/repo/pull/7'} as Parameters<typeof createRuntimePurposeOptions>[0];
  const abort=new DOMException('fixture abort','AbortError');
  vi.stubEnv('AGENTPROOF_CONTROL_PLANE_SUPABASE_URL','https://budget.fixture');
  vi.stubEnv('AGENTPROOF_CONTROL_PLANE_SUPABASE_SERVICE_ROLE_KEY','fixture');
  const route=async(body:Record<string,any>,generation=true)=>{
   const {p_action,p_run,p_owner,p_call,p_reserve,p_charge,p_config,p_retry}=body;
   const params=[p_action,p_run,p_owner,p_call,p_reserve,p_charge,p_config].map(value=>value??null);
   if(generation)params.push(p_retry);
   const {rows}=await db.query(generation?
    'select public.agentproof_paid_generation_budget($1,$2,$3,$4,$5,$6,$7,$8) as result':
    'select public.agentproof_paid_budget($1,$2,$3,$4,$5,$6,$7) as result',params);
   return rows[0].result;
  };
  vi.stubGlobal('fetch',async(url:RequestInfo|URL,init?:RequestInit)=>{
   const target=String(url);
   if(target.startsWith('https://budget.fixture/')){
    const body=JSON.parse(String(init?.body)),generation=target.endsWith('/agentproof_paid_generation_budget');
    if(generation)rpcBodies.push(body);
    const result=await route(generation?{...body,p_retry:{...body.p_retry,raw:'PRIVATE_CANARY'}}:body,generation);
    if(outcome==='aborted'&&body.p_retry?.decision==='retry_planned')setTimeout(()=>signals.abort(abort),20);
    return Response.json(result);
   }
   if(target.endsWith('/input_tokens'))return Response.json({object:'response.input_tokens',model:'gpt-6-luna',input_tokens:100});
   calls.push(String(init?.body));
   return calls.length===1?new Response(null,{status:503}):Response.json({
    model:'gpt-6-luna',status:'completed',
    usage:{input_tokens:100,output_tokens:2,input_tokens_details:{cached_tokens:0,cache_write_tokens:0}},
    output:[{type:'message',content:[{type:'output_text',text:'{"goals":[],"ambiguities":[]}'}]}],
   });
  });
  const options=createRuntimePurposeOptions(input,{env:{AGENTPROOF_PURPOSE_PROVIDER:'openai',OPENAI_API_KEY:'fixture',AGENTPROOF_OPENAI_PURPOSE_CONTRACT_CONFIRMED:'1'},readCurrentInput:async()=>input});
  const request={stage:'purpose',flow:'explore_final_v1',sources:{spans:[{id:'gpsp_one'}]}} as const;
  const run=withPaidAnalysis('ordinary-generation-'+outcome,()=>options.provider!(request,signals.signal));
  if(outcome==='aborted')await expect(run).rejects.toBe(abort);
  else await expect(run).resolves.toEqual({goals:[],ambiguities:[]});
  const {rows}=await db.query(`select g.*,c.state,c.reserved_milli_krw,c.charged_milli_krw
    from public.agentproof_paid_generation_attempts g join public.agentproof_paid_budget_calls c using(call_id) order by g.attempt`);
  expect(rows[0]).toMatchObject({attempt:1,stage:'analysis',state:'unknown',charged_milli_krw:null,
    settlement:{decision:'retry_planned',dispatched:true,status:503},retry_wait:{outcome,waitMs:expect.any(Number)}});
  expect(rows[0].reserved_milli_krw).toBe(64_000*1.25+32_768*5);
  expect(rows[0].retry_wait.waitMs).toBeGreaterThan(0);
  expect(JSON.stringify(rows)).not.toContain('PRIVATE_CANARY');
  if(outcome==='elapsed'){
   expect(calls).toEqual([calls[0],calls[0]]);
   expect(rows[1]).toMatchObject({attempt:2,request_id:rows[0].request_id,stage:'analysis',state:'known',charged_milli_krw:110,
    settlement:{decision:'processed',dispatched:true,status:200},retry_wait:null});
   expect(rows[1].call_id).not.toBe(rows[0].call_id);
  }else{
   expect(calls).toHaveLength(1);
   expect(rows).toHaveLength(1);
  }
  const first=rpcBodies[0],wait=rpcBodies.find(b=>b.p_action==='retry_wait')!;
  const settlement=rpcBodies.find(b=>b.p_action==='settle')!;
  expect(await route(settlement)).toMatchObject({allowed:true});
  expect(await route({...settlement,p_charge:0})).toMatchObject({allowed:false});
  expect(await route(wait)).toMatchObject({allowed:true});
  expect(await route({...wait,p_retry:{outcome:'elapsed',waitMs:wait.p_retry.waitMs+1}})).toMatchObject({allowed:false,reason:'duplicate'});
  for(const [id,attempt] of [[first.p_call,1],[randomUUID(),1],[randomUUID(),2]] as const){
   expect(await route({...first,p_call:id,p_retry:{...first.p_retry,attempt}})).toMatchObject({allowed:false,reason:'duplicate'});
  }
  // The existing account-deletion maintenance path removes expired money rows.
  await db.exec("update public.agentproof_paid_budget_calls set created_at=clock_timestamp()-interval '91 days'");
  await db.exec("delete from public.agentproof_paid_budget_calls where created_at<clock_timestamp()-interval '90 days'");
  expect((await db.query('select * from public.agentproof_paid_generation_attempts')).rows).toEqual([]);
 });
 it('admits only one second reservation even when two new call IDs compete',async()=>{
  const requestId=randomUUID(),first=randomUUID(),run=key('generation-compete');
  const rpc=async(action:string,id:string,retry:object,reserve:number|null=null)=>{
   const {rows}=await db.query('select public.agentproof_paid_generation_budget($1,$2,$3,$4,$5,null,$6,$7) as result',
    [action,run,owner,id,reserve,config,retry]);
   return rows[0].result;
  };
  const identity={requestId,stage:'analysis'};
  expect((await rpc('reserve',first,{...identity,attempt:1},1000)).allowed).toBe(true);
  expect((await rpc('settle',first,{decision:'retry_planned',status:504,dispatched:true})).allowed).toBe(true);
  expect((await rpc('retry_wait',first,{outcome:'elapsed',waitMs:201})).allowed).toBe(true);
  const attempts=await Promise.all([randomUUID(),randomUUID()].map(id=>rpc('reserve',id,{...identity,attempt:2},1000)));
  expect(attempts.filter(result=>result.allowed)).toHaveLength(1);
  expect(attempts).toContainEqual({allowed:false,reason:'duplicate'});
 });
 it.each([[429,true],[529,true],[503,true],[500,false],[408,false]] as const)('accepts retry_planned for status %i: %s',async(status,allowed)=>{
  const id=randomUUID(),run=key('generation-status-'+status);
  const rpc=async(action:string,retry:object,reserve:number|null=null)=>{
   const {rows}=await db.query('select public.agentproof_paid_generation_budget($1,$2,$3,$4,$5,null,$6,$7) as result',
    [action,run,owner,id,reserve,config,retry]);
   return rows[0].result;
  };
  expect((await rpc('reserve',{requestId:randomUUID(),attempt:1,stage:'analysis'},1000)).allowed).toBe(true);
  expect((await rpc('settle',{decision:'retry_planned',status,dispatched:true})).allowed).toBe(allowed);
 });
 it('prevents unauthenticated roles from calling the money RPC or reading ledger rows',async()=>{
  await db.exec('set role anon');
  await expect(db.query("select public.agentproof_paid_budget('config')")).rejects.toThrow();
  await expect(db.query('select * from public.agentproof_paid_budget_calls')).rejects.toThrow();
  await expect(db.query("select public.agentproof_paid_generation_budget('reserve',null,null,null)")).rejects.toThrow();
  await expect(db.query('select * from public.agentproof_paid_generation_attempts')).rejects.toThrow();
  await db.exec('reset role');
 });
});
