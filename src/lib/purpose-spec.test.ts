import {expect,it,vi} from 'vitest';
import {buildPurposeSources,compilePurposeSpec,compilePurposeUnitSpec} from './purpose-spec';
import {annotatePurposeFailure,logPurposeFailure,purposeFailureDiagnostic} from './purpose-failure';
import type {PullRequestInput} from './types';
import Ajv from 'ajv';
import {purposeRequestSchema,purposeWireSchema,purposeProviderInput} from './purpose-provider';
import {normalizePurposeExploreWire,isPurposeExploreProposal,isPurposeProposal,purposeHash,parsePurposeUnitsWire,normalizePurposeUnitsV2} from './purpose-contract';
import {assessPurpose} from './purpose-assessment';
import {generateVerificationReportV2FromInput} from './verifier';
import {createHash} from 'node:crypto';
import {capturePurposeDiffIndex} from './purpose-github';

const input:PullRequestInput={title:'Preserve work',description:'Keep pending work.',taskText:'',changedFiles:[],checks:[],logs:[],sourceProvenance:{version:1,origin:'github_snapshot',headSha:'a'.repeat(40),baseSha:'b'.repeat(40),evidenceCapturedAt:'2026-11-13T00:00:00Z',inputFingerprint:{version:1,algorithm:'sha256',value:'c'.repeat(64),coverage:'github_metadata'}}};
it.each([32,33,64,256])('preserves all %s issued author refs when final units merge validated candidates',async union=>{
 const current={...input,repositoryPrivate:false,url:'https://github.com/acme/work/pull/8',description:Array.from({length:255},(_,i)=>`- Preserve independently specified behavior number ${i+1}.`).join('\n\n'),changedFiles:[{path:'work.ts',status:'modified' as const,patch:'@@ -1 +1 @@\n-old\n+new'}]};
 capturePurposeDiffIndex(current,current.changedFiles.map(f=>({filename:f.path,patch:f.patch})),{baseRefSha:current.sourceProvenance!.baseSha!,diffBaseSha:current.sourceProvenance!.baseSha!,headSha:current.sourceProvenance!.headSha!});
 const sources=buildPurposeSources(current),ids=sources.spans.slice(0,union).map(s=>s.id);
 expect(sources.complete).toBe(true);expect(sources.spans).toHaveLength(256);
 const proposal={goals:[{clauses:Array.from({length:Math.ceil(union/32)},(_,i)=>({sourceRefs:ids.slice(i*32,(i+1)*32),expectedObservable:`Preserve specified behavior group ${i+1}`,conditions:[],exceptions:[],obligation:'required',evidenceNeed:'static'}))}],ambiguities:[]};
 expect(isPurposeExploreProposal(proposal)).toBe(true);
 const spec=compilePurposeSpec(current,proposal,'explore_final_v1'),candidateIds=spec.goals[0].clauses.map(c=>c.id);
 const content='export const work = true;',blobSha=createHash('sha1').update('blob '+Buffer.byteLength(content)+'\0'+content).digest('hex');
 const backend={manifest:async(_side:unknown,revision:string)=>({repository:'acme/work',revision,treeSha:'d'.repeat(40),complete:true,entries:[{path:'work.ts',blobSha,size:Buffer.byteLength(content),mode:'100644' as const}]}),readBlob:async(e:{path:string},revision:string)=>({path:e.path,revision,blobSha,content,bytesRead:Buffer.byteLength(content),complete:true})};
 const provider=vi.fn(async(q:any)=>{
  const sent=JSON.parse(String(purposeProviderInput(q)[1].content));
  expect(sent.sources.documents.flatMap((d:any)=>d.spans.map((s:any)=>s.id))).toEqual(sources.spans.map(s=>s.id));
  const refs=q.evidence.map((e:any)=>e.id),raw={units:[{candidateClauseIds:candidateIds,purpose:'Preserve specified work',implementation:'unknown',evidenceRefs:refs,counterEvidenceRefs:[],changeSummary:null,scopeNotes:[],readerPoints:[{text:'The source contains a work declaration.',evidenceRefs:refs}],evidenceNotes:[],sourceNotes:[{text:'The author specifies the work behavior.',sourceRefs:[ids.at(-1)!],evidenceRefs:[]}],sourceAssessment:{additionalRequirements:[],excludedClaims:[]}}],contextClauseIds:[]};
  expect(new Ajv().validate(purposeRequestSchema(q),raw)).toBe(true);
  const parsed=parsePurposeUnitsWire(raw,'purpose_units_v2'),normalized=normalizePurposeUnitsV2(parsed,spec,q.evidence,[],sources),before=structuredClone(normalized);
  expect(compilePurposeUnitSpec(spec,normalized,sources).spec.goals[0].sourceRefs).toEqual(ids);expect(normalized).toEqual(before);
  const forged=structuredClone(normalized);forged.units[0].sourceNotes![0].sourceRefs=['unissued_author'];
  expect(()=>normalizePurposeUnitsV2(forged,spec,q.evidence,[],sources)).toThrow('purpose_source_closure');
  const unissued=structuredClone(spec);unissued.goals[0].clauses[0].sourceRefs[0]='unissued_author';
  expect(()=>compilePurposeUnitSpec(unissued,normalized,sources)).toThrow('purpose_source_closure');
  return parsed;
 });
 const result=await assessPurpose(current,generateVerificationReportV2FromInput(current),{mode:'advisory',flow:'explore_final_v1',finalFormat:'purpose_units_v2',reportLanguage:'en',provider,frozenSpec:spec,readCurrentInput:async()=>current,localization:{mode:'hunk',backend}});
 expect(result.report.purposeReview!.clauses[0].intentMembers).toHaveLength(candidateIds.length);
 expect(result.report.purposeReview!.authorReferences?.map(r=>r.id)).toEqual([ids.at(-1)]);
 expect(provider).toHaveBeenCalledTimes(1);
});
it.each([32,33])('preserves a server-derived parent union of %s valid refs through compile and assess revalidation',async union=>{
 const current={...input,repositoryPrivate:false,url:'https://github.com/acme/work/pull/8',changedFiles:[{path:'work.ts',status:'modified' as const,patch:'@@ -1 +1 @@\n-old\n+new'}],description:Array.from({length:33},(_,i)=>`- Preserve independently specified behavior number ${i+1}.`).join('\n\n')};
 capturePurposeDiffIndex(current,current.changedFiles.map(f=>({filename:f.path,patch:f.patch})),{baseRefSha:current.sourceProvenance!.baseSha!,diffBaseSha:current.sourceProvenance!.baseSha!,headSha:current.sourceProvenance!.headSha!});
 const sources=buildPurposeSources(current),ids=sources.spans.map(s=>s.id),ajv=new Ajv();
 expect(sources.complete).toBe(true);expect(ids.length).toBeGreaterThanOrEqual(33);
 const clause=(sourceRefs:string[],expectedObservable:string)=>({sourceRefs,expectedObservable,conditions:[],exceptions:[],obligation:'required' as const,evidenceNeed:'static' as const});
 const value={goals:[{clauses:[clause(ids.slice(0,32),'Preserve bounded references'),clause(union===32?ids.slice(30,32):ids.slice(31,33),'Preserve the remaining source behavior')]}],ambiguities:[]};
 const before=structuredClone(value),schema=purposeRequestSchema({stage:'purpose',flow:'explore_final_v1',sources});
 expect(ajv.validate(schema,value)).toBe(true);expect(ajv.validate(purposeWireSchema(schema),value)).toBe(true);
 const normalized=normalizePurposeExploreWire(value);expect(normalized).toEqual(value);expect(isPurposeExploreProposal(normalized)).toBe(true);
 const spec=compilePurposeSpec(current,normalized,'explore_final_v1');
 expect(spec.goals[0].sourceRefs).toEqual([...new Set(value.goals[0].clauses.flatMap(c=>c.sourceRefs))]);expect(spec.goals[0].sourceRefs).toHaveLength(union);
 expect(spec.goals[0].clauses.map(c=>c.sourceRefs)).toEqual(value.goals[0].clauses.map(c=>c.sourceRefs));expect(value).toEqual(before);
 const legacy={goals:[{sourceRefs:ids.slice(0,union),clauses:value.goals[0].clauses}],contextRefs:sources.spans.slice(union).map(s=>s.id),unprocessedSourceRefs:[],ambiguities:[]};
 expect(isPurposeProposal(legacy)).toBe(union===32);
 if(union===32)expect(compilePurposeSpec(current,legacy).goals[0].sourceRefs).toHaveLength(32);
 if(union===33)expect(()=>compilePurposeSpec(current,legacy)).toThrow('purpose_spec_invalid');
 const overflow=structuredClone(value);overflow.goals[0].clauses[0].sourceRefs=ids.slice(0,33);
 expect(isPurposeExploreProposal(overflow)).toBe(false);expect(()=>compilePurposeSpec(current,overflow,'explore_final_v1')).toThrow('purpose_spec_invalid');
 const unknown=structuredClone(value);unknown.goals[0].clauses[0].sourceRefs[0]='unknown_ref';
 expect(()=>compilePurposeSpec(current,unknown,'explore_final_v1')).toThrow('purpose_source_closure');
 const content='export const work = true;',blobSha=createHash('sha1').update('blob '+Buffer.byteLength(content)+'\0'+content).digest('hex');
 const backend={manifest:async(_side:unknown,revision:string)=>({repository:'acme/work',revision,treeSha:'d'.repeat(40),complete:true,entries:[{path:'work.ts',blobSha,size:Buffer.byteLength(content),mode:'100644' as const}]}),readBlob:async(e:{path:string},revision:string)=>({path:e.path,revision,blobSha,content,bytesRead:Buffer.byteLength(content),complete:true})};
 const provider=vi.fn(async(q:any)=>q.stage==='purpose'?value:{clauses:q.spec.goals.flatMap((g:any)=>g.clauses.map((c:any)=>({clauseId:c.id,implementation:'unknown',testRelation:'unknown',evidenceRefs:q.evidence.map((e:any)=>e.id),counterEvidenceRefs:[],changeObservations:[{basis:'model_interpretation',text:'The changed source preserves work.',evidenceRefs:q.evidence.map((e:any)=>e.id)}],testObservations:[],remainingQuestions:[]})))});
 const run=(frozenSpec?:typeof spec)=>assessPurpose(current,generateVerificationReportV2FromInput(current),{mode:'advisory',flow:'explore_final_v1',reportLanguage:'en',provider,frozenSpec,readCurrentInput:async()=>current,localization:{mode:'hunk',backend}});
 for(const frozen of [false,true]){
  const result=await run(frozen?spec:undefined);
  expect(purposeHash(result.spec)).toBe(purposeHash(spec));expect(result.spec!.goals[0].sourceRefs).toHaveLength(union);
  expect(result.report.purposeAssessmentSummary?.flow).toBe('explore_final_v1');
 }
 for(const tamper of [
  (s:typeof spec)=>{s.goals[0].sourceRefs[0]='unknown_ref';},
  (s:typeof spec)=>{s.goals[0].clauses[0].sourceRefs[0]='unknown_ref';},
  (s:typeof spec)=>{s.goals[0].sourceRefs.reverse();},
  (s:typeof spec)=>{s.goals[0].clauses[0].id='pc_'+'0'.repeat(24);},
  (s:typeof spec)=>{s.sourceBundleHash='0'.repeat(64);},
 ]){
  const forged=structuredClone(spec);tamper(forged);provider.mockClear();
  await expect(run(forged)).rejects.toThrow(/purpose_(source_closure|frozen_spec_mismatch)/);expect(provider).not.toHaveBeenCalled();
 }
});
it.each([32,33])('keeps the total clause boundary at32 across multiple explore goals (%s clauses)',count=>{
 const sources=buildPurposeSources(input),sourceRefs=[sources.spans[0].id];
 const clauses=Array.from({length:count},(_,i)=>({sourceRefs,expectedObservable:`Preserve independently observable behavior ${i}.`,conditions:[],exceptions:[],obligation:'required',evidenceNeed:'static'}));
 const value={goals:[{clauses:clauses.slice(0,16)},{clauses:clauses.slice(16)}],ambiguities:[]};
 expect(isPurposeExploreProposal(value)).toBe(true);
 if(count===32)expect(compilePurposeSpec(input,value,'explore_final_v1').goals.flatMap(g=>g.clauses)).toHaveLength(32);
 else expect(()=>compilePurposeSpec(input,value,'explore_final_v1')).toThrow('purpose_spec_invalid');
});
function proposal() {
 const sources=buildPurposeSources(input),ref=sources.spans[0].id;
 return {goals:[{sourceRefs:[ref],clauses:[{sourceRefs:[ref],expectedObservable:'Preserve pending work',conditions:[],exceptions:[],obligation:'required',evidenceNeed:'behavioral'}]}],contextRefs:sources.spans.slice(1).map(s=>s.id),unprocessedSourceRefs:[],ambiguities:[]};
}
it.each(['explore_shape','proposal_shape','missing_head','missing_base','clause_limit'] as const)('reports %s without changing the spec error or retaining input',reason=>{
 const current=structuredClone(input),value=proposal();let proposed:unknown=value,flow:'explore_final_v1'|undefined;
 if(reason==='explore_shape'){flow='explore_final_v1';proposed={PRIVATE_FIELD_CANARY:'PRIVATE_VALUE_CANARY'};}
 if(reason==='proposal_shape')proposed={...value,PRIVATE_FIELD_CANARY:'PRIVATE_VALUE_CANARY'};
 if(reason==='missing_head')current.sourceProvenance!.headSha='';
 if(reason==='missing_base')current.sourceProvenance!.baseSha='';
 if(reason==='clause_limit')value.goals.push({...value.goals[0],clauses:Array.from({length:32},(_,i)=>({...value.goals[0].clauses[0],expectedObservable:'PRIVATE_TEXT_CANARY '+i}))});
 let original:unknown;try{compilePurposeSpec(current,proposed,flow);}catch(error){original=error;}
 expect(original).toBeInstanceOf(Error);expect((original as Error).constructor).toBe(Error);
 expect((original as Error).message).toBe('purpose_spec_invalid');expect((original as Error).cause).toBeUndefined();
 annotatePurposeFailure(original,{stage:'purpose',phase:'validation'});
 const wrapped=new Error('PRIVATE_WRAPPER_CANARY',{cause:original});expect(wrapped.cause).toBe(original);
 expect(purposeFailureDiagnostic(wrapped)).toMatchObject({stage:'purpose',phase:'validation',code:'purpose_spec_invalid',specFailure:reason});
 const warn=vi.spyOn(console,'warn').mockImplementation(()=>{});
 try{logPurposeFailure(wrapped);expect(JSON.stringify(warn.mock.calls)).not.toMatch(/CANARY|sourceRefs|headSha|baseSha|Preserve/);}finally{warn.mockRestore();}
});
it('keeps valid legacy/explore compilation and distinct source/duplicate failures unchanged',()=>{
 const value=proposal(),before=structuredClone(value),spec=compilePurposeSpec(input,value);
 const explore=compilePurposeSpec(input,{goals:value.goals.map(g=>({clauses:g.clauses})),ambiguities:[]},'explore_final_v1');
 expect(explore).toEqual({...spec,unprocessedSourceRefs:value.contextRefs});expect(value).toEqual(before);
 for(const kind of ['source','duplicate']){
  const invalid=structuredClone(value);
  if(kind==='source')invalid.goals[0].clauses[0].sourceRefs=['PRIVATE_REFERENCE_CANARY'];
  else invalid.goals[0].clauses.push({...invalid.goals[0].clauses[0]});
  let error:unknown;try{compilePurposeSpec(input,invalid);}catch(e){error=e;}
  expect((error as Error).message).toBe(kind==='source'?'purpose_source_closure':'purpose_duplicate_clause');
  expect(purposeFailureDiagnostic(error)).not.toHaveProperty('specFailure');
 }
});
