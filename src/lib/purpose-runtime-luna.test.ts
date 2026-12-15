import {purposeMeasurementHash,withPurposeMeasurement,type PurposeMeasurementEvent} from './purpose-measurement';
import {afterEach,expect,it,vi} from 'vitest';
import {createHash} from 'node:crypto';
import {createRuntimePurposeOptions} from './purpose-runtime';
import {createPurposeProvider,LUNA_PURPOSE_PROFILE,purposeProviderInput} from './purpose-provider';
import {assessPurpose} from './purpose-assessment';
import {generateVerificationReportV2FromInput} from './verifier';
import {capturePurposeDiffIndex} from './purpose-github';
import {purposeRuntimeFetch} from './test-support/purpose-runtime-fixture';
import {withPaidAnalysis} from './paid-budget';
import {purposeFailureDiagnostic} from './purpose-failure';
import {purposeDeadline,purposeTimeoutMetadata} from './purpose-timeout';
import {prepareTenantDetailReportForStorage} from './server-report-store';
import {projectTenantPersistedReport,validateTenantPersistedReport} from './tenant-report-validation';

afterEach(()=>{vi.unstubAllGlobals();vi.unstubAllEnvs();vi.restoreAllMocks();vi.useRealTimers();});
const env={AGENTPROOF_PURPOSE_PROVIDER:'openai',OPENAI_API_KEY:'OPENAI_CANARY',AGENTPROOF_OPENAI_PURPOSE_CONTRACT_CONFIRMED:'1'};
const req={stage:'purpose',flow:'explore_final_v1',sources:{spans:[{id:'gpsp_one'}]}} as const;
const signal=()=>new AbortController().signal;
const output=(tokens=2)=>({model:'gpt-6-luna',status:'completed',usage:{input_tokens:100,output_tokens:tokens,total_tokens:100+tokens,input_tokens_details:{cached_tokens:0,cache_write_tokens:0},output_tokens_details:{reasoning_tokens:Math.min(tokens,6000)}},output:[{type:'message',content:[{type:'output_text',text:'{"goals":[],"ambiguities":[]}'}]}]});
function remoteBudget(options:{price?:boolean;reserve?:string;paused?:boolean}={}){
 const actions:any[]=[];
 vi.stubEnv('AGENTPROOF_CONTROL_PLANE_SUPABASE_URL','https://budget.fixture');vi.stubEnv('AGENTPROOF_CONTROL_PLANE_SUPABASE_SERVICE_ROLE_KEY','SERVICE_CANARY');
 vi.stubGlobal('fetch',vi.fn(async(_u,init)=>{const b=JSON.parse(String(init?.body));actions.push(b);return Response.json({allowed:!options.paused,...(options.paused?{reason:'hard_pause'}:{}),...(b.p_action==='config'?{config:{timeZone:'UTC',krwPerUsd:'1500',validUntil:'2099-01-01T00:00:00Z',prices:options.price===false?{}:{'openai/gpt-6-luna':{inputUsdPerMillion:'0.1',outputUsdPerMillion:'0.5',callReserveKrw:options.reserve??'100',source:'https://developers.openai.com/api/docs/models/gpt-6-luna'}}}}:{})});}));
 return actions;
}
function provider(raw=output(),count=100){
 const calls:any[]=[];
 const fetchFn=vi.fn(async(url,init)=>{calls.push({url:String(url),body:JSON.parse(String(init?.body))});return Response.json(String(url).endsWith('/input_tokens')?{object:'response.input_tokens',model:'gpt-6-luna',input_tokens:count}:raw);});
 return {calls,fetchFn,p:createPurposeProvider({model:'gpt-6-luna',apiKey:env.OPENAI_API_KEY,contractConfirmed:true,fetchFn})};
}

it('runs Luna analysis then source-grounded Terra rows through the actual runtime and signed store',async()=>{
 const head='a'.repeat(40),base='b'.repeat(40),path='queue.py',patch='@@ -1 +1 @@\n-pending = discard()\n+pending = retain()';
 const input:any={title:'Retain pending work',taskText:'',description:'Keep pending work.',repositoryPrivate:false,url:'https://github.com/owner/repo/pull/7',changedFiles:[{path,status:'modified',patch}],checks:[],logs:[],sourceProvenance:{version:1,origin:'github_snapshot',headSha:head,baseSha:base,evidenceCapturedAt:new Date().toISOString(),inputFingerprint:{version:1,algorithm:'sha256',value:'c'.repeat(64),coverage:'github_metadata'}}};
 capturePurposeDiffIndex(input,[{filename:path,patch}],{baseRefSha:base,diffBaseSha:base,headSha:head});
 const actions=remoteBudget(),budget=fetch,requests:any[]=[];
 vi.stubGlobal('fetch',purposeRuntimeFetch(budget,'owner/repo',path,{paddedProse:true,onRequest:(body,count)=>requests.push({body,count}),onBudget:b=>actions.push(b)}));
 const options=createRuntimePurposeOptions(input,{env,readCurrentInput:async()=>input,reportLanguage:'ko'}); options.dualJudgment=false; // single-sample path under test
 const observed:PurposeMeasurementEvent[]=[];
 const result=await withPurposeMeasurement(e=>observed.push(e),()=>withPaidAnalysis('runtime-luna-signed',()=>assessPurpose(input,generateVerificationReportV2FromInput(input),options)));
 const generation=requests.filter(r=>!r.count),analysis=generation.filter(r=>JSON.parse(r.body.input[1].content).stage);
 expect(analysis.map(r=>JSON.parse(r.body.input[1].content).stage)).toEqual(['purpose','locate','locate','assess']);
 expect(requests.filter(r=>r.count)).toHaveLength(5);
 const assess=analysis.at(-1).body;
 const assessCount=requests.find(r=>r.count&&JSON.parse(r.body.input[1].content).stage==='assess').body;
 expect(assessCount.input).toEqual(assess.input);
 expect(assessCount.text).toEqual(assess.text);
 const unitSchema=assess.text.format.schema.properties.units.items;
 expect(unitSchema.required).toEqual(expect.arrayContaining(['qualifierVerdicts','intentRelations']));
 expect(unitSchema.properties.qualifierVerdicts.maxItems).toBe(0);
 expect(result.report.purposeReview?.clauses[0]).toMatchObject({
  implementation:'supports',purpose:'대기 중인 작업 유지',
  changeDescriptions:[{text:'변경된 소스는 대기 중인 작업을 유지합니다.'}],
  readerRow:{change:{text:'대기 중인 작업을 완료할 때까지 유지합니다.'}},
 });
 for(const {body} of analysis)expect(body).toMatchObject({model:LUNA_PURPOSE_PROFILE.model,reasoning:{effort:'high'},max_output_tokens:32768,store:false,service_tier:'default',prompt_cache_options:{mode:'explicit'},text:{verbosity:'low',format:{strict:true,type:'json_schema'}}});
 expect(generation.at(-1).body).toMatchObject({model:'gpt-6.1-terra',reasoning:{effort:'high'},max_output_tokens:32768,text:{format:{strict:true,schema:{type:'object',required:['result'],additionalProperties:false}}}});expect(generation).toHaveLength(5);
 expect(result.report.purposeReview?.readerWriting?.model).toBe('gpt-6.1-terra');
 const writerInput=JSON.parse(generation.at(-1).body.input[1].content);
 expect(writerInput.suppliedSource).toEqual(result.report.purposeReview!.references.map((r,i)=>({id:'s'+(i+1),path:r.path,side:r.side,startLine:r.startLine,endLine:r.endLine,content:'pending = retain()'})));
 expect(writerInput.draftAnalysis.units[0].statements[0].evidenceRefs).toEqual([writerInput.suppliedSource[0].id]);
 expect(requests.filter(r=>r.count).at(-1).body.input).toEqual(generation.at(-1).body.input);
 expect(result.report.purposeReview?.readerSummary).toBeUndefined();expect(result.report.purposeReview?.clauses.every(c=>c.readerRow)).toBe(true);expect(result.report.purposeReview?.clauses.some(c=>c.readerPresentation)).toBe(false);
 const saved=prepareTenantDetailReportForStorage(result.report,'verified_agentproof','fixture-signing-secret');
 expect(validateTenantPersistedReport(projectTenantPersistedReport(saved,'fixture-signing-secret'),'fixture-signing-secret').valid).toBe(true);
 const actual=result.report.purposeReview!.clauses[0],member=actual.intentMembers![0];
 expect(observed.filter(e=>e.kind==='trim')).toHaveLength(4);
 expect(observed).toContainEqual({version:1,kind:'spec',members:[{goalIndex:0,clauseIndex:0,memberId:member.clauseId}]});
 expect(observed).toContainEqual(expect.objectContaining({kind:'unit',unitIndex:0,memberIds:[member.clauseId],intent:{missing:false,ambiguous:false,confirmed:[]}}));
 expect(observed).toContainEqual({version:1,kind:'row',rowId:actual.clauseId,memberIds:[member.clauseId],implementation:'supports'});
 expect(observed).toContainEqual(expect.objectContaining({kind:'trim',variant:'purpose',path:['goals',0,'clauses',0,'expectedObservable'],normalizedHash:purposeMeasurementHash(member.purpose)}));
 expect(observed).toContainEqual(expect.objectContaining({kind:'trim',variant:'units',path:['units',0,'readerPoints',0,'text'],normalizedHash:purposeMeasurementHash(actual.changeDescriptions[0].text)}));
 expect(observed).toContainEqual(expect.objectContaining({kind:'trim',variant:'writerRows',path:['result','rows',0,'result','text'],rowId:actual.clauseId,readerRowPath:['change','text'],normalizedHash:purposeMeasurementHash(actual.readerRow!.change.text)}));
 expect(JSON.stringify(observed)).not.toContain(actual.readerRow!.change.text);
 expect(JSON.stringify(saved)).not.toContain('normalizedHash');

 expect(JSON.stringify(saved)).not.toMatch(/OPENAI_CANARY|DEEPSEEK_CANARY|pending = retain|readOutcomes/);
 expect(actions.filter(a=>a.p_action==='reserve')).toHaveLength(5);
 expect(actions.filter(a=>a.p_action==='settle')).toHaveLength(5);
 expect(actions.filter(a=>a.p_action==='close')).toHaveLength(1);
});

it('requires only the actual OpenAI key and an explicit account contract, without fallback or a network call',async()=>{
 const input:any={repositoryPrivate:false,url:'https://github.com/owner/repo/pull/7'},network=vi.fn();vi.stubGlobal('fetch',network);
 expect(()=>createRuntimePurposeOptions(input,{env:{...env,AGENTPROOF_PURPOSE_PROVIDER:'openai',OPENAI_API_KEY:''},readCurrentInput:async()=>input})).toThrow();
 expect(()=>createRuntimePurposeOptions(input,{env,readCurrentInput:async()=>input})).not.toThrow();
 for(const confirmed of [undefined,'true','0']){
  const r=createRuntimePurposeOptions(input,{env:{...env,AGENTPROOF_OPENAI_PURPOSE_CONTRACT_CONFIRMED:confirmed},readCurrentInput:async()=>input});
  await expect(withPaidAnalysis('missing-contract',()=>r.provider!(req,signal()))).rejects.toThrow('purpose_account_contract_unconfirmed');
  const {writerComparisonCases}=await import('../../scripts/purpose-writer-comparison-fixtures');await expect(withPaidAnalysis('missing-writer-contract',()=>r.readerWriter!(writerComparisonCases()[0].analysis,signal()))).rejects.toThrow('purpose_account_contract_unconfirmed');
 }
 expect(network).not.toHaveBeenCalled();
});

it.each([6001,32768])('requests/admit/settles the same 32768 cap and accepts verified output%s without double counting reasoning',async tokens=>{
 const actions=remoteBudget(),{p,calls}=provider(output(tokens));
 expect(await withPaidAnalysis('luna-cap-'+tokens,()=>p(req,signal()))).toEqual({goals:[],ambiguities:[]});
 expect(calls).toHaveLength(2);expect(calls[0].body).toMatchObject({model:'gpt-6-luna',reasoning:{effort:'high'}});
 expect(calls[0].body.input).toEqual(calls[1].body.input);expect(calls[0].body.text).toEqual(calls[1].body.text);
 expect(calls[1].body.max_output_tokens).toBe(32768);
 expect(actions.find(a=>a.p_action==='settle').p_charge).toBe(Math.ceil((100*.1+tokens*.5)*1500/1000));
});

it('accepts a provider-reported input that differs from the pre-count and settles the reported usage',async()=>{
 const raw=output(10);raw.usage.input_tokens=235;raw.usage.total_tokens=245;
 const actions=remoteBudget(),{p,calls}=provider(raw);
 expect(await withPaidAnalysis('luna-count-differs',()=>p(req,signal()))).toEqual({goals:[],ambiguities:[]});
 expect(calls).toHaveLength(2);expect(actions.find(a=>a.p_action==='settle').p_charge).toBe(Math.ceil((235*.1+10*.5)*1500/1000));
});

it.each(['overflow','cache','reasoning','total'] as const)('keeps unknown usage reserved and rejects %s without retry',async kind=>{
 const raw=output(kind==='overflow'?32769:10);if(kind==='cache')raw.usage.input_tokens_details.cached_tokens=1;if(kind==='reasoning')raw.usage.output_tokens_details.reasoning_tokens=11;if(kind==='total')raw.usage.total_tokens++;
 const actions=remoteBudget(),{p,calls}=provider(raw);
 await expect(withPaidAnalysis('luna-invalid-'+kind,()=>p(req,signal()))).rejects.toThrow();
 expect(calls).toHaveLength(2);expect(actions.find(a=>a.p_action==='settle').p_charge).toBeNull();expect(actions.at(-1).p_action).toBe('close');
});

// Luna/Terra reserve the service-configured estimate rather than the output ceiling cost; actual usage is settled.
it('admits a call on the configured service reservation and settles the reported usage',async()=>{
 const actions=remoteBudget({reserve:'1'}),{p,calls}=provider(output(10));
 expect(await withPaidAnalysis('luna-service-reserve',()=>p(req,signal()))).toEqual({goals:[],ambiguities:[]});
 expect(calls).toHaveLength(2);expect(actions.find(a=>a.p_action==='reserve').p_reserve).toBe(1000);expect(actions.find(a=>a.p_action==='settle').p_charge).toBe(Math.ceil((100*.1+10*.5)*1500/1000));
});

it.each(['price','pause'] as const)('rejects missing %s admission before generation',async kind=>{
 remoteBudget({price:kind!=='price',paused:kind==='pause'});const {p,calls}=provider();
 await expect(withPaidAnalysis('luna-denied-'+kind,()=>p(req,signal()))).rejects.toThrow();expect(calls).toHaveLength(1);
});

it('keeps incomplete status/reason/usage closed and distinct from a network timeout',async()=>{
 remoteBudget();const raw:any=output();raw.status='incomplete';raw.incomplete_details={reason:'max_output_tokens',raw:'PRIVATE_CANARY'};const {p}=provider(raw);let error;
 try{await withPaidAnalysis('luna-incomplete',()=>p(req,signal()));}catch(e){error=e;}
 expect(purposeFailureDiagnostic(error)).toMatchObject({stage:'purpose',phase:'parse',code:'purpose_provider_incomplete',providerHTTPStatus:200,providerResponse:{status:'incomplete',incompleteReason:'max_output_tokens',outputTokens:2}});
 expect(JSON.stringify(purposeFailureDiagnostic(error))).not.toContain('PRIVATE_CANARY');
});

it('keeps purpose/final in the remaining analysis deadline and locate in 60s without a fresh time window',async()=>{
 vi.useFakeTimers();remoteBudget();
 const pendingFetch=vi.fn(async(_u:any,init:any)=>new Promise<Response>((_,reject)=>init.signal.addEventListener('abort',()=>reject(init.signal.reason),{once:true})));
 const p=createPurposeProvider({model:'gpt-6-luna',apiKey:'fixture',contractConfirmed:true,fetchFn:pendingFetch});
 for(const stage of ['purpose','assess','locate'] as const){
  const parent=purposeDeadline(300000,'analysis_deadline'),run=withPaidAnalysis('deadline-'+stage,()=>p({...req,stage,spec:{goals:[]},evidence:[],localization:{round:0}},parent.signal)).catch(e=>e);
  await vi.advanceTimersByTimeAsync(60001);
  if(stage==='locate')expect(purposeTimeoutMetadata(await run)).toMatchObject({timeoutOrigin:'provider_timeout',timeoutMs:60000});
  else{await vi.advanceTimersByTimeAsync(240000);expect(purposeTimeoutMetadata(await run)).toMatchObject({timeoutOrigin:'analysis_deadline',timeoutMs:300000});}
  parent.dispose();
 }
 expect(pendingFetch).toHaveBeenCalledTimes(3);expect(vi.getTimerCount()).toBe(0);
});

it('keeps the profile request hash equal to the verified lab profile and preserves the prompt as input',()=>{
 const profile={model:LUNA_PURPOSE_PROFILE.model,reasoning:{effort:LUNA_PURPOSE_PROFILE.effort},max_output_tokens:LUNA_PURPOSE_PROFILE.maxOutputTokens,store:false,service_tier:'default',prompt_cache_options:{mode:'explicit'}};
 expect(createHash('sha256').update(JSON.stringify(profile)).digest('hex')).toBe('f318025a0b42c63c3f89f0af529760eebd77bf402aae16fe6878b9095851d0c5');
 expect(purposeProviderInput(req)[0].role).toBe('developer');
});

it.each([429,502,503,504])('retries the exact Luna request and a Terra writer request once on eligible headers (%i)',async status=>{
 const path='queue.py',patch='@@ -1 +1 @@\n-pending = discard()\n+pending = retain()',head='a'.repeat(40),base='b'.repeat(40);
 const input:any={title:'Retain pending work',taskText:'',description:'Keep pending work.',repositoryPrivate:false,url:'https://github.com/owner/repo/pull/7',changedFiles:[{path,status:'modified',patch}],checks:[],logs:[],sourceProvenance:{version:1,origin:'github_snapshot',headSha:head,baseSha:base,evidenceCapturedAt:new Date().toISOString(),inputFingerprint:{version:1,algorithm:'sha256',value:'c'.repeat(64),coverage:'github_metadata'}}};
 capturePurposeDiffIndex(input,[{filename:path,patch}],{baseRefSha:base,diffBaseSha:base,headSha:head});
 const actions=remoteBudget(),remote=purposeRuntimeFetch(fetch,'owner/repo',path,{onBudget:b=>actions.push(b)});
 const wire=new Map<string,RequestInit[]>(),counts:string[]=[],unread:ReturnType<typeof vi.fn>[]=[];
 vi.stubGlobal('fetch',async(url:RequestInfo|URL,init?:RequestInit)=>{
  if(!String(url).startsWith('https://api.openai.com/'))return remote(url,init);
  const body=JSON.parse(String(init?.body)),q=JSON.parse(body.input[1].content);
  const key=q.stage??'write';
  if(String(url).endsWith('/input_tokens'))counts.push(key);
  else{
   const attempts=wire.get(key)??[];
   attempts.push(init!);wire.set(key,attempts);
   if(attempts.length===1&&(key==='purpose'||key==='write')){
    const response=new Response('ambiguous',{status});
    unread.push(vi.spyOn(response.body!,'getReader'));
    return response;
   }
  }
  return remote(url,init);
 });
 const observed:PurposeMeasurementEvent[]=[];
 const options=createRuntimePurposeOptions(input,{env,readCurrentInput:async()=>input}); options.dualJudgment=false; // single-sample path under test
 const result=await withPurposeMeasurement(e=>observed.push(e),()=>withPaidAnalysis('retry-runtime',()=>assessPurpose(input,generateVerificationReportV2FromInput(input),options)));
 expect(result.report.purposeReview?.readerWriting?.model).toBe('gpt-6.1-terra');
 expect(counts).toEqual(['purpose','locate','locate','assess','write']);
 for(const stage of ['purpose','write']){
  const [first,second]=wire.get(stage)!;
  expect(second.body).toBe(first.body);
  expect(second.headers).toEqual(first.headers);
  expect(second.method).toBe(first.method);
  expect(second.redirect).toBe(first.redirect);
  expect(second.signal).not.toBe(first.signal);
  const events=observed.filter(e=>e.kind==='generation').filter(e=>e.stage===stage);
  const requests=new Set(events.map(e=>e.requestId));expect(requests.size).toBe(1);
  const ordered=events.map(e=>[e.attempt,e.transition]);
  expect(ordered).toEqual([[1,'reserved'],[1,'dispatched'],[1,'headers'],[1,'retry_planned'],[1,'settled'],[1,'finished'],[1,'retry_wait'],[2,'reserved'],[2,'dispatched'],[2,'headers'],[2,'settled'],[2,'finished']]);
  expect(events).toContainEqual(expect.objectContaining({transition:'retry_wait',status,reason:'elapsed',waitMs:expect.any(Number)}));
  const reserve=actions.filter(a=>a.p_action==='reserve'&&requests.has(a.p_retry?.requestId));
  expect(reserve).toHaveLength(2);expect(reserve[0].p_call).not.toBe(reserve[1].p_call);
  expect(actions).toContainEqual(expect.objectContaining({p_action:'settle',p_call:reserve[0].p_call,p_charge:null,p_retry:{decision:'retry_planned',status,dispatched:true}}));
  expect(actions).toContainEqual(expect.objectContaining({p_action:'settle',p_call:reserve[1].p_call,p_charge:expect.any(Number)}));
 }
 for(const reader of unread)expect(reader).not.toHaveBeenCalled();
});

it.each([401,403,404,408,500,501,'transport-timeout','malformed','consumed','terminal-503','terminal-429','deadline','ledger-wait-failure','denied-retry','retry-reserve-deadline'] as const)('blocks additional generation outside the bounded header rule (%s)',async kind=>{
 const input:any={repositoryPrivate:false,url:'https://github.com/owner/repo/pull/7'};
 const actions=remoteBudget(),budget=fetch,deadline=purposeDeadline(kind==='deadline'?100:kind==='retry-reserve-deadline'?600:3500,'analysis_deadline');
 let calls=0,counts=0;
 vi.stubGlobal('fetch',async(url:RequestInfo|URL,init?:RequestInit)=>{
  const target=String(url);
  if(!target.startsWith('https://api.openai.com/')){
   const body=JSON.parse(String(init?.body));
   if(kind==='retry-reserve-deadline'&&body.p_retry?.attempt===2){
    actions.push(body);return new Promise<Response>(()=>{});
   }
   if((kind==='denied-retry'&&body.p_retry?.attempt===2)||(kind==='ledger-wait-failure'&&body.p_action==='retry_wait')){
    actions.push(body);return Response.json({allowed:false,reason:'hard_pause'});
   }
   return budget(url,init);
  }
  if(target.endsWith('/input_tokens')){
   counts++;return Response.json({object:'response.input_tokens',model:'gpt-6-luna',input_tokens:100});
  }
  calls++;
  if(kind==='transport-timeout')throw new DOMException('unknown send state','TimeoutError');
  if(kind==='malformed')return new Response('malformed');
  if(kind==='consumed'){
   const response=new Response('{}',{status:503});await response.text();return response;
  }
  return Response.json({error:{code:'fixture'}},{status:typeof kind==='number'?kind:kind==='terminal-429'?429:503});
 });
 try{
  const options=createRuntimePurposeOptions(input,{env,readCurrentInput:async()=>input}); options.dualJudgment=false; // single-sample path under test
  const error=await withPaidAnalysis('bounded-retry-'+kind,()=>options.provider!(req,deadline.signal)).catch(e=>e);
  expect(error).toBeInstanceOf(Error);
  expect(calls).toBe(kind==='terminal-503'||kind==='terminal-429'?2:1);
  expect(counts).toBe(1);
  const decisions=actions.filter(a=>a.p_action==='settle').map(a=>[a.p_retry.decision,a.p_charge]);
  if(kind==='terminal-503'||kind==='terminal-429')expect(decisions).toEqual([['retry_planned',null],['processed',null]]);
  if(kind==='deadline'){
   expect(purposeTimeoutMetadata(error)?.timeoutOrigin).toBe('analysis_deadline');
   expect(actions.find(a=>a.p_action==='retry_wait')?.p_retry).toMatchObject({outcome:'aborted',waitMs:expect.any(Number)});
  }
  if(kind==='retry-reserve-deadline'){
   expect(purposeTimeoutMetadata(error)?.timeoutOrigin).toBe('analysis_deadline');
   expect(actions.find(a=>a.p_action==='retry_wait')?.p_retry.outcome).toBe('elapsed');
   expect(actions.filter(a=>a.p_action==='reserve')).toHaveLength(2);
  }
  if(kind==='ledger-wait-failure'||kind==='denied-retry')expect(error).toMatchObject({code:'hard_pause'});
  if(!['terminal-503','terminal-429','deadline','ledger-wait-failure','denied-retry','retry-reserve-deadline'].includes(String(kind))){
   expect(actions.some(a=>a.p_action==='retry_wait')).toBe(false);
   expect(decisions).toHaveLength(1);
   expect(decisions[0][1]).toBeNull();
  }
 }finally{deadline.dispose();}
});

// E87: the description check is Claude-only. With its switch set either way the GPT route sends the same requests, byte for byte.
it('sends the same GPT requests whatever the description check switch says',async()=>{
 const run=async(value:string|undefined)=>{
  const head='a'.repeat(40),base='b'.repeat(40),path='queue.py',patch='@@ -1 +1 @@\n-pending = discard()\n+pending = retain()';
  const input:any={title:'Retain pending work',taskText:'',description:'Keep pending work.',repositoryPrivate:false,url:'https://github.com/owner/repo/pull/7',changedFiles:[{path,status:'modified',patch}],checks:[],logs:[],sourceProvenance:{version:1,origin:'github_snapshot',headSha:head,baseSha:base,evidenceCapturedAt:'2026-12-11T00:00:00.000Z',inputFingerprint:{version:1,algorithm:'sha256',value:'c'.repeat(64),coverage:'github_metadata'}}};
  capturePurposeDiffIndex(input,[{filename:path,patch}],{baseRefSha:base,diffBaseSha:base,headSha:head});
  const actions=remoteBudget(),budget=fetch,requests:any[]=[];
  vi.stubGlobal('fetch',purposeRuntimeFetch(budget,'owner/repo',path,{onRequest:(body,count)=>requests.push({body,count}),onBudget:b=>actions.push(b)}));
  const options=createRuntimePurposeOptions(input,{env:{...env,AGENTPROOF_CLAUDE_DESCRIPTION_CHECK:value},readCurrentInput:async()=>input,reportLanguage:'en'});options.dualJudgment=false;
  expect(options.descriptionCheck).toBe(false);
  const out=await withPaidAnalysis('runtime-luna-descheck',()=>assessPurpose(input,generateVerificationReportV2FromInput(input),options));
  vi.unstubAllGlobals();vi.unstubAllEnvs();
  return {requests,calls:out.metrics!.calls,settles:actions.filter(a=>a.p_action==='settle').length,clauses:out.report.purposeReview!.clauses};
 };
 const unset=await run(undefined),on=await run('1'),off=await run('0');
 for(const other of [on,off]){
  expect(other.requests.map(r=>r.body)).toEqual(unset.requests.map(r=>r.body));
  expect([other.calls,other.settles]).toEqual([unset.calls,unset.settles]);
  expect(other.clauses).toEqual(unset.clauses);
 }
 expect(unset.requests.some(r=>JSON.stringify(r.body).includes('descheck'))).toBe(false);
 expect(unset.clauses.every(c=>c.descriptionCheck===undefined)).toBe(true);
});
