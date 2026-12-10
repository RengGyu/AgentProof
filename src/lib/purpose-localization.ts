import {withLocateTimings,setLocateTimingRound,timeLocate,type LocateTimingAnchor} from './purpose-locate-timing';
import {purposeDeadline,recordPurposeTimeout} from './purpose-timeout';
import {purposeFailureDiagnostic} from './purpose-failure';
import {assertPaidAnalysisAllowed, PaidBudgetError} from './paid-budget';
import {analysisDiagnostic,analysisHash} from './analysis-diagnostics';
import {PURPOSE_DIFF_LIMITATIONS} from './purpose-summary';
import { array, object, enumeration, str, strings, contract, purposeHash, type PurposeSpec, type PurposeEvidence, type PurposeCoverage } from './purpose-contract';
import { buildPurposeSources } from './purpose-spec';
import { getPurposeDiffIndex } from './purpose-github';
import { extractReviewSnippets } from './review-snippets';
import { redactSecretsPreservingLines } from './redact';
import type { PullRequestInput } from './types';
import type { PurposeProvider } from './purpose-provider';
import type { LocateAction, PurposeRepository } from './purpose-repository';
export const localizationProposalSchema = object({ actions: array(object({ kind: enumeration('browse', 'inspect', 'definition', 'references', 'searchText'), targetId: str, view: enumeration('none', 'source', 'outline', 'diff'), startLine: { type: 'integer', minimum: 0, maximum: 1000000 }, endLine: { type: 'integer', minimum: 0, maximum: 1000000 }, cursor: { type: 'integer', minimum: 0, maximum: 20000 }, literal: { type: 'string', maxLength: 120 }, clauseId: str }), 4), clauses: array(object({ clauseId: str, implementationRefs: strings(16), definitionRefs: strings(16), callerRefs: strings(16), testSetupRefs: strings(16), testAssertionRefs: strings(16), counterEvidenceRefs: strings(16), searchState: enumeration('collected', 'partial_access', 'budget_limited', 'not_found_in_searched_scope') }), 32), stopReason: enumeration('continue', 'selected', 'budget', 'unresolved') });
export interface LocatedClause {
    clauseId: string;
    implementationRefs: string[];
    definitionRefs: string[];
    callerRefs: string[];
    testSetupRefs: string[];
    testAssertionRefs: string[];
    counterEvidenceRefs: string[];
    searchState?: 'collected' | 'partial_access' | 'budget_limited' | 'not_found_in_searched_scope';
}
interface LocalizationProposal {
    actions: LocateAction[];
    clauses: LocatedClause[];
    stopReason: 'continue' | 'selected' | 'budget' | 'unresolved';
}
interface LocalizationWireProposal {
    actions: Array<Pick<LocateAction, 'targetId' | 'startLine' | 'endLine' | 'clauseId'>>;
    clauses: {clauseId: string; evidenceRefs: string[]; counterEvidenceRefs: string[]}[];
    stopReason: LocalizationProposal['stopReason'];
}
const localizationWireSchema = object({actions: array(object({targetId: {...str, pattern: '^lf_'}, startLine: {type: 'integer', minimum: 1, maximum: 1000000}, endLine: {type: 'integer', minimum: 1, maximum: 1000000}, clauseId: str}), 4), clauses: array(object({clauseId: str, evidenceRefs: strings(16), counterEvidenceRefs: strings(16)}), 32), stopReason: enumeration('continue', 'selected', 'budget', 'unresolved')});
function expandLocalizationWire(wire: LocalizationWireProposal): LocalizationProposal {
    return {actions: wire.actions.map(a => ({...a, kind: 'inspect', view: 'source', cursor: 0, literal: ''})), clauses: wire.clauses.map(c => ({clauseId: c.clauseId, implementationRefs: c.evidenceRefs, definitionRefs: [], callerRefs: [], testSetupRefs: [], testAssertionRefs: [], counterEvidenceRefs: c.counterEvidenceRefs})), stopReason: wire.stopReason};
}
/** Only a fresh diff-first request with an actually exposed, exact-revision source range needs a first read. */
function requiresFirstSourceRead(value: unknown): boolean {
    const l = value as any;
    if (!l || l.round !== 0 || l.actionsRemaining !== 4 || l.sourceReadAttempts !== 0 || l.diff?.policy !== 'diff_first_v1'
        || !Array.isArray(l.selectionSources) || l.selectionSources.length || !Array.isArray(l.readOutcomes) || l.readOutcomes.length
        || !Array.isArray(l.results) || l.results.length || l.omittedCandidates?.length
        || !Array.isArray(l.initial?.changed) || !Array.isArray(l.diff.hunks)) return false;
    return l.diff.hunks.some((h: any) => (['head', 'base'] as const).some(side => {
        const range = side === 'head' ? h.after : h.before;
        if (!range || !Number.isSafeInteger(range.startLine) || !Number.isSafeInteger(range.endLine)
            || range.startLine < 1 || range.endLine < range.startLine || range.endLine > 1000000 || !Array.isArray(h.targets)) return false;
        if (side === 'base' && (!l.diff.beforeCoordinatesVerified || !/^[a-f0-9]{40}$/.test(l.diff.comparison?.diffBaseSha ?? ''))) return false;
        return h.targets.some((t: any) => t.side === side && /^lf_/.test(t.id) && /^[a-f0-9]{40}$/.test(t.revision)
            && l.initial.changed.some((f: any) => f.id === t.id && f.side === side && f.revision === t.revision && f.size > 0
                && f.path === (side === 'head' ? h.path : h.previousPath)
                && t.revision === (side === 'base' ? l.diff.comparison.diffBaseSha : l.diff.comparison?.headSha ?? f.revision)));
    }));
}
/** Request-specific wire contract; runtime still owns exposure, ranges and phase validation. */
export function localizationRequestSchema(spec: unknown, finalOnly: boolean, simplified = false, localization?: unknown): object {
    const schema: any = structuredClone(simplified ? localizationWireSchema : localizationProposalSchema);
    const clauseIds = (spec as PurposeSpec | undefined)?.goals?.flatMap(g => g.clauses.map(c => c.id)) ?? [];
    const clauseId = clauseIds.length ? enumeration(...clauseIds) : {...str, pattern: '^.+$'};
    const base = schema.properties.actions.items.properties;
    if (simplified) schema.properties.actions.items = object({...base, clauseId});
    else schema.properties.actions.items = {anyOf: [
        ['browse', '^ld_', ['none']],
        ['inspect', '^(lf_|lo_)', ['source', 'outline', 'diff']],
        ['definition', '^lo_', ['none']],
        ['references', '^(ld_|lo_)', ['none']],
        ['searchText', '^(ld_|lo_)', ['none']],
    ].map(([kind, pattern, views]) => object({...base, kind: enumeration(kind as string), targetId: {...str, pattern}, view: enumeration(...views as string[]), clauseId}))} as any;
    schema.properties.clauses.items.properties.clauseId = clauseId;
    if (finalOnly) {
        schema.properties.actions.maxItems = 0;
        schema.properties.clauses = {...schema.properties.clauses, minItems: clauseIds.length, maxItems: clauseIds.length} as any;
        schema.properties.stopReason = enumeration('selected', 'budget', 'unresolved');
    } else if (simplified && requiresFirstSourceRead(localization)) {
        schema.properties.actions.minItems = 1;
        schema.properties.clauses.maxItems = 0;
        schema.properties.stopReason = enumeration('continue');
    }
    return schema;
}
const valid = contract<LocalizationProposal>(localizationProposalSchema);
const roles = ['implementationRefs', 'definitionRefs', 'callerRefs', 'testSetupRefs', 'testAssertionRefs', 'counterEvidenceRefs'] as const;
// Recorded 52-run selection p95=35,437ms; action-round p95=22,721ms.
// Rounded up separately. A reserve is not a deadline extension or a completion guarantee.
const selectionReserveMs = 36000, readRoundEstimateMs = 23000;
/** Diff-first navigation, identical for every round and every sample of one analysis. */
function locateDiff(input: PullRequestInput, initial: ReturnType<PurposeRepository['initial']>, cumulative: boolean) {
    const diffIndex = getPurposeDiffIndex(input);
    const diffFirst = cumulative && diffIndex.files.length > 0;
    const diff = diffFirst ? {policy: 'diff_first_v1', citable: false, comparison: diffIndex.comparison ?? null, beforeCoordinatesVerified: Boolean(diffIndex.comparison), files: diffIndex.files,
        hunks: diffIndex.hunks.map(h => ({...h, targets: initial.changed.filter(f => f.side === 'head' ? f.path === h.path : Boolean(diffIndex.comparison) && f.path === h.previousPath).map(f => ({id: f.id, side: f.side, revision: f.revision}))})), limitations: diffIndex.limitations} : undefined;
    return {diffIndex, diffFirst, diff};
}
/** Each stateless request carries bounded actual earlier source, not metadata-only memory. */
function locateSelection(candidates: readonly PurposeEvidence[]) {
    const selectionSources: PurposeEvidence[] = [], omittedCandidates: {id: string; reason: string}[] = [];
    for (const candidate of candidates) {
        const next = [...selectionSources, candidate];
        if (next.length > 16 || Buffer.byteLength(JSON.stringify(next)) > 48000)
            omittedCandidates.push({id: candidate.id, reason: 'selection_context_budget'});
        else selectionSources.push(candidate);
    }
    return {selectionSources, omittedCandidates};
}
/** One round's locate request; the round loop and the Claude cache warm-up (E85 S6) build it the same way. */
function locateRoundRequest(input: PullRequestInput, spec: PurposeSpec, p: {cumulative: boolean; diffFirst: boolean; initial: ReturnType<PurposeRepository['initial']>; diff: ReturnType<typeof locateDiff>['diff']; toolMetadata: unknown[]; readOutcomes: PurposeCoverage['readOutcomes']; repository: PurposeRepository; omittedToolResults: ReadonlySet<number>; selectionSources: PurposeEvidence[]; omittedCandidates: {id: string; reason: string}[]; round: number; finalOnly: boolean; ids: ReadonlySet<string>}) {
    const {cumulative, diffFirst, initial, diff, toolMetadata, readOutcomes, repository, omittedToolResults, selectionSources, omittedCandidates, round, finalOnly, ids} = p;
    const localization = {
                initial: cumulative ? {changed: initial.changed} : initial, ...(diff ? {diff} : {}), results: toolMetadata,
                ...(cumulative ? {readOutcomes, sourceReadAttempts: repository.metrics().attempts, omittedToolResults: [...omittedToolResults]} : {}), selectionSources, omittedCandidates,
                selectionRule: 'Select only selectionSources IDs; metadata/omitted IDs are not available source. Code is never summarized or byte-truncated.',
                ...(cumulative ? {} : {candidateMetadata: repository.candidates.map(({content: _content, ...e}) => e)}), round, actionsRemaining: finalOnly ? 0 : 4, roundsRemaining: finalOnly ? 0 : 3 - round,
                protocol: cumulative ? {validClauseIds: [...ids], actionResponse: {clauses: [], stopReason: 'continue'}, finalResponse: {actions: [], clauses: 'Every validClauseId exactly once with evidenceRefs and counterEvidenceRefs from selectionSources'}, tools: {inspect: {targetKinds: ['file'], view: 'source'}}} : {
                    validClauseIds: [...ids], actionResponse: {clauses: [], stopReason: 'continue'}, finalResponse: {actions: [], clauses: 'Every validClauseId exactly once; role refs must be shown selectionSources IDs, or honest unresolved searchState'}, tools: {browse: {targetKinds: ['directory'], view: 'none'}, inspect: {targetKinds: ['file', 'occurrence'], views: ['source', 'outline', 'diff']}, definition: {targetKinds: ['occurrence'], view: 'none'}, references: {targetKinds: ['directory', 'occurrence'], view: 'none'}, searchText: {targetKinds: ['directory', 'occurrence'], view: 'none', literal: 'Nonempty literal <=120 characters'}}, unusedFields: 'Use view=none, startLine=endLine=cursor=0, literal=empty when not used; clauseId is always required and valid.'
                }, limits: {sourceRangeLines: diffFirst ? 1000000 : 80, sourceRangeBytes: diffFirst ? null : 8000, sourceReads: 24, sourceBytes: 4194304, evidenceSlots: 16, evidenceBytes: 48000}, rolesAreHypotheses: true
            };
    return {stage: 'locate' as const, ...(cumulative ? {flow: 'explore_final_v1' as const} : {}), sources: buildPurposeSources(input), spec, localization};
}
/** E85 S6: the first round's request of an explore-final AI locate, built before the rounds start, for the Claude prompt-cache warm-up. */
export function locateWarmupRequest(input: PullRequestInput, spec: PurposeSpec, repository: PurposeRepository) {
    const initial = repository.initial(), {diffIndex, diffFirst, diff} = locateDiff(input, initial, true);
    if (!diffIndex.hunks.length) return undefined;
    const {selectionSources, omittedCandidates} = locateSelection(repository.candidates);
    return locateRoundRequest(input, spec, {cumulative: true, diffFirst, initial, diff, toolMetadata: [], readOutcomes: [], repository, omittedToolResults: new Set(), selectionSources, omittedCandidates, round: 0, finalOnly: false, ids: new Set(spec.goals.flatMap(g => g.clauses.map(c => c.id)))});
}
export type LocalizationMode = 'hunk' | 'lexical' | 'structural' | 'ai';
export async function localizePurpose(input: PullRequestInput, spec: PurposeSpec, repository: PurposeRepository, options: {
    mode: LocalizationMode;
    timingAnchor?: LocateTimingAnchor;
    flow?: 'explore_final_v1';
    /** Supplement acquired source with changed hunks only on explicit opt-in; off by default. */
    seedUnreadChangedHunks?: boolean;
    /** E85 S7 (Claude route): also acquire the base side of changed hunks that selected head sources of qualified members overlap. */
    pairSelectedHunkBases?: boolean;
    invoke: PurposeProvider;
    signal?: AbortSignal;
    onInvalid?: (event: {
        reason: string;
        proposal: string;
        hash: string;
    }) => void;
}) {
    const clauses = spec.goals.flatMap(g => g.clauses), ids = new Set(clauses.map(c => c.id)), trace: {
        round: number;
        kind: string;
        targetId: string;
        resultHash: string;
    }[] = [], limitations: string[] = [];
    if (clauses.length > 32)
        throw new Error('localization_spec_budget');
    const deadline=purposeDeadline(90000,'localization_deadline',options.signal),signal=deadline.signal,started=performance.now();
    return withLocateTimings(options.timingAnchor,signal,async()=>{
    try {
    const guard = () => {
        signal.throwIfAborted();
        if (performance.now() - started > 90000)
            throw recordPurposeTimeout(new Error('localization_deadline'),'localization_deadline',90000,started);
    };
    const cumulative = options.flow === 'explore_final_v1';
    const initial = repository.initial();
    const {diffIndex, diffFirst, diff} = locateDiff(input, initial, cumulative);
    if (diffFirst && !diffIndex.comparison) limitations.push(PURPOSE_DIFF_LIMITATIONS.baseUnconfirmed);
    const readOutcomes: PurposeCoverage['readOutcomes'] = [], omittedToolResults = new Set<number>();
    let modelSearchClaims: Array<{clauseId: string; searchState: LocatedClause['searchState']}> = [];
    let selected: LocatedClause[] = [], calls = 0, results: any[] = [];
    let timeBudgetLimited = false;
    const remainingMs = () => 90000 - (performance.now() - started);
    const stopReading = () => { timeBudgetLimited = true; };
    // Reuse only original source already associated with this clause by a validated read.
    const fallbackClause = (c: typeof clauses[number]): LocatedClause => ({clauseId:c.id, implementationRefs:repository.candidates.filter(e=>e.clauseIds.includes(c.id)).map(e=>e.id), definitionRefs:[], callerRefs:[], testSetupRefs:[], testAssertionRefs:[], counterEvidenceRefs:[], ...(!cumulative ? {searchState:'budget_limited' as const} : {})});
    const run = async (a: LocateAction) => {
        guard();
        if (!ids.has(a.clauseId))
            throw new Error('localization_clause_reference');
        if (cumulative) {
            if (a.kind !== 'inspect' || a.view !== 'source' || !initial.changed.some(f => f.id === a.targetId))
                throw new Error('localization_scope_expansion');
            if (!diffIndex.comparison && repository.fileLocators().some(f => f.id === a.targetId && f.side === 'base'))
                throw new Error('localization_diff_base_unconfirmed');
        }
        analysisDiagnostic('read','start',()=>({counts:{round:calls,startLine:a.startLine,endLine:a.endLine},hashes:{path:analysisHash(a.targetId)},parts:[{idHash:analysisHash(a.clauseId),refs:[analysisHash(a.targetId)]}]}));
        let result;
        try { result = await timeLocate('source_read',()=>repository.execute(a,signal)); }
        catch (error) {
            analysisDiagnostic('read','failure',()=>({reason:'rejected',hashes:{path:analysisHash(a.targetId)},counts:{round:calls}}));
            if (cumulative && error instanceof Error && error.message === 'localization_tool_reference') readOutcomes.push({round: calls, kind: a.kind, targetId: a.targetId, startLine: a.startLine, endLine: a.endLine, requested: {startLine: a.startLine, endLine: a.endLine}, returned: [], reason: 'localization_tool_reference', evidenceRefs: [], outcome: 'rejected'});
            throw error;
        }
        if (cumulative) readOutcomes.push({round: calls, kind: a.kind, targetId: a.targetId, startLine: result.evidence?.[0]?.startLine ?? a.startLine, endLine: result.evidence?.[0]?.endLine ?? a.endLine, requested: {startLine: a.startLine, endLine: a.endLine}, returned: (result.evidence ?? []).map((e: PurposeEvidence) => ({startLine: e.startLine, endLine: e.endLine})), ...(result.resolution === 'source_unavailable' || result.unitCompleteness === 'range_unavailable' ? {reason: result.reason ?? result.resolution ?? result.unitCompleteness} : {}), evidenceRefs: (result.evidence ?? []).map((e: PurposeEvidence) => e.id), outcome: result.evidence?.length ? 'available' : a.kind === 'inspect' && a.view === 'source' ? 'unavailable' : 'metadata_only'});
        analysisDiagnostic('read','success',()=>({reason:result.evidence?.length?'available':'unavailable',counts:{round:calls,selected:result.evidence?.length??0},parts:(result.evidence??[]).map((e:PurposeEvidence)=>({idHash:analysisHash(e.id),pathHash:analysisHash(e.path),revisionHash:analysisHash(e.revision),startLine:e.startLine,endLine:e.endLine,contentHash:analysisHash(e.content),bytes:Buffer.byteLength(e.content)}))}));
        guard();
        trace.push({ round: calls, kind: a.kind, targetId: a.targetId, resultHash: purposeHash(result) });
        return result;
    };
    let seeded = false;
    const seedUnread = async (noSourceTermination = false) => {
        if ((!noSourceTermination && (options.seedUnreadChangedHunks !== true || !repository.candidates.length))
            || seeded || !cumulative || !diffFirst || !clauses.length) return;
        seeded = true; guard();
        const outcomes = await timeLocate('source_read', () => repository.seedUnreadChangedHunks(clauses.map(c => c.id), signal));
        readOutcomes.push(...outcomes.map(o => ({...o, round: calls})));
        guard();
        if (noSourceTermination && repository.candidates.length) {
            limitations.push('localization_no_source_seeded');
            trace.push(...outcomes.map(o => ({round: calls, kind: 'zero_source_hunk_seed', targetId: o.targetId, resultHash: purposeHash(o)})));
        }
    };
    const diffUnavailable = cumulative && !diffIndex.hunks.length;
    if (diffUnavailable) limitations.push(...diffIndex.limitations);
    if (options.mode === 'ai' && !diffUnavailable) {
        try {
        for (let round = 0; round < 4; round++) {
            setLocateTimingRound(round);
            guard();
            calls++;
            // Supplement only after the model's action turns, so its reads keep priority.
            if (cumulative && round > 0 && remainingMs() <= selectionReserveMs + readRoundEstimateMs) stopReading();
            const finalOnly = round === 3 || timeBudgetLimited;
            if (round === 3 && !timeBudgetLimited) await seedUnread();
            // Each stateless request carries bounded actual earlier source, not metadata-only memory.
            const {selectionSources, omittedCandidates} = locateSelection(repository.candidates);
            const available = new Set(selectionSources.map(e => e.id));
            if (omittedCandidates.length && !limitations.includes('localization_packet_budget')) limitations.push('localization_packet_budget');
            // Avoid duplicating raw source in the latest tool results. Full retained code is above.
            let toolMetadata = results.map(({evidence, ...result}) => ({...result, ...(evidence ? {evidence: evidence.map(({content: _content, ...e}: PurposeEvidence) => e)} : {})}));
            if (cumulative) {
                const bounded: typeof toolMetadata = [];
                toolMetadata.forEach((result, index) => {
                    if (Buffer.byteLength(JSON.stringify([...bounded, result])) > 16000) omittedToolResults.add(index);
                    else bounded.push(result);
                });
                toolMetadata = bounded;
            }
            analysisDiagnostic('selection','start',()=>({counts:{round,candidates:repository.candidates.length,selected:selectionSources.length,omitted:omittedCandidates.length,bytes:Buffer.byteLength(JSON.stringify(selectionSources))},hashes:{packet:analysisHash(selectionSources)}}));
            const request = locateRoundRequest(input, spec, {cumulative, diffFirst, initial, diff, toolMetadata, readOutcomes, repository, omittedToolResults, selectionSources, omittedCandidates, round, finalOnly, ids});
            const localization = request.localization;
            const validateWire = contract<LocalizationWireProposal>(localizationRequestSchema(spec, timeBudgetLimited, true, localization));
            const proposal = await timeLocate('round_invoke',()=>options.invoke(request, signal));
            guard();
            try {
                if (cumulative ? !validateWire(proposal) : !valid(proposal)) throw new Error('localization_schema');
                const normalized = cumulative ? expandLocalizationWire(proposal as LocalizationWireProposal) : proposal as LocalizationProposal;
                if (normalized.actions.some(a => !ids.has(a.clauseId)) || new Set(normalized.clauses.map(c => c.clauseId)).size !== normalized.clauses.length)
                    throw new Error('localization_schema');
                if (normalized.actions.length) {
                    if (finalOnly || normalized.clauses.length || normalized.stopReason !== 'continue')
                        throw new Error('localization_action_budget');
                    if (!cumulative) results = [];
                    for (const action of normalized.actions) {
                        if (cumulative && remainingMs() <= selectionReserveMs) { stopReading(); break; }
                        results.push(await run(action));
                    }
                analysisDiagnostic('selection','success',()=>({reason:normalized.stopReason,counts:{round,selected:normalized.clauses.length,reads:normalized.actions.length}}));
                    continue;
                }
                if (normalized.clauses.some(c => !ids.has(c.clauseId))) throw new Error('localization_clause_reference');
                const implicitFinish = normalized.stopReason === 'continue';
                const partialSelection = normalized.clauses.length !== clauses.length;
                // Valid no-action completion can retain acquired source, never manufacture it.
                if ((implicitFinish || partialSelection) && (!cumulative || !repository.candidates.length))
                    throw new Error('localization_clause_reference');
                for (const c of normalized.clauses) {
                    const refs = roles.flatMap(r => c[r]);
                    if (refs.some(id => !available.has(id)))
                        throw new Error('localization_selection_reference');
                    if (c.searchState === 'collected' && !refs.length)
                        throw new Error('localization_selection_reference');
                }
                if (!cumulative) modelSearchClaims = normalized.clauses.map(({clauseId, searchState}) => ({clauseId, searchState}));
                if (cumulative && implicitFinish) limitations.push('localization_finish_implicit');
                if (cumulative && partialSelection) limitations.push('localization_selection_partial');
                analysisDiagnostic('selection','success',()=>({reason:normalized.stopReason,counts:{round,selected:normalized.clauses.length,reads:normalized.actions.length}}));
                const selectedIds = new Set(normalized.clauses.map(c=>c.clauseId));
                selected = cumulative ? [...normalized.clauses, ...clauses.filter(c=>!selectedIds.has(c.id)).map(fallbackClause)] : normalized.clauses.map(c => omittedCandidates.some(o => repository.candidates.find(e => e.id === o.id)?.clauseIds.includes(c.clauseId)) ? {...c, searchState: 'budget_limited' as const} : c);
                break;
            }
            catch (error) {
                // Content/schema/tool-ID failures are not retries. Fatal source/cancel failures still fail closed.
                const reason = error instanceof Error ? error.message : 'localization_invalid';
                if (!/^(localization_(schema|action_budget|clause_reference|selection_reference|tool_reference|scope_expansion|diff_base_unconfirmed))$/.test(reason))
                    throw error;
                const body = redactSecretsPreservingLines(JSON.stringify(proposal));
                options.onInvalid?.({ reason, proposal: Buffer.from(body).subarray(0, 65536).toString('utf8'), hash: purposeHash(proposal) });
                limitations.push('localization_invalid');
                break;
            }
        }
        } catch (error) {
            // Await the provider's cancellation/settlement before using acquired source.
            // Only a native locate/provider timer is recoverable; caller, access,
            // integrity and paid-scope denials retain their original failure path.
            options.signal?.throwIfAborted();
            assertPaidAnalysisAllowed();
            const f = purposeFailureDiagnostic(error);
            if (!cumulative || error instanceof PaidBudgetError || f.code !== 'purpose_timeout'
                || !['localization_deadline', 'provider_timeout'].includes(f.timeoutOrigin ?? '')
                || ('sourceReason' in f && f.sourceReason) || [401,402,403,429].includes(f.providerHTTPStatus ?? 0)) throw error;
            stopReading();
        }
    }
    else if (!diffUnavailable) {
        const hint = getPurposeDiffIndex(input).locators;
        const first = clauses[0]?.id;
        const seeds = hint.length ? hint : input.changedFiles.flatMap(f => { const h = /^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/m.exec(f.patch ?? ''); return h ? [{ path: f.path, side: 'head' as const, startLine: Math.max(1, Number(h[1])), endLine: Math.max(1, Number(h[1])) + Math.min(79, Math.max(0, Number(h[2] ?? 1) - 1)) }] : []; });
        if (first && options.mode !== 'lexical')
            for (const h of seeds) {
                guard();
                await repository.collector.read({ ...h, clauseId: first, reason: 'Source hunk structural seed' });
            }
        if (options.mode === 'lexical') {
            const terms = clauses.map(c => ({ id: c.id, terms: [...new Set([c.expectedObservable, ...c.conditions, ...c.exceptions].join(' ').toLowerCase().match(/[a-z_][a-z0-9_]*/g) ?? [])].slice(0, 64), anchors: seeds.filter(h => h.side === 'head').map(({ path, startLine, endLine }) => ({ path, startLine, endLine })) }));
            const files = repository.fileLocators().filter(f => f.side === 'head').sort((a, b) => Number(input.changedFiles.some(f => f.path === b.path)) - Number(input.changedFiles.some(f => f.path === a.path)) || b.path.split('/').filter(p => terms.some(g => g.terms.includes(p.replace(/\.[^.]+$/, '')))).length - a.path.split('/').filter(p => terms.some(g => g.terms.includes(p.replace(/\.[^.]+$/, '')))).length || a.path.localeCompare(b.path)).slice(0, 24);
            const source = [];
            for (const f of files) {
                guard();
                const b = await repository.controlSource(f.id);
                if (b)
                    source.push({ path: f.path, headSha: f.revision, content: b.complete ? b.content : b.content + '\n' });
            }
            const chosen = await extractReviewSnippets(source, terms);
            if (chosen.limitations.length)
                limitations.push('localization_partial');
            for (const e of chosen.snippets)
                for (const clauseId of e.goalIds)
                    await repository.collector.read({ path: e.path, side: 'head', startLine: e.startLine, endLine: e.endLine, clauseId, reason: 'Matched lexical control' });
        }
        if (first && options.mode === 'structural') {
            const changed = repository.initial().changed.filter(f => f.side === 'head');
            let followed = 0;
            for (const f of changed) {
                guard();
                if (followed++ >= 8)
                    break;
                const b = await repository.controlSource(f.id);
                if (!b)
                    continue;
                // Relative imports are structural location hints. No text name is promoted to a resolved binding.
                const root = f.path.slice(0, Math.max(0, f.path.lastIndexOf('/')));
                const relatives = jsImports(b.content, root);
                const basename = f.path.split('/').at(-1)!.replace(/\.[^.]+$/, '');
                const next = repository.fileLocators().filter(x => x.side === 'head' && (relatives.includes(x.path) || /(?:test|spec)/i.test(x.path) && x.path.split('/').at(-1)!.includes(basename))).slice(0, 4);
                for (const target of next) {
                    const source = await repository.controlSource(target.id);
                    if (!source)
                        continue;
                    const end = Math.min(80, source.lines.length);
                    if (!end) continue;
                    await repository.collector.read({ path: target.path, side: 'head', startLine: 1, endLine: end, clauseId: first, reason: 'Structural import/test path candidate' });
                }
            }
        }
    }
    options.signal?.throwIfAborted();
    // A normal/recoverable termination can still leave no usable source. Read
    // deterministic changed hunks within the existing deadline and repository
    // budgets; ordinary supplementation of acquired source remains opt-in.
    if (options.mode === 'ai' && !repository.candidates.length && !diffUnavailable
        && !signal.aborted && remainingMs() > 0) await seedUnread(true);
    if (timeBudgetLimited) limitations.push('localization_partial', 'localization_read_budget');
    if (!timeBudgetLimited && !limitations.includes('localization_invalid') && !diffUnavailable) await seedUnread();
    // A preservation qualifier is judged by comparing the same code before and after; the base side of a selected changed hunk is
    // acquired here when it was not read, while enough of the locate time remains for a read round.
    if (options.pairSelectedHunkBases && options.mode === 'ai' && diffFirst && diffIndex.comparison && !timeBudgetLimited && !limitations.includes('localization_invalid') && !diffUnavailable && remainingMs() > readRoundEstimateMs) {
        const qualified = new Set(clauses.filter(c => c.conditions.length || c.exceptions.length).map(c => c.id));
        const pairs = selected.filter(c => qualified.has(c.clauseId)).flatMap(c => roles.flatMap(r => c[r].map(id => ({id, clauseId: c.clauseId}))));
        if (pairs.length) { guard(); const outcomes = await timeLocate('source_read', () => repository.seedSelectedHunkBases(pairs, clauses.map(c => c.id), signal)); readOutcomes.push(...outcomes.map(o => ({...o, round: calls}))); guard(); }
    }
    if (!selected.length && !diffUnavailable) {
        selected = clauses.map(fallbackClause);
        if (!cumulative && !repository.candidates.length)
            selected = selected.map(c => ({ ...c, searchState: 'not_found_in_searched_scope' }));
    }
    const evidence = repository.select(selected.flatMap(c => roles.flatMap(r => c[r].map(id => ({ id, clauseId: c.clauseId })))), cumulative && !diffUnavailable);
    const requested = new Set(selected.flatMap(c => roles.flatMap(r => c[r])));
    const included = new Set(evidence.map(e => e.id));
    if (cumulative && selected.some(c => c.counterEvidenceRefs.some(id => !included.has(id)))) throw new Error('purpose_final_counterevidence_budget');
    const coverage: PurposeCoverage = {
        omittedEvidence: repository.candidates.filter(e => !included.has(e.id)).map(({id,path,side,revision,startLine,endLine}) => ({id,path,side,revision,startLine,endLine,reason: cumulative || requested.has(id) ? 'packet_budget' : 'not_selected'})),
        readOutcomes, omittedToolResults: [...omittedToolResults],
        ...(diffFirst ? {diffCoverage: {comparison: diffIndex.comparison ?? null, files: diffIndex.files, hunks: diffIndex.hunks.map(h => ({id: h.id, complete: h.complete, evidenceRefs: evidence.filter(e => e.side === 'head' ? e.path === h.path && h.after && e.startLine <= h.after.endLine && e.endLine >= h.after.startLine : e.path === h.previousPath && h.before && e.startLine <= h.before.endLine && e.endLine >= h.before.startLine).map(e => e.id)}))}} : {}),
        ...(cumulative ? {collection: (() => {
            const facts = repository.collectionFacts();
            return {...facts, readStops: [...(facts.readStops ?? []), ...(timeBudgetLimited ? facts.changedPaths.filter(f => f.state === 'unread'
                && initial.changed.some(t => t.path === f.path && t.side === f.side && t.revision === f.revision)
                && !facts.readStops?.some(s => s.path === f.path && s.side === f.side)).map(({path, side, revision}) => ({path, side, revision, reason:'localization_time_budget'})) : [])],
                explorationCallExhausted: options.mode === 'ai' && calls === 4, searchActions: trace.filter(t => t.kind === 'searchText' || t.kind === 'references').length};
        })()} : {}),
    };
    // If a selected reference is rejected by packet cap, role completeness must also be downgraded.
    const sent = new Set(evidence.map(e => e.id));
    selected = selected.map(c => {
        const dropped = roles.some(r => c[r].some(id => !sent.has(id)));
        const kept = { ...c };
        for (const role of roles)
            kept[role] = c[role].filter(id => sent.has(id));
        return cumulative ? kept : { ...kept, searchState: dropped ? 'budget_limited' as const : c.searchState };
    });
    analysisDiagnostic('selection','success',()=>({hashes:{packet:analysisHash(evidence)},counts:{candidates:repository.candidates.length,selected:evidence.length,omitted:coverage.omittedEvidence.length,reads:readOutcomes.length,bytes:Buffer.byteLength(JSON.stringify(evidence))},parts:repository.candidates.map(e=>({idHash:analysisHash(e.id),pathHash:analysisHash(e.path),revisionHash:analysisHash(e.revision),contentHash:analysisHash(e.content),startLine:e.startLine,endLine:e.endLine,bytes:Buffer.byteLength(e.content),refs:included.has(e.id)?[analysisHash(e.id)]:[]}))}));
    return { evidence, coverage, ...(timeBudgetLimited ? {timeBudgetLimited:true as const} : {}), ...(!cumulative ? {modelSearchClaims} : {}), clauses: selected, trace, calls, limitations: [...new Set([...limitations, ...repository.limitations])], elapsedMs: performance.now() - started, collector: repository.collector, sourceSpecHash: purposeHash(spec) };
    } finally {deadline.dispose();}
    });
}
import ts from 'typescript';
import path from 'node:path';
function jsImports(content: string, root: string) { return ts.preProcessFile(content, true, false).importedFiles.filter(x => x.fileName.startsWith('.')).flatMap(x => { const p = path.posix.normalize(path.posix.join(root, x.fileName)); return [p, p + '.ts', p + '.tsx', p + '.js', p + '.jsx', p + '/index.ts', p + '/index.js']; }); }
