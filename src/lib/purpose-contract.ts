import {observePurposeMeasurement,type PurposeIntentObservation} from './purpose-measurement';
import {comparableMemberSpans,compareAuthorSources,explicitlyRequiresPriorState,intentPairRefIds,purposeIntentScopeKey,type PurposeAuthorSpan,type PurposeIntentPair,type PurposeIntentRelation,type PurposeQualifierAssessment} from './purpose-intent-comparison';
import {normalizePurposeGeneratedProse} from './purpose-generated-prose';
import { createHash } from 'node:crypto';
import Ajv from 'ajv';
import { containsSecretPattern } from './redact';
import { str, strings, enumeration, object, array, contract } from './purpose-schema';
export { str, strings, enumeration, object, array, contract } from './purpose-schema';
import { isPurposeSummary, purposeSummaryFailure } from './purpose-summary';
import { annotatePurposeFailure } from './purpose-failure';
import {purposeComparisonBasisSchema,purposeSourceNoteSchema,sourceAssessmentSchema,sourceAssessmentWireSchema,sourceAssessmentRefs,validSourceRequirementRefs,type PurposeSourceAssessment} from './purpose-source-assessment';
import {safePurposeReviewText} from './purpose-summary';
export { isPurposeSummary } from './purpose-summary';
export const purposeContentHash = (text: string) => createHash("sha256").update(text).digest("hex");
export const purposeHash = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
export type PurposeMode = 'off' | 'shadow' | 'advisory';
export type Achievement = 'fulfilled' | 'partial' | 'unclear' | 'not_fulfilled';
export interface PurposeClause {
    id: string;
    sourceRefs: string[];
    canonicalRequirementIds: string[];
    expectedObservable: string;
    conditions: string[];
    exceptions: string[];
    obligation: 'required' | 'optional' | 'ambiguous';
    evidenceNeed: 'static' | 'behavioral' | 'execution_claim' | 'measurement';
}
export interface PurposeSpec {
    version: 1;
    sourceBundleHash: string;
    headSha: string;
    baseSha: string;
    goals: {
        id: string;
        sourceRefs: string[];
        authority: 'authoritative' | 'author_claim';
        clauses: PurposeClause[];
    }[];
    unprocessedSourceRefs: string[];
    ambiguities: string[];
}
export interface PurposeEvidence {
    id: string;
    repositoryHash: string;
    path: string;
    side: 'head' | 'base';
    revision: string;
    startLine: number;
    endLine: number;
    rawHash: string;
    contentHash: string;
    content: string;
    completeness: 'complete_interval';
    collection: 'exact_blob';
    clauseIds: string[];
}
export interface PurposeClauseResult {
    clauseId: string;
    implementation: 'supports' | 'contradicts' | 'unknown';
    testRelation: 'relevant' | 'inadequate' | 'unknown' | 'not_required';
    execution: 'checked_pass' | 'checked_fail' | 'reported_pass' | 'reported_fail' | 'not_observed' | 'not_required';
    evidenceRefs: string[];
    counterEvidenceRefs: string[];
    openQuestions: string[];
    reasonCodes: string[];
    criterionEvidenceRefs: string[];
}
export interface PurposeObservation {
    basis: 'source_text' | 'model_interpretation';
    text: string;
    evidenceRefs: string[];
}
export type PurposeComparisonBasis = {version:1;policy:'pr_body_first_v1';primaryKind:'provided_requirement'|'pr_body'|'linked_issue'|'pr_title'|null};
export type PurposeSourceNote = {text:string;sourceRefs:string[];evidenceRefs:string[]};
export type PurposeAuthorReference = {id:string;sourceUnitId:string;kind:'provided_requirement'|'pr_body'|'linked_issue'|'pr_title';start:number;end:number;textHash:string;excerpt:string;url?:string};
type AuthorSources={spans:readonly PurposeAuthorSpan[]};
export interface PurposeCitedDescription { text: string; evidenceRefs: string[]; }
/** Code/test explanation linked to the reader points (main-body descriptions) it supports; detail only. */
export interface PurposeEvidenceNote { kind: 'mechanism' | 'test'; explainsPointIndexes: number[]; text: string; evidenceRefs: string[]; }
/** Which candidate purpose/condition/exception a reader point addresses; an ID link, not proof of semantic coverage. */
export interface PurposeMemberRef { clauseId: string; part: 'purpose' | 'condition' | 'exception'; index: number; }
export type PurposeFinalFormat = 'purpose_units_v1' | 'purpose_units_v2' | 'purpose_units_v3';
/** What the selected evidence cannot establish; refs are optional and point at the lines that leave it open. */
export interface PurposeUnconfirmed { text: string; evidenceRefs: string[]; }
export interface PurposeFinalProposal {
    clauses: Array<Omit<AssessmentProposal['clauses'][number], 'openQuestions'> & {
        changeSummary?: PurposeCitedDescription;
        scopeNotes?: PurposeCitedDescription[];
        changeObservations: PurposeObservation[];
        testObservations: PurposeObservation[];
        remainingQuestions: {text: string; evidenceRefs: string[]}[];
        sourceNotes?: PurposeSourceNote[];
        evidenceNotes?: PurposeEvidenceNote[];
        sourceAssessment?: PurposeSourceAssessment;
        unconfirmed?: PurposeUnconfirmed[];
        /** Server-set for an unconfirmed row: the original condition or exception sentence left open. Never model-written. */
        checkFocus?: PurposeCheckFocus;
        /** The model's verdict on the requested change without its conditions and exceptions. Never a displayed verdict by itself. */
        coreImplementation?: 'supports' | 'contradicts' | 'unknown';
        /** Server-set from two samples: the core is supported in both and at least one condition is not. */
        claimFit?: PurposeClaimFit;
        unmodifiedConditions?: PurposeUnmodifiedConditions;
        /** Server-set from two samples: one sample found that the code does not meet the request, the merged verdict is not contradicts. */
        sampleConflict?: PurposeSampleConflict;
    }>;
}
/** kind additional_request (E86): an ancillary request of the row left unconfirmed under a core both samples supported; always open,
 * after the member's own conditions, and never one of them. */
export interface PurposeClaimFit { version: 1; status: 'core_supported'; conditions: Array<{text: string; kind: 'condition' | 'exception' | 'additional_request'; state: 'confirmed' | 'open'}> }
/** Original preservation conditions whose cited lines this change does not touch. A diff fact, not proof of equal behavior. */
export type PurposeUnmodifiedConditions = PurposeCheckFocus[];
export interface PurposeCheckFocus { text: string; kind: 'condition' | 'exception' }
/** One sample's finding that the code does not meet the request: that sample's own sentence (or the original condition it contradicted) and its refs.
 * Without text (it could not be stored safely) the reader sees a fixed sentence and the links. */
export interface PurposeSampleConflict { text?: string; evidenceRefs: string[] }
/** E87: the final text-only comparison found that this row's text differs in meaning from the author's text. Display only lowers the
 * row to needs confirmation; the stored verdict is unchanged. sourceRefs are author span IDs, each also in the review's authorReferences. */
export interface PurposeDescriptionCheck { version: 1; status: 'differs'; text: string; sourceRefs: string[] }
export interface PurposeIntentMember { clauseId: string; purpose: string; conditions: string[]; exceptions: string[]; }
export interface PurposeUnitProposal {
    units: Array<Omit<PurposeFinalProposal['clauses'][number], 'clauseId'> & {candidateClauseIds: string[]; purpose: string; readerPointMemberRefs?: PurposeMemberRef[][]; qualifierVerdicts?: PurposeQualifierVerdict[]; intentRelations?: PurposeIntentRelation[]}>;
    contextClauseIds: string[];
}
type PurposeQualifierVerdict = {qualifierId:string;implementation:'supports'|'contradicts'|'unknown';evidenceRefs:string[];comparison?:'current'|'preservation'|'uncertain'};
export const purposeMemberQualifiers = (clause:PurposeClause) =>
    (['condition','exception'] as const).flatMap(kind => (kind==='condition'?clause.conditions:clause.exceptions).map((text,index)=>({
        id:`${clause.id}:${kind}:${index}`,kind,text,
    })));
/** Selection association constrains citation eligibility. It is not proof of semantic relevance. */
export const purposeQualifierEvidenceForMember = (memberId:string,evidence:readonly PurposeEvidence[]) =>
    evidence.filter(e=>e.clauseIds?.includes(memberId)&&e.completeness==='complete_interval'&&e.collection==='exact_blob');
export interface PurposeCoverage {
    readQuestions?: Array<{round: number; clauseId: string; targetId: string; question: string; knownRefs: string[]; reportImpact: string}>;
    diffCoverage?: {comparison: {baseRefSha: string; diffBaseSha: string; headSha: string} | null; files: Array<{path: string; previousPath: string; state: 'provided' | 'partial' | 'unavailable'}>; hunks: Array<{id: string; complete: boolean; evidenceRefs: string[]}>};
    omittedEvidence: Array<{id: string; path: string; side: 'head' | 'base'; revision: string; startLine: number; endLine: number; reason: 'not_selected' | 'packet_budget'}>;
    collection?: {
        changedPaths: Array<{path: string; side: 'head' | 'base'; revision: string; state: 'acquired' | 'unread' | 'unavailable'; ranges: {startLine: number; endLine: number}[]}>;
        accessFailures: Array<{path: string; side: 'head' | 'base'; revision: string; reason: string}>;
        readStops?: Array<{path: string; side: 'head' | 'base'; revision: string; reason: string}>;
        explorationCallExhausted: boolean;
        searchActions: number;
    };
    readOutcomes: Array<{requested?: {startLine: number; endLine: number}; returned?: {startLine: number; endLine: number}[]; reason?: string; round: number; kind: string; targetId: string; startLine: number; endLine: number; evidenceRefs: string[]; outcome: 'available' | 'unavailable' | 'metadata_only' | 'rejected'}>;
    omittedToolResults: number[];
}
/** Request-local private detail only. Portable/persisted summary never contains these observations. */
export interface PurposeFacts {
    version: 1;
    clauses: Array<PurposeFinalProposal['clauses'][number] & {purpose: string; intentMembers?: PurposeIntentMember[]; sourceConflicts?:PurposeIntentPair[]}>;
    coverage: PurposeCoverage;
}
export interface PurposeAssessment {
    version: 1;
    scope: 'stated_purpose_at_snapshot';
    subjectDigest: string;
    state: 'complete' | 'limited' | 'unavailable';
    goals: {
        goalId: string;
        authority: 'authoritative' | 'author_claim';
        clauseResults: PurposeClauseResult[];
        achievement: Achievement;
        assurance: 'deterministic_checked' | 'evidence_assessed' | 'insufficient';
    }[];
    overall: Achievement;
    limitations: string[];
    evidenceIndex: Omit<PurposeEvidence, 'content' | 'clauseIds'>[];
    traceDigest: string;
    facts?: PurposeFacts;
}
/** Authenticated tenant reviewer projection; never raw source or private rationale. */
export type PurposeReaderBlock={text:string;from:string[];evidenceRefs:string[]};
/** Report-level reader summary block: original statement addresses may come from several clauses; refs are server-derived from them. */
export type PurposeSummaryBlock={text:string;from:{clauseId:string;address:string}[];evidenceRefs:string[]};
/** Server-owned completion provenance, never model input. Localization includes the selection reserve and native timer fallback. */
export type PurposeCompletionFallback = {origin:'writer_cannot_write';reason:'analysis_ambiguous'|'insufficient_description'|'language_mismatch'|'provider_refusal'|'writer_invalid'} | {origin:'localization_time_budget'};
export interface PurposeReview {
    completionFallbacks?: PurposeCompletionFallback[];
    /** Server-derived collection notices; never model input or an implementation judgment. */
    unreadChanges?: PurposeUnreadChange[];
 comparisonBasis?:PurposeComparisonBasis;
 authorReferences?:PurposeAuthorReference[];
 readerSummary?:{version:1;blocks:PurposeSummaryBlock[]};
 readerWriting?:{version:1;model:'deepseek-flash'|'gpt-6-luna'|'gpt-6.1-terra'|'claude-sonnet-5-5'|'claude-haiku-5-5';effort:'low'|'medium'|'high';wallMs:number;totalMs:number;input:number;output:number;reasoning:number|null};
    /** Generated language, absent in legacy reports (en); never follow live settings. */
    locale?: import('./tenant-report-language').ReportLanguage;
    version: 1;
    flow: 'explore_final_v1';
    headSha: string;
    baseSha: string;
    // Reference revisions: baseSha is the verified PR diff base, not necessarily the branch tip.
    clauses: {
 /** One short reader row for this existing purpose: the confirmed change and the notes needed to read it; refs derive from its own statements. */
 readerRow?:{version:1;change:PurposeReaderBlock;notes:PurposeReaderBlock[]};
 readerPresentation?:{version:1;title:PurposeReaderBlock|null;changes:PurposeReaderBlock[];essentials:PurposeReaderBlock[]};intentMembers?: PurposeIntentMember[]; changeSummary?: PurposeCitedDescription; scopeNotes?: PurposeCitedDescription[]; clauseId: string; goalId: string; purpose: string; conditions?: string[]; exceptions?: string[]; evidenceRefs?: string[]; counterEvidenceRefs?: string[]; implementation: PurposeClauseResult['implementation']; changeDescriptions: {text: string; evidenceRefs: string[]}[]; testDescriptions: {text: string; evidenceRefs: string[]}[]; sourceNotes?:PurposeSourceNote[]; sourceConflicts?:PurposeIntentPair[]; evidenceNotes?: PurposeEvidenceNote[]; sourceAssessment?: PurposeSourceAssessment; unconfirmed?: PurposeUnconfirmed[]; checkFocus?: PurposeCheckFocus; claimFit?: PurposeClaimFit; unmodifiedConditions?: PurposeUnmodifiedConditions; sampleConflict?: PurposeSampleConflict; descriptionCheck?: PurposeDescriptionCheck}[];
    references: Pick<PurposeEvidence, 'id' | 'path' | 'side' | 'revision' | 'startLine' | 'endLine'>[];
}
export interface PurposeUnreadChange {
    path: string;
    source: 'diff_and_source_collection';
    reason: 'no_acquired_hunk_overlap';
    confidence: 'high';
    /** Empty when diff ranges were unavailable; the file must still be visible. */
    hunks: {id: string; before: {startLine: number; endLine: number} | null; after: {startLine: number; endLine: number} | null; context?: string}[];
}
/** Portable summary deliberately excludes tenant reviewer prose and locations. */
export interface PurposeAssessmentSummary {
    version: 1;
    flow?: 'explore_final_v1';
    scope: 'stated_purpose_at_snapshot';
    state: PurposeAssessment['state'];
    overall: Achievement;
    goals: {
        goalId: string;
        authority: 'authoritative' | 'author_claim';
        achievement: Achievement;
        assurance: 'deterministic_checked' | 'evidence_assessed' | 'insufficient';
        implementation: 'supports' | 'contradicts' | 'unknown';
        testRelation: 'relevant' | 'inadequate' | 'unknown' | 'not_required';
        execution: PurposeClauseResult['execution'];
    }[];
    limitations: string[];
}
const purposeClauseSchema = object({sourceRefs: strings(), expectedObservable: str, conditions: strings(8), exceptions: strings(8), obligation: enumeration('required', 'optional', 'ambiguous'), evidenceNeed: enumeration('static', 'behavioral', 'execution_claim', 'measurement')});
export const purposeProposalSchema = object({ goals: array(object({ sourceRefs: strings(), clauses: array(purposeClauseSchema, 32) }), 16), contextRefs: strings(256), unprocessedSourceRefs: strings(256), ambiguities: strings(32) });
/** Common one-shot purpose wire: the server derives parent/document bookkeeping. */
export const purposeExploreProposalSchema = object({goals: array(object({clauses: array(purposeClauseSchema, 32)}), 16), ambiguities: strings(32)});
export type PurposeExploreProposal = {goals: {clauses: PurposeProposal['goals'][number]['clauses']}[]; ambiguities: string[]};
export const isPurposeExploreProposal = contract<PurposeExploreProposal>(purposeExploreProposalSchema);
/** Purpose wire only: ignore unused keys, never fill/coerce values or repair source references. */
export function normalizePurposeExploreWire(value: unknown): unknown {
    const record=(v:unknown):v is Record<string,unknown>=>v!==null&&typeof v==='object'&&!Array.isArray(v);
    const pick=(v:unknown,keys:string[]):unknown=>record(v)?Object.fromEntries(keys.filter(k=>Object.hasOwn(v,k)).map(k=>[k,v[k]])):v;
    const root=pick(value,Object.keys(purposeExploreProposalSchema.properties));
    if(record(root)&&Array.isArray(root.goals))root.goals=root.goals.map(value=>{
        const goal=pick(value,['clauses']);
        if(record(goal)&&Array.isArray(goal.clauses))goal.clauses=goal.clauses.map(c=>pick(c,Object.keys(purposeClauseSchema.properties)));
        return goal;
    });
    return normalizePurposeGeneratedProse(root,'purpose');
}

export function purposeExploreRequestSchema(sources: unknown): object {
    const schema: any = structuredClone(purposeExploreProposalSchema);
    const ids = (sources as {spans?: {id: string}[]})?.spans?.map(s => s.id) ?? [];
    const refs = schema.properties.goals.items.properties.clauses.items.properties.sourceRefs;
    if (ids.length) refs.items = enumeration(...ids); else refs.maxItems = 0;
    return schema;
}
export interface PurposeProposal {
    goals: {
        sourceRefs: string[];
        clauses: Omit<PurposeClause, 'id' | 'canonicalRequirementIds'>[];
    }[];
    contextRefs: string[];
    unprocessedSourceRefs: string[];
    ambiguities: string[];
}
export const isPurposeProposal = contract<PurposeProposal>(purposeProposalSchema);
const implementation = enumeration('supports', 'contradicts', 'unknown'), testRelation = enumeration('relevant', 'inadequate', 'unknown', 'not_required');
export const readSchema = object({ path: str, side: enumeration('head', 'base'), startLine: { type: 'integer', minimum: 1, maximum: 1000000 }, endLine: { type: 'integer', minimum: 1, maximum: 1000000 }, clauseId: str, reason: str });
export interface PurposeReadRequest {
    path: string;
    side: 'head' | 'base';
    startLine: number;
    endLine: number;
    clauseId: string;
    reason: string;
}
export const isPurposeReadRequest = contract<PurposeReadRequest>(readSchema);
export const assessmentProposalSchema = object({ clauses: array(object({ clauseId: str, implementation, testRelation, evidenceRefs: strings(16), counterEvidenceRefs: strings(16), openQuestions: strings(8) }), 32), readRequests: array(readSchema, 8), searchRequests: array(object({ query: str, paths: strings(8), clauseId: str }), 8) });
export interface AssessmentProposal {
    clauses: Omit<PurposeClauseResult, 'execution' | 'reasonCodes' | 'criterionEvidenceRefs'>[];
    readRequests: PurposeReadRequest[];
    searchRequests: {
        query: string;
        paths: string[];
        clauseId: string;
    }[];
}
export const isAssessmentProposal = contract<AssessmentProposal>(assessmentProposalSchema);
const observationSchema = object({ basis: enumeration('source_text', 'model_interpretation'), text: str, evidenceRefs: {...strings(16), minItems: 1} });
/** Final interpretation has no tools, execution status, authority or overall grade fields. */
const citedDescriptionSchema = object({text: str, evidenceRefs: {...strings(16), minItems: 1}});
const finalClauseProperties = {changeSummary: citedDescriptionSchema, scopeNotes: array(citedDescriptionSchema, 8), clauseId: str, implementation, testRelation, evidenceRefs: strings(16), counterEvidenceRefs: strings(16), changeObservations: array(observationSchema, 8), testObservations: array(observationSchema, 8), remainingQuestions: array(object({text: str, evidenceRefs: strings(16)}), 8)};
export const purposeFinalSchema = object({clauses: array({...object(finalClauseProperties), required: Object.keys(finalClauseProperties).filter(k => k !== 'changeSummary' && k !== 'scopeNotes')}, 32)});
/** Provider-only quote shape. Internal report/storage contracts stay unchanged. */
const wireObservationSchema = {anyOf: [
    object({basis: enumeration('source_text'), text: str, evidenceId: str}),
    object({basis: enumeration('model_interpretation'), text: str, evidenceRefs: {...strings(16), minItems: 1}}),
]};
const {testRelation: _wireTestRelation, remainingQuestions: _wireQuestions, ...wireClauseProperties} = finalClauseProperties;
const purposeFinalWireSchema = object({clauses: array(object({...wireClauseProperties,
    changeSummary: {anyOf: [citedDescriptionSchema, {type: 'null'}]},
    changeObservations: array(wireObservationSchema, 8), testObservations: array(wireObservationSchema, 8),
}), 32)});
type WireObservation = {basis: 'source_text'; text: string; evidenceId: string} | PurposeObservation;
const legacyCompatibleWireSchema: any = structuredClone(purposeFinalWireSchema);
legacyCompatibleWireSchema.properties.clauses.items.required = legacyCompatibleWireSchema.properties.clauses.items.required.filter((k: string) => k !== 'changeSummary' && k !== 'scopeNotes');
const validFinalWire = contract<{clauses: Array<Omit<PurposeFinalProposal['clauses'][number], 'testRelation' | 'remainingQuestions' | 'changeObservations' | 'testObservations' | 'changeSummary'> & {changeSummary?: PurposeCitedDescription | null; changeObservations: WireObservation[]; testObservations: WireObservation[]}>}>(legacyCompatibleWireSchema);
const {clauseId: _unitClauseId, ...unitFields} = wireClauseProperties;
const unitWireSchema = object({units: array(object({...unitFields,
    candidateClauseIds: {...strings(32), minItems: 1}, purpose: str,
    changeSummary: {anyOf: [citedDescriptionSchema, {type: 'null'}]},
    changeObservations: array(wireObservationSchema, 8), testObservations: array(wireObservationSchema, 8),
}), 16), contextClauseIds: strings(32)});
const validUnitWire = contract<{units: Array<Omit<PurposeUnitProposal['units'][number], 'testRelation' | 'remainingQuestions' | 'changeObservations' | 'testObservations' | 'changeSummary'> & {changeSummary: PurposeCitedDescription | null; changeObservations: WireObservation[]; testObservations: WireObservation[]}>; contextClauseIds: string[]}>(unitWireSchema);
const memberRefSchema = object({clauseId: str, part: enumeration('purpose', 'condition', 'exception'), index: {type: 'integer', minimum: 0, maximum: 31}});
const readerPointSchema = object({text: str, evidenceRefs: {...strings(16), minItems: 1}, memberRefs: array(memberRefSchema, 8)});
const evidenceNoteSchema = object({kind: enumeration('mechanism', 'test'), explainsPointIndexes: {type: 'array', items: {type: 'integer', minimum: 0, maximum: 7}, minItems: 1, maxItems: 8, uniqueItems: true}, text: str, evidenceRefs: {...strings(16), minItems: 1}});
const {changeObservations: _v2Change, testObservations: _v2Test, ...unitV2Fields} = unitFields;
/** v2: reader points are the main body; code/test explanations are notes linked to point indexes. */
const unitV2WireSchema = object({units: array(object({...unitV2Fields,
    candidateClauseIds: {...strings(32), minItems: 1}, purpose: str,
    changeSummary: {anyOf: [citedDescriptionSchema, {type: 'null'}]},
    sourceNotes: array(purposeSourceNoteSchema,3), readerPoints: array(readerPointSchema, 8), evidenceNotes: array(evidenceNoteSchema, 12), sourceAssessment: sourceAssessmentWireSchema,
}), 16), contextClauseIds: strings(32)});
type WireUnitV2 = Omit<PurposeUnitProposal['units'][number], 'testRelation' | 'remainingQuestions' | 'changeObservations' | 'testObservations' | 'changeSummary' | 'evidenceNotes' | 'readerPointMemberRefs' | 'sourceAssessment'> & {sourceAssessment?: Omit<PurposeSourceAssessment,'version'|'scope'>; changeSummary: PurposeCitedDescription | null; readerPoints: Array<{text: string; evidenceRefs: string[]; memberRefs?: PurposeMemberRef[]}>; evidenceNotes: PurposeEvidenceNote[]};
/** New requests ask only text/evidenceRefs per point; an older response's memberRefs is still read and validated. */
const unitV2RequestSchema: any = structuredClone(unitV2WireSchema);
delete unitV2RequestSchema.properties.units.items.properties.readerPoints.items.properties.memberRefs;
unitV2RequestSchema.properties.units.items.properties.readerPoints.items.required = ['text', 'evidenceRefs'];
const unitV2ReadSchema: any = structuredClone(unitV2WireSchema);
const qualifierFields={qualifierId:str,implementation,evidenceRefs:strings(4)};
const qualifierComparison=enumeration('current','preservation','uncertain');
const qualifierVerdictsSchema={type:'array',items:{...object({...qualifierFields,comparison:qualifierComparison}),required:Object.keys(qualifierFields)},maxItems:512};
const intentPairFields={memberId:str,prBodySpanId:str,linkedIssueSpanId:str,prBodyMeaning:str,linkedIssueMeaning:str};
const intentRelationFields={...intentPairFields,relation:enumeration('compatible','independent','ambiguous','conflicting')};
const intentRelationsSchema={type:'array',items:object(intentRelationFields),maxItems:32};
Object.assign(unitV2ReadSchema.properties.units.items.properties,{qualifierVerdicts:qualifierVerdictsSchema,intentRelations:intentRelationsSchema,coreImplementation:implementation});
unitV2ReadSchema.properties.units.items.required = unitV2ReadSchema.properties.units.items.required.filter((key:string)=>key!=='sourceAssessment'&&key!=='sourceNotes');
unitV2ReadSchema.properties.units.items.properties.readerPoints.items.required = ['text', 'evidenceRefs'];
const validUnitV2Wire = contract<{units: WireUnitV2[]; contextClauseIds: string[]}>(unitV2ReadSchema);
const unconfirmedSchema = object({text: str, evidenceRefs: strings(16)});
/** v3: the single final writes the reader report itself; unit evidenceRefs and the title refs are derived from the points. */
const unitV3WireSchema = object({units: array(object({candidateClauseIds: {...strings(32), minItems: 1}, implementation, title: str,
    points: array(citedDescriptionSchema, 8), unconfirmed: array(unconfirmedSchema, 8), counterEvidenceRefs: strings(16)}), 16), contextClauseIds: strings(32)});
type WireUnitV3 = {candidateClauseIds: string[]; implementation: PurposeClauseResult['implementation']; title: string; points: PurposeCitedDescription[]; unconfirmed: PurposeUnconfirmed[]; counterEvidenceRefs: string[]};
const validUnitV3Wire = contract<{units: WireUnitV3[]; contextClauseIds: string[]}>(unitV3WireSchema);
const parsedObservation = (o: WireObservation): PurposeObservation => 'evidenceId' in o
    ? {basis: 'source_text', text: o.text, evidenceRefs: [o.evidenceId]} : o;
function parseUnitV2(value:{units:WireUnitV2[];contextClauseIds:string[]}):PurposeUnitProposal {
    return {units: value.units.map(({changeSummary, readerPoints, evidenceNotes, sourceAssessment, ...u}) => ({...u, ...(sourceAssessment?{sourceAssessment:{version:1 as const,scope:'collected_source_at_snapshot' as const,...sourceAssessment}}:{}), ...(changeSummary ? {changeSummary} : {}), testRelation: 'unknown', remainingQuestions: [],
        changeObservations: readerPoints.map(p => ({basis: 'model_interpretation' as const, text: p.text, evidenceRefs: [...p.evidenceRefs]})), testObservations: [],
        evidenceNotes: evidenceNotes.map(n => ({kind: n.kind, explainsPointIndexes: [...n.explainsPointIndexes], text: n.text, evidenceRefs: [...n.evidenceRefs]})),
        ...(readerPoints.some(p => p.memberRefs) ? {readerPointMemberRefs: readerPoints.map(p => (p.memberRefs ?? []).map(m => ({...m})))} : {})})), contextClauseIds: [...value.contextClauseIds]};
}
export function parsePurposeUnitsWire(value: unknown, format: PurposeFinalFormat = 'purpose_units_v1', validateLanguage?: (value: unknown) => void): PurposeUnitProposal {
    value=normalizePurposeGeneratedProse(value,format==='purpose_units_v3'?'unitsV3':'units');
    if (format === 'purpose_units_v3') {
        if (!validUnitV3Wire(value)) throw new Error('purpose_final_wire_schema');
        validateLanguage?.(value);
        // Title fills the existing purpose/changeSummary slots; points are the main-body interpretation; no test, note or scope prose.
        return {units: value.units.map(u => { const refs = [...new Set(u.points.flatMap(p => p.evidenceRefs))];
            return {candidateClauseIds: [...u.candidateClauseIds], purpose: u.title, implementation: u.implementation, ...(refs.length ? {changeSummary: {text: u.title, evidenceRefs: refs}} : {}),
                evidenceRefs: refs, counterEvidenceRefs: [...u.counterEvidenceRefs], testRelation: 'unknown' as const, remainingQuestions: [],
                changeObservations: u.points.map(p => ({basis: 'model_interpretation' as const, text: p.text, evidenceRefs: [...p.evidenceRefs]})), testObservations: [],
                unconfirmed: u.unconfirmed.map(n => ({text: n.text, evidenceRefs: [...n.evidenceRefs]}))}; }), contextClauseIds: [...value.contextClauseIds]};
    }
    if (format === 'purpose_units_v2') {
        if (!validUnitV2Wire(value)) throw new Error('purpose_final_wire_schema');
        validateLanguage?.(value);
        // Reader points occupy the existing interpretation slot; no test observation is promoted to the main body.
        return parseUnitV2(value);
    }
    if (!validUnitWire(value)) throw new Error('purpose_final_wire_schema');
    validateLanguage?.(value);
    return {units: value.units.map(({changeSummary, ...u}) => ({...u, ...(changeSummary ? {changeSummary} : {}), testRelation: 'unknown', remainingQuestions: [], changeObservations: u.changeObservations.map(parsedObservation), testObservations: u.testObservations.map(parsedObservation)})), contextClauseIds: [...value.contextClauseIds]};
}
export function parsePurposeFinalWire(value: unknown, validateLanguage?: (value: unknown) => void): PurposeFinalProposal {
    value=normalizePurposeGeneratedProse(value,'final');
    if (!validFinalWire(value)) throw new Error('purpose_final_wire_schema');
    validateLanguage?.(value);
    return {clauses: value.clauses.map(({changeSummary, ...c}) => ({...c, ...(changeSummary ? {changeSummary} : {}), testRelation: 'unknown', remainingQuestions: [], changeObservations: c.changeObservations.map(parsedObservation), testObservations: c.testObservations.map(parsedObservation)}))};
}
/** Wire constraint only: local source closure remains the trust boundary. */
/** fixed (E85 S3, Claude member requests): no enum or count derived from the request's IDs; the same format yields the same schema. */
export function purposeFinalRequestSchema(spec: unknown, evidence: unknown, format?: PurposeFinalFormat, sources?:AuthorSources, qualifierAssessment?:PurposeQualifierAssessment, fixed=false): object {
    if (fixed && format !== 'purpose_units_v2') throw new Error('purpose_wire_schema_unsupported');
    const schema: any = structuredClone(format === 'purpose_units_v3' ? unitV3WireSchema : format === 'purpose_units_v2' ? unitV2RequestSchema : format ? unitWireSchema : purposeFinalWireSchema);
    const clauseIds = fixed ? [] : (spec as PurposeSpec | undefined)?.goals?.flatMap(g => g.clauses.map(c => c.id)) ?? [];
    const evidenceIds = fixed ? ['\u0000'] : Array.isArray(evidence) ? evidence.map(e => e.id) : [];
    const row = (format ? schema.properties.units : schema.properties.clauses).items.properties;
    if (format) {
        row.candidateClauseIds.items = clauseIds.length ? enumeration(...clauseIds) : str;
        schema.properties.contextClauseIds.items = clauseIds.length ? enumeration(...clauseIds) : str;
    } else {
        row.clauseId = clauseIds.length ? enumeration(...clauseIds) : str;
        schema.properties.clauses.minItems = clauseIds.length;
        schema.properties.clauses.maxItems = clauseIds.length;
    }
    const refs = () => fixed ? strings(16) : evidenceIds.length ? {...strings(16), items: enumeration(...evidenceIds)} : {...strings(16), maxItems: 0};
    if (format === 'purpose_units_v3') {
        row.counterEvidenceRefs = refs(); row.points.items.properties.evidenceRefs = {...refs(), minItems: 1}; row.unconfirmed.items.properties.evidenceRefs = refs();
        if (!evidenceIds.length) row.points.maxItems = 0;
        return schema;
    }
    row.evidenceRefs = refs(); row.counterEvidenceRefs = refs();
    row.changeSummary.anyOf[0].properties.evidenceRefs = {...refs(), minItems: 1};
    row.scopeNotes.items.properties.evidenceRefs = {...refs(), minItems: 1};
    if (!evidenceIds.length) { row.changeSummary = {type: 'null'}; row.scopeNotes.maxItems = 0; }
    if (format === 'purpose_units_v2') {
        if(qualifierAssessment){
            const issued=fixed?[]:(spec as PurposeSpec|undefined)?.goals?.flatMap(g=>g.clauses.flatMap(purposeMemberQualifiers)).map(q=>q.id)??[];
            const verdicts=structuredClone(qualifierVerdictsSchema);
            if(!fixed)verdicts.maxItems=issued.length;
            verdicts.items.properties.qualifierId=issued.length?enumeration(...issued):str;
            verdicts.items.properties.evidenceRefs=fixed?strings(4):evidenceIds.length?{...strings(4),items:enumeration(...evidenceIds)}:{...strings(4),maxItems:0};
            if(qualifierAssessment==='member_comparison_v2'){
                verdicts.items.required.push('comparison');
                const sides=compareAuthorSources(sources?.spans??[]);
                const specMembers=(spec as PurposeSpec|undefined)?.goals?.flatMap(g=>g.clauses)??[];
                const eligible=specMembers.filter(c=>comparableMemberSpans(c,sides).length).map(c=>c.id);
                const relations=structuredClone(intentRelationsSchema);
                if(fixed){}else if(eligible.length){
                    const fields=relations.items.properties as typeof intentRelationFields;
                    fields.memberId={...str,...enumeration(...eligible)};
                    fields.prBodySpanId={...str,...enumeration(...sides.prBody)};
                    fields.linkedIssueSpanId={...str,...enumeration(...sides.linkedIssue)};
                }else relations.maxItems=0;
                row.intentRelations=relations;
                row.coreImplementation=implementation;
                schema.properties.units.items.required.push('intentRelations','coreImplementation');
            }else delete (verdicts.items.properties as {comparison?:unknown}).comparison;
            row.qualifierVerdicts=verdicts;
            schema.properties.units.items.required.push('qualifierVerdicts');
        }
        const point = row.readerPoints.items.properties, note = row.evidenceNotes.items.properties;
        const sourceIds=fixed?[]:sources?.spans.map(s=>s.id)??[];
        row.sourceNotes.items.properties.sourceRefs=sourceIds.length?{...strings(8),minItems:1,items:enumeration(...sourceIds)}:{...strings(8),minItems:1};
        row.sourceNotes.items.properties.evidenceRefs=refs();
        if(!sourceIds.length&&!fixed)row.sourceNotes.maxItems=0;
        // New final requests ask only for distinct test assertions; legacy reads still accept mechanism notes.
        note.kind = enumeration('test');
        point.evidenceRefs = {...refs(), minItems: 1}; note.evidenceRefs = {...refs(), minItems: 1};
        row.sourceAssessment.properties.additionalRequirements.items.properties.evidenceRefs = refs();
        if (!evidenceIds.length) { row.readerPoints.maxItems = 0; row.evidenceNotes.maxItems = 0; }
        return schema;
    }
    for (const key of ['changeObservations', 'testObservations']) {
        const [quote, interpretation] = row[key].items.anyOf;
        quote.properties.evidenceId = evidenceIds.length ? enumeration(...evidenceIds) : str;
        interpretation.properties.evidenceRefs = evidenceIds.length ? {...refs(), minItems: 1} : refs();
        if (!evidenceIds.length) row[key].maxItems = 0;
    }
    return schema;
}
export const isPurposeFinalProposal = contract<PurposeFinalProposal>(purposeFinalSchema);
export function validatePurposeFinal(value: unknown, spec: PurposeSpec, evidence: PurposeEvidence[]): PurposeFinalProposal {
    if (!isPurposeFinalProposal(value)) throw new Error('purpose_final_schema');
    const ids = new Set(spec.goals.flatMap(g => g.clauses.map(c => c.id)));
    if (value.clauses.length !== ids.size || new Set(value.clauses.map(c => c.clauseId)).size !== ids.size || value.clauses.some(c => !ids.has(c.clauseId))) throw new Error('purpose_final_clause_reference');
    validateFinalReferences(value.clauses, evidence);
    return value;
}
function validateFinalReferences(clauses: PurposeFinalProposal['clauses'], evidence: PurposeEvidence[]): void {
    const sent = new Map(evidence.map(e => [e.id, e]));
    for (const c of clauses) {
        const observations = [...c.changeObservations, ...c.testObservations];
        const refs = [...c.evidenceRefs, ...c.counterEvidenceRefs, ...observations.flatMap(o => o.evidenceRefs), ...c.remainingQuestions.flatMap(q => q.evidenceRefs), ...(c.changeSummary?.evidenceRefs ?? []), ...(c.scopeNotes ?? []).flatMap(n => n.evidenceRefs), ...(c.evidenceNotes ?? []).flatMap(n => n.evidenceRefs), ...(c.unconfirmed ?? []).flatMap(n => n.evidenceRefs), ...(c.sourceNotes??[]).flatMap(n=>n.evidenceRefs), ...sourceAssessmentRefs(c.sourceAssessment)];
        if (refs.some(id => !sent.has(id))) throw new Error('purpose_final_reference');
        for (const o of observations) if (o.basis === 'source_text' && (o.evidenceRefs.length !== 1 || !sent.get(o.evidenceRefs[0])!.content.includes(o.text))) throw new Error('purpose_final_quote');
    }
}
const {clauseId: _unitInternalClauseId, ...unitInternalFields} = finalClauseProperties;
const unitProposalSchema = (unitLimit: number) => object({units: array({...object({...unitInternalFields, candidateClauseIds: {...strings(32),minItems:1}, purpose:str, sourceNotes:array(purposeSourceNoteSchema,3), evidenceNotes: array(evidenceNoteSchema, 12), sourceAssessment:sourceAssessmentSchema, readerPointMemberRefs: array(array(memberRefSchema, 8), 8), unconfirmed: array(unconfirmedSchema, 8), qualifierVerdicts:qualifierVerdictsSchema,intentRelations:intentRelationsSchema,coreImplementation:implementation}), required: Object.keys({...unitInternalFields,candidateClauseIds:0,purpose:0}).filter(k=>k!=='changeSummary'&&k!=='scopeNotes')},unitLimit),contextClauseIds:strings(32)});
const unitProposalShape = contract<PurposeUnitProposal>(unitProposalSchema(16));
// The wire allows 16 grouped units. The server can restore up to 32 originally issued members.
const recoveredUnitShape = contract<PurposeUnitProposal>(unitProposalSchema(32));
export function validatePurposeUnits(value: unknown, spec: PurposeSpec, evidence: PurposeEvidence[], counterByCandidate: Array<{clauseId:string;counterEvidenceRefs:string[]}> = [], sources?:AuthorSources): PurposeUnitProposal {
    if (!unitProposalShape(value)) throw new Error('purpose_final_schema');
    validatePurposeUnitIntegrity(value,spec,evidence,counterByCandidate,sources);
    return value;
}
function validatePurposeUnitIntegrity(value:PurposeUnitProposal,spec:PurposeSpec,evidence:PurposeEvidence[],counterByCandidate:Array<{clauseId:string;counterEvidenceRefs:string[]}>,sources?:AuthorSources):void {
    const expected = new Set(spec.goals.flatMap(g=>g.clauses.map(c=>c.id)));
    const assigned = [...value.units.flatMap(u=>u.candidateClauseIds),...value.contextClauseIds];
    if (assigned.length!==expected.size || new Set(assigned).size!==expected.size || assigned.some(id=>!expected.has(id))) throw new Error('purpose_final_clause_reference');
    validateFinalReferences(value.units.map(u=>({...u,clauseId:u.candidateClauseIds[0]})),evidence);
    const candidates = new Map(spec.goals.flatMap(g=>g.clauses.map(c=>[c.id,c] as const)));
    const issued=new Set(evidence.map(e=>e.id));
    for (const u of value.units) {
        if(u.qualifierVerdicts?.length){
            const allowed=new Set(u.candidateClauseIds.flatMap(id=>purposeMemberQualifiers(candidates.get(id)!)).map(q=>q.id));
            const reported=u.qualifierVerdicts.map(q=>q.qualifierId);
            if(new Set(reported).size!==reported.length||reported.some(id=>!allowed.has(id)))throw new Error('purpose_final_member_reference');
            if(u.qualifierVerdicts.some(q=>q.evidenceRefs.some(id=>!issued.has(id))))throw new Error('purpose_final_reference');
        }
        if((u.sourceNotes??[]).some(n=>n.sourceRefs.some(id=>!sources?.spans.some(s=>s.id===id))))throw new Error('purpose_source_closure');
        if(u.sourceAssessment&&!validSourceRequirementRefs(u.sourceAssessment))throw new Error('purpose_final_reference');
        // Notes must explain an existing reader point of their own unit; member refs must name an existing qualifier of a member.
        if ((u.evidenceNotes ?? []).some(n => n.explainsPointIndexes.some(i => i >= u.changeObservations.length))) throw new Error('purpose_final_note_reference');
        if (u.readerPointMemberRefs !== undefined && u.readerPointMemberRefs.length !== u.changeObservations.length) throw new Error('purpose_final_member_reference');
        for (const ref of (u.readerPointMemberRefs ?? []).flat()) {
            const member = u.candidateClauseIds.includes(ref.clauseId) ? candidates.get(ref.clauseId) : undefined;
            const limit = ref.part === 'purpose' ? 1 : ref.part === 'condition' ? member?.conditions.length ?? 0 : member?.exceptions.length ?? 0;
            if (!member || ref.index >= limit) throw new Error('purpose_final_member_reference');
        }
    }
    for (const link of counterByCandidate) {
        if(!expected.has(link.clauseId))throw new Error('purpose_final_counter_reference');
        if(!link.counterEvidenceRefs.length)continue;
        const unit=value.units.find(u=>u.candidateClauseIds.includes(link.clauseId));
        if(!unit)throw new Error('purpose_final_counter_reference');
        // Preserve the candidate's acquired source, not the locator's provisional semantic label.
        const refs=new Set([...unit.evidenceRefs,...unit.counterEvidenceRefs,...[...unit.changeObservations,...unit.testObservations].flatMap(o=>o.evidenceRefs),...(unit.evidenceNotes??[]).flatMap(n=>n.evidenceRefs),...(unit.changeSummary?.evidenceRefs??[]),...(unit.scopeNotes??[]).flatMap(n=>n.evidenceRefs),...(unit.unconfirmed??[]).flatMap(n=>n.evidenceRefs)]);
        if(link.counterEvidenceRefs.some(id=>!issued.has(id)||!refs.has(id)))throw new Error('purpose_final_counter_reference');
    }
}

// A single-source canonical check cannot certify a withheld cross-source or
// prior-state comparison. The server mark does not enter the generated wire.
const comparisonWithheld = new WeakSet<PurposeUnitProposal['units'][number]>();
export const purposeUnitComparisonWithheld=(unit:PurposeUnitProposal['units'][number])=>comparisonWithheld.has(unit);
const unresolvedQualifiers = new WeakMap<PurposeUnitProposal['units'][number], PurposeCheckFocus[]>();
/** Original member conditions/exceptions that did not pass the server qualifier gate for this unit, in member order. */
const unmodifiedQualifiers = new WeakMap<PurposeUnitProposal['units'][number], Set<string>>();
/** Passed preservation qualifiers whose cited current lines are outside every hunk. */
export const purposeUnitUnmodifiedQualifiers=(unit:PurposeUnitProposal['units'][number]):ReadonlySet<string>=>unmodifiedQualifiers.get(unit)??new Set();
const passedQualifiers = new WeakMap<PurposeUnitProposal['units'][number], Set<string>>();
/** Issued qualifier IDs that passed every server check for this unit. */
export const purposeUnitPassedQualifiers=(unit:PurposeUnitProposal['units'][number]):ReadonlySet<string>=>passedQualifiers.get(unit)??new Set();
export const purposeUnitUnresolvedQualifiers=(unit:PurposeUnitProposal['units'][number])=>unresolvedQualifiers.get(unit)??[];
/** A server-added unit (no model comparison) never inherits a canonical requirement outcome. */
export const withholdPurposeUnitComparison=(unit:PurposeUnitProposal['units'][number])=>{comparisonWithheld.add(unit);};

/** Active v2 only: retain acquired candidate sources as neutral unit refs, never as claim citations or counters. */
export function normalizePurposeUnitsV2(value: unknown, spec: PurposeSpec, evidence: PurposeEvidence[], acquiredByCandidate: Array<{clauseId:string;counterEvidenceRefs:string[]}> = [], sources?:AuthorSources, qualifierAssessment?:PurposeQualifierAssessment, diffBaseSha?:string, unmodified:ReadonlySet<string>=new Set()): PurposeUnitProposal {
    if (!unitProposalShape(value)) throw new Error('purpose_final_schema');
    const proposal = structuredClone(value);
    const assigned = new Set([...proposal.units.flatMap(unit => unit.candidateClauseIds), ...proposal.contextClauseIds]);
    const missing = spec.goals.flatMap(goal => goal.clauses).filter(clause => !assigned.has(clause.id));
    for (const clause of missing) {
        const unit: PurposeUnitProposal['units'][number] = {
            candidateClauseIds: [clause.id], purpose: clause.expectedObservable, implementation: 'unknown',
            testRelation: 'unknown', evidenceRefs: evidence.filter(item => item.clauseIds?.includes(clause.id)).map(item => item.id),
            counterEvidenceRefs: [], changeObservations: [], testObservations: [], remainingQuestions: [],
        };
        comparisonWithheld.add(unit);
        proposal.units.push(unit);
    }
    // Check the full assignment, including all original IDs, references and duplicates.
    validatePurposeUnitIntegrity(proposal, spec, evidence, [], sources);
    retainPurposeUnitSources(proposal,spec,evidence,acquiredByCandidate);
    if(qualifierAssessment){
        const members=new Map(spec.goals.flatMap(g=>g.clauses.map(c=>[c.id,c] as const)));
        const spans = sources?.spans ?? [];
        const sides = compareAuthorSources(spans);
        const conflictingScopes=new Set(proposal.units.flatMap(unit=>(unit.intentRelations??[])
            .filter(pair => pair.relation === 'conflicting' && unit.candidateClauseIds.includes(pair.memberId)
                && comparableMemberSpans(members.get(pair.memberId)!, sides).some(id => intentPairRefIds(pair).includes(id)))
            .map(purposeIntentScopeKey)));
        for(const [unitIndex,unit] of proposal.units.entries()){
            const proposed=unit.implementation,coreProposed=unit.coreImplementation;
            const intent=qualifierAssessment==='member_comparison_v2'
                ?applyIntentRelations(unit,members,sides,conflictingScopes):undefined;
            if(!intent)delete unit.intentRelations;
            const afterIntent=unit.implementation;
            // Conflicting, ambiguous or unmatched author intent leaves no settled request to support.
            if(intent&&(intent.confirmed.length||intent.ambiguous||intent.missing)&&unit.coreImplementation)unit.coreImplementation='unknown';
            const verdicts=new Map(unit.qualifierVerdicts?.map(q=>[q.qualifierId,q]));
            let qualified=true;
            for(const id of unit.candidateClauseIds){
                const qualifiers=purposeMemberQualifiers(members.get(id)!);
                if(!qualifiers.length)continue;
                const applicable=new Map(purposeQualifierEvidenceForMember(id,evidence).map(e=>[e.id,e]));
                for(const q of qualifiers){
                    const verdict=verdicts.get(q.id);
                    const originalCount=verdict?.evidenceRefs.length??0;
                    if(verdict)verdict.evidenceRefs=verdict.evidenceRefs.filter(ref=>applicable.has(ref));
                    const cited=(verdict?.evidenceRefs??[]).map(ref=>applicable.get(ref)!);
                    const head=cited.some(e=>e.side==='head'&&e.revision===spec.headSha);
                    const base=cited.some(e=>e.side==='base'&&(e.revision===spec.baseSha||e.revision===diffBaseSha));
                    // Lines outside every hunk of a fully known diff are the same text before and after, so the base citation would repeat them.
                    const sameText=head&&diffBaseSha!==undefined&&cited.every(e=>e.side==='base'||unmodified.has(e.id));
                    const requiresPriorState=qualifierAssessment==='member_comparison_v2'&&explicitlyRequiresPriorState(q.text);
                    const result=!verdict?'missing':verdict.implementation!=='supports'?'nonpositive':!head?'missing_head':
                        qualifierAssessment==='member_v1'?'passed':
                        !verdict.comparison||verdict.comparison==='uncertain'||requiresPriorState&&verdict.comparison!=='preservation'?'comparison_uncertain':
                        verdict.comparison==='preservation'&&!base&&!sameText?'missing_base':'passed';
                    if(result==='passed'&&verdict!.comparison==='preservation'&&sameText)unmodifiedQualifiers.set(unit,new Set([...(unmodifiedQualifiers.get(unit)??[]),q.id]));
                    if(result==='passed')passedQualifiers.set(unit,new Set([...(passedQualifiers.get(unit)??[]),q.id]));
                    else{qualified=false;unresolvedQualifiers.set(unit,[...(unresolvedQualifiers.get(unit)??[]),{text:q.text,kind:q.kind}]);}
                    observePurposeMeasurement(()=>({
                        kind:'qualifier',memberIds:[...unit.candidateClauseIds],memberId:id,qualifierId:q.id,qualifierKind:q.kind,
                        requiresPriorState,...(sameText?{unmodified:true as const}:{}),comparison:verdict?.comparison??null,proposed:verdict?.implementation??null,
                        head,base,removedRefs:originalCount-cited.length,evidenceRefs:cited.map(e=>e.id),result,
                    }));
                }
            }
            if(unit.implementation!=='contradicts'&&(qualifierAssessment==='member_comparison_v2'||unit.implementation==='supports')){
                if(!qualified){
                    unit.implementation='unknown';
                    if(qualifierAssessment==='member_comparison_v2')comparisonWithheld.add(unit);
                }
                else if(unit.implementation==='supports'){
                    unit.evidenceRefs=[...new Set([...unit.evidenceRefs,...[...verdicts.values()].flatMap(v=>v.evidenceRefs)])];
                }
            }
            observePurposeMeasurement(()=>({
                kind:'unit',unitIndex,memberIds:[...unit.candidateClauseIds],proposed,afterIntent,
                afterQualifiers:unit.implementation,...(coreProposed?{coreProposed,coreAfterIntent:unit.coreImplementation!}:{}),...(intent?{intent}:{}),
            }));
        }
    }else for(const unit of proposal.units)delete unit.intentRelations;
    // Recheck existing bounds and same-unit retention after the union; never truncate to fit.
    if (!recoveredUnitShape(proposal)) throw new Error('purpose_final_schema');
    validatePurposeUnitIntegrity(proposal, spec, evidence, acquiredByCandidate, sources);
    return proposal;
}
function applyIntentRelations(
    unit:PurposeUnitProposal['units'][number],members:ReadonlyMap<string,PurposeClause>,sides:ReturnType<typeof compareAuthorSources>,conflictingScopes:ReadonlySet<string>,
):PurposeIntentObservation {
    const anchors=new Map(unit.candidateClauseIds.map(id=>[id,comparableMemberSpans(members.get(id)!,sides)]));
    const checked=new Set<string>(),coverage=new Set<string>();
    let ambiguous=false;
    const confirmed:PurposeIntentObservation['confirmed']=[];
    for(const relation of unit.intentRelations??[]){
        const {memberId,prBodySpanId,linkedIssueSpanId}=relation;
        const owned=anchors.get(memberId),pair=intentPairRefIds(relation);
        const scope=purposeIntentScopeKey(relation),duplicateKey=JSON.stringify([memberId,scope]);
        if(conflictingScopes.has(scope))relation.relation='conflicting';
        const anchor=owned?.some(id=>pair.includes(id));
        const foreign=relation.relation==='compatible'&&pair.some(span=>!owned?.includes(span)&&
            [...members.values()].some(other=>!anchors.has(other.id)&&other.sourceRefs.includes(span)));
        if(checked.has(duplicateKey)||!sides.prBody.includes(prBodySpanId)||!sides.linkedIssue.includes(linkedIssueSpanId)||
            !safePurposeReviewText(relation.prBodyMeaning)||!safePurposeReviewText(relation.linkedIssueMeaning))
            throw new Error('purpose_final_intent_reference');
        checked.add(duplicateKey);
        if (foreign || !anchor) {
            const belongsElsewhere = members.has(memberId) && [...members.values()].some(other =>
                (!owned || other.id !== memberId) && pair.some(id => other.sourceRefs.includes(id)));
            if (!foreign && !belongsElsewhere) throw new Error('purpose_final_intent_reference');
            // A real source attached to the wrong purpose cannot settle this unit or publish a conflict.
            unit.intentRelations = unit.intentRelations!.filter(item => item !== relation);
            ambiguous = true;
            continue;
        }
        owned!.filter(id=>pair.includes(id)).forEach(id=>coverage.add(JSON.stringify([memberId,id])));
        if(relation.relation==='conflicting')confirmed.push({memberId,prBodySpanId,linkedIssueSpanId});
        if(relation.relation==='ambiguous')ambiguous=true;
    }
    const missing=[...anchors].some(([memberId,ids])=>ids.some(id=>!coverage.has(JSON.stringify([memberId,id]))));
    if(confirmed.length||ambiguous||missing){
        unit.implementation='unknown';
        comparisonWithheld.add(unit);
    }
    return {confirmed,ambiguous,missing};
}

function retainPurposeUnitSources(proposal:PurposeUnitProposal,spec:PurposeSpec,evidence:PurposeEvidence[],acquiredByCandidate:Array<{clauseId:string;counterEvidenceRefs:string[]}>):void {
    if(proposal.units.some(u=>u.implementation==='contradicts'&&!u.counterEvidenceRefs.length))throw new Error('purpose_final_counter_reference');
    const candidates = new Set(spec.goals.flatMap(g => g.clauses.map(c => c.id)));
    const issued = new Set(evidence.map(e => e.id));
    for (const link of acquiredByCandidate) {
        if (!candidates.has(link.clauseId)) throw new Error('purpose_final_counter_reference');
        if (!link.counterEvidenceRefs.length) continue;
        const unit = proposal.units.find(u => u.candidateClauseIds.includes(link.clauseId));
        if (!unit || link.counterEvidenceRefs.some(id => !issued.has(id))) throw new Error('purpose_final_counter_reference');
        unit.evidenceRefs = [...new Set([...unit.evidenceRefs, ...link.counterEvidenceRefs])];
    }
}

/** Model-written prose inside a unit: its purpose or any nested `.text`. IDs, refs and enums never match. */
const generatedProsePath=/^\.units\[\d+\](?:\.purpose|(?:\.[A-Za-z]+(?:\[\d+\])?)*\.text)$/;
/** v2 classification only. All non-prose shape and provenance checks stay strict. */
export function purposeUnitsProseShapeFailure(value:unknown,spec:PurposeSpec,evidence:PurposeEvidence[],acquiredByCandidate:Array<{clauseId:string;counterEvidenceRefs:string[]}>,sources?:AuthorSources):PurposeUnitProposal|undefined {
    value=normalizePurposeGeneratedProse(value,'units');
    const onlyPurposeLength=(schema:object,candidate:unknown)=>{
        const check=new Ajv({allErrors:true}).compile(schema);
        return !check(candidate)&&Boolean(check.errors?.length)&&check.errors!.every(e=>(e.keyword==='minLength'||e.keyword==='maxLength')&&generatedProsePath.test(e.dataPath))&&!containsSecretPattern(JSON.stringify(candidate));
    };
    if(!onlyPurposeLength(unitV2ReadSchema,value))return;
    try{
        const proposal=parseUnitV2(value as {units:WireUnitV2[];contextClauseIds:string[]});
        validatePurposeUnitIntegrity(proposal,spec,evidence,[],sources);
        retainPurposeUnitSources(proposal,spec,evidence,acquiredByCandidate);
        // A union/ref-bound failure is not an original model prose defect.
        if(!onlyPurposeLength(unitProposalSchema(16),proposal))return;
        validatePurposeUnitIntegrity(proposal,spec,evidence,acquiredByCandidate,sources);
        return proposal;
    }catch{return;}
}

export const checkerSchema = object({ disputes: array(object({ clauseId: str, evidenceRefs: strings(16), reason: enumeration('condition_missing', 'unsupported_relation', 'possible_counterexample') }), 32) });
export interface CheckerProposal {
    disputes: {
        clauseId: string;
        evidenceRefs: string[];
        reason: string;
    }[];
}
export const isCheckerProposal = contract<CheckerProposal>(checkerSchema);
export function projectPurposeSummary(a: PurposeAssessment): PurposeAssessmentSummary {
    const summary: PurposeAssessmentSummary = { version: 1, ...(a.facts ? {flow: 'explore_final_v1' as const} : {}), scope: a.scope, state: a.state, overall: a.overall, goals: a.goals.map(g => ({ goalId: g.goalId, authority: g.authority, achievement: g.achievement, assurance: g.assurance, implementation: g.clauseResults.some(c => c.implementation === 'contradicts') ? 'contradicts' : g.clauseResults.some(c => c.implementation === 'supports') ? 'supports' : 'unknown', testRelation: g.clauseResults.some(c => c.testRelation === 'inadequate') ? 'inadequate' : g.clauseResults.some(c => c.testRelation === 'relevant') ? 'relevant' : 'unknown', execution: g.clauseResults.some(c => c.execution === 'checked_fail') ? 'checked_fail' : g.clauseResults.every(c => c.execution === 'not_required') ? 'not_required' : g.clauseResults.every(c => c.execution === 'checked_pass' || c.execution === 'not_required') ? 'checked_pass' : 'not_observed' })), limitations: [...a.limitations] };
    const reason=purposeSummaryFailure(summary);
    if(reason){const error=new Error('purpose_summary_invalid');annotatePurposeFailure(error,{stage:'assess',phase:'projection',summaryFailure:reason});throw error;}
    return summary;
}
