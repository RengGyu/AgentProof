import {it,expect,vi} from 'vitest';
import type {PurposeReview} from './purpose-contract';
import {attachReaderWriting,createPurposeReaderWriter,freezeReaderAnalysis,prepareLunaReaderRequest,prepareWriter,projectRowsWriter,readerWriterRejection,rowsInstructions} from './purpose-reader-writing';
import Ajv from 'ajv';
import {isPurposeReview} from './purpose-summary';
import {withPaidAnalysis} from './paid-budget';
import {createVerifiedAuthenticity,verifyVerifiedAuthenticity} from './report-authenticity';
// Authored two-purpose analysis (synthetic); mock rows are structural fixtures, not model-quality results.
const id=(p:string,n:string)=>p+'_'+n.repeat(24),head='a'.repeat(40),base='b'.repeat(40);
const [r1,r2,r3]=['1','2','3'].map(n=>id('pe',n)),A=id('pc','a'),B=id('pc','b'),C=id('pc','c');
function analysis(locale:'ko'|'en'='en'):PurposeReview{return {version:1,flow:'explore_final_v1',locale,headSha:head,baseSha:base,clauses:[
 {clauseId:A,goalId:id('pg','a'),purpose:'Reject unsupported formats',intentMembers:[{clauseId:id('pc','d'),purpose:'Reject unsupported formats',conditions:['When a list is configured.'],exceptions:[]}],implementation:'supports',changeSummary:{text:'Format gate',evidenceRefs:[r1]},changeDescriptions:[{text:'Unlisted formats return 415 before validation.',evidenceRefs:[r1]}],testDescriptions:[],evidenceRefs:[r1],counterEvidenceRefs:[]},
 {clauseId:B,goalId:id('pg','b'),purpose:'Speed up parsing',intentMembers:[{clauseId:id('pc','e'),purpose:'Speed up parsing',conditions:[],exceptions:[]}],implementation:'unknown',changeDescriptions:[{text:'A parser cache is added.',evidenceRefs:[r2]}],testDescriptions:[],scopeNotes:[{text:'No timing data is in the selected source.',evidenceRefs:[r3]}],evidenceRefs:[r2],counterEvidenceRefs:[]},
 {clauseId:C,goalId:id('pg','c'),purpose:'Background note',implementation:'unknown',changeDescriptions:[],testDescriptions:[],evidenceRefs:[r3],counterEvidenceRefs:[]}],
 references:[{id:r1,path:'src/a.ts',side:'head',revision:head,startLine:1,endLine:4},{id:r2,path:'src/b.ts',side:'head',revision:head,startLine:2,endLine:6},{id:r3,path:'docs/c.md',side:'head',revision:head,startLine:1,endLine:2}]};}
const wire=()=>({status:'ok',rows:[{clauseId:A,result:{text:'With a format list, unlisted formats now get 415 before validation.',from:['change:0']},conditions:[],details:[]},{clauseId:B,result:{text:'A parser cache is added.',from:['change:0']},conditions:[{text:'The claimed speed-up is not shown in the selected source.',from:['scope:0']}],details:[]}]});
const usage={input:30,output:20,total:50,reasoning:10,cachedInput:null};
const rowsOf=(a:PurposeReview,v:unknown=wire())=>{const p=projectRowsWriter(freezeReaderAnalysis(a),v);if(p.status!=='ok')throw new Error('fixture');return attachReaderWriting(a,{presentation:p,usage,wallMs:1},2);};

it('asks for exactly one row per interpreted purpose, with result, conditions and details each bound to its own addresses and the same limits as the other formats',()=>{
 const f=freezeReaderAnalysis(analysis()),s=new AbortController().signal,rows=JSON.parse(prepareWriter(f,s,'rows').bodyJson),summary=JSON.parse(prepareWriter(f,s,'summary').bodyJson);
 for(const k of ['model','reasoning','max_output_tokens','store','stream'])expect(rows[k]).toEqual(summary[k]);
 expect(rows.text.format.name).toBe('reader_rows_v2');const list=rows.text.format.schema.anyOf[0].properties.rows;
 expect([list.minItems,list.maxItems]).toEqual([2,2]);
 expect(list.items.anyOf.map((o:any)=>[o.properties.clauseId.enum,o.properties.result.properties.from.items.enum,o.properties.conditions.items.properties.from.items.enum,o.properties.conditions.maxItems,o.properties.details.maxItems])).toEqual([[[A],['change:0'],['change:0'],2,1],[[B],['change:0'],['change:0','scope:0'],2,1]]);
 for(const locale of ['ko','en'] as const){const request=JSON.parse(prepareWriter(freezeReaderAnalysis(analysis(locale)),s,'rows').bodyJson);expect(request.input[0].content).toBe(rowsInstructions[locale]);}
});
it('a core row may omit supporting prose without discarding it from the original analysis or borrowing its refs',()=>{
 const original=analysis();original.clauses[0].changeDescriptions.push({text:'The test submits an unlisted format and checks the rejection.',evidenceRefs:[r3]});
 original.clauses[0].evidenceNotes=[{kind:'mechanism',text:'The implementation checks list membership before continuing.',evidenceRefs:[r1],explainsPointIndexes:[0]}];
 const before=JSON.stringify(original),f=freezeReaderAnalysis(original),saved=rowsOf(original);
 expect(f.view.units[0].statements.map(s=>s.address)).toEqual(['change:0','change:1','note:0','summary:0']);
 expect(saved.clauses[0].readerRow).toMatchObject({change:{from:['change:0'],evidenceRefs:[r1]},notes:[]});
 expect(saved.clauses[0].changeDescriptions).toEqual(original.clauses[0].changeDescriptions);
 expect(saved.clauses[0].evidenceNotes).toEqual(original.clauses[0].evidenceNotes);
 expect(saved.references).toEqual(original.references);expect(JSON.stringify(original)).toBe(before);
});
it('projects rows to their own purposes with server-derived refs and rejects missing, extra, duplicated, foreign or unsafe rows',()=>{
 const f=freezeReaderAnalysis(analysis()),p=projectRowsWriter(f,wire());
 expect(p).toMatchObject({status:'ok',rows:[{clauseId:A,change:{evidenceRefs:[r1]},notes:[]},{clauseId:B,change:{evidenceRefs:[r2]},notes:[{evidenceRefs:[r3]}]}]});
 expect(projectRowsWriter(f,{status:'cannot_write',reason:'analysis_ambiguous'}).status).toBe('cannot_write');
 const bad=[(v:any)=>v.rows.pop(),(v:any)=>v.rows.push({...v.rows[0]}),(v:any)=>v.rows[1].clauseId=A,(v:any)=>v.rows[0].clauseId=C,(v:any)=>v.rows[0].result.from=['scope:0'],(v:any)=>v.rows[1].result.from=['scope:0'],(v:any)=>v.rows[0].result.from=['summary:0'],(v:any)=>v.rows[0].conditions=[{text:'Title only.',from:['summary:0']}],
  (v:any)=>v.rows[0].result.from=[],(v:any)=>v.rows[1].conditions=Array.from({length:3},()=>({text:'x y',from:['change:0']})),(v:any)=>v.rows[1].details=Array.from({length:2},()=>({text:'x y',from:['change:0']})),(v:any)=>delete v.rows[1].details,
  (v:any)=>v.rows[0].result.text='api_key=fixture_secret_value',(v:any)=>v.rows[0].result.text='two\nlines',(v:any)=>v.rows[0].verdict='supports'];
 for(const mutate of bad){const v:any=wire();mutate(v);expect(()=>projectRowsWriter(f,v)).toThrow('comparison_writer_invalid');}
});
it.each(['ko','en'] as const)('stores %s row phrases without changing analysis, verdicts, conditions, refs or SHAs; signing and old reports still verify',(locale)=>{
 const original=analysis(locale),before=JSON.stringify(original),phrases=wire();
 // Hand-written row phrases exercise the storage contract, not generated language quality.
 phrases.rows[0].result.text=locale==='ko'?'형식 목록이 설정된 경우, 목록 밖 형식을 검증 전에 415로 거절':'Rejects unlisted formats with 415 before validation when a format list is configured.';
 phrases.rows[1].result.text=locale==='ko'?'파서 캐시 추가':'Adds a parser cache.';
 phrases.rows[1].conditions[0].text=locale==='ko'?'선택된 소스에서 속도 개선 여부는 미확인':'Claimed speed-up unconfirmed in the selected source.';
 const saved=rowsOf(original,phrases),round=JSON.parse(JSON.stringify(saved));
 expect(round.clauses[0].readerRow.change.text).toBe(phrases.rows[0].result.text);
 expect(round.clauses[1].implementation).toBe('unknown');
 expect(JSON.stringify(original)).toBe(before);expect(isPurposeReview(round)).toBe(true);
 expect(round.clauses.map((c:any)=>Boolean(c.readerRow))).toEqual([true,true,false]);expect(round.clauses[1].readerRow.notes[0].evidenceRefs).toEqual([r3]);
 const {readerWriting:_w,...rest}=structuredClone(round);rest.clauses.forEach((c:any)=>delete c.readerRow);expect(rest).toEqual(original);
 const secret='s'.repeat(40),env:any={purposeReview:saved};env.authenticity=createVerifiedAuthenticity(env,secret);expect(verifyVerifiedAuthenticity(env,secret)).toBe(true);
 const t=structuredClone(env);t.purposeReview.clauses[0].readerRow.change.text='Changed.';expect(verifyVerifiedAuthenticity(t,secret)).toBe(false);
 expect(isPurposeReview(analysis())).toBe(true);
});
it('stored rows must be complete, sit only on interpreted purposes, carry exactly their own refs and never sit beside the per-unit layer',()=>{
 const saved=rowsOf(analysis());
 const bad=[(v:any)=>delete v.clauses[1].readerRow,(v:any)=>v.clauses[2].readerRow=structuredClone(v.clauses[1].readerRow),(v:any)=>v.clauses[0].readerRow.change.evidenceRefs=[r1,r2],
  (v:any)=>v.clauses[0].readerRow.change.from=['scope:0'],(v:any)=>v.clauses[0].readerRow.notes=Array.from({length:4},()=>structuredClone(v.clauses[0].readerRow.change)),
  (v:any)=>v.clauses[0].readerRow.change.text='api_key=fixture_secret_value',(v:any)=>v.clauses[0].readerPresentation={version:1,title:null,changes:[{text:'x y',from:['change:0'],evidenceRefs:[r1]}],essentials:[]},
  (v:any)=>v.clauses[0].readerRow.version=2,(v:any)=>v.clauses[0].readerRow.extra=1];
 for(const mutate of bad){const v=structuredClone(saved);mutate(v);expect(isPurposeReview(v)).toBe(false);}
});
it('a rows writer call stores canonical prose from the frozen view once and keeps the default format',async()=>{
 const original=analysis(),expected=wire(),padded=wire();
 padded.rows[0].result.text='\t　'+expected.rows[0].result.text+'\n';
 padded.rows[1].conditions[0].text=' '+expected.rows[1].conditions[0].text+'　';
 const fetchFn=vi.fn(async(_u:any,init:any)=>{expect(JSON.parse(init.body).text.format.name).toBe('reader_rows_v2');return Response.json({model:'deepseek-flash',status:'completed',usage:{input_tokens:30,output_tokens:20,total_tokens:50,output_tokens_details:{reasoning_tokens:10}},output:[{type:'message',content:[{type:'output_text',text:JSON.stringify(padded)}]}]});});
 const result=await withPaidAnalysis('rows-test',()=>createPurposeReaderWriter({apiKey:'test',fetchFn:fetchFn as any,format:'rows'})(original,new AbortController().signal));
 const saved=attachReaderWriting(original,result,result.wallMs+1);expect(fetchFn).toHaveBeenCalledTimes(1);
 expect(saved.clauses[0].readerRow?.change.text).toBe(expected.rows[0].result.text);
 expect(saved.clauses[1].readerRow?.notes[0].text).toBe(expected.rows[1].conditions[0].text);
 expect(JSON.parse(prepareWriter(freezeReaderAnalysis(original),new AbortController().signal).bodyJson).text.format.name).toBe('reader_comparison_v1');
});

it('grounded rows send only exact selected reference lines under short source keys; anything else is refused and the default request is unchanged',()=>{
 const a=analysis(),f=freezeReaderAnalysis(a),sig=new AbortController().signal,src=a.references.map(r=>({...r,content:Array.from({length:r.endLine-r.startLine+1},(_,i)=>'line '+(r.startLine+i)).join('\n')}));
 const plain=prepareWriter(f,sig,'rows'),grounded=JSON.parse(prepareWriter(f,sig,'rows',{sources:src}).bodyJson),user=JSON.parse(grounded.input[1].content);
 expect(user.suppliedSource.map((x:any)=>[x.id,x.path,x.side,x.startLine,x.endLine])).toEqual(a.references.map((r,i)=>['s'+(i+1),r.path,r.side,r.startLine,r.endLine]));
 expect(user.suppliedSource[0].content).toBe(src[0].content);expect(grounded.input[1].content).not.toContain(head);expect(grounded.input[1].content).not.toContain(r1);
 expect(user.draftAnalysis.units[1].statements.map((x:any)=>[x.address,x.evidenceRefs])).toEqual([['change:0',['s2']],['scope:0',['s3']]]);
 expect(grounded.input[0].content).toContain('Statements are a draft and may be wrong');expect(JSON.parse(plain.bodyJson).input[0].content).not.toContain('suppliedSource');
 expect(JSON.parse(plain.bodyJson).input[1].content).not.toMatch(/evidenceRefs|src\/a\.ts/);expect(grounded.text.format.schema).toEqual(JSON.parse(plain.bodyJson).text.format.schema);
 const bad=[(x:any)=>x[0].revision=base,(x:any)=>x[0].endLine+=1,(x:any)=>x[0].content='one line',(x:any)=>x[0].id=id('pe','9'),(x:any)=>x.push({...x[0]}),(x:any)=>x[0].path='src/other.ts',(x:any)=>x.pop()];
 for(const mutate of bad){const x=structuredClone(src);mutate(x);expect(()=>prepareWriter(f,sig,'rows',{sources:x})).toThrow('purpose_writer_source_invalid');}
 expect(()=>prepareWriter(f,sig,'summary',{sources:src})).toThrow('purpose_writer_source_invalid');
 expect(JSON.parse(prepareLunaReaderRequest(f,sig,'rows',{sources:src}).countBody).input[1].content).toContain('suppliedSource');expect(JSON.stringify(a)).not.toContain('line 1');
});

it('outputs the transport schema accepts but the server refuses get a fixed reason with counts only; a repeated address is collapsed losslessly',()=>{
 const a=analysis(),before=JSON.stringify(a),f=freezeReaderAnalysis(a),luna=prepareLunaReaderRequest(f,new AbortController().signal,'rows'),transport=new Ajv().compile(luna.schema);
 const LONG='x'.repeat(601),cases:[string,(v:any)=>void,object][]=[
  ['schema',v=>v.rows[0].result.text=LONG,{keyword:'maxLength',field:'text',rows:2,maxTextChars:601}],
  ['schema',v=>v.rows[0].result.text='',{keyword:'minLength',field:'text'}],
  ['unsafe_text',v=>v.rows[1].conditions[0].text='two\nlines',{rows:2}],
  ['secret_pattern',v=>v.rows[0].result.text='api_key=fixture_secret_value',{}],
  ['row_coverage',v=>v.rows[1]={...v.rows[0]},{rows:2}]];
 for(const [reason,mutate,counts] of cases){const v:any=wire();mutate(v);expect(transport({result:v})).toBe(true);
  let error:unknown;try{projectRowsWriter(f,v);}catch(e){error=e;}const r=readerWriterRejection(error)!;expect(r).toMatchObject({reason,...counts});expect(JSON.stringify(r)).not.toMatch(/xxxx|leading|lines|fixture_secret/);}
 const dup:any=wire();dup.rows[0].result.from=['change:0','change:0'];dup.rows[1].conditions[0].from=['scope:0','scope:0','scope:0'];expect(transport({result:dup})).toBe(true);
 const p=projectRowsWriter(f,dup);expect(p.status).toBe('ok');if(p.status!=='ok')return;expect(p.normalized.duplicateAddresses).toBe(3);expect(p.rows[0].change.from).toEqual(['change:0']);expect(p.rows[1].notes[0].evidenceRefs).toEqual([r3]);
 expect(isPurposeReview(attachReaderWriting(a,{presentation:p,usage,wallMs:1},2))).toBe(true);expect(JSON.stringify(a)).toBe(before);
});

it.each(['ko','en'] as const)('gives result, conditions and details separate jobs in the rows task only (%s)',locale=>{
 const f=freezeReaderAnalysis(analysis(locale)),sig=new AbortController().signal;
 const body=JSON.parse(prepareWriter(f,sig,'rows').bodyJson),text=body.input[0].content;
 expect(text).toBe(rowsInstructions[locale]);for(const field of ['result:','conditions:','details:'])expect(text).toContain(field);
 expect(text).toContain(locale==='ko'?'별개의 핵심 결과를 보존':'preserve independent core outcomes');
 expect(text).toContain(locale==='ko'?'요청에 대한 실제 수정 결과':'actual change in answer to the request');
 expect(text).toContain(locale==='ko'?'자체가 요청된 변경이면 그것이 핵심 결과':'are themselves requested changes, they are core results');
 expect(text).toContain(locale==='ko'?'인용 자료가 보여 주는 한정만':'Use limits shown by the cited material');
 expect(text).toContain(locale==='ko'?'빠지면 거짓이 되는 조건·부정·수치':'needed for result to be true on its own');
 expect(text).toContain(locale==='ko'?'확인된 부분이나 정적 테스트가 단언하는 결과':'describe that part or what a static test asserts');
 expect(text).toContain(locale==='ko'?'미확인 범위는 이를 뒷받침하는 주소와 함께':'unconfirmed scope that changes the meaning, with the addresses');
 expect(text).toContain(locale==='ko'?'근거에 충실하게 쓸 수 없을 때만 cannot_write':'Return cannot_write only when a supplied unit cannot be written faithfully');

 for(const format of ['units','summary'] as const){const other=JSON.parse(prepareWriter(f,sig,format).bodyJson);expect(other.input[0].content).not.toContain('details:');expect(other.input[1].content).toBe(JSON.stringify(f.view));}
});

it('sends only what the rows task reads and keeps every condition, requirement, counterevidence link and real ref',()=>{
 const a=analysis(),sig=new AbortController().signal;
 a.clauses[0].scopeNotes=[{text:'Only when a list is configured.',evidenceRefs:[r2]}];a.clauses[1].counterEvidenceRefs=[r1];
 a.clauses[1].sourceAssessment={version:1,scope:'collected_source_at_snapshot',additionalRequirements:[{text:'Also bound the cache.',implementation:'unknown',evidenceRefs:[r2]}],excludedClaims:[{text:'Runtime speed needs execution.',reason:'execution'}]};
 const unused=id('pe','4');a.references.push({id:unused,path:'src/unused.ts',side:'base',revision:base,startLine:1,endLine:1});a.clauses[2].evidenceRefs=[unused];
 const f=freezeReaderAnalysis(a),before=JSON.stringify(a),src=a.references.map(r=>({...r,content:Array.from({length:r.endLine-r.startLine+1},(_,i)=>'line '+(r.startLine+i)).join('\n')}));
 const body=JSON.parse(prepareWriter(f,sig,'rows',{sources:src}).bodyJson),content=body.input[1].content,user=JSON.parse(content),[ua,ub]=user.draftAnalysis.units;
 // Trimmed: title statement, execution-scope notices, SHAs and lines no writable statement or link cites.
 expect(content).not.toMatch(/summary:0|Format gate|Runtime speed|sourceAssessment|src\/unused\.ts|"revision"/);expect(body.input[0].content).not.toContain('excludedClaims');
 // Kept: author conditions, an unrelated member's own purpose is never dropped, requirements, counterevidence and evidence links.
 expect(ua.intentQualifiers).toEqual([{conditions:['When a list is configured.'],exceptions:[]}]);expect(ub.intentQualifiers).toBeUndefined();
 expect(ub.additionalRequirements).toEqual([{text:'Also bound the cache.',implementation:'unknown',evidenceRefs:['s2']}]);expect(ub.counterEvidenceRefs).toEqual(['s1']);expect(body.input[0].content).toContain('additional requirement');
 expect(ua.statements.map((s:any)=>[s.address,s.evidenceRefs])).toEqual([['change:0',['s1']],['scope:0',['s2']]]);
 const member=structuredClone(a);member.clauses[0].intentMembers![0].purpose='Other author purpose';member.clauses[0].intentMembers![0].conditions=[];
 expect(JSON.parse(JSON.parse(prepareWriter(freezeReaderAnalysis(member),sig,'rows',{sources:src}).bodyJson).input[1].content).draftAnalysis.units[0].intentQualifiers).toEqual([{purpose:'Other author purpose',conditions:[],exceptions:[]}]);
 expect(JSON.stringify(a)).toBe(before);
});
it('stores conditions before details as notes with real server-derived refs, so nothing the model separated is lost',()=>{
 const a=analysis();a.clauses[1].evidenceNotes=[{kind:'mechanism',text:'The cache is keyed by file hash.',evidenceRefs:[r1],explainsPointIndexes:[0]}];
 const v:any=wire();v.rows[1].conditions.push({text:'Only applies to parsed files.',from:['change:0']});v.rows[1].details=[{text:'Keyed by file hash.',from:['note:0']}];
 const row=rowsOf(a,v).clauses[1].readerRow!;
 expect(row.change).toMatchObject({text:'A parser cache is added.',from:['change:0'],evidenceRefs:[r2]});
 expect(row.notes.map(n=>[n.text,n.from,n.evidenceRefs])).toEqual([['The claimed speed-up is not shown in the selected source.',['scope:0'],[r3]],['Only applies to parsed files.',['change:0'],[r2]],['Keyed by file hash.',['note:0'],[r1]]]);
});
