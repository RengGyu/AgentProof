import {it,expect,vi} from 'vitest';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {createPurposeRepository} from './purpose-repository';
import {capturePurposeDiffIndex} from './purpose-github';
import {localizePurpose} from './purpose-localization';
import {buildPurposeSources,compilePurposeSpec} from './purpose-spec';
import type {PullRequestInput} from './types';
import {assessPurpose} from './purpose-assessment';
import {generateVerificationReportV2FromInput} from './verifier';
import {isPurposeSummary,purposeSummaryFailure,PURPOSE_DIFF_LIMITATIONS} from './purpose-summary';
import {projectPurposeSummary} from './purpose-contract';
import {prepareTenantDetailReportForStorage} from './server-report-store';
import {projectTenantPersistedReport,validateTenantPersistedReport} from './tenant-report-validation';
const head='a'.repeat(40),base='b'.repeat(40),signal=()=>new AbortController().signal;
async function setup(count=17,extras:Record<string,string>={},maxReads=24,patches:Record<string,string>={}){
 const data:Record<string,string>=Object.fromEntries(Array.from({length:count},(_,i)=>[`src/unit-${String(i).padStart(2,'0')}.ts`,Array.from({length:120},(_,n)=>`export const item${n} = ${n};`).join('\n')]));Object.assign(data,extras);
 const input={title:'Retain pending work',description:'Preserve work until complete.',taskText:'',url:'https://github.com/acme/queue/pull/1',repositoryPrivate:false,changedFiles:Object.keys(data).map(path=>({path,status:'modified',patch:patches[path]??'@@ -1,2 +1,2 @@\n-old\n-old\n+new\n+new'})),checks:[],logs:[],sourceProvenance:{version:1,origin:'github_snapshot',headSha:head,baseSha:base,evidenceCapturedAt:'2026-11-09T00:00:00Z',inputFingerprint:{version:1,algorithm:'sha256',value:'c'.repeat(64),coverage:'github_metadata'}}} as PullRequestInput;
 capturePurposeDiffIndex(input,input.changedFiles.map(f=>({filename:f.path,patch:f.patch})),{baseRefSha:base,diffBaseSha:base,headSha:head});const sources=buildPurposeSources(input),spec=compilePurposeSpec(input,{goals:[{sourceRefs:[sources.spans[0].id],clauses:[{sourceRefs:[sources.spans[0].id],expectedObservable:'Retain pending work',conditions:[],exceptions:[],obligation:'required',evidenceNeed:'behavioral'}]}],contextRefs:sources.spans.slice(1).map(s=>s.id),unprocessedSourceRefs:[],ambiguities:[]});
 const entries=Object.entries(data).map(([path,content])=>({path,blobSha:createHash('sha1').update('blob '+Buffer.byteLength(content)+'\0'+content).digest('hex'),size:Buffer.byteLength(content),mode:'100644' as const}));
 const readBlob=vi.fn(async(e:any,revision:string)=>({path:e.path,revision,blobSha:e.blobSha,content:data[e.path],bytesRead:Buffer.byteLength(data[e.path]),complete:true}));const backend={manifest:async(_s:unknown,revision:string)=>({repository:'acme/queue',revision,treeSha:'d'.repeat(40),complete:true,entries}),readBlob};const repo=await createPurposeRepository(input,backend,{signal:signal(),maxReads});return {input,spec,repo,backend,readBlob,clauseId:spec.goals[0].clauses[0].id};
}
const select=(id:string,refs:string[])=>({actions:[],clauses:[{clauseId:id,evidenceRefs:refs,counterEvidenceRefs:[]}],stopReason:'selected'});
it('keeps statically emitted limitation codes compatible with stored summaries across the current producer chain',()=>{
 // Inspect emission expressions, not every string/comment or a copied code catalog.
 // Dynamic forwarding (limit(reason), ...collector.limitations) is covered at its
 // producers below; arbitrary runtime strings/new modules or sink names are outside this static check.
 const producers=['purpose-repository','purpose-localization','purpose-evidence','purpose-github','purpose-test-evidence','purpose-assessment'];
 const allCodes=new Set<string>();
 for(const producer of producers){
  const file=ts.createSourceFile(producer+'.ts',readFileSync(new URL('./'+producer+'.ts',import.meta.url),'utf8'),ts.ScriptTarget.Latest,true);
  const codes=new Set<string>();
  const collect=(node:ts.Node):void=>{
   if(ts.isStringLiteral(node))codes.add(node.text);
   else if(ts.isArrayLiteralExpression(node))node.elements.forEach(collect);
   else if(ts.isConditionalExpression(node)){collect(node.whenTrue);collect(node.whenFalse);}
   else if(ts.isSpreadElement(node)||ts.isParenthesizedExpression(node)||ts.isAsExpression(node))collect(node.expression);
   else if(ts.isPropertyAccessExpression(node)&&ts.isIdentifier(node.expression)&&node.expression.text==='PURPOSE_DIFF_LIMITATIONS'){
    expect(Object.hasOwn(PURPOSE_DIFF_LIMITATIONS,node.name.text)).toBe(true);
    codes.add(PURPOSE_DIFF_LIMITATIONS[node.name.text as keyof typeof PURPOSE_DIFF_LIMITATIONS]);
   }
  };
  const visit=(node:ts.Node):void=>{
   if(ts.isCallExpression(node)){
    const target=node.expression;
    if(ts.isIdentifier(target)&&target.text==='limit'||ts.isPropertyAccessExpression(target)&&target.name.text==='push'&&(ts.isIdentifier(target.expression)&&target.expression.text==='limitations'||ts.isPropertyAccessExpression(target.expression)&&target.expression.name.text==='limitations'))node.arguments.forEach(collect);
   }
   if(ts.isPropertyAssignment(node)&&node.name.getText(file)==='limitations')collect(node.initializer);
   if(ts.isVariableDeclaration(node)&&/^(limitations|uniqueLimitations|closedLimitations)$/.test(node.name.getText(file))&&node.initializer)collect(node.initializer);
   ts.forEachChild(node,visit);
  };
  visit(file);expect(codes.size,producer+' must expose actual emission sites').toBeGreaterThan(0);
  for(const code of codes){
   allCodes.add(code);
   expect(purposeSummaryFailure({version:1,scope:'stated_purpose_at_snapshot',state:'limited',overall:'unclear',goals:[],limitations:[code]}),producer+': '+code).toBeNull();
  }
 }
 expect(allCodes.has('localization_invalid')).toBe(true);
 console.info('limitation compatibility: '+producers.length+' producer modules, '+allCodes.size+' distinct emitted codes');
});
it('seeds by total changed lines then path, choosing the largest hunk with earlier ties and retaining acquired reads',async()=>{
 const f=await setup(5);try{
  const hunk=(start:number,changes:number,context=0)=>`@@ -${start},${changes+context} +${start},${changes+context} @@\n`+Array.from({length:context},()=> ' context').concat(Array.from({length:changes},()=>'-old\n+new')).join('\n');
  // Reversed inventory, long context and several hunks distinguish all ordering rules.
  const patches=[hunk(1,1,50),hunk(10,4),hunk(20,4),[hunk(1,1),hunk(30,3),hunk(60,3)].join('\n'),hunk(1,1)];
  capturePurposeDiffIndex(f.input,[...f.input.changedFiles].reverse().map(file=>({filename:file.path,patch:patches[Number(file.path.match(/(\d+)\.ts$/)![1])]})),{baseRefSha:base,diffBaseSha:base,headSha:head});
  const original=f.repo.initial().changed.find(x=>x.path==='src/unit-04.ts'&&x.side==='head')!;
  // Leave exactly three seed slots; the low-change, long-context file must be omitted.
  for(let line=1;line<=13;line++)await f.repo.execute({kind:'inspect',targetId:original.id,view:'source',startLine:line,endLine:line,clauseId:f.clauseId,cursor:0,literal:''});
  const acquired=structuredClone(f.repo.candidates);
  const outcomes=await f.repo.seedUnreadChangedHunks([f.clauseId],signal());
  expect(f.repo.candidates.slice(0,13)).toEqual(acquired);
  expect(f.repo.candidates.slice(13).map(e=>[e.path,e.startLine,e.endLine])).toEqual([
   ['src/unit-03.ts',30,32],['src/unit-01.ts',10,13],['src/unit-02.ts',20,23],
  ]);
  expect(outcomes.map(o=>o.requested)).toEqual([{startLine:30,endLine:32},{startLine:10,endLine:13},{startLine:20,endLine:23}]);
  expect(f.repo.collectionFacts().readStops).toContainEqual(expect.objectContaining({path:'src/unit-00.ts',reason:'localization_packet_budget'}));
  expect(f.repo.candidates).toHaveLength(16);expect(f.readBlob).toHaveBeenCalledTimes(4);
  expect(Buffer.byteLength(JSON.stringify(f.repo.candidates))).toBeLessThanOrEqual(48000);
 }finally{f.repo.dispose();}
});
it('supplements unread changed code after all twelve model actions without losing recorded intervals or enlarging packet limits',async()=>{
 const f=await setup(),rounds:any[]=[],original:string[]=[];try{
  const plan=[[[0,1],[1,1],[2,1],[3,1]],[[4,1],[5,1],[6,1],[0,10]],[[1,10],[2,10],[0,20],[3,10]]];
  const r=await localizePurpose(f.input,f.spec,f.repo,{mode:'ai',flow:'explore_final_v1',seedUnreadChangedHunks:true,invoke:async(q:any)=>{const l=q.localization;rounds.push(l.round);if(l.round<3)return {actions:plan[l.round].map(([n,line])=>({targetId:l.initial.changed.find((x:any)=>x.side==='head'&&x.path===`src/unit-${String(n).padStart(2,'0')}.ts`).id,startLine:line,endLine:line+1,clauseId:f.clauseId})),clauses:[],stopReason:'continue'};
   original.push(...l.selectionSources.slice(0,12).map((e:any)=>e.id));expect(l.selectionSources).toHaveLength(16);return select(f.clauseId,original);}});
  expect(rounds).toEqual([0,1,2,3]);expect(r.evidence).toHaveLength(16);expect(original.every(id=>r.evidence.some(e=>e.id===id))).toBe(true);expect(new Set(r.evidence.map(e=>e.path)).size).toBe(11);expect(Buffer.byteLength(JSON.stringify(r.evidence))).toBeLessThanOrEqual(48000);expect(f.repo.metrics().attempts).toBeLessThanOrEqual(24);
  expect(r.coverage.collection?.readStops?.filter(s=>s.reason==='localization_packet_budget')).toHaveLength(6);expect(r.limitations).toContain('localization_packet_budget');
 }finally{f.repo.dispose();}
});
it('uses only unread implementation hunks on early finish and leaves tests/docs/locks/generated source unseeded',async()=>{
 const f=await setup(2,{'test/run.test.ts':'assert();','docs/sample.ts':'docs();','src/run.generated.ts':'generated();','pnpm-lock.yaml':'lock'});try{
  const r=await localizePurpose(f.input,f.spec,f.repo,{mode:'ai',flow:'explore_final_v1',seedUnreadChangedHunks:true,invoke:async(q:any)=>q.localization.round===0?{actions:[{targetId:q.localization.initial.changed.find((x:any)=>x.path==='src/unit-00.ts'&&x.side==='head').id,startLine:1,endLine:2,clauseId:f.clauseId}],clauses:[],stopReason:'continue'}:select(f.clauseId,q.localization.selectionSources.map((e:any)=>e.id))});
  expect(r.calls).toBe(2);expect(r.evidence.map(e=>e.path)).toEqual(['src/unit-00.ts','src/unit-01.ts']);expect(f.readBlob.mock.calls.map((args:any[])=>args[0].path)).toEqual(['src/unit-00.ts','src/unit-01.ts']);
 }finally{f.repo.dispose();}
});
it('keeps model source unchanged when no packet space remains, with an explicit unread budget stop',async()=>{
 const f=await setup(2);try{
  const first=f.repo.initial().changed.find(f=>f.path==='src/unit-00.ts'&&f.side==='head')!;
  for(let n=1;n<=16;n++)await f.repo.execute({kind:'inspect',targetId:first.id,view:'source',startLine:n,endLine:n,clauseId:f.clauseId,cursor:0,literal:''});const ids=f.repo.candidates.map(e=>e.id);
  const r=await localizePurpose(f.input,f.spec,f.repo,{mode:'ai',flow:'explore_final_v1',seedUnreadChangedHunks:true,invoke:async()=>select(f.clauseId,ids)});
  expect(r.evidence.map(e=>e.id)).toEqual(ids);expect(f.readBlob).toHaveBeenCalledTimes(1);expect(r.coverage.collection?.readStops).toContainEqual(expect.objectContaining({path:'src/unit-01.ts',reason:'localization_packet_budget'}));
 }finally{f.repo.dispose();}
});

it('shares remaining bytes fairly between large unread hunks, returns exact whole-line intervals and marks clipped scope',async()=>{
 const big=Array.from({length:450},(_,n)=>`export const record${n} = "${'v'.repeat(70)}";`).join('\n');const f=await setup(3,{'src/unit-01.ts':big,'src/unit-02.ts':big});try{
  // Selection may associate each original interval with several real clauses.
  const prototype=f.spec.goals[0].clauses[0];for(let i=1;i<10;i++)f.spec.goals[0].clauses.push({...prototype,id:'pc_'+String(i).padStart(24,'0')});
  capturePurposeDiffIndex(f.input,f.input.changedFiles.map(file=>({filename:file.path,patch:file.path==='src/unit-00.ts'?file.patch:'@@ -1,400 +1,400 @@\n'+Array.from({length:400},()=>'-old\n+new').join('\n')})),{baseRefSha:base,diffBaseSha:base,headSha:head});
  const r=await localizePurpose(f.input,f.spec,f.repo,{mode:'ai',flow:'explore_final_v1',seedUnreadChangedHunks:true,invoke:async(q:any)=>q.localization.round===0?{actions:[{targetId:q.localization.initial.changed.find((x:any)=>x.path==='src/unit-00.ts'&&x.side==='head').id,startLine:1,endLine:2,clauseId:f.clauseId}],clauses:[],stopReason:'continue'}:{actions:[],clauses:f.spec.goals[0].clauses.map(cl=>({clauseId:cl.id,evidenceRefs:q.localization.selectionSources.map((e:any)=>e.id),counterEvidenceRefs:[]})),stopReason:'selected'}});
  const seeds=r.evidence.slice(1);expect(seeds).toHaveLength(2);expect(Buffer.byteLength(JSON.stringify(r.evidence))).toBeLessThanOrEqual(48000);for(const e of seeds){expect(e.startLine).toBe(1);expect(e.endLine).toBeGreaterThan(100);expect(e.endLine).toBeLessThan(400);expect(e.content).toBe(big.split('\n').slice(0,e.endLine).join('\n'));}
  expect(Math.abs(seeds[0].endLine-seeds[1].endLine)).toBeLessThan(4);expect(r.coverage.readOutcomes.filter(o=>o.requested?.endLine===400).every(o=>o.returned![0].endLine<400)).toBe(true);expect(r.limitations).toContain('localization_packet_budget');
 }finally{f.repo.dispose();}
});
it('retains the existing source-read cap and records unread seeds without spending an extra read',async()=>{
 const f=await setup(3,{},1);try{
  const r=await localizePurpose(f.input,f.spec,f.repo,{mode:'ai',flow:'explore_final_v1',seedUnreadChangedHunks:true,invoke:async(q:any)=>q.localization.round===0?{actions:[{targetId:q.localization.initial.changed.find((x:any)=>x.path==='src/unit-00.ts'&&x.side==='head').id,startLine:1,endLine:2,clauseId:f.clauseId}],clauses:[],stopReason:'continue'}:select(f.clauseId,q.localization.selectionSources.map((e:any)=>e.id))});
  expect(f.readBlob).toHaveBeenCalledTimes(1);expect(r.evidence).toHaveLength(1);expect(r.coverage.collection?.readStops?.filter(s=>s.reason==='localization_read_budget')).toHaveLength(2);
 }finally{f.repo.dispose();}
});

// E83 W4: over 40 entries, the largest changes keep both sides; the rest are recorded as unread.
it('offers the20 largest changes as head and base pairs and records the other6 pairs as omitted',async()=>{
 const patch='@@ -1,10 +1,10 @@\n'+Array.from({length:10},()=>'-old\n+new').join('\n');
 const f=await setup(26,{},24,{'src/unit-25.ts':patch});try{
  const changed=f.repo.initial().changed;expect(changed).toHaveLength(40);
  const kept=[...Array.from({length:19},(_,i)=>`src/unit-${String(i).padStart(2,'0')}.ts`),'src/unit-25.ts'];
  expect(changed.slice(0,20).map(x=>[x.side,x.path])).toEqual(kept.map(p=>['head',p]));
  expect(changed.slice(20).map(x=>[x.side,x.path])).toEqual([kept[19],...kept.slice(0,19)].map(p=>['base',p]));
  expect(f.repo.collectionFacts().readStops?.filter(x=>x.reason==='localization_metadata_budget')).toHaveLength(12);
  expect(f.repo.limitations).toContain('localization_metadata_budget');
  const result=await assessPurpose(f.input,generateVerificationReportV2FromInput(f.input),{mode:'advisory',flow:'explore_final_v1',reportLanguage:'en',frozenSpec:f.spec,readCurrentInput:async()=>f.input,localization:{mode:'ai',backend:f.backend},provider:async(q:any)=>q.stage==='locate'?q.localization.round===0?{actions:[{targetId:q.localization.initial.changed.find((x:any)=>x.side==='head').id,startLine:1,endLine:2,clauseId:f.clauseId}],clauses:[],stopReason:'continue'}:select(f.clauseId,q.localization.selectionSources.map((e:any)=>e.id)):{clauses:[{clauseId:f.clauseId,implementation:'unknown',testRelation:'unknown',evidenceRefs:q.evidence.map((e:any)=>e.id),counterEvidenceRefs:[],changeObservations:[{basis:'model_interpretation',text:'The changed source retains pending work.',evidenceRefs:q.evidence.map((e:any)=>e.id)}],testObservations:[],remainingQuestions:[]}]}});
  const summary=result.report.purposeAssessmentSummary!;
  expect(result.assessment!.limitations).toContain('localization_metadata_budget');expect(summary.state).toBe('limited');expect(summary.limitations).toContain('localization_metadata_budget');expect(isPurposeSummary(summary)).toBe(true);
  const secret='fixture-signing-secret',saved=prepareTenantDetailReportForStorage(result.report,'verified_agentproof',secret),stored=projectTenantPersistedReport(saved,secret);
  expect(validateTenantPersistedReport(stored,secret).valid).toBe(true);expect(stored.purposeAssessmentSummary).toEqual(summary);
  for(const code of ['arbitrary_limitation','localization_metadata_budget_raw_detail']){
   const forged={...summary,limitations:[...summary.limitations,code]};expect(isPurposeSummary(forged)).toBe(false);expect(purposeSummaryFailure(forged)).toBe('limitation_enum');
   expect(()=>projectPurposeSummary({...result.assessment!,limitations:[...result.assessment!.limitations,code]})).toThrow('purpose_summary_invalid');
  }
 }finally{f.repo.dispose();}
});
it('excludes type tests and root test conventions while retaining public declaration source',async()=>{
 const f=await setup(0,{'api.d.ts':'export declare const value: number;','index.test-d.ts':'assertType();','test.js':'assert();','nested/test.ts':'assert();'});try{
  await f.repo.seedUnreadChangedHunks([f.clauseId],signal());
  expect(f.repo.candidates.map(e=>e.path)).toEqual(['api.d.ts']);expect(f.readBlob).toHaveBeenCalledTimes(1);
 }finally{f.repo.dispose();}
});
it('seeds unread files first, then uncovered hunks of read files, skipping range-union coverage',async()=>{
 const h=(start:number,count:number)=>`@@ -${start},${count} +${start},${count} @@\n`+Array.from({length:count},()=>'-old\n+new').join('\n');
 const f=await setup(2,{},24,{'src/unit-00.ts':[h(1,2),h(10,3),h(40,4)].join('\n')});try{
  const target=f.repo.initial().changed.find(x=>x.path==='src/unit-00.ts'&&x.side==='head')!;
  for(const [startLine,endLine] of [[1,2],[40,41],[42,43]])await f.repo.execute({kind:'inspect',targetId:target.id,view:'source',startLine,endLine,clauseId:f.clauseId,cursor:0,literal:''});
  const prior=structuredClone(f.repo.candidates);const outcomes=await f.repo.seedUnreadChangedHunks([f.clauseId],signal());
  expect(f.repo.candidates.slice(0,prior.length)).toEqual(prior);
  expect(f.repo.candidates.slice(prior.length).map(e=>[e.path,e.startLine,e.endLine])).toEqual([['src/unit-01.ts',1,2],['src/unit-00.ts',10,12]]);
  expect(outcomes.map(o=>o.requested)).toEqual([{startLine:1,endLine:2},{startLine:10,endLine:12}]);
 }finally{f.repo.dispose();}
});

const defaultOffCases = [
 {option:'omitted',enabled:undefined}, {option:'false',enabled:false},
].flatMap(option=>[1,3].map(finishRound=>({...option,finishRound})));
it.each(defaultOffCases)('does not supplement on $option opt-in at finish round $finishRound, retaining model reads and selection',async({enabled,finishRound})=>{
 const f=await setup(3);try{
  const supplement=vi.spyOn(f.repo,'seedUnreadChangedHunks'),rounds:number[]=[],selected:string[]=[];
  const r=await localizePurpose(f.input,f.spec,f.repo,{mode:'ai',flow:'explore_final_v1',...(enabled===undefined?{}:{seedUnreadChangedHunks:enabled}),invoke:async(q:any)=>{
   const l=q.localization;rounds.push(l.round);
   if(l.round<finishRound)return {actions:[{targetId:l.initial.changed.find((x:any)=>x.path==='src/unit-00.ts'&&x.side==='head').id,startLine:l.round*10+1,endLine:l.round*10+2,clauseId:f.clauseId}],clauses:[],stopReason:'continue'};
   selected.push(...l.selectionSources.map((e:any)=>e.id));return select(f.clauseId,selected);
  }});
  expect(supplement).not.toHaveBeenCalled();
  expect(rounds).toEqual(Array.from({length:finishRound+1},(_,i)=>i));expect(r.calls).toBe(finishRound+1);
  expect(f.readBlob).toHaveBeenCalledTimes(1);
  expect(r.evidence.map(e=>[e.path,e.startLine,e.endLine])).toEqual(Array.from({length:finishRound},(_,i)=>['src/unit-00.ts',i*10+1,i*10+2]));
  expect(r.evidence.map(e=>e.id)).toEqual(selected);expect(r.clauses[0].implementationRefs).toEqual(selected);
  expect(r.coverage.readOutcomes).toHaveLength(finishRound);expect(r.coverage.collection?.readStops).toEqual([]);
 }finally{f.repo.dispose();}
});
it.each([undefined,false])('retains deterministic initial hunk reads with supplementation disabled (%s)',async(enabled)=>{
 const f=await setup(2);try{
  const supplement=vi.spyOn(f.repo,'seedUnreadChangedHunks'),invoke=vi.fn();
  const r=await localizePurpose(f.input,f.spec,f.repo,{mode:'hunk',flow:'explore_final_v1',...(enabled===undefined?{}:{seedUnreadChangedHunks:enabled}),invoke});
  expect(supplement).not.toHaveBeenCalled();expect(invoke).not.toHaveBeenCalled();expect(r.calls).toBe(0);
  expect(r.evidence.map(e=>[e.path,e.side,e.startLine,e.endLine])).toEqual([
   ['src/unit-00.ts','head',1,2],['src/unit-00.ts','base',1,2],['src/unit-01.ts','head',1,2],['src/unit-01.ts','base',1,2],
  ]);expect(f.readBlob).toHaveBeenCalledTimes(4);
 }finally{f.repo.dispose();}
});


it('seeds at a normal zero-source termination after an unavailable chosen source, without inventing an invalid or timeout',async()=>{
 const f=await setup(2),seed=vi.spyOn(f.repo,'seedUnreadChangedHunks');
 f.readBlob.mockImplementation(async(e:any,revision:string)=>e.path==='src/unit-00.ts'?null as any:({path:e.path,revision,blobSha:e.blobSha,content:Array.from({length:120},(_,n)=>`export const item${n} = ${n};`).join('\n'),bytesRead:e.size,complete:true}));
 const seen:any[]=[];try{const out=await localizePurpose(f.input,f.spec,f.repo,{mode:'ai',flow:'explore_final_v1',invoke:async(q:any)=>{seen.push(q);return q.localization.round===0?{actions:[{targetId:q.localization.initial.changed.find((x:any)=>x.side==='head'&&x.path==='src/unit-00.ts').id,startLine:1,endLine:2,clauseId:f.clauseId}],clauses:[],stopReason:'continue'}:select(f.clauseId,[]);}});
 expect(seen.map(q=>q.localization.round)).toEqual([0,1]);expect(seed).toHaveBeenCalledOnce();expect(out.limitations).toContain('localization_no_source_seeded');expect(out.limitations).not.toContain('localization_invalid');expect(out.timeBudgetLimited).toBeUndefined();expect(out.evidence).toHaveLength(1);expect(out.evidence[0].path).toBe('src/unit-01.ts');expect(out.coverage.readOutcomes).toEqual(expect.arrayContaining([expect.objectContaining({outcome:'unavailable',evidenceRefs:[]}),expect.objectContaining({outcome:'available',evidenceRefs:[out.evidence[0].id]})]));}finally{f.repo.dispose();}
});
