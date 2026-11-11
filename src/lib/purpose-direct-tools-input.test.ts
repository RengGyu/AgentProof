import {expect,it} from 'vitest';
import Ajv from 'ajv';
import {directReportInput,directReportNextSchema,directSourceToolsView,parseDirectReportNext,type DirectReportPacket,type DirectReadProtocol} from './purpose-direct-report';
import {purposeContentHash,purposeHash} from './purpose-contract';
const head='a'.repeat(40),base='b'.repeat(40),evidenceId='pe_'+'c'.repeat(24),fileId=(n:number)=>'lf_'+n.toString(16).padStart(24,'0'),occId=(n:number)=>'lo_'+n.toString(16).padStart(24,'0');
function packet():DirectReportPacket {const content='return result;';return {reportLanguage:'en',sources:{sourceBundleHash:purposeHash('author'),headSha:head,baseSha:base,complete:true,spans:[{id:'gpsp_body',sourceUnitId:'body',kind:'pr_body',authority:'author_claim',text:'Return the configured result.',start:0,end:29,textHash:purposeContentHash('Return the configured result.'),canonicalAliases:[]}]},evidence:[{id:evidenceId,path:'source.ts',side:'head',revision:head,startLine:1,endLine:1,content,rawHash:purposeContentHash(content),contentHash:purposeContentHash(content),repositoryHash:purposeHash('repo'),collection:'exact_blob',completeness:'complete_interval',clauseIds:[]}]};}
function protocol():DirectReadProtocol {
 const files=[0,1].map(i=>({id:fileId(i),path:i?'other.ts':'source.ts',side:'head' as const,revision:head,size:100,origin:'changed' as const,blobSha:head,mode:'100644' as const}));
 const occurrences=[0,0,1,0].map((file,n)=>({id:occId(n),fileId:fileId(file),name:n?'名':'zero',position:n,startLine:n+1,endLine:n+1,declaration:n!==0}));
 return {readsRemaining:2,tools:{files,occurrences,links:[{fromFileId:fileId(0),targetId:fileId(1)}]},results:[{requestId:'dr_previous',resolution:'literal_only',hits:[{fileId:fileId(0),startLine:1,endLine:1}]}]};
}
it('roundtrips all occurrence IDs, names, positions, ranges, false/zero values and interleaved file ownership without reordering',()=>{
 const p=protocol(),before=JSON.stringify(p),wire=JSON.parse(JSON.stringify(directSourceToolsView(p)));
 expect(wire.occurrences.groups.map((g:any)=>g.fileId)).toEqual([fileId(0),fileId(1),fileId(0)]);
 const restored=wire.occurrences.groups.flatMap((g:any)=>g.rows.map((row:any[])=>({fileId:g.fileId,...Object.fromEntries(wire.occurrences.columns.map((key:string,i:number)=>[key,row[i]]))})));
 expect(restored).toEqual(p.tools.occurrences);expect(restored[0].position).toBe(0);expect(restored[0].declaration).toBe(false);expect(restored[1].name).toBe('名');
 expect(wire.links).toEqual(p.tools.links);expect(wire.results).toEqual(p.results);expect(wire.readsRemaining).toBe(2);
 expect(wire.files).toEqual(p.tools.files.map(({blobSha:_,mode:__,...f})=>f));expect(JSON.stringify(p)).toBe(before);
});
it('changes only the metadata representation, preserving author/evidence/coverage, original source IDs and every allowed action',()=>{
 const p=packet(),tools=protocol(),plain=JSON.parse(directReportInput(p)[1].content),sent=JSON.parse(directReportInput(p,tools)[1].content),{sourceTools,...unchanged}=sent;
 expect(unchanged).toEqual(plain);expect(sourceTools.files.map((f:any)=>f.id)).toEqual(tools.tools.files.map(f=>f.id));
 const validate=new Ajv().compile(directReportNextSchema(p,tools));
 const invoke=(action:unknown)=>({next:{kind:'read',sourceRefs:['gpsp_body'],actions:[action]}});
 for(const file of tools.tools.files)for(const action of [{kind:'inspect',targetId:file.id,startLine:1,endLine:2},{kind:'searchText',targetId:file.id,literal:'result'}]){
  expect(validate(invoke(action))).toBe(true);expect(parseDirectReportNext(invoke(action),p,tools)).toEqual(invoke(action).next);
 }
 for(const occurrence of tools.tools.occurrences){const action={kind:'definition',targetId:occurrence.id};expect(validate(invoke(action))).toBe(true);expect(parseDirectReportNext(invoke(action),p,tools)).toEqual(invoke(action).next);}
 for(const action of [{kind:'inspect',targetId:fileId(99),startLine:1,endLine:1},{kind:'definition',targetId:occId(99)},{kind:'definition',targetId:fileId(0)},{kind:'searchText',targetId:occId(0),literal:'result'},{kind:'inspect',targetId:'file:0',startLine:1,endLine:1}]){
  expect(validate(invoke(action))).toBe(false);expect(()=>parseDirectReportNext(invoke(action),p,tools)).toThrow('purpose_direct_protocol');
 }
});
it('deduplicates repeated field names and file ownership without dropping any of a full 128-occurrence file',()=>{
 const p=protocol(),first=p.tools.occurrences[0];p.tools.occurrences=Array.from({length:128},(_,i)=>({...first,id:occId(i),position:i,name:'name'+i,startLine:i+1,endLine:i+1}));
 const view=directSourceToolsView(p),encoded=JSON.stringify(view.occurrences),original=JSON.stringify(p.tools.occurrences);
 expect(view.occurrences.groups).toHaveLength(1);expect(view.occurrences.groups[0].rows).toHaveLength(128);
 expect(encoded.split(fileId(0)).length-1).toBe(1);expect(encoded.split('startLine').length-1).toBe(1);expect(Buffer.byteLength(encoded)).toBeLessThan(Buffer.byteLength(original));
 expect(view.occurrences.groups[0].rows.map(row=>row[0])).toEqual(p.tools.occurrences.map(o=>o.id));
 const schema=new Ajv().compile(directReportNextSchema(packet(),p));
 for(const occurrence of p.tools.occurrences)expect(schema({next:{kind:'read',sourceRefs:['gpsp_body'],actions:[{kind:'definition',targetId:occurrence.id}]}})).toBe(true);
});
