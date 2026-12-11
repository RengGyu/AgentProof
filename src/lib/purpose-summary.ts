import {intentPairRefIds,purposeIntentScopeKey} from './purpose-intent-comparison';
// Stored summary validation is shared by server and browser readers.
import type { PurposeAssessmentSummary, PurposeReview } from './purpose-contract';
import { enumeration, object, array, contract, str } from './purpose-schema';
import {purposeComparisonBasisSchema,purposeSourceNoteSchema,sourceAssessmentSchema,sourceAssessmentRefs,validSourceRequirementRefs} from './purpose-source-assessment';
const implementation = enumeration('supports', 'contradicts', 'unknown'), testRelation = enumeration('relevant', 'inadequate', 'unknown', 'not_required');
const achievement = enumeration('fulfilled', 'partial', 'unclear', 'not_fulfilled'), assurance = enumeration('deterministic_checked', 'evidence_assessed', 'insufficient'), authority = enumeration('authoritative', 'author_claim'), execution = enumeration('checked_pass', 'checked_fail', 'reported_pass', 'reported_fail', 'not_observed', 'not_required');
export const PURPOSE_DIFF_LIMITATIONS={hunkPartial:'patch_hunk_partial',baseUnconfirmed:'diff_base_unconfirmed'} as const;
const limitation = enumeration(...Object.values(PURPOSE_DIFF_LIMITATIONS), 'purpose_interpretation_unavailable', 'dual_locate_single', 'dual_evidence_budget', 'dual_single_sample', 'dual_sample_refused', 'assess_member_incomplete', 'assess_fanout_unavailable', 'locate_cache_unavailable', 'localization_finish_implicit', 'localization_selection_partial', 'localization_partial', 'localization_invalid', 'localization_no_source_seeded', 'localization_read_budget', 'localization_source_budget', 'localization_packet_budget', 'localization_metadata_budget', 'locator_inventory_budget', 'case_execution_not_verified', 'normalized_manifest_unavailable', 'patch_unavailable', 'patch_index_budget', 'raw_patch_index_unavailable', 'source_unprocessed', 'source_ambiguous', 'search_supplied_no_hit', 'reassessment_budget', 'additional_evidence_uncollected', 'initial_batch_budget', 'checker_budget', 'checker_dispute', 'read_rejected', 'source_unavailable', 'read_budget', 'source_binding_unavailable', 'source_budget', 'interval_unavailable', 'artifact_budget', 'source_read_failed', 'limitation_overflow');
const summarySchema = object({ version: { const: 1 }, scope: { const: 'stated_purpose_at_snapshot' }, state: enumeration('complete', 'limited', 'unavailable'), overall: achievement, goals: array(object({ goalId: { type: 'string', pattern: '^pg_[a-f0-9]{24}$' }, authority, achievement, assurance, implementation, testRelation, execution }), 32), limitations: array(limitation, 32) });
const summaryShape = contract<PurposeAssessmentSummary>({...summarySchema, properties: {...summarySchema.properties, flow: enumeration('explore_final_v1')}});
export const PURPOSE_SUMMARY_FAILURES = ['limitation_enum', 'shape', 'duplicate_goal', 'overall_mismatch', 'assurance_ceiling'] as const;
export type PurposeSummaryFailure = typeof PURPOSE_SUMMARY_FAILURES[number];
/** Closed reason only; preserve the existing boolean validator's accepted set. */
export function purposeSummaryFailure(value: unknown): PurposeSummaryFailure | null {
 const candidate=value&&typeof value==='object'&&!Array.isArray(value)?value as Record<string,unknown>:null;
 if(Array.isArray(candidate?.limitations)&&candidate.limitations.some(v=>typeof v!=='string'||!limitation.enum.includes(v)))return 'limitation_enum';
 if(!summaryShape(value))return 'shape';
 // Only server-restored, undecided goals can follow the 16 assessed units.
 if(value.goals.slice(16).some(g=>g.implementation!=='unknown'||g.achievement!=='unclear'||g.assurance!=='insufficient'))return 'shape';
 if(new Set(value.goals.map(g=>g.goalId)).size!==value.goals.length)return 'duplicate_goal';
 const states=value.goals.map(g=>g.achievement);
 const overall=states.includes('not_fulfilled')?'not_fulfilled':states.length&&states.every(s=>s==='fulfilled')?'fulfilled':states.some(s=>s==='partial'||s==='fulfilled')?'partial':'unclear';
 if(value.overall!==overall)return 'overall_mismatch';
 if(value.goals.some(g=>g.achievement==='fulfilled'&&g.assurance!=='deterministic_checked'))return 'assurance_ceiling';
 return null;
}
export function isPurposeSummary(value:unknown):value is PurposeAssessmentSummary {return purposeSummaryFailure(value)===null;}

// Tenant-only reviewer projection; source quotations and private rationale are not fields.
export function safePurposeReviewText(text: unknown): text is string {
 // Model prose has only text hygiene here; the DTO contract checks secrets.
 return typeof text === 'string' && text.length > 0 && text.length <= 600 && text.trim() === text && !/[\u0000-\u001f\u007f]/.test(text);
}
const id = (prefix: string) => ({type:'string',pattern:'^'+prefix+'_[a-f0-9]{24}$'}), sha = {type:'string',pattern:'^[a-f0-9]{40}$'};
const prose = {type:'string',minLength:1,maxLength:600};
const description = object({text:prose,evidenceRefs:array(id('pe'),16)});
// New fields are optional: old HMAC payloads are accepted without rewriting them.
const intentMember=object({clauseId:id('pc'),purpose:prose,conditions:array(prose,8),exceptions:array(prose,8)});
const evidenceNote=object({kind:enumeration('mechanism','test'),explainsPointIndexes:{type:'array',items:{type:'integer',minimum:0,maximum:7},minItems:1,maxItems:8,uniqueItems:true},text:prose,evidenceRefs:array(id('pe'),16)});
const readerBlock=object({text:prose,from:{type:'array',items:{type:'string',pattern:'^(change|test|note|scope|summary):[0-9]+$'},minItems:1,maxItems:32,uniqueItems:true},evidenceRefs:array(id('pe'),16)});
const address={type:'string',pattern:'^(change|test|note|scope|summary):[0-9]+$'};
const summaryBlock=object({text:prose,from:{type:'array',items:object({clauseId:id('pc'),address}),minItems:1,maxItems:32},evidenceRefs:array(id('pe'),16)});
const readerSummary=object({version:{const:1},blocks:{...array(summaryBlock,12),minItems:1}});
const readerRow=object({version:{const:1},change:readerBlock,notes:array(readerBlock,3)});
const readerPresentation=object({version:{const:1},title:{anyOf:[readerBlock,{type:'null'}]},changes:array(readerBlock,8),essentials:array(readerBlock,8)});
const count={type:'integer',minimum:0,maximum:1048576};
const readerWriting=object({version:{const:1},model:enumeration('deepseek-flash','gpt-6-luna','gpt-6.1-terra','claude-sonnet-5-5','claude-haiku-5-5'),effort:enumeration('low','medium','high'),wallMs:{type:'integer',minimum:0,maximum:3600000},totalMs:{type:'integer',minimum:0,maximum:3600000},input:count,output:{...count,maximum:32768},reasoning:{anyOf:[{...count,maximum:32768},{type:'null'}]}});
const unconfirmed=object({text:prose,evidenceRefs:array(id('pe'),16)});
const sourceConflicts={...array(object({memberId:id('pc'),prBodySpanId:str,linkedIssueSpanId:str,prBodyMeaning:prose,linkedIssueMeaning:prose}),32),minItems:1};
const checkFocus=object({text:prose,kind:enumeration('condition','exception')});
const claimFit=object({version:{const:1},status:{const:'core_supported'},conditions:{...array(object({text:prose,kind:enumeration('condition','exception','additional_request'),state:enumeration('confirmed','open')}),128),minItems:1}});
const unmodifiedConditions={...array(checkFocus,128),minItems:1};
/** One sample's finding that the code does not meet the request; text is optional (a fixed line is shown without it). */
const sampleConflict={...object({text:prose,evidenceRefs:{...array(id('pe'),16),minItems:1}}),required:['evidenceRefs']};
/** E87: a differing description check; its span IDs are author references of the review (checked below). */
const descriptionCheck=object({version:{const:1},status:{const:'differs'},text:prose,sourceRefs:{...array(str,4),minItems:1}});
const clauseShape=object({descriptionCheck,sampleConflict,unmodifiedConditions,claimFit,checkFocus,sourceConflicts,sourceNotes:array(purposeSourceNoteSchema,3),readerRow,sourceAssessment:sourceAssessmentSchema,unconfirmed:array(unconfirmed,8),readerPresentation,intentMembers:array(intentMember,32),evidenceNotes:array(evidenceNote,12),changeSummary:description,scopeNotes:array(description,8),clauseId:id('pc'),goalId:id('pg'),purpose:prose,implementation,changeDescriptions:array(description,8),testDescriptions:array(description,8),conditions:array(prose,32),exceptions:array(prose,32),evidenceRefs:array(id('pe'),16),counterEvidenceRefs:array(id('pe'),16)});
const authorReference=object({id:str,sourceUnitId:str,kind:enumeration('provided_requirement','pr_body','linked_issue','pr_title'),start:{type:'integer',minimum:0},end:{type:'integer',minimum:1},textHash:{type:'string',pattern:'^[a-f0-9]{64}$'},excerpt:{type:'string',minLength:1,maxLength:160},url:{type:'string',maxLength:600}});
const authorReferenceRead={...authorReference,required:Object.keys(authorReference.properties).filter(k=>k!=='url')};
const unreadRange = {anyOf:[object({startLine:{type:'integer',minimum:1,maximum:1000000},endLine:{type:'integer',minimum:1,maximum:1000000}}),{type:'null'}]};
const unreadHunk = object({id:id('ph'),before:unreadRange,after:unreadRange,context:prose});
const unreadChanges = {type:'array',minItems:1,items:object({path:prose,source:{const:'diff_and_source_collection'},reason:{const:'no_acquired_hunk_overlap'},confidence:{const:'high'},hunks:{type:'array',items:{...unreadHunk,required:['id','before','after']}}})};
const completionFallbacks = {...array({anyOf:[object({origin:{const:'writer_cannot_write'},reason:enumeration('analysis_ambiguous','insufficient_description','language_mismatch','provider_refusal','writer_invalid')}),object({origin:{const:'localization_time_budget'}})]},2),minItems:1};
const reviewSchema = object({completionFallbacks,unreadChanges,comparisonBasis:purposeComparisonBasisSchema,authorReferences:array(authorReferenceRead,256),readerSummary,readerWriting,version:{const:1},flow:{const:'explore_final_v1'},locale:enumeration('en','ko'),headSha:sha,baseSha:sha,clauses:array({...clauseShape,required:['clauseId','goalId','purpose','implementation','changeDescriptions','testDescriptions']},32),references:array(object({id:id('pe'),path:{type:'string',minLength:1,maxLength:600},side:enumeration('head','base'),revision:sha,startLine:{type:'integer',minimum:1,maximum:1000000},endLine:{type:'integer',minimum:1,maximum:1000000}}),32)});
const reviewShape = contract<PurposeReview>({...reviewSchema,required:['version','flow','headSha','baseSha','clauses','references']});
/** Original statement addresses only; reader prose cannot issue source IDs or cross unit boundaries. */
export function purposeReaderSources(c:PurposeReview['clauses'][number]):Record<string,string[]> {
 const table:Record<string,string[]>={};for(const [prefix,items] of [['change',c.changeDescriptions],['test',c.testDescriptions],['note',c.evidenceNotes??[]],['scope',c.scopeNotes??[]],['summary',c.changeSummary?[c.changeSummary]:[]]] as const)items.forEach((d,i)=>{table[prefix+':'+i]=d.evidenceRefs;});return table;
}
export function purposeClauseReferences(c:PurposeReview['clauses'][number]):string[] {return [...new Set([...(c.evidenceRefs??[]),...(c.counterEvidenceRefs??[]),...[...(c.changeSummary?[c.changeSummary]:[]),...(c.scopeNotes??[]),...c.changeDescriptions,...c.testDescriptions,...(c.evidenceNotes??[]),...(c.unconfirmed??[]),...(c.sourceNotes??[])].flatMap(d=>d.evidenceRefs),...sourceAssessmentRefs(c.sourceAssessment),...(c.sampleConflict?.evidenceRefs??[])])];}
export function purposeVisibleClauses(review:PurposeReview):PurposeReview['clauses'] {return review.clauses.filter(c=>c.intentMembers!==undefined||purposeClauseReferences(c).length>0);}
export function purposeClauseHasInterpretation(c:PurposeReview['clauses'][number]):boolean {return !!(c.changeDescriptions.length||c.testDescriptions.length);}
export function purposeClauseFitText(c:PurposeReview['clauses'][number]):string {return !purposeClauseHasInterpretation(c)?'Selected source locations; purpose fit was not interpreted.':c.implementation==='supports'?'Changed material fits this purpose item.':c.implementation==='contradicts'?'Changed material conflicts with this purpose item.':'Not confirmed from the selected changed source.';}
export function safePurposeReviewPath(path:string):boolean {return path.length>0&&path.length<=600&&!path.startsWith('/')&&!/[\\\u0000-\u001f\u007f]/.test(path)&&!path.split('/').some(p=>!p||p==='.'||p==='..');}
/** Closed discriminator; no text, paths or validator error body leaves this boundary. */
export function purposeReviewFailure(value:unknown):'purpose_projection_shape'|'purpose_no_citable_material'|'purpose_projection_text'|'purpose_projection_refs'|'purpose_projection_source'|null {
 if(!reviewShape(value)||!value.clauses.length||new Set(value.clauses.map(c=>c.clauseId)).size!==value.clauses.length||new Set(value.references.map(e=>e.id)).size!==value.references.length)return 'purpose_projection_shape';
 if(value.completionFallbacks){
  if(new Set(value.completionFallbacks.map(f=>f.origin)).size!==value.completionFallbacks.length)return 'purpose_projection_shape';
  if(value.completionFallbacks.some(f=>f.origin==='writer_cannot_write')&&(value.readerWriting||value.readerSummary||value.clauses.some(c=>c.readerRow||c.readerPresentation)))return 'purpose_projection_shape';
 }
 if(value.unreadChanges){
  if(new Set(value.unreadChanges.map(c=>c.path)).size!==value.unreadChanges.length)return 'purpose_projection_shape';
  for(const c of value.unreadChanges){
   if(!safePurposeReviewPath(c.path)||c.hunks.some(h=>!h.before&&!h.after||[h.before,h.after].some(r=>r&&r.endLine<r.startLine)||h.context!==undefined&&!safePurposeReviewText(h.context)))return 'purpose_projection_source';
   if(new Set(c.hunks.map(h=>h.id)).size!==c.hunks.length)return 'purpose_projection_shape';
  }
 }
 const ids=new Set(value.references.map(e=>e.id));
 const authorRefs=value.authorReferences??[];
 const noteIds=value.clauses.flatMap(c=>[...(c.sourceNotes??[]).flatMap(n=>n.sourceRefs),...(c.sourceConflicts??[]).flatMap(intentPairRefIds),...(c.descriptionCheck?.sourceRefs??[])]);
 if(new Set(authorRefs.map(r=>r.id)).size!==authorRefs.length||noteIds.some(id=>!authorRefs.some(r=>r.id===id))||authorRefs.some(r=>!noteIds.includes(r.id)))return 'purpose_projection_refs';
 for(const r of authorRefs){
  if(r.end<=r.start||r.excerpt.length>r.end-r.start||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(r.excerpt))return 'purpose_projection_source';
  if(r.url){const kind=r.kind==='linked_issue'?'issues':r.kind==='pr_body'||r.kind==='pr_title'?'pull':null;
   if(!kind||!new RegExp('^https://github\\.com/[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+/'+kind+'/[1-9]\\d*$').test(r.url))return 'purpose_projection_source';}
 }
 const members=value.clauses.flatMap(c=>c.intentMembers??[]);
 if(new Set(members.map(m=>m.clauseId)).size!==members.length||value.clauses.some(c=>c.intentMembers!==undefined&&(!c.intentMembers.length||c.conditions!==undefined||c.exceptions!==undefined)))return 'purpose_projection_shape';
 if(!value.clauses.some(c=>purposeClauseReferences(c).length))return 'purpose_no_citable_material';
 if(value.readerWriting&&(value.readerWriting.totalMs<value.readerWriting.wallMs||value.readerWriting.reasoning!==null&&value.readerWriting.reasoning>value.readerWriting.output))return 'purpose_projection_shape';
 if(value.readerSummary){
  // One reader layer per report; each block's refs are exactly the refs of the original statements it names (any clause).
  if(value.clauses.some(c=>c.readerPresentation))return 'purpose_projection_shape';
  for(const b of value.readerSummary.blocks){
   if(!safePurposeReviewText(b.text))return 'purpose_projection_text';
   const keys=b.from.map(a=>JSON.stringify([a.clauseId,a.address])),expected:string[]=[];
   if(new Set(keys).size!==keys.length)return 'purpose_projection_refs';
   for(const a of b.from){const c=value.clauses.find(c=>c.clauseId===a.clauseId),table=c&&purposeClauseHasInterpretation(c)?purposeReaderSources(c):{};if(!Object.hasOwn(table,a.address))return 'purpose_projection_refs';expected.push(...table[a.address]);}
   const unique=[...new Set(expected)];
   if(!unique.length||new Set(b.evidenceRefs).size!==b.evidenceRefs.length||unique.length!==b.evidenceRefs.length||unique.some(id=>!b.evidenceRefs.includes(id)))return 'purpose_projection_refs';
  }
 }
 // Rows are a complete per-purpose table: once present, every interpreted purpose has exactly its own row.
 if(value.clauses.some(c=>c.readerRow)&&value.clauses.some(c=>purposeClauseHasInterpretation(c)&&!c.readerRow))return 'purpose_projection_shape';
 for(const c of value.clauses){
  if((c.sourceNotes??[]).some(n=>!safePurposeReviewText(n.text)))return 'purpose_projection_text';
  if(c.sourceConflicts){
   if(c.implementation!=='unknown')return 'purpose_projection_shape';
   const pairs=new Set<string>();
   for(const pair of c.sourceConflicts){
    if(!safePurposeReviewText(pair.prBodyMeaning)||!safePurposeReviewText(pair.linkedIssueMeaning))return 'purpose_projection_text';
    const pr=authorRefs.find(r=>r.id===pair.prBodySpanId),issue=authorRefs.find(r=>r.id===pair.linkedIssueSpanId);
    const key=JSON.stringify([pair.memberId,purposeIntentScopeKey(pair)]);
    if(!c.intentMembers?.some(m=>m.clauseId===pair.memberId)||pr?.kind!=='pr_body'||issue?.kind!=='linked_issue'||pr.sourceUnitId===issue.sourceUnitId||pairs.has(key))return 'purpose_projection_refs';
    pairs.add(key);
   }
  }
  if(c.sourceAssessment){
   if([...c.sourceAssessment.additionalRequirements,...c.sourceAssessment.excludedClaims].some(r=>!safePurposeReviewText(r.text)))return 'purpose_projection_text';
   if(!validSourceRequirementRefs(c.sourceAssessment))return 'purpose_projection_refs';
  }
  if(c.readerRow){
   // A row belongs to an interpreted purpose only, never beside the older per-unit layer; refs are exactly those of its own statements.
   const table=purposeReaderSources(c);
   if(!purposeClauseHasInterpretation(c)||c.readerPresentation)return 'purpose_projection_shape';
   for(const b of [c.readerRow.change,...c.readerRow.notes]){
    if(!safePurposeReviewText(b.text))return 'purpose_projection_text';
    if(b.from.some(a=>!Object.hasOwn(table,a)))return 'purpose_projection_refs';
    const expected=[...new Set(b.from.flatMap(a=>table[a]))];
    if(!expected.length||new Set(b.evidenceRefs).size!==b.evidenceRefs.length||expected.length!==b.evidenceRefs.length||expected.some(id=>!b.evidenceRefs.includes(id)))return 'purpose_projection_refs';
   }
  }
  if(c.readerPresentation){
   const r=c.readerPresentation,table=purposeReaderSources(c);
   if(!purposeClauseHasInterpretation(c)||!r.changes.length&&!r.essentials.length)return 'purpose_projection_shape';
   for(const b of [...(r.title?[r.title]:[]),...r.changes,...r.essentials]){
    if(!safePurposeReviewText(b.text))return 'purpose_projection_text';
    if(b.from.some(a=>!Object.hasOwn(table,a)))return 'purpose_projection_refs';
    const expected=[...new Set(b.from.flatMap(a=>table[a]))];
    if(!expected.length||new Set(b.evidenceRefs).size!==b.evidenceRefs.length||expected.length!==b.evidenceRefs.length||expected.some(id=>!b.evidenceRefs.includes(id)))return 'purpose_projection_refs';
   }
  }
  if(c.unmodifiedConditions){
   const own=new Set((c.intentMembers??[]).flatMap(m=>[...m.conditions.map(t=>'condition\0'+t),...m.exceptions.map(t=>'exception\0'+t)]));
   const open=new Set((c.claimFit?.conditions??[]).filter(x=>x.state==='open').map(x=>x.kind+'\0'+x.text));
   if(c.implementation!=='supports'&&!c.claimFit||c.unmodifiedConditions.some(x=>!own.has(x.kind+'\0'+x.text)||open.has(x.kind+'\0'+x.text)))return 'purpose_projection_shape';
  }
  // A sample's conflict finding explains a row the merge did not call a conflict; never on a contradicts row.
  if(c.sampleConflict&&(c.implementation==='contradicts'||new Set(c.sampleConflict.evidenceRefs).size!==c.sampleConflict.evidenceRefs.length))return 'purpose_projection_shape';
  if(c.sampleConflict?.text!==undefined&&!safePurposeReviewText(c.sampleConflict.text))return 'purpose_projection_text';
  // E87: only on an interpreted row, with distinct author span IDs (their presence in authorReferences is checked above).
  if(c.descriptionCheck){
   if(!purposeClauseHasInterpretation(c)||new Set(c.descriptionCheck.sourceRefs).size!==c.descriptionCheck.sourceRefs.length)return 'purpose_projection_shape';
   if(!safePurposeReviewText(c.descriptionCheck.text))return 'purpose_projection_text';
  }
  if(c.claimFit){
   // Only an unconfirmed, interpreted row may say so, and its conditions are exactly the stored original ones, optionally followed (E86)
   // by open additional_request entries naming distinct stored ancillary requests whose implementation is unknown.
   const own=(c.intentMembers??[]).flatMap(m=>[...m.conditions.map(t=>'condition\0'+t),...m.exceptions.map(t=>'exception\0'+t)]);
   const extra=c.claimFit.conditions.slice(own.length),unresolved=new Set((c.sourceAssessment?.additionalRequirements??[]).filter(r=>r.implementation==='unknown').map(r=>r.text));
   if(c.implementation!=='unknown'||!purposeClauseHasInterpretation(c)||c.sourceConflicts?.length||!c.claimFit.conditions.some(x=>x.state==='open')
    ||JSON.stringify(c.claimFit.conditions.slice(0,own.length).map(x=>x.kind+'\0'+x.text))!==JSON.stringify(own)
    ||extra.some(x=>x.kind!=='additional_request'||x.state!=='open'||!unresolved.has(x.text))||new Set(extra.map(x=>x.text)).size!==extra.length)return 'purpose_projection_shape';
  }
  if((c.intentMembers??[]).some(m=>!safePurposeReviewText(m.purpose)||[...m.conditions,...m.exceptions].some(t=>!safePurposeReviewText(t)))||[...(c.evidenceNotes??[]),...(c.unconfirmed??[])].some(n=>!safePurposeReviewText(n.text)))return 'purpose_projection_text';
  // Unconfirmed items may cite no lines; an absent list is omitted, never stored empty.
  if(c.unconfirmed!==undefined&&!c.unconfirmed.length)return 'purpose_projection_shape';
  if((c.unconfirmed??[]).some(n=>new Set(n.evidenceRefs).size!==n.evidenceRefs.length))return 'purpose_projection_refs';
  // A note explains an existing main-body point of its own clause; it is never a standalone claim.
  if(c.evidenceNotes!==undefined&&(!c.evidenceNotes.length||c.evidenceNotes.some(n=>n.explainsPointIndexes.some(i=>i>=c.changeDescriptions.length))))return 'purpose_projection_shape';
  if(!safePurposeReviewText(c.purpose)||[...(c.conditions??[]),...(c.exceptions??[]),...[...(c.changeSummary?[c.changeSummary]:[]),...(c.scopeNotes??[]),...c.changeDescriptions,...c.testDescriptions].map(d=>d.text)].some(t=>!safePurposeReviewText(t)))return 'purpose_projection_text';
  if((c.evidenceRefs!==undefined||c.counterEvidenceRefs!==undefined||c.changeSummary!==undefined||c.scopeNotes!==undefined)&&!purposeClauseHasInterpretation(c)&&c.implementation!=='unknown')return 'purpose_projection_shape';
  if([c.evidenceRefs??[],c.counterEvidenceRefs??[]].some(refs=>new Set(refs).size!==refs.length)||purposeClauseReferences(c).some(id=>!ids.has(id))||[...(c.changeSummary?[c.changeSummary]:[]),...(c.scopeNotes??[]),...c.changeDescriptions,...c.testDescriptions,...(c.evidenceNotes??[])].some(d=>!d.evidenceRefs.length||new Set(d.evidenceRefs).size!==d.evidenceRefs.length))return 'purpose_projection_refs';
 }
 if(value.references.some(e=>e.endLine<e.startLine||e.revision!==(e.side==='head'?value.headSha:value.baseSha)||!safePurposeReviewPath(e.path)))return 'purpose_projection_source';
 return null;
}
export function isPurposeReview(value:unknown):value is PurposeReview {return purposeReviewFailure(value)===null;}

export function isPurposeReviewForSummary(value:unknown,summary:unknown):value is PurposeReview {
 if(!isPurposeReview(value)||!isPurposeSummary(summary)||summary.flow!=='explore_final_v1')return false;
 if(value.completionFallbacks?.some(f=>f.origin==='writer_cannot_write')&&summary.state!=='limited')return false;
 return value.clauses.every(c=>summary.goals.some(g=>g.goalId===c.goalId));
}
