import {array, contract, enumeration, object, str, strings} from './purpose-schema';

export type SourceImplementation = 'supports' | 'contradicts' | 'unknown';
export interface SourceRequirement {
  text: string;
  implementation: SourceImplementation;
  evidenceRefs: string[];
}
export interface ExcludedSourceClaim {
  text: string;
  reason: 'execution' | 'external_environment';
}
/** Alignment of collected source with stated intent; never an execution result. */
export interface PurposeSourceAssessment {
  version: 1;
  scope: 'collected_source_at_snapshot';
  additionalRequirements: SourceRequirement[];
  excludedClaims: ExcludedSourceClaim[];
}
const refs = {type: 'array', items: {type:'string', pattern:'^pe_[a-f0-9]{24}$'}, maxItems:16, uniqueItems:true};
export const sourceAssessmentFields = {
  additionalRequirements: array(object({text:str, implementation:enumeration('supports','contradicts','unknown'), evidenceRefs:refs}), 8),
  excludedClaims: array(object({text:str, reason:enumeration('execution','external_environment')}), 8),
};
export const sourceAssessmentWireSchema = object(sourceAssessmentFields);
export const sourceAssessmentSchema = object({version:{const:1},scope:{const:'collected_source_at_snapshot'},...sourceAssessmentFields});
export const isPurposeSourceAssessment = contract<PurposeSourceAssessment>(sourceAssessmentSchema);
export const sourceAssessmentRefs = (assessment?:PurposeSourceAssessment) => assessment?.additionalRequirements.flatMap(r=>r.evidenceRefs) ?? [];
export function validSourceRequirementRefs(assessment:PurposeSourceAssessment):boolean {
  return assessment.additionalRequirements.every(r=>r.implementation==='unknown'||r.evidenceRefs.length>0);
}

export type SourceReviewStatus = 'supported' | 'core_supported' | 'needs_attention';
/** UI-independent, source-only status. Absent metadata stays legacy, never regraded on read. */
export function purposeSourceStatus(clause:{implementation:SourceImplementation;sourceAssessment?:PurposeSourceAssessment}):SourceReviewStatus|null {
  if(!clause.sourceAssessment)return null;
  if(clause.implementation!=='supports')return 'needs_attention';
  return clause.sourceAssessment.additionalRequirements.every(r=>r.implementation==='supports')?'supported':'core_supported';
}
export function reportSourceStatus(clauses:Array<{implementation:SourceImplementation;sourceAssessment?:PurposeSourceAssessment}>):SourceReviewStatus|null {
  if(!clauses.length||clauses.some(c=>!c.sourceAssessment))return null;
  const statuses=clauses.map(purposeSourceStatus);
  return statuses.includes('needs_attention')?'needs_attention':statuses.includes('core_supported')?'core_supported':'supported';
}

/** The displayed fit uses the existing three values. Core and all conditions decide it: a core that supports stays
 * supported while ancillary requests are only unconfirmed (shown as a count); a contradicted ancillary request does not. */
export function sourceFitImplementation(clause:{implementation:SourceImplementation;sourceAssessment?:PurposeSourceAssessment}):SourceImplementation {
 if(clause.implementation!=='supports')return clause.implementation;
 return clause.sourceAssessment?.additionalRequirements.some(r=>r.implementation==='contradicts')?'unknown':'supports';
}
/** Ancillary requests left unconfirmed under a supported core. */
export function unconfirmedAncillaryRequests(clause:{implementation:SourceImplementation;sourceAssessment?:PurposeSourceAssessment}):SourceRequirement[] {
 return clause.implementation==='supports'?(clause.sourceAssessment?.additionalRequirements??[]).filter(r=>r.implementation==='unknown'):[];
}
export const purposeComparisonBasisSchema=object({version:{const:1},policy:{const:'pr_body_first_v1'},primaryKind:{anyOf:[enumeration('provided_requirement','pr_body','linked_issue','pr_title'),{type:'null'}]}});
export const purposeSourceNoteSchema=object({text:str,sourceRefs:{...strings(8),minItems:1},evidenceRefs:strings(16)});
