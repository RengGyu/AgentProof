import {afterEach,expect,it,vi} from 'vitest';
import {createHash} from 'node:crypto';
import {assessPurpose,type PurposeAssessmentOptions} from './purpose-assessment';
import {createPurposeProvider,createStagedPurposeProvider,type PurposeProvider} from './purpose-provider';
import {withPaidAnalysis,PaidBudgetError} from './paid-budget';
import {capturePurposeDiffIndex} from './purpose-github';
import {generateVerificationReportV2FromInput} from './verifier';
import {buildPurposeSources,compilePurposeSpec} from './purpose-spec';
import {purposeFailureDiagnostic} from './purpose-failure';
import {purposeTimeoutMetadata} from './purpose-timeout';
import {createRuntimePurposeOptions} from './purpose-runtime';
import type {PullRequestInput} from './types';

afterEach(()=>{vi.unstubAllGlobals();vi.unstubAllEnvs();vi.restoreAllMocks();vi.useRealTimers();});
const head='a'.repeat(40),base='b'.repeat(40),content='export const work = true;';
type FixtureOptions={
 mutate?:(q:any,n:number,wire:any)=>void;
 response?:(q:any,n:number,body:any,signal:AbortSignal)=>Promise<Response>|Response;
 count?:(body:any)=>Response;
 ledger?:(body:any)=>Promise<Record<string,unknown>|void>|Record<string,unknown>|void;
 legacy?:boolean;ai?:boolean;private?:boolean;
};
function fixture(options:FixtureOptions={}){
 const input:PullRequestInput={title:'Retain work',description:'Keep pending work until completion.',taskText:'',repositoryPrivate:options.private??false,url:'https://github.com/acme/work/pull/8',changedFiles:[{path:'work.ts',status:'modified',patch:'@@ -1 +1 @@\n-old\n+new'}],checks:[],logs:[],sourceProvenance:{version:1,origin:'github_snapshot',headSha:head,baseSha:base,evidenceCapturedAt:'2026-11-13T00:00:00Z',inputFingerprint:{version:1,algorithm:'sha256',value:'c'.repeat(64),coverage:'github_metadata'}}};
 capturePurposeDiffIndex(input,input.changedFiles.map(f=>({filename:f.path,patch:f.patch})),{baseRefSha:base,diffBaseSha:base,headSha:head});
 const ledger:any[]=[],requests:Array<{count:boolean;body:any;signal:AbortSignal}>=[],generations:Array<{q:any;n:number;body:any}>=[],ordinals:Record<string,number>={};
 let granted=true;
 const warn=vi.spyOn(console,'warn').mockImplementation(()=>{});
 vi.stubEnv('AGENTPROOF_CONTROL_PLANE_SUPABASE_URL','https://budget.fixture');vi.stubEnv('AGENTPROOF_CONTROL_PLANE_SUPABASE_SERVICE_ROLE_KEY','SERVICE_CANARY');
 vi.stubGlobal('fetch',vi.fn(async(_url,init)=>{
  const body=JSON.parse(String(init?.body));ledger.push(body);const override=await options.ledger?.(body);
  return Response.json(override??{allowed:true,...(body.p_action==='config'?{config:{timeZone:'UTC',krwPerUsd:'1500',validUntil:'2099-01-01T00:00:00Z',prices:{'openai/gpt-6-luna':{inputUsdPerMillion:'0.1',outputUsdPerMillion:'0.5',callReserveKrw:'1',source:'https://developers.openai.com/api/docs/models/gpt-6-luna'}}}}:{})});
 }));
 const provider=createPurposeProvider({model:'gpt-6-luna',apiKey:'API_CANARY',contractConfirmed:true,authorizePrivate:options.private?async()=>granted:undefined,fetchFn:async(url,init)=>{
  const body=JSON.parse(String(init?.body)),count=String(url).endsWith('/input_tokens'),signal=init!.signal as AbortSignal;requests.push({count,body,signal});
  if(count)return options.count?.(body)??Response.json({object:'response.input_tokens',model:body.model,input_tokens:100});
  const q=JSON.parse(body.input[1].content),n=ordinals[q.stage]=(ordinals[q.stage]??0)+1;generations.push({q,n,body});
  const wire=answer(q,options.legacy);options.mutate?.(q,n,wire);
  const result={model:body.model,status:'completed',usage:{input_tokens:100,output_tokens:20+n,total_tokens:120+n,input_tokens_details:{cached_tokens:0,cache_write_tokens:0},output_tokens_details:{reasoning_tokens:1}},output:[{type:'message',content:[{type:'output_text',text:JSON.stringify(wire)}]}]};
  return options.response?options.response(q,n,result,signal):Response.json(result);
 }});
 const blobSha=createHash('sha1').update('blob '+Buffer.byteLength(content)+'\0'+content).digest('hex');
 const backend={manifest:vi.fn(async(_side:unknown,revision:string)=>({repository:'acme/work',revision,treeSha:'d'.repeat(40),complete:true,entries:[{path:'work.ts',blobSha,size:Buffer.byteLength(content),mode:'100644' as const}]})),readBlob:vi.fn(async(e:{path:string},revision:string)=>({path:e.path,revision,blobSha,content,bytesRead:Buffer.byteLength(content),complete:true}))};
 const fresh=vi.fn(async()=>input);
 const run=(extra:Partial<PurposeAssessmentOptions>={},scopeKey='retry-synthetic')=>withPaidAnalysis(scopeKey,()=>assessPurpose(input,generateVerificationReportV2FromInput(input),{mode:'advisory',reportLanguage:'en',...(options.legacy?{variant:'fixed' as const}:{flow:'explore_final_v1' as const,finalFormat:'purpose_units_v2' as const,localization:{mode:options.ai?'ai' as const:'hunk' as const,backend}}),provider,readCurrentInput:fresh,...(options.private?{authorizePrivate:async()=>granted}:{}),...extra}));
 return {input,provider,run,fresh,backend,warn,ledger,requests,generations,revoke:()=>{granted=false;},attempts:()=>warn.mock.calls.filter(c=>c[0]==='agentproof_purpose_attempt_failure').map(c=>JSON.parse(String(c[1])))};
}
function answer(q:any,legacy=false):any {
 if(q.stage==='purpose'){
  const ids=q.sources.documents.flatMap((d:any)=>d.spans.map((s:any)=>s.id)),clauses=[{sourceRefs:[ids[0]],expectedObservable:'Retain work',conditions:[],exceptions:[],obligation:'required',evidenceNeed:'static'}];
  return legacy?{goals:[{sourceRefs:[ids[0]],clauses}],contextRefs:ids.slice(1),unprocessedSourceRefs:[],ambiguities:[]}:{goals:[{clauses}],ambiguities:[]};
 }
 if(q.stage==='check')return {disputes:[]};
 if(q.stage==='locate'){
  const l=q.localization,clauseId=q.spec.goals[0].clauses[0].id;
  return l.round===0?{actions:[{targetId:l.initial.changed.find((f:any)=>f.side==='head').id,startLine:1,endLine:1,clauseId}],clauses:[],stopReason:'continue'}:{actions:[],clauses:[{clauseId,evidenceRefs:l.selectionSources.map((e:any)=>e.id),counterEvidenceRefs:[]}],stopReason:'selected'};
 }
 const evidenceRefs=q.evidence.map((e:any)=>e.id);
 if(legacy)return {clauses:q.spec.goals.flatMap((g:any)=>g.clauses.map((c:any)=>({clauseId:c.id,implementation:'supports',testRelation:'unknown',evidenceRefs,counterEvidenceRefs:[],openQuestions:[]}))),readRequests:[],searchRequests:[]};
 if(!q.finalFormat)return {clauses:q.spec.goals.flatMap((g:any)=>g.clauses.map((c:any)=>({clauseId:c.id,implementation:'supports',changeSummary:null,scopeNotes:[],evidenceRefs,counterEvidenceRefs:[],changeObservations:[{basis:'source_text',text:content,evidenceId:evidenceRefs[0]},{basis:'model_interpretation',text:'Pending work stays available.',evidenceRefs}],testObservations:[]})))};
 return {units:q.spec.goals.flatMap((g:any)=>g.clauses.map((c:any)=>({candidateClauseIds:[c.id],purpose:'Retain work',implementation:'supports',changeSummary:null,scopeNotes:[],evidenceRefs,counterEvidenceRefs:[],readerPoints:[{text:'Pending work stays available.',evidenceRefs}],evidenceNotes:[]}))),contextClauseIds:[]};
}
const language=(q:any,wire:any)=>{if(q.stage==='purpose')wire.goals[0].clauses[0].expectedObservable='保留工作';else if(wire.units)wire.units[0].readerPoints[0].text='保留工作';else wire.clauses[0].openQuestions=['保留工作'];};
function assertIndependentCharges(f:ReturnType<typeof fixture>){
 const reserves=f.ledger.filter(b=>b.p_action==='reserve'),settles=f.ledger.filter(b=>b.p_action==='settle');
 expect(new Set(reserves.map(b=>b.p_call)).size).toBe(reserves.length);expect(settles.map(b=>b.p_call)).toEqual(reserves.map(b=>b.p_call));
 expect(settles.every(b=>b.p_charge>0)).toBe(true);expect(f.ledger.filter(b=>b.p_action==='close')).toHaveLength(1);
}

it('adds no call on first-pass success and leaves one freshness check after assessment',async()=>{
 const f=fixture({ai:true}),r=await f.run();expect(f.generations.map(g=>g.q.stage)).toEqual(['purpose','locate','locate','assess']);
 expect(r.metrics!.attemptFailures).toEqual([]);expect(f.attempts()).toEqual([]);expect(f.fresh).toHaveBeenCalledOnce();assertIndependentCharges(f);
});
it.each([['purpose','language'],['purpose','shape'],['assess','language'],['assess','shape'],['assess','reader_length'],['assess','cyrillic']] as const)('replays %s %s failures once with the normal runtime setting',async(stage,kind)=>{
 const f=fixture({mutate:(q,n,w)=>{
  if(q.stage!==stage||n!==1)return;
  if(kind==='language')language(q,w);
  else if(kind==='reader_length')w.units[0].readerPoints[0].text='x'.repeat(661);
  else if(kind==='cyrillic')w.units[0].purpose='Сохранить незавершённую работу';
  else if(stage==='purpose')w.goals[0].clauses[0].expectedObservable='x'.repeat(601);
  else w.units[0].purpose='x'.repeat(601);
 }});
 const runtime=createRuntimePurposeOptions(f.input,{env:{AGENTPROOF_PURPOSE_PROVIDER:'openai',OPENAI_API_KEY:'API_CANARY'},readCurrentInput:f.fresh});
 expect(runtime.validationReplay).toBeUndefined();
 const r=await f.run({validationReplay:runtime.validationReplay});
 expect(f.generations.filter(g=>g.q.stage===stage)).toHaveLength(2);
 expect(r.metrics!.attemptFailures).toHaveLength(1);
 expect(f.attempts().map(a=>a.stage)).toEqual([stage]);
 assertIndependentCharges(f);
});
it.each(['language','shape'] as const)('repeats each stage once for proven %s failure, with identical real payloads and independent charges',async kind=>{
 const f=fixture({ai:true,mutate:(q,n,w)=>{if(n!==1||!['purpose','assess'].includes(q.stage))return;if(kind==='language')language(q,w);else if(q.stage==='purpose')w.goals[0].clauses[0].expectedObservable='x'.repeat(601);else w.units[0].purpose='x'.repeat(601);}});
 const r=await f.run();expect(f.generations.map(g=>g.q.stage)).toEqual(['purpose','purpose','locate','locate','assess','assess']);
 for(const stage of ['purpose','assess']){
  const calls=f.generations.filter(g=>g.q.stage===stage);expect(calls[0].body).toEqual(calls[1].body);
  const counts=f.requests.filter(r=>r.count&&JSON.parse(r.body.input[1].content).stage===stage);expect(counts[0].body).toEqual(counts[1].body);
  const {max_output_tokens:_max,store:_store,service_tier:_tier,prompt_cache_options:_cache,...common}=calls[0].body;expect(counts[0].body).toEqual(common);
 }
 expect(r.metrics!.calls).toBe(6);expect(f.backend.readBlob).toHaveBeenCalledOnce();expect(f.fresh).toHaveBeenCalledOnce();assertIndependentCharges(f);
 const attempts=f.attempts();expect(attempts.map(a=>a.stage)).toEqual(['purpose','assess']);expect(attempts.every(a=>a.event==='attempt_failed'&&a.attempt===1&&a.decision==='retry'&&a.usageKnown&&a.settlementConfirmed&&a.origin==='model_output')).toBe(true);
 expect(attempts.map(a=>a.retryReason)).toEqual(kind==='language'?['language','language']:['purpose_prose_shape','assess_prose_shape']);
 expect(JSON.stringify(r.metrics!.attemptFailures)).toEqual(JSON.stringify(attempts));expect(JSON.stringify(f.warn.mock.calls)).not.toMatch(/CANARY|601|保留|expectedObservable.*x{5}|stack|Bearer/);
 const charges=f.ledger.filter(a=>a.p_action==='settle');expect(charges[0].p_charge).toBe(31);expect(charges[1].p_charge).toBe(32);
});
it.each(['language','different_error'] as const)('stops after the second failed attempt (%s), preserving that error',async kind=>{
 const f=fixture({mutate:(q,n,w)=>{if(q.stage!=='purpose')return;if(n===1||kind==='language')language(q,w);else w.goals[0].clauses[0].sourceRefs=['FORGED_REF_CANARY'];}});
 await expect(f.run()).rejects.toThrow(kind==='language'?'purpose_language_mismatch':'purpose_provider_schema');expect(f.generations).toHaveLength(2);expect(f.attempts()).toHaveLength(1);assertIndependentCharges(f);
});
it.each(['reference','ambiguous_shape','deterministic_input','duplicate','no_core'] as const)('does not retry a purpose output with %s even alongside language/prose defects',async kind=>{
 const f=fixture({mutate:(q,_n,w)=>{if(q.stage!=='purpose')return;language(q,w);if(kind==='reference')w.goals[0].clauses[0].sourceRefs=['FORGED_REF_CANARY'];if(kind==='ambiguous_shape')w.goals[0].clauses[0].conditions={RAW_CANARY:true};if(kind==='duplicate')w.goals[0].clauses.push(structuredClone(w.goals[0].clauses[0]));if(kind==='no_core'){w.goals=[];w.ambiguities=['保留工作'];}if(kind==='deterministic_input')w.goals[0].clauses[0].expectedObservable='x'.repeat(601);}});
 if(kind==='deterministic_input')f.input.sourceProvenance!.headSha='';
 await expect(f.run()).rejects.toThrow();expect(f.generations).toHaveLength(1);expect(f.attempts()).toHaveLength(0);
});
it.each(['reference','member','counter','ambiguous_shape'] as const)('does not retry assess language failure mixed with %s corruption',async kind=>{
 const f=fixture({mutate:(q,_n,w)=>{if(q.stage!=='assess')return;language(q,w);const u=w.units[0];if(kind==='reference')u.readerPoints[0].evidenceRefs=['FORGED_REF_CANARY'];if(kind==='member')u.readerPoints[0].memberRefs=[{clauseId:u.candidateClauseIds[0],part:'condition',index:3}];if(kind==='counter'){u.implementation='contradicts';u.counterEvidenceRefs=[];}if(kind==='ambiguous_shape')u.readerPoints[0].evidenceRefs='FORGED_REF_CANARY';}});
 await expect(f.run()).rejects.toThrow();expect(f.generations.filter(g=>g.q.stage==='assess')).toHaveLength(1);expect(f.attempts()).toHaveLength(0);
});
it.each(['usage','settlement','http','incomplete','json','transport'] as const)('does not retry %s failure or overwrite its budget/unknown state',async kind=>{
 const f=fixture({mutate:(q,_n,w)=>{if(q.stage==='purpose')language(q,w);},ledger:b=>kind==='settlement'&&b.p_action==='settle'?{allowed:false,reason:'hard_pause'}:undefined,response:(_q,_n,b)=>{if(kind==='transport')throw new Error('TRANSPORT_CANARY');if(kind==='usage')delete b.usage;if(kind==='incomplete')b.status='incomplete';if(kind==='json')b.output[0].content[0].text='RAW_JSON_CANARY';return Response.json(b,{status:kind==='http'?503:200});}});
 let error:unknown;try{await f.run();}catch(e){error=e;}expect(error).toBeInstanceOf(Error);expect(f.generations).toHaveLength(1);expect(f.attempts()).toHaveLength(0);
 if(kind==='settlement')expect(error).toBeInstanceOf(PaidBudgetError);
 if(['usage','http','transport'].includes(kind))expect(f.ledger.find(b=>b.p_action==='settle').p_charge).toBeNull();expect(f.ledger.at(-1).p_action).toBe('close');
});
it('denies retry for injected failures and injected output without an adapter completion receipt',async()=>{
 const f=fixture(),stub:PurposeProvider=vi.fn(async q=>{const wire=answer(JSON.parse(JSON.stringify({...q,sources:{documents:[{spans:buildPurposeSources(f.input).spans}]}})));language(q,wire);return wire;});
 await expect(f.run({provider:stub})).rejects.toThrow('purpose_language_mismatch');expect(stub).toHaveBeenCalledOnce();expect(f.requests).toHaveLength(0);
 const thrown=vi.fn(async()=>{throw new Error('purpose_provider_schema');});await expect(f.run({provider:thrown})).rejects.toThrow('purpose_provider_schema');expect(thrown).toHaveBeenCalledOnce();
});
it('carries actual completion proof through stage routing and retains freshness rejection after retry success',async()=>{
 const f=fixture({mutate:(q,n,w)=>{if(q.stage==='assess'&&n===1)language(q,w);}}),provider=createStagedPurposeProvider({purpose:f.provider,exploration:f.provider,final:f.provider});
 await expect(f.run({provider,readCurrentInput:async()=>({...f.input,title:'Changed author snapshot'})})).rejects.toThrow('purpose_stale');expect(f.generations.filter(g=>g.q.stage==='assess')).toHaveLength(2);expect(f.attempts()).toHaveLength(1);
});
it.each(['cancel','permission'] as const)('checks %s again before any second count after a recorded eligible failure',async kind=>{
 const f=fixture({private:true,mutate:(q,n,w)=>{if(q.stage==='purpose'&&n===1)language(q,w);}}),controller=new AbortController(),reason=new Error('CANCEL_CANARY');
 f.warn.mockImplementation((tag)=>{if(tag==='agentproof_purpose_attempt_failure'){if(kind==='cancel')controller.abort(reason);else f.revoke();}});
 let caught:unknown;try{await f.run({signal:controller.signal});}catch(e){caught=e;}
 if(kind==='cancel')expect(caught).toBe(reason);else expect((caught as Error).message).toBe('purpose_private_consent_required');
 expect(f.requests.filter(r=>r.count)).toHaveLength(1);expect(f.generations).toHaveLength(1);expect(f.fresh).not.toHaveBeenCalled();assertIndependentCharges(f);
});

it('denies retry when a wrapper changes the adapter output',async()=>{
 const f=fixture();
 const changed:PurposeProvider=async(q,s)=>{const value:any=await f.provider(q,s);value.goals[0].clauses[0].expectedObservable='保留工作';return value;};
 await expect(f.run({provider:changed})).rejects.toThrow('purpose_language_mismatch');expect(f.generations).toHaveLength(1);expect(f.attempts()).toHaveLength(0);
});
it('preserves the original error and disposes invocation timers when a wrapper throws after adapter success',async()=>{
 vi.useFakeTimers();const f=fixture({legacy:true}),failure=new Error('WRAPPER_TRANSPORT_CANARY');
 const wrapped:PurposeProvider=async(q,s)=>{await f.provider(q,s);throw failure;};
 const error=await f.run({provider:wrapped}).catch(e=>e);
 expect({original:error===failure,timers:vi.getTimerCount(),counts:f.requests.filter(r=>r.count).length,generations:f.generations.length,retries:f.attempts().length}).toEqual({original:true,timers:0,counts:1,generations:1,retries:0});
 assertIndependentCharges(f);expect(f.fresh).not.toHaveBeenCalled();
});
it('never retries an unissued v2 author source, including when a prose length failure masks it',async()=>{
 for(const badProse of [false,true]){
  const f=fixture({mutate:(q,_n,w)=>{
   if(q.stage==='assess'){
    w.units[0].sourceNotes=[{text:'The author specifies the work behavior.',sourceRefs:['unissued_author'],evidenceRefs:[]}];
    if(badProse)w.units[0].purpose='x'.repeat(601);
   }
  }});
  await expect(f.run()).rejects.toThrow(badProse?'purpose_final_wire_schema':'purpose_source_closure');expect(f.generations.filter(g=>g.q.stage==='assess')).toHaveLength(1);expect(f.attempts()).toHaveLength(0);
 }
});
function legacyInventory(f:ReturnType<typeof fixture>,count:number,extraUnread=0){
 f.input.changedFiles=Array.from({length:count+extraUnread},(_,i)=>({path:`work-${i}.ts`,status:'modified',...(i<count?{patch:'@@ -1 +1 @@\n-old\n+new'}:{})}));
 capturePurposeDiffIndex(f.input,f.input.changedFiles.map(file=>({filename:file.path,patch:file.patch})),{baseRefSha:base,diffBaseSha:base,headSha:head});
}
it('allows only one extra assess call across legacy batches, rather than one per batch',async()=>{
 const f=fixture({legacy:true,mutate:(q,n,w)=>{if(q.stage==='assess'&&(n===1||n===3))language(q,w);}});legacyInventory(f,8);
 await expect(f.run({readSource:async req=>({path:req.path,revision:req.revision,content:'// '+'x'.repeat(7800),complete:true})})).rejects.toThrow('purpose_language_mismatch');
 const calls=f.generations.filter(g=>g.q.stage==='assess');expect(calls).toHaveLength(3);expect(calls[0].body).toEqual(calls[1].body);expect(calls[2].body).not.toEqual(calls[1].body);expect(f.attempts()).toHaveLength(1);assertIndependentCharges(f);
});
it('keeps the shared nine-call cap when retries, legacy batches and refinements consume it',async()=>{
 const f=fixture({legacy:true,mutate:(q,n,w)=>{
  if(q.stage==='purpose'&&n===1||q.stage==='assess'&&n===1)language(q,w);
  if(q.stage==='assess'&&n===2)w.readRequests=[6,7].map(i=>({path:`work-${i}.ts`,side:'head',startLine:1,endLine:1,clauseId:w.clauses[0].clauseId,reason:'Inspect supplied source'}));
 }});legacyInventory(f,6,2);
 for(const file of f.input.changedFiles){file.status='added';if(file.patch)file.patch='@@ -0,0 +1 @@\n+new';}
 capturePurposeDiffIndex(f.input,f.input.changedFiles.map(file=>({filename:file.path,patch:file.patch})),{baseRefSha:base,diffBaseSha:base,headSha:head});
 // Synthetic exact source maximizes JSON escaping within the existing 8KB source
 // cap, giving independent batches without changing product limits or batching.
 await expect(f.run({variant:'adaptive',readSource:async req=>({path:req.path,revision:req.revision,content:'\0'.repeat(7800),complete:true})})).rejects.toThrow('purpose_call_budget');
 expect(f.generations).toHaveLength(9);expect(f.requests.filter(r=>r.count)).toHaveLength(9);expect(f.ledger.filter(b=>b.p_action==='reserve')).toHaveLength(9);expect(f.generations.some(g=>g.q.stage==='check')).toBe(false);expect(f.attempts()).toHaveLength(2);assertIndependentCharges(f);
});
it('shares the original 300s deadline with the retry and ignores its late response/usage',async()=>{
 vi.useFakeTimers();let firstResponse:(()=>void)|undefined,lateResponse:((r:Response)=>void)|undefined,lateBody:any;
 const f=fixture({mutate:(q,n,w)=>{if(q.stage==='purpose'&&n===1)language(q,w);},response:(_q,n,b)=>new Promise<Response>(resolve=>{if(n===1)firstResponse=()=>resolve(Response.json(b));else{lateBody=b;lateResponse=resolve;}})});
 const pending=f.run().catch(e=>e);await vi.waitFor(()=>expect(firstResponse).toBeDefined());
 await vi.advanceTimersByTimeAsync(299000);firstResponse!();await vi.waitFor(()=>expect(lateResponse).toBeDefined());
 await vi.advanceTimersByTimeAsync(1000);const error=await pending;
 expect(purposeTimeoutMetadata(error)?.timeoutOrigin).toBe('analysis_deadline');expect(f.generations).toHaveLength(2);expect(f.requests.filter(r=>r.count)).toHaveLength(2);
 const settled=f.ledger.filter(b=>b.p_action==='settle');expect(settled).toHaveLength(2);expect(settled[0].p_charge).toBeGreaterThan(0);expect(settled[1].p_charge).toBeNull();expect(f.fresh).not.toHaveBeenCalled();
 const before=JSON.stringify(f.ledger);lateResponse!(Response.json(lateBody));await vi.advanceTimersByTimeAsync(0);expect(JSON.stringify(f.ledger)).toBe(before);expect(f.generations).toHaveLength(2);expect(f.attempts()).toHaveLength(1);
});
it('does not retry a language failure that masks an invalid source quote',async()=>{
 const f=fixture({mutate:(q,_n,w)=>{if(q.stage!=='assess')return;w.clauses[0].changeObservations[0].text='QUOTE_CANARY_NOT_IN_SOURCE';w.clauses[0].changeObservations[1].text='保留工作';}});
 await expect(f.run({finalFormat:undefined})).rejects.toThrow('purpose_language_mismatch');expect(f.generations.filter(g=>g.q.stage==='assess')).toHaveLength(1);expect(f.attempts()).toHaveLength(0);
});
it('preserves second-attempt settlement denial over its output error and never tries a third time',async()=>{
 let settled=0;const f=fixture({mutate:(q,_n,w)=>{if(q.stage==='purpose')language(q,w);},ledger:b=>b.p_action==='settle'&&++settled===2?{allowed:false,reason:'hard_pause'}:undefined});
 const error=await f.run().catch(e=>e);expect(error).toBeInstanceOf(PaidBudgetError);expect(error.code).toBe('hard_pause');expect(f.generations).toHaveLength(2);expect(f.attempts()).toHaveLength(1);expect(f.ledger.filter(b=>b.p_action==='reserve')).toHaveLength(2);expect(f.ledger.filter(b=>b.p_action==='settle')[0].p_charge).toBeGreaterThan(0);
});
it('leaves writer rejection outside the retry controller after an assess retry succeeds',async()=>{
 const f=fixture({mutate:(q,n,w)=>{if(q.stage==='assess'&&n===1)language(q,w);}}),error=new Error('purpose_writer_cannot_write'),writer=vi.fn(async()=>{throw error;});
 await expect(f.run({readerWriter:writer})).rejects.toBe(error);expect(writer).toHaveBeenCalledOnce();expect(f.generations.map(g=>g.q.stage)).toEqual(['purpose','assess','assess']);expect(f.attempts()).toHaveLength(1);
});
it('does not adopt a partial response or repeat after cancellation during the second attempt',async()=>{
 const controller=new AbortController(),reason=new Error('CANCEL_CANARY');
 const f=fixture({mutate:(q,n,w)=>{if(q.stage==='purpose'&&n===1)language(q,w);},response:(_q,n,b)=>{if(n===2){controller.abort(reason);return new Promise<Response>(()=>{});}return Response.json(b);}});
 await expect(f.run({signal:controller.signal})).rejects.toBe(reason);expect(f.generations).toHaveLength(2);expect(f.ledger.filter(b=>b.p_action==='settle').map(b=>b.p_charge)).toEqual([31,null]);expect(f.fresh).not.toHaveBeenCalled();
});
it.each(['in_place','spread_clone','structured_clone'] as const)('rejects an altered retry payload before a second count through a %s wrapper',async kind=>{
 const f=fixture({mutate:(q,n,w)=>{if(q.stage==='purpose'&&n===1)language(q,w);}});let calls=0;
 const changed:PurposeProvider=(q,s)=>{if(++calls!==2)return f.provider(q,s);const request=kind==='spread_clone'?{...q}:kind==='structured_clone'?structuredClone(q):q;request.reportLanguage='ko';return f.provider(request,s);};
 const error=await f.run({provider:changed}).then(()=>null,e=>e);
 expect({code:error instanceof Error?error.message:null,calls,counts:f.requests.filter(r=>r.count).length,generations:f.generations.length}).toEqual({code:'purpose_provider_assignment_conflict',calls:2,counts:1,generations:1});
 expect(f.attempts()).toHaveLength(1);assertIndependentCharges(f);
});
it('retains completion proof through unchanged request clones and staged providers for both retry stages',async()=>{
 const f=fixture({ai:true,mutate:(q,n,w)=>{if(n===1&&['purpose','assess'].includes(q.stage))language(q,w);}});
 const clone:PurposeProvider=(q,s)=>f.provider(structuredClone(q),s),provider=createStagedPurposeProvider({purpose:clone,exploration:clone,final:clone});
 const r=await f.run({provider});expect(f.generations.map(g=>g.q.stage)).toEqual(['purpose','purpose','locate','locate','assess','assess']);
 expect(r.metrics!.attemptFailures.map(a=>a.stage)).toEqual(['purpose','assess']);assertIndependentCharges(f);expect(f.fresh).toHaveBeenCalledOnce();
});
it('isolates concurrent invocation proof and retry payloads across unchanged clones',async()=>{
 let release:(()=>void)|undefined;
 const f=fixture({mutate:(q,n,w)=>{if(q.stage==='purpose'&&n===1)language(q,w);},response:(q,n,b)=>q.stage==='purpose'&&n===1?new Promise<Response>(resolve=>{release=()=>resolve(Response.json(b));}):Response.json(b)});
 const clone:PurposeProvider=(q,s)=>f.provider(structuredClone(q),s);
 const pending=f.run({provider:clone},'concurrent-en');await vi.waitFor(()=>expect(release).toBeDefined());
 const results=await Promise.allSettled([pending,f.run({provider:clone,reportLanguage:'ko'},'concurrent-ko').finally(()=>release!())]);
 expect(results.map(r=>r.status)).toEqual(['fulfilled','fulfilled']);
 const [en,ko]=results;if(en.status!=='fulfilled'||ko.status!=='fulfilled')throw new Error('concurrent_invocation_failed');
 expect(ko.value.metrics!.attemptFailures).toEqual([]);expect(en.value.metrics!.attemptFailures.map(a=>a.stage)).toEqual(['purpose']);
 const requests=f.generations.filter(g=>g.q.stage==='purpose'&&g.q.reportLanguage==='en');expect(requests).toHaveLength(2);expect(requests[0].body).toEqual(requests[1].body);
 expect(f.generations.filter(g=>g.q.stage==='purpose'&&g.q.reportLanguage==='ko')).toHaveLength(1);expect(f.ledger.filter(b=>b.p_action==='close')).toHaveLength(2);expect(new Set(f.ledger.filter(b=>b.p_action==='reserve').map(b=>b.p_owner)).size).toBe(2);
});
it('does not accept a successful retry value without the invocation completion proof',async()=>{
 const f=fixture({mutate:(q,n,w)=>{if(q.stage==='purpose'&&n===1)language(q,w);}});let calls=0;
 const wrapper:PurposeProvider=(q,s)=>++calls===1?f.provider(q,s):Promise.resolve(answer({...q,sources:{documents:[{spans:buildPurposeSources(f.input).spans}]}}));
 await expect(f.run({provider:wrapper})).rejects.toThrow('purpose_provider_assignment_conflict');expect(calls).toBe(2);expect(f.requests.filter(r=>r.count)).toHaveLength(1);expect(f.generations).toHaveLength(1);expect(f.fresh).not.toHaveBeenCalled();assertIndependentCharges(f);
});
it.each(['count','setup'] as const)('never retries %s failure before a known settled output exists',async kind=>{
 const f=fixture({count:()=>Response.json({object:'response.input_tokens',model:'gpt-6-luna',input_tokens:-1})});
 const provider=kind==='count'?f.provider:createPurposeProvider({model:'gpt-6-luna',apiKey:'API_CANARY',contractConfirmed:false,fetchFn:vi.fn()});
 await expect(f.run({provider})).rejects.toThrow(kind==='count'?'purpose_token_count_unavailable':'purpose_account_contract_unconfirmed');expect(f.requests).toHaveLength(kind==='count'?1:0);expect(f.generations).toHaveLength(0);expect(f.ledger).toHaveLength(0);expect(f.attempts()).toHaveLength(0);
});
it('does not start a second count when the original deadline expires during first settlement',async()=>{
 vi.useFakeTimers();let settled=false;
 const f=fixture({mutate:(q,_n,w)=>{if(q.stage==='purpose')language(q,w);},ledger:async body=>{if(body.p_action==='settle'&&!settled){settled=true;await vi.advanceTimersByTimeAsync(300000);}}});
 const error=await f.run().catch(e=>e);expect(purposeTimeoutMetadata(error)?.timeoutOrigin).toBe('analysis_deadline');expect(f.generations).toHaveLength(1);expect(f.requests.filter(r=>r.count)).toHaveLength(1);expect(f.attempts()).toHaveLength(0);
});
