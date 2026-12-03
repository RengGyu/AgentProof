import {normalizePurposeGeneratedProse} from './purpose-generated-prose';
import { selectCanonicalSelectedSourceBundle } from "./extractors";
import { createHash } from "node:crypto";
import Ajv from 'ajv';
import { buildGeneralPrObservationSeedV2 } from './general-pr-observation-source';
import { redactSecrets, containsSecretPattern } from './redact';
import type { PullRequestInput } from './types';
import {annotatePurposeValidationFailure} from './purpose-failure';
import { isPurposeProposal, isPurposeExploreProposal, purposeProposalSchema, purposeExploreRequestSchema, purposeHash, purposeUnitComparisonWithheld, type PurposeExploreProposal, type PurposeProposal, type PurposeSpec, type PurposeComparisonBasis, type PurposeAuthorReference } from './purpose-contract';
import { safePurposeReviewText } from './purpose-summary';
/** Comparison priority is independent of canonical/receipt authority. */
export function comparisonBasisForInput(input:PullRequestInput):PurposeComparisonBasis {
 const primaryKind=input.taskText.trim()&&input.taskSource!=='issue'?'provided_requirement':input.description.trim()?'pr_body':input.taskText.trim()&&input.taskSource==='issue'?'linked_issue':input.title.trim()?'pr_title':null;
 return {version:1,policy:'pr_body_first_v1',primaryKind};
}
/** Only cited redacted author spans and already collected identities reach tenant storage. */
export function purposeAuthorReferences(input:PullRequestInput,sources:ReturnType<typeof buildPurposeSources>,ids:readonly string[]):PurposeAuthorReference[] {
 return [...new Set(ids)].map(id=>{
  const span=sources.spans.find(s=>s.id===id);if(!span)throw new Error('purpose_source_closure');
  let url:string|undefined;
  if(span.kind==='pr_body'||span.kind==='pr_title')url=/^https:\/\/github\.com\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+\/pull\/[1-9]\d*$/.test(input.url??'')?input.url:undefined;
  if(span.kind==='linked_issue'){
   const binding=input.verificationContractBindingV2,match=binding?.sourceKind==='linked_issue'?/^github:issue:([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)#([1-9]\d*)$/.exec(binding.sourceIdentity):null;
   if(match)url=`https://github.com/${match[1]}/${match[2]}/issues/${match[3]}`;
  }
  return {id:span.id,sourceUnitId:span.sourceUnitId,kind:span.kind,start:span.start,end:span.end,textHash:span.textHash,excerpt:span.text.slice(0,160),...(url?{url}:{})};
 });
}
export function buildPurposeSources(input: PullRequestInput) {
    const seed = buildGeneralPrObservationSeedV2(input);
    const canonical = selectCanonicalSelectedSourceBundle(input), selectedKind = input.taskText.trim() ? (input.taskSource === "issue" ? "linked_issue" : "provided_requirement") : "pr_body";
    const views = new Map(seed.sources.map(s => [s.id, redactSecrets((s.kind === 'provided_requirement' || s.kind === 'linked_issue' ? input.taskText : s.kind === 'pr_title' ? input.title : input.description).replace(/\r\n?/g, '\n'))]));
    const spans = seed.spans.slice(0, 256).flatMap(s => { const view = views.get(s.sourceUnitId) ?? ''; const text = view.length <= 24000 ? view.slice(s.start, s.end) : ''; if (text && createHash('sha256').update(text).digest('hex') !== s.textHash)
        throw new Error('purpose_source_hash'); return purposeHash(text) === purposeHash('') || !text ? [] : [{ id: s.id, kind: seed.sources.find(source=>source.id===s.sourceUnitId)!.kind, sourceUnitId:s.sourceUnitId, authority: s.authorityCeiling, text, start: s.start, end: s.end, textHash: s.textHash, canonicalAliases: seed.sources.find(source=>source.id===s.sourceUnitId)?.kind===selectedKind ? [...canonical.structureByRequirementId].filter(([,span])=>span.start===s.start&&span.end===s.end).flatMap(([id])=>{const r=canonical.canonical.requirements.find(r=>r.reportRequirementId===id);return r?[{id,text:r.text}]:[];}) : [] }]; });
    return { ...({comparisonBasis:comparisonBasisForInput(input)} as {comparisonBasis?:PurposeComparisonBasis}), sourceBundleHash: seed.seedHash, headSha: seed.headSha, baseSha: seed.baseSha, complete: seed.parseState === 'complete' && seed.spans.length <= 256 && seed.sources.every(s => (views.get(s.id)?.length ?? 0) <= 24000), spans };
}
export function compilePurposeSpec(input: PullRequestInput, value: unknown, flow?: 'explore_final_v1'): PurposeSpec {
    value=normalizePurposeGeneratedProse(value,'purpose');
    const source = buildPurposeSources(input);
    let proposal: PurposeProposal;
    if (flow === 'explore_final_v1') {
        if (!isPurposeExploreProposal(value)) {
            const error=new Error('purpose_spec_invalid');annotatePurposeValidationFailure(error,{specFailure:'explore_shape'});throw error;
        }
        proposal = exploreProposal(source,value);
    } else if (!isPurposeProposal(value)) {
        const error=new Error('purpose_spec_invalid');annotatePurposeValidationFailure(error,{specFailure:'proposal_shape'});throw error;
    } else proposal = value;
    const spec = compileSourceProposal(source,proposal);
    // Use the stored review's text rules before a clause can reach localization.
    if (spec.goals.some(g => g.clauses.some(c =>
        !safePurposeReviewText(c.expectedObservable) ||
        !c.conditions.every(safePurposeReviewText) ||
        !c.exceptions.every(safePurposeReviewText)
    ))) throw new Error('purpose_spec_invalid');
    return spec;
}
function exploreProposal(source:ReturnType<typeof buildPurposeSources>,value:PurposeExploreProposal):PurposeProposal {
    const available = new Set(source.spans.map(s => s.id));
    const used = new Set(value.goals.flatMap(g => g.clauses.flatMap(c => c.sourceRefs)));
    if ([...used].some(id => !available.has(id))) throw new Error('purpose_source_closure');
    return {goals: value.goals.map(g => ({sourceRefs: [...new Set(g.clauses.flatMap(c => c.sourceRefs))], clauses: g.clauses})), contextRefs: [], unprocessedSourceRefs: source.spans.filter(s => !used.has(s.id)).map(s => s.id), ambiguities: value.ambiguities};
}
/** Classification only: never repair prose or return a spec accepted through a relaxed schema. */
export function purposeProseShapeFailure(input:PullRequestInput,value:unknown,flow?:'explore_final_v1'):boolean {
    value=normalizePurposeGeneratedProse(value,'purpose');
    const source=buildPurposeSources(input),check=new Ajv({allErrors:true}).compile(flow?purposeExploreRequestSchema(source):purposeProposalSchema);
    if(check(value)||!check.errors?.length||containsSecretPattern(JSON.stringify(value)))return false;
    if(!check.errors.every(e=>(e.keyword==='minLength'||e.keyword==='maxLength')&&/^\.goals\[\d+\]\.clauses\[\d+\]\.expectedObservable$/.test(e.dataPath)))return false;
    try{
        const proposal=flow?exploreProposal(source,value as PurposeExploreProposal):value as PurposeProposal;
        // Reuse every snapshot/closure/total-limit/duplicate check on untouched data;
        // this result is discarded and can never enter assessment state.
        const candidate=compileSourceProposal(source,proposal);
        return candidate.goals.some(g=>g.clauses.length>0);
    }catch{return false;}
}
function compileSourceProposal(source:ReturnType<typeof buildPurposeSources>,proposal:PurposeProposal):PurposeSpec {
    // Explore parents are server-derived unions of validated clause refs, bounded by
    // the source bundle. The legacy model-supplied parent limit does not apply.
    if (!source.headSha || !source.baseSha || proposal.goals.reduce((n, g) => n + g.clauses.length, 0) > 32) {
        const invalidReason=!source.headSha?'missing_head':!source.baseSha?'missing_base':'clause_limit';
        const error=new Error('purpose_spec_invalid');annotatePurposeValidationFailure(error,{specFailure:invalidReason});throw error;
    }
    const available = new Map(source.spans.map(s => [s.id, s]));
    const refs = [...proposal.contextRefs, ...proposal.unprocessedSourceRefs, ...proposal.goals.flatMap(g => [...g.sourceRefs, ...g.clauses.flatMap(c => c.sourceRefs)])];
    if (refs.some(r => !available.has(r)) || source.spans.some(s => !refs.includes(s.id)) || proposal.goals.some(g => !g.sourceRefs.length || !g.clauses.length || g.clauses.some(c => !c.sourceRefs.length || c.sourceRefs.some(r => !g.sourceRefs.includes(r)))))
        throw new Error('purpose_source_closure');
    // No semantic alias to a canonical requirement. Only exact whole-source equality may own one.
    const goals = proposal.goals.map(g => {
        const authority = g.sourceRefs.every(r => available.get(r)?.authority === 'authoritative') ? 'authoritative' as const : 'author_claim' as const;
        const clauses = g.clauses.map(c => ({ ...c, id: `pc_${purposeHash([source.sourceBundleHash, c]).slice(0, 24)}`, canonicalRequirementIds: c.sourceRefs.length===1&&!c.conditions.length&&!c.exceptions.length ? (available.get(c.sourceRefs[0])?.canonicalAliases??[]).filter(a=>a.text===c.expectedObservable).map(a=>a.id) : [] }));
        return { id: `pg_${purposeHash([source.sourceBundleHash, g]).slice(0, 24)}`, sourceRefs: [...g.sourceRefs], authority, clauses };
    });
    if (new Set(goals.flatMap(g => g.clauses.map(c => c.id))).size !== goals.reduce((n, g) => n + g.clauses.length, 0))
        throw new Error('purpose_duplicate_clause');
    return { version: 1, sourceBundleHash: source.sourceBundleHash, headSha: source.headSha, baseSha: source.baseSha, goals, unprocessedSourceRefs: proposal.unprocessedSourceRefs, ambiguities: [...proposal.ambiguities, ...(!source.complete ? ['source_incomplete'] : [])] };
}

/** Final units retain original member qualifiers; membership is provenance, not a semantic correctness proof. */
export function compilePurposeUnitSpec(original: PurposeSpec, proposal: import('./purpose-contract').PurposeUnitProposal, source: ReturnType<typeof buildPurposeSources>) {
    const candidates=new Map(original.goals.flatMap(g=>g.clauses.map(c=>[c.id,c] as const)));
    const spans=new Map(source.spans.map(s=>[s.id,s]));
    const rows: import('./purpose-contract').PurposeFacts['clauses']=[];
    const goals=proposal.units.map(unit=>{
        const members=unit.candidateClauseIds.map(id=>candidates.get(id)!);
        const sourceRefs=[...new Set(members.flatMap(c=>c.sourceRefs))];
        // Candidate refs are already validated at 32 each. This server-derived
        // union is bounded by the issued source inventory, not one candidate.
        if(sourceRefs.some(id=>!spans.has(id)))throw new Error('purpose_source_closure');
        const identity=[original.sourceBundleHash,[...unit.candidateClauseIds].sort(),unit.purpose];
        const clauseId='pc_'+purposeHash(identity).slice(0,24), goalId='pg_'+purposeHash(identity).slice(0,24);
        const exact=members.length===1&&members[0].expectedObservable===unit.purpose;
        const clause: import('./purpose-contract').PurposeClause={id:clauseId,sourceRefs,canonicalRequirementIds:exact&&!purposeUnitComparisonWithheld(unit)?[...members[0].canonicalRequirementIds]:[],expectedObservable:unit.purpose,conditions:[],exceptions:[],obligation:members.some(c=>c.obligation==='ambiguous')?'ambiguous':members.some(c=>c.obligation==='required')?'required':'optional',evidenceNeed:exact?members[0].evidenceNeed:members.every(c=>c.evidenceNeed==='static')?'static':'behavioral'};
        const {candidateClauseIds:_ids,readerPointMemberRefs:_memberRefs,qualifierVerdicts:_qualifiers,coreImplementation:_core,intentRelations,purpose,...row}=unit;
        const sourceConflicts=intentRelations?.filter(pair=>pair.relation==='conflicting').map(({relation:_relation,...pair})=>pair);
        rows.push({...row,clauseId,purpose,...(sourceConflicts?.length?{sourceConflicts}:{}),intentMembers:members.map(m=>({clauseId:m.id,purpose:m.expectedObservable,conditions:[...m.conditions],exceptions:[...m.exceptions]}))});
        return {id:goalId,sourceRefs,authority:sourceRefs.every(r=>spans.get(r)!.authority==='authoritative')?'authoritative' as const:'author_claim' as const,clauses:[clause]};
    });
    return {spec:{...original,goals},rows};
}
