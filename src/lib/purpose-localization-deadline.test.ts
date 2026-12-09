import {afterEach, expect, it, vi} from 'vitest';
import {createHash} from 'node:crypto';
import {capturePurposeDiffIndex} from './purpose-github';
import {buildPurposeSources, compilePurposeSpec} from './purpose-spec';
import {createPurposeRepository} from './purpose-repository';
import {localizePurpose} from './purpose-localization';
import {purposeRequestSchema} from './purpose-provider';
import {contract} from './purpose-contract';
import {assessPurpose} from './purpose-assessment';
import {generateVerificationReportV2FromInput} from './verifier';
import {purposeDeadline} from './purpose-timeout';
import {PaidBudgetError, withPaidAnalysis} from './paid-budget';
import {createRuntimePurposeOptions, requireCompletedPurpose} from './purpose-runtime';
import {purposeRuntimeFetch} from './test-support/purpose-runtime-fixture';

afterEach(()=>{vi.useRealTimers();vi.unstubAllGlobals();vi.unstubAllEnvs();vi.restoreAllMocks();});
const head='a'.repeat(40),base='b'.repeat(40);
function fixture(two=false){
 const input:any={title:'Retain pending work',description:'Keep pending work. Preserve cancellation.',taskText:'',repositoryPrivate:false,url:'https://github.com/owner/repo/pull/7',changedFiles:[{path:'queue.py',status:'modified',patch:'@@ -1 +1 @@\n-pending = discard()\n+pending = retain()'}],checks:[],logs:[],sourceProvenance:{version:1,origin:'github_snapshot',headSha:head,baseSha:base,evidenceCapturedAt:'2026-11-15T00:00:00Z',inputFingerprint:{version:1,algorithm:'sha256',value:'c'.repeat(64),coverage:'github_metadata'}}};
 capturePurposeDiffIndex(input,input.changedFiles.map((f:any)=>({filename:f.path,patch:f.patch})),{baseRefSha:base,diffBaseSha:base,headSha:head});
 const sources=buildPurposeSources(input),ref=sources.spans[0].id;
 const spec=compilePurposeSpec(input,{goals:[{sourceRefs:[ref],clauses:(two?['Retain pending work','Preserve cancellation']:['Retain pending work']).map(expectedObservable=>({sourceRefs:[ref],expectedObservable,conditions:[],exceptions:[],obligation:'required' as const,evidenceNeed:'behavioral' as const}))}],contextRefs:sources.spans.slice(1).map(s=>s.id),unprocessedSourceRefs:[],ambiguities:[]});
 const content='pending = retain()\n',blob=createHash('sha1').update('blob '+Buffer.byteLength(content)+'\0'+content).digest('hex');
 const backend={manifest:async(_s:unknown,revision:string)=>({repository:'owner/repo',revision,treeSha:'d'.repeat(40),complete:true,entries:[{path:'queue.py',mode:'100644' as const,size:Buffer.byteLength(content),blobSha:blob}]}),readBlob:async(e:any,revision:string)=>({path:e.path,revision,blobSha:blob,content,complete:true,bytesRead:Buffer.byteLength(content)})};
 return {input,spec,backend};
}
function delay(ms:number,signal:AbortSignal){return new Promise<void>((resolve,reject)=>{const timer=setTimeout(resolve,ms);signal.addEventListener('abort',()=>{clearTimeout(timer);reject(signal.reason);},{once:true});});}
const action=(q:any)=>({actions:[{targetId:q.localization.initial.changed.find((f:any)=>f.side==='head').id,startLine:1,endLine:1,clauseId:q.spec.goals[0].clauses[0].id}],clauses:[],stopReason:'continue'});
const selection=(q:any)=>({actions:[],clauses:q.spec.goals.flatMap((g:any)=>g.clauses.map((c:any)=>({clauseId:c.id,evidenceRefs:q.localization.selectionSources.filter((e:any)=>e.clauseIds.includes(c.id)).map((e:any)=>e.id),counterEvidenceRefs:[]}))),stopReason:'budget'});
function clock(){vi.useFakeTimers({toFake:['setTimeout','clearTimeout','performance','Date']});}

it('stops requesting another read round when its observed latency would consume the selection reserve',async()=>{
 clock();const f=fixture(),r=await createPurposeRepository(f.input,f.backend,{signal:new AbortController().signal}),seen:any[]=[];
 const pending=localizePurpose(f.input,f.spec,r,{mode:'ai',flow:'explore_final_v1',invoke:async(q,s)=>{seen.push(q);if(seen.length===1){await delay(40000,s);return action(q);}return selection(q);}});
 await vi.advanceTimersByTimeAsync(40001);const out=await pending;
 expect(seen.map(q=>q.localization.actionsRemaining)).toEqual([4,0]);
 expect(seen[1].localization.round).toBe(1);expect(seen[1].localization.roundsRemaining).toBe(0);
 expect(contract(purposeRequestSchema(seen[1]))(action(seen[1]))).toBe(false);
 expect(out.evidence).toHaveLength(1);expect(out.limitations).toContain('localization_partial');expect(out.timeBudgetLimited).toBe(true);r.dispose();
});

it('finishes bounded acquired selection when the native locate deadline expires, without attaching unread clauses',async()=>{
 clock();const f=fixture(true),r=await createPurposeRepository(f.input,f.backend,{signal:new AbortController().signal});let n=0;
 const pending=localizePurpose(f.input,f.spec,r,{mode:'ai',flow:'explore_final_v1',invoke:async(q,s)=>{if(++n===1){await delay(40000,s);return action(q);}await delay(100000,s);return selection(q);}}).then(value=>({value}),error=>({error}));
 await vi.advanceTimersByTimeAsync(90001);const result=await pending;expect(result).toHaveProperty('value');const out=(result as any).value;
 expect(out.evidence).toHaveLength(1);expect(out.clauses[1]).toMatchObject({implementationRefs:[],counterEvidenceRefs:[]});
 expect(out.limitations).toContain('localization_partial');expect(out.coverage.collection.readStops).toEqual(expect.arrayContaining([expect.objectContaining({side:'base',reason:'localization_time_budget'})]));
 expect(out.calls).toBe(2);expect(vi.getTimerCount()).toBe(0);r.dispose();
});

it('keeps an uncollected requirement unknown through the existing assessment instead of promoting fallback associations',async()=>{
 clock();const f=fixture(true);let locate=0;
 const provider=async(q:any,s:AbortSignal)=>{if(q.stage==='locate'){if(++locate===1){await delay(40000,s);return action(q);}await delay(100000,s);return selection(q);}return {clauses:q.spec.goals.flatMap((g:any)=>g.clauses.map((c:any,i:number)=>({clauseId:c.id,implementation:'unknown',testRelation:'unknown',evidenceRefs:i?[]:q.evidence.map((e:any)=>e.id),counterEvidenceRefs:[],changeObservations:i?[]:[{basis:'model_interpretation',text:'The supplied interval retains pending work.',evidenceRefs:q.evidence.map((e:any)=>e.id)}],testObservations:[],remainingQuestions:[]})))};};
 const pending=assessPurpose(f.input,generateVerificationReportV2FromInput(f.input),{mode:'advisory',flow:'explore_final_v1',frozenSpec:f.spec,provider,readCurrentInput:async()=>f.input,localization:{mode:'ai',backend:f.backend}}).then(value=>({value}),error=>({error}));
 await vi.advanceTimersByTimeAsync(90001);const result=await pending;expect(result).toHaveProperty('value');const out=(result as any).value;
 expect(out.assessment.state).toBe('limited');expect(out.report.purposeReview.clauses.map((c:any)=>c.implementation)).toEqual(['unknown','unknown']);
 expect(out.report.purposeReview.clauses[1].evidenceRefs).toEqual([]);
 expect(out.report.purposeReview.completionFallbacks).toEqual([{origin:'localization_time_budget'}]);
});

it.each(['cancel','analysis','budget','access','integrity','forged'] as const)('does not turn %s interruption into a limited success',async kind=>{
 clock();const f=fixture(),controller=new AbortController(),parent=kind==='analysis'?purposeDeadline(90000,'analysis_deadline'):undefined;
 const signal=parent?.signal??controller.signal,r=await createPurposeRepository(f.input,f.backend,{signal});let n=0;const cause=kind==='budget'?new PaidBudgetError('hard_pause'):new Error(kind==='integrity'?'localization_blob_invalid':kind==='access'?'purpose_provider_http':'localization_deadline');
 const pending=localizePurpose(f.input,f.spec,r,{mode:'ai',flow:'explore_final_v1',signal,invoke:async(q,s)=>{if(++n===1)return action(q);if(kind==='cancel'){controller.abort(cause);throw cause;}if(kind==='analysis'){await delay(100000,s);return selection(q);}throw cause;}}).then(value=>({value}),error=>({error}));
 await vi.advanceTimersByTimeAsync(90001);const out=await pending;expect(out).toHaveProperty('error');if(kind!=='analysis')expect((out as any).error).toBe(cause);parent?.dispose();r.dispose();
});

it.each([{firstRoundMs:0,settlementDenied:false},{firstRoundMs:40000,settlementDenied:false},{firstRoundMs:40000,settlementDenied:true}])('preserves native settlement protection after timeout ($firstRoundMs ms; denied=$settlementDenied)',async({firstRoundMs,settlementDenied})=>{
 clock();const f=fixture(),actions:any[]=[],generations:string[]=[];let late!: (r:Response)=>void,unknownCall:string|undefined;
 vi.stubEnv('AGENTPROOF_CONTROL_PLANE_SUPABASE_URL','https://budget.fixture');vi.stubEnv('AGENTPROOF_CONTROL_PLANE_SUPABASE_SERVICE_ROLE_KEY','fixture-service');
 const normal=purposeRuntimeFetch(async()=>{throw Error('unexpected_network');},'owner/repo','queue.py',{onBudget:b=>actions.push(b)});
 vi.stubGlobal('fetch',async(u:any,init:any)=>{const url=String(u);if(url.startsWith('https://api.openai.com/')&&!url.endsWith('/input_tokens')){const b=JSON.parse(init.body),q=JSON.parse(b.input[1].content);generations.push(q.stage??'write');if(q.stage==='locate'){if(q.localization.round===0){await delay(firstRoundMs,init.signal);}else{unknownCall=actions.filter(b=>b.p_action==='reserve').at(-1)?.p_call;return new Promise<Response>((resolve,reject)=>{late=resolve;init.signal.addEventListener('abort',()=>reject(init.signal.reason),{once:true});});}}}const response=await normal(u,init);if(/^https:\/\/budget\.fixture\/rest\/v1\/rpc\/agentproof_paid_(?:generation_)?budget$/.test(url)){const b=JSON.parse(init.body);if(b.p_action==='config'){const v=await response.json();v.config.prices['openai/gpt-6-luna'].callReserveKrw='50';return Response.json(v);}if(settlementDenied&&b.p_action==='settle'&&b.p_charge===null)return Response.json({allowed:false,reason:'hard_pause'});}return response;});
 const opts=createRuntimePurposeOptions(f.input,{env:{AGENTPROOF_PURPOSE_PROVIDER:'openai',OPENAI_API_KEY:'fixture-key',AGENTPROOF_OPENAI_PURPOSE_CONTRACT_CONFIRMED:'1'},readCurrentInput:async()=>f.input,reportLanguage:'en'}); opts.dualJudgment=false; // single-sample path under test
 const pending=withPaidAnalysis('locate-limited-native',()=>assessPurpose(f.input,generateVerificationReportV2FromInput(f.input),opts)).then(value=>({value}),error=>({error}));
 await vi.advanceTimersByTimeAsync(90001);const result=await pending;
 if(settlementDenied){expect(result).toHaveProperty('error');expect((result as any).error).toBeInstanceOf(PaidBudgetError);expect((result as any).error.code).toBe('hard_pause');expect(generations).toEqual(['purpose','locate','locate']);}
 else{expect(result).toHaveProperty('value');const out=(result as any).value;requireCompletedPurpose(out.report);expect(out.assessment.state).toBe('limited');expect(out.report.purposeReview.readerWriting.model).toBe('gpt-6.1-terra');expect(out.report.purposeReview.completionFallbacks).toEqual([{origin:'localization_time_budget'}]);expect(generations).toEqual(['purpose','locate','locate','assess','write']);}
 const reservation=actions.find(b=>b.p_action==='reserve'&&b.p_call===unknownCall);expect(reservation.p_reserve).toBe(50000);expect(reservation.p_reserve).toBeGreaterThanOrEqual(36576);
 expect(actions.filter(b=>b.p_action==='settle'&&b.p_call===unknownCall).map(b=>b.p_charge)).toEqual([null]);
 late(Response.json({usage:{input_tokens:1,output_tokens:1}}));await vi.advanceTimersByTimeAsync(1);
 expect(actions.filter(b=>b.p_action==='settle'&&b.p_call===unknownCall).map(b=>b.p_charge)).toEqual([null]);expect(actions.at(-1).p_action).toBe('close');expect(vi.getTimerCount()).toBe(0);
});

it('stops remaining source actions before they consume the selection reserve',async()=>{
 clock();const f=fixture(),read=f.backend.readBlob;let reads=0;
 f.backend.readBlob=async(e,revision)=>{reads++;await delay(20000,new AbortController().signal);return read(e,revision);};
 const r=await createPurposeRepository(f.input,f.backend,{signal:new AbortController().signal});const seen:any[]=[];
 const pending=localizePurpose(f.input,f.spec,r,{mode:'ai',flow:'explore_final_v1',invoke:async(q:any,s)=>{seen.push(q);if(seen.length===1){await delay(40000,s);const a=action(q);return {...a,actions:[...a.actions,{...a.actions[0],targetId:q.localization.initial.changed.find((f:any)=>f.side==='base').id}]};}return selection(q);}});
 await vi.advanceTimersByTimeAsync(60001);const out=await pending;expect(reads).toBe(1);expect(out.coverage.readOutcomes).toHaveLength(1);expect(seen[1].localization.actionsRemaining).toBe(0);r.dispose();
});

it('uses deterministic hunk evidence after a native round-zero provider timer without fabricating a judgment',async()=>{
 clock();const f=fixture(),seen:any[]=[];const pending=assessPurpose(f.input,generateVerificationReportV2FromInput(f.input),{mode:'advisory',flow:'explore_final_v1',frozenSpec:f.spec,provider:async(q:any,s)=>{seen.push(q);if(q.stage==='locate'){await delay(100000,s);return action(q);}return {clauses:q.spec.goals.flatMap((g:any)=>g.clauses.map((c:any)=>({clauseId:c.id,implementation:'unknown',testRelation:'unknown',evidenceRefs:q.evidence.map((e:any)=>e.id),counterEvidenceRefs:[],changeObservations:[{basis:'model_interpretation',text:'The supplied interval retains pending work.',evidenceRefs:q.evidence.map((e:any)=>e.id)}],testObservations:[],remainingQuestions:[]})))};},readCurrentInput:async()=>f.input,localization:{mode:'ai',backend:f.backend}});
 await vi.advanceTimersByTimeAsync(60001);const out=await pending;expect(seen.map(q=>q.stage)).toEqual(['locate','assess']);expect(seen[1].evidence).toHaveLength(1);expect(seen[1].evidence[0]).toMatchObject({path:'queue.py',content:'pending = retain()'});expect(out.assessment!.limitations).toContain('localization_no_source_seeded');expect(out.report.purposeReview!.clauses[0].implementation).toBe('unknown');
});

it('retains an exhausted native localization deadline with no source instead of reading beyond it',async()=>{
 clock();const f=fixture(),r=await createPurposeRepository(f.input,f.backend,{signal:new AbortController().signal}),seed=vi.spyOn(r,'seedUnreadChangedHunks');
 const pending=localizePurpose(f.input,f.spec,r,{mode:'ai',flow:'explore_final_v1',invoke:async(q,s)=>{await delay(100000,s);return action(q);}});await vi.advanceTimersByTimeAsync(90001);const out=await pending;expect(out.evidence).toEqual([]);expect(seed).not.toHaveBeenCalled();expect(out.limitations).not.toContain('localization_no_source_seeded');r.dispose();
});
