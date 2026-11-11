import {createHash} from 'node:crypto';
import {renderToStaticMarkup} from 'react-dom/server';
import {expect,it,vi} from 'vitest';
import {ReportTopSummary} from '../components/ReportTopSummary';
import {reportCopy} from '../components/report-copy';
import type {PurposeReview} from './purpose-contract';
import {attachReaderWriting,createPurposeReaderWriter,freezeReaderAnalysis,prepareWriter,projectWriter} from './purpose-reader-writing';
import {isPurposeReview} from './purpose-summary';
import {formatPurposeReview} from './shared-report-copy';
import {selectedReportToText} from './dashboard-report-export';
import {withPaidAnalysis} from './paid-budget';
import {writerComparisonCases} from '../../scripts/purpose-writer-comparison-fixtures';

// Authored source-facts regression, not a stored report or a model-quality result.
// PR45: missing/unlisted -> 415 even with attachValidation; matching/no-list
// -> ordinary validation (400), except attachValidation retains the error and proceeds (200).
const id=(prefix:string,n:string)=>prefix+'_'+n.repeat(24);
const head='a'.repeat(40),base='b'.repeat(40);
const [after,before,source,test]=['1','2','3','4'].map(n=>id('pe',n));
function fixture(locale:'en'|'ko'):PurposeReview {
 const c=structuredClone(writerComparisonCases()[0].analysis.clauses[0]);
 c.purpose='Reject unsupported request formats; preserve existing body validation.';
 c.changeSummary={text:'Request-format fixture',evidenceRefs:[source]};
 c.intentMembers=[{clauseId:id('pc','9'),purpose:c.purpose,conditions:['When an allowed-format list is configured.'],exceptions:['attachValidation does not bypass format rejection.']}];
 c.changeDescriptions=[
  {text:'An unlisted format returns 415 before validation and the handler.',evidenceRefs:[after]},
  {text:'A missing format returns 415 before validation and the handler.',evidenceRefs:[after]},
  {text:'attachValidation cannot bypass the format rejection.',evidenceRefs:[after]},
  {text:'For matching formats, validation errors normally return 400.',evidenceRefs:[after]},
  {text:'With attachValidation enabled, validation errors proceed with 200 and remain available to the handler.',evidenceRefs:[after]},
  {text:'Without an allowed-format list, the previous validation behavior remains unchanged.',evidenceRefs:[after,before]},
  {text:'This is a standalone fixture, not an upstream patch.',evidenceRefs:[source]}
 ];
 c.evidenceNotes=[
  {kind:'mechanism',explainsPointIndexes:[0,1,2],text:'The format rejection is evaluated before route.validateBody and handler dispatch.',evidenceRefs:[after]},
  {kind:'mechanism',explainsPointIndexes:[3,4,5],text:'The previous validation branch returns 400 unless attachValidation allows processing with the error retained.',evidenceRefs:[after,before]},
  {kind:'test',explainsPointIndexes:[0,1,2,3,4,5],text:'Static assertions cover missing, unlisted, matching, attached-error and plain-body branches; they are not execution receipts.',evidenceRefs:[test]}
 ];
 c.testDescriptions=[{text:'The before fixture has no media-type gate; static assertions compare the two fixtures.',evidenceRefs:[before,test]}];
 c.scopeNotes=[{text:'Only the independent fixture changes; original application code is unchanged.',evidenceRefs:[source]}];
 c.evidenceRefs=[after,before,source,test];c.counterEvidenceRefs=[];
 return {version:1,flow:'explore_final_v1',locale,headSha:head,baseSha:base,clauses:[c],references:[
  {id:after,path:'fixture/after.js',side:'head',revision:head,startLine:1,endLine:7},
  {id:before,path:'fixture/before.js',side:'base',revision:base,startLine:1,endLine:6},
  {id:source,path:'fixture/SOURCE.md',side:'head',revision:head,startLine:1,endLine:13},
  {id:test,path:'fixture/case.test.js',side:'head',revision:head,startLine:1,endLine:28}
 ]};
}
function authoredSummary(review:PurposeReview) {
 const ko=review.locale==='ko';
 return {status:'ok',units:[{clauseId:review.clauses[0].clauseId,
  title:{text:ko?'허용하지 않은 요청 형식을 먼저 거절하는 재현 예제':'A standalone example rejecting unsupported formats first',from:['summary:0']},
  changes:[
   {text:ko?'허용 형식 목록이 있으면 형식 누락과 목록 밖 요청은 검증·핸들러 전에 415로 거절합니다. attachValidation을 켜도 같습니다.':'With an allowed-format list, missing or unlisted formats return 415 before validation or the handler, even with attachValidation.',from:['change:0','change:1','change:2','note:0']},
   {text:ko?'허용된 형식과 목록 없는 요청은 기존 검증을 유지합니다. 정상이면 200, 검증 오류는 보통 400이지만 attachValidation을 켜면 오류를 남기고 200으로 처리합니다.':'Matching formats and requests without a list keep existing validation: valid input proceeds with 200; errors return 400 unless attachValidation allows 200 while retaining the error.',from:['change:3','change:4','change:5','note:1']}
  ],essentials:[]}]};
}
const usage={input:30,output:20,total:50,reasoning:10,cachedInput:null};
function attached(review:PurposeReview) {
 const presentation=projectWriter(freezeReaderAnalysis(review),authoredSummary(review));
 if(presentation.status!=='ok')throw new Error('fixture');
 return attachReaderWriting(review,{presentation,usage,wallMs:1},2);
}

it('transmits explicit note-to-change edges once, preserving original statement addresses, refs and analysis hash',()=>{
 const original=fixture('ko'),json=JSON.stringify(original),f=freezeReaderAnalysis(original);
 expect(f.hash).toBe(createHash('sha256').update(json).digest('hex'));
 expect(f.analysis).toEqual(original);expect(JSON.stringify(original)).toBe(json);
 const c=original.clauses[0],statements=f.view.units[0].statements;
 const expected=[['change',c.changeDescriptions],['test',c.testDescriptions],['note',c.evidenceNotes!],['scope',c.scopeNotes!],['summary',[c.changeSummary!]]] as const;
 expect(statements.map(({address,text})=>({address,text}))).toEqual(expected.flatMap(([prefix,items])=>items.map((d,i)=>({address:prefix+':'+i,text:d.text}))));
 for(const [prefix,items] of expected)items.forEach((d,i)=>expect(f.tables[c.clauseId][prefix+':'+i]).toEqual(d.evidenceRefs));
 c.evidenceNotes!.forEach((note,i)=>{
  expect(statements.find(s=>s.address==='note:'+i)).toHaveProperty('explains',note.explainsPointIndexes.map(n=>'change:'+n));
  expect(statements.filter(s=>s.text===note.text)).toHaveLength(1);
 });
 expect(Object.isFrozen(statements.find(s=>s.address==='note:0'))).toBe(true);
 expect(prepareWriter(f,new AbortController().signal).bodyJson).not.toContain('fixture/after.js');
});

it('actual adapter sends the linked packet in one call; attachment preserves all original analysis and exact union refs',async()=>{
 const original=fixture('ko'),fetchFn=vi.fn(async(_url:unknown,init:any)=>{
  const packet=JSON.parse(JSON.parse(init.body).input[1].content);
  expect(packet.units[0].statements.find((s:any)=>s.address==='note:1').explains).toEqual(['change:3','change:4','change:5']);
  return Response.json({model:'deepseek-flash',status:'completed',usage:{input_tokens:30,output_tokens:20,total_tokens:50,output_tokens_details:{reasoning_tokens:10}},output:[{type:'message',content:[{type:'output_text',text:JSON.stringify(authoredSummary(original))}]}]});
 });
 const result=await withPaidAnalysis('summary-regression',()=>createPurposeReaderWriter({apiKey:'mock',fetchFn:fetchFn as any})(original,new AbortController().signal));
 expect(fetchFn).toHaveBeenCalledTimes(1);
 const saved=attachReaderWriting(original,result,result.wallMs+1),roundTrip=JSON.parse(JSON.stringify(saved));
 expect(isPurposeReview(roundTrip)).toBe(true);
 expect(saved.clauses[0].readerPresentation?.changes.map(b=>b.evidenceRefs)).toEqual([[after],[after,before]]);
 expect(saved.clauses[0].readerPresentation?.essentials).toEqual([]);
 const {readerWriting,...rest}=structuredClone(saved);rest.clauses.forEach(c=>delete c.readerPresentation);
 expect(rest).toEqual(original);expect(readerWriting?.output).toBe(20);
 expect(JSON.stringify(saved)).not.toContain('"explains":');
});

it.each(['ko','en'] as const)('keeps a legacy per-unit writer report readable in %s: saved change title in the table, writer title and authored blocks then original analysis in the row, same order in Copy/Markdown',locale=>{
 const original=fixture(locale),saved=attached(original),t=reportCopy(locale),c=saved.clauses[0],blocks=c.readerPresentation!.changes;
 const report:any={requirements:[],testing:{ciStatus:'unknown',lintStatus:'unknown',typecheckStatus:'unknown'},purposeReview:saved};
 const html=renderToStaticMarkup(<ReportTopSummary report={report}/>),row=html.match(/<tr class="report-purpose-row-detail"[\s\S]*?<\/tr>/)![0],first=html.replace(row,'');
 expect(first).toContain(c.changeSummary!.text);expect(first).not.toContain(c.readerPresentation!.title!.text);expect(row).toContain(c.readerPresentation!.title!.text);expect(first).toContain(c.purpose);expect(first).toContain(t.noChecks);
 expect(row.indexOf(blocks[0].text)).toBeLessThan(row.indexOf(blocks[1].text));expect(row).toContain('after.js:1-7');expect(row).toContain('before.js:1-6');
 for(const b of blocks)expect(first).not.toContain(b.text);
 const analysis=row.indexOf(t.analysisDetails);expect(analysis).toBeGreaterThan(row.indexOf(blocks[1].text));
 for(const d of [...original.clauses[0].changeDescriptions,...original.clauses[0].testDescriptions,...original.clauses[0].evidenceNotes!,...original.clauses[0].scopeNotes!]){
  expect(first).not.toContain(d.text);expect(row.slice(analysis)).toContain(d.text);
 }
 for(const format of ['text','markdown'] as const){
  const main=formatPurposeReview(saved,{part:'main',format}),body=formatPurposeReview(saved,{part:'details',format});
  expect(main).toContain(c.changeSummary!.text.replace(/[\\`*_{}[\]<>#!|]/g,format==='markdown'?'\\$&':'$&'));expect(body.indexOf(blocks[0].text)).toBeLessThan(body.indexOf(blocks[1].text));
  const full=selectedReportToText({report,pullRequestNumber:45,headSha:head} as any,'',format);
  expect(full.indexOf(t.executionRecords)).toBeLessThan(full.indexOf(blocks[0].text));expect(full.indexOf(blocks[1].text)).toBeLessThan(full.indexOf(t.analysisDetails));
  for(const d of [...c.changeDescriptions,...c.testDescriptions,...c.evidenceNotes!,...c.scopeNotes!])expect(full).toContain(d.text);
 }
 expect(original.clauses[0]).not.toHaveProperty('readerPresentation');
});

it.each(writerComparisonCases())('preserves $id qualifiers, independent units, unknown/counter facts and source ownership',sample=>{
 const original=structuredClone(sample.analysis),f=freezeReaderAnalysis(original),prepared=JSON.parse(prepareWriter(f,new AbortController().signal).bodyJson);
 expect(JSON.parse(prepared.input[1].content)).toEqual(f.view);
 const output={status:'ok',units:f.view.units.map(u=>({clauseId:u.clauseId,title:null,changes:[{text:u.statements[0].text,from:[u.statements[0].address,'note:0']}],essentials:[]}))};
 const projected=projectWriter(f,output);expect(projected.status).toBe('ok');if(projected.status!=='ok')return;
 const saved=attachReaderWriting(original,{presentation:projected,usage,wallMs:1},2);
 saved.clauses.forEach((c,i)=>{const {readerPresentation,...rest}=c;expect(rest).toEqual(original.clauses[i]);expect(readerPresentation?.changes[0].evidenceRefs).toEqual([...new Set([...original.clauses[i].changeDescriptions[0].evidenceRefs,...original.clauses[i].evidenceNotes![0].evidenceRefs])]);});
 expect(projected.semanticVerification).toBe('human_review_required');
});

it('does not invent note links for legacy/test-only/location-only reports or accept invalid source relations',()=>{
 const review=fixture('en'),c=review.clauses[0];delete c.evidenceNotes;delete c.intentMembers;delete c.scopeNotes;delete c.changeSummary;delete review.locale;
 c.changeDescriptions=[];c.conditions=['Only for this fixture.'];c.exceptions=['Do not claim execution.'];
 const location=structuredClone(c);location.clauseId=id('pc','8');location.testDescriptions=[];location.implementation='unknown';review.clauses.push(location);
 const f=freezeReaderAnalysis(review);expect(f.view.locale).toBe('en');expect(f.view.units).toHaveLength(1);
 expect(f.view.units[0].statements.map(s=>s.address)).toEqual(['test:0']);expect(f.view.units[0].statements[0]).not.toHaveProperty('explains');
 expect(f.analysis).toEqual(review);
 const invalid=fixture('ko');invalid.clauses[0].evidenceNotes![0].explainsPointIndexes=[7];expect(()=>freezeReaderAnalysis(invalid)).toThrow('comparison_analysis_invalid');
 invalid.clauses[0].evidenceNotes![0].explainsPointIndexes=[0];invalid.clauses[0].evidenceNotes![0].evidenceRefs=[id('pe','9')];expect(()=>freezeReaderAnalysis(invalid)).toThrow('comparison_analysis_invalid');
});
