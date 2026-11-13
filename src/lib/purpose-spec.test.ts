import {expect,it,vi} from 'vitest';
import {buildPurposeSources,compilePurposeSpec} from './purpose-spec';
import {annotatePurposeFailure,logPurposeFailure,purposeFailureDiagnostic} from './purpose-failure';
import type {PullRequestInput} from './types';
import Ajv from 'ajv';
import {purposeRequestSchema,purposeWireSchema} from './purpose-provider';
import {normalizePurposeExploreWire,isPurposeExploreProposal,isPurposeProposal} from './purpose-contract';

const input:PullRequestInput={title:'Preserve work',description:'Keep pending work.',taskText:'',changedFiles:[],checks:[],logs:[],sourceProvenance:{version:1,origin:'github_snapshot',headSha:'a'.repeat(40),baseSha:'b'.repeat(40),evidenceCapturedAt:'2026-11-13T00:00:00Z',inputFingerprint:{version:1,algorithm:'sha256',value:'c'.repeat(64),coverage:'github_metadata'}}};
it.each([32,33])('preserves a server-derived parent union of %s valid refs through the actual explore contracts',union=>{
 const current={...input,description:Array.from({length:33},(_,i)=>`- Preserve independently specified behavior number ${i+1}.`).join('\n\n')};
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
 if(union===33)expect(()=>compilePurposeSpec(current,legacy)).toThrow('purpose_spec_invalid');
 const overflow=structuredClone(value);overflow.goals[0].clauses[0].sourceRefs=ids.slice(0,33);
 expect(isPurposeExploreProposal(overflow)).toBe(false);expect(()=>compilePurposeSpec(current,overflow,'explore_final_v1')).toThrow('purpose_spec_invalid');
 const unknown=structuredClone(value);unknown.goals[0].clauses[0].sourceRefs[0]='unknown_ref';
 expect(()=>compilePurposeSpec(current,unknown,'explore_final_v1')).toThrow('purpose_source_closure');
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
