import {it,expect,vi} from 'vitest';
import {createHash} from 'node:crypto';
import * as contract from './purpose-contract';
import {comparisonBasisForInput,compilePurposeSpec,buildPurposeSources} from './purpose-spec';
import {capturePurposeDiffIndex} from './purpose-github';
import {assessPurpose} from './purpose-assessment';
import {purposeProviderInput} from './purpose-provider';
import {prepareDeepSeekPurposeRequest,DEEPSEEK_PURPOSE_PROFILE} from './purpose-provider-deepseek';
import {freezeReaderAnalysis,projectSummaryWriter} from './purpose-reader-writing';
import {generateVerificationReportV2FromInput} from './verifier';
const head='a'.repeat(40),base='b'.repeat(40);
const input:any={title:'Add router compile option',description:'## Requirements\n- Add a routerOptions.compile option that defaults to false.\n- When compile is true, compile routes before ready.\n- Keep lookup behavior unchanged otherwise.',taskText:'',url:'https://github.com/example/work/pull/9',repositoryPrivate:false,changedFiles:[{path:'router.js',status:'modified',patch:'@@ -1 +1,2 @@\n-lookup()\n+compile()\n+lookup()'}],checks:[],logs:[],sourceProvenance:{version:1,origin:'github_snapshot',headSha:head,baseSha:base,evidenceCapturedAt:'2026-10-25T00:00:00Z',inputFingerprint:{version:1,algorithm:'sha256',value:'c'.repeat(64),coverage:'github_metadata'}}};
capturePurposeDiffIndex(input,input.changedFiles.map((f:any)=>({filename:f.path,patch:f.patch})),{baseRefSha:base,diffBaseSha:base,headSha:head});
const sources=buildPurposeSources(input),body=sources.spans.filter(s=>s.kind==='pr_body'&&s.canonicalAliases.length);
const spec=compilePurposeSpec(input,{goals:[{sourceRefs:body.map(s=>s.id),clauses:body.map(s=>({sourceRefs:[s.id],expectedObservable:s.canonicalAliases[0].text,conditions:[],exceptions:[],obligation:'required' as const,evidenceNeed:'behavioral' as const}))}],contextRefs:sources.spans.filter(s=>!body.includes(s)).map(s=>s.id),unprocessedSourceRefs:[],ambiguities:[]});
const ids=spec.goals[0].clauses.map(c=>c.id);
const evidence=(n:string,side:'head'|'base'='head'):contract.PurposeEvidence=>({id:'pe_'+n.repeat(24),repositoryHash:'r'.repeat(64),path:'router.js',side,revision:side==='head'?head:base,startLine:1,endLine:2,rawHash:'w'.repeat(64),contentHash:'h'.repeat(64),content:'compile()\nlookup()',completeness:'complete_interval',collection:'exact_blob',clauseIds:[ids[0]]});
const deepFreeze=<T,>(v:T):T=>{if(v&&typeof v==='object'){Object.values(v).forEach(deepFreeze);Object.freeze(v);}return v;};
const sent=(request:any)=>JSON.parse(String(purposeProviderInput(request)[1].content));

it('sends document-grouped author spans without server hashes or alias copies; the frozen server request is not modified and purpose compile still reads aliases',()=>{
 expect(body.length).toBe(3);expect(spec.goals[0].clauses.every(c=>c.canonicalRequirementIds.length===1)).toBe(true);
 const request=deepFreeze(structuredClone({stage:'purpose',flow:'explore_final_v1',sources} as any)),before=JSON.stringify(request);
 const view=sent(request);expect(JSON.stringify(request)).toBe(before);
 expect(view.sources).not.toHaveProperty('spans');
 expect(view.sources.documents.flatMap(({sourceUnitId,kind,authority,spans}:any)=>spans.map((s:any)=>({...s,sourceUnitId,kind,authority})))).toEqual(sources.spans.map(({id,kind,sourceUnitId,authority,text,start,end})=>({id,kind,sourceUnitId,authority,text,start,end})));
 expect(view.sources.documents).toHaveLength(new Set(sources.spans.map(s=>s.sourceUnitId)).size);
 for(const key of ['sourceBundleHash','headSha','baseSha','complete'])expect(view.sources[key]).toEqual((sources as any)[key]);
 expect(JSON.stringify(view)).not.toMatch(/textHash|canonicalAliases/);
});
it('sends final shared evidence without candidate ownership hints; legacy keeps clause links and every original source stays unchanged',()=>{
 const e=[evidence('1'),evidence('2','base')];
 for(const request of [{stage:'assess',flow:'explore_final_v1',finalFormat:'purpose_units_v2',sources,spec,evidence:e,coverage:{omittedEvidence:[],candidateCounterEvidence:[]}},{stage:'assess',sources,spec,evidence:e}]){
  const frozen=deepFreeze(structuredClone(request)),view=sent(frozen);
  expect(view.evidence).toEqual(e.map(({id,path,side,revision,startLine,endLine,content,clauseIds})=>({id,path,side,revision,startLine,endLine,content,...('flow' in request?{}:{clauseIds})})));
  expect(JSON.stringify(view.coverage??{})).toBe(JSON.stringify((request as any).coverage??{}));
  expect(frozen.evidence).toEqual(e);
 }
});
it('diff-first locate: drops the unused tool capability block and repeats selected evidence by id only; read outcomes, failures and unselected metadata stay',()=>{
 const [a,b]=[evidence('1'),evidence('2','base')],capabilities={browse:'manifest_only',search:'literal_only',symbolBinding:'unsupported',projectCompleteness:'loaded_subset_only',parserDeadline:'cooperative_only',execution:'never'};
 const localization={initial:{changed:[{id:'lf_1',path:'router.js',side:'head'}]},diff:{hunks:[{id:'dh_1'}]},selectionSources:[a],omittedCandidates:[{id:b.id,reason:'selection_context_budget'}],
  results:[{lineCount:2,evidence:[{...a,content:undefined}],unitCompleteness:'complete',requested:{startLine:1,endLine:2},returned:[{startLine:1,endLine:2}],capabilities},{lineCount:2,evidence:[b],unitCompleteness:'complete',capabilities},{evidence:[],resolution:'source_unavailable',reason:'read_stop',capabilities}],
  readOutcomes:[{round:1,kind:'inspect',targetId:'lf_1',startLine:1,endLine:2,evidenceRefs:[a.id],outcome:'available'},{round:1,kind:'inspect',targetId:'lf_2',startLine:5,endLine:9,evidenceRefs:[],outcome:'unavailable',reason:'read_stop'}],
  protocol:{validClauseIds:ids},limits:{evidenceSlots:16},round:1};
 const request=deepFreeze(structuredClone({stage:'locate',flow:'explore_final_v1',sources,spec,localization} as any)),before=JSON.stringify(request),view=sent(request).localization;
 expect(JSON.stringify(request)).toBe(before);
 expect(view.selectionSources).toEqual([{id:a.id,path:a.path,side:a.side,revision:a.revision,startLine:1,endLine:2,content:a.content,clauseIds:a.clauseIds}]);
 expect(view.results[0]).toEqual({lineCount:2,evidence:[{id:a.id}],unitCompleteness:'complete',requested:{startLine:1,endLine:2},returned:[{startLine:1,endLine:2}]});
 expect(view.results[1].evidence).toEqual([{id:b.id,path:b.path,side:'base',revision:base,startLine:1,endLine:2,content:b.content,clauseIds:b.clauseIds}]);
 expect(view.results[2]).toEqual({evidence:[],resolution:'source_unavailable',reason:'read_stop'});
 for(const key of ['readOutcomes','omittedCandidates','initial','diff','protocol','limits','round'])expect(view[key]).toEqual(localization[key as keyof typeof localization]);
 expect(sent(request).spec).toEqual(JSON.parse(JSON.stringify(spec)));
 // The generic tool flow still receives capabilities (its tools differ by binding support).
 const legacy=sent(deepFreeze(structuredClone({stage:'locate',sources,spec,localization} as any))).localization;expect(legacy.results.every((r:any)=>r.capabilities)).toBe(true);
});
it('the DeepSeek body carries the same reduced view; its local schema still constrains IDs from the original request',()=>{
 const request:any={stage:'assess',flow:'explore_final_v1',finalFormat:'purpose_units_v2',sources,spec,evidence:[evidence('1')],coverage:{omittedEvidence:[],candidateCounterEvidence:[]}};
 const prepared=prepareDeepSeekPurposeRequest(request,DEEPSEEK_PURPOSE_PROFILE,new AbortController().signal),body=JSON.parse(prepared.bodyJson);
 expect(body.input[1].content).toBe(String(purposeProviderInput(request)[1].content));expect(body.input[1].content).not.toMatch(/rawHash|contentHash|repositoryHash|textHash|canonicalAliases|exact_blob/);
 expect(prepared.schemaJson).toContain(request.evidence[0].id);expect(body.model).toBe('deepseek-flash');expect(body.reasoning.effort).toBe('high');expect(body.max_output_tokens).toBe(32768);
});

// Freshness: one current-input re-collection per analysis; the writer path checks after the writer call.
const CODE='compile()\nlookup()\n';
function backend(){return {manifest:async(_s:any,revision:string)=>{const content=revision===head?CODE:'lookup()\n';return {repository:'example/work',revision,treeSha:'d'.repeat(40),complete:true,entries:[{path:'router.js',mode:'100644' as const,size:Buffer.byteLength(content),blobSha:createHash('sha1').update('blob '+Buffer.byteLength(content)+'\0'+content).digest('hex')}]};},readBlob:async(e:any,revision:string)=>{const content=revision===head?CODE:'lookup()\n';return {path:e.path,revision,blobSha:e.blobSha,content,complete:true,bytesRead:Buffer.byteLength(content)};}};}
const provider=async(q:any)=>{if(q.stage==='locate'){const l=q.localization;return l.round===0?{actions:[{targetId:l.initial.changed.find((f:any)=>f.side==='head').id,startLine:1,endLine:2,clauseId:ids[0]}],clauses:[],stopReason:'continue'}:{actions:[],clauses:ids.map(clauseId=>({clauseId,evidenceRefs:l.selectionSources.map((e:any)=>e.id),counterEvidenceRefs:[]})),stopReason:'selected'};}
 const id=q.evidence[0].id;return contract.parsePurposeUnitsWire({units:[{candidateClauseIds:ids,purpose:'Compile routes',implementation:'supports',evidenceRefs:[id],counterEvidenceRefs:[],changeSummary:{text:'Router compile',evidenceRefs:[id]},scopeNotes:[],readerPoints:[{text:'Routes compile before ready when enabled.',evidenceRefs:[id]}],evidenceNotes:[]}],contextClauseIds:[]},'purpose_units_v2');};
async function run(o:{writer?:boolean;current?:()=>any;authorize?:()=>boolean;privateRepo?:boolean;format?:any}={}){
 const events:string[]=[],requests:any[]=[],subject=o.privateRepo?{...input,repositoryPrivate:true}:input;
 // The diff index belongs to the input object; a private copy needs its own.
 if(o.privateRepo)capturePurposeDiffIndex(subject,input.changedFiles.map((f:any)=>({filename:f.path,patch:f.patch})),{baseRefSha:base,diffBaseSha:base,headSha:head});
 const readerWriter=o.writer?vi.fn(async(review:any)=>{events.push('write');const p=projectSummaryWriter(freezeReaderAnalysis(review),{status:'ok',summary:[{text:'Routes compile before ready when enabled.',from:[{clauseId:review.clauses[0].clauseId,address:'change:0'}]}]});if(p.status!=='ok')throw new Error('fixture');return {presentation:p,usage:{input:1,output:1,total:2,reasoning:null,cachedInput:null},wallMs:1};}):undefined;
 const readCurrentInput=vi.fn(async()=>{events.push('current');return o.current?o.current():subject;});
 const result=assessPurpose(subject,generateVerificationReportV2FromInput(subject),{mode:'advisory',flow:'explore_final_v1',finalFormat:o.format??'purpose_units_v2',frozenSpec:spec,provider:async(q:any)=>{requests.push(structuredClone(q));return provider(q);},reportLanguage:'en',readCurrentInput,localization:{mode:'ai',backend:backend()},...(readerWriter?{readerWriter}:{}),...(o.privateRepo?{authorizePrivate:async()=>o.authorize?o.authorize():true}:{})} as any);
 return {result,events,requests,readCurrentInput,readerWriter};
}
it('carries actual source collection and diff coverage through the active final request without promoting metadata into evidence',async()=>{
 const execution=await run();await execution.result;
 const request=execution.requests.find(q=>q.stage==='assess'),view=sent(deepFreeze(request));
 expect(view.coverage.readOutcomes).toHaveLength(1);
 expect(view.coverage.readOutcomes[0]).toMatchObject({outcome:'available',requested:{startLine:1,endLine:2},returned:[{startLine:1,endLine:2}]});
 expect(view.coverage.collection.changedPaths).toEqual(expect.arrayContaining([
  expect.objectContaining({path:'router.js',side:'head',state:'acquired',ranges:[{startLine:1,endLine:2}]}),
  expect.objectContaining({path:'router.js',side:'base',state:'unread',ranges:[]}),
 ]));
 expect(view.coverage.collection.explorationCallExhausted).toBe(false);
 expect(view.coverage.diffCoverage.comparison).toEqual({baseRefSha:base,diffBaseSha:base,headSha:head});
 expect(view.coverage.diffCoverage.hunks).toHaveLength(1);
 expect(view.coverage.omittedToolResults).toEqual([]);
 expect(view.evidence).toHaveLength(1);
 expect(view.coverage).toEqual(request.coverage);
 expect(String(purposeProviderInput(request)[0].content)).toContain('Coverage describes collection, not implementation');
});
it('preserves unavailable, partial and packet-omitted collection facts in both providers without changing the server packet',()=>{
 const source=evidence('5'),coverage={omittedEvidence:[{id:'pe_'+'6'.repeat(24),path:'settings.py',side:'base',revision:base,startLine:1,endLine:8,reason:'packet_budget'}],candidateCounterEvidence:[],
  readOutcomes:[{round:1,kind:'inspect',targetId:'lf_settings',startLine:1,endLine:8,evidenceRefs:[],outcome:'unavailable',reason:'source_unavailable'}],omittedToolResults:[1],
  collection:{changedPaths:[{path:'settings.py',side:'base',revision:base,state:'unavailable',ranges:[]}],accessFailures:[{path:'settings.py',side:'base',revision:base,reason:'source_unavailable'}],readStops:[],explorationCallExhausted:true,searchActions:0},
  diffCoverage:{comparison:null,files:[{path:'settings.py',previousPath:'settings.py',state:'partial'}],hunks:[{id:'ph_partial',complete:false,evidenceRefs:[]}]}};
 const request:any=deepFreeze({stage:'assess',flow:'explore_final_v1',finalFormat:'purpose_units_v2',sources,spec,evidence:[source],coverage}),before=JSON.stringify(request);
 expect(sent(request).coverage).toEqual(coverage);
 const deepSeek=prepareDeepSeekPurposeRequest(request,DEEPSEEK_PURPOSE_PROFILE,new AbortController().signal),messages=JSON.parse(deepSeek.bodyJson).input as any[];
 expect(JSON.parse(messages[1].content).coverage).toEqual(coverage);
 expect(sent(request).evidence.map((e:any)=>e.id)).toEqual([source.id]);
 expect(JSON.stringify(request)).toBe(before);
});
it('re-collects the current input once: after the writer when a writer runs, before return otherwise; stale input and revoked grants still block',async()=>{
 const withWriter=await run({writer:true});await withWriter.result;expect(withWriter.events).toEqual(['write','current']);
 const plain=await run();expect((await plain.result).report.purposeReview).toBeTruthy();expect(plain.events).toEqual(['current']);
 // v3 has no writer step, so it keeps the single pre-return check.
 const v3writer=await run({writer:true,format:'purpose_units_v3'});await v3writer.result;expect(v3writer.readerWriter).not.toHaveBeenCalled();expect(v3writer.events).toEqual(['current']);
 const stale=()=>({...input,title:'Changed after analysis'});
 const staleWriter=await run({writer:true,current:stale});await expect(staleWriter.result).rejects.toThrow('purpose_stale');expect(staleWriter.events).toEqual(['write','current']);
 const stalePlain=await run({current:stale});await expect(stalePlain.result).rejects.toThrow('purpose_stale');
 const moved=await run({writer:true,current:()=>({...input,sourceProvenance:{...input.sourceProvenance,headSha:'e'.repeat(40)}})});await expect(moved.result).rejects.toThrow('purpose_stale');
 const gone=await run({writer:true,current:()=>null});await expect(gone.result).rejects.toThrow('purpose_stale');
 // A grant revoked once the writer has run stops the analysis before any report is returned.
 let allowed=true;const revoked=await run({writer:true,privateRepo:true,authorize:()=>allowed});revoked.readerWriter!.mockImplementationOnce(async(review:any)=>{allowed=false;const p=projectSummaryWriter(freezeReaderAnalysis(review),{status:'ok',summary:[{text:'x y',from:[{clauseId:review.clauses[0].clauseId,address:'change:0'}]}]});return {presentation:p as any,usage:{input:1,output:1,total:2,reasoning:null,cachedInput:null},wallMs:1};});
 await expect(revoked.result).rejects.toThrow('purpose_private_consent_required');
 const kept=await run({writer:true,privateRepo:true});expect((await kept.result).report.purposeReview?.readerSummary).toBeTruthy();expect(kept.events).toEqual(['write','current']);
});

it('allows cross-unit shared source citations while rejecting unknown refs, false quotes and known counter loss',()=>{
 const x=evidence('3'),y={...evidence('4'),clauseIds:[ids[1]],content:'shared material for both requested outcomes'};
 const row=(candidate:string)=>({candidateClauseIds:[candidate],purpose:'A requested outcome',implementation:'supports',changeSummary:null,scopeNotes:[],evidenceRefs:[y.id],counterEvidenceRefs:[],changeObservations:[{basis:'model_interpretation',text:'A supported outcome',evidenceRefs:[y.id]}],testObservations:[]});
 const wire:any={units:[row(ids[0]),row(ids[1])],contextClauseIds:[ids[2]]};wire.units[0].counterEvidenceRefs=[x.id];
 const counters=[{clauseId:ids[0],counterEvidenceRefs:[x.id]}];
 const parse=(v:any)=>contract.parsePurposeUnitsWire(v,'purpose_units_v1');
 expect(contract.validatePurposeUnits(parse(wire),spec,[x,y],counters).units).toHaveLength(2);
 const badRef=structuredClone(wire);badRef.units[0].changeObservations[0].evidenceRefs=['pe_unissued'];expect(()=>contract.validatePurposeUnits(parse(badRef),spec,[x,y],counters)).toThrow('purpose_final_reference');
 const badQuote=structuredClone(wire);badQuote.units[0].changeObservations=[{basis:'source_text',text:'not in supplied source',evidenceId:y.id}];expect(()=>contract.validatePurposeUnits(parse(badQuote),spec,[x,y],counters)).toThrow('purpose_final_quote');
 const lost=structuredClone(wire);lost.units[0].counterEvidenceRefs=[];expect(()=>contract.validatePurposeUnits(parse(lost),spec,[x,y],counters)).toThrow('purpose_final_counter_reference');
 const request:any=deepFreeze({stage:'assess',flow:'explore_final_v1',finalFormat:'purpose_units_v2',spec,sources,evidence:[x,y],coverage:{candidateCounterEvidence:counters}});const before=JSON.stringify(request),view=sent(request);
 expect(JSON.stringify(request)).toBe(before);expect(view.evidence.every((e:any)=>!('clauseIds'in e))).toBe(true);expect(view.coverage.candidateCounterEvidence).toEqual(counters);expect(request.evidence[1].clauseIds).toEqual([ids[1]]);
 const text=String(purposeProviderInput(request)[0].content);expect(text).toContain('Evidence is shared across units');expect(text).toContain('Use the relevant supplied sources before declaring evidence missing');
});

it('keeps comparison priority separate from authority and carries the same policy to purpose/locate/final',()=>{
 const cases=[{taskText:'Explicit task',taskSource:'task',description:'PR body',title:'Title',kind:'provided_requirement'},
 {taskText:'Issue restriction',taskSource:'issue',description:'PR body',title:'Title',kind:'pr_body'},
 {taskText:'Issue restriction',taskSource:'issue',description:'  ',title:'Title',kind:'linked_issue'},
 {taskText:'',description:'',title:'Title',kind:'pr_title'},{taskText:'',description:'',title:'',kind:null}];
 for(const {kind,...change}of cases){const active:any={...input,...change},sources=buildPurposeSources(active),before=JSON.stringify(sources.spans);
  expect(comparisonBasisForInput(active)).toEqual({version:1,policy:'pr_body_first_v1',primaryKind:kind});
  if(change.taskSource==='issue')expect(sources.spans.filter(s=>s.kind==='linked_issue').every(s=>s.authority==='authoritative')).toBe(true);
  for(const stage of ['purpose','locate','assess']){const q:any={stage,flow:'explore_final_v1',sources,spec,evidence:[],...(stage==='assess'?{finalFormat:'purpose_units_v2'}:{})};expect(sent(q).sources.comparisonBasis).toEqual(sources.comparisonBasis);expect(String(purposeProviderInput(q)[0].content)).toContain('independently of authority');}
  expect(JSON.stringify(sources.spans)).toBe(before);
 }
});
