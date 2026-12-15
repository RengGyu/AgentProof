import {it,expect} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {ReportTopSummary} from './ReportTopSummary';
import {formatPurposeReview,purposeChangeParts,purposeTableRows} from '@/lib/shared-report-copy';
import {isPurposeReview} from '@/lib/purpose-summary';
// Synthetic three-purpose review (not a saved report): supports with two merged author purposes, contradicts, unknown, plus a legacy flat row.
const id=(p:string,n:string)=>p+'_'+n.repeat(24),head='a'.repeat(40),base='b'.repeat(40);
const [r1,r2,r3]=['1','2','3'].map(n=>id('pe',n)),[A,B,C,D]=['a','b','c','d'].map(n=>id('pc',n));
function review(locale:'en'|'ko'='en'):any{return {version:1,flow:'explore_final_v1',locale,headSha:head,baseSha:base,clauses:[
 {clauseId:A,goalId:id('pg','a'),purpose:'Reject unsupported formats | early',implementation:'supports',changeSummary:{text:'Format gate before handler',evidenceRefs:[r1]},
  intentMembers:[{clauseId:id('pc','e'),purpose:'Reject unlisted formats',conditions:['When a list is configured.'],exceptions:[]},{clauseId:id('pc','f'),purpose:'Reject missing formats',conditions:[],exceptions:['Not for plain bodies.']}],
  changeDescriptions:[{text:'Unlisted or missing formats return 415.',evidenceRefs:[r1]}],testDescriptions:[],evidenceRefs:[r1],counterEvidenceRefs:[]},
 {clauseId:B,goalId:id('pg','b'),purpose:'Retry failed jobs',implementation:'contradicts',changeSummary:{text:'Retry loop removed',evidenceRefs:[r2]},intentMembers:[{clauseId:id('pc','5'),purpose:'Retry failed jobs',conditions:[],exceptions:[]}],
  changeDescriptions:[{text:'The retry loop was removed.',evidenceRefs:[r2]}],testDescriptions:[],evidenceRefs:[r2],counterEvidenceRefs:[r3]},
 {clauseId:C,goalId:id('pg','c'),purpose:'Speed up parsing',implementation:'unknown',changeSummary:{text:'Parser cache added',evidenceRefs:[r3]},intentMembers:[{clauseId:id('pc','6'),purpose:'Speed up parsing',conditions:[],exceptions:[]}],
  changeDescriptions:[{text:'A parser cache is added; no timing evidence.',evidenceRefs:[r3]}],testDescriptions:[],evidenceRefs:[r3],counterEvidenceRefs:[]},
 {clauseId:D,goalId:id('pg','d'),purpose:'Legacy flat purpose',implementation:'supports',conditions:['Legacy condition'],exceptions:[],
  changeDescriptions:[{text:'Legacy change one.',evidenceRefs:[r1]},{text:'Legacy change two.',evidenceRefs:[r1]}],testDescriptions:[],evidenceRefs:[r1],counterEvidenceRefs:[]}],
 references:[{id:r1,path:'src/a.ts',side:'head',revision:head,startLine:1,endLine:3},{id:r2,path:'src/b.ts',side:'head',revision:head,startLine:4,endLine:9},{id:r3,path:'src/c.ts',side:'base',revision:base,startLine:2,endLine:5}]};}
const render=(r:any,readCode?:any)=>renderToStaticMarkup(<ReportTopSummary report={{purposeReview:r} as any} readCode={readCode}/>);
const rowOf=(h:string,c:string)=>h.match(new RegExp('<tr class="report-purpose-row-detail" id="purpose-row-'+c+'"[^>]*>[\\s\\S]*?</tr>'))![0];
const top=(h:string)=>h.replace(/<tr class="report-purpose-row-detail"[\s\S]*?<\/tr>/g,'');
// The top check list repeats row titles and notes on purpose; the table's own once-only checks read the page without it.
const withoutCheckList=(h:string)=>h.replace(/<div class="report-check-list">[\s\S]*?<\/div>/,'');

it('shows every assessed purpose with its own change title and verdict, in stored order, before any detail',()=>{
 const r=review();expect(isPurposeReview(r)).toBe(true);const html=withoutCheckList(render(r)),first=top(html);
 const order=['Reject unsupported formats | early','Retry failed jobs','Speed up parsing','Legacy flat purpose'].map(p=>first.indexOf(p));expect(order.every((n,i)=>n>0&&(i===0||n>order[i-1]))).toBe(true);
 for(const t of ['>Purpose</th>','>Change</th>','>Source fit</th>','Format gate before handler','Retry loop removed','Parser cache added','2 change descriptions in details','>Source aligned</span>','>Conflicts</span>','>Needs confirmation</span>'])expect(first).toContain(t);
 // Details are per row, collapsed with an associated keyboard control; nothing beyond the three columns is shown at first glance.
 for(const c of [A,B,C,D]){expect(html).toContain(`aria-expanded="false" aria-controls="purpose-row-${c}"`);expect(rowOf(html,c)).toMatch(/ hidden=""/);}
 for(const t of ['Unlisted or missing formats return 415.','When a list is configured.','Legacy condition','Counterevidence'])expect(first).not.toContain(t);
 expect(first).not.toMatch(/Overall|전체 판정/);
});
it('binds each row to its own conditions, merged author purposes, counterevidence and refs',()=>{
 const html=render(review()),a=rowOf(html,A),b=rowOf(html,B),c=rowOf(html,C),d=rowOf(html,D);
 for(const t of ['Unlisted or missing formats return 415.','Reject unlisted formats','When a list is configured.','Reject missing formats','Not for plain bodies.','a.ts:1-3'])expect(a).toContain(t);
 expect(b).toContain('The retry loop was removed.');expect(b).toContain('Counterevidence');expect(b).toContain('c.ts:2-5');expect(a).not.toContain('Counterevidence');
 // The verdict lives in the visible row only; the opened panel holds its evidence.
 expect(c).toContain('no timing evidence');for(const row of [a,b,c,d])expect(row).not.toMatch(/report-status-text|<svg[^>]*lucide-circle/);
 expect(d).toContain('Legacy change two.');expect(d).toContain('Legacy condition');
});
it('drops a sentence the opened row already shows from the screen only; text and Markdown keep every stored sentence and label',()=>{
 const r=review();r.clauses[2].changeSummary.text='A parser cache is added; no timing evidence';r.clauses[2].unconfirmed=[{text:'Timing was not measured. Memory use was not measured either.',evidenceRefs:[]}];
 expect(isPurposeReview(r)).toBe(true);const before=JSON.stringify(r),html=render(r),c=rowOf(html,C);
 expect(html.split('A parser cache is added; no timing evidence')).toHaveLength(2);expect(c).not.toContain('A parser cache is added');expect(c).toContain('c.ts:2-5');
 expect(top(html)).toContain('Timing was not measured.');expect(c).not.toContain('Timing was not measured.');expect(c).toContain('<h4>Left to confirm</h4>');expect(c).toContain('<p>Memory use was not measured either.</p>');
 for(const format of ['text','markdown'] as const){const details=formatPurposeReview(r,{format,part:'details'});for(const stored of ['A parser cache is added; no timing evidence.','Timing was not measured. Memory use was not measured either.','Not confirmed'])expect(details).toContain(stored);expect(details).not.toContain('Left to confirm');}
 expect(JSON.stringify(r)).toBe(before);
});
it('opens only the row that holds the selected code origin and marks only that claim',()=>{
 const readCode={readable:new Set([r1,r2,r3]),onRead:()=>{},selected:{id:r2,origin:{clauseId:B,kind:'change',index:0}}};
 const html=render(review(),readCode),b=rowOf(html,B);expect(b).toContain('is-code-origin');expect(html.match(/is-code-origin/g)).toHaveLength(1);
 expect(b).not.toContain('hidden=""');for(const id of [A,C,D])expect(rowOf(html,id)).toContain('hidden=""');
});
it('uses Korean labels and keeps the same table-first order in text and Markdown, with numbered row details and refs',()=>{
 const ko=render(review('ko'));for(const t of ['>목적</th>','>수정</th>','>코드 일치</th>','펼치기','>코드 일치</span>','>불일치</span>'])expect(ko).toContain(t);
 const r=review();for(const format of ['text','markdown'] as const){
  const main=formatPurposeReview(r,{format,part:'main'}),details=formatPurposeReview(r,{format,part:'details'});
  const rows=purposeTableRows(r);expect(rows.map(x=>x.number)).toEqual([1,2,3,4]);
  for(const x of rows)expect(main).toContain(x.verdict[1]);expect(main).not.toContain('Unlisted or missing formats return 415.');
  const n=[1,2,3,4].map(i=>details.indexOf(i+'. '));expect(n.every((v,i)=>v>=0&&(i===0||v>n[i-1]))).toBe(true);
  expect(details.indexOf('Unlisted or missing formats return 415.')).toBeLessThan(n[1]);expect(details.indexOf('The retry loop was removed.')).toBeGreaterThan(n[1]);
  expect(details).toContain(format==='markdown'?'src/a.ts:1-3':'src/a.ts:1-3');
 }
 const md=formatPurposeReview(r,{format:'markdown',part:'main'});expect(md).toContain('| # | Purpose | Change | Source fit |');expect(md).toContain('Reject unsupported formats \\| early');
});

// Reader-row prose is supplied by the writer; these authored strings test display ownership only.
function withReaderRows(locale:'en'|'ko'='en') {
 const r=review(locale);
 for(const c of r.clauses)c.readerRow={version:1,change:{text:`Reader change ${r.clauses.indexOf(c)+1}.`,from:['change:0'],evidenceRefs:c.changeDescriptions[0].evidenceRefs},notes:[]};
 r.clauses[0].scopeNotes=[{text:'Original qualified note.',evidenceRefs:[r1]}];
 r.clauses[0].readerRow.notes=[{text:'Reader note for first purpose.',from:['scope:0'],evidenceRefs:[r1]}];
 return r;
}
// E97: a row with a stored change label leads with that label instead; these rows have none, so the cell is the pre-E97 one.
it.each(['en','ko'] as const)('without a stored label, shows the exact reader change once in each table row in %s; notes and refs stay in its disclosure',locale=>{
 const r=withReaderRows(locale);for(const c of r.clauses)delete c.changeSummary;const before=JSON.stringify(r);expect(isPurposeReview(r)).toBe(true);
 const html=render(r),main=top(html);
 for(const row of purposeTableRows(r)){expect(main).toContain(row.change);expect(main).toContain(row.clause.readerRow!.change.text);}
 expect(main).not.toContain('Reader note for first purpose.');expect(main).not.toContain('data-reference-id=');
 expect(rowOf(html,A)).toContain('Reader note for first purpose.');expect(rowOf(html,A)).toContain(locale==='ko'?'참고':'Notes');
 expect(main).not.toContain('Format gate before handler');expect(main).not.toContain('Unlisted or missing formats return 415.');expect(main).not.toContain('Original qualified note.');
 const original=rowOf(html,A);expect(original).toContain(locale==='ko'?'원래 분석':'Original analysis');expect(original).toContain('Unlisted or missing formats return 415.');expect(original).toContain('When a list is configured.');expect(original).toContain('Not for plain bodies.');
 expect(rowOf(html,B)).toContain(locale==='ko'?'반대 근거':'Counterevidence');expect(rowOf(html,B)).toContain('c.ts:2-5');
 expect(rowOf(html,C)).not.toContain('Reader note for first purpose.');expect(main).toContain(locale==='ko'?'확인 필요':'Needs confirmation');expect(main).toContain(locale==='ko'?'불일치':'Conflicts');
 expect(purposeTableRows(r).slice(0,3).map(x=>x.change)).toEqual(r.clauses.slice(0,3).map((c:any)=>c.readerRow.change.text));
 for(const c of r.clauses){expect(rowOf(html,c.clauseId)).not.toContain(c.readerRow.change.text);expect(withoutCheckList(html).split(c.readerRow.change.text)).toHaveLength(2);}expect(r).toEqual(JSON.parse(before));
});
it.each(['en','ko'] as const)('E97: with a stored label, a closed row shows the label and the opened row keeps the reader change once, in its details fold (%s)',locale=>{
 const r=withReaderRows(locale),before=JSON.stringify(r),closed=top(render(r));
 const labelled=r.clauses.filter((c:any)=>c.changeSummary);expect(labelled.length).toBeGreaterThanOrEqual(3);
 for(const c of labelled){expect(closed).toContain(`<strong>${c.changeSummary.text}</strong>`);expect(closed).not.toContain(c.readerRow.change.text);}
 for(const c of labelled){const html=render(r,{readable:new Set(),onRead:()=>{},selected:{id:'none',origin:{clauseId:c.clauseId,kind:'summary',index:0}}});
  expect(rowOf(html,c.clauseId)).toContain(c.readerRow.change.text);expect(html.split(c.readerRow.change.text)).toHaveLength(2);expect(top(html)).not.toContain(c.readerRow.change.text);}
 expect(r).toEqual(JSON.parse(before));
});
it('keeps reader row change and note code origins separate from original change indexes and other purposes',()=>{
 const r=withReaderRows(),origin={clauseId:A,kind:'reader_row_note',index:0};
 const html=render(r,{readable:new Set([r1,r2,r3]),onRead:()=>{},selected:{id:r1,origin}});
 expect(html.match(/is-code-origin/g)).toHaveLength(1);expect(html).toContain('data-claim="reader_row_note"');expect(html).toMatch(/aria-pressed="true"/);
 expect(rowOf(html,A)).not.toContain('hidden=""');for(const c of [B,C,D])expect(rowOf(html,c)).toContain('hidden=""');
});
it.each(['text','markdown'] as const)('keeps the comparison concise in %s and preserves per-row notes, conditions and refs without appending original analysis',format=>{
 const r=withReaderRows(),before=JSON.stringify(r),url=(ref:any)=>`https://github.com/acme/work/blob/${ref.revision}/${ref.path}#L${ref.startLine}-L${ref.endLine}`;
 const main=formatPurposeReview(r,{format,part:'main',referenceUrl:url}),details=formatPurposeReview(r,{format,part:'details',referenceUrl:url});
 for(const row of purposeTableRows(r)){expect(main).toContain(row.change);expect(main).toContain(row.clause.readerRow!.change.text);expect(details).not.toContain(row.clause.readerRow!.change.text);}
 expect(main).not.toContain('Reader note for first purpose.');
 expect(main).not.toContain(head);expect(main).not.toContain('a.ts:1-3');expect(main).not.toContain('Unlisted or missing formats return 415.');expect(main).not.toContain('Original qualified note.');
 expect(details).not.toContain('Original analysis');expect(details).not.toContain('Unlisted or missing formats return 415.');expect(details).toContain('Counterevidence');expect(details).toContain(base);expect(details).toContain('Reader note for first purpose.');expect(details).toContain(head);
 const all=formatPurposeReview(r,{format});expect(all.split('Reader note for first purpose.')).toHaveLength(2);for(const c of r.clauses)expect(all.split(c.readerRow.change.text)).toHaveLength(2);expect(details).toContain('When a list is configured.');expect(details).toContain('Not for plain bodies.');expect(details).toContain('Original qualified note.');expect(r).toEqual(JSON.parse(before));
});

it('uses stored source-only status, including core success with outstanding requirements, without regrading legacy verdicts',()=>{
 const r=withReaderRows('ko');
 for(const c of r.clauses)c.sourceAssessment={version:1,scope:'collected_source_at_snapshot',additionalRequirements:[],excludedClaims:[]};
 r.clauses[1].implementation='supports';r.clauses[1].sourceAssessment.additionalRequirements=[{text:'Keep the cancellation notice.',implementation:'unknown',evidenceRefs:[]}];
 r.clauses[0].sourceAssessment.excludedClaims=[{text:'Faster in production.',reason:'execution'}];
 expect(isPurposeReview(r)).toBe(true);const before=JSON.stringify(r),html=render(r),rows=purposeTableRows(r);
 expect(rows.map(x=>x.verdict[0])).toEqual(['fit','fit','partial','fit']); // E82 W3: an unconfirmed ancillary request no longer lowers a supported core
 expect(top(html)).toContain('tone-partial');expect(top(html)).toContain('확인 필요');expect(top(html)).not.toContain('읽은 코드 기준');expect(rowOf(html,A)).toContain('읽은 코드 기준');
 expect(rows[1].verdictNotes).toEqual([{kind:'ancillary',index:0,label:'부가 요청',text:'1건 확인되지 않음',complete:false}]);expect(top(html)).not.toContain('Keep the cancellation notice.');expect(rowOf(html,B)).toContain('Keep the cancellation notice.');expect(rowOf(html,B)).not.toContain(`href="#purpose-context-${B}-unconfirmed-0"`);expect(rowOf(html,A)).toContain('코드로 알 수 없음');
 expect(formatPurposeReview(r,{part:'details'})).toContain('Keep the cancellation notice.');expect(formatPurposeReview(r,{part:'details'})).toContain('Faster in production.');
 expect(JSON.stringify(r)).toBe(before);
 delete r.clauses[2].sourceAssessment;expect(purposeTableRows(r)[2].verdict).toEqual(['partial','확인 필요']);
});
it('keeps the exact writer-change code origin in the expanded evidence, never in the compact comparison',()=>{
 const r=withReaderRows(),origin={clauseId:A,kind:'reader_row_change',index:0};
 const html=render(r,{readable:new Set([r1]),onRead:()=>{},selected:{id:r1,origin}});
 // E97: a labelled row lists its cited files once, as chips in the change cell; the pressed chip marks the origin and the opened row repeats no list.
 expect(top(html)).not.toContain('data-reference-id=');expect(rowOf(html,A)).not.toContain('hidden=""');expect(top(html)).toContain('aria-pressed="true"');expect(rowOf(html,A)).not.toContain('data-claim="reader_row_change"');expect(html.match(/aria-pressed="true"/g)).toHaveLength(1);
});


it.each(['en','ko'] as const)('makes each verdict readable without a legend or color, and labels the explicit full-text disclosure (%s)',locale=>{
 const r=withReaderRows(locale),html=render(r),main=top(html);
 expect(main).not.toContain(locale==='ko'?'행을 펼치면':'Expand a row');
 expect(main).not.toContain('report-status-key');
 for(const row of purposeTableRows(r)){
  const cell=main.match(new RegExp('data-purpose-clause="'+row.clause.clauseId+'"[\\s\\S]*?</tr>'))![0];
  expect(cell).toContain(`<span class="report-status-text">${row.verdict[1]}</span>`);
  // The judgment is a value; the following button only opens the owning details.
  expect(cell).toContain(`aria-label="${locale==='ko'?'펼치기':'Details'}: ${locale==='ko'?'목적':'Purpose'} ${row.number} · ${row.verdict[1]}"`);
  expect(cell).toContain(`aria-controls="${row.detailId}"`);
 }
});
it('keeps long purpose intact, leads the comparison with the first saved sentence, and keeps the rest once in that row and the exports (no stored label)',()=>{
 const r=withReaderRows(),c=r.clauses[0];
 const label=c.changeSummary.text;delete c.changeSummary;
 c.purpose='Preserve independent conditions and changes. '.repeat(12)+'Unless cancelled.';
 c.readerRow.change.text='A long stored explanation with a material qualifier. '.repeat(8)+'Does not apply to cancelled requests.';
 expect(isPurposeReview(r)).toBe(true);
 const before=JSON.stringify(r),closed=render(r),opened=render(r,{readable:new Set([r1]),onRead:()=>{},selected:{id:r1,origin:{clauseId:A,kind:'reader_row_change',index:0}}});
 const lead='A long stored explanation with a material qualifier.',rest=c.readerRow.change.text.slice(lead.length+1);
 for(const html of [closed,opened]){expect(top(html)).toContain(c.purpose);expect(top(html)).not.toContain(label);expect(top(html)).toContain(lead);expect(top(html)).not.toContain(rest);expect(rowOf(html,A).split(rest)).toHaveLength(2);}
 expect(top(closed)).toContain('+2 more');expect(top(closed)).toContain('2 more conditions or details in this row');expect(top(opened)).not.toContain('+2 more');
 expect(closed).toContain(`class="report-purpose-row" data-purpose-clause="${A}"`);
 expect(opened).toContain(`class="report-purpose-row is-open" data-purpose-clause="${A}"`);
 expect(opened).toContain('2 author purposes combined');
 for(const format of ['text','markdown'] as const){const main=formatPurposeReview(r,{format,part:'main'}),details=formatPurposeReview(r,{format,part:'details'});expect(main).toContain(c.purpose);expect(main).toContain(lead);expect(main).not.toContain(rest);expect(details).not.toContain(lead+' '+rest);expect(details.split(rest)).toHaveLength(2);expect(details.indexOf(rest)).toBeLessThan(details.indexOf('a.ts:1-3'));}
 expect(r).toEqual(JSON.parse(before));
});
it('splits stored change text only at an unambiguous sentence end and loses nothing',()=>{
 const cases:[string,string,string][]=[
  ['Reject bad input. Keep valid input.','Reject bad input.','Keep valid input.'],
  ['핸들러 전에 415로 거부. 일치 유형은 본문을 검증','핸들러 전에 415로 거부.','일치 유형은 본문을 검증'],
  ['log_file_mode accepts "w" or "a". Tests expect UsageError.','log_file_mode accepts "w" or "a".','Tests expect UsageError.'],
  ['Uses a.py and 3.12 only','Uses a.py and 3.12 only',''],
  ['Handles e.g. Foo and i.e. Bar safely','Handles e.g. Foo and i.e. Bar safely',''],
  ['Run `a. B` first','Run `a. B` first',''],
  ['Say "stop. Now" loudly','Say "stop. Now" loudly',''],
  ['Applies to v. Next only','Applies to v. Next only',''],
  ['Keeps going. lowercase continuation here','Keeps going. lowercase continuation here',''],
  ['Single sentence.','Single sentence.',''],
 ];
 for(const [text,lead,rest] of cases){const parts=purposeChangeParts(text);expect(parts).toEqual({lead,rest});expect(rest?lead+' '+rest:lead).toBe(text);}
});


it('keeps the saved title refs and writer explanation refs separately bound when they differ',()=>{
 const r=withReaderRows();r.clauses[0].changeSummary.evidenceRefs=[r2];expect(isPurposeReview(r)).toBe(true);
 const html=render(r,{readable:new Set([r1,r2]),onRead:()=>{},selected:{id:r2,origin:{clauseId:A,kind:'summary',index:0}}});
 const detail=rowOf(html,A),summary=detail.slice(detail.indexOf('data-claim="summary"')).split('</div>')[0];
 expect(summary).toContain('b.ts:4-9');expect(summary).not.toContain('a.ts:1-3');expect(summary).toContain('aria-pressed="true"');
 // E97: this row has a stored label, so its reader change is in the details fold, once; its own files are the row's chips, not a second list.
 const cell=top(html).slice(top(html).indexOf('report-row-change has-change-label')).split('</td>')[0];
 expect(detail).not.toContain('data-claim="reader_row_change"');expect(top(html)).not.toContain(r.clauses[0].readerRow.change.text);expect(detail.split(r.clauses[0].readerRow.change.text)).toHaveLength(2);expect(cell).toContain('>a.ts<');expect(cell).not.toContain('b.ts');
 expect(html.match(/is-code-origin/g)).toHaveLength(1);
});
it('uses an older saved title or a neutral details fallback, without inventing a short purpose or change',()=>{
 const r=review(),c=r.clauses[0],purpose=c.purpose;
 c.readerPresentation={version:1,title:{text:'Older saved title',from:['change:0'],evidenceRefs:[r1]},changes:[{text:'Older full explanation.',from:['change:0'],evidenceRefs:[r1]}],essentials:[]};
 expect(isPurposeReview(r)).toBe(true);
 expect(purposeTableRows(r)[0].change).toBe(c.changeSummary.text);
 expect(rowOf(render(r),A)).toContain('Older saved title');expect(formatPurposeReview(r,{part:'details'})).toContain('Older saved title');
 delete c.changeSummary;expect(purposeTableRows(r)[0].change).toBe('Older saved title');
 c.readerPresentation.title=null;expect(purposeTableRows(r)[0].change).toBe('1 change descriptions in details');
 expect(top(render(r))).not.toContain('Older full explanation.');expect(rowOf(render(r),A)).toContain('Older full explanation.');
 expect(purposeTableRows(r)[0].purpose).toBe(purpose);expect(purposeTableRows(r)[0].verdict).toEqual(['fit','Source aligned']);
});


it('uses one accessible status/disclosure control, with no instructional banner or extra expand label',()=>{
 const r=withReaderRows('ko'),html=render(r),main=top(html);
 expect(main).not.toContain('report-table-context');expect(main).not.toContain('report-table-title');
 expect(main).not.toContain('행을 펼치면');expect(main).not.toContain('>펼치기</span>');
 for(const row of purposeTableRows(r)){
  const cell=main.match(new RegExp('data-purpose-clause="'+row.clause.clauseId+'"[\\s\\S]*?</tr>'))![0];
  expect(cell.match(/<button/g)).toHaveLength(1);expect(cell).toContain(`aria-controls="${row.detailId}"`);expect(cell).toContain(row.verdict[1]);
 }
 expect(html).toContain('Reader note for first purpose.');expect(html).toContain('When a list is configured.');
});

it('keeps title evidence inside original analysis and qualifications outside it, without repeating a purpose in Copy',()=>{
 const r=withReaderRows();r.clauses[0].intentMembers=[{clauseId:id('pc','e'),purpose:r.clauses[0].purpose,conditions:['Only while enabled.'],exceptions:['Unless cancelled.']}];
 r.clauses[0].unconfirmed=[{text:'Timing remains unconfirmed.',evidenceRefs:[]}];
 r.clauses[0].sourceAssessment={version:1,scope:'collected_source_at_snapshot',additionalRequirements:[{text:'Cancellation still needs evidence.',implementation:'unknown',evidenceRefs:[]}],excludedClaims:[]};
 expect(isPurposeReview(r)).toBe(true);const html=render(r),panel=rowOf(html,A),original=panel.match(/<details[^>]*id="row-analysis-[\s\S]*?<\/details>/)![0];
 expect(original).toContain('Format gate before handler');expect(original).toContain('data-claim="summary"');
 for(const text of ['Only while enabled.','Unless cancelled.']){expect(panel).toContain(text);expect(original).not.toContain(text);}
 expect(purposeTableRows(r)[0].verdict[0]).toBe('fit');for(const text of ['Timing remains unconfirmed.','Cancellation still needs evidence.']){expect(top(html)).not.toContain(text);expect(panel).toContain(text);expect(original).not.toContain(text);}
 for(const format of ['text','markdown'] as const){const copy=formatPurposeReview(r,{format});expect(copy.split('Reject unsupported formats')).toHaveLength(2);expect(copy).not.toContain('Unlisted or missing formats return 415.');expect(copy).toContain('Timing remains unconfirmed.');expect(copy).toContain('Cancellation still needs evidence.');}
});

it.each(['ko','en'] as const)('uses three distinct source-fit labels/tones, with source notes and no per-requirement badges (%s)',locale=>{
 const r=review(locale),c=r.clauses[0];c.sourceAssessment={version:1,scope:'collected_source_at_snapshot',additionalRequirements:[{text:'A requested condition remains unconfirmed.',implementation:'unknown',evidenceRefs:[]}],excludedClaims:[]};
 c.sourceNotes=[{text:'The body states a wider scope than the title.',sourceRefs:['author_body','author_title'],evidenceRefs:[r1]}];
 r.authorReferences=['pr_body','pr_title'].map((kind,i)=>({id:i?'author_title':'author_body',sourceUnitId:'doc_'+i,kind,start:0,end:40,textHash:'a'.repeat(64),excerpt:i?'Title scope':'Body scope',url:'https://github.com/example/work/pull/9'}));
 expect(isPurposeReview(r)).toBe(true);const before=JSON.stringify(r),rows=purposeTableRows(r);
 expect(rows[0].verdict).toEqual(['fit',locale==='ko'?'코드 일치':'Source aligned']);expect(rows[0].verdictNotes.map(n=>n.kind)).toEqual(['ancillary']);expect(rows[1].verdict).toEqual(['conflict',locale==='ko'?'불일치':'Conflicts']);expect(rows[2].verdict).toEqual(['partial',locale==='ko'?'확인 필요':'Needs confirmation']);
 delete c.sourceAssessment;expect(purposeTableRows(r)[0].verdict).toEqual(['fit',locale==='ko'?'코드 일치':'Source aligned']);
 c.sourceAssessment=JSON.parse(before).clauses[0].sourceAssessment;
 const html=renderToStaticMarkup(<ReportTopSummary report={{testing:{ciStatus:'unknown',lintStatus:'unknown',typecheckStatus:'unknown'},purposeReview:r} as any}/>);
 for(const text of [html,formatPurposeReview(r),formatPurposeReview(r,{format:'markdown'})]){expect(text).toContain(c.sourceNotes[0].text);expect(text).toContain('Body scope');expect(text).toContain('Title scope');expect(text).toContain('A requested condition remains unconfirmed.');expect(text).not.toMatch(/Core reflected|Request reflected|핵심 반영|요청 반영|report-requirement-status/);expect(text).toContain('https://github.com/example/work/pull/9');}
 expect(r).toEqual(JSON.parse(before));
});

it.each(['ko','en'] as const)('keeps stored verdict context visible before disclosure and in both main copies (%s)',locale=>{
 for(const reader of [false,true]){
  const r=reader?withReaderRows(locale):review(locale),c=r.clauses[2];
  const sourceText=locale==='ko'?'본문은 캐시 영구 저장을 요청하지만 제목은 메모리 캐시를 설명합니다. 어느 요청을 따를지 수집 자료로 확정하지 못했습니다.':'The body asks for persistent caching, while the title describes an in-memory cache. The collected material does not resolve which request to follow.';
  const unconfirmed=locale==='ko'?'프로세스 재시작 후 캐시 유지 여부는 미확인입니다.':'Cache persistence after a process restart is not confirmed.';
  c.sourceNotes=[{text:sourceText,sourceRefs:['author_body'],evidenceRefs:[r3]}];
  c.unconfirmed=[{text:unconfirmed,evidenceRefs:[]}];
  r.authorReferences=[{id:'author_body',sourceUnitId:'doc_body',kind:'pr_body',start:0,end:40,textHash:'a'.repeat(64),excerpt:'Persist the parser cache.',url:'https://github.com/example/work/pull/9'}];
  expect(isPurposeReview(r)).toBe(true);const before=JSON.stringify(r),html=render(r),main=top(html);
  const context=main.match(new RegExp('<tr[^>]*id="purpose-context-'+C+'"[\\s\\S]*?</tr>'))![0];
  expect(context).toBeTruthy();expect(context).not.toMatch(/hidden=|<details/);
  // E82 W3: one row note. The first unconfirmed point is shown in the row; the source note stays whole in the details.
  expect(context).toContain(unconfirmed);expect(rowOf(html,C)).not.toContain(unconfirmed);expect(context).not.toContain(sourceText);expect(rowOf(html,C)).toContain(sourceText);
  for(const format of ['text','markdown'] as const){
   expect(formatPurposeReview(r,{part:'main',format})).toContain(unconfirmed);expect(formatPurposeReview(r,{part:'main',format})).not.toContain(sourceText);
   for(const text of [sourceText,unconfirmed]){expect(formatPurposeReview(r,{part:'details',format})).toContain(text);expect(formatPurposeReview(r,{format}).split(text)).toHaveLength(2);}
  }
  expect(context).not.toContain(locale==='ko'?'출처 메모':'Source notes');expect(context).toContain(locale==='ko'?'남은 확인':'Left to confirm');
  // The screen label is its own; text and Markdown exports keep the stored label.
  const stored=locale==='ko'?'확인되지 않음':'Not confirmed';
  for(const format of ['text','markdown'] as const){const main=formatPurposeReview(r,{part:'main',format});expect(main).toContain(stored);expect(main).not.toContain(locale==='ko'?'남은 확인':'Left to confirm');}
  expect(main).not.toContain('Persist the parser cache.');expect(main).not.toContain('https://github.com/example/work/pull/9');
  const details=rowOf(html,C);expect(details).toContain('Persist the parser cache.');expect(details).toContain('https://github.com/example/work/pull/9');expect(details).toContain('data-reference-id="'+r3+'"');
  expect(main.indexOf('purpose-context-'+C)).toBeGreaterThan(main.indexOf('data-purpose-clause="'+C+'"'));expect(main.indexOf('purpose-context-'+C)).toBeLessThan(main.indexOf('data-purpose-clause="'+D+'"'));
  expect(JSON.stringify(r)).toBe(before);
 }
});

it('uses the displayed verdict for context visibility, including an unresolved additional requirement',()=>{
 const r=withReaderRows(),c=r.clauses[0],note='The body requests caching; the title also mentions persistence.';
 c.sourceNotes=[{text:note,sourceRefs:['author_body'],evidenceRefs:[]}];
 r.authorReferences=[{id:'author_body',sourceUnitId:'doc_body',kind:'pr_body',start:0,end:40,textHash:'a'.repeat(64),excerpt:'Persist the parser cache.'}];
 expect(isPurposeReview(r)).toBe(true);expect(top(render(r))).not.toContain(note);expect(rowOf(render(r),A)).toContain(note);
 c.sourceAssessment={version:1,scope:'collected_source_at_snapshot',additionalRequirements:[{text:'Cache persistence remains unconfirmed.',implementation:'unknown',evidenceRefs:[]}],excludedClaims:[{text:'No execution logs were collected.',reason:'execution'}]};
 expect(isPurposeReview(r)).toBe(true);const before=JSON.stringify(r),main=top(render(r));
 expect(purposeTableRows(r)[0].verdict[0]).toBe('fit');expect(main).toContain('Additional requests');expect(main).not.toContain(note);expect(main).not.toContain('Cache persistence remains unconfirmed.');expect(main).not.toContain('No execution logs were collected.');
 c.unconfirmed=[{text:'Cache persistence remains unconfirmed.',evidenceRefs:[]}];
 expect(purposeTableRows(r)[0].verdictNotes.map(n=>[n.kind,n.text])).toEqual([['ancillary','1 not confirmed']]);
 delete c.unconfirmed;expect(JSON.stringify(r)).toBe(before);
});

it('shows conflict context in its own row, escapes prose, and leaves absent legacy reasons absent',()=>{
 const r=review(),c=r.clauses[1],note='The request says <retry> | enabled. The inspected change disables retries.';
 c.sourceNotes=[{text:note,sourceRefs:['author_body'],evidenceRefs:[r2]}];
 r.authorReferences=[{id:'author_body',sourceUnitId:'doc_body',kind:'pr_body',start:0,end:40,textHash:'a'.repeat(64),excerpt:'Keep retries enabled.'}];
 expect(isPurposeReview(r)).toBe(true);const main=top(render(r)),md=formatPurposeReview(r,{part:'main',format:'markdown'});
 expect(main).toContain('&lt;retry&gt; | enabled. The inspected change disables retries.');expect(main).not.toContain('<retry>');expect(main).toContain('purpose-context-'+B);expect(main).toContain('purpose-context-'+C); // E85: the plain "nothing specific named" line shows on screen as in exports
 expect(md).toContain('\\<retry\\> \\| enabled. The inspected change disables retries.');
 expect(formatPurposeReview(r,{part:'main'})).toContain(note);expect(purposeTableRows(r)[2].verdictNotes).toEqual([{kind:'focus',index:0,label:'To check',text:'The stored analysis names no specific part to check. Compare the cited code with the purpose.',complete:false}]);
 expect(top(render(review())).match(/report-purpose-row-context/g)?.length??0).toBe(purposeTableRows(review()).filter(x=>x.verdict[0]==='partial'&&x.verdictNotes.length>0).length);
 expect(formatPurposeReview(r,{part:'details'})).toContain('Keep retries enabled.');
});

it('keeps each visible context note once while the opened details keep only its evidence and provenance',()=>{
 const r=withReaderRows(),c=r.clauses[2];
 c.sourceNotes=[{text:'The body requests a durable cache.',sourceRefs:['author_body'],evidenceRefs:[r1]},{text:'The title describes a memory cache.',sourceRefs:['author_title'],evidenceRefs:[r2]}];
 c.unconfirmed=[{text:'Restart persistence is unresolved.',evidenceRefs:[r3]}];
 c.sourceAssessment={version:1,scope:'collected_source_at_snapshot',additionalRequirements:[{text:'Eviction behavior is unresolved.',implementation:'unknown',evidenceRefs:[r2]}],excludedClaims:[]};
 r.authorReferences=['pr_body','pr_title'].map((kind,i)=>({id:i?'author_title':'author_body',sourceUnitId:'doc_'+i,kind,start:0,end:40,textHash:'a'.repeat(64),excerpt:i?'Cache in memory.':'Keep the cache on disk.'}));
 expect(isPurposeReview(r)).toBe(true);const before=JSON.stringify(r);
 const html=render(r,{readable:new Set([r1,r2,r3]),onRead:()=>{},selected:{id:r3,origin:{clauseId:C,kind:'unconfirmed',index:0}}}),details=rowOf(html,C);
 expect(details).not.toContain('hidden=""');expect(html).toContain('class="report-row-context-notes"');
 for(const note of purposeTableRows(r)[2].verdictNotes){
  const target=`purpose-context-${C}-${note.kind}-${note.index}`;
  expect(top(html)).toContain(`id="${target}"`);expect(details).not.toContain(`href="#${target}"`);
  expect(withoutCheckList(html).split(note.text)).toHaveLength(2);expect(details).not.toContain(note.text);
  for(const format of ['text','markdown'] as const){expect(formatPurposeReview(r,{format}).split(note.text)).toHaveLength(2);expect(formatPurposeReview(r,{part:'details',format})).toContain(note.text);}
 }
 expect(details).toContain('Keep the cache on disk.');expect(details).toContain('Cache in memory.');expect(details).toContain('aria-pressed="true"');
 for(const id of [r1,r2,r3])expect(details).toContain(`data-reference-id="${id}"`);
 expect(JSON.stringify(r)).toBe(before);
});
