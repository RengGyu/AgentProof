import {it,expect} from 'vitest';
import {purposeProviderInput,purposeRequestSchema} from './purpose-provider';
import {prepareDeepSeekPurposeRequest,DEEPSEEK_PURPOSE_PROFILE} from './purpose-provider-deepseek';
import {buildPurposeSources,compilePurposeSpec} from './purpose-spec';
const head='a'.repeat(40),base='b'.repeat(40);
const freeze=<T,>(v:T):T=>{if(v&&typeof v==='object'){Object.values(v).forEach(freeze);Object.freeze(v);}return v;};
const sent=(q:any)=>JSON.parse(String(purposeProviderInput(q)[1].content));
const h={id:'ph_1',path:'new.js',previousPath:'old.js',before:{startLine:2,endLine:3},after:{startLine:2,endLine:4},complete:true,patch:'@@ -2,2 +2,3 @@\n context\n-old\n+new\n+extra',targets:[{id:'lf_h',side:'head',revision:head},{id:'lf_b',side:'base',revision:base}]};
const files=[{id:'lf_h',path:'new.js',side:'head',revision:head},{id:'lf_b',path:'old.js',side:'base',revision:base}];
const request=(extra:any={})=>freeze({stage:'locate',flow:'explore_final_v1',localization:{initial:{changed:files},diff:{beforeCoordinatesVerified:true,comparison:{headSha:head,diffBaseSha:base,baseRefSha:base},files:[{path:'new.js',previousPath:'old.js',state:'provided'},{path:'binary.dat',previousPath:'binary.dat',state:'unavailable'}],hunks:[h]},selectionSources:[],...extra}});
it('sends every hunk/file position from round zero, obtaining uncopied source through exact exposed revision targets',()=>{
 const q=request(),original=JSON.stringify(q),view=sent(q).localization;
 expect(view.diff.files).toEqual(q.localization.diff.files);expect(view.diff.comparison).toEqual(q.localization.diff.comparison);
 expect(view.diff.hunks[0]).toEqual({...h,patch:undefined,patchOmitted:'inspect_source',removedLines:[[3,3]],addedLines:[[3,4]]});
 expect(view.diff.hunks[0]).not.toHaveProperty('patch');expect(view.initial.changed).toEqual(files);
 for(const target of view.diff.hunks[0].targets)expect(view.initial.changed).toContainEqual({...target,path:target.side==='head'?'new.js':'old.js'});
 expect(JSON.stringify(q)).toBe(original);expect(q.localization.diff.hunks[0].patch).toBe(h.patch);
 const body=JSON.parse(prepareDeepSeekPurposeRequest(q as any,DEEPSEEK_PURPOSE_PROFILE,new AbortController().signal).bodyJson);
 expect(JSON.parse(body.input[1].content).localization).toEqual(view);expect(body.max_output_tokens).toBe(32768);
});
it('selects addition, deletion and incomplete source ranges without inventing changed lines; inaccessible or unverified targets retain the original patch',()=>{
 const add={...h,before:null,targets:[h.targets[0]]},del={...h,after:null,targets:[h.targets[1]]};
 for(const x of [add,del,{...h,complete:false}]){
  const view=sent(request({diff:{...request().localization.diff,hunks:[x]}})).localization.diff.hunks[0];expect(view.patchOmitted).toBe('inspect_source');expect(view.before).toEqual(x.before);expect(view.after).toEqual(x.after);
  if(!x.complete){expect(view).not.toHaveProperty('addedLines');expect(view).not.toHaveProperty('removedLines');}
 }
 for(const override of [{initial:{changed:files.slice(0,1)}},{initial:{changed:[files[0],{...files[1],revision:'c'.repeat(40)}]}},{initial:{changed:[files[0],{...files[1],path:'other.js'}]}},{diff:{...request().localization.diff,beforeCoordinatesVerified:false}}]){
  expect(sent(request(override)).localization.diff.hunks[0].patch).toBe(h.patch);
 }
 expect(sent({...request(),flow:undefined}).localization.diff.hunks[0].patch).toBe(h.patch);
 expect(sent({...request(),stage:'assess'}).localization.diff.hunks[0].patch).toBe(h.patch);
});
it('normalizes document metadata once while preserving exact span IDs, text, offsets and server-owned authority/aliases for en/ko',()=>{
 for(const taskSource of ['provided','issue'])for(const locale of ['en','ko']){
  const input:any={title:'Keep pending work',description:'Keep pending work.\n\nDo not discard queued work.',taskText:'Preserve queued work unless cancelled.',taskSource,changedFiles:[],checks:[],sourceProvenance:{origin:'github_snapshot',headSha:head,baseSha:base}};
  const sources=buildPurposeSources(input),q=freeze({stage:'purpose',flow:'explore_final_v1',reportLanguage:locale,sources}),original=JSON.stringify(q),v=sent(q).sources;
  expect(v).not.toHaveProperty('spans');expect(v.documents.length).toBeLessThan(sources.spans.length);
  const restored=v.documents.flatMap(({sourceUnitId,kind,authority,spans}:any)=>spans.map((s:any)=>({...s,sourceUnitId,kind,authority})));
  expect(restored).toEqual(sources.spans.map(({id,text,start,end,sourceUnitId,kind,authority})=>({id,text,start,end,sourceUnitId,kind,authority})));
  expect(v.documents.every((d:any)=>d.spans.every((s:any)=>!('kind' in s)&&!('authority' in s)&&!('sourceUnitId' in s)&&!('textHash' in s)&&!('canonicalAliases' in s)))).toBe(true);
  expect(JSON.stringify(q)).toBe(original);const ref=sources.spans.find(s=>s.kind===(taskSource==='issue'?'linked_issue':'provided_requirement'))!.id;
  const spec=compilePurposeSpec(input,{goals:[{clauses:[{sourceRefs:[ref],expectedObservable:'Preserve queued work unless cancelled.',conditions:[],exceptions:['unless cancelled'],obligation:'required',evidenceNeed:'behavioral'}]}],ambiguities:[]},'explore_final_v1');
  expect(spec.goals[0].authority).toBe('authoritative');expect(spec.goals[0].clauses[0].sourceRefs).toEqual([ref]);expect(spec.goals[0].clauses[0].exceptions).toEqual(['unless cancelled']);
  expect(JSON.stringify(purposeRequestSchema(q as any))).toContain(ref);
  const finalInstructions=String(purposeProviderInput({...q,stage:'assess',finalFormat:'purpose_units_v2'} as any)[0].content);expect(finalInstructions).toContain('Cite only evidence[].id');expect(finalInstructions).toContain('When a sourceRefs field requests author spans');expect(finalInstructions).not.toContain('cite span.id');
 }
});
it('does not merge differing authority/kind under the same document key or change author text',()=>{
 const sources={spans:[{id:'ps_a',sourceUnitId:'doc',kind:'pr_body',authority:'author_claim',text:'Keep this exactly',start:0,end:17},{id:'ps_b',sourceUnitId:'doc',kind:'provided_requirement',authority:'authoritative',text:'Except cancelled',start:18,end:34}]};
 const v=sent({stage:'purpose',sources}).sources;expect(v.documents).toHaveLength(2);expect(v.documents.map((d:any)=>[d.kind,d.authority,d.spans[0].id,d.spans[0].text])).toEqual([['pr_body','author_claim','ps_a','Keep this exactly'],['provided_requirement','authoritative','ps_b','Except cancelled']]);
});
