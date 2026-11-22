import {withPurposeMeasurement,type PurposeMeasurementEvent} from './purpose-measurement';
import {it,expect,vi} from 'vitest';
import Ajv from 'ajv';
import {mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {renderToStaticMarkup} from 'react-dom/server';
import {createElement} from 'react';
import * as contract from './purpose-contract';
import {compilePurposeSpec,buildPurposeSources} from './purpose-spec';
import {capturePurposeDiffIndex} from './purpose-github';
import {assessPurpose,type PurposeAssessmentOptions} from './purpose-assessment';
import {purposeFailureDiagnostic} from './purpose-failure';
import {freezeReaderAnalysis,projectRowsWriter} from './purpose-reader-writing';
import {purposeRequestSchema,purposeProviderInput} from './purpose-provider';
import {generateVerificationReportV2FromInput} from './verifier';
import {isPurposeReview,purposeVisibleClauses} from './purpose-summary';
import {formatPurposeReview,purposeTableRows} from './shared-report-copy';
import {ReportTopSummary} from '../components/ReportTopSummary';
const head='a'.repeat(40),base='b'.repeat(40);
const input:any={title:'Retain pending work',description:'Keep work pending unless cancelled. Retain it for retries. Notes describe a standalone example.',taskText:'',url:'https://github.com/example/work/pull/9',repositoryPrivate:false,changedFiles:[{path:'queue.py',status:'modified',patch:'@@ -1 +1 @@\n-discard()\n+retain()'}],checks:[],logs:[],sourceProvenance:{version:1,origin:'github_snapshot',headSha:head,baseSha:base,evidenceCapturedAt:'2026-10-25T00:00:00Z',inputFingerprint:{version:1,algorithm:'sha256',value:'c'.repeat(64),coverage:'github_metadata'}}};
capturePurposeDiffIndex(input,input.changedFiles.map((f:any)=>({filename:f.path,patch:f.patch})),{baseRefSha:base,diffBaseSha:base,headSha:head});
const source=buildPurposeSources(input),ref=source.spans[0].id;
const spec=compilePurposeSpec(input,{goals:[{sourceRefs:[ref],clauses:['Keep pending work','Retain work for retry','Standalone background'].map((expectedObservable,i)=>({sourceRefs:[ref],expectedObservable,conditions:i===0?['unless cancelled']:i===1?['when retrying']:[],exceptions:i===1?['except expired work']:[],obligation:'required',evidenceNeed:'behavioral'}))}],contextRefs:source.spans.slice(1).map(s=>s.id),unprocessedSourceRefs:[],ambiguities:[]});
const ids=spec.goals[0].clauses.map(c=>c.id);
function backend(sourceNote='pending until complete',headSource='retain()',baseSource='discard()'){
 const read=(revision:string)=>revision===head?`${headSource}\n# ${sourceNote}\n`:baseSource+'\n';
 return {manifest:async(_s:any,revision:string)=>{const content=read(revision);return {repository:'example/work',revision,treeSha:'d'.repeat(40),complete:true,entries:[{path:'queue.py',mode:'100644' as const,size:Buffer.byteLength(content),blobSha:createHash('sha1').update('blob '+Buffer.byteLength(content)+'\0'+content).digest('hex')}]};},readBlob:async(e:any,revision:string)=>{const content=read(revision);return {path:e.path,revision,blobSha:e.blobSha,content,complete:true,bytesRead:Buffer.byteLength(content)};}};
}

// Synthetic v2 wire: one reader point linked to member qualifiers, one code note explaining it.
function wireV2(evidence:any[],clauseIds=ids):any{const id=evidence[0]?.id;return {units:[{candidateClauseIds:clauseIds.slice(0,2),purpose:'Retain work until completion',implementation:'supports',evidenceRefs:[id],counterEvidenceRefs:[],changeSummary:{text:'Keep unfinished work',evidenceRefs:[id]},scopeNotes:[],
 readerPoints:[{text:'Pending work stays queued unless cancelled; retries keep it except expired work.',evidenceRefs:[id],memberRefs:[{clauseId:clauseIds[0],part:'condition',index:0},{clauseId:clauseIds[1],part:'exception',index:0}]}],
 evidenceNotes:[{kind:'mechanism',explainsPointIndexes:[0],text:'The queue path now calls retain() instead of discard().',evidenceRefs:[id]}]}],contextClauseIds:[clauseIds[2]]};}
async function runV2(edit=(v:any,_evidence?:any[])=>v,locale:'en'|'ko'='ko',acquired=false,options:Pick<PurposeAssessmentOptions,'readerWriter'|'frozenSpec'|'qualifierAssessment'|'readCurrentInput'>&{sourceNote?:string;onFinal?:(q:any)=>void;shareEvidence?:boolean;shareBase?:boolean;headSource?:string;baseSource?:string;fixtureInput?:typeof input;contextBase?:boolean}={}){
 const {frozenSpec=spec,readerWriter,sourceNote,qualifierAssessment,onFinal,shareEvidence=true,shareBase=false,headSource,baseSource,fixtureInput=input,readCurrentInput=async()=>fixtureInput,contextBase=false}=options,clauseIds=frozenSpec.goals[0].clauses.map(c=>c.id);
 const provider=vi.fn(async(q:any)=>{if(q.stage==='locate'){const l=q.localization;return l.round===0?{actions:l.initial.changed.filter((f:any)=>f.side==='head'||acquired).map((f:any)=>({targetId:f.id,startLine:1,endLine:f.side==='head'?2:1,clauseId:clauseIds[0]})),clauses:[],stopReason:'continue'}:{actions:[],clauses:clauseIds.map((clauseId,i)=>({clauseId,evidenceRefs:l.selectionSources.filter((e:any)=>e.side==='head'?(shareEvidence||i===0):contextBase&&i===2).map((e:any)=>e.id),counterEvidenceRefs:acquired&&!contextBase&&(i===1||shareBase&&i===0)?l.selectionSources.filter((e:any)=>e.side==='base').map((e:any)=>e.id):[]})),stopReason:'selected'};}
  expect(q.finalFormat).toBe('purpose_units_v2');onFinal?.(q);return contract.parsePurposeUnitsWire(edit(wireV2(q.evidence.filter((e:any)=>e.side==='head'),clauseIds),q.evidence),'purpose_units_v2');});
 return assessPurpose(fixtureInput,generateVerificationReportV2FromInput(fixtureInput),{mode:'advisory',flow:'explore_final_v1',finalFormat:'purpose_units_v2',frozenSpec,provider,readerWriter,qualifierAssessment,reportLanguage:locale,readCurrentInput,localization:{mode:'ai',backend:backend(sourceNote,headSource,baseSource)}});
}

const attestingSource='SETTING = "設定と履歴"; NAME = "王小明"';
async function signReaderReport(result:Awaited<ReturnType<typeof runV2>>,fixtureInput:typeof input=input) {
 const {prepareTenantDetailReportForStorage}=await import('./server-report-store');
 const {projectTenantPersistedReport,decodeTenantPersistedReport}=await import('./tenant-report-validation');
 const {validateRuntimeReportBoundary}=await import('./report-runtime-validation');
 expect(validateRuntimeReportBoundary({boundary:'generated_private_full',input:fixtureInput,report:result.report}).valid).toBe(true);
 const signingSecret='fixture-signing-secret',stored=projectTenantPersistedReport(prepareTenantDetailReportForStorage(result.report,'verified_agentproof',signingSecret),signingSecret);
 const decoded=decodeTenantPersistedReport(stored,{signingSecret,createdAt:'2026-10-29T00:00:00Z'});
 if(decoded.status!=='valid')throw new Error('fixture_report_invalid');
 return decoded.report as import('./types').VerificationReportV2;
}
it.each([
 ['purpose','処理を続ける','purpose','kana'],
 ['purpose','「処理を続けます。」','purpose','kana'],
 ['changeSummary','同期処理完全修正','text','han'],
 ['evidenceNotes','유지 결과를 かな 상태로 표시한다.','text','kana'],
] as const)('blocks script-attested foreign assess %s before a new Korean report can be signed',async(field,value,fieldCategory,scriptCategory)=>{
 const save=vi.fn(signReaderReport);
 const result=await runV2(v=>{
  if(field==='purpose')v.units[0].purpose=value;
  else if(field==='changeSummary')v.units[0].changeSummary.text=value;
  else v.units[0].evidenceNotes[0].text=value;
  return v;
 },'ko',false,{sourceNote:attestingSource+'; 処理を続けます。'}).then(save).catch(error=>error);
 expect.soft(result instanceof Error,'signed fixture was returned instead of a rejection').toBe(true);
 expect.soft(save.mock.calls.length,'started signing').toBe(0);
 expect(purposeFailureDiagnostic(result)).toMatchObject({stage:'assess',code:'purpose_language_mismatch',languageFailure:{fieldCategory,scriptCategory}});
});
it('validates a retained candidate qualifier in the writerless projection before saving',async()=>{
 const clauses=spec.goals[0].clauses.map(({id:_id,canonicalRequirementIds:_canonical,...c},i)=>i===0?{...c,conditions:['履歴を残す']}:c);
 const frozenSpec=compilePurposeSpec(input,{goals:[{sourceRefs:[ref],clauses}],contextRefs:source.spans.slice(1).map(s=>s.id),unprocessedSourceRefs:[],ambiguities:[]});
 const save=vi.fn(signReaderReport);
 const result=await runV2(v=>v,'ko',false,{sourceNote:attestingSource,frozenSpec}).then(save).catch(error=>error);
 expect.soft(result instanceof Error,'signed fixture was returned instead of a rejection').toBe(true);
 expect.soft(save.mock.calls.length,'started signing').toBe(0);
 expect(purposeFailureDiagnostic(result)).toMatchObject({stage:'assess',phase:'projection',code:'purpose_language_mismatch',languageFailure:{fieldCategory:'conditions',scriptCategory:'kana'}});
});
const writerFixture=(change:string,note:string):NonNullable<PurposeAssessmentOptions['readerWriter']>=>async review=>{
 const frozen=freezeReaderAnalysis(review);
 const presentation=projectRowsWriter(frozen,{status:'ok',rows:[{clauseId:review.clauses[0].clauseId,result:{text:change,from:['change:0']},conditions:[{text:note,from:['change:0']}],details:[]}]});
 if(presentation.status!=='ok')throw new Error('fixture_writer_invalid');
 return {presentation,usage:{input:20,output:10,total:30,cachedInput:null,reasoning:0},wallMs:0,model:'gpt-6.1-terra'};
};
it.each(['result','note'] as const)('discards foreign writer %s after attachment and signs the original assessment',async field=>{
 const text='同期処理が完了した',readerWriter=vi.fn(writerFixture(field==='result'?text:'대기 작업을 유지한다.',field==='note'?text:'기록을 추가한다.'));
 const fresh=vi.fn(async()=>input);
 const result=await runV2(v=>v,'ko',false,{sourceNote:attestingSource,readerWriter,readCurrentInput:fresh});
 const saved=await signReaderReport(result),draft=(await runV2(v=>v,'ko',false,{sourceNote:attestingSource})).report.purposeReview!;
 expect(result.assessment?.state).toBe('limited');
 expect(saved.purposeReview?.completionFallbacks).toEqual([{origin:'writer_cannot_write',reason:'language_mismatch'}]);
 expect(saved.purposeReview?.clauses).toEqual(draft.clauses);
 expect(saved.purposeReview?.references).toEqual(draft.references);
 expect(saved.purposeReview?.readerWriting).toBeUndefined();
 expect(readerWriter).toHaveBeenCalledOnce();expect(fresh).toHaveBeenCalledOnce();
});
it('preserves Korean purpose, bounded Hanja names and glosses, and exact technical literals through signed saving',async()=>{
 const purpose='왕소명(王小明) 담당자가 작업(作業)을 확인한다.',change='API가 `SETTING` 값 “設定と履歴”를 유지한다.',note='王小明 담당자에게 `設定と履歴` 설정을 보여 준다.';
 const r=await runV2(v=>{v.units[0].purpose=purpose;v.units[0].changeSummary.text=change;return v;},'ko',false,{sourceNote:attestingSource,readerWriter:writerFixture(change,note)});
 const saved=await signReaderReport(r),row=saved.purposeReview!.clauses[0];
 expect(row.purpose).toBe(purpose);
 expect(row.changeSummary?.text).toBe(change);
 expect(row.readerRow?.change.text).toBe(change);
 expect(row.readerRow?.notes[0].text).toBe(note);
 const rendered=renderToStaticMarkup(createElement(ReportTopSummary,{report:saved} as any));
 expect(rendered).toContain(purpose);
 expect(rendered).toContain('設定と履歴');
});
const evidence=[{id:'pe_'+'1'.repeat(24)}];
it('parses v2 reader points into the main-body slot and keeps notes and member links separate; v1 parsing is unchanged',()=>{
 const parsed=contract.parsePurposeUnitsWire(wireV2(evidence),'purpose_units_v2').units[0];
 expect(parsed.changeObservations).toEqual([{basis:'model_interpretation',text:'Pending work stays queued unless cancelled; retries keep it except expired work.',evidenceRefs:[evidence[0].id]}]);
 expect(parsed.testObservations).toEqual([]);expect(parsed.evidenceNotes).toEqual([{kind:'mechanism',explainsPointIndexes:[0],text:'The queue path now calls retain() instead of discard().',evidenceRefs:[evidence[0].id]}]);
 expect(parsed.readerPointMemberRefs).toEqual([[{clauseId:ids[0],part:'condition',index:0},{clauseId:ids[1],part:'exception',index:0}]]);
 const withoutRefs=wireV2(evidence);delete withoutRefs.units[0].readerPoints[0].memberRefs;expect(contract.parsePurposeUnitsWire(withoutRefs,'purpose_units_v2').units[0]).not.toHaveProperty('readerPointMemberRefs');
 for(const bad of [(v:any)=>v.units[0].readerPoints[0].why='x',(v:any)=>v.units[0].evidenceNotes[0].kind='summary',(v:any)=>v.units[0].changeObservations=[]]){const v=wireV2(evidence);bad(v);expect(()=>contract.parsePurposeUnitsWire(v,'purpose_units_v2')).toThrow('purpose_final_wire_schema');}
 expect(()=>contract.parsePurposeUnitsWire(wireV2(evidence))).toThrow('purpose_final_wire_schema');
});
it('constrains v2 request IDs to supplied candidates and evidence, and allows no points without evidence',()=>{
 const schema:any=contract.purposeFinalRequestSchema(spec,evidence,'purpose_units_v2'),row=schema.properties.units.items.properties;
 // New requests do not ask for member addresses; an extra memberRefs key is outside the request schema.
 expect(row.readerPoints.items.properties).not.toHaveProperty('memberRefs');expect(row.readerPoints.items.required).toEqual(['text','evidenceRefs']);
 expect(row.readerPoints.items.properties.evidenceRefs.items.enum).toEqual([evidence[0].id]);expect(row.evidenceNotes.items.properties.evidenceRefs.items.enum).toEqual([evidence[0].id]);
 expect(row).not.toHaveProperty('changeObservations');expect(row).not.toHaveProperty('testObservations');
 const none:any=contract.purposeFinalRequestSchema(spec,[],'purpose_units_v2');expect(none.properties.units.items.properties.readerPoints.maxItems).toBe(0);expect(none.properties.units.items.properties.evidenceNotes.maxItems).toBe(0);
});
it('stores reader points as the main body with notes linked to their point, rendered folded beside it and copied after it',async()=>{
 const r=await runV2(),review=r.report.purposeReview!;expect(isPurposeReview(review)).toBe(true);
 const c=review.clauses[0];expect(c.changeDescriptions.map(d=>d.text)).toEqual(['Pending work stays queued unless cancelled; retries keep it except expired work.']);expect(c.testDescriptions).toEqual([]);
 expect(c.evidenceNotes).toEqual([{kind:'mechanism',explainsPointIndexes:[0],text:'The queue path now calls retain() instead of discard().',evidenceRefs:c.changeDescriptions[0].evidenceRefs}]);
 expect(c.intentMembers?.map(m=>m.conditions)).toEqual([['unless cancelled'],['when retrying']]);
 const html=renderToStaticMarkup(createElement(ReportTopSummary,{report:r.report} as any));
 const notes=html.match(/<details id="point-notes-[^"]*" class="report-point-notes">[\s\S]*?<\/details>/g)??[];expect(notes).toHaveLength(1);expect(notes[0]).toContain('코드·테스트 근거');expect(notes[0]).toContain('The queue path now calls retain()');
 expect(html.replace(notes[0]!,'')).not.toContain('The queue path now calls retain()');expect(html.indexOf('report-point-notes')).toBeGreaterThan(html.indexOf('Pending work stays queued'));
 for(const format of ['text','markdown'] as const){const out=formatPurposeReview(review,{format});const point=out.indexOf('Pending work stays queued'),label=out.indexOf('코드·테스트 근거'),note=out.indexOf('The queue path now calls retain()');expect(point).toBeGreaterThan(-1);expect(label).toBeGreaterThan(point);expect(note).toBeGreaterThan(label);}
 const en=await runV2(v=>v,'en');expect(renderToStaticMarkup(createElement(ReportTopSummary,{report:en.report} as any))).toContain('Code and test evidence');
});
it('rejects v2 notes for missing points and member links to non-members or missing qualifiers before projection',async()=>{
 await expect(runV2(v=>{v.units[0].evidenceNotes[0].explainsPointIndexes=[1];return v;})).rejects.toThrow('purpose_final_note_reference');
 await expect(runV2(v=>{v.units[0].readerPoints[0].memberRefs=[{clauseId:ids[2],part:'purpose',index:0}];return v;})).rejects.toThrow('purpose_final_member_reference');
 await expect(runV2(v=>{v.units[0].readerPoints[0].memberRefs=[{clauseId:ids[0],part:'condition',index:1}];return v;})).rejects.toThrow('purpose_final_member_reference');
 await expect(runV2(v=>{v.units[0].readerPoints[0].memberRefs=[{clauseId:ids[0],part:'exception',index:0}];return v;})).rejects.toThrow('purpose_final_member_reference');
});
it('stored notes must explain an existing point with known refs and safe text; legacy rows without notes stay valid',async()=>{
 const review=(await runV2()).report.purposeReview!;
 for(const mutate of [(v:any)=>v.clauses[0].evidenceNotes[0].explainsPointIndexes=[3],(v:any)=>v.clauses[0].evidenceNotes[0].text='api_key=fixture_secret_value',(v:any)=>v.clauses[0].evidenceNotes[0].evidenceRefs=['pe_'+'f'.repeat(24)],(v:any)=>v.clauses[0].evidenceNotes=[],(v:any)=>v.clauses[0].evidenceNotes[0].rawCode='x',(v:any)=>v.clauses[0].evidenceNotes[0].text='line\nbreak']){const changed=structuredClone(review);mutate(changed);expect(isPurposeReview(changed)).toBe(false);}
 const legacy=structuredClone(review);delete (legacy.clauses[0] as any).evidenceNotes;expect(isPurposeReview(legacy)).toBe(true);
 const html=renderToStaticMarkup(createElement(ReportTopSummary,{report:{...(await runV2()).report,purposeReview:legacy}} as any));expect(html).not.toContain('report-point-notes');expect(html).toContain('Pending work stays queued');
});
it('sends v2 writing roles only for the v2 format',()=>{
 const text=(format:any)=>String(purposeProviderInput({stage:'assess',flow:'explore_final_v1',finalFormat:format,spec,evidence} as any)[0].content);
 const v2=text('purpose_units_v2');
 for(const rule of ['The initial clauses are reading candidates, not a finalized checklist','Do not generate a second mechanism or before/after explanation of the same point','evidenceNotes may add a distinct assertion from a supplied test; otherwise use []','evidenceNotes use kind test only','Test-only and documentation changes can be outcomes themselves','never a list of files or paths','readerPoints contain model interpretations with supporting evidenceRefs','explainsPointIndexes'])expect(v2).toContain(rule);
 for(const rule of ['provisional exploration labels, not final relations','The server retains these acquired source IDs as neutral evidenceRefs in their candidate unit','Base-revision evidence is not counterevidence merely because','Put actual counterexamples in counterEvidenceRefs','Do not infer support from reclassification'])expect(v2).toContain(rule);
 expect(v2).not.toContain('Include each member counter ref');
 for(const removed of ['memberRef keys','readerPoints are what a reader must know'])expect(v2).not.toContain(removed);
 expect(text('purpose_units_v1')).not.toContain('readerPoints');
});

it('sends the final model candidate IDs and author spans without the first model restatements; validation keeps the original spec',()=>{
 const sources=buildPurposeSources(input),coverage={omittedEvidence:[],candidateCounterEvidence:[{clauseId:ids[1],counterEvidenceRefs:[]}]};
 const ev=[{id:'pe_'+'1'.repeat(24),path:'queue.py',side:'head',revision:head,startLine:1,endLine:2,content:'retain()\n# pending until complete'}];
 const request:any={stage:'assess',flow:'explore_final_v1',finalFormat:'purpose_units_v2',sources,spec,evidence:ev,coverage,reportLanguage:'ko'};
 const sent=JSON.parse(String(purposeProviderInput(request)[1].content));
 expect(sent.spec.goals[0].clauses).toEqual(spec.goals[0].clauses.map(c=>({id:c.id,sourceRefs:c.sourceRefs})));
 expect(sent.spec.goals[0]).toMatchObject({id:spec.goals[0].id,sourceRefs:spec.goals[0].sourceRefs,authority:spec.goals[0].authority});
 for(const key of ['coverage','finalFormat','reportLanguage'])expect(sent[key]).toEqual(request[key]);
 // Author span text/ids/authority and evidence code/location are sent; server-only hashes and alias copies are not.
 expect(sent.sources.documents.flatMap(({sourceUnitId,kind,authority,spans}:any)=>spans.map((s:any)=>({...s,sourceUnitId,kind,authority})))).toEqual(sources.spans.map(({textHash:_h,canonicalAliases:_a,...s}:any)=>s));expect(sent.evidence).toEqual(request.evidence);
 for(const key of ['version','sourceBundleHash','headSha','baseSha','unprocessedSourceRefs','ambiguities'])expect(sent.spec[key]).toEqual((spec as any)[key]);
 expect(JSON.stringify(sent.spec)).not.toMatch(/unless cancelled|when retrying|except expired work|Keep pending work|canonicalRequirementIds|evidenceNeed|obligation/);
 expect(JSON.stringify(sources)).toContain('unless cancelled');
 const schema:any=purposeRequestSchema(request);expect(schema.properties.units.items.properties.candidateClauseIds.items.enum).toEqual(ids);
 // purpose, locate and the older final formats keep their full request.
 for(const other of [{...request,finalFormat:'purpose_units_v1'},{...request,finalFormat:undefined},{stage:'locate',flow:'explore_final_v1',spec,sources}])expect(JSON.parse(String(purposeProviderInput(other)[1].content)).spec).toEqual(JSON.parse(JSON.stringify(spec)));
 const before=Buffer.byteLength(JSON.stringify(request)),after=Buffer.byteLength(String(purposeProviderInput(request)[1].content));expect(after).toBeLessThan(before);
 process.stdout.write(`FINAL_INPUT_BYTES ${JSON.stringify({before,after,specBefore:Buffer.byteLength(JSON.stringify(spec)),specAfter:Buffer.byteLength(JSON.stringify(sent.spec))})}\n`);
});
it('still validates an older response memberRefs against the original spec',async()=>{
 await expect(runV2(v=>{v.units[0].readerPoints[0].memberRefs=[{clauseId:ids[0],part:'condition',index:1}];return v;})).rejects.toThrow('purpose_final_member_reference');
 await expect(runV2(v=>{delete v.units[0].readerPoints[0].memberRefs;return v;})).resolves.toBeTruthy();
});
const twoPoints=(notes:(id:string)=>any[])=>(v:any)=>{const id=v.units[0].evidenceRefs[0];v.units[0].readerPoints=[{text:'Pending work stays queued unless cancelled.',evidenceRefs:[id]},{text:'Retries keep pending work except expired work.',evidenceRefs:[id]}];v.units[0].evidenceNotes=notes(id);return v;};
const count=(text:string,part:string)=>text.split(part).length-1;
it('shows a note shared by several points once, under its first point, and links the later point to it in UI, Copy and Markdown',async()=>{
 const r=await runV2(twoPoints(id=>[{kind:'mechanism',explainsPointIndexes:[0,1],text:'SHAREDNOTE retain() replaces discard().',evidenceRefs:[id]}]));
 const html=renderToStaticMarkup(createElement(ReportTopSummary,{report:r.report} as any));
 expect(count(html,'SHAREDNOTE')).toBe(1);expect(count(html,'<details id="point-notes-')).toBe(1);expect(html).toContain('변경 1번 항목과 같은 코드·테스트 근거');
 expect(html.indexOf('SHAREDNOTE')).toBeLessThan(html.indexOf('Retries keep pending work'));expect(html.indexOf('변경 1번 항목과 같은 코드·테스트 근거')).toBeGreaterThan(html.indexOf('Retries keep pending work'));
 for(const format of ['text','markdown'] as const){const out=formatPurposeReview(r.report.purposeReview!,{format});expect(count(out,'SHAREDNOTE')).toBe(1);expect(out.indexOf('변경 1번 항목과 같은 코드·테스트 근거')).toBeGreaterThan(out.indexOf('Retries keep pending work'));}
 expect(r.report.purposeReview!.clauses[0].evidenceNotes).toHaveLength(1);
});
it('groups byte-identical duplicate note objects for display only, keeps distinct notes separate, and marks the merged note for either stored index',async()=>{
 const dup=await runV2(twoPoints(id=>[0,1].map(i=>({kind:'test',explainsPointIndexes:[i],text:'DUPNOTE expects four calls.',evidenceRefs:[id]}))));
 const stored=dup.report.purposeReview!;expect(stored.clauses[0].evidenceNotes).toHaveLength(2);
 const selected=renderToStaticMarkup(createElement(ReportTopSummary,{report:dup.report,readCode:{readable:new Set(stored.references.map(r=>r.id)),onRead:()=>{},selected:{id:stored.references[0].id,origin:{clauseId:stored.clauses[0].clauseId,kind:'note',index:1}}}} as any));
 expect(count(selected,'DUPNOTE')).toBe(1);expect(selected).toContain('report-point-note is-code-origin');
 const variants=await runV2(twoPoints(id=>[{kind:'test',explainsPointIndexes:[0],text:'SAMETEXT note.',evidenceRefs:[id]},{kind:'mechanism',explainsPointIndexes:[1],text:'SAMETEXT note.',evidenceRefs:[id]}]));
 expect(count(renderToStaticMarkup(createElement(ReportTopSummary,{report:variants.report} as any)),'SAMETEXT')).toBe(2);
 const legacy=structuredClone(variants.report);delete (legacy.purposeReview!.clauses[0] as any).evidenceNotes;const legacyHtml=renderToStaticMarkup(createElement(ReportTopSummary,{report:legacy} as any));expect(legacyHtml).not.toContain('report-point-note');expect(legacyHtml).not.toContain('같은 코드·테스트 근거');
});

it.each(['evidence','point','note','summary','scope'] as const)('retains a provisional base counter in its candidate unit as %s without forcing the counter label',where=>{
 const h:any={id:'pe_'+'1'.repeat(24),path:'queue.py',side:'head',revision:head,startLine:1,endLine:1,content:'retain()'},b:any={...h,id:'pe_'+'2'.repeat(24),side:'base',revision:base,content:'discard()'};
 const v=wireV2([h]),u=v.units[0];
 if(where==='evidence')u.evidenceRefs.push(b.id);
 if(where==='point')u.readerPoints[0].evidenceRefs.push(b.id);
 if(where==='note')u.evidenceNotes[0].evidenceRefs.push(b.id);
 if(where==='summary')u.changeSummary.evidenceRefs.push(b.id);
 if(where==='scope')u.scopeNotes.push({text:'The supplied earlier state is comparison material.',evidenceRefs:[b.id]});
 const links=[{clauseId:ids[1],counterEvidenceRefs:[b.id]}],request={spec,evidence:[h,b],links},before=JSON.stringify(request);
 const parsed=contract.parsePurposeUnitsWire(v,'purpose_units_v2');
 expect(contract.validatePurposeUnits(parsed,spec,[h,b],links)).toBe(parsed);expect(parsed.units[0].counterEvidenceRefs).toEqual([]);expect(parsed.units[0].implementation).toBe('supports');expect(JSON.stringify(request)).toBe(before);
});
it('keeps genuine counters and independent unknowns unchanged, and rejects missing, unknown or context-hidden counter candidates',()=>{
 const h:any={id:'pe_'+'1'.repeat(24),path:'queue.py',side:'head',revision:head,startLine:1,endLine:1,content:'retain()'},b:any={...h,id:'pe_'+'2'.repeat(24),side:'base',revision:base,content:'discard()'};
 const links=[{clauseId:ids[1],counterEvidenceRefs:[b.id]}],v=wireV2([h]);
 v.units[0].candidateClauseIds=[ids[0]];v.units.push({...structuredClone(v.units[0]),candidateClauseIds:[ids[1]],purpose:'Independent unknown outcome',implementation:'unknown',counterEvidenceRefs:[b.id]});
 v.units[0].readerPoints[0].memberRefs=[{clauseId:ids[0],part:'condition',index:0}];v.units[1].readerPoints[0].memberRefs=[{clauseId:ids[1],part:'exception',index:0}];
 const validate=(v:any,ls=links,ev=[h,b])=>contract.validatePurposeUnits(contract.parsePurposeUnitsWire(v,'purpose_units_v2'),spec,ev,ls);
 expect(validate(v).units.map(u=>u.implementation)).toEqual(['supports','unknown']);expect(validate(v).units[1].counterEvidenceRefs).toEqual([b.id]);
 const genuine=structuredClone(v);genuine.units[1].implementation='contradicts';expect(validate(genuine).units[1].implementation).toBe('contradicts');
 const missing=structuredClone(v);missing.units[1].counterEvidenceRefs=[];expect(()=>validate(missing)).toThrow('purpose_final_counter_reference');
 const otherUnit=structuredClone(missing);otherUnit.units[0].evidenceRefs.push(b.id);expect(()=>validate(otherUnit)).toThrow('purpose_final_counter_reference');
 const hidden=structuredClone(v);hidden.units.pop();hidden.contextClauseIds.push(ids[1]);hidden.units[0].evidenceRefs.push(b.id);expect(()=>validate(hidden)).toThrow('purpose_final_counter_reference');
 const unknown=structuredClone(v);unknown.units[1].evidenceRefs.push('pe_'+'f'.repeat(24));expect(()=>validate(unknown)).toThrow('purpose_final_reference');
 expect(()=>validate(v,[{clauseId:ids[1],counterEvidenceRefs:['pe_'+'f'.repeat(24)]}])).toThrow('purpose_final_counter_reference');
 expect(()=>validate(v,[{clauseId:'pc_'+'f'.repeat(24),counterEvidenceRefs:[b.id]}])).toThrow('purpose_final_counter_reference');
 expect(()=>validate(v,links,[h])).toThrow('purpose_final_reference');
});

it('new v2 generation requests accept distinct test notes or no notes, while the read parser still accepts legacy mechanism notes',()=>{
 const request:any={stage:'assess',flow:'explore_final_v1',finalFormat:'purpose_units_v2',sources:source,spec,evidence};
 const validate=new Ajv().compile(purposeRequestSchema(request));
 const legacy=wireV2(evidence);delete legacy.units[0].readerPoints[0].memberRefs;
 const before=JSON.stringify(legacy);
 // New requests also require sourceNotes and sourceAssessment; with those present, only the legacy note kind is refused.
 const modern=structuredClone(legacy);Object.assign(modern.units[0],{sourceNotes:[],sourceAssessment:{additionalRequirements:[],excludedClaims:[]}});
 expect(validate(modern)).toBe(false);expect(validate.errors?.every(e=>e.keyword==='enum')).toBe(true);expect(validate(legacy)).toBe(false);
 expect(contract.parsePurposeUnitsWire(legacy,'purpose_units_v2').units[0].evidenceNotes?.[0].kind).toBe('mechanism');
 expect(JSON.stringify(legacy)).toBe(before);
 const withTest=structuredClone(modern);withTest.units[0].evidenceNotes=[{kind:'test',explainsPointIndexes:[0],text:'The supplied assertion checks pending work is retained unless cancelled.',evidenceRefs:[evidence[0].id]}];
 expect(validate(withTest)).toBe(true);expect(contract.parsePurposeUnitsWire(withTest,'purpose_units_v2').units[0].evidenceNotes).toEqual(withTest.units[0].evidenceNotes);
 const empty=structuredClone(withTest);empty.units[0].evidenceNotes=[];expect(validate(empty)).toBe(true);
 expect(contract.parsePurposeUnitsWire(empty,'purpose_units_v2').units[0].evidenceNotes).toEqual([]);
 for(const edit of [(v:any)=>v.units[0].evidenceNotes[0].evidenceRefs=['pe_unissued'],(v:any)=>v.units[0].readerPoints[0].evidenceRefs=['pe_unissued']]){const v=structuredClone(withTest);edit(v);expect(validate(v)).toBe(false);}
});

it.each(['en','ko'] as const)('replaces the v2 note task in %s without changing the input, other formats or locale rules',reportLanguage=>{
 const request:any={stage:'assess',flow:'explore_final_v1',finalFormat:'purpose_units_v2',reportLanguage,sources:source,spec,evidence},before=JSON.stringify(request),prompt=String(purposeProviderInput(request)[0].content);
 expect(prompt).toContain(`Write reader-facing prose in ${reportLanguage==='ko'?'Korean':'English'}.`);
 for(const rule of ['In readerPoints, record the sourced change or result','necessary condition, exception, negation, uncertainty or material counterevidence','Do not generate a second mechanism or before/after explanation','distinct assertion from a supplied test; otherwise use []','Preserve independent outcomes and the before/head references needed to establish them','keep independently requested outcomes separate','Put actual counterexamples in counterEvidenceRefs'])expect(prompt).toContain(rule);
 for(const removed of ['kind (mechanism or test)','implementation steps, illustrative inputs or return objects','When several points use the same proof'])expect(prompt).not.toContain(removed);
 expect(JSON.stringify(request)).toBe(before);
 for(const finalFormat of [undefined,'purpose_units_v1','purpose_units_v3'] as const)expect(String(purposeProviderInput({...request,finalFormat})[0].content)).not.toContain('distinct assertion from a supplied test; otherwise use []');
});

it('the real provider decoder enforces test-only new requests but the legacy reader still reads the identical mechanism wire',async()=>{
 const {prepareDeepSeekPurposeRequest,decodeDeepSeekPurposeResponse}=await import('./purpose-provider-deepseek');
 const q:any={stage:'assess',flow:'explore_final_v1',finalFormat:'purpose_units_v2',sources:source,spec,evidence};
 const signal=new AbortController().signal,prepared=prepareDeepSeekPurposeRequest(q,{model:'deepseek-flash',effort:'high'},signal);
 const sent=JSON.parse(prepared.bodyJson);expect(sent.text.format.schema.properties.units.items.properties.evidenceNotes.items.properties.kind.enum).toEqual(['test']);
 const v=wireV2(evidence);delete v.units[0].readerPoints[0].memberRefs;
 const response=(wire:any)=>({model:'deepseek-flash',status:'completed',usage:{input_tokens:100,output_tokens:20,total_tokens:120,input_tokens_details:{cached_tokens:0},output_tokens_details:{reasoning_tokens:12}},output:[{type:'message',content:[{type:'output_text',text:JSON.stringify(wire)}]}]});
 const modern=structuredClone(v);Object.assign(modern.units[0],{sourceNotes:[],sourceAssessment:{additionalRequirements:[],excludedClaims:[]}});
 expect(()=>decodeDeepSeekPurposeResponse(prepared,response(modern),signal)).toThrow('purpose_provider_schema');
 expect(contract.parsePurposeUnitsWire(v,'purpose_units_v2').units[0].evidenceNotes?.[0].kind).toBe('mechanism');
 v.units[0].sourceNotes=[];v.units[0].sourceAssessment={additionalRequirements:[],excludedClaims:[]};v.units[0].evidenceNotes=[{kind:'test',explainsPointIndexes:[0],text:'The supplied assertion checks retention with a cancellation exception.',evidenceRefs:[evidence[0].id]}];
 const decoded:any=decodeDeepSeekPurposeResponse(prepared,response(v),signal);expect(decoded.value.units[0].evidenceNotes).toEqual(v.units[0].evidenceNotes);
 v.units[0].evidenceNotes=[];expect((decodeDeepSeekPurposeResponse(prepared,response(v),signal).value as any).units[0].evidenceNotes).toEqual([]);
});

it.each(['test','legacy_mechanism','none'] as const)('preserves %s through product projection, signed storage and Copy without changing body qualifiers',async kind=>{
 const {prepareTenantDetailReportForStorage}=await import('./server-report-store');const {projectTenantPersistedReport,decodeTenantPersistedReport}=await import('./tenant-report-validation');
 const result=await runV2(v=>{delete v.units[0].readerPoints[0].memberRefs;if(kind==='none')v.units[0].evidenceNotes=[];if(kind==='test')v.units[0].evidenceNotes=[{...v.units[0].evidenceNotes[0],kind:'test',text:'A distinct static assertion checks the cancellation exception.'}];return v;});
 const original=result.report.purposeReview!,saved=prepareTenantDetailReportForStorage(result.report,'verified_agentproof','fixture-signing-secret'),stored=projectTenantPersistedReport(saved,'fixture-signing-secret'),decoded=decodeTenantPersistedReport(stored,{signingSecret:'fixture-signing-secret',createdAt:'2026-10-29T00:00:00Z'});
 expect(decoded.status).toBe('valid');if(decoded.status!=='valid')throw Error('decode');expect((decoded.report as any).purposeReview).toEqual(original);
 expect(original.clauses[0].intentMembers?.flatMap(m=>[...m.conditions,...m.exceptions])).toEqual(['unless cancelled','when retrying','except expired work']);
 for(const format of ['text','markdown'] as const){const copy=formatPurposeReview(original,{format});for(const qualifier of ['unless cancelled','when retrying','except expired work'])expect(copy).toContain(qualifier);if(kind==='test')expect(copy).toContain('A distinct static assertion checks the cancellation exception.');}
 if(kind==='none')expect(original.clauses[0]).not.toHaveProperty('evidenceNotes');else{expect(original.clauses[0].evidenceNotes?.[0].kind).toBe(kind==='test'?'test':'mechanism');const tampered=structuredClone(stored);tampered.purposeReview!.clauses[0].evidenceNotes![0].text='Changed after signing.';expect(decodeTenantPersistedReport(tampered,{signingSecret:'fixture-signing-secret',createdAt:'2026-10-29T00:00:00Z'}).status).toBe('invalid');}
});

it('keeps a counter source bound through a test note and rejects missing IDs, bad point links and unsafe test prose',async()=>{
 const h:any={id:evidence[0].id,content:'head source'},b:any={id:'pe_'+'2'.repeat(24),content:'base source'},v=wireV2([h]),u=v.units[0],links=[{clauseId:ids[1],counterEvidenceRefs:[b.id]}];
 u.evidenceNotes=[{kind:'test',explainsPointIndexes:[0],text:'The supplied assertion distinguishes the exception.',evidenceRefs:[b.id]}];
 const parsed=contract.parsePurposeUnitsWire(v,'purpose_units_v2');expect(contract.validatePurposeUnits(parsed,spec,[h,b],links)).toBe(parsed);
 const missing=structuredClone(v);missing.units[0].evidenceNotes=[];expect(()=>contract.validatePurposeUnits(contract.parsePurposeUnitsWire(missing,'purpose_units_v2'),spec,[h,b],links)).toThrow('purpose_final_counter_reference');
 const realCounter=structuredClone(v);realCounter.units[0].counterEvidenceRefs=[b.id];expect(contract.validatePurposeUnits(contract.parsePurposeUnitsWire(realCounter,'purpose_units_v2'),spec,[h,b],links).units[0].counterEvidenceRefs).toEqual([b.id]);
 await expect(runV2(v=>{v.units[0].evidenceNotes[0].kind='test';v.units[0].evidenceNotes[0].evidenceRefs=['pe_unissued'];return v;})).rejects.toThrow('purpose_final_reference');
 await expect(runV2(v=>{v.units[0].evidenceNotes[0].kind='test';v.units[0].evidenceNotes[0].explainsPointIndexes=[1];return v;})).rejects.toThrow('purpose_final_note_reference');
 await expect(runV2(v=>{v.units[0].evidenceNotes[0].kind='test';v.units[0].evidenceNotes[0].text='invalid\u007ftext';return v;})).rejects.toThrow('purpose_projection_text');
});

// Generic source-retention fixtures: no model/source semantic repair is performed.
const retainedHead:any={id:'pe_'+'1'.repeat(24),path:'queue.py',side:'head',revision:head,startLine:1,endLine:1,content:'retain()'};
const retainedBase:any={...retainedHead,id:'pe_'+'2'.repeat(24),side:'base',revision:base,content:'discard()'};
const retainedLinks=[{clauseId:ids[1],counterEvidenceRefs:[retainedBase.id]}];
const retentionProposal=()=>contract.parsePurposeUnitsWire(wireV2([retainedHead]),'purpose_units_v2');
it('v2 preserves acquired source refs deterministically after raw validation, without changing any semantic field or the proposal',()=>{
 const raw=retentionProposal(),before=structuredClone(raw);Object.freeze(raw.units[0].evidenceRefs);Object.freeze(raw.units[0]);
 expect(()=>contract.validatePurposeUnits(raw,spec,[retainedHead,retainedBase],retainedLinks)).toThrow('purpose_final_counter_reference');
 const canonical=contract.normalizePurposeUnitsV2(raw,spec,[retainedHead,retainedBase],retainedLinks);
 const expected=structuredClone(before);expected.units[0].evidenceRefs.push(retainedBase.id);
 expect(canonical).toEqual(expected);expect(raw).toEqual(before);expect(canonical).not.toBe(raw);
 expect(canonical.units[0].counterEvidenceRefs).toEqual([]);expect(canonical.units[0].changeObservations).toEqual(before.units[0].changeObservations);
 expect(contract.normalizePurposeUnitsV2(canonical,spec,[retainedHead,retainedBase],retainedLinks)).toEqual(canonical);
});
it('keeps merged/multi-unit shared sources with their own candidates, stable order, genuine counters and independent unknowns',()=>{
 const other:any={...retainedBase,id:'pe_'+'3'.repeat(24)},raw=retentionProposal();raw.units[0].candidateClauseIds=[ids[0]];delete raw.units[0].readerPointMemberRefs;
 raw.units[0].implementation='contradicts';raw.units[0].counterEvidenceRefs=[retainedBase.id];
 raw.units.push({...structuredClone(raw.units[0]),candidateClauseIds:[ids[1]],purpose:'Independent requested outcome',implementation:'unknown',counterEvidenceRefs:[]});
 const links=[{clauseId:ids[0],counterEvidenceRefs:[other.id,retainedBase.id,other.id]},{clauseId:ids[1],counterEvidenceRefs:[retainedBase.id]}];
 const canonical=contract.normalizePurposeUnitsV2(raw,spec,[retainedHead,retainedBase,other],links);
 expect(canonical.units.map(u=>u.evidenceRefs)).toEqual([[retainedHead.id,other.id,retainedBase.id],[retainedHead.id,retainedBase.id]]);
 expect(canonical.units.map(u=>u.counterEvidenceRefs)).toEqual([[retainedBase.id],[]]);
 const semantic=(v:typeof raw)=>v.units.map(({evidenceRefs:_refs,...u})=>u);expect(semantic(canonical)).toEqual(semantic(raw));
 const merged=retentionProposal();expect(contract.normalizePurposeUnitsV2(merged,spec,[retainedHead,retainedBase,other],links).units[0].evidenceRefs).toEqual([retainedHead.id,other.id,retainedBase.id]);
});
it.each(['required','extra','unknown_ref','quote','duplicate','unissued_candidate','note','member','member_count'] as const)('v2 retention never repairs invalid raw %s',kind=>{
 const raw:any=retentionProposal(),u=raw.units[0];
 if(kind==='required')delete u.implementation;
 if(kind==='extra')u.authority='authoritative';
 if(kind==='unknown_ref')u.evidenceRefs.push('pe_unissued');
 if(kind==='quote')u.changeObservations=[{basis:'source_text',text:'not in the supplied source',evidenceRefs:[retainedHead.id]}];
 if(kind==='duplicate')raw.contextClauseIds.push(ids[0]);
 if(kind==='unissued_candidate')raw.contextClauseIds=['pc_unissued'];
 if(kind==='note')u.evidenceNotes[0].explainsPointIndexes=[1];
 if(kind==='member')u.readerPointMemberRefs=[[{clauseId:ids[2],part:'purpose',index:0}]];
 if(kind==='member_count')u.readerPointMemberRefs=[];
 const before=JSON.stringify(raw);expect(()=>contract.normalizePurposeUnitsV2(raw,spec,[retainedHead,retainedBase],retainedLinks)).toThrow(/purpose_final_/);expect(JSON.stringify(raw)).toBe(before);
});
it.each(['context','foreign_candidate','foreign_source','union_limit'] as const)('v2 retention rejects invalid acquired ownership or merged bounds: %s',kind=>{
 const raw=retentionProposal();let evidence:any[]=[retainedHead,retainedBase],links=structuredClone(retainedLinks);
 if(kind==='context'){raw.units[0].candidateClauseIds=[ids[0]];raw.contextClauseIds.push(ids[1]);}
 if(kind==='foreign_candidate')links[0].clauseId='pc_unissued';
 if(kind==='foreign_source')links[0].counterEvidenceRefs=['pe_unissued'];
 if(kind==='union_limit'){
  evidence=Array.from({length:17},(_,i)=>({...retainedHead,id:'pe_'+(i+1).toString(16).padStart(24,'0')}));
  raw.units[0].evidenceRefs=evidence.slice(0,16).map(e=>e.id);raw.units[0].changeObservations=[];raw.units[0].changeSummary=undefined;raw.units[0].evidenceNotes=[];raw.units[0].readerPointMemberRefs=[];
  links[0].counterEvidenceRefs=[evidence[16].id];
 }
 const before=JSON.stringify(raw);expect(()=>contract.normalizePurposeUnitsV2(raw,spec,evidence,links)).toThrow(/purpose_final_/);expect(JSON.stringify(raw)).toBe(before);
});
it.each(['purpose_units_v1','purpose_units_v3'] as const)('keeps %s on the original strict retention path',format=>{
 const v=format==='purpose_units_v3'?{units:[{candidateClauseIds:ids.slice(0,2),implementation:'supports',title:'Retain pending work',points:[{text:'Pending work stays queued.',evidenceRefs:[retainedHead.id]}],unconfirmed:[],counterEvidenceRefs:[]}],contextClauseIds:[ids[2]]}
 :{units:[{...wireV2([retainedHead]).units[0],changeObservations:[{basis:'model_interpretation',text:'Pending work stays queued.',evidenceRefs:[retainedHead.id]}],testObservations:[]}],contextClauseIds:[ids[2]]};
 if(format==='purpose_units_v1'){delete (v.units[0] as any).readerPoints;delete (v.units[0] as any).evidenceNotes;}
 const parsed=contract.parsePurposeUnitsWire(v,format);expect(()=>contract.validatePurposeUnits(parsed,spec,[retainedHead,retainedBase],retainedLinks)).toThrow('purpose_final_counter_reference');
});
it.each(['neutral','counter','no_interpretation'] as const)('active v2 projection/store/signature/Copy keeps acquired sources neutral and %s semantics unchanged',async kind=>{
 const r=await runV2((v,evidence)=>{if(kind==='counter'){v.units[0].implementation='contradicts';v.units[0].counterEvidenceRefs=[evidence!.find(e=>e.side==='base').id];}
  if(kind==='no_interpretation'){v.units[0].readerPoints=[];v.units[0].evidenceNotes=[];v.units[0].changeSummary=null;}
  return v;},'en',true);
 const review=r.report.purposeReview!,c=review.clauses[0],b=review.references.find(e=>e.side==='base')!;
 expect(c.evidenceRefs).toContain(b.id);expect(c.implementation).toBe(kind==='no_interpretation'?'unknown':kind==='counter'?'contradicts':'supports');
 expect(c.counterEvidenceRefs).toEqual(kind==='counter'?[b.id]:[]);
 expect(c.changeDescriptions.flatMap(d=>d.evidenceRefs)).not.toContain(b.id);
 const {purposeUnboundReferences}=await import('./shared-report-copy');expect(purposeUnboundReferences(c).includes(b.id)).toBe(kind!=='counter');
 const {prepareTenantDetailReportForStorage}=await import('./server-report-store');const {projectTenantPersistedReport,decodeTenantPersistedReport}=await import('./tenant-report-validation');
 const stored=projectTenantPersistedReport(prepareTenantDetailReportForStorage(r.report,'verified_agentproof','fixture-signing-secret'),'fixture-signing-secret');
 const decoded=decodeTenantPersistedReport(stored,{signingSecret:'fixture-signing-secret',createdAt:'2026-11-06T00:00:00Z'});expect(decoded.status).toBe('valid');
 if(decoded.status==='valid')expect((decoded.report as any).purposeReview).toEqual(review);
 const html=renderToStaticMarkup(createElement(ReportTopSummary,{report:r.report} as any));
 for(const format of ['text','markdown'] as const){const copy=formatPurposeReview(review,{format});expect(copy.includes('Selected locations')).toBe(kind!=='counter');expect(copy).toContain('queue.py');expect(copy.includes('Counterevidence')).toBe(kind==='counter');}
 expect(html.includes('Selected locations')).toBe(kind!=='counter');expect(html.includes('Counterevidence')).toBe(kind==='counter');
 const bad=structuredClone(stored);bad.purposeReview!.references.find(e=>e.id===b.id)!.revision=head;expect(decodeTenantPersistedReport(bad,{signingSecret:'fixture-signing-secret',createdAt:'2026-11-06T00:00:00Z'}).status).toBe('invalid');
 if(kind==='neutral'){
  const {freezeReaderAnalysis,prepareLunaReaderRequest}=await import('./purpose-reader-writing');
  const without=structuredClone(review);without.clauses[0].evidenceRefs=without.clauses[0].evidenceRefs!.filter(id=>id!==b.id);without.references=without.references.filter(e=>e.id!==b.id);
  const sources=(v:typeof review)=>v.references.map(e=>({...e,content:Array.from({length:e.endLine-e.startLine+1},()=>e.side==='head'?'synthetic head line':'synthetic base line').join('\n')}));
  const prepare=(v:typeof review)=>prepareLunaReaderRequest(freezeReaderAnalysis(v),new AbortController().signal,'rows',{sources:sources(v),model:'gpt-6.1-terra'});
  const before=prepare(without),after=prepare(review);expect(after.generationBody).toBe(before.generationBody);expect(after.countBody).toBe(before.countBody);expect(after.schema).toEqual(before.schema);
 }
});

const qualifierIds=spec.goals[0].clauses.slice(0,2).flatMap(contract.purposeMemberQualifiers).map(q=>q.id);
function mergedQualifierFit(v:any,evidence:any[],side='head') {
 const id=evidence.find(e=>e.side===side)?.id;
 v.units[0].qualifierVerdicts=qualifierIds.map(qualifierId=>({qualifierId,implementation:'supports',evidenceRefs:[id]}));
 return v;
}
const qualified={qualifierAssessment:'member_v1' as const};
it('preserves a merged positive when current source actually addresses all members’ conditions and exceptions',async()=>{
 const final=vi.fn();
 const result=await runV2((v,e)=>mergedQualifierFit(v,e!), 'en', false, {
  ...qualified,onFinal:final,
  headSource:'keep = pending and not cancelled and (not retrying or not expired)',
 });
 const q=final.mock.calls[0][0];
 const sent=JSON.parse(String(purposeProviderInput(q)[1].content));
 const members=sent.spec.goals[0].clauses;
 expect(members[0].qualifiers).toEqual([{id:qualifierIds[0],kind:'condition',text:'unless cancelled'}]);
 expect(members[1].qualifiers).toEqual([{id:qualifierIds[1],kind:'condition',text:'when retrying'},{id:qualifierIds[2],kind:'exception',text:'except expired work'}]);
 expect(members[0].qualifierEvidenceRefs).toEqual(members[1].qualifierEvidenceRefs);
 expect(members[0].qualifierEvidenceRefs).toHaveLength(1);
 const row=(purposeRequestSchema(q) as any).properties.units.items;
 expect(row.required).toContain('qualifierVerdicts');
 expect(row.properties.qualifierVerdicts).toMatchObject({maxItems:3,items:{additionalProperties:false,required:['qualifierId','implementation','evidenceRefs'],properties:{qualifierId:{enum:qualifierIds},evidenceRefs:{maxItems:4,items:{enum:members[0].qualifierEvidenceRefs}}}}});
 expect(String(purposeProviderInput(q)[0].content)).toContain('at least one current-head source');
 const stored=await signReaderReport(result);
 expect(stored.purposeReview?.clauses[0].implementation).toBe('supports');
 expect(stored.purposeAssessmentSummary?.goals[0].implementation).toBe('supports');
 expect(result.assessment?.overall).toBe('partial');
 expect(stored.purposeReview?.clauses[0]).not.toHaveProperty('qualifierVerdicts');
 expect(purposeTableRows(stored.purposeReview!)[0].verdict[0]).toBe('fit');
});
it.each(['missing-all','missing-exception','unknown','no-ref','base-only','other-member'] as const)('withholds merged support for %s qualifier evidence through storage and display',async scenario=>{
 const final=vi.fn();
 const result=await runV2((v,e)=>{
  mergedQualifierFit(v,e!,scenario==='base-only'?'base':'head');
  const unit=v.units[0];
  if(scenario==='missing-all')delete unit.qualifierVerdicts;
  if(scenario==='missing-exception')unit.qualifierVerdicts.pop();
  if(scenario==='unknown')unit.qualifierVerdicts.at(-1).implementation='unknown';
  if(scenario==='no-ref')unit.qualifierVerdicts.at(-1).evidenceRefs=[];
  return v;
 },'en',scenario==='base-only',{...qualified,shareEvidence:scenario!=='other-member',shareBase:scenario==='base-only',onFinal:final});
 if(scenario==='other-member'){
  const sent=JSON.parse(String(purposeProviderInput(final.mock.calls[0][0])[1].content));
  expect(sent.spec.goals[0].clauses[1].qualifierEvidenceRefs).toEqual([]);
 }
 const stored=await signReaderReport(result);
 expect(stored.purposeReview?.clauses[0].implementation).toBe('unknown');
 expect(stored.purposeAssessmentSummary?.goals[0].implementation).toBe('unknown');
 expect(result.assessment?.overall).toBe('unclear');
 expect(purposeTableRows(stored.purposeReview!)[0].verdict).toEqual(['partial','Needs confirmation']);
});
it.each(['duplicate','foreign-id','unissued-ref'] as const)('rejects %s qualifier claims before projection',async scenario=>{
 await expect(runV2((v,e)=>{
  mergedQualifierFit(v,e!);
  const verdicts=v.units[0].qualifierVerdicts;
  if(scenario==='duplicate')verdicts.push({...verdicts[0]});
  if(scenario==='foreign-id')verdicts[0].qualifierId=ids[2]+':condition:0';
  if(scenario==='unissued-ref')verdicts[0].evidenceRefs=['pe_'+'f'.repeat(24)];
  return v;
 },'en',false,qualified)).rejects.toThrow(scenario==='unissued-ref'?'purpose_final_reference':'purpose_final_member_reference');
});
it('retains an actual counterexample with its cited evidence when qualifier coverage is incomplete',async()=>{
 const result=await runV2((v,e)=>{
  const unit=v.units[0];
  unit.implementation='contradicts';unit.counterEvidenceRefs=[e!.find(x=>x.side==='head').id];unit.qualifierVerdicts=[];
  unit.readerPoints[0].text='Expired work is retained by the retry path.';
  return v;
 },'en',false,{...qualified,sourceNote:'retry blindly retains expired work'});
 const stored=await signReaderReport(result);
 expect(stored.purposeReview?.clauses[0]).toMatchObject({implementation:'contradicts',counterEvidenceRefs:[expect.any(String)]});
 expect(purposeTableRows(stored.purposeReview!)[0].verdict[0]).toBe('conflict');
});

const comparisonMode={qualifierAssessment:'member_comparison_v2' as const};
function compileComparisonFixture(fixtureInput:typeof input, members:{purpose:string;refs:string[];conditions?:string[];exceptions?:string[]}[]){
 const source=buildPurposeSources(fixtureInput),used=new Set(members.flatMap(m=>m.refs));
 return compilePurposeSpec(fixtureInput,{
  goals:[{sourceRefs:[...used],clauses:members.map(m=>({sourceRefs:m.refs,expectedObservable:m.purpose,conditions:m.conditions??[],exceptions:m.exceptions??[],obligation:'required',evidenceNeed:'behavioral'}))}],
  contextRefs:source.spans.filter(s=>!used.has(s.id)).map(s=>s.id),unprocessedSourceRefs:[],ambiguities:[],
 });
}
function pinnedInput(fields:object,diffBaseSha=base){
 const fixture=structuredClone({...input,...fields});
 capturePurposeDiffIndex(fixture,fixture.changedFiles.map((f:any)=>({filename:f.path,patch:f.patch})),{baseRefSha:base,diffBaseSha,headSha:head});
 return fixture;
}
function comparisonWire(v:any){
 for(const unit of v.units){delete unit.readerPoints[0].memberRefs;unit.qualifierVerdicts=[];unit.intentRelations=[];}
 v.contextClauseIds=v.contextClauseIds.filter(Boolean);
 return v;
}
it.each([
 ['missing-base','unknown'],['wrong-member-base','unknown'],['misclassified','unknown'],
 ['uncertain','unknown'],['ko-current-head-only','unknown'],['en-current-head-only','unknown'],
 ['en-verb-head-only','unknown'],['ko-verb-head-only','unknown'],['verified-diff-base','supports'],
 ['plain-new-output','supports'],['ko-data-preserve','supports'],
] as const)('checks prior behavior in the same original member at both revisions (%s)',async (scenario,expected)=>{
 const fixture=pinnedInput({},'e'.repeat(40));
 const explicit:Partial<Record<typeof scenario,string>>={
  'plain-new-output':'Preserve original bytes in new output',
  'ko-data-preserve':'파일의 원본 바이트를 보존한다.',
  'ko-current-head-only':'동작이 바뀌지 않는다.',
  'en-current-head-only':'Behavior stays the same.',
  'en-verb-head-only':'Preserve cleanup behavior.',
  'ko-verb-head-only':'정리 동작을 보존한다.',
 };
 const frozen=compileComparisonFixture(fixture,[
  {purpose:'Keep output cleanup',refs:[ref],conditions:[explicit[scenario]??'기존 동작을 그대로 유지한다.']},
  {purpose:'Keep retry output',refs:[ref],exceptions:['do not retry expired work']},
  {purpose:'Context',refs:[ref]},
 ]);
 const [first,second]=frozen.goals[0].clauses,compare=scenario!=='plain-new-output'&&scenario!=='ko-data-preserve';
 const final=vi.fn();
 const out=await runV2((v,e)=>{
  comparisonWire(v);
  const unit=v.units[0],headRef=e!.find(x=>x.side==='head').id,baseRef=e!.find(x=>x.side==='base');
  unit.qualifierVerdicts=[
   {qualifierId:contract.purposeMemberQualifiers(first)[0].id,implementation:'supports',comparison:scenario==='uncertain'?'uncertain':scenario==='misclassified'||!compare||scenario.endsWith('head-only')?'current':'preservation',evidenceRefs:[headRef,...(baseRef?[baseRef.id]:[])]},
   {qualifierId:contract.purposeMemberQualifiers(second)[0].id,implementation:'supports',comparison:'current',evidenceRefs:[headRef]},
  ];
  unit.readerPoints[0].text='The head controls what the cleanup writes.';
  return v;
 },'en',compare&&scenario!=='missing-base'&&!scenario.endsWith('head-only'),{
  ...comparisonMode,frozenSpec:frozen,fixtureInput:fixture,shareBase:scenario!=='wrong-member-base',
  onFinal:final,headSource:'cleanup(inputEnabled, preserveBytes)',baseSource:'cleanup(inputEnabled, preserveBytes)',
 });
 const wire=JSON.parse(String(purposeProviderInput(final.mock.calls[0][0])[1].content));
 expect(wire.spec.goals[0].clauses[0].qualifiers[0].requiresPriorState).toBe(compare);
 const signed=await signReaderReport(out,fixture);
 expect(signed.purposeReview?.clauses[0].implementation).toBe(expected);
 expect(signed.purposeAssessmentSummary?.goals[0].implementation).toBe(expected);
 if(scenario==='verified-diff-base')expect(signed.purposeReview?.references).toContainEqual(expect.objectContaining({side:'base',revision:'e'.repeat(40)}));
});
it('retains a real negative judgment with base and head source instead of inferring equality from two references',async()=>{
 const fixture=pinnedInput({});
 const frozen=compileComparisonFixture(fixture,[{purpose:'Keep cleanup unchanged',refs:[ref],conditions:['Cleanup remains unchanged.']},{purpose:'Retry',refs:[ref]},{purpose:'Context',refs:[ref]}]);
 const out=await runV2((v,e)=>{
  comparisonWire(v);const u=v.units[0],headRef=e!.find(x=>x.side==='head').id;
  u.implementation='contradicts';u.counterEvidenceRefs=[headRef];
  u.qualifierVerdicts=[{qualifierId:contract.purposeMemberQualifiers(frozen.goals[0].clauses[0])[0].id,implementation:'contradicts',comparison:'preservation',evidenceRefs:e!.map(x=>x.id)}];
  return v;
 },'en',true,{...comparisonMode,frozenSpec:frozen,fixtureInput:fixture,shareBase:true,headSource:'skip_cleanup(noInput)',baseSource:'always_cleanup()'});
 expect((await signReaderReport(out,fixture)).purposeReview?.clauses[0].implementation).toBe('contradicts');
});

function authorPairFixture(relation='conflicting',split=false){
 const issueRequirements=relation==='compatible'
  ?['For interactive output, produce color for debug sessions.','Keep the slash separator for imported names.']
  :relation==='independent'
  ?['Print monochrome output on paper.','For exported names, require an underscore separator.']
  :[split?'For interactive output, suppress color when debug is enabled and keep network records in memory.':'For interactive output, suppress color when debug is enabled.','For imported names, require an underscore separator.'];
 const fixture=pinnedInput({
  description:'- For interactive output, show color when debug is enabled'+(split?' and write logs to disk.':'.')+'\n- For imported names, retain a slash separator.',
  taskText:issueRequirements.map(text=>'- '+text).join('\n'),
  taskSource:'issue',
 });
 const author=buildPurposeSources(fixture),pr=author.spans.filter(s=>s.kind==='pr_body'),issue=author.spans.filter(s=>s.kind==='linked_issue');
 expect(pr).toHaveLength(2);expect(issue).toHaveLength(2);
 const frozen=compileComparisonFixture(fixture,[
  {purpose:'Choose interactive color',refs:[pr[0].id]},
  {purpose:split?'Suppress interactive color':'Retain an import separator',refs:[issue[split?0:1].id]},
  {purpose:'Background',refs:[author.spans.find(s=>s.kind==='pr_title')!.id]},
 ]);
 const ids=frozen.goals[0].clauses.map(c=>c.id);
 const pairs=[
  {memberId:ids[0],prBodySpanId:pr[0].id,linkedIssueSpanId:issue[0].id,prBodyMeaning:'  Show color for enabled debug.\n',linkedIssueMeaning:relation==='conflicting'?'\tSuppress color for enabled debug.　':issueRequirements[0]},
  {memberId:ids[1],prBodySpanId:pr[1].id,linkedIssueSpanId:issue[1].id,prBodyMeaning:'Retain a slash for imports.',linkedIssueMeaning:issueRequirements[1]},
 ];
 return {fixture,frozen,author,pr,issue,pairs,ids};
}
it.each([['en','supports'],['ko','contradicts']] as const)('freezes both conflicting member pairs as an unknown fit through saved %s rendering (%s proposal)',async (locale,implementation)=>{
 const {fixture,frozen,author,pairs}=authorPairFixture(),final=vi.fn();
 const events:PurposeMeasurementEvent[]=[];
 const out=await withPurposeMeasurement(e=>events.push(e),()=>runV2(v=>{
  comparisonWire(v);const unit=v.units[0];unit.implementation=implementation;
  if(implementation==='contradicts')unit.counterEvidenceRefs=unit.evidenceRefs;
  unit.intentRelations=pairs.map(pair=>({...pair,relation:'conflicting'}));
  return v;
 },locale,false,{...comparisonMode,frozenSpec:frozen,fixtureInput:fixture,onFinal:final,
  ...(locale==='ko'?{readerWriter:writerFixture('処理が完了しました。','기록을 추가한다.')}:{}),
 }));
 const saved=await signReaderReport(out,fixture),review=saved.purposeReview!,row=review.clauses[0];
 expect(row.implementation).toBe('unknown');
 expect(events).toContainEqual(expect.objectContaining({kind:'unit',unitIndex:0,proposed:implementation,afterIntent:'unknown',afterQualifiers:'unknown',
  intent:{confirmed:pairs.map(({memberId,prBodySpanId,linkedIssueSpanId})=>({memberId,prBodySpanId,linkedIssueSpanId})),missing:false,ambiguous:false}}));
 expect(events).toContainEqual(expect.objectContaining({kind:'row',rowId:row.clauseId,implementation:'unknown'}));
 expect(saved.purposeAssessmentSummary?.goals[0].implementation).toBe('unknown');
 expect(row.sourceConflicts?.map(p=>p.memberId)).toEqual(pairs.map(p=>p.memberId));
 expect(row.sourceConflicts?.[0].prBodyMeaning).toBe('Show color for enabled debug.');
 if(locale==='ko')expect(review.completionFallbacks).toEqual([{origin:'writer_cannot_write',reason:'language_mismatch'}]);
 expect(review.authorReferences?.map(r=>r.id)).toEqual(pairs.flatMap(p=>[p.prBodySpanId,p.linkedIssueSpanId]));
 const q=final.mock.calls[0][0],provider=JSON.parse(String(purposeProviderInput(q)[1].content));
 expect(provider.sources.documents.filter((doc:any)=>doc.kind==='pr_body'||doc.kind==='linked_issue').flatMap((doc:any)=>doc.spans.map((s:any)=>s.id))).toEqual(expect.arrayContaining(pairs.flatMap(p=>[p.prBodySpanId,p.linkedIssueSpanId])));
 expect(provider.spec.goals[0].clauses.map((c:any)=>c.comparisonSourceRefs)).toEqual([[pairs[0].prBodySpanId],[pairs[1].linkedIssueSpanId],[]]);
 const requests=purposeRequestSchema(q) as any;
 expect(requests.properties.units.items.required).toContain('intentRelations');
 const pairProps=requests.properties.units.items.properties.intentRelations.items.properties;
 expect(pairProps.prBodySpanId.enum).toEqual(author.spans.filter(s=>s.kind==='pr_body').map(s=>s.id));
 expect(pairProps.linkedIssueSpanId.enum).toEqual(author.spans.filter(s=>s.kind==='linked_issue').map(s=>s.id));
 const label=locale==='ko'?'PR 본문과 연결 이슈 충돌':'PR body and linked issue conflict';
 expect(purposeTableRows(review)[0].verdict).toEqual(['partial',label]);
 const html=renderToStaticMarkup(createElement(ReportTopSummary,{report:saved} as any));
 expect(html).toContain(label);expect(html).toContain('show color when debug is enabled');expect(html).toContain('suppress color when debug is enabled');
 const md=formatPurposeReview(review,{format:'markdown'});expect(md).toContain(label);expect(md).toContain('Suppress color for enabled debug.');
 const tampered=structuredClone(review);tampered.clauses[0].sourceConflicts![0].linkedIssueSpanId=pairs[1].prBodySpanId;expect(isPurposeReview(tampered)).toBe(false);
});
it.each([['compatible','supports'],['independent','supports'],['missing-member','unknown'],['ambiguous','unknown']] as const)('tests same, disjoint and unresolved intent per merged member (%s)',async(scenario,expected)=>{
 const {fixture,frozen,pairs}=authorPairFixture(scenario==='ambiguous'?'conflicting':scenario==='missing-member'?'compatible':scenario);
 const events:PurposeMeasurementEvent[]=[];
 const out=await withPurposeMeasurement(e=>events.push(e),()=>runV2(v=>{
  comparisonWire(v);
  v.units[0].intentRelations=(scenario==='missing-member'?pairs.slice(0,1):pairs).map(pair=>({...pair,relation:scenario==='missing-member'?'compatible':scenario}));
  return v;
 },'en',false,{...comparisonMode,frozenSpec:frozen,fixtureInput:fixture}));
 const stored=await signReaderReport(out,fixture);
 expect(stored.purposeReview?.clauses[0].implementation).toBe(expected);
 expect(stored.purposeReview?.clauses[0]).not.toHaveProperty('sourceConflicts');
 expect(events).toContainEqual(expect.objectContaining({kind:'unit',unitIndex:0,proposed:'supports',afterIntent:expected,afterQualifiers:expected,
  intent:{confirmed:[],missing:scenario==='missing-member',ambiguous:scenario==='ambiguous'}}));
});
it.each(['unissued','wrong-side','duplicate','missing-anchor'] as const)('fails closed on %s author relation evidence',async scenario=>{
 const {fixture,frozen,pairs,ids}=authorPairFixture();
 await expect(runV2(v=>{
  comparisonWire(v);const u=v.units[0],entry={...pairs[0],relation:'compatible'};
  u.intentRelations=[entry];
  if(scenario==='unissued')entry.linkedIssueSpanId='gpsp_unissued';
  if(scenario==='wrong-side')entry.linkedIssueSpanId=entry.prBodySpanId;
  if(scenario==='duplicate')u.intentRelations.push({...entry});
  if(scenario==='missing-anchor')entry.prBodySpanId=pairs[1].prBodySpanId;
  return v;
 },'en',false,{...comparisonMode,frozenSpec:frozen,fixtureInput:fixture})).rejects.toThrow('purpose_final_intent_reference');
});

it.each([false,true])('keeps the same conflict between split requirements regardless of unit order (%s)',async reverse=>{
 const {fixture,frozen,pairs,ids}=authorPairFixture('conflicting',true);
 const out=await runV2(v=>{
  comparisonWire(v);const first=v.units[0],pair=pairs[0];
  first.candidateClauseIds=[ids[0]];
  first.intentRelations=[{...pair,relation:'conflicting'}];
  const second={...structuredClone(first),purpose:'Suppress interactive color',candidateClauseIds:[ids[1]],intentRelations:[{...pair,memberId:ids[1],relation:'compatible'}]};
  v.units.push(second);if(reverse)v.units.reverse();
  return v;
 },'en',false,{...comparisonMode,frozenSpec:frozen,fixtureInput:fixture});
 const stored=await signReaderReport(out,fixture);
 expect(stored.purposeReview?.clauses.map(c=>c.implementation)).toEqual(['unknown','unknown']);
 expect(stored.purposeReview?.clauses.map(c=>c.sourceConflicts![0].memberId)).toEqual(reverse?[ids[1],ids[0]]:ids.slice(0,2));
 expect(stored.purposeReview?.authorReferences).toHaveLength(2);
});

it.each(['supports', 'contradicts'] as const)('withholds only the unit citing another purpose, including a proposed %s', async proposed => {
 const {fixture, frozen, pairs, ids} = authorPairFixture('compatible');
 const out = await runV2(v => {
  comparisonWire(v);
  const first = v.units[0];
  first.candidateClauseIds = [ids[0]];
  const second = {...structuredClone(first), purpose: 'Retain the separator', candidateClauseIds: [ids[1]],
   intentRelations: [{...pairs[1], relation: 'compatible'}]};
  first.implementation = proposed;
  if (proposed === 'contradicts') first.counterEvidenceRefs = [...first.evidenceRefs];
  first.intentRelations = [{...pairs[0], linkedIssueSpanId: pairs[1].linkedIssueSpanId, relation: 'compatible'}];
  v.units.push(second);
  return v;
 }, 'en', false, {...comparisonMode, frozenSpec: frozen, fixtureInput: fixture});
 const saved = await signReaderReport(out, fixture);
 expect(saved.purposeReview!.clauses.map(c => c.implementation)).toEqual(['unknown', 'supports']);
 expect(purposeTableRows(saved.purposeReview!).map(row => row.verdict[0])).toEqual(['partial', 'fit']);
 expect(saved.purposeReview!.clauses[0].sourceConflicts).toBeUndefined();
 expect(out.metrics?.attemptFailures).toHaveLength(0);
});

it('restores an unassigned purpose in the signed report without judging it or reviving explicit context', async () => {
 const fixture = pinnedInput({});
 const frozen = compileComparisonFixture(fixture, [
  {purpose:'Keep pending work',refs:[ref]}, {purpose:'Preserve its retry deadline',refs:[ref]},
  {purpose:'Background',refs:[ref]},
 ]);
 const [present, absent, context] = frozen.goals[0].clauses;
 const out = await runV2(v => {
  comparisonWire(v);
  v.units[0].candidateClauseIds = [present.id];
  v.contextClauseIds = [context.id];
  return v;
 }, 'en', true, {...comparisonMode, frozenSpec: frozen, fixtureInput: fixture});
 const saved = await signReaderReport(out, fixture);
 const [valid, restored] = saved.purposeReview!.clauses;
 expect(saved.purposeReview!.clauses).toHaveLength(2);
 expect(valid.implementation).toBe('supports');
 expect(restored).toMatchObject({purpose: absent.expectedObservable, intentMembers: [{clauseId: absent.id}],
  implementation:'unknown', changeDescriptions:[], testDescriptions:[], counterEvidenceRefs:[]});
 expect(purposeTableRows(saved.purposeReview!).map(row => row.verdict[0])).toEqual(['fit','partial']);
 expect(out.metrics?.attemptFailures).toHaveLength(0);
});

it('keeps all issued purposes when restored rows take the report past sixteen units', async () => {
 const fixture = pinnedInput({});
 const frozen = compileComparisonFixture(fixture, Array.from({length:17}, (_, i) =>
  ({purpose:'Keep item '+(i+1)+' pending',refs:[ref]})));
 const out = await runV2(v => {
  comparisonWire(v);
  v.units[0].candidateClauseIds = [frozen.goals[0].clauses[0].id];
  v.contextClauseIds = [];
  return v;
 }, 'en', false, {...comparisonMode, frozenSpec:frozen, fixtureInput:fixture});
 const stored = await signReaderReport(out, fixture);
 const rows = purposeTableRows(stored.purposeReview!);
 expect(rows.map(r => r.verdict[0])).toEqual(['fit', ...Array(16).fill('partial')]);
});

it('does not transfer a conflict to a different obligation described in the same author spans',async()=>{
 const {fixture,frozen,pairs,ids}=authorPairFixture('conflicting',true);
 const out=await runV2(v=>{
  comparisonWire(v);const first=v.units[0],pair=pairs[0];
  first.candidateClauseIds=[ids[0]];first.intentRelations=[{...pair,relation:'conflicting'}];
  v.units.push({...structuredClone(first),purpose:'Handle an unrelated scope',candidateClauseIds:[ids[1]],intentRelations:[
   {...pair,memberId:ids[1],relation:'independent',prBodyMeaning:'Write logs to disk.',linkedIssueMeaning:'Keep network records in memory.'},
  ]});
  return v;
 },'en',false,{...comparisonMode,frozenSpec:frozen,fixtureInput:fixture});
 const stored=await signReaderReport(out,fixture);
 expect(stored.purposeReview?.clauses.map(c=>c.implementation)).toEqual(['unknown','supports']);
 expect(stored.purposeReview?.clauses[1].sourceConflicts).toBeUndefined();
});

it.each(['applicable-and-foreign','foreign-only','false-polarity'] as const)('filters a qualifier’s foreign issued citation before fit and signing (%s)',async scenario=>{
 const frozen=compileComparisonFixture(input,[
  {purpose:'Keep pending work',refs:[ref],conditions:['unless cancelled']},
  {purpose:'Keep retry output',refs:[ref],exceptions:['do not retry expired work']},
  {purpose:'Background',refs:[ref]},
 ]);
 const [member,second]=frozen.goals[0].clauses;
 const events:PurposeMeasurementEvent[]=[];
 let foreign:string,headRef:string;
 const out=await withPurposeMeasurement(e=>events.push(e),()=>runV2((v,e)=>{
  comparisonWire(v);
  headRef=e!.find(x=>x.side==='head').id;foreign=e!.find(x=>x.side==='base').id;
  v.units[0].qualifierVerdicts=[
   {qualifierId:contract.purposeMemberQualifiers(member)[0].id,implementation:scenario==='false-polarity'?'contradicts':'supports',
    comparison:'current',evidenceRefs:scenario==='foreign-only'?[foreign]:[headRef,foreign]},
   {qualifierId:contract.purposeMemberQualifiers(second)[0].id,implementation:'supports',comparison:'current',evidenceRefs:[headRef]},
  ];
  return v;
 },'en',true,{...comparisonMode,frozenSpec:frozen,contextBase:true}));
 const saved=await signReaderReport(out),review=saved.purposeReview!;
 const expected=scenario==='applicable-and-foreign'?'supports':'unknown';
 expect(review.clauses[0].implementation).toBe(expected);
 expect(review.references.map(ref=>ref.id)).not.toContain(foreign!);
 expect(JSON.stringify(review)).not.toContain(foreign!);
 expect(events).toContainEqual(expect.objectContaining({kind:'qualifier',memberId:member.id,removedRefs:1,
  evidenceRefs:scenario==='foreign-only'?[]:[headRef!],
  result:scenario==='applicable-and-foreign'?'passed':scenario==='foreign-only'?'missing_head':'nonpositive'}));
 expect(events).toContainEqual(expect.objectContaining({kind:'unit',unitIndex:0,proposed:'supports',afterIntent:'supports',afterQualifiers:expected}));
});
