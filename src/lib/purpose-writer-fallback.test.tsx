import {afterEach,expect,it,vi} from 'vitest';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {assessPurpose} from './purpose-assessment';
import {capturePurposeDiffIndex} from './purpose-github';
import {createGitHubPurposeRepositoryBackend} from './purpose-repository-github';
import {createRuntimePurposeOptions,requireCompletedPurpose} from './purpose-runtime';
import {purposeRuntimeFetch} from './test-support/purpose-runtime-fixture';
import {purposeFailureDiagnostic} from './purpose-failure';
import {withPaidAnalysis} from './paid-budget';
import {isPurposeReview,isPurposeReviewForSummary} from './purpose-summary';
import {generateVerificationReportV2FromInput} from './verifier';
import {prepareTenantDetailReportForStorage} from './server-report-store';
import {projectTenantPersistedReport,validateTenantPersistedReport} from './tenant-report-validation';
import {formatPurposeReview,purposeTableRows} from './shared-report-copy';
import {ReportTopSummary} from '../components/ReportTopSummary';
import type {PurposeReview} from './purpose-contract';
import type {PullRequestInput} from './types';

afterEach(()=>{vi.useRealTimers();vi.unstubAllGlobals();vi.unstubAllEnvs();vi.restoreAllMocks();});
const secret='synthetic-writer-fallback-signing-secret-32';
const head='a'.repeat(40),base='b'.repeat(40);
type Reason='analysis_ambiguous'|'insufficient_description';
function fixture({reason='analysis_ambiguous',locale='en',unknown=false,wire,afterRefusal,privateRepository=false,dual=false}: {dual?:boolean;
 reason?:Reason;locale?:'en'|'ko';unknown?:boolean;wire?:unknown;afterRefusal?:()=>void;privateRepository?:boolean;
}={}){
 const input:PullRequestInput={title:'Retain pending work',taskText:'',description:'Keep pending work.',repositoryPrivate:privateRepository,
  url:'https://github.com/owner/repo/pull/7',changedFiles:[{path:'queue.py',status:'modified',patch:'@@ -1 +1 @@\n-pending = discard()\n+pending = retain()'},
   {path:'unread.py',status:'modified',patch:'@@ -20 +20 @@ def unread()\n-old\n+new'}],checks:[],logs:[],
  sourceProvenance:{version:1,origin:'github_snapshot',headSha:head,baseSha:base,evidenceCapturedAt:'2026-11-16T00:00:00Z',inputFingerprint:{version:1,algorithm:'sha256',value:'c'.repeat(64),coverage:'github_metadata'}}};
 capturePurposeDiffIndex(input,input.changedFiles.map(f=>({filename:f.path,patch:f.patch})),{baseRefSha:base,diffBaseSha:base,headSha:head});
 vi.stubEnv('AGENTPROOF_CONTROL_PLANE_SUPABASE_URL','https://budget.fixture');
 vi.stubEnv('AGENTPROOF_CONTROL_PLANE_SUPABASE_SERVICE_ROLE_KEY','synthetic-service');
 vi.spyOn(console,'info').mockImplementation(()=>{});
 const requests:{stage:string;count:boolean}[]=[],budget:any[]=[];
 const normal=purposeRuntimeFetch(async()=>{throw new Error('unexpected_network');},'owner/repo','queue.py',{privateRepository,onBudget:b=>budget.push(b)});
 vi.stubGlobal('fetch',vi.fn(async(u:RequestInfo|URL,init?:RequestInit)=>{
  const url=String(u);
  if(!url.startsWith('https://api.openai.com/'))return normal(u,init);
  const b=JSON.parse(String(init?.body)),q=JSON.parse(b.input[1].content),count=url.endsWith('/input_tokens');
  const stage=q.draftAnalysis?'write':q.stage;requests.push({stage,count});
  expect(JSON.stringify(q)).not.toContain('completionFallbacks');
  const response=await normal(u,init);
  if(count)return response;
  const raw=await response.json();
  if(stage==='assess'&&unknown){const value=JSON.parse(raw.output[0].content[0].text);for(const unit of value.units)unit.implementation='unknown';raw.output[0].content[0].text=JSON.stringify(value);}
  if(stage==='write'){raw.output[0].content[0].text=JSON.stringify({result:(typeof wire==='function'?wire(q):wire)??{status:'cannot_write',reason}});afterRefusal?.();}
  return Response.json(raw);
 }));
 // Test the assessment consent gate independently from the adapter's grant lookup.
 const fresh=vi.fn(async()=>input),options=createRuntimePurposeOptions({...input,repositoryPrivate:false},{env:{AGENTPROOF_PURPOSE_PROVIDER:'openai',OPENAI_API_KEY:'synthetic-key',AGENTPROOF_OPENAI_PURPOSE_CONTRACT_CONFIRMED:'1'},readCurrentInput:fresh,reportLanguage:locale}); options.dualJudgment=dual; // single-sample path unless a test opts in
 let draft:PurposeReview|undefined;
 const writer=options.readerWriter!;
 options.readerWriter=vi.fn(async(r,s,sources)=>{draft=structuredClone(r);return writer(r,s,sources);});
 const run=()=>withPaidAnalysis('writer-limited-'+reason,()=>assessPurpose(input,generateVerificationReportV2FromInput(input),options));
 return {input,options,run,fresh,requests,budget,draft:()=>draft!};
}

it.each([
 {reason:'analysis_ambiguous' as const,locale:'en' as const,unknown:true},
 {reason:'insufficient_description' as const,locale:'ko' as const,unknown:false}
])('completes $reason with unchanged assess evidence and signed limited storage',async scenario=>{
 const f=fixture(scenario),out=await f.run(),r=out.report.purposeReview!,draft=f.draft();
 requireCompletedPurpose(out.report);
 expect(out.assessment!.state).toBe('limited');expect(out.report.purposeAssessmentSummary!.state).toBe('limited');
 expect(r.completionFallbacks).toEqual([{origin:'writer_cannot_write',reason:scenario.reason}]);
 expect(draft.completionFallbacks).toBeUndefined();
 expect(r.clauses).toEqual(draft.clauses);expect(r.references).toEqual(draft.references);
 expect(r.authorReferences).toEqual(draft.authorReferences);expect(r.comparisonBasis).toEqual(draft.comparisonBasis);
 expect(r.readerWriting).toBeUndefined();expect(r.readerSummary).toBeUndefined();expect(r.clauses.every(c=>!c.readerRow&&!c.readerPresentation)).toBe(true);
 const implementation=scenario.unknown?'unknown':'supports';
 expect(r.clauses.map(c=>c.implementation)).toEqual([implementation]);
 expect(out.assessment!.goals[0].clauseResults[0].implementation).toBe(implementation);
 expect(out.report.purposeAssessmentSummary!.goals[0].implementation).toBe(implementation);
 expect(f.options.readerWriter).toHaveBeenCalledOnce();expect(f.fresh).toHaveBeenCalledOnce();
 expect(f.requests.filter(q=>!q.count).map(q=>q.stage)).toEqual(['purpose','locate','locate','assess','write']);
 expect(f.requests.filter(q=>q.count)).toHaveLength(5);
 expect(f.budget.filter(b=>b.p_action==='settle')).toHaveLength(5);expect(f.budget.at(-1).p_action).toBe('close');
 expect(r.unreadChanges?.map(n=>n.path)).toEqual(['unread.py']);
 const stored=projectTenantPersistedReport(prepareTenantDetailReportForStorage(out.report,'verified_agentproof',secret),secret);
 expect(validateTenantPersistedReport(stored,secret).valid).toBe(true);expect(stored.purposeReview).toEqual(r);
 const roundTrip=JSON.parse(JSON.stringify(stored));expect(validateTenantPersistedReport(roundTrip,secret).valid).toBe(true);
 roundTrip.purposeReview.completionFallbacks[0].reason=scenario.reason==='analysis_ambiguous'?'insufficient_description':'analysis_ambiguous';
 expect(validateTenantPersistedReport(roundTrip,secret).valid).toBe(false);
 expect(JSON.stringify(stored)).not.toMatch(/synthetic-key|synthetic-service|pending = retain|readOutcomes/);
 const title=scenario.locale==='ko'?'작성 단계 제한':'Writing stage limited',note=scenario.locale==='ko'?'확인하지 않은 변경':'Unread changes';
 const html=renderToStaticMarkup(createElement(ReportTopSummary,{report:out.report}));
 const visible=html.replace(/<tr class="report-purpose-row-detail"[\s\S]*?<\/tr>/g,'').replace(/<details[\s\S]*?<\/details>/g,'');
 expect(visible).toContain(title);expect(html).toContain(`aria-label="${note}"`);expect(html).toContain('unread.py');expect(html).toContain('aria-expanded="false"');
 if(scenario.unknown){expect(purposeTableRows(r)[0].verdict).toEqual(['partial','Needs confirmation']);expect(visible).toContain('Needs confirmation');}
 for(const format of ['text','markdown'] as const){const copy=formatPurposeReview(r,{format});expect(copy).toContain(title);expect(copy).toContain(note);expect(copy).toContain(r.clauses[0].changeDescriptions[0].text);}
});

it('shows cited assessment text in the change cell when writing was limited by insufficient description',async()=>{
 const f=fixture({reason:'insufficient_description',unknown:true});
 const {report}=await f.run();
 const review=report.purposeReview!,clause=review.clauses[0];
 const observation=clause.changeDescriptions[0];
 expect(observation.evidenceRefs.length).toBeGreaterThan(0);
 const requestTitle='Implement the requested change so work remains queued until completion';
 clause.changeSummary={text:requestTitle,evidenceRefs:observation.evidenceRefs};
 const html=renderToStaticMarkup(createElement(ReportTopSummary,{report}));
 const changeCell=html.match(/<td class="report-row-change"[^>]*>([\s\S]*?)<\/td>/)?.[1];
 expect(changeCell).toBe(renderToStaticMarkup(createElement('p',{className:'report-row-text'},observation.text)));
 expect(purposeTableRows(review)[0].verdict[0]).toBe('partial');
 for(const format of ['text','markdown'] as const){
  const copy=formatPurposeReview(review,{format,part:'main'});
  expect(copy).toContain(observation.text);
  expect(copy).not.toContain(requestTitle);
  expect(copy).toContain('Writing stage limited');
 }
 clause.changeDescriptions=[{text:'Uncited claim',evidenceRefs:[]}];
 clause.testDescriptions=[observation];
 expect(purposeTableRows(review)[0].change).toBe(observation.text);
 clause.changeSummary={text:'Old title',evidenceRefs:observation.evidenceRefs};
 const longObservation={text:'Blocks work only when verification fails.',evidenceRefs:observation.evidenceRefs};
 clause.changeDescriptions=[longObservation];
 const preview='Blocks…';
 expect(purposeTableRows(review)[0].change).toBe(preview);
 expect(renderToStaticMarkup(createElement(ReportTopSummary,{report}))).toContain(preview);
 for(const format of ['text','markdown'] as const){
  expect(formatPurposeReview(review,{format,part:'main'})).toContain(preview);
  expect(formatPurposeReview(review,{format,part:'details'})).toContain(longObservation.text);
 }
 clause.changeSummary={text:requestTitle,evidenceRefs:observation.evidenceRefs};
 clause.changeDescriptions=[];
 clause.testDescriptions=[];
 expect(purposeTableRows(review)[0].change).toBe('No interpreted change');
 review.completionFallbacks=[{origin:'writer_cannot_write',reason:'analysis_ambiguous'}];
 expect(purposeTableRows(review)[0].change).toBe(requestTitle);
});

it.each([
 {status:'cannot_write',reason:'not_a_valid_reason'},
 {status:'cannot_write',reason:'analysis_ambiguous',extra:'invalid'},
 {status:'ok',rows:[]}
])('preserves strict invalid/schema writer failures: %j',async wire=>{
 const f=fixture({wire});await expect(f.run()).rejects.toThrow('purpose_writer_invalid');
 expect(f.options.readerWriter).toHaveBeenCalledOnce();expect(f.fresh).not.toHaveBeenCalled();
});

it('does not mistake an unbranded error message for a parsed refusal',async()=>{
 const f=fixture(),cause=new Error('purpose_writer_cannot_write');f.options.readerWriter=vi.fn(async()=>{throw cause;});
 await expect(f.run()).rejects.toBe(cause);expect(f.options.readerWriter).toHaveBeenCalledOnce();expect(f.fresh).not.toHaveBeenCalled();
});

it('keeps invalid successful writer projections strict',async()=>{
 const f=fixture();f.options.readerWriter=vi.fn(async()=>({model:'gpt-6.1-terra',presentation:{status:'ok',analysisHash:'wrong',units:[]},usage:{input:1,output:1,reasoning:0},wallMs:1} as any));
 await expect(f.run()).rejects.toThrow('purpose_writer_invalid');expect(f.options.readerWriter).toHaveBeenCalledOnce();
});

it.each([null,undefined])('fails on an empty writer success instead of treating it as a refusal (%s)',async value=>{
 const f=fixture();f.options.readerWriter=vi.fn(async()=>value as any);
 await expect(f.run()).rejects.toThrow();expect(f.fresh).not.toHaveBeenCalled();
});

it('records both actual fallback origins when the native locate deadline and writer refusal occur together',async()=>{
 vi.useFakeTimers({toFake:['setTimeout','clearTimeout','performance','Date']});
 const f=fixture({unknown:true}),provider=f.options.provider!;let locate=0;
 f.options.provider=async(q,s)=>{
  if(q.stage==='locate'&&++locate===2){await new Promise<void>((resolve,reject)=>{const timer=setTimeout(resolve,100000);s.addEventListener('abort',()=>{clearTimeout(timer);reject(s.reason);},{once:true});});}
  return provider(q,s);
 };
 const pending=f.run();await vi.advanceTimersByTimeAsync(90001);const out=await pending,r=out.report.purposeReview!;
 requireCompletedPurpose(out.report);
 expect(r.completionFallbacks).toEqual([{origin:'localization_time_budget'},{origin:'writer_cannot_write',reason:'analysis_ambiguous'}]);
 expect(r.clauses).toEqual(f.draft().clauses);expect(r.clauses[0].implementation).toBe('unknown');
 const stored=projectTenantPersistedReport(prepareTenantDetailReportForStorage(out.report,'verified_agentproof',secret),secret);
 expect(validateTenantPersistedReport(stored,secret).valid).toBe(true);expect(stored.purposeReview!.completionFallbacks).toEqual(r.completionFallbacks);
 expect(f.options.readerWriter).toHaveBeenCalledOnce();expect(vi.getTimerCount()).toBe(0);
});

it.each(['freshness','cancel','consent'] as const)('keeps the post-refusal %s gate active',async gate=>{
 const controller=new AbortController();let granted=true;
 const f=fixture({privateRepository:gate==='consent',afterRefusal:()=>{if(gate==='cancel')controller.abort(new Error('cancelled_after_refusal'));if(gate==='consent')granted=false;}});
 if(gate==='freshness')f.fresh.mockImplementation(async()=>({...f.input,description:'Changed after writing'}));
 if(gate==='cancel')Object.assign(f.options,{signal:controller.signal});
 if(gate==='consent'){
  const authorize=async()=>granted;f.options.authorizePrivate=authorize;
  f.options.localization!.backend=createGitHubPurposeRepositoryBackend(f.input,{token:'synthetic-github-token',privateAccess:{repositoryId:9,authorize}});
 }
 await expect(f.run()).rejects.toThrow(gate==='freshness'?'purpose_stale':gate==='cancel'?'cancelled_after_refusal':'purpose_private_consent_required');
 expect(f.options.readerWriter).toHaveBeenCalledOnce();
});

it('validates fallback provenance and retains legacy acceptance without allowing reader prose on an assess-only report',async()=>{
 const f=fixture(),out=await f.run(),r=out.report.purposeReview!;
 expect(isPurposeReview(r)).toBe(true);
 const legacy=structuredClone(r);delete legacy.completionFallbacks;expect(isPurposeReview(legacy)).toBe(true);
 expect(isPurposeReviewForSummary(r,{...out.report.purposeAssessmentSummary,state:'complete'})).toBe(false);
 for(const edit of [
  (v:any)=>v.completionFallbacks=[],
  (v:any)=>v.completionFallbacks.push(v.completionFallbacks[0]),
  (v:any)=>v.completionFallbacks[0].reason='untrusted',
  (v:any)=>v.completionFallbacks[0].origin='untrusted',
  (v:any)=>v.completionFallbacks[0].extra='untrusted',
  (v:any)=>v.readerWriting={version:1,model:'gpt-6.1-terra',effort:'high',wallMs:1,totalMs:1,input:1,output:1,reasoning:0},
  (v:any)=>v.clauses[0].readerRow={version:1,change:{text:'Invented reader sentence.',from:['change:0'],evidenceRefs:v.clauses[0].evidenceRefs},notes:[]}
 ]){const changed=structuredClone(r);edit(changed);expect(isPurposeReview(changed)).toBe(false);}
});

it('discards the production writer’s foreign prose and signs the already-validated limited review',async()=>{
 const f=fixture({locale:'ko',wire:(q:any)=>({status:'ok',rows:[{clauseId:q.draftAnalysis.units[0].clauseId,result:{text:'処理が完了しました。',from:['change:0']},conditions:[],details:[]}]})});
 const out=await f.run(),review=out.report.purposeReview!;
 expect(review.completionFallbacks).toEqual([{origin:'writer_cannot_write',reason:'language_mismatch'}]);
 expect(review.clauses).toEqual(f.draft().clauses);
 expect(review.references).toEqual(f.draft().references);
 expect(out.report.purposeAssessmentSummary?.state).toBe('limited');
 expect(f.options.readerWriter).toHaveBeenCalledOnce();expect(f.fresh).toHaveBeenCalledOnce();
 expect(f.requests.filter(r=>r.stage==='write'&&!r.count)).toHaveLength(1);
 expect(f.budget.filter(p=>p.p_action==='settle')).toHaveLength(5);
 const stored=projectTenantPersistedReport(prepareTenantDetailReportForStorage(out.report,'verified_agentproof',secret),secret);
 expect(validateTenantPersistedReport(stored,secret).valid).toBe(true);
 expect(JSON.stringify(stored)).not.toContain('処理');
});

it.each([
 [true,'github_source_unavailable'],[false,'github_source_unavailable'],
 [true,'github_source_changed'],[false,'github_source_changed'],
 [true,'github_head_changed'],[false,'github_head_changed'],
] as const)('runtime freshness with writer=%s records %s and keeps the legacy stale message',async (writer,code)=>{
 const f=fixture();
 if(!writer)f.options.readerWriter=undefined;
 const fresh=vi.fn(async()=>{
  if(code==='github_source_unavailable')return null;
  if(code==='github_source_changed')return {...f.input,description:'Different observed purpose'};
  return {...f.input,sourceProvenance:{...f.input.sourceProvenance!,headSha:'f'.repeat(40)}};
 });
 f.options.readCurrentInput=fresh;
 const error=await f.run().catch(e=>e);
 expect(error).toHaveProperty('message','purpose_stale');
 expect(purposeFailureDiagnostic(error)).toMatchObject({phase:'freshness',code,sourceReason:code});
 expect(fresh).toHaveBeenCalledOnce();
 expect(f.requests.filter(r=>!r.count).map(r=>r.stage)).toEqual(['purpose','locate','locate','assess',...(writer?['write']:[])]);
});

it('E82 W1-3 runs the dual path through the writer once and stores a valid limited review',async()=>{
 const f=fixture({reason:'insufficient_description',locale:'ko',dual:true}),out=await f.run();
 requireCompletedPurpose(out.report);
 expect(f.requests.filter(r=>!r.count).map(r=>r.stage).filter(s=>s==='assess')).toHaveLength(2);
 expect(f.requests.filter(r=>!r.count&&r.stage==='locate').length).toBeGreaterThanOrEqual(2);
 expect(f.options.readerWriter).toHaveBeenCalledOnce();
 expect(out.metrics!.calls).toBeLessThanOrEqual(18);
 expect((out.metrics as any).dual.rows.length).toBeGreaterThan(0);
});

it.each(['en','ko'] as const)('shows plain provider-refusal copy on screen and in exports (%s) and stores the reason',async locale=>{
 const f=fixture({locale}),out=await f.run(),r=out.report.purposeReview!;
 r.completionFallbacks=[{origin:'writer_cannot_write',reason:'provider_refusal'}];
 const stored=projectTenantPersistedReport(prepareTenantDetailReportForStorage(out.report,'verified_agentproof',secret),secret);
 expect(validateTenantPersistedReport(JSON.parse(JSON.stringify(stored)),secret).valid).toBe(true);
 const note=locale==='ko'?'AI 제공자가 이 변경에 대한 설명 작성을 거절해':'The AI provider declined to write the explanation for this change';
 const html=renderToStaticMarkup(createElement(ReportTopSummary,{report:out.report}));
 expect(html).toContain(note);expect(html).not.toMatch(/refusal|provider_refusal/);
 for(const format of ['text','markdown'] as const){const copy=formatPurposeReview(r,{format});expect(copy).toContain(note);expect(copy).not.toMatch(/provider_refusal/);}
});

it.each(['en','ko'] as const)('shows the generic writer-limited note for writer_invalid (%s) and stores it',async locale=>{
 const f=fixture({locale}),out=await f.run(),r=out.report.purposeReview!;
 r.completionFallbacks=[{origin:'writer_cannot_write',reason:'writer_invalid'}];
 const stored=projectTenantPersistedReport(prepareTenantDetailReportForStorage(out.report,'verified_agentproof',secret),secret);
 expect(validateTenantPersistedReport(JSON.parse(JSON.stringify(stored)),secret).valid).toBe(true);
 const note=locale==='ko'?'독자용 문장을 완성하지 못해':'reader wording could not be completed';
 expect(renderToStaticMarkup(createElement(ReportTopSummary,{report:out.report}))).toContain(note);
 for(const format of ['text','markdown'] as const)expect(formatPurposeReview(r,{format})).toContain(note);
});

it('still fails the report when the GPT writer answer fails validation, without a replay',async()=>{
 const f=fixture({wire:{status:'ok',rows:[]}});
 await expect(f.run()).rejects.toThrow('purpose_writer_invalid');
 expect(f.requests.filter(q=>!q.count&&q.stage==='write')).toHaveLength(1);
});
