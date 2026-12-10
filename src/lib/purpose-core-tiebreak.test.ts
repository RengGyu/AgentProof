import {afterEach,expect,it,vi} from 'vitest';
import {createHash} from 'node:crypto';
import {assessPurpose,purposeFanoutCallCap,type PurposeAssessmentOptions} from './purpose-assessment';
import {createPurposeProvider} from './purpose-provider';
import {withPaidAnalysis} from './paid-budget';
import {capturePurposeDiffIndex} from './purpose-github';
import {generateVerificationReportV2FromInput} from './verifier';
import {normalizePurposeUnitsV2} from './purpose-contract';
import {selectCoreTiebreakTargets,coreTiebreakOutcome} from './purpose-core-tiebreak';
import {ANTHROPIC_COUNT_URL} from './anthropic-purpose-wire';
import {withPurposeMeasurement,type PurposeMeasurementEvent} from './purpose-measurement';
import {createRuntimePurposeOptions} from './purpose-runtime';
import type {PullRequestInput} from './types';

/** E86 core tie-break: a member whose two cores split as supports and unknown gets one more judgment (C). Fake fetch only. */
afterEach(()=>{vi.unstubAllGlobals();vi.unstubAllEnvs();vi.restoreAllMocks();vi.useRealTimers();});
const head='a'.repeat(40),base='b'.repeat(40),content='export const work = true;';
type V='supports'|'contradicts'|'unknown';
const haiku={inputUsdPerMillion:'0.1',outputUsdPerMillion:'0.5',callReserveKrw:'1',source:'https://platform.claude.com/docs/en/about-claude/pricing'};
const message=(text:string,o:{stop?:string;tokens?:number}={})=>({id:'msg',type:'message',role:'assistant',model:'claude-haiku-5-5',stop_reason:o.stop??'end_turn',
 content:[{type:'thinking',thinking:'T',signature:'s'},{type:'text',text}],usage:{input_tokens:100,output_tokens:o.tokens??20,cache_read_input_tokens:0,cache_creation_input_tokens:0}});
type Call={kind:'purpose'|'warmup'|'member';body:any;q:any;focus?:string;n:number};
/** cores[n-1] is the core of the n-th member request for the first purpose member (1 and 2 are the two samples, 3 is C). */
function fixture(o:{cores?:V[];answer?:(n:number,wire:any)=>any;ledger?:(body:any)=>Record<string,unknown>|undefined}={}){
 const input:PullRequestInput={title:'Retain work',description:'Keep pending work.\n\nLog retained items.',taskText:'',repositoryPrivate:false,url:'https://github.com/acme/work/pull/8',changedFiles:[{path:'work.ts',status:'modified',patch:'@@ -1 +1 @@\n-old\n+new'}],checks:[],logs:[],sourceProvenance:{version:1,origin:'github_snapshot',headSha:head,baseSha:base,evidenceCapturedAt:'2026-11-13T00:00:00Z',inputFingerprint:{version:1,algorithm:'sha256',value:'c'.repeat(64),coverage:'github_metadata'}}};
 capturePurposeDiffIndex(input,input.changedFiles.map(f=>({filename:f.path,patch:f.patch})),{baseRefSha:base,diffBaseSha:base,headSha:head});
 const ledger:any[]=[],calls:Call[]=[],ordinals:Record<string,number>={};
 vi.spyOn(console,'warn').mockImplementation(()=>{});vi.spyOn(console,'info').mockImplementation(()=>{});
 vi.stubEnv('AGENTPROOF_CONTROL_PLANE_SUPABASE_URL','https://budget.fixture');vi.stubEnv('AGENTPROOF_CONTROL_PLANE_SUPABASE_SERVICE_ROLE_KEY','SERVICE_CANARY');
 vi.stubGlobal('fetch',vi.fn(async(_url,init)=>{const body=JSON.parse(String(init?.body));ledger.push(body);
  return Response.json(o.ledger?.(body)??{allowed:true,...(body.p_action==='config'?{config:{timeZone:'UTC',krwPerUsd:'1500',validUntil:'2099-01-01T00:00:00Z',prices:{'anthropic/claude-haiku-5-5':haiku}}}:{})});}));
 const provider=createPurposeProvider({model:'claude-haiku-5-5',apiKey:'API_CANARY',contractConfirmed:true,generationRetry:true,fetchFn:async(url,init)=>{
  const body=JSON.parse(String(init?.body));
  if(String(url)===ANTHROPIC_COUNT_URL)return Response.json({input_tokens:100});
  const blocks=body.messages[0].content,q=typeof blocks==='string'?JSON.parse(blocks):Object.assign({},...blocks.map((b:any)=>JSON.parse(b.text)));
  const focus=q.focus?.clauseId,kind:Call['kind']=body.max_tokens===1?'warmup':q.stage==='purpose'?'purpose':'member';
  const n=ordinals[kind+(focus??'')]=(ordinals[kind+(focus??'')]??0)+1;calls.push({kind,body,q,focus,n});
  if(kind==='warmup')return Response.json(message('',{stop:'max_tokens',tokens:1}));
  if(kind==='purpose'){const ids=q.sources.documents.flatMap((d:any)=>d.spans.map((s:any)=>s.id));
   return Response.json(message(JSON.stringify({goals:[{clauses:[{sourceRefs:[ids[0]],expectedObservable:'Retain work',conditions:[],exceptions:[],obligation:'required',evidenceNeed:'static'},
    {sourceRefs:[ids.at(-1)],expectedObservable:'Log retained items',conditions:[],exceptions:[],obligation:'required',evidenceNeed:'static'}]}],ambiguities:[]})));}
  const first=q.spec.goals[0].clauses[0].id,core:V=focus===first?(o.cores??['supports','unknown','supports'])[n-1]??'unknown':'supports';
  const wire=memberAnswer(q,focus,core),out=focus===first&&o.answer?o.answer(n,wire):wire;
  return out instanceof Response?out:Response.json(message(JSON.stringify(out)));
 }});
 const blobSha=createHash('sha1').update('blob '+Buffer.byteLength(content)+'\0'+content).digest('hex');
 const backend={manifest:vi.fn(async(_side:unknown,revision:string)=>({repository:'acme/work',revision,treeSha:'d'.repeat(40),complete:true,entries:[{path:'work.ts',blobSha,size:Buffer.byteLength(content),mode:'100644' as const}]})),readBlob:vi.fn(async(e:{path:string},revision:string)=>({path:e.path,revision,blobSha,content,bytesRead:Buffer.byteLength(content),complete:true}))};
 const run=(extra:Partial<PurposeAssessmentOptions>={})=>withPaidAnalysis('tiebreak-'+Math.random(),()=>assessPurpose(input,generateVerificationReportV2FromInput(input),{mode:'advisory',reportLanguage:'en',flow:'explore_final_v1',finalFormat:'purpose_units_v2',
  qualifierAssessment:'member_comparison_v2',localization:{mode:'hunk',backend},provider,readCurrentInput:async()=>input,dualJudgment:true,assessFanout:true,coreTiebreak:true,...extra}));
 return {run,ledger,calls,first:()=>calls.find(c=>c.kind==='member'&&c.n===1&&c.q.spec.goals[0].clauses[0].id===c.focus)!.focus!};
}
function memberAnswer(q:any,focus:string|undefined,core:V):any{
 if(!focus)return {units:q.spec.goals.flatMap((g:any)=>g.clauses).map((c:any)=>memberAnswer(q,c.id,core).units[0]),contextClauseIds:[]};
 const refs=q.evidence.map((e:any)=>e.id);
 return {units:[{candidateClauseIds:[focus],purpose:'Retain work',implementation:core==='supports'?'supports':core==='contradicts'?'contradicts':'unknown',coreImplementation:core,
  changeSummary:null,scopeNotes:[],evidenceRefs:refs,counterEvidenceRefs:core==='contradicts'?refs:[],readerPoints:[{text:core==='contradicts'?'Pending work is dropped.':'Pending work stays available.',evidenceRefs:refs}],evidenceNotes:[],
  qualifierVerdicts:[],intentRelations:[],sourceNotes:[],sourceAssessment:{additionalRequirements:[],excludedClaims:[]}}],contextClauseIds:[]};
}
const rows=(result:any)=>result.report.purposeReview.clauses.map((c:any)=>c.implementation);

// ---- selection and rule ----
const r1='pe_'+'1'.repeat(24);
const member=(id:string)=>({id,expectedObservable:'Member '+id,conditions:['c'],exceptions:[],sourceRefs:['s'],obligation:'required',evidenceNeed:'static',canonicalRequirementIds:[]});
const specOf=(...ids:string[])=>({version:1,sourceBundleHash:'h',headSha:head,baseSha:base,unprocessedSourceRefs:[],ambiguities:[],goals:[{id:'g',sourceRefs:['s'],authority:'authoritative',clauses:ids.map(member)}]}) as any;
const unitOf=(id:string,core:V,q:V='unknown',extra:Record<string,unknown>={})=>({candidateClauseIds:[id],purpose:'P',implementation:q==='contradicts'?'contradicts':'unknown',coreImplementation:core,testRelation:'unknown',
 evidenceRefs:[r1],counterEvidenceRefs:q==='contradicts'?[r1]:[],changeObservations:[{basis:'model_interpretation',text:'C',evidenceRefs:[r1]}],testObservations:[],remainingQuestions:[],intentRelations:[],
 qualifierVerdicts:[{qualifierId:`${id}:condition:0`,implementation:q,evidenceRefs:q==='unknown'?[]:[r1],comparison:'current'}],...extra});
const sample=(s:any,units:any[])=>normalizePurposeUnitsV2({units,contextClauseIds:[]},s,[{id:r1,path:'a.ts',side:'head',revision:head,startLine:1,endLine:1,content:'x',clauseIds:s.goals[0].clauses.map((c:any)=>c.id),completeness:'complete_interval',collection:'exact_blob'}] as any,[],{spans:[]} as any,'member_comparison_v2');

it('targets members whose cores split as supports and unknown, without any contradicts, at most four in unit order',()=>{
 const s=specOf('m1','m2','m3','m4','m5','m6','m7');
 const a=sample(s,[unitOf('m1','supports'),unitOf('m2','unknown'),unitOf('m3','supports'),unitOf('m4','supports','contradicts'),unitOf('m5','unknown'),unitOf('m6','supports'),unitOf('m7','supports')]);
 const b=sample(s,[unitOf('m1','unknown'),unitOf('m2','supports'),unitOf('m3','supports'),unitOf('m4','unknown'),unitOf('m5','unknown'),unitOf('m6','unknown'),unitOf('m7','unknown')]);
 expect(selectCoreTiebreakTargets(s,a,b)).toEqual([{memberId:'m1',abstained:'B'},{memberId:'m2',abstained:'A'},{memberId:'m6',abstained:'B'},{memberId:'m7',abstained:'B'}]);
 // A contradicts in the other sample or in an ancillary request also excludes the member; so does contradicts as a core.
 const c=sample(s,[unitOf('m1','supports',undefined,{sourceAssessment:{version:1,scope:'collected_source_at_snapshot',additionalRequirements:[{text:'x',implementation:'contradicts',evidenceRefs:[r1]}],excludedClaims:[]}}),unitOf('m2','contradicts')]);
 const d=sample(s,[unitOf('m1','unknown'),unitOf('m2','supports')]);
 expect(selectCoreTiebreakTargets(s,c,d)).toEqual([]);
});
it('replaces only with a supported core free of contradicts; a C conflict keeps the pair; anything else keeps it',()=>{
 const s=specOf('m1');
 expect(coreTiebreakOutcome(sample(s,[unitOf('m1','supports','supports')]).units[0])).toBe('replace');
 expect(coreTiebreakOutcome(sample(s,[unitOf('m1','supports','unknown')]).units[0])).toBe('replace');
 expect(coreTiebreakOutcome(sample(s,[unitOf('m1','supports','contradicts')]).units[0])).toBe('conflict');
 expect(coreTiebreakOutcome(sample(s,[unitOf('m1','contradicts')]).units[0])).toBe('conflict');
 expect(coreTiebreakOutcome(sample(s,[unitOf('m1','unknown')]).units[0])).toBe('keep');
 expect(coreTiebreakOutcome(undefined)).toBe('keep');
});
it('adds one request and one replay per tie-broken member (at most four) to the call cap',()=>{
 expect(purposeFanoutCallCap(2,true,false,false)).toBe(21);expect(purposeFanoutCallCap(2,true,false,true)).toBe(25);
 expect(purposeFanoutCallCap(9,false,false,true)).toBe(12+36+8);expect(purposeFanoutCallCap(9,true,true,true)).toBe(12+36+1+2+24+8);
});

// ---- end to end ----
it('asks C with the first-pass request bytes and lets a supported C replace the abstaining sample',async()=>{
 const events:PurposeMeasurementEvent[]=[];
 const f=fixture();
 const result=await withPurposeMeasurement(e=>events.push(e),()=>f.run());
 const id=f.first(),mine=f.calls.filter(c=>c.kind==='member'&&c.focus===id);
 expect(mine.map(c=>c.n)).toEqual(expect.arrayContaining([1,2,3]));expect(mine).toHaveLength(3);
 // Same bytes as the first-pass member request, so the cached shared block is read again.
 expect(new Set(mine.map(c=>JSON.stringify(c.body))).size).toBe(1);
 expect(mine.every(c=>c.body.messages[0].content[0].cache_control?.type==='ephemeral')).toBe(true);
 expect(f.calls.filter(c=>c.kind==='warmup')).toHaveLength(1);
 expect(rows(result)).toEqual(['supports','supports']);
 const record=events.find(e=>e.kind==='tiebreak') as any;
 expect(record.members).toEqual([{memberId:id,abstained:expect.stringMatching(/^[AB]$/),core:'supports',contradicts:false,outcome:'replaced'}]);
 // C's calls are tagged sample C in the generation events; the replaced sample's unit event is re-emitted last with tiebreak.
 expect(events.some(e=>e.kind==='generation'&&e.sample==='C')).toBe(true);
 const letter=record.members[0].abstained,units=events.filter(e=>e.kind==='unit'&&e.sample===letter&&e.memberIds.includes(id));
 expect(units.at(-1)).toMatchObject({tiebreak:true,coreProposed:'supports'});
 expect(events.findIndex(e=>e.kind==='tiebreak')).toBeLessThan(events.findIndex(e=>e.kind==='dual'));
 const reserves=f.ledger.filter(b=>b.p_action==='reserve'),settles=f.ledger.filter(b=>b.p_action==='settle');
 expect(reserves).toHaveLength(f.calls.length);expect(settles.map(b=>b.p_call)).toEqual(reserves.map(b=>b.p_call));
});
it('keeps the pair when C abstains as well',async()=>{
 const events:PurposeMeasurementEvent[]=[];
 const result=await withPurposeMeasurement(e=>events.push(e),()=>fixture({cores:['supports','unknown','unknown']}).run());
 expect(rows(result)).toEqual(['unknown','supports']);
 expect((events.find(e=>e.kind==='tiebreak') as any).members[0]).toMatchObject({core:'unknown',contradicts:false,outcome:'kept'});
 expect(events.some(e=>(e.kind==='unit'||e.kind==='qualifier')&&(e as any).tiebreak)).toBe(false);
});
it('keeps the pair when C finds a conflict, and shows that conflict as the row\'s one-sample conflict',async()=>{
 const events:PurposeMeasurementEvent[]=[];
 const result=await withPurposeMeasurement(e=>events.push(e),()=>fixture({cores:['supports','unknown','contradicts']}).run());
 const row=(result.report as any).purposeReview.clauses[0];
 expect(row.implementation).toBe('unknown');
 expect(row.sampleConflict).toEqual({text:'Pending work is dropped.',evidenceRefs:expect.any(Array)});
 expect((events.find(e=>e.kind==='tiebreak') as any).members[0]).toMatchObject({core:'contradicts',contradicts:true,outcome:'kept',conflictShown:true});
});
it('keeps the pair when C fails twice, naming the failed step',async()=>{
 const events:PurposeMeasurementEvent[]=[];
 const f=fixture({answer:(n,wire)=>n===3||n===4?{units:[],contextClauseIds:[]}:wire});
 const result=await withPurposeMeasurement(e=>events.push(e),()=>f.run());
 expect(rows(result)).toEqual(['unknown','supports']);
 expect(f.calls.filter(c=>c.kind==='member'&&c.focus===f.first())).toHaveLength(4);
 expect((events.find(e=>e.kind==='tiebreak') as any).members[0]).toMatchObject({outcome:'failed',failure:'request',detail:'Error:purpose_final_clause_reference'});
 expect(result.assessment!.limitations).not.toContain('assess_member_incomplete');
});
it('makes no extra call without a split core, and the switch off sends the same requests as before',async()=>{
 const agreed=fixture({cores:['supports','supports']});await agreed.run();
 expect(agreed.calls.filter(c=>c.kind==='member')).toHaveLength(4);
 const bodies=async(extra:Partial<PurposeAssessmentOptions>)=>{const f=fixture();const r=await f.run(extra);return {sent:f.calls.map(c=>JSON.stringify(c.body)),rows:rows(r)};};
 const off=await bodies({coreTiebreak:false}),before=await bodies({coreTiebreak:undefined});
 expect(off).toEqual(before);expect(off.sent).toHaveLength(6);expect(off.rows).toEqual(['unknown','supports']);
 const input:any={repositoryPrivate:false,url:'https://github.com/owner/repo/pull/7'},env={ANTHROPIC_API_KEY:'k',AGENTPROOF_ANTHROPIC_PURPOSE_CONTRACT_CONFIRMED:'1'};
 expect(createRuntimePurposeOptions(input,{env,readCurrentInput:async()=>input}).coreTiebreak).toBe(true);
 expect(createRuntimePurposeOptions(input,{env:{...env,AGENTPROOF_CLAUDE_CORE_TIEBREAK:'0'},readCurrentInput:async()=>input}).coreTiebreak).toBe(false);
 expect(createRuntimePurposeOptions(input,{env:{OPENAI_API_KEY:'k',AGENTPROOF_OPENAI_PURPOSE_CONTRACT_CONFIRMED:'1',AGENTPROOF_PURPOSE_PROVIDER:'openai'},readCurrentInput:async()=>input}).coreTiebreak).toBe(false);
});
it('never tie-breaks without the member fan-out',async()=>{
 const on=fixture(),off=fixture();
 await on.run({assessFanout:false});await off.run({assessFanout:false,coreTiebreak:false});
 expect(on.calls.map(c=>JSON.stringify(c.body))).toEqual(off.calls.map(c=>JSON.stringify(c.body)));
});
it('leaves a refused budget hold fatal for C, as for every paid call',async()=>{
 // Reservations: purpose, warm-up, four member requests; the seventh is C's.
 let reserves=0;
 const f=fixture({ledger:b=>b.p_action==='reserve'&&++reserves===7?{allowed:false}:undefined});
 await expect(f.run()).rejects.toMatchObject({name:'PaidBudgetError'});
});
