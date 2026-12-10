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


// ---- E82 W1: dual judgment (fixture above copied from purpose-validation-retry.test.ts) ----
import {mergeDualUnitProposals,rowAgreement,memberFits,unionDualEvidence,unitDisplayedFit} from './purpose-dual-consensus';
import {withPurposeMeasurement,withPurposeMeasurementSample,observePurposeMeasurement} from './purpose-measurement';

const unit=(ids:string[],implementation:'supports'|'contradicts'|'unknown',refs=['pe_'+'1'.repeat(24)],extra:Record<string,unknown>={})=>({candidateClauseIds:ids,purpose:'P '+ids.join(','),implementation,testRelation:'unknown' as const,evidenceRefs:refs,counterEvidenceRefs:implementation==='contradicts'?refs:[],
 changeObservations:[{basis:'model_interpretation' as const,text:'Change '+ids.join(','),evidenceRefs:refs}],testObservations:[],remainingQuestions:[],changeSummary:{text:'Title '+ids.join(','),evidenceRefs:refs},...extra}) as any;
const spec=(ids:string[])=>({goals:ids.map(id=>({clauses:[{id,expectedObservable:'Member '+id,conditions:[],exceptions:[]}]}))}) as any;

it('W1-1 keeps a definite verdict only when every member agrees in both samples',()=>{
 const b=memberFits([{members:['m1','m2'],fit:'supports'},{members:['m3'],fit:'contradicts'}]);
 expect(rowAgreement({members:['m1','m2'],fit:'supports'},b)).toBe('agreed');
 expect(rowAgreement({members:['m1','m3'],fit:'supports'},b)).toBe('opposite');
 expect(rowAgreement({members:['m1','m4'],fit:'supports'},b)).toBe('b_missing');
 expect(rowAgreement({members:['m3'],fit:'unknown'},b)).toBe('unknown_in_a');
 expect(rowAgreement({members:['m1'],fit:'supports'},memberFits([{members:['m1'],fit:'unknown'}]))).toBe('b_unknown');
});
it('W1-1 merges agreed citations only from B units within the row, and strips prose on opposite verdicts',()=>{
 const r1='pe_'+'1'.repeat(24),r2='pe_'+'2'.repeat(24),r3='pe_'+'3'.repeat(24);
 const a={units:[unit(['m1','m2'],'supports',[r1]),unit(['m3'],'supports',[r1])],contextClauseIds:[]};
 const b={units:[unit(['m1'],'supports',[r2]),unit(['m2','m3'],'supports',[r3])],contextClauseIds:[]};
 const merged=mergeDualUnitProposals(a,b,spec(['m1','m2','m3']),[]);
 expect(merged.proposal.units[0].evidenceRefs).toEqual([r1,r2]); // m1 ⊆ row; m2+m3 crosses rows, not merged
 expect(merged.proposal.units[1].evidenceRefs).toEqual([r1]);
 expect(merged.rows.map(r=>r.agreement)).toEqual(['agreed','agreed']);
 const opposite=mergeDualUnitProposals({units:[unit(['m1'],'supports')],contextClauseIds:[]},{units:[unit(['m1'],'contradicts')],contextClauseIds:[]},spec(['m1']),[]);
 const u=opposite.proposal.units[0];
 expect(u.implementation).toBe('unknown');expect(u.changeObservations).toEqual([]);expect(u.changeSummary!.text).toBe('Title m1');expect(unitDisplayedFit(u)).toBe('unknown');
});
it('W1-1 uses B prose when B is the unknown sample with the same members, else the title only',()=>{
 const same=mergeDualUnitProposals({units:[unit(['m1'],'supports')],contextClauseIds:[]},{units:[unit(['m1'],'unknown',undefined,{changeSummary:{text:'B title',evidenceRefs:[]}})],contextClauseIds:[]},spec(['m1']),[]);
 expect(same.proposal.units[0].changeSummary!.text).toBe('B title');expect(same.proposal.units[0].implementation).toBe('unknown');
 const other=mergeDualUnitProposals({units:[unit(['m1','m2'],'supports')],contextClauseIds:[]},{units:[unit(['m1'],'unknown'),unit(['m2'],'supports')],contextClauseIds:[]},spec(['m1','m2']),[]);
 expect(other.proposal.units[0].changeObservations).toEqual([]);expect(other.proposal.units[0].implementation).toBe('unknown');
});
it('W1-1 keeps a member that only B judged as its own unknown row, and leaves no definite verdict with one sample',()=>{
 const merged=mergeDualUnitProposals({units:[unit(['m1'],'supports')],contextClauseIds:['m2']},{units:[unit(['m1'],'supports'),unit(['m2'],'supports')],contextClauseIds:[]},spec(['m1','m2']),[]);
 expect(merged.proposal.contextClauseIds).toEqual([]);
 expect(merged.proposal.units.map((u:any)=>[u.candidateClauseIds,u.implementation])).toEqual([[['m1'],'supports'],[['m2'],'unknown']]);
 const single=mergeDualUnitProposals({units:[unit(['m1'],'supports'),unit(['m2'],'unknown')],contextClauseIds:[]},null,spec(['m1','m2']),[]);
 expect(single.proposal.units.map(unitDisplayedFit)).toEqual(['unknown','unknown']);expect(single.rows.every(r=>r.agreement==='single_sample')).toBe(true);
});
it('W1-1 bounds the evidence union, keeping counter-evidence and hunk overlap first',()=>{
 const ev=(n:number,clause:string)=>({id:'pe_'+String(n).padStart(24,'0'),path:'a.ts',side:'head',revision:head,startLine:n,endLine:n,rawHash:'r',contentHash:'c',content:'x'.repeat(4000),completeness:'complete_interval',collection:'exact_blob',clauseIds:[clause]}) as any;
 const a=Array.from({length:16},(_,i)=>ev(i,'m1')),b=Array.from({length:16},(_,i)=>ev(i+10,'m2'));
 const counter=new Set([b[15].id]),hunk=new Set([b[14].id]);
 const r=unionDualEvidence([a,b],{counter,hunk});
 expect(r.evidence.length+r.omitted.length).toBe(26);
 expect(Buffer.byteLength(JSON.stringify(r.evidence))).toBeLessThanOrEqual(96000);
 expect(r.evidence.some(e=>e.id===b[15].id)&&r.evidence.some(e=>e.id===b[14].id)).toBe(true);
 const shared=unionDualEvidence([[ev(1,'m1')],[ev(1,'m2')]],{counter:new Set(),hunk:new Set()});
 expect(shared.evidence).toHaveLength(1);expect(shared.evidence[0].clauseIds).toEqual(['m1','m2']);
});
it('W1-3 runs two locates on separate repositories, two assessments over the union, and one stored review',async()=>{
 const f=fixture({ai:true});const events:any[]=[];
 const r=await withPurposeMeasurement(e=>events.push(e),()=>f.run({dualJudgment:true}));
 expect(f.generations.map(g=>g.q.stage).sort()).toEqual(['assess','assess','locate','locate','locate','locate','purpose']);
 const assess=f.generations.filter(g=>g.q.stage==='assess');expect(assess[0].q.evidence).toEqual(assess[1].q.evidence);
 expect(f.backend.manifest.mock.calls.length).toBe(4); // head+base per repository; this fake backend has no cache
 expect(r.metrics!.calls).toBeLessThanOrEqual(18);
 expect((r.metrics as any).dual.rows).toEqual([{members:expect.any(Array),a:'supports',b:'supports',agreement:'agreed'}]);
 expect(r.report.purposeReview!.clauses[0].implementation).toBe('supports');
 const dual=events.find(e=>e.kind==='dual');expect(dual.samples).toBe(2);
  assertIndependentCharges(f);
});
it('W1-3 shows no definite verdict when the two samples disagree',async()=>{
 const f=fixture({ai:true,mutate:(q,n,w)=>{if(q.stage==='assess'&&n===2)w.units[0].implementation='unknown';}});
 const r=await f.run({dualJudgment:true});
 expect(r.report.purposeReview!.clauses[0].implementation).toBe('unknown');
 expect((r.metrics as any).dual.rows[0].agreement).toBe('b_unknown');
});
it('W1-4 requests a failed sample once more, then completes without a definite verdict',async()=>{
 const f=fixture({ai:true,mutate:(q,n,w)=>{if(q.stage==='assess'&&n>=2)w.units[0].evidenceRefs=['FORGED_REF_CANARY'];}});
 const r=await f.run({dualJudgment:true});
 expect(f.generations.filter(g=>g.q.stage==='assess')).toHaveLength(3);
 expect(r.report.purposeReview!.clauses[0].implementation).toBe('unknown');
 expect(r.assessment!.limitations).toContain('dual_single_sample');
 expect((r.metrics as any).dual.rows[0].agreement).toBe('single_sample');
});
it('W1-4 keeps budget denial fatal for either sample',async()=>{
 let reserves=0;
 const f=fixture({ai:true,ledger:b=>b.p_action==='reserve'&&++reserves===7?{allowed:false,reason:'hard_pause'}:undefined});
 await expect(f.run({dualJudgment:true})).rejects.toBeInstanceOf(PaidBudgetError);
});
it('W1-3 tags measurement events with the sample that emitted them',async()=>{
 const events:any[]=[];
 await withPurposeMeasurement(e=>events.push(e),()=>Promise.all((['A','B'] as const).map(s=>withPurposeMeasurementSample(s,async()=>{await Promise.resolve();observePurposeMeasurement(()=>({kind:'row',rowId:s,memberIds:[],implementation:'unknown'}));}))));
 expect(events.map(e=>[e.rowId,e.sample])).toEqual([['A','A'],['B','B']]);
});
it('W1-4 continues with the other sample when one locate fails non-fatally, and records it',async()=>{
 const f=fixture({ai:true,mutate:(q,n,w)=>{if(q.stage==='locate'&&n===1)w.actions='BROKEN';}});
 const r=await f.run({dualJudgment:true});
 expect(r.assessment!.limitations).toContain('dual_locate_single');
 expect(f.generations.filter(g=>g.q.stage==='assess')).toHaveLength(2);
});
it('W1 runtime turns dual judgment on by default and off only with the explicit switch',()=>{
 const f=fixture();
 expect(createRuntimePurposeOptions(f.input,{env:{AGENTPROOF_PURPOSE_PROVIDER:'openai',OPENAI_API_KEY:'API_CANARY'},readCurrentInput:f.fresh}).dualJudgment).toBe(true);
 expect(createRuntimePurposeOptions(f.input,{env:{AGENTPROOF_PURPOSE_PROVIDER:'openai',OPENAI_API_KEY:'API_CANARY',AGENTPROOF_PURPOSE_DUAL_JUDGMENT:'0'},readCurrentInput:f.fresh}).dualJudgment).toBe(false);
});

// ---- E82 W3: fit display and the one-line check note ----
import {sourceFitImplementation} from './purpose-source-assessment';
import {purposeRowNote} from './shared-report-copy';
import {reportCopy} from '@/components/report-copy';
import {isPurposeReview} from './purpose-summary';
const assessmentOf=(...impl:('supports'|'contradicts'|'unknown')[])=>({version:1 as const,scope:'collected_source_at_snapshot' as const,additionalRequirements:impl.map(i=>({text:'Docs '+i,implementation:i,evidenceRefs:i==='unknown'?[]:['pe_'+'1'.repeat(24)]})),excludedClaims:[]});
it('W3-1 keeps a supported core supported when only ancillary requests are unconfirmed',()=>{
 expect(sourceFitImplementation({implementation:'supports',sourceAssessment:assessmentOf('unknown','supports')})).toBe('supports');
 expect(sourceFitImplementation({implementation:'supports',sourceAssessment:assessmentOf('unknown','contradicts')})).toBe('unknown');
 expect(sourceFitImplementation({implementation:'unknown',sourceAssessment:assessmentOf()})).toBe('unknown');
 expect(sourceFitImplementation({implementation:'contradicts'})).toBe('contradicts');
});
it('W3-3 shows one short line in priority order and never describes the judging process',()=>{
 for(const locale of ['ko','en'] as const){
  const t=reportCopy(locale),base={clauseId:'pc_'+'a'.repeat(24),goalId:'pg_'+'a'.repeat(24),purpose:'P',implementation:'unknown' as const,changeDescriptions:[],testDescriptions:[]};
  const all={...base,checkFocus:{text:'Only while pending. More detail.',kind:'condition' as const},unconfirmed:[{text:'Restart is unconfirmed.',evidenceRefs:[]}],sourceNotes:[{text:'Body differs.',sourceRefs:['s'],evidenceRefs:[]}]};
  expect(purposeRowNote(all,'partial',t)).toMatchObject({kind:'focus',text:'Only while pending.',complete:false});
  expect(purposeRowNote({...all,checkFocus:undefined},'partial',t)).toMatchObject({kind:'unconfirmed',text:'Restart is unconfirmed.',complete:true});
  expect(purposeRowNote({...base,sourceNotes:all.sourceNotes},'partial',t)).toMatchObject({kind:'source'});
  expect(purposeRowNote(base,'partial',t)).toMatchObject({kind:'focus',text:t.checkFocusDefault});
  expect(purposeRowNote(base,'conflict',t)).toBeNull();
  expect(purposeRowNote({...base,implementation:'supports',sourceAssessment:assessmentOf('unknown','unknown')},'fit',t)).toMatchObject({kind:'ancillary',text:t.ancillaryUnconfirmed.replace('{n}','2')});
  expect(JSON.stringify(t)).not.toMatch(/갈렸|자동 판정이 달|samples disagree|judg(e|ment)s? differ/i);
 }
});
it('W3 stores the open condition of a qualifier-gated row as checkFocus, and the review schema accepts it',async()=>{
 const f=fixture({ai:true,mutate:(q,_n,w)=>{if(q.stage==='purpose')w.goals[0].clauses[0].conditions=['Only while work is pending'];}});
 const r=await f.run({qualifierAssessment:'member_v1'});
 const clause=r.report.purposeReview!.clauses[0];
 expect(clause.implementation).toBe('unknown');
 expect(clause.checkFocus).toEqual({text:'Only while work is pending',kind:'condition'});
 expect(isPurposeReview(r.report.purposeReview)).toBe(true);
 const bad=structuredClone(r.report.purposeReview!) as any;bad.clauses[0].checkFocus={text:'x',kind:'other'};expect(isPurposeReview(bad)).toBe(false);
});
it('W3 names the condition whose verdict differs between the two samples',()=>{
 const member={id:'m1',expectedObservable:'Member m1',conditions:['Only on retry'],exceptions:['Unless cancelled']};
 const s={goals:[{clauses:[member]}]} as any;
 const a={units:[unit(['m1'],'supports',undefined,{qualifierVerdicts:[{qualifierId:'m1:condition:0',implementation:'supports',evidenceRefs:[]},{qualifierId:'m1:exception:0',implementation:'supports',evidenceRefs:[]}]})],contextClauseIds:[]};
 const b={units:[unit(['m1'],'unknown',undefined,{qualifierVerdicts:[{qualifierId:'m1:condition:0',implementation:'supports',evidenceRefs:[]},{qualifierId:'m1:exception:0',implementation:'unknown',evidenceRefs:[]}]})],contextClauseIds:[]};
 const merged=mergeDualUnitProposals(a,b,s,[]);
 expect([...merged.focus.values()]).toEqual([{text:'Unless cancelled',kind:'exception'}]);
});

// ---- E82: one sample refused by the provider (HTTP 400) ----
const refuse=(code:string|null)=>Response.json({error:{message:'REFUSAL_CANARY',type:'invalid_request_error',param:null,code}},{status:400});
it.each(['invalid_prompt',null])('keeps the other sample\'s verdict when one assessment is refused (%s), without repeating it',async code=>{
 const f=fixture({ai:true,response:(q,n,b)=>q.stage==='assess'&&n===2?refuse(code):Response.json(b)});
 const r=await f.run({dualJudgment:true});
 expect(f.generations.filter(g=>g.q.stage==='assess')).toHaveLength(2);
 expect(r.report.purposeReview!.clauses[0].implementation).toBe('supports');
 expect(r.assessment!.limitations).toContain('dual_sample_refused');
 expect((r.metrics as any).dual.rows[0].agreement).toBe('single_refused');
 expect(f.ledger.filter(b=>b.p_action==='settle'&&b.p_charge===null)).toHaveLength(1); // the refused hold is never released
 expect(JSON.stringify(r.report)).not.toContain('REFUSAL_CANARY');
});
it('continues with one reading when one locate request is refused, and still judges twice',async()=>{
 const f=fixture({ai:true,response:(q,n,b)=>q.stage==='locate'&&n===2?refuse('invalid_prompt'):Response.json(b)});
 const r=await f.run({dualJudgment:true});
 expect(r.assessment!.limitations).toContain('dual_locate_single');
 expect(f.generations.filter(g=>g.q.stage==='assess')).toHaveLength(2);
 expect(r.report.purposeReview!.clauses[0].implementation).toBe('supports');
});
it.each(['insufficient_quota','invalid_api_key','model_not_found'])('still stops on a 400 with a known account or configuration reason (%s)',async code=>{
 const f=fixture({ai:true,response:(q,n,b)=>q.stage==='assess'&&n===2?refuse(code):Response.json(b)});
 await expect(f.run({dualJudgment:true})).rejects.toBeInstanceOf(PaidBudgetError);
});
it('fails when both assessments, or the single-sample path, are refused',async()=>{
 const f=fixture({ai:true,response:(q,_n,b)=>q.stage==='assess'?refuse('invalid_prompt'):Response.json(b)});
 await expect(f.run({dualJudgment:true})).rejects.toBeInstanceOf(PaidBudgetError);
 const s=fixture({ai:true,response:(q,_n,b)=>q.stage==='assess'?refuse('invalid_prompt'):Response.json(b)});
 await expect(s.run({dualJudgment:false})).rejects.toBeInstanceOf(PaidBudgetError);
});
it('still stops when usage is unknown on a successful response',async()=>{
 const f=fixture({ai:true,response:(q,n,b)=>Response.json(q.stage==='assess'&&n===2?{...b,usage:undefined}:b)});
 await expect(f.run({dualJudgment:true})).rejects.toBeInstanceOf(PaidBudgetError);
});

// ---- E83 W5: core verdict and open conditions ----
import {normalizePurposeUnitsV2,purposeFinalRequestSchema} from './purpose-contract';
import {purposeVerdict,formatPurposeReview} from './shared-report-copy';
const r1='pe_'+'1'.repeat(24),headEvidence=[{id:r1,side:'head',revision:head}] as any;
const member=(id:string,conditions:string[],exceptions:string[]=[])=>({id,expectedObservable:'Member '+id,conditions,exceptions,sourceRefs:['s'],obligation:'required',evidenceNeed:'static',canonicalRequirementIds:[]});
const specOf=(...members:any[])=>({version:1,sourceBundleHash:'h',headSha:head,baseSha:base,unprocessedSourceRefs:[],ambiguities:[],goals:[{id:'g',sourceRefs:['s'],authority:'authoritative',clauses:members}]}) as any;
const evidenceOf=(...ids:string[])=>[{id:r1,path:'a.ts',side:'head',revision:head,startLine:1,endLine:1,content:'x',clauseIds:ids,completeness:'complete_interval',collection:'exact_blob'}] as any;
type V='supports'|'contradicts'|'unknown';
/** One sample after the real server gate. */
const sampleOf=(s:any,units:Array<{ids:string[];core?:V;impl?:V;q:Record<string,V>}>)=>normalizePurposeUnitsV2({units:units.map(u=>({...unit(u.ids,u.impl??'supports',[r1]),...(u.core?{coreImplementation:u.core}:{}),
 qualifierVerdicts:Object.entries(u.q).map(([qualifierId,implementation])=>({qualifierId,implementation,evidenceRefs:implementation==='unknown'?[]:[r1],comparison:'current'})),intentRelations:[]})),contextClauseIds:[]},s,evidenceOf(...units.flatMap(u=>u.ids)),[],{spans:[]} as any,'member_comparison_v2');
const merged=(s:any,a:any,b:any)=>{const m=mergeDualUnitProposals(a,b,s,headEvidence);return {units:m.proposal.units,claims:m.proposal.units.map(u=>m.claims.get(u))};};
const two=()=>specOf(member('m1',['C one'],['E one']));
const q=(c:V,e:V)=>({'m1:condition:0':c,'m1:exception:0':e});
it('W5-1 states a supported core with the conditions that did not pass in both samples',()=>{
 const s=two(),m=merged(s,sampleOf(s,[{ids:['m1'],core:'supports',q:q('supports','unknown')}]),sampleOf(s,[{ids:['m1'],core:'supports',q:q('supports','supports')}]));
 expect(m.units[0].implementation).toBe('unknown');
 expect(m.claims[0]).toEqual({version:1,status:'core_supported',conditions:[{text:'C one',kind:'condition',state:'confirmed'},{text:'E one',kind:'exception',state:'open'}]});
});
it.each([
 ['one core is unknown','supports','unknown',q('supports','unknown'),q('supports','unknown')],
 ['one core contradicts','supports','contradicts',q('supports','unknown'),q('supports','unknown')],
 ['the field is missing in one sample','supports',undefined,q('supports','unknown'),q('supports','unknown')],
 ['both samples refute the same condition','supports','supports',q('contradicts','supports'),q('contradicts','supports')],
] as const)('W5-1 does not state a core verdict when %s',(_n,ca,cb,qa,qb)=>{
 const s=two(),m=merged(s,sampleOf(s,[{ids:['m1'],core:ca,impl:'unknown',q:qa}]),sampleOf(s,[{ids:['m1'],core:cb,impl:'unknown',q:qb}]));
 expect(m.claims).toEqual([undefined]);
});
it('W5-1 needs an open condition, and every member of a grouped row',()=>{
 const none=specOf(member('m1',[]));
 expect(merged(none,sampleOf(none,[{ids:['m1'],core:'supports',impl:'unknown',q:{}}]),sampleOf(none,[{ids:['m1'],core:'supports',impl:'unknown',q:{}}])).claims).toEqual([undefined]);
 const s=specOf(member('m1',['C']),member('m2',['D'])),open={'m1:condition:0':'unknown','m2:condition:0':'unknown'} as const;
 const a=()=>sampleOf(s,[{ids:['m1','m2'],core:'supports',impl:'unknown',q:open}]);
 expect(merged(s,a(),sampleOf(s,[{ids:['m1'],core:'supports',impl:'unknown',q:{'m1:condition:0':'unknown'}},{ids:['m2'],core:'unknown',impl:'unknown',q:{'m2:condition:0':'unknown'}}])).claims).toEqual([undefined]);
 expect(merged(s,a(),sampleOf(s,[{ids:['m1'],core:'supports',impl:'unknown',q:{'m1:condition:0':'unknown'}},{ids:['m2'],core:'supports',impl:'unknown',q:{'m2:condition:0':'unknown'}}])).claims[0]!.conditions.map(c=>c.text)).toEqual(['C','D']);
});
it('W5-1 needs an explanation and a current-source citation, and leaves agreed rows alone',()=>{
 const s=two(),sample=()=>sampleOf(s,[{ids:['m1'],core:'supports',q:q('supports','unknown')}]);
 const bare=sample();bare.units[0].changeObservations=[];expect(merged(s,bare,sample()).claims).toEqual([undefined]);
 expect(mergeDualUnitProposals(sample(),sample(),s,[{id:r1,side:'base',revision:base}] as any).claims.size).toBe(0);
 const agreed=()=>sampleOf(s,[{ids:['m1'],core:'supports',q:q('supports','supports')}]),m=merged(s,agreed(),agreed());
 expect(m.units[0].implementation).toBe('supports');expect(m.claims).toEqual([undefined]);
});
it('W5-4 never states a core verdict from one sample',()=>{
 const s=two(),a=()=>sampleOf(s,[{ids:['m1'],core:'supports',q:q('supports','unknown')}]);
 expect(mergeDualUnitProposals(a(),null,s,headEvidence,true).claims.size).toBe(0);
 expect(mergeDualUnitProposals(a(),null,s,headEvidence).claims.size).toBe(0);
});
it('W5 asks for the field only with the paired comparison, and still reads answers without it',()=>{
 const s=two(),fields=(mode?:any)=>(purposeFinalRequestSchema(s,[],'purpose_units_v2',{spans:[]} as any,mode) as any).properties.units.items;
 expect(fields('member_comparison_v2').required).toContain('coreImplementation');
 expect(fields('member_v1').properties.coreImplementation).toBeUndefined();expect(fields().properties.coreImplementation).toBeUndefined();
});
it('W5-2/W5-3 stores the state beside an unchanged verdict and shows the same words everywhere',async()=>{
 for(const locale of ['en','ko'] as const){
  const t=reportCopy(locale),c=['One','Two','Three'];
  const f=fixture({ai:true,mutate:(x,_n,w)=>{if(x.stage==='purpose')w.goals[0].clauses[0].conditions=locale==='ko'?['조건 하나','조건 둘','조건 셋']:c;if(locale==='ko'&&x.stage==='purpose')w.goals[0].clauses[0].expectedObservable='작업을 유지한다';
   if(x.stage==='assess'){const u=w.units[0];u.coreImplementation='supports';u.implementation='unknown';u.intentRelations=[];u.qualifierVerdicts=x.spec.goals[0].clauses[0].conditions?.map?.((_:any,i:number)=>({qualifierId:x.spec.goals[0].clauses[0].id+':condition:'+i,implementation:'unknown',evidenceRefs:[],comparison:'current'}))??[];u.sourceNotes=[];u.sourceAssessment={additionalRequirements:[],excludedClaims:[]};if(locale==='ko'){u.purpose='작업을 유지한다';u.readerPoints[0].text='대기 작업을 유지한다.';}}}});
  const r=await f.run({dualJudgment:true,qualifierAssessment:'member_comparison_v2',reportLanguage:locale}),review=r.report.purposeReview!,clause=review.clauses[0];
  expect(clause.implementation).toBe('unknown');expect(clause.claimFit!.conditions.map(x=>x.state)).toEqual(['open','open','open']);
  expect(isPurposeReview(review)).toBe(true);
  // E86 S1: a confirmed core without a contrary signal is shown as fit with its open-condition count; the stored values stay unknown + claimFit.
  expect(purposeVerdict(clause,t)).toEqual(['fit',t.fitConditionsOpen.replace('{n}','3')]);
  const note=purposeRowNote(clause,'fit',t)!,texts=clause.claimFit!.conditions.map(x=>x.text);
  expect(note).toMatchObject({kind:'condition',text:texts[0]+' / '+texts[1]+' '+t.moreConditions.replace('{n}','1')});
  for(const format of ['text','markdown'] as const){const copy=formatPurposeReview(review,{format});expect(copy).toContain(t.fitConditionsOpen.replace('{n}','3'));expect(copy).toContain(t.conditionState.open+': '+texts[2]);}
  for(const change of [(x:any)=>{x.implementation='supports';},(x:any)=>{x.claimFit.conditions[0].text='Other';},(x:any)=>{x.claimFit.conditions.forEach((y:any)=>{y.state='confirmed';});},(x:any)=>{x.claimFit.conditions.pop();}]){
   const bad=structuredClone(review);change(bad.clauses[0]);expect(isPurposeReview(bad)).toBe(false);}
 }
});

it('W6 shows untouched conditions only where both samples passed them, as a fixed diff fact',()=>{
 const s=specOf(member('m1',['Keep one','Keep two']));
 const sample=(second:V)=>normalizePurposeUnitsV2({units:[{...unit(['m1'],'supports',[r1]),coreImplementation:'supports',intentRelations:[],qualifierVerdicts:[['m1:condition:0','supports'],['m1:condition:1',second]].map(([qualifierId,implementation])=>({qualifierId,implementation,evidenceRefs:implementation==='supports'?[r1]:[],comparison:'preservation'}))}],contextClauseIds:[]},s,evidenceOf('m1'),[],{spans:[]} as any,'member_comparison_v2',base,new Set([r1]));
 const open=mergeDualUnitProposals(sample('supports'),sample('unknown'),s,headEvidence);
 expect([...open.claims.values()][0].conditions.map(c=>c.state)).toEqual(['confirmed','open']);
 expect([...open.unmodified.values()]).toEqual([[{text:'Keep one',kind:'condition'}]]);
 const agreed=mergeDualUnitProposals(sample('supports'),sample('supports'),s,headEvidence);
 expect([...agreed.unmodified.values()]).toEqual([[{text:'Keep one',kind:'condition'},{text:'Keep two',kind:'condition'}]]);
 expect(mergeDualUnitProposals(sample('supports'),null,s,headEvidence,true).unmodified.size).toBe(0);
});

// ---- E85: a Claude refusal (HTTP 200, stop_reason refusal) is a provider refusal, not a fatal sample failure ----
import {isProviderRefusal,isDualSampleFatal} from './purpose-dual-consensus';
import {annotatePurposeFailure} from './purpose-failure';
it('treats a Claude refusal as a provider refusal that is never sent again',()=>{
 const refused=new Error('purpose_provider_refusal');annotatePurposeFailure(refused,{stage:'assess',phase:'parse'});
 expect(isProviderRefusal(refused)).toBe(true);
 expect(isDualSampleFatal(refused,new AbortController().signal)).toBe(false);
 const schema=new Error('purpose_final_wire_schema');annotatePurposeFailure(schema,{stage:'assess',phase:'parse'});
 expect(isProviderRefusal(schema)).toBe(false);
});

// ---- E85: one sample's conflict finding stays visible on a row the merge leaves unknown ----
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {ReportTopSummary} from '@/components/ReportTopSummary';
const rc='pe_'+'c'.repeat(24);
const contradicting=(ids:string[])=>({...unit(ids,'contradicts',[rc]),changeObservations:[{basis:'model_interpretation',text:'The change itself.',evidenceRefs:[r1,rc]},{basis:'model_interpretation',text:'The excluded rows are still returned at head.',evidenceRefs:[rc]}]});
const proposal=(...units:any[])=>({units,contextClauseIds:[]}) as any;
it('keeps the contradicting sample\'s own sentence and refs on a row merged as unknown, from either sample',()=>{
 for(const [a,b,from] of [[contradicting(['m1']),unit(['m1'],'unknown'),'a'],[unit(['m1'],'unknown'),contradicting(['m1']),'b'],[unit(['m1'],'supports'),contradicting(['m1']),'b']] as const){
  const m=mergeDualUnitProposals(proposal(a),proposal(b),spec(['m1']),[]),kept=m.proposal.units[0];
  expect(unitDisplayedFit(kept)).toBe('unknown');
  expect(m.conflicts.get(kept)).toEqual({text:'The excluded rows are still returned at head.',evidenceRefs:[rc]});
  expect(m.rows[0].conflictHint).toBe(from);
 }
});
it('names a contradicted condition when the sample contradicted a qualifier, not the unit',()=>{
 const s=specOf(member('m1',['Only rows of the current table']));
 const a=sampleOf(s,[{ids:['m1'],core:'supports',impl:'unknown',q:{'m1:condition:0':'contradicts'}}]),b=sampleOf(s,[{ids:['m1'],core:'supports',impl:'unknown',q:{'m1:condition:0':'unknown'}}]);
 const m=mergeDualUnitProposals(a,b,s,headEvidence);
 expect([...m.conflicts.values()]).toEqual([{text:'Only rows of the current table',evidenceRefs:[r1]}]);
});
it('adds no conflict line when neither sample found one, or when both agree',()=>{
 const none=mergeDualUnitProposals(proposal(unit(['m1'],'unknown')),proposal(unit(['m1'],'unknown')),spec(['m1']),[]);
 expect(none.conflicts.size).toBe(0);expect(none.rows[0].conflictHint).toBeUndefined();
 expect(mergeDualUnitProposals(proposal(unit(['m1'],'supports')),proposal(unit(['m1'],'supports')),spec(['m1']),[]).conflicts.size).toBe(0);
 const both=mergeDualUnitProposals(proposal(contradicting(['m1'])),proposal(contradicting(['m1'])),spec(['m1']),[]);
 expect(unitDisplayedFit(both.proposal.units[0])).toBe('contradicts');expect(both.conflicts.size).toBe(0);
});
it('takes the reader text of an open row from the sample that confirmed nothing the merge leaves open',()=>{
 const s=two(),text=(p:any,t:string)=>{p.units[0].changeObservations[0].text=t;return p;};
 const a=text(sampleOf(s,[{ids:['m1'],core:'supports',impl:'unknown',q:q('supports','unknown')}]),'A: the condition holds.');
 const b=text(sampleOf(s,[{ids:['m1'],core:'supports',impl:'unknown',q:q('unknown','unknown')}]),'B: the condition is not shown.');
 const m=mergeDualUnitProposals(a,b,s,headEvidence),kept=m.proposal.units[0];
 expect(kept.changeObservations[0].text).toBe('B: the condition is not shown.');
 expect(m.claims.get(kept)!.conditions.map(c=>c.state)).toEqual(['open','open']);
 expect(m.rows[0]).toMatchObject({agreement:'unknown_in_a'});
 // Each sample confirmed one the other did not: no consistent sample, A's text stays.
 const a2=text(sampleOf(s,[{ids:['m1'],core:'supports',impl:'unknown',q:q('supports','unknown')}]),'A2');
 const b2=text(sampleOf(s,[{ids:['m1'],core:'supports',impl:'unknown',q:q('unknown','supports')}]),'B2');
 expect(mergeDualUnitProposals(a2,b2,s,headEvidence).proposal.units[0].changeObservations[0].text).toBe('A2');
});
it('stores, shows and exports the conflict line beside the unchanged unknown verdict, and old reviews stay valid',async()=>{
 for(const locale of ['en','ko'] as const){
  const t=reportCopy(locale),said=locale==='ko'?'제외되어야 할 행이 HEAD에서도 반환된다.':'The excluded rows are still returned at head.';
  const f=fixture({ai:true,mutate:(x,n,w)=>{
   if(locale==='ko'&&x.stage==='purpose')w.goals[0].clauses[0].expectedObservable='작업을 유지한다';
   if(x.stage!=='assess')return;const u=w.units[0];if(locale==='ko'){u.purpose='작업을 유지한다';u.readerPoints[0].text='대기 작업을 유지한다.';}
   if(n===1){u.implementation='contradicts';u.counterEvidenceRefs=[u.evidenceRefs[0]];// The fixture has one evidence item, so the conflict point is listed first (ties keep the sample's order).
    u.readerPoints.unshift({text:said,evidenceRefs:[u.evidenceRefs[0]]});}else u.implementation='unknown';}});
  const events:any[]=[],r=await withPurposeMeasurement(e=>events.push(e),()=>f.run({dualJudgment:true,reportLanguage:locale})),review=r.report.purposeReview!,clause=review.clauses[0];
  expect(clause.implementation).toBe('unknown');expect(clause.sampleConflict).toEqual({text:said,evidenceRefs:[expect.stringMatching(/^pe_/)]});
  expect(review.references.map(x=>x.id)).toContain(clause.sampleConflict!.evidenceRefs[0]);
  expect(isPurposeReview(review)).toBe(true);
  expect(events.find(e=>e.kind==='dual').rows[0].conflictHint).toMatch(/^[ab]$/);
  expect(purposeRowNote(clause,purposeVerdict(clause,t)[0],t)).toEqual({kind:'sample_conflict',index:0,label:t.sampleConflict,text:said,complete:true});
  for(const format of ['text','markdown'] as const){const copy=formatPurposeReview(review,{format});expect(copy).toContain(t.sampleConflict+': '+said);expect(copy).toContain(t.sampleConflict);}
  expect(formatPurposeReview(review,{part:'details'})).toContain(said);
  const html=renderToStaticMarkup(createElement(ReportTopSummary,{report:{requirements:[],testing:{ciStatus:'passed',lintStatus:'unknown',typecheckStatus:'unknown'},purposeReview:review} as any}));
  expect(html).toContain(t.sampleConflict);expect(html).toContain(said);
  const old=structuredClone(review);delete old.clauses[0].sampleConflict;expect(isPurposeReview(old)).toBe(true);
  const noText=structuredClone(review);delete noText.clauses[0].sampleConflict!.text;expect(isPurposeReview(noText)).toBe(true);
  expect(purposeRowNote(noText.clauses[0],'partial',t)!.text).toBe(t.sampleConflictDefault);
  for(const change of [(x:any)=>{x.implementation='contradicts';},(x:any)=>{x.sampleConflict.evidenceRefs=['pe_'+'9'.repeat(24)];},(x:any)=>{x.sampleConflict.evidenceRefs=[];},(x:any)=>{x.sampleConflict.text=' padded';}]){
   const bad=structuredClone(review);change(bad.clauses[0]);expect(isPurposeReview(bad)).toBe(false);}
 }
});

// ---- E86 S2c: the GPT route sends exactly the same calls with the follow-up option set ----
it('E86 S2c leaves the GPT route unchanged: same requests, same bytes, with conditions left open',async()=>{
 const open=(x:any,_n:number,w:any)=>{if(x.stage==='purpose')w.goals[0].clauses[0].conditions=['work is kept in the saved store'];
  if(x.stage==='assess'){const u=w.units[0];u.coreImplementation='supports';u.implementation='unknown';u.intentRelations=[];u.qualifierVerdicts=[{qualifierId:x.spec.goals[0].clauses[0].id+':condition:0',implementation:'unknown',evidenceRefs:[],comparison:'current'}];u.sourceNotes=[];u.sourceAssessment={additionalRequirements:[],excludedClaims:[]};}};
 const bodies=async(conditionFollowup:boolean|undefined)=>{const f=fixture({ai:true,mutate:open});const r=await f.run({dualJudgment:true,qualifierAssessment:'member_comparison_v2',conditionFollowup});return {sent:f.requests.map(x=>JSON.stringify(x.body)),review:r.report.purposeReview};};
 const on=await bodies(true),off=await bodies(undefined);
 expect(on.sent).toEqual(off.sent);expect(on.review).toEqual(off.review);
 expect(on.review!.clauses[0].claimFit!.conditions.map(c=>c.state)).toEqual(['open']);
});

// ---- E86 core tie-break: the GPT route sends exactly the same calls with the option set and split cores ----
it('E86 tie-break leaves the GPT route unchanged: same requests, same bytes, with cores split between the samples',async()=>{
 const split=(x:any,n:number,w:any)=>{if(x.stage==='assess'){const u=w.units[0];u.coreImplementation=n===1?'supports':'unknown';u.implementation=n===1?'supports':'unknown';u.intentRelations=[];u.qualifierVerdicts=[];u.sourceNotes=[];u.sourceAssessment={additionalRequirements:[],excludedClaims:[]};}};
 const bodies=async(coreTiebreak:boolean|undefined)=>{const f=fixture({ai:true,mutate:split});const r=await f.run({dualJudgment:true,qualifierAssessment:'member_comparison_v2',coreTiebreak});return {sent:f.requests.map(x=>JSON.stringify(x.body)),review:r.report.purposeReview};};
 const on=await bodies(true),off=await bodies(undefined);
 expect(on.sent).toEqual(off.sent);expect(on.review).toEqual(off.review);
});

// ---- E86: a core both samples support, every condition passed, held unknown only by unconfirmed ancillary requests ----
import {isPurposeReview as validReview} from './purpose-summary';
const ancillary=(texts:{text:string;implementation:V}[])=>({version:1,scope:'collected_source_at_snapshot',additionalRequirements:texts.map(t=>({...t,evidenceRefs:t.implementation==='unknown'?[]:[r1]})),excludedClaims:[]});
const ancillarySample=(s:any,o:{core?:V;q?:V;impl?:V;extra?:{text:string;implementation:V}[]}={})=>normalizePurposeUnitsV2({units:[{...unit(['m1'],o.impl??'unknown',[r1]),coreImplementation:o.core??'supports',intentRelations:[],
 qualifierVerdicts:[{qualifierId:'m1:condition:0',implementation:o.q??'supports',evidenceRefs:(o.q??'supports')==='unknown'?[]:[r1],comparison:'current'}],sourceAssessment:ancillary(o.extra??[{text:'Docs mention it',implementation:'unknown'}])}],contextClauseIds:[]},s,evidenceOf('m1'),[],{spans:[]} as any,'member_comparison_v2');
it('E86 gives such a row a core claim whose open items are its unconfirmed ancillary requests, kept apart from conditions',()=>{
 const s=specOf(member('m1',['C one'])),m=mergeDualUnitProposals(ancillarySample(s),ancillarySample(s),s,headEvidence);
 expect([...m.claims.values()]).toEqual([{version:1,status:'core_supported',conditions:[{text:'C one',kind:'condition',state:'confirmed'},{text:'Docs mention it',kind:'additional_request',state:'open'}]}]);
 // Supported in one sample only, unknown in the other: B keeps the row; the same claim.
 const one=mergeDualUnitProposals(ancillarySample(s,{impl:'supports'}),ancillarySample(s),s,headEvidence);
 expect([...one.claims.values()][0]?.conditions.at(-1)).toEqual({text:'Docs mention it',kind:'additional_request',state:'open'});
});
it.each([
 ['one core is unknown',{core:'unknown'} as const],
 ['an ancillary request is contradicted',{extra:[{text:'Docs mention it',implementation:'unknown'},{text:'No flag',implementation:'contradicts'}]} as const],
 ['no ancillary request is unknown in the kept unit',{extra:[{text:'Docs mention it',implementation:'supports'}]} as const,true],
] as const)('E86 gives no ancillary claim when %s',(_n,b,both?:boolean)=>{
 const s=specOf(member('m1',['C one']));
 expect(mergeDualUnitProposals(ancillarySample(s,both?b as any:{}),ancillarySample(s,b as any),s,headEvidence).claims.size).toBe(0);
});
it('E86 leaves a claim with an open condition exactly as before (no ancillary entries added)',()=>{
 const s=specOf(member('m1',['C one'])),m=mergeDualUnitProposals(ancillarySample(s,{q:'unknown'}),ancillarySample(s),s,headEvidence);
 expect([...m.claims.values()][0].conditions).toEqual([{text:'C one',kind:'condition',state:'open'}]);
});
it('E86 stores the ancillary claim through the real path and validates it; stored reports keep validating as before',async()=>{
 const f=fixture({ai:true,mutate:(x,_n,w)=>{if(x.stage==='purpose')w.goals[0].clauses[0].conditions=['work is kept in the saved store'];
  if(x.stage==='assess'){const u=w.units[0],refs=x.evidence.filter((e:any)=>e.side==='head').map((e:any)=>e.id);u.coreImplementation='supports';u.implementation='unknown';u.intentRelations=[];
   u.qualifierVerdicts=[{qualifierId:x.spec.goals[0].clauses[0].id+':condition:0',implementation:'supports',evidenceRefs:refs.slice(0,1),comparison:'current'}];u.sourceNotes=[];
   u.sourceAssessment={additionalRequirements:[{text:'The changelog mentions it',implementation:'unknown',evidenceRefs:[]}],excludedClaims:[]};}}});
 const review=(await f.run({dualJudgment:true,qualifierAssessment:'member_comparison_v2'})).report.purposeReview!,row=review.clauses[0];
 expect(row.implementation).toBe('unknown');
 expect(row.claimFit).toEqual({version:1,status:'core_supported',conditions:[{text:'work is kept in the saved store',kind:'condition',state:'confirmed'},{text:'The changelog mentions it',kind:'additional_request',state:'open'}]});
 expect(validReview(review)).toBe(true);
 for(const change of [(c:any)=>{c.claimFit.conditions[1].text='Other';},(c:any)=>{c.claimFit.conditions[1].state='confirmed';},(c:any)=>{c.claimFit.conditions[1].kind='condition';},
  (c:any)=>{c.claimFit.conditions.push({...c.claimFit.conditions[1]});},(c:any)=>{c.claimFit.conditions.reverse();},(c:any)=>{c.sourceAssessment.additionalRequirements[0].implementation='supports';c.sourceAssessment.additionalRequirements[0].evidenceRefs=[...c.evidenceRefs.slice(0,1)];},
  (c:any)=>{c.claimFit.conditions[0].kind='additional_request';}]){
  const bad=structuredClone(review);change(bad.clauses[0]);expect(validReview(bad)).toBe(false);
 }
});
