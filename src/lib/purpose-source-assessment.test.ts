import {it,expect,vi} from 'vitest';
import Ajv from 'ajv';
import {createHash} from 'node:crypto';
import {purposeSourceStatus,reportSourceStatus,type PurposeSourceAssessment} from './purpose-source-assessment';
import {parsePurposeUnitsWire,purposeFinalRequestSchema,validatePurposeUnits} from './purpose-contract';
import {isPurposeReview,purposeClauseReferences} from './purpose-summary';
import {buildPurposeSources,compilePurposeSpec} from './purpose-spec';
import {capturePurposeDiffIndex} from './purpose-github';
import {assessPurpose} from './purpose-assessment';
import {generateVerificationReportV2FromInput} from './verifier';
import {purposeProviderInput} from './purpose-provider';
import {createVerifiedAuthenticity,verifyVerifiedAuthenticity} from './report-authenticity';
import {freezeReaderAnalysis,prepareWriter} from './purpose-reader-writing';
const head='a'.repeat(40),base='b'.repeat(40),id=(p:string,n:string)=>p+'_'+n.repeat(24);
const input:any={title:'Use safe mode',description:'Use safe mode and add its help text. Runtime deployment is outside this source review.',taskText:'',repositoryPrivate:false,url:'https://github.com/example/app/pull/1',checks:[],logs:[],changedFiles:[{path:'config.py',status:'modified',patch:'@@ -1,2 +1,2 @@\n-mode="old"\n+mode="safe"\n help_enabled=False'}],sourceProvenance:{version:1,origin:'github_snapshot',headSha:head,baseSha:base,evidenceCapturedAt:'2026-10-31T00:00:00Z',inputFingerprint:{version:1,algorithm:'sha256',value:'c'.repeat(64),coverage:'github_metadata'}}};
capturePurposeDiffIndex(input,[{filename:'config.py',patch:input.changedFiles[0].patch}],{baseRefSha:base,diffBaseSha:base,headSha:head});
const sources=buildPurposeSources(input),ref=sources.spans[0].id;
const spec=compilePurposeSpec(input,{goals:[{sourceRefs:[ref],clauses:[{sourceRefs:[ref],expectedObservable:'Use safe mode',conditions:[],exceptions:[],obligation:'required',evidenceNeed:'behavioral'}]}],contextRefs:sources.spans.slice(1).map(s=>s.id),unprocessedSourceRefs:[],ambiguities:[]});
const candidate=spec.goals[0].clauses[0].id,r1=id('pe','1'),r2=id('pe','2');
const source=(requirements:PurposeSourceAssessment['additionalRequirements']=[],excludedClaims:PurposeSourceAssessment['excludedClaims']=[]):PurposeSourceAssessment=>({version:1,scope:'collected_source_at_snapshot',additionalRequirements:requirements,excludedClaims});
const wire=(a:any=source(),core='supports',refs=[r1,r2])=>({units:[{candidateClauseIds:[candidate],purpose:'Use safe mode',sourceNotes:[],implementation:core,evidenceRefs:[refs[0]],counterEvidenceRefs:[],changeSummary:{text:'Safe mode selected',evidenceRefs:[refs[0]]},scopeNotes:[],readerPoints:[{text:'Safe mode is selected.',evidenceRefs:[refs[0]]}],evidenceNotes:[],sourceAssessment:{additionalRequirements:a.additionalRequirements,excludedClaims:a.excludedClaims}}],contextClauseIds:[]});
const evidence=[r1,r2].map((id,i)=>({id,repositoryHash:'r',path:'config.py',side:'head' as const,revision:head,startLine:i+1,endLine:i+1,rawHash:'r',contentHash:'c',content:'mode="safe"',completeness:'complete_interval' as const,collection:'exact_blob' as const,clauseIds:[candidate]}));
it('derives the three source statuses without treating missing execution or external environment checks as failures',()=>{
 expect(purposeSourceStatus({implementation:'supports',sourceAssessment:source()})).toBe('supported');
 for(const reason of ['execution','external_environment'] as const)expect(purposeSourceStatus({implementation:'supports',sourceAssessment:source([],[{text:'Not evaluated here.',reason}])})).toBe('supported');
 for(const implementation of ['unknown','contradicts'] as const)expect(purposeSourceStatus({implementation:'supports',sourceAssessment:source([{text:'Add help.',implementation,evidenceRefs:implementation==='unknown'?[]:[r2]}])})).toBe('core_supported');
 for(const implementation of ['unknown','contradicts'] as const)expect(purposeSourceStatus({implementation,sourceAssessment:source()})).toBe('needs_attention');
 expect(purposeSourceStatus({implementation:'supports'})).toBe(null);
 expect(reportSourceStatus([{implementation:'supports',sourceAssessment:source()},{implementation:'unknown',sourceAssessment:source()}])).toBe('needs_attention');
 expect(reportSourceStatus([{implementation:'supports',sourceAssessment:source([{text:'Help',implementation:'unknown',evidenceRefs:[]}])}])).toBe('core_supported');
 expect(reportSourceStatus([{implementation:'supports'}])).toBe(null);
});
it('requests closed source-assessment fields and server-issued refs, while older v2 output remains readable',()=>{
 const schema:any=purposeFinalRequestSchema(spec,evidence,'purpose_units_v2');
 expect(schema.properties.units.items.required).toContain('sourceAssessment');
 expect(schema.properties.units.items.properties.sourceAssessment.properties.additionalRequirements.items.properties.evidenceRefs.items.enum).toEqual([r1,r2]);
 const validate=new Ajv().compile(schema),v=wire(source([{text:'Add help.',implementation:'contradicts',evidenceRefs:[r2]}]));expect(validate(v)).toBe(true);
 const parsed=parsePurposeUnitsWire(v,'purpose_units_v2');expect(parsed.units[0].sourceAssessment?.scope).toBe('collected_source_at_snapshot');expect(()=>validatePurposeUnits(parsed,spec,evidence)).not.toThrow();
 const old:any=wire();delete old.units[0].sourceAssessment;expect(parsePurposeUnitsWire(old,'purpose_units_v2').units[0].sourceAssessment).toBeUndefined();
});
it('rejects invented refs, source-supported supplementary claims without refs and execution assertions in scope metadata',()=>{
 const v=wire(source([{text:'Add help.',implementation:'supports',evidenceRefs:[]}])) ;expect(()=>validatePurposeUnits(parsePurposeUnitsWire(v,'purpose_units_v2'),spec,evidence)).toThrow('purpose_final_reference');
 const missing=wire(source([{text:'Add help.',implementation:'unknown',evidenceRefs:[id('pe','9')]}]));expect(()=>validatePurposeUnits(parsePurposeUnitsWire(missing,'purpose_units_v2'),spec,evidence)).toThrow('purpose_final_reference');
 const bad:any=wire();bad.units[0].sourceAssessment.execution='checked_pass';expect(()=>parsePurposeUnitsWire(bad,'purpose_units_v2')).toThrow('purpose_final_wire_schema');
});
async function run(note?:'valid'|'badSource'|'badCode'){
 const content='mode="safe"\nhelp_enabled=False\n',blob=createHash('sha1').update('blob '+Buffer.byteLength(content)+'\0'+content).digest('hex');
 const backend={manifest:async(_s:any,revision:string)=>({repository:'example/app',revision,treeSha:'d'.repeat(40),complete:true,entries:[{path:'config.py',mode:'100644' as const,size:Buffer.byteLength(content),blobSha:blob}]}),readBlob:async(e:any,revision:string)=>({path:e.path,revision,blobSha:blob,content,complete:true,bytesRead:Buffer.byteLength(content)})};
 const provider=vi.fn(async(q:any)=>{
  if(q.stage==='locate'){const l=q.localization;return l.round===0?{actions:[1,2].map(n=>({targetId:l.initial.changed.find((f:any)=>f.side==='head').id,startLine:n,endLine:n,clauseId:candidate})),clauses:[],stopReason:'continue'}:{actions:[],clauses:[{clauseId:candidate,evidenceRefs:l.selectionSources.map((e:any)=>e.id),counterEvidenceRefs:[]}],stopReason:'selected'};}
  expect(q.evidence.length).toBe(2);const refs=q.evidence.map((e:any)=>e.id);const answer:any=wire(source([{text:'Add help text.',implementation:'contradicts',evidenceRefs:[refs[1]]}],[{text:'Live deployment was not evaluated.',reason:'execution'}]),'supports',refs);
  if(note)answer.units[0].sourceNotes=[{text:'The body also requests help text, beyond the title.',sourceRefs:note==='badSource'?['author_unknown']:q.sources.spans.filter((s:any)=>s.kind==='pr_title'||s.kind==='pr_body').slice(0,2).map((s:any)=>s.id),evidenceRefs:note==='badCode'?[q.sources.spans[0].id]:[]}];
  return parsePurposeUnitsWire(answer,'purpose_units_v2');
 });
 return assessPurpose(input,generateVerificationReportV2FromInput(input),{mode:'advisory',flow:'explore_final_v1',finalFormat:'purpose_units_v2',frozenSpec:spec,provider,reportLanguage:'en',readCurrentInput:async()=>input,localization:{mode:'ai',backend}} as any);
}
it('projects and signs supplementary-only references, preserving core success and the separate unmet requirement',async()=>{
 const result=await run(),review=result.report.purposeReview!,clause=review.clauses[0];
 expect(isPurposeReview(review)).toBe(true);expect(clause.implementation).toBe('supports');expect(purposeSourceStatus(clause)).toBe('core_supported');
 const second=clause.sourceAssessment!.additionalRequirements[0].evidenceRefs[0];expect(review.references.some(r=>r.id===second)).toBe(true);expect(purposeClauseReferences(clause)).toContain(second);
 expect(result.report.purposeAssessmentSummary!.goals[0].execution).not.toBe('checked_pass');
 const {prepareTenantDetailReportForStorage}=await import('./server-report-store');
 const {projectTenantPersistedReport,decodeTenantPersistedReport}=await import('./tenant-report-validation');
 const storageSecret='source-scope-storage-signing-key',stored=projectTenantPersistedReport(prepareTenantDetailReportForStorage(result.report,'verified_agentproof',storageSecret),storageSecret);
 const decoded=decodeTenantPersistedReport(stored,{signingSecret:storageSecret,createdAt:'2026-10-31T00:00:00Z'});expect(decoded.status).toBe('valid');
 if(decoded.status!=='valid')throw Error('storage roundtrip');expect((decoded.report as typeof result.report).purposeReview!.clauses[0].sourceAssessment).toEqual(clause.sourceAssessment);
 const secret='s'.repeat(40),signed:any={purposeReview:review};signed.authenticity=createVerifiedAuthenticity(signed,secret);expect(verifyVerifiedAuthenticity(signed,secret)).toBe(true);
 const tampered=structuredClone(signed);tampered.purposeReview.clauses[0].sourceAssessment.additionalRequirements[0].implementation='supports';expect(verifyVerifiedAuthenticity(tampered,secret)).toBe(false);
 for(const mutate of [(c:any)=>c.sourceAssessment.additionalRequirements[0].evidenceRefs=[id('pe','9')],(c:any)=>c.sourceAssessment.additionalRequirements[0].evidenceRefs=[],(c:any)=>c.sourceAssessment.excludedClaims[0].text='api_key=fixture_secret_value']){const v=structuredClone(review);mutate(v.clauses[0]);expect(isPurposeReview(v)).toBe(false);}
 const before=JSON.stringify(review),f=freezeReaderAnalysis(review);const request=JSON.parse(prepareWriter(f,new AbortController().signal,'summary').bodyJson);
 expect(request.input[1].content).toContain('sourceAssessment');expect(request.input[0].content).toContain('scope notices');expect(JSON.stringify(review)).toBe(before);
});
it('uses a general source-only scope without adding runtime success or PR-specific judgment rules',()=>{
 const request:any={stage:'assess',flow:'explore_final_v1',finalFormat:'purpose_units_v2',sources,spec,evidence,reportLanguage:'en'};
 const prompt=purposeProviderInput(request)[0].content;
 expect(prompt).toContain('lack of an actual run alone');expect(prompt).toContain('Missing or contradictory in-scope source evidence still matters');expect(prompt).toContain('do not demote');
 expect(prompt).not.toMatch(/Colorama|Werkzeug|Windows|3747|3331/);
});

it('projects server-issued source notes, signs author references and keeps writer purposes and judgments fixed',async()=>{
 const result=await run('valid'),review=result.report.purposeReview!;
 expect(review.comparisonBasis?.primaryKind).toBe('pr_body');expect(review.clauses[0].sourceNotes).toHaveLength(1);expect(review.authorReferences).toHaveLength(2);
 for(const ref of review.authorReferences!){const original=sources.spans.find(s=>s.id===ref.id)!;expect(ref).toMatchObject({sourceUnitId:original.sourceUnitId,kind:original.kind,start:original.start,end:original.end,textHash:original.textHash,excerpt:original.text.slice(0,160),url:input.url});}
 expect(isPurposeReview(review)).toBe(true);const frozen=freezeReaderAnalysis(review);expect(frozen.analysis.clauses[0].sourceNotes).toEqual(review.clauses[0].sourceNotes);
 const {projectRowsWriter,attachReaderWriting}=await import('./purpose-reader-writing');const presentation=projectRowsWriter(frozen,{status:'ok',rows:frozen.view.units.map(u=>({clauseId:u.clauseId,result:{text:'Safe mode is selected.',from:['change:0']},conditions:[],details:[]}))});if(presentation.status!=='ok')throw new Error('fixture');
 const attached=attachReaderWriting(review,{model:'gpt-6.1-terra',presentation,wallMs:1,usage:{input:1,output:1,total:2,reasoning:0,cachedInput:null}},2);expect(attached.clauses[0].sourceNotes).toEqual(review.clauses[0].sourceNotes);expect(attached.authorReferences).toEqual(review.authorReferences);expect(attached.clauses.map(c=>c.implementation)).toEqual(review.clauses.map(c=>c.implementation));
 const {prepareTenantDetailReportForStorage}=await import('./server-report-store'),{projectTenantPersistedReport,decodeTenantPersistedReport}=await import('./tenant-report-validation');
 const reportWithRows={...result.report,purposeReview:attached};
 const stored=projectTenantPersistedReport(prepareTenantDetailReportForStorage(reportWithRows,'verified_agentproof','fixture-signing-secret'),'fixture-signing-secret');
 const decoded=decodeTenantPersistedReport(stored,{signingSecret:'fixture-signing-secret',createdAt:'2026-11-09T00:00:00Z'});expect(decoded.status).toBe('valid');
 if(decoded.status==='valid')expect((decoded.report as any).purposeReview).toEqual(attached);
 await expect(run('badSource')).rejects.toThrow('purpose_source_closure');await expect(run('badCode')).rejects.toThrow('purpose_final_reference');
 for(const edit of [(v:any)=>v.authorReferences[0].excerpt='X'.repeat(161),(v:any)=>v.authorReferences[0].url='https://evil.example/secret',(v:any)=>v.authorReferences.push(v.authorReferences[0]),(v:any)=>v.clauses[0].sourceNotes[0].sourceRefs=['unknown']]){const bad=structuredClone(review);edit(bad);expect(isPurposeReview(bad)).toBe(false);}
 const old=structuredClone(review);delete old.authorReferences;delete old.comparisonBasis;delete old.clauses[0].sourceNotes;expect(isPurposeReview(old)).toBe(true);expect(old.clauses[0].implementation).toBe(review.clauses[0].implementation);
});
it('server author references redact first, cap excerpts, deduplicate, and derive links only from existing identities',async()=>{
 const {purposeAuthorReferences}=await import('./purpose-spec');
 const active:any={...input,description:'api_key=private_fixture_secret '+'A'.repeat(200),taskText:'Use the issue restriction.',taskSource:'issue',verificationContractBindingV2:{sourceKind:'linked_issue',sourceIdentity:'github:issue:example/app#42'}};
 const all=buildPurposeSources(active),body=all.spans.find(s=>s.kind==='pr_body')!,issue=all.spans.find(s=>s.kind==='linked_issue')!;
 const refs=purposeAuthorReferences(active,all,[body.id,issue.id,body.id]);expect(refs).toHaveLength(2);expect(refs[0].excerpt).toHaveLength(160);expect(JSON.stringify(refs)).not.toContain('private_fixture_secret');expect(refs[1].url).toBe('https://github.com/example/app/issues/42');
 delete active.verificationContractBindingV2;expect(purposeAuthorReferences(active,all,[issue.id])[0].url).toBeUndefined();
 expect(()=>purposeAuthorReferences(active,all,['unknown'])).toThrow('purpose_source_closure');
});
