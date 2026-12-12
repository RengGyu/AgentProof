import {it,expect,vi} from 'vitest';
import {createHash} from 'node:crypto';
import {renderToStaticMarkup} from 'react-dom/server';
import {createElement} from 'react';
import * as contract from './purpose-contract';
import {compilePurposeSpec,buildPurposeSources} from './purpose-spec';
import {capturePurposeDiffIndex} from './purpose-github';
import {assessPurpose} from './purpose-assessment';
import {purposeRequestSchema,purposeProviderInput,purposeWireSchema} from './purpose-provider';
import {generateVerificationReportV2FromInput} from './verifier';
import {isPurposeReview,isPurposeReviewForSummary} from './purpose-summary';
import {formatPurposeReview} from './shared-report-copy';
import {createVerifiedAuthenticity,verifyVerifiedAuthenticity} from './report-authenticity';
import {ReportTopSummary} from '../components/ReportTopSummary';
// Same synthetic PR as the v2 reader-point tests; a two-line head file gives two selectable evidence ranges.
const head='a'.repeat(40),base='b'.repeat(40),secret='s'.repeat(40);
const input:any={title:'Retain pending work',description:'Keep work pending unless cancelled. Retain it for retries. Notes describe a standalone example.',taskText:'',url:'https://github.com/example/work/pull/9',repositoryPrivate:false,changedFiles:[{path:'queue.py',status:'modified',patch:'@@ -1 +1 @@\n-discard()\n+retain()'}],checks:[],logs:[],sourceProvenance:{version:1,origin:'github_snapshot',headSha:head,baseSha:base,evidenceCapturedAt:'2026-10-25T00:00:00Z',inputFingerprint:{version:1,algorithm:'sha256',value:'c'.repeat(64),coverage:'github_metadata'}}};
capturePurposeDiffIndex(input,input.changedFiles.map((f:any)=>({filename:f.path,patch:f.patch})),{baseRefSha:base,diffBaseSha:base,headSha:head});
const source=buildPurposeSources(input),ref=source.spans[0].id;
const spec=compilePurposeSpec(input,{goals:[{sourceRefs:[ref],clauses:['Keep pending work','Retain work for retry','Standalone background'].map((expectedObservable,i)=>({sourceRefs:[ref],expectedObservable,conditions:i===0?['unless cancelled']:i===1?['when retrying']:[],exceptions:i===1?['except expired work']:[],obligation:'required',evidenceNeed:'behavioral'}))}],contextRefs:source.spans.slice(1).map(s=>s.id),unprocessedSourceRefs:[],ambiguities:[]});
const ids=spec.goals[0].clauses.map(c=>c.id);
const CODE='retain()\n# pending until complete\n';
function backend(){return {manifest:async(_s:any,revision:string)=>{const content=revision===head?CODE:'discard()\n';return {repository:'example/work',revision,treeSha:'d'.repeat(40),complete:true,entries:[{path:'queue.py',mode:'100644' as const,size:Buffer.byteLength(content),blobSha:createHash('sha1').update('blob '+Buffer.byteLength(content)+'\0'+content).digest('hex')}]};},readBlob:async(e:any,revision:string)=>{const content=revision===head?CODE:'discard()\n';return {path:e.path,revision,blobSha:e.blobSha,content,complete:true,bytesRead:Buffer.byteLength(content)};}};}
// Points carry the condition, exception and negation in the same sentence; unconfirmed has no lines to cite.
const POINT0='Pending work stays queued unless it is cancelled.',POINT1='A retry keeps the work, except work that has expired, which is not retried.';
const OPEN='Whether expired work is removed elsewhere is not shown in the selected lines.';
function wireV3(evidence:any[]):any{const [a,b]=evidence.map(e=>e.id);return {units:[{candidateClauseIds:ids.slice(0,2),implementation:'supports',title:'Keep unfinished work for retries',
 points:[{text:POINT0,evidenceRefs:[a]},{text:POINT1,evidenceRefs:[b??a]}],unconfirmed:[{text:OPEN,evidenceRefs:[]}],counterEvidenceRefs:[]}],contextClauseIds:[ids[2]]};}
type Opts={edit?:(v:any)=>any;locale?:'en'|'ko';counter?:boolean;writer?:any};
async function runV3({edit=v=>v,locale='ko',counter=false,writer}:Opts={}){
 const finals:any[]=[];
 const provider=vi.fn(async(q:any)=>{if(q.stage==='locate'){const l=q.localization;const file=l.initial?.changed?.find((f:any)=>f.side==='head')?.id;
   return l.round===0?{actions:[{targetId:file,startLine:1,endLine:1,clauseId:ids[0]},{targetId:file,startLine:2,endLine:2,clauseId:ids[1]}],clauses:[],stopReason:'continue'}
    :{actions:[],clauses:ids.map(clauseId=>({clauseId,evidenceRefs:l.selectionSources.map((e:any)=>e.id),counterEvidenceRefs:counter&&clauseId===ids[1]?[l.selectionSources.at(-1).id]:[]})),stopReason:'selected'};}
  finals.push(q);return contract.parsePurposeUnitsWire(edit(wireV3(q.evidence)),'purpose_units_v3');});
 const result=await assessPurpose(input,generateVerificationReportV2FromInput(input),{mode:'advisory',flow:'explore_final_v1',finalFormat:'purpose_units_v3',frozenSpec:spec,provider,reportLanguage:locale,readCurrentInput:async()=>input,localization:{mode:'ai',backend:backend()},...(writer?{readerWriter:writer}:{})} as any);
 return {...result,finals};
}
const evidence=[{id:'pe_'+'1'.repeat(24)},{id:'pe_'+'2'.repeat(24)}];

it('parses v3 into the existing slots: title as purpose and summary, points as the main body, unconfirmed kept; derived refs are the point union',()=>{
 const u=contract.parsePurposeUnitsWire(wireV3(evidence),'purpose_units_v3').units[0];
 expect(u.purpose).toBe('Keep unfinished work for retries');expect(u.changeSummary).toEqual({text:'Keep unfinished work for retries',evidenceRefs:evidence.map(e=>e.id)});
 expect(u.evidenceRefs).toEqual(evidence.map(e=>e.id));
 expect(u.changeObservations).toEqual([{basis:'model_interpretation',text:POINT0,evidenceRefs:[evidence[0].id]},{basis:'model_interpretation',text:POINT1,evidenceRefs:[evidence[1].id]}]);
 expect(u.testObservations).toEqual([]);expect(u.unconfirmed).toEqual([{text:OPEN,evidenceRefs:[]}]);
 for(const k of ['scopeNotes','evidenceNotes','readerPointMemberRefs'])expect(u).not.toHaveProperty(k);
 // No points: no title refs are invented.
 const empty=wireV3(evidence);empty.units[0].points=[];expect(contract.parsePurposeUnitsWire(empty,'purpose_units_v3').units[0]).not.toHaveProperty('changeSummary');
 // v2-only keys, a point without refs, or v3 under another parser are rejected.
 for(const bad of [(v:any)=>v.units[0].purpose='x',(v:any)=>v.units[0].evidenceNotes=[],(v:any)=>v.units[0].points[0].evidenceRefs=[],(v:any)=>delete v.units[0].unconfirmed,(v:any)=>v.units[0].unconfirmed[0].why='x']){const v=wireV3(evidence);bad(v);expect(()=>contract.parsePurposeUnitsWire(v,'purpose_units_v3')).toThrow('purpose_final_wire_schema');}
 for(const other of ['purpose_units_v1','purpose_units_v2'] as const)expect(()=>contract.parsePurposeUnitsWire(wireV3(evidence),other)).toThrow('purpose_final_wire_schema');
});
it('constrains v3 request IDs to supplied candidates and evidence, fits the DeepSeek wire subset, and allows no points without evidence',()=>{
 const schema:any=contract.purposeFinalRequestSchema(spec,evidence,'purpose_units_v3'),row=schema.properties.units.items;
 expect(row.required).toEqual(['candidateClauseIds','implementation','title','points','unconfirmed','counterEvidenceRefs']);
 expect(row.properties.candidateClauseIds.items.enum).toEqual(ids);expect(schema.properties.contextClauseIds.items.enum).toEqual(ids);
 for(const refs of [row.properties.points.items.properties.evidenceRefs,row.properties.unconfirmed.items.properties.evidenceRefs,row.properties.counterEvidenceRefs])expect(refs.items.enum).toEqual(evidence.map(e=>e.id));
 expect(row.properties.points.items.properties.evidenceRefs.minItems).toBe(1);expect(row.properties.unconfirmed.items.properties.evidenceRefs.minItems).toBeUndefined();
 expect(()=>purposeWireSchema(schema)).not.toThrow();
 const none:any=contract.purposeFinalRequestSchema(spec,[],'purpose_units_v3');expect(none.properties.units.items.properties.points.maxItems).toBe(0);
});
it('sends the v3 prompt with the thin final view only for v3; older formats keep their text',()=>{
 const ev=[{id:evidence[0].id,path:'queue.py',side:'head',revision:head,startLine:1,endLine:1,content:'retain()'}];
 const request:any={stage:'assess',flow:'explore_final_v1',finalFormat:'purpose_units_v3',sources:source,spec,evidence:ev,coverage:{omittedEvidence:[],candidateCounterEvidence:[]},reportLanguage:'ko'};
 const [system,user]=purposeProviderInput(request),text=String(system.content);
 for(const rule of ['Write the report a developer new to this PR reads first','one observable rule per point, with the condition, exception, negation or value','state each outcome','a test case supports that case and does not define a rule','unconfirmed: only what the selected evidence cannot establish','Keep actual counterevidence in counterEvidenceRefs and the affected point','Do not claim execution','assign every candidate exactly once','Unit keys: candidateClauseIds, implementation, title, points, unconfirmed, counterEvidenceRefs.','Korean'])expect(text).toContain(rule);
 // No v1/v2 writing roles leak into v3.
 for(const v2 of ['readerPoints','evidenceNotes','scopeNotes','changeObservations','testObservations','changeSummary'])expect(text).not.toContain(v2);
 expect(JSON.stringify(JSON.parse(String(user.content)).spec)).not.toMatch(/unless cancelled|when retrying|except expired work|Keep pending work/);
 expect(String(purposeProviderInput({...request,finalFormat:'purpose_units_v2'})[0].content)).toContain('readerPoints');
 expect(String(purposeProviderInput({...request,finalFormat:'purpose_units_v2'})[0].content)).not.toContain('Write the report a developer new to this PR reads first');
 expect((purposeRequestSchema(request) as any).properties.units.items.properties).toHaveProperty('points');
});
it('stores title, points and unconfirmed without a writer call; author purpose and qualifiers stay in details; the stored review has no source text',async()=>{
 const writer=vi.fn();const r=await runV3({writer}),review=r.report.purposeReview!;
 expect(writer).not.toHaveBeenCalled();expect(r.metrics!.stageTimes.map((s:any)=>s.stage)).not.toContain('write');
 expect(isPurposeReview(review)).toBe(true);expect(isPurposeReviewForSummary(review,r.report.purposeAssessmentSummary)).toBe(true);
 const c=review.clauses[0];expect(review.clauses).toHaveLength(1);
 expect(c.purpose).toBe('Keep unfinished work for retries');expect(c.changeSummary?.text).toBe('Keep unfinished work for retries');
 expect(c.changeDescriptions.map(d=>d.text)).toEqual([POINT0,POINT1]);expect(c.testDescriptions).toEqual([]);expect(c.unconfirmed).toEqual([{text:OPEN,evidenceRefs:[]}]);
 expect(c.implementation).toBe('supports');expect(c.intentMembers?.map(m=>[m.purpose,m.conditions,m.exceptions])).toEqual([['Keep pending work',['unless cancelled'],[]],['Retain work for retry',['when retrying'],['except expired work']]]);
 for(const k of ['evidenceNotes','scopeNotes','readerPresentation'])expect(c).not.toHaveProperty(k);expect(review).not.toHaveProperty('readerWriting');
 expect(JSON.stringify(review)).not.toContain('# pending until complete');
 expect(r.finals).toHaveLength(1);expect(r.finals[0].finalFormat).toBe('purpose_units_v3');
});
it('renders unconfirmed under the points, labelled 남은 확인 on screen and 확인되지 않음 in text and Markdown, with no empty location list; English uses Left to confirm and Not confirmed',async()=>{
 const r=await runV3(),html=renderToStaticMarkup(createElement(ReportTopSummary,{report:r.report} as any));
 // In the row details: points, then the screen label for what is left and its item; E89 moves what the PR asks for (qualifiers) behind the More details fold.
 const row=html.match(/<tr class="report-purpose-row-detail"[\s\S]*?<\/tr>/)![0],p0=row.indexOf(POINT0),p1=row.indexOf(POINT1),label=row.indexOf('남은 확인'),open=row.indexOf(OPEN),qualifier=row.indexOf('unless cancelled');
 expect(p0).toBeGreaterThan(-1);expect(p1).toBeGreaterThan(p0);expect(label).toBeGreaterThan(p1);expect(open).toBeGreaterThan(label);expect(row.indexOf('report-row-details-fold')).toBeGreaterThan(open);expect(qualifier).toBeGreaterThan(row.indexOf('report-row-details-fold'));
 expect(html).toMatch(/data-claim="unconfirmed"[^>]*><p>[^<]+<\/p><\/div>/);
 expect(html.replace(row,'')).not.toContain('unless cancelled');
 for(const format of ['text','markdown'] as const){const out=formatPurposeReview(r.report.purposeReview!,{format});const a=out.indexOf(POINT1),b=out.indexOf('확인되지 않음'),c=out.indexOf(OPEN.replace(/\./g,''));expect(a).toBeGreaterThan(-1);expect(b).toBeGreaterThan(a);expect(c).toBeGreaterThan(b);}
 const en=await runV3({locale:'en'});const enHtml=renderToStaticMarkup(createElement(ReportTopSummary,{report:en.report} as any));expect(enHtml).toContain('Left to confirm');expect(enHtml).not.toContain('Not confirmed');expect(row).not.toContain('확인되지 않음');expect(formatPurposeReview(en.report.purposeReview!)).toContain('Not confirmed');
});
it('keeps actual counterevidence: a candidate counter link must reach its unit and is rendered as counterevidence beside the points',async()=>{
 // The locator label is provisional: the unit must keep that acquired source, and only the final decides whether it is counterevidence.
 await expect(runV3({counter:true,edit:v=>{v.units[0].points[1].evidenceRefs=[...v.units[0].points[0].evidenceRefs];return v;}})).rejects.toThrow('purpose_final_counter_reference');
 expect((await runV3({counter:true})).report.purposeReview!.clauses[0].counterEvidenceRefs??[]).toHaveLength(0);
 const r=await runV3({counter:true,edit:v=>{v.units[0].counterEvidenceRefs=[v.units[0].points[1].evidenceRefs[0]];v.units[0].implementation='contradicts';return v;}});
 const c=r.report.purposeReview!.clauses[0];expect(c.counterEvidenceRefs).toHaveLength(1);expect(c.implementation).toBe('contradicts');
 const html=renderToStaticMarkup(createElement(ReportTopSummary,{report:r.report} as any));expect(html.indexOf('반대 근거')).toBeGreaterThan(html.indexOf(POINT1));
});
it('rejects partition, unknown evidence IDs and duplicate candidates; a supports unit without points is stored as unknown with its unconfirmed items',async()=>{
 await expect(runV3({edit:v=>{v.contextClauseIds=[];return v;}})).rejects.toThrow('purpose_final_clause_reference');
 await expect(runV3({edit:v=>{v.contextClauseIds=[ids[0],ids[2]];return v;}})).rejects.toThrow('purpose_final_clause_reference');
 await expect(runV3({edit:v=>{v.units[0].points[0].evidenceRefs=['pe_'+'9'.repeat(24)];return v;}})).rejects.toThrow('purpose_final_reference');
 await expect(runV3({edit:v=>{v.units[0].unconfirmed[0].evidenceRefs=['pe_'+'9'.repeat(24)];return v;}})).rejects.toThrow('purpose_final_reference');
 // Existing fail-closed rule: a report whose only unit cites nothing is not stored.
 await expect(runV3({edit:v=>{v.units[0].points=[];return v;}})).rejects.toThrow('purpose_no_citable_material');
 // A second requested outcome with no grounded point stays visible as unknown, with what could not be confirmed.
 const r=await runV3({edit:v=>{v.units=[{...v.units[0],candidateClauseIds:[ids[0]]},{candidateClauseIds:[ids[1]],implementation:'supports',title:'Retry expired work',points:[],unconfirmed:[{text:OPEN,evidenceRefs:[]}],counterEvidenceRefs:[]}];v.units[0].unconfirmed=[];return v;}});
 const [a,b]=r.report.purposeReview!.clauses;
 expect(a.implementation).toBe('supports');expect(a).not.toHaveProperty('unconfirmed');
 expect(b.implementation).toBe('unknown');expect(b.changeDescriptions).toEqual([]);expect(b.unconfirmed).toEqual([{text:OPEN,evidenceRefs:[]}]);expect(b).not.toHaveProperty('changeSummary');
 expect(r.assessment!.limitations).toContain('purpose_interpretation_unavailable');expect(isPurposeReview(r.report.purposeReview)).toBe(true);
 const html=renderToStaticMarkup(createElement(ReportTopSummary,{report:r.report} as any)),second=html.indexOf('Retry expired work');
 expect(second).toBeGreaterThan(-1);expect(html.indexOf(OPEN)).toBeGreaterThan(second);expect(html.slice(second)).not.toContain('report-fit-status tone-fit');
});
it('stored unconfirmed must have safe text, known unique refs and no extra keys; legacy v2 reports stay valid and render without it',async()=>{
 const review=(await runV3()).report.purposeReview!;
 for(const mutate of [(v:any)=>v.clauses[0].unconfirmed[0].text='api_key=fixture_secret_value',(v:any)=>v.clauses[0].unconfirmed[0].text='line\nbreak',(v:any)=>v.clauses[0].unconfirmed[0].evidenceRefs=['pe_'+'f'.repeat(24)],(v:any)=>v.clauses[0].unconfirmed=[],(v:any)=>v.clauses[0].unconfirmed[0].raw='x',(v:any)=>{const id=v.references[0].id;v.clauses[0].unconfirmed[0].evidenceRefs=[id,id];},(v:any)=>v.clauses[0].unconfirmed=Array.from({length:9},()=>({text:'x',evidenceRefs:[]}))]){const changed=structuredClone(review);mutate(changed);expect(isPurposeReview(changed)).toBe(false);}
 const cited=structuredClone(review);cited.clauses[0].unconfirmed![0].evidenceRefs=[review.references[0].id];expect(isPurposeReview(cited)).toBe(true);
 const legacy=structuredClone(review);delete legacy.clauses[0].unconfirmed;
 (legacy.clauses[0] as any).readerPresentation={version:1,title:null,changes:[{text:'Writer block',from:['change:0'],evidenceRefs:legacy.clauses[0].changeDescriptions[0].evidenceRefs}],essentials:[]};
 expect(isPurposeReview(legacy)).toBe(true);
 const html=renderToStaticMarkup(createElement(ReportTopSummary,{report:{...(await runV3()).report,purposeReview:legacy}} as any));expect(html).toContain('Writer block');expect(html).not.toContain('확인되지 않음');
});
it('signs a v3 report with the unchanged HMAC: tampering with unconfirmed fails, a legacy report without the field still verifies',async()=>{
 const r=await runV3(),report:any={...r.report};report.authenticity=createVerifiedAuthenticity(report,secret);
 expect(verifyVerifiedAuthenticity(report,secret)).toBe(true);
 const tampered=structuredClone(report);tampered.purposeReview.clauses[0].unconfirmed[0].text='Changed.';expect(verifyVerifiedAuthenticity(tampered,secret)).toBe(false);
 const legacy=structuredClone(r.report) as any;delete legacy.purposeReview.clauses[0].unconfirmed;legacy.authenticity=createVerifiedAuthenticity(legacy,secret);
 expect(verifyVerifiedAuthenticity(legacy,secret)).toBe(true);expect(isPurposeReview(legacy.purposeReview)).toBe(true);
});
