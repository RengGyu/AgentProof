import {afterEach,expect,it,vi} from 'vitest';
import {createHash} from 'node:crypto';
import {assessPurpose,purposeFanoutCallCap,type PurposeAssessmentOptions} from './purpose-assessment';
import {createPurposeProvider,purposeProviderInput,purposeRequestSchema,CLAUDE_CONDITION_FOLLOWUP_TEXT} from './purpose-provider';
import {withPaidAnalysis} from './paid-budget';
import {capturePurposeDiffIndex} from './purpose-github';
import {generateVerificationReportV2FromInput} from './verifier';
import {normalizePurposeUnitsV2} from './purpose-contract';
import {purposeChangeStatuses} from './purpose-diff-facts';
import {createPurposeRepository} from './purpose-repository';
import {adoptConditionRejudgment,conditionFollowupSchema,resolveConditionFollowupReads,selectConditionFollowupTargets} from './purpose-condition-followup';
import {anthropicWireSchema,ANTHROPIC_COUNT_URL} from './anthropic-purpose-wire';
import {purposeWireSchema} from './purpose-provider';
import {withPurposeMeasurement,type PurposeMeasurementEvent} from './purpose-measurement';
import {createRuntimePurposeOptions} from './purpose-runtime';
import type {PullRequestInput} from './types';

/** E86 S2c: one read for conditions a supported core left open, then a second judgment of those members. Fake fetch only. */
afterEach(()=>{vi.unstubAllGlobals();vi.unstubAllEnvs();vi.restoreAllMocks();vi.useRealTimers();});
const head='a'.repeat(40),base='b'.repeat(40);
const sha=(text:string)=>createHash('sha1').update('blob '+Buffer.byteLength(text)+'\0'+text).digest('hex');
const workHead='import {store} from "./lib/store";\nexport const work = store.keep();',workBase='import {store} from "./lib/store";\nexport const work = store.drop();';
const store='export const store = {\n  keep: () => saved,\n  drop: () => null,\n};';
const queue='export function drain() {\n  return store.keep();\n}';
const tree={head:{'work.ts':workHead,'lib/store.ts':store,'lib/queue.ts':queue} as Record<string,string>,base:{'work.ts':workBase,'lib/store.ts':store,'lib/queue.ts':queue} as Record<string,string>};
const patch='@@ -1,2 +1,2 @@\n import {store} from "./lib/store";\n-export const work = store.drop();\n+export const work = store.keep();';
function pullRequest(complete=true):PullRequestInput{
 const input:PullRequestInput={title:'Retain work',description:'Keep pending work.\n\nWork is kept in the saved store.',taskText:'',repositoryPrivate:false,url:'https://github.com/acme/work/pull/8',
  changedFiles:[{path:'work.ts',status:'modified',patch,additions:1,deletions:1}],checks:[],logs:[],
  sourceProvenance:{version:1,origin:'github_snapshot',headSha:head,baseSha:base,evidenceCapturedAt:'2026-11-13T00:00:00Z',inputFingerprint:{version:1,algorithm:'sha256',value:'c'.repeat(64),coverage:'github_metadata'},
   changedFileInventory:{version:1,completeness:complete?'complete':'incomplete',headSha:head}}} as PullRequestInput;
 capturePurposeDiffIndex(input,[{filename:'work.ts',patch}],{baseRefSha:base,diffBaseSha:base,headSha:head});
 return input;
}
type Source={changedOnly?:boolean;scopedError?:()=>Error;blobError?:(path:string)=>Error|undefined};
function backend(o:Source={}){
 const manifest=vi.fn(async(side:'head'|'base',revision:string,_signal:AbortSignal,paths?:readonly string[])=>{
  // As the changed-path scope lists them: a path outside the diff is resolved only by a scoped call.
  if(paths&&o.scopedError&&paths.some(p=>p!=='work.ts'))throw o.scopedError();
  const listedPaths=paths??(o.changedOnly?['work.ts']:undefined);
  return {repository:'acme/work',revision,treeSha:(side==='head'?'d':'e').repeat(40),complete:true,
  entries:Object.entries(tree[side]).filter(([path])=>!listedPaths||listedPaths.includes(path)).map(([path,text])=>({path,blobSha:sha(text),size:Buffer.byteLength(text),mode:'100644' as const}))};});
 const readBlob=vi.fn(async(e:{path:string},revision:string)=>{const failure=o.blobError?.(e.path);if(failure)throw failure;const text=tree[revision===head?'head':'base'][e.path];return {path:e.path,revision,blobSha:sha(text),content:text,bytesRead:Buffer.byteLength(text),complete:true};});
 return {manifest,readBlob};
}
type V='supports'|'contradicts'|'unknown';
type Verdict={impl:V;refs:'head'|'store'|'none';comparison?:'current'|'preservation'};
const message=(text:string,o:{stop?:string;tokens?:number}={})=>({id:'msg',type:'message',role:'assistant',model:'claude-haiku-5-5',stop_reason:o.stop??'end_turn',
 content:[{type:'thinking',thinking:'T',signature:'s'},{type:'text',text}],usage:{input_tokens:100,output_tokens:o.tokens??20,cache_read_input_tokens:0,cache_creation_input_tokens:0}});
const haiku={inputUsdPerMillion:'0.1',outputUsdPerMillion:'0.5',callReserveKrw:'1',source:'https://platform.claude.com/docs/en/about-claude/pricing'};
type Call={kind:'purpose'|'assess'|'followup'|'rejudge'|'warmup';body:any;q:any;focus?:string;n:number};
function fixture(o:{
 first?:(n:number)=>Verdict;second?:(n:number)=>Verdict;core?:V;
 reads?:(q:any)=>any;followup?:(body:any)=>Response|undefined;rejudge?:(n:number,wire:any)=>any;
 ledger?:(body:any)=>Record<string,unknown>|undefined;complete?:boolean;source?:Source;
}={}){
 const input=pullRequest(o.complete??true),ledger:any[]=[],calls:Call[]=[],ordinals:Record<string,number>={};
 vi.spyOn(console,'warn').mockImplementation(()=>{});vi.spyOn(console,'info').mockImplementation(()=>{});
 vi.stubEnv('AGENTPROOF_CONTROL_PLANE_SUPABASE_URL','https://budget.fixture');vi.stubEnv('AGENTPROOF_CONTROL_PLANE_SUPABASE_SERVICE_ROLE_KEY','SERVICE_CANARY');
 vi.stubGlobal('fetch',vi.fn(async(_url,init)=>{const body=JSON.parse(String(init?.body));ledger.push(body);
  return Response.json(o.ledger?.(body)??{allowed:true,...(body.p_action==='config'?{config:{timeZone:'UTC',krwPerUsd:'1500',validUntil:'2099-01-01T00:00:00Z',prices:{'anthropic/claude-haiku-5-5':haiku}}}:{})});}));
 const provider=createPurposeProvider({model:'claude-haiku-5-5',apiKey:'API_CANARY',contractConfirmed:true,generationRetry:true,fetchFn:async(url,init)=>{
  const body=JSON.parse(String(init?.body));
  if(String(url)===ANTHROPIC_COUNT_URL)return Response.json({input_tokens:100});
  const blocks=body.messages[0].content,q=typeof blocks==='string'?JSON.parse(blocks):Object.assign({},...blocks.map((b:any)=>JSON.parse(b.text)));
  const focus=q.focus?.clauseId,rejudge=q.stage==='followup'&&Boolean(focus);
  const kind:Call['kind']=body.max_tokens===1?'warmup':q.stage==='purpose'?'purpose':rejudge?'rejudge':q.stage==='followup'?'followup':'assess';
  const n=ordinals[kind]=(ordinals[kind]??0)+1;calls.push({kind,body,q,focus,n});
  if(kind==='warmup')return Response.json(message('',{stop:'max_tokens',tokens:1}));
  if(kind==='purpose'){const ids=q.sources.documents.flatMap((d:any)=>d.spans.map((s:any)=>s.id));
   return Response.json(message(JSON.stringify({goals:[{clauses:[{sourceRefs:[ids[0]],expectedObservable:'Retain work',conditions:['work is kept in the saved store'],exceptions:[],obligation:'required',evidenceNeed:'static'}]}],ambiguities:[]})));}
  if(kind==='followup'){const r=o.followup?.(body);if(r)return r;
   return Response.json(message(JSON.stringify(o.reads?.(q)??{reads:[{conditionIds:['q1'],path:'lib/store.ts',symbol:'',startLine:1,endLine:4}]})));}
  const verdict=kind==='assess'?(o.first??(()=>({impl:'unknown',refs:'none'} as Verdict)))(n):(o.second??(()=>({impl:'supports',refs:'store',comparison:'preservation'} as Verdict)))(n);
  const wire=memberAnswer(q,focus,verdict,o.core??'supports');
  const out=kind==='rejudge'&&o.rejudge?o.rejudge(n,wire):wire;
  return out instanceof Response?out:Response.json(message(JSON.stringify(out)));
 }});
 const repo=backend(o.source);
 const run=(extra:Partial<PurposeAssessmentOptions>={})=>withPaidAnalysis('followup-'+Math.random(),()=>assessPurpose(input,generateVerificationReportV2FromInput(input),{mode:'advisory',reportLanguage:'en',flow:'explore_final_v1',finalFormat:'purpose_units_v2',
  qualifierAssessment:'member_comparison_v2',localization:{mode:'hunk',backend:repo},provider,readCurrentInput:async()=>input,dualJudgment:true,assessFanout:true,conditionFollowup:true,...extra}));
 return {input,run,ledger,calls,repo};
}
function memberAnswer(q:any,focus:string|undefined,v:Verdict,core:V):any{
 if(!focus){const all=q.spec.goals.flatMap((g:any)=>g.clauses).map((c:any)=>memberAnswer(q,c.id,v,core).units[0]);return {units:all,contextClauseIds:[]};}
 const clause=q.spec.goals.flatMap((g:any)=>g.clauses).find((c:any)=>c.id===focus);
 const headRefs=q.evidence.filter((e:any)=>e.side==='head'&&e.path==='work.ts').map((e:any)=>e.id),storeRefs=q.evidence.filter((e:any)=>e.path==='lib/store.ts').map((e:any)=>e.id);
 const refs=v.refs==='head'?headRefs:v.refs==='store'?storeRefs:[];
 return {units:[{candidateClauseIds:[focus],purpose:'Retain work',implementation:v.impl==='supports'&&core==='supports'?'supports':v.impl==='contradicts'?'contradicts':'unknown',coreImplementation:core,
  changeSummary:null,scopeNotes:[],evidenceRefs:headRefs,counterEvidenceRefs:v.impl==='contradicts'?refs:[],readerPoints:[{text:'Pending work stays available.',evidenceRefs:headRefs}],evidenceNotes:[],
  qualifierVerdicts:clause.qualifiers.map((x:any)=>({qualifierId:x.id,implementation:v.impl,evidenceRefs:refs,comparison:v.comparison??'current'})),intentRelations:[],sourceNotes:[],sourceAssessment:{additionalRequirements:[],excludedClaims:[]}}],contextClauseIds:[]};
}
const fit=(result:any)=>result.report.purposeReview.clauses.map((c:any)=>({implementation:c.implementation,claim:c.claimFit?.conditions?.map((x:any)=>x.state)??null}));
const kinds=(calls:Call[])=>calls.map(c=>c.kind);

// ---- trigger ----
const r1='pe_'+'1'.repeat(24);
const member=(id:string,conditions:string[])=>({id,expectedObservable:'Member '+id,conditions,exceptions:[],sourceRefs:['s'],obligation:'required',evidenceNeed:'static',canonicalRequirementIds:[]});
const specOf=(...members:any[])=>({version:1,sourceBundleHash:'h',headSha:head,baseSha:base,unprocessedSourceRefs:[],ambiguities:[],goals:[{id:'g',sourceRefs:['s'],authority:'authoritative',clauses:members}]}) as any;
const unitOf=(id:string,core:V,q:Record<string,V>)=>({candidateClauseIds:[id],purpose:'P',implementation:Object.values(q).every(x=>x==='supports')?'supports':Object.values(q).includes('contradicts')?'contradicts':'unknown',coreImplementation:core,testRelation:'unknown',
 evidenceRefs:[r1],counterEvidenceRefs:Object.values(q).includes('contradicts')?[r1]:[],changeObservations:[{basis:'model_interpretation',text:'C',evidenceRefs:[r1]}],testObservations:[],remainingQuestions:[],intentRelations:[],
 qualifierVerdicts:Object.entries(q).map(([qualifierId,implementation])=>({qualifierId,implementation,evidenceRefs:implementation==='unknown'?[]:[r1],comparison:'current'}))});
const sample=(s:any,units:any[])=>normalizePurposeUnitsV2({units,contextClauseIds:[]},s,[{id:r1,path:'a.ts',side:'head',revision:head,startLine:1,endLine:1,content:'x',clauseIds:s.goals[0].clauses.map((c:any)=>c.id),completeness:'complete_interval',collection:'exact_blob'}] as any,[],{spans:[]} as any,'member_comparison_v2');
const qs=(id:string,states:V[])=>Object.fromEntries(states.map((v,i)=>[`${id}:condition:${i}`,v]));

it('selects open conditions of members supported in both samples: open in both first, then split, at most six',()=>{
 const s=specOf(member('m1',['a','b','c','d']),member('m2',['e','f','g','h']));
 const a=sample(s,[unitOf('m1','supports',qs('m1',['unknown','supports','unknown','unknown'])),unitOf('m2','supports',qs('m2',['supports','unknown','unknown','unknown']))]);
 const b=sample(s,[unitOf('m1','supports',qs('m1',['supports','supports','unknown','unknown'])),unitOf('m2','supports',qs('m2',['unknown','unknown','supports','unknown']))]);
 const t=selectConditionFollowupTargets(s,a,b);
 expect(t.map(x=>[x.qualifierId,x.open])).toEqual([['m1:condition:2','both'],['m1:condition:3','both'],['m2:condition:1','both'],['m2:condition:3','both'],['m1:condition:0','one'],['m2:condition:0','one']]);
 expect(t.map(x=>x.conditionId)).toEqual(['q1','q2','q3','q4','q5','q6']);
 expect(t[0]).toMatchObject({memberId:'m1',kind:'condition',text:'c',purpose:'Member m1'});
});
it('needs a supported core in both samples and leaves out a condition either sample contradicts',()=>{
 const s=specOf(member('m1',['a']),member('m2',['b','c']));
 const a=sample(s,[unitOf('m1','supports',qs('m1',['unknown'])),unitOf('m2','supports',{'m2:condition:0':'contradicts','m2:condition:1':'unknown'})]);
 const b=sample(s,[unitOf('m1','unknown',qs('m1',['unknown'])),unitOf('m2','supports',qs('m2',['unknown','unknown']))]);
 // m1: core unknown in B; m2: the unit itself contradicts in A.
 expect(selectConditionFollowupTargets(s,a,b)).toEqual([]);
 const c=sample(s,[unitOf('m2','supports',{'m2:condition:0':'unknown','m2:condition:1':'unknown'}),unitOf('m1','supports',qs('m1',['supports']))]);
 const d=sample(s,[unitOf('m2','supports',{'m2:condition:0':'unknown','m2:condition:1':'unknown'}),unitOf('m1','supports',qs('m1',['supports']))]);
 expect(selectConditionFollowupTargets(s,c,d).map(x=>x.qualifierId)).toEqual(['m2:condition:0','m2:condition:1']);
 // Everything passed in both samples: nothing to follow up.
 const e=()=>sample(s,[unitOf('m1','supports',qs('m1',['supports'])),unitOf('m2','supports',qs('m2',['supports','supports']))]);
 expect(selectConditionFollowupTargets(s,e(),e())).toEqual([]);
});

it('adopts a second judgment with a conflict, or with a supported core that keeps every passed condition; otherwise keeps the first',()=>{
 const s=specOf(member('m1',['a','b']));
 const one=(core:V,q:V[])=>sample(s,[unitOf('m1',core,qs('m1',q))]).units[0];
 const first=one('supports',['supports','unknown']);
 expect(adoptConditionRejudgment(first,one('supports',['supports','supports']))).toBe(true);
 expect(adoptConditionRejudgment(first,one('supports',['supports','unknown']))).toBe(true);
 expect(adoptConditionRejudgment(first,one('supports',['unknown','supports']))).toBe(false);
 expect(adoptConditionRejudgment(first,one('unknown',['supports','supports']))).toBe(false);
 expect(adoptConditionRejudgment(first,one('supports',['supports','contradicts']))).toBe(true);
 expect(adoptConditionRejudgment(first,one('contradicts',['supports','unknown']))).toBe(true);
 expect(adoptConditionRejudgment(first,undefined)).toBe(false);
 // A first judgment with a conflict is not replaced by one without.
 const conflicted=sample(s,[{...unitOf('m1','supports',qs('m1',['supports','unknown'])),counterEvidenceRefs:[r1],implementation:'contradicts'}]).units[0];
 expect(adoptConditionRejudgment(conflicted,one('supports',['supports','supports']))).toBe(false);
});

it('fixes the call cap formula: two calls plus four per re-judged member (at most six) are added only with the follow-up',()=>{
 expect(purposeFanoutCallCap(1,true,false)).toBe(17);expect(purposeFanoutCallCap(1,true,true)).toBe(23);
 expect(purposeFanoutCallCap(3,false,true)).toBe(12+12+2+12);
 expect(purposeFanoutCallCap(9,true,true)).toBe(12+36+1+2+24);
});

// ---- repository reads ----
async function repositoryFor(input:PullRequestInput,repo=backend()){
 return {repo,repository:await createPurposeRepository(input,repo,{signal:new AbortController().signal,manifestScope:'changed_paths'})};
}
it('resolves a path outside the diff alone at its revision and rejects what does not exist, without adding limitations',async()=>{
 const input=pullRequest(),{repo,repository}=await repositoryFor(input);
 expect(repo.manifest).toHaveBeenCalledTimes(2);
 const out=await repository.followupRead([
  {path:'lib/store.ts',side:'head',startLine:2,endLine:3,clauseId:'m'},{path:'lib/missing.ts',side:'head',startLine:1,endLine:3,clauseId:'m'},
  {path:'../etc/passwd',side:'head',startLine:1,endLine:3,clauseId:'m'},{path:'lib/store.ts',side:'base',startLine:1,endLine:200,clauseId:'m'},
  {path:'work.ts',side:'head',startLine:0,endLine:3,clauseId:'m'},{path:'lib/store.ts',side:'head',startLine:0,endLine:0,symbol:'drop',clauseId:'m'},{path:'lib/store.ts',side:'head',startLine:0,endLine:0,symbol:'absent',clauseId:'m'}],new AbortController().signal);
 expect(repo.manifest.mock.calls.slice(2).map(c=>[c[0],c[3]])).toEqual([['head',['lib/store.ts','lib/missing.ts']],['base',['lib/store.ts']]]);
 expect(out[0]).toMatchObject({evidence:{path:'lib/store.ts',side:'head',revision:head,startLine:2,endLine:3,content:'  keep: () => saved,\n  drop: () => null,',completeness:'complete_interval',collection:'exact_blob'}});
 expect(out.slice(1,3)).toEqual([{reason:'not_found'},{reason:'path_invalid'}]);
 expect(out[3]).toMatchObject({evidence:{side:'base',revision:base,startLine:1,endLine:4}});
 expect(out[4]).toEqual({reason:'range_invalid'});
 // The symbol's line expands to its enclosing declaration.
 expect(out[5]).toMatchObject({evidence:{startLine:1,endLine:4}});expect(out[6]).toEqual({reason:'symbol_not_found'});
 expect(repository.limitations).toEqual([]);
 // A path outside the diff is not exposed to locate tools.
 const fileId=(out[0] as any).evidence.id;expect(fileId).toMatch(/^pe_/);
});

it('gives new evidence the normal change status: unmodified outside a complete list, a paired base read otherwise, and base hunks for a changed file',async()=>{
 const targets=[{conditionId:'q1',memberId:'m',qualifierId:'m:condition:0',kind:'condition' as const,text:'t',purpose:'p',open:'both' as const,citedEvidenceRefs:[]}];
 const signal=new AbortController().signal;
 for(const complete of [true,false]){
  const input=pullRequest(complete),{repository}=await repositoryFor(input);
  const result=await resolveConditionFollowupReads(input,repository,targets,{reads:[{conditionIds:['q1'],path:'lib/store.ts',symbol:'',startLine:1,endLine:4},{conditionIds:['q9'],path:'lib/store.ts',symbol:'',startLine:1,endLine:2}]},[],{items:32,bytes:96000},signal);
  const statuses=purposeChangeStatuses(input,result.evidence);
  expect(result.rejected).toEqual([{reason:'condition_unknown',count:1}]);
  expect(result.added.every(e=>e.clauseIds.join()==='m')).toBe(true);
  if(complete){expect(result.added.map(e=>[e.side,statuses.get(e.id)])).toEqual([['head','unmodified']]);expect(result.baseReads).toBe(0);}
  else{expect(result.added.map(e=>[e.side,e.startLine,e.endLine,statuses.get(e.id)])).toEqual([['head',1,4,undefined],['base',1,4,undefined]]);expect(result.baseReads).toBe(1);}
  expect(result.outsideDiff).toBe(1);
 }
 const input=pullRequest(),{repository}=await repositoryFor(input);
 const changed=await resolveConditionFollowupReads(input,repository,targets,{reads:[{conditionIds:['q1'],path:'work.ts',symbol:'',startLine:1,endLine:2}]},[],{items:32,bytes:96000},signal);
 const statuses=purposeChangeStatuses(input,changed.evidence);
 expect(changed.added.map(e=>[e.path,e.side,e.startLine,e.endLine,statuses.get(e.id)])).toEqual([['work.ts','head',1,2,'modified'],['work.ts','base',1,2,'modified']]);
 // An interval already acquired is attached to the condition's member instead of read again; the bounds hold.
 const known=changed.added[0],again=await resolveConditionFollowupReads(input,repository,targets,{reads:[{conditionIds:['q1'],path:'work.ts',symbol:'',startLine:1,endLine:2}]},[{...known,clauseIds:['other']}],{items:1,bytes:96000},signal);
 expect(again.added).toEqual([]);expect(again.associated).toBe(1);expect(again.evidence[0].clauseIds).toEqual(['other','m']);
 expect(again.rejected).toEqual([{reason:'base_packet_budget',count:1}]);
});

// ---- provider ----
it('sends the follow-up read on the Claude route only, with a fixed schema and the followup stage tag',()=>{
 const request={stage:'locate' as const,flow:'explore_final_v1' as const,conditionFollowup:{conditions:[],changedFiles:[],evidence:[]}};
 const [developer,user]=purposeProviderInput(request,{claude:true});
 expect(developer.content).toBe(CLAUDE_CONDITION_FOLLOWUP_TEXT);expect(JSON.parse(user.content)).toEqual({stage:'followup',conditions:[],changedFiles:[],evidence:[]});
 expect(()=>purposeProviderInput(request)).toThrow('purpose_followup_unsupported');
 expect(purposeRequestSchema(request)).toEqual(conditionFollowupSchema());
 expect(JSON.stringify(anthropicWireSchema(purposeWireSchema(conditionFollowupSchema())))).not.toMatch(/pe_|pc_/);
 expect(CLAUDE_CONDITION_FOLLOWUP_TEXT).not.toMatch(/\b(?:MUST|NEVER|ALWAYS|IMPORTANT|CRITICAL)\b|!/);
});

// ---- end to end ----
it('reads once, judges the concerned member again in both samples, and adopts the closed condition',async()=>{
 const events:PurposeMeasurementEvent[]=[];
 const f=fixture();
 const result=await withPurposeMeasurement(e=>events.push(e),()=>f.run());
 expect(kinds(f.calls)).toEqual(['purpose','warmup','assess','assess','followup','warmup','rejudge','rejudge']);
 expect(fit(result)).toEqual([{implementation:'supports',claim:null}]);
 const store=result.assessment!.evidenceIndex.filter(e=>e.path==='lib/store.ts');
 expect(store).toHaveLength(1);expect(result.report.purposeReview!.references.map(r=>r.path)).toContain('lib/store.ts');
 expect(result.assessment!.limitations).toEqual((await fixture().run({conditionFollowup:false})).assessment!.limitations);
 // The read request carries the open condition with its member purpose and the acquired evidence.
 const read=f.calls.find(c=>c.kind==='followup')!;
 expect(read.body.system).toBe(CLAUDE_CONDITION_FOLLOWUP_TEXT);expect(read.body.max_tokens).toBe(16384);
 expect(read.q.conditions).toEqual([expect.objectContaining({conditionId:'q1',purpose:'Retain work',kind:'condition',text:'work is kept in the saved store'})]);
 expect(read.q.evidence.map((e:any)=>[e.path,e.side])).toEqual([['work.ts','head'],['work.ts','base']]);expect(read.q.changedFiles).toEqual([{path:'work.ts',status:'modified'}]);
 // Re-judged members use the same instructions and schema as the first judgment, with the new source as unmodified evidence.
 const first=f.calls.find(c=>c.kind==='assess')!,again=f.calls.find(c=>c.kind==='rejudge')!;
 expect(again.body.system).toBe(first.body.system);expect(again.body.output_config).toEqual(first.body.output_config);expect(again.body.max_tokens).toBe(first.body.max_tokens);
 expect(again.q.evidence.find((e:any)=>e.path==='lib/store.ts')).toMatchObject({changeStatus:'unmodified'});
 expect(JSON.parse(again.body.messages[0].content[0].text).stage).toBe('followup');
 const followup=events.filter(e=>e.kind==='followup');
 expect(followup).toEqual([expect.objectContaining({outcome:'adopted',targets:[expect.objectContaining({open:'both'})],rejudged:[expect.any(String)],
  reads:{requested:1,accepted:1,associated:0,added:1,outsideDiff:1,baseReads:0,rejected:[]},samples:[{sample:'A',adopted:[expect.any(String)],kept:[]},{sample:'B',adopted:[expect.any(String)],kept:[]}]})]);
 for(const sample of ['A','B']){
  const last=events.filter(e=>e.kind==='qualifier'&&e.sample===sample).at(-1) as any;
  expect(last).toMatchObject({followup:true,result:'passed',unmodified:true});
  expect(events.filter(e=>e.kind==='unit'&&e.sample===sample).at(-1)).toMatchObject({followup:true,unitIndex:0,afterQualifiers:'supports'});
 }
 expect(events.findIndex(e=>e.kind==='followup')).toBeLessThan(events.findIndex(e=>e.kind==='dual'));
 // Every added call is reserved and settled.
 const generations=f.calls.length,reserves=f.ledger.filter(b=>b.p_action==='reserve'),settles=f.ledger.filter(b=>b.p_action==='settle');
 expect(reserves).toHaveLength(generations);expect(settles.map(b=>b.p_call)).toEqual(reserves.map(b=>b.p_call));
});

it('keeps the first judgment of a sample whose second judgment loses a passed condition or its supported core',async()=>{
 const f=fixture({first:n=>n===1?{impl:'supports',refs:'head'}:{impl:'unknown',refs:'none'},second:n=>n===1?{impl:'unknown',refs:'none'}:{impl:'supports',refs:'store',comparison:'preservation'}});
 const events:PurposeMeasurementEvent[]=[];
 const result=await withPurposeMeasurement(e=>events.push(e),()=>f.run());
 const record=events.find(e=>e.kind==='followup') as any;
 expect(record.targets).toEqual([expect.objectContaining({open:'one'})]);
 expect(record.samples.map((s:any)=>s.adopted.length+':'+s.kept.length).sort()).toEqual(['0:1','1:0']);
 expect(fit(result)).toEqual([{implementation:'supports',claim:null}]);
});

it('makes no extra call when every condition passed, and the switch off keeps the previous call sequence',async()=>{
 const passed=fixture({first:()=>({impl:'supports',refs:'head'})});
 await passed.run();
 expect(kinds(passed.calls)).toEqual(['purpose','warmup','assess','assess']);
 const bodies=async(extra:Partial<PurposeAssessmentOptions>)=>{const f=fixture();const r=await f.run(extra);return {calls:f.calls.map(c=>JSON.stringify(c.body)),fit:fit(r),evidence:r.assessment!.evidenceIndex};};
 const off=await bodies({conditionFollowup:false}),before=await bodies({conditionFollowup:undefined});
 expect(off.calls).toEqual(before.calls);expect(off.calls).toHaveLength(4);
 expect(off.fit).toEqual([{implementation:'unknown',claim:['open']}]);expect(off.evidence).toEqual(before.evidence);
 const input:any={repositoryPrivate:false,url:'https://github.com/owner/repo/pull/7'},env={ANTHROPIC_API_KEY:'k',AGENTPROOF_ANTHROPIC_PURPOSE_CONTRACT_CONFIRMED:'1'};
 // Off by default; only 1 turns it on.
 expect(createRuntimePurposeOptions(input,{env,readCurrentInput:async()=>input}).conditionFollowup).toBe(false);
 for(const value of ['0','true','yes',''])expect(createRuntimePurposeOptions(input,{env:{...env,AGENTPROOF_CLAUDE_CONDITION_FOLLOWUP:value},readCurrentInput:async()=>input}).conditionFollowup).toBe(false);
 expect(createRuntimePurposeOptions(input,{env:{...env,AGENTPROOF_CLAUDE_CONDITION_FOLLOWUP:'1'},readCurrentInput:async()=>input}).conditionFollowup).toBe(true);
 expect(createRuntimePurposeOptions(input,{env:{OPENAI_API_KEY:'k',AGENTPROOF_OPENAI_PURPOSE_CONTRACT_CONFIRMED:'1',AGENTPROOF_PURPOSE_PROVIDER:'openai'},readCurrentInput:async()=>input}).conditionFollowup).toBe(false);
});

it('leaves a refused budget hold fatal, as for every paid call: the run stops instead of saving a report',async()=>{
 // The fifth reservation is the read request's (purpose, warm-up and two member requests come first).
 let reserves=0;
 const f=fixture({ledger:b=>b.p_action==='reserve'&&++reserves===5?{allowed:false}:undefined});
 await expect(f.run()).rejects.toMatchObject({name:'PaidBudgetError'});
 expect(kinds(f.calls)).toEqual(['purpose','warmup','assess','assess']);
});

it('never follows up without the member fan-out (the GPT route judges both samples in one request each)',async()=>{
 const on=fixture(),off=fixture();
 await on.run({assessFanout:false});await off.run({assessFanout:false,conditionFollowup:false});
 expect(on.calls.map(c=>JSON.stringify(c.body))).toEqual(off.calls.map(c=>JSON.stringify(c.body)));
 expect(kinds(on.calls)).toEqual(['purpose','assess','assess']);
});

it.each([
 ['a provider error',{followup:()=>Response.json({type:'error',error:{type:'api_error',message:'x'}},{status:500})},'failed'],
 ['a refusal',{followup:()=>Response.json(message('',{stop:'refusal'}))},'failed'],
 ['an answer outside the schema',{reads:()=>({reads:'lib/store.ts'})},'failed'],
 ['a transport timeout',{followup:()=>{throw new DOMException('','TimeoutError');}},'failed'],
 ['usage that cannot be confirmed',{followup:()=>Response.json(message('{"reads":[]}',{tokens:20000}))},'failed'],
 ['reads that resolve to nothing',{reads:()=>({reads:[{conditionIds:['q1'],path:'lib/missing.ts',symbol:'',startLine:1,endLine:3}]})},'kept'],
 ['invalid second judgments',{rejudge:()=>({units:[],contextClauseIds:[]})},'kept'],
 ['refused second judgments',{rejudge:()=>Response.json(message('',{stop:'refusal'}))},'kept'],
] as const)('keeps the first judgments after %s and still completes the report',async(_name,options,outcome)=>{
 const baseline=(await fixture().run({conditionFollowup:false})).assessment!.limitations;
 const events:PurposeMeasurementEvent[]=[];
 const f=fixture(options as any);
 const result=await withPurposeMeasurement(e=>events.push(e),()=>f.run());
 expect(fit(result)).toEqual([{implementation:'unknown',claim:['open']}]);
 expect(result.assessment!.limitations).toEqual(baseline);
 expect(result.assessment!.evidenceIndex.map(e=>e.path)).toEqual(['work.ts','work.ts']);
 expect(events.filter(e=>e.kind==='followup')).toEqual([expect.objectContaining({outcome})]);
 expect(events.some(e=>(e.kind==='qualifier'||e.kind==='unit')&&(e as any).followup)).toBe(false);
});

// ---- E86 S2c fix: a source failure on one path no longer ends the whole follow-up ----
/** The read shape a real answer had (practice b-01): one range in a changed file and two symbol reads in files the change does not touch. */
const realShape={reads:[{conditionIds:['q1'],path:'work.ts',symbol:'',startLine:1,endLine:2},{conditionIds:['q1'],path:'lib/store.ts',symbol:'keep',startLine:0,endLine:0},{conditionIds:['q1'],path:'lib/queue.ts',symbol:'drain',startLine:0,endLine:0}]};
it('rejects only the untouched paths when their scoped listing fails at the source, and keeps the rest of the follow-up',async()=>{
 const events:PurposeMeasurementEvent[]=[];
 const f=fixture({reads:()=>realShape,source:{changedOnly:true,scopedError:()=>new Error('localization_metadata_http_502')}});
 const result=await withPurposeMeasurement(e=>events.push(e),()=>f.run());
 const record=events.find(e=>e.kind==='followup') as any;
 expect(record).toMatchObject({outcome:'kept',reads:{requested:3,accepted:1,outsideDiff:0,baseReads:0,rejected:[{reason:'source_localization_metadata_http_502',count:2}]}});
 expect(record.failure).toBeUndefined();
 // The changed-file range was already acquired for this member: nothing new to judge with.
 expect(kinds(f.calls)).toEqual(['purpose','warmup','assess','assess','followup']);
 expect(fit(result)).toEqual([{implementation:'unknown',claim:['open']}]);
});
it('rejects one undecodable file and adopts the judgment the other untouched file settles',async()=>{
 const events:PurposeMeasurementEvent[]=[];
 const f=fixture({reads:()=>realShape,source:{changedOnly:true,blobError:p=>p==='lib/queue.ts'?new TypeError('The encoded data was not valid for encoding utf-8'):undefined}});
 const result=await withPurposeMeasurement(e=>events.push(e),()=>f.run());
 expect(events.find(e=>e.kind==='followup')).toMatchObject({outcome:'adopted',reads:{requested:3,accepted:2,outsideDiff:1,rejected:[{reason:'source_TypeError',count:1}]}});
 expect(fit(result)).toEqual([{implementation:'supports',claim:null}]);
 // The scoped listings asked for the two untouched paths only, once per side that needed them.
 expect(f.repo.manifest.mock.calls.filter(c=>c[3]).map(c=>[c[0],c[3]])).toEqual([['head',['lib/store.ts','lib/queue.ts']]]);
});
it.each([
 ['an integrity failure of the scoped listing',{reads:()=>realShape,source:{changedOnly:true,scopedError:()=>new Error('localization_manifest_invalid')}},'read_head','Error:localization_manifest_invalid'],
 ['an answer without reads',{reads:()=>({reads:[]}),followup:()=>Response.json(message('{"reads":null}'))},'read_request','Error:purpose_provider_schema'],
 ['a provider error',{followup:()=>Response.json({type:'error',error:{type:'api_error',message:'x'}},{status:500})},'read_request','Error:purpose_provider_http'],
] as const)('names the failed step and a sanitized detail after %s, with the read counts known so far',async(_n,options,step,detail)=>{
 const events:PurposeMeasurementEvent[]=[];
 const f=fixture(options as any);
 await withPurposeMeasurement(e=>events.push(e),()=>f.run());
 const record=events.find(e=>e.kind==='followup') as any;
 expect(record).toMatchObject({outcome:'failed',failure:step,detail});
 if(step==='read_head')expect(record.reads).toEqual({requested:3,accepted:0,associated:0,added:0,outsideDiff:0,baseReads:0,rejected:[]});
 else expect(record.reads).toBeUndefined();
 expect(JSON.stringify(record)).not.toMatch(/keep|saved|drain|API_CANARY/);
});
