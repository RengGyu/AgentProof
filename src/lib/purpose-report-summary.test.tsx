import {it,expect,vi,afterEach} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {createElement} from 'react';
import {mkdtempSync,writeFileSync,readFileSync,readdirSync,statSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import type {PurposeReview} from './purpose-contract';
import {attachReaderWriting,createPurposeReaderWriter,freezeReaderAnalysis,prepareWriter,projectSummaryWriter,readerWriterRejection} from './purpose-reader-writing';
import {isPurposeReview} from './purpose-summary';
import {formatPurposeReview} from './shared-report-copy';
import {withPaidAnalysis} from './paid-budget';
import {createVerifiedAuthenticity,verifyVerifiedAuthenticity} from './report-authenticity';
import {ReportTopSummary} from '../components/ReportTopSummary';
import {reportCopy} from '../components/report-copy';
// Authored two-purpose analysis; a mock summary is a structural fixture, not a model-quality result.
const id=(p:string,n:string)=>p+'_'+n.repeat(24),head='a'.repeat(40),base='b'.repeat(40);
const [r1,r2,r3]=['1','2','3'].map(n=>id('pe',n)),A=id('pc','a'),B=id('pc','b');
const GATE='Unlisted formats return 415 before validation.',KEEP='Matching formats keep the existing 400 validation errors.',SCOPE='Only the fixture changes.';
const SUMMARY='With a format list, unlisted formats get 415 before validation; matching formats keep the existing 400 errors.';
function analysis(locale:'ko'|'en'='ko'):PurposeReview{return {version:1,flow:'explore_final_v1',locale,headSha:head,baseSha:base,clauses:[
 {clauseId:A,goalId:id('pg','a'),purpose:'Reject unsupported formats',intentMembers:[{clauseId:id('pc','c'),purpose:'Reject unsupported formats',conditions:['When a list is configured.'],exceptions:[]}],implementation:'supports',changeSummary:{text:'Format gate',evidenceRefs:[r1]},changeDescriptions:[{text:GATE,evidenceRefs:[r1]}],testDescriptions:[],evidenceRefs:[r1],counterEvidenceRefs:[]},
 {clauseId:B,goalId:id('pg','b'),purpose:'Keep body validation',intentMembers:[{clauseId:id('pc','d'),purpose:'Keep body validation',conditions:[],exceptions:['Unless attachValidation is set.']}],implementation:'unknown',changeDescriptions:[{text:KEEP,evidenceRefs:[r2]}],testDescriptions:[],scopeNotes:[{text:SCOPE,evidenceRefs:[r3]}],evidenceRefs:[r2],counterEvidenceRefs:[r3]}],
 references:[{id:r1,path:'fixture/after.js',side:'head',revision:head,startLine:1,endLine:7},{id:r2,path:'fixture/body.js',side:'head',revision:head,startLine:3,endLine:9},{id:r3,path:'fixture/SOURCE.md',side:'head',revision:head,startLine:1,endLine:4}]};}
// Combines both purposes into one block and omits the background scope note.
const wire=(text=SUMMARY)=>({status:'ok',summary:[{text,from:[{clauseId:A,address:'change:0'},{clauseId:B,address:'change:0'}]}]});
const response=(value:unknown)=>Response.json({model:'deepseek-flash',status:'completed',usage:{input_tokens:30,output_tokens:20,total_tokens:50,output_tokens_details:{reasoning_tokens:10}},output:[{type:'message',content:[{type:'output_text',text:JSON.stringify(value)}]}]});
const usage={input:30,output:20,total:50,reasoning:10,cachedInput:null};
function summarized(locale:'ko'|'en'='ko',value:unknown=wire()){const a=analysis(locale),p=projectSummaryWriter(freezeReaderAnalysis(a),value);if(p.status!=='ok')throw new Error('fixture');return attachReaderWriting(a,{presentation:p,usage,wallMs:1},2);}

it('sends the same frozen input, model and limits as the per-unit writer, with a summary schema pairing each unit with its own addresses',()=>{
 const f=freezeReaderAnalysis(analysis()),units=prepareWriter(f,new AbortController().signal),summary=prepareWriter(f,new AbortController().signal,'summary');
 const u=JSON.parse(units.bodyJson),s=JSON.parse(summary.bodyJson);
 expect(summary.inputHash).toBe(units.inputHash);expect(s.input[1]).toEqual(u.input[1]);
 for(const k of ['model','reasoning','max_output_tokens','store','stream'])expect(s[k]).toEqual(u[k]);
 expect(u.text.format.name).toBe('reader_comparison_v1');expect(s.text.format.name).toBe('reader_summary_v1');
 const from=s.text.format.schema.anyOf[0].properties.summary.items.properties.from.items.anyOf;
 expect(from.map((o:any)=>[o.properties.clauseId.enum,o.properties.address.enum])).toEqual([[[A],['change:0','summary:0']],[[B],['change:0','scope:0']]]);
 const ko=s.input[0].content;
 for(const rule of ['맨 위에 둘 짧은 변경 요약','새로 달라진 동작과 결과','그대로 유지되는 동작은 변경이 아니므로 상세에 맡기고','조건에 따라 새 결과가 다를 때만 문장을 나누고','summary 항목 하나는 한 문장','목적·판정·분석을 소개하지 말고','이 PR로 새로 바뀌는 결과','같은 결과의 반복은 합치세요','문장을 참으로 만드는 조건·예외·부정은 빼거나 한 문장에 몰지 마세요','바뀐 공개 계약을 식별하는 데 필요한 이름·값','의미를 바꿀 때만 별도의 짧은 문장','일반적인 한계는 반복하지 마세요','다시 풀어 쓰지 않습니다','그 문장이 보여 주는 직접적인 결과는 평이한 말로','그것만으로 조건이나 효과의 근거로 삼지 마세요','한국어로 쓰세요'])expect(ko).toContain(rule);
 // The per-unit writer's analysis-explaining frame and title/changes vocabulary are not part of the summary task.
 for(const old of ['보통 전체 2~3','덜 중요한 쪽을 빼세요','제공된 분석으로 PR을 처음 보는 개발자에게 설명하세요','목적·판정·근거는 입력에 고정','title은 변경의 이름입니다','candidate changes to summarize'])expect(ko).not.toContain(old);
 const en=JSON.parse(prepareWriter(freezeReaderAnalysis(analysis('en')),new AbortController().signal,'summary').bodyJson).input[0].content;
 for(const rule of ['short change summary at the top of this PR report','Write short, scannable sentences about what is new','Behavior that stays the same is not a change','Do not introduce purposes, verdicts or the analysis','what this PR newly changes','combine repeated descriptions of the same result','Split sentences only for new outcomes that differ by condition','do not omit or crowd the condition, exception or negation that makes a sentence true','names and values needed to identify the changed public contract','only when it changes the meaning of a summarized change or of a requested outcome','do not repeat general limits','exact proof belongs in from, not in the prose','you may state their direct consequences in plain words','never on their own as evidence for a condition or effect','Write in English.'])expect(en).toContain(rule);
 for(const old of ['use separate sentences for branches with different conditions or outcomes','Mention preserved behavior only as needed','Usually 2-3','leave out the minor one','Explain the supplied analysis','Its purposes and verdicts are fixed'])expect(en).not.toContain(old);
 // No PR-specific answer is embedded in the prompt.
 for(const text of [ko,en])for(const leak of ['415','attachValidation','media','fastify','Content-Type','fixture','merge','percent','warm'])expect(text).not.toContain(leak);
 expect(s.input[1].content).not.toContain('fixture/after.js');
});
it('keeps the single example consistent with the summary schema: its output pairs only its own input addresses and IDs that are not real enum values',()=>{
 for(const locale of ['ko','en'] as const){
  const text=JSON.parse(prepareWriter(freezeReaderAnalysis(analysis(locale)),new AbortController().signal,'summary').bodyJson).input[0].content as string;
  const [input,output]=[/(?:입력 units|Input units): (\[.*?\]) (?:출력|Output):/.exec(text)![1],/(?:출력|Output): (\{.*\})$/.exec(text)![1]].map(t=>JSON.parse(t));
  const tables=Object.fromEntries(input.map((u:any)=>[u.clauseId,Object.fromEntries(u.statements.map((st:any)=>[st.address,['pe_'+'e'.repeat(24)]]))]));
  const projected=projectSummaryWriter({hash:'example',tables} as any,output);expect(projected.status).toBe('ok');
  expect(output.summary.length).toBe(2);expect(new Set(output.summary.flatMap((b:any)=>b.from.map((a:any)=>a.address))).size).toBeGreaterThan(1);
  for(const id of input.map((u:any)=>u.clauseId))expect(id).not.toMatch(/^pc_[a-f0-9]{24}$/);
 }
});
it('projects summary blocks across units with server-derived refs and rejects foreign, duplicate, unknown or unsafe addresses',()=>{
 const f=freezeReaderAnalysis(analysis()),p=projectSummaryWriter(f,wire());
 expect(p).toMatchObject({status:'ok',analysisHash:f.hash,blocks:[{text:SUMMARY,from:[{clauseId:A,address:'change:0'},{clauseId:B,address:'change:0'}],evidenceRefs:[r1,r2]}]});
 expect(projectSummaryWriter(f,{status:'cannot_write',reason:'analysis_ambiguous'}).status).toBe('cannot_write');
 const bad=[(v:any)=>v.summary[0].from[1].address='scope:1',(v:any)=>v.summary[0].from[0].address='scope:0',(v:any)=>v.summary[0].from.push({clauseId:A,address:'change:0'}),(v:any)=>v.summary[0].from[0].clauseId='__proto__',(v:any)=>v.summary[0].from=[],(v:any)=>v.summary=[],(v:any)=>v.summary[0].text='api_key=fixture_secret_value',(v:any)=>v.summary[0].text='two\nlines',(v:any)=>v.summary[0].verdict='supports',(v:any)=>v.status='done'];
 for(const mutate of bad){const v:any=wire();mutate(v);expect(()=>projectSummaryWriter(f,v)).toThrow('comparison_writer_invalid');}
 expect(()=>projectSummaryWriter(f,{status:'cannot_write',reason:'private raw canary'})).toThrow('comparison_writer_invalid');
});
it('one summary call stores readerSummary beside the untouched clauses, verdicts, SHAs and references; no overall verdict is added',async()=>{
 const original=analysis(),before=JSON.stringify(original),fetchFn=vi.fn(async(_u:any,init:any)=>{const b=JSON.parse(init.body);expect(b.text.format.name).toBe('reader_summary_v1');return response(wire());});
 const result=await withPaidAnalysis('summary-test',()=>createPurposeReaderWriter({apiKey:'test',fetchFn:fetchFn as any,format:'summary'})(original,new AbortController().signal));
 const saved=attachReaderWriting(original,result,100),round=JSON.parse(JSON.stringify(saved));
 expect(fetchFn).toHaveBeenCalledTimes(1);expect(JSON.stringify(original)).toBe(before);expect(isPurposeReview(round)).toBe(true);
 const {readerSummary,readerWriting,...rest}=round;expect(rest).toEqual(original);
 expect(readerSummary).toEqual({version:1,blocks:[{text:SUMMARY,from:[{clauseId:A,address:'change:0'},{clauseId:B,address:'change:0'}],evidenceRefs:[r1,r2]}]});expect(readerWriting.output).toBe(20);
 expect(round.clauses.some((c:any)=>c.readerPresentation)).toBe(false);expect(Object.keys(round).sort()).toEqual(['baseSha','clauses','flow','headSha','locale','readerSummary','readerWriting','references','version']);
 // Changed analysis after the call cannot receive the summary.
 const changed=structuredClone(original);changed.clauses[1].implementation='contradicts';expect(()=>attachReaderWriting(changed,result,100)).toThrow('purpose_writer_invalid');
 // The default writer stays per-unit.
 expect(JSON.parse(prepareWriter(freezeReaderAnalysis(original),new AbortController().signal).bodyJson).text.format.name).toBe('reader_comparison_v1');
});
it('stored summary must name existing interpreted statements with exactly their refs; legacy reports stay valid',()=>{
 const saved=summarized();expect(isPurposeReview(saved)).toBe(true);
 const bad=[(v:any)=>v.readerSummary.blocks[0].evidenceRefs=[r1],(v:any)=>v.readerSummary.blocks[0].evidenceRefs=[r1,r2,r3],(v:any)=>v.readerSummary.blocks[0].evidenceRefs=[r1,r1,r2],
  (v:any)=>v.readerSummary.blocks[0].from[0].address='change:5',(v:any)=>v.readerSummary.blocks[0].from[0].clauseId=id('pc','e'),(v:any)=>v.readerSummary.blocks[0].from.push({...v.readerSummary.blocks[0].from[0]}),
  (v:any)=>v.readerSummary.blocks[0].text='api_key=fixture_secret_value',(v:any)=>v.readerSummary.blocks=[],(v:any)=>v.readerSummary.blocks[0].raw='x',(v:any)=>v.readerSummary.version=2,
  (v:any)=>{v.clauses[1].changeDescriptions=[];v.clauses[1].implementation='unknown';},
  (v:any)=>v.clauses[0].readerPresentation={version:1,title:null,changes:[{text:'x',from:['change:0'],evidenceRefs:[r1]}],essentials:[]}];
 for(const mutate of bad){const v=structuredClone(saved);mutate(v);expect(isPurposeReview(v)).toBe(false);}
 // A summary may cite the background scope note when it changes the reading.
 const scoped=structuredClone(saved);scoped.readerSummary!.blocks[0].from.push({clauseId:B,address:'scope:0'});scoped.readerSummary!.blocks[0].evidenceRefs.push(r3);expect(isPurposeReview(scoped)).toBe(true);
 expect(isPurposeReview(analysis())).toBe(true);
});
it('signs with the unchanged HMAC: summary tampering fails and a legacy report without it verifies',()=>{
 const secret='s'.repeat(40),report:any={purposeReview:summarized()};report.authenticity=createVerifiedAuthenticity(report,secret);expect(verifyVerifiedAuthenticity(report,secret)).toBe(true);
 const t=structuredClone(report);t.purposeReview.readerSummary.blocks[0].text='Changed.';expect(verifyVerifiedAuthenticity(t,secret)).toBe(false);
 const legacy:any={purposeReview:analysis()};legacy.authenticity=createVerifiedAuthenticity(legacy,secret);expect(verifyVerifiedAuthenticity(legacy,secret)).toBe(true);
});
it('shows the purpose table first, then the labeled report-level summary; per-purpose claims, counterevidence and qualifiers stay in each row',()=>{
 for(const locale of ['ko','en'] as const){
  const saved=summarized(locale),html=renderToStaticMarkup(createElement(ReportTopSummary,{report:{purposeReview:saved}} as any)),t=reportCopy(locale);
  const rowOf=(id:string)=>html.match(new RegExp('<tr class="report-purpose-row-detail" id="purpose-row-'+id+'"[\\s\\S]*?</tr>'))![0],top=html.replace(/<tr class="report-purpose-row-detail"[\s\S]*?<\/tr>/g,'');
  expect(top.indexOf('report-purpose-table')).toBeLessThan(top.indexOf(SUMMARY));expect(top).toContain(t.reportSummary);expect(top).toContain('data-claim="reader_summary"');expect(top).toContain('after.js:1-7');expect(top).toContain('body.js:3-9');
  for(const purpose of ['Reject unsupported formats','Keep body validation'])expect(top).toContain(purpose);expect(top).toContain(locale==='ko'?'>코드 일치</span>':'>Source aligned</span>');
  for(const original of [GATE,KEEP,SCOPE,'Unless attachValidation is set.'])expect(top).not.toContain(original);
  expect(rowOf(A)).toContain(GATE);expect(rowOf(A)).not.toContain(KEEP);for(const original of [KEEP,SCOPE,'Unless attachValidation is set.'])expect(rowOf(B)).toContain(original);
  expect(rowOf(B)).toContain(locale==='ko'?'반대 근거':'Counterevidence');
  for(const format of ['text','markdown'] as const){
   const all=formatPurposeReview(saved,{format}),main=formatPurposeReview(saved,{format,part:'main'}),t=reportCopy(locale),detail=all.slice(all.indexOf(t.details));
   expect(main).toContain(SUMMARY);expect(main).not.toContain(GATE);expect(main).not.toContain(KEEP);expect(main.indexOf('Reject unsupported formats')).toBeLessThan(main.indexOf(SUMMARY));
   expect(all.indexOf(SUMMARY)).toBeLessThan(all.indexOf(GATE));expect(all.indexOf(GATE)).toBeLessThan(all.indexOf(KEEP));
   for(const part of [GATE,KEEP,t.fit.supports,t.fit.unknown,t.counterEvidence])expect(detail).toContain(part);expect(main).toContain(t.fit.supports);expect(main).toContain(t.fit.unknown);
  }
 }
 // Legacy per-unit writer reports render in the same table; the writer block stays in its own row, not in a report-level summary.
 const legacy=analysis();(legacy.clauses[0] as any).readerPresentation={version:1,title:null,changes:[{text:'Writer block',from:['change:0'],evidenceRefs:[r1]}],essentials:[]};
 const html=renderToStaticMarkup(createElement(ReportTopSummary,{report:{purposeReview:legacy}} as any));expect(html.match(new RegExp('<tr class="report-purpose-row-detail" id="purpose-row-'+A+'"[\\s\\S]*?</tr>'))![0]).toContain('Writer block');expect(html).not.toContain('reader_summary');
 const plain=renderToStaticMarkup(createElement(ReportTopSummary,{report:{purposeReview:analysis()}} as any));expect(plain).toContain('Format gate');expect(plain.match(new RegExp('<tr class="report-purpose-row-detail" id="purpose-row-'+A+'"[\\s\\S]*?</tr>'))![0]).toContain(GATE);
});
it('marks a summary block as the code-view origin for any of its multi-purpose refs',()=>{
 const saved=summarized(),readable=new Set([r1,r2,r3]);
 for(const ref of [r1,r2]){const html=renderToStaticMarkup(createElement(ReportTopSummary,{report:{purposeReview:saved},readCode:{readable,onRead:()=>{},selected:{id:ref,origin:{clauseId:'',kind:'reader_summary',index:0}}}} as any));
  expect(html).toMatch(/report-claim is-code-origin" data-claim="reader_summary"/);expect(html.match(/is-code-origin/g)).toHaveLength(1);}
});

const dirs:string[]=[];afterEach(()=>{for(const d of dirs.splice(0))rmSync(d,{recursive:true,force:true});});
it('summary lab: strips earlier reader layers, records one call with timing and a readable report, caps at four, keeps files owner-only',async()=>{
 const {createSummaryLab,baseAnalysis}=await import('../../scripts/reader-summary-lab');
 expect(()=>createSummaryLab(process.cwd()+'/x')).toThrow('lab_dir_outside_tmp');
 const dir=mkdtempSync(join(tmpdir(),'summary-lab-test-'));dirs.push(dir);const lab=createSummaryLab(dir),input=join(dir,'analysis.json');
 const prior=structuredClone(analysis()) as any;prior.clauses[0].readerPresentation={version:1,title:null,changes:[{text:'Writer block',from:['change:0'],evidenceRefs:[r1]}],essentials:[]};prior.readerWriting={version:1,model:'deepseek-flash',effort:'high',wallMs:1,totalMs:2,input:1,output:1,reasoning:null};
 writeFileSync(input,JSON.stringify(prior));expect(baseAnalysis(prior)).toEqual(analysis());
 let t=0;const writer=vi.fn(async(review:PurposeReview)=>{t+=1500;const p=projectSummaryWriter(freezeReaderAnalysis(review),wire());if(p.status!=='ok')throw new Error('fixture');return {presentation:p,usage,wallMs:1500};});
 const a=await lab.run('pr45',input,{writer,now:()=>t});
 expect(a).toMatchObject({n:1,outcome:'ok',wallMs:1500,units:2,summary:[{text:SUMMARY,refs:['fixture/after.js:1-7','fixture/body.js:3-9']}]});
 const txt=readFileSync(join(dir,'summary-01-pr45.txt'),'utf8');expect(txt.indexOf(SUMMARY)).toBeLessThan(txt.indexOf(GATE));expect(txt).not.toContain('Writer block');
 const prev=process.env.DEEPSEEK_API_KEY;delete process.env.DEEPSEEK_API_KEY;
 try{expect((await lab.run('pr45',input)).outcome).toBe('failed');}finally{if(prev!==undefined)process.env.DEEPSEEK_API_KEY=prev;}
 await lab.run('b',input,{writer});await lab.run('c',input,{writer});
 await expect(lab.run('d',input,{writer})).rejects.toThrow('lab_summary_cap');expect(lab.ledger().map(r=>r.outcome)).toEqual(['ok','failed','ok','ok']);
 for(const f of readdirSync(dir).filter(f=>f!=='analysis.json'))expect(statSync(join(dir,f)).mode&0o777).toBe(0o600);expect(statSync(dir).mode&0o777).toBe(0o700);
});

it('keeps the public writer error codes and records a closed rejection reason with counts only, for each existing refusal branch',async()=>{
 const call=async(body:string)=>{const fetchFn=async()=>Response.json({model:'deepseek-flash',status:'completed',usage:{input_tokens:30,output_tokens:20,total_tokens:50,output_tokens_details:{reasoning_tokens:10}},output:[{type:'message',content:[{type:'output_text',text:body}]}]});
  try{await withPaidAnalysis('summary-reject',()=>createPurposeReaderWriter({apiKey:'test',fetchFn:fetchFn as any,format:'summary'})(analysis(),new AbortController().signal));}catch(error){return error as Error;}throw new Error('accepted');};
 const v=(edit:(w:any)=>void)=>{const w:any=wire();edit(w);return JSON.stringify(w);};
 const LONG='x'.repeat(601);
 const cases:[string,string,object][]=[
  ['{not json','json',{}],
  [v(w=>w.summary[0].verdict='supports'),'schema',{blocks:1,keyword:'additionalProperties'}],
  [v(w=>w.summary[0].from=[]),'schema',{blocks:1,keyword:'minItems',field:'from'}],
  [v(w=>w.summary[0].text='api_key=fixture_secret_value'),'secret_pattern',{blocks:1}],
  [v(w=>w.summary[0].text=LONG),'schema',{blocks:1,maxTextChars:601,keyword:'maxLength',field:'text'}],
  [v(w=>w.summary[0].text='internal\nline'),'unsafe_text',{blocks:1}],
  [v(w=>w.summary[0].from.push({clauseId:A,address:'change:0'})),'duplicate_from',{blocks:1}],
  [v(w=>w.summary[0].from[1].address='scope:3'),'unknown_pair',{blocks:1}],
  [v(w=>{w.summary[0].from[0]={clauseId:B,address:'summary:0'};}),'unknown_pair',{blocks:1}]];
 for(const [body,reason,counts] of cases){const error=await call(body);expect(error.message).toBe('purpose_writer_invalid');const r=readerWriterRejection(error)!;expect(r).toMatchObject({reason,...counts});expect(JSON.stringify(r)).not.toMatch(/fixture_secret|xxxx|leading|verdict/);}
 const cannot=await call(JSON.stringify({status:'cannot_write',reason:'insufficient_description'}));expect(cannot.message).toBe('purpose_writer_cannot_write');expect(readerWriterRejection(cannot)).toEqual({reason:'cannot_write',cannotWrite:'insufficient_description'});
 // A rejected output is never turned into a stored summary.
 const {createSummaryLab}=await import('../../scripts/reader-summary-lab');const dir=mkdtempSync(join(tmpdir(),'summary-lab-test-'));dirs.push(dir);const input=join(dir,'analysis.json');writeFileSync(input,JSON.stringify(analysis()));
 const lab=createSummaryLab(dir),bad=await lab.run('reject',input,{writer:async(review:PurposeReview)=>{projectSummaryWriter(freezeReaderAnalysis(review),JSON.parse(v(w=>w.summary[0].text=LONG)));throw new Error('unreachable');}});
 expect(bad).toMatchObject({outcome:'failed',rejection:{reason:'schema',keyword:'maxLength',field:'text',blocks:1,maxTextChars:601},summary:null,savedHash:null});
 expect(readFileSync(join(dir,'summary-01-reject.json'),'utf8')).not.toContain(LONG);expect(readdirSync(dir)).not.toContain('summary-01-reject.txt');
});
