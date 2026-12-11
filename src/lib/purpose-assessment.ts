import {observePurposeMeasurement} from './purpose-measurement';
import {intentPairRefIds,type PurposeQualifierAssessment} from './purpose-intent-comparison';
import {normalizePurposeGeneratedProse} from './purpose-generated-prose';
import {deriveUnreadChanges} from './purpose-unread-changes';
import {assertPurposeLanguage,PurposeLanguageMismatchError} from './purpose-language';
import {attachReaderWriting,claudeWriterReplayRejection,readerWriterRejection,type PurposeReaderWriter} from './purpose-reader-writing';
import type {LocateTimingAnchor} from './purpose-locate-timing';
import {purposeDeadline} from './purpose-timeout';
import {analysisDiagnostic,analysisHash} from './analysis-diagnostics';
import { resolveReportLanguage, type ReportLanguage } from './tenant-report-language';
import {annotatePurposeFailure, markPurposeFreshnessReadUnavailable, purposeFailureDiagnostic, logPurposeAttemptFailure, logWriterAttemptFailure, type PurposeFailureStage, type PurposeFailurePhase} from './purpose-failure';
import { createPurposeRepository, type PurposeRepository, type PurposeRepositoryBackend } from './purpose-repository';
import {coreTiebreakOutcome,selectCoreTiebreakTargets,unitHasContradiction,CORE_TIEBREAK_MAX_MEMBERS} from './purpose-core-tiebreak';
import {sampleConflict} from './purpose-dual-consensus';
import {adoptConditionRejudgment,conditionFollowupFailureDetail,ConditionFollowupStepError,type ConditionFollowupReadCounts,conditionFollowupPacket,resolveConditionFollowupReads,selectConditionFollowupTargets,CONDITION_FOLLOWUP_MAX_TARGETS} from './purpose-condition-followup';
import { localizePurpose, locateWarmupRequest, type LocalizationMode } from './purpose-localization';
import { getPurposeDiffIndex } from "./purpose-github";
import {GitHubFetchError,GitHubPullRequestHeadChangedError,GitHubPullRequestSourceChangedError,GitHubPullRequestSourceUnavailableError} from './github';
import {descriptionCheckOutcome,descriptionCheckPacket,withDescriptionChecks,type DescriptionCheckAnswer} from './purpose-description-check';
import { buildPurposeSources, compilePurposeSpec, compilePurposeUnitSpec, purposeAuthorReferences, purposeProseShapeFailure } from './purpose-spec';
import { createPurposeCollector, purposeBatches, type PurposeSourceReader } from './purpose-evidence';
import { collectPurposeTestEvidence } from './purpose-test-evidence';
import { isAssessmentProposal, isCheckerProposal, projectPurposeSummary, isPurposeProposal, isPurposeExploreProposal, purposeHash, type PurposeMode, type PurposeAssessment, type PurposeClause, type PurposeClauseResult, type PurposeSpec, type Achievement, type AssessmentProposal, type PurposeFacts, validatePurposeFinal, validatePurposeUnits, normalizePurposeUnitsV2, normalizePurposeExploreWire, parsePurposeFinalWire, parsePurposeUnitsWire, purposeUnitsProseShapeFailure } from './purpose-contract';
import {isPurposeReview,safePurposeReviewText,purposeReviewFailure} from './purpose-summary';
import { createStagedPurposeProvider, createPurposeProviderInvocation, type PurposeProviderCompletion, type PurposeProvider } from './purpose-provider';
import type { PullRequestInput, VerificationReportV2 } from './types';
import { redactSecrets } from './redact';
import {isDualSampleFatal,isProviderRefusal,mergeDualLocalizations,mergeDualUnitProposals,unitDisplayedFit} from './purpose-dual-consensus';
import {purposeChangeStatuses} from './purpose-diff-facts';
import {purposeUnitUnresolvedQualifiers,type PurposeCheckFocus,type PurposeClaimFit} from './purpose-contract';
import {observePurposeMeasurement as observeDual,withPurposeMeasurement,withPurposeMeasurementSample,type PurposeMeasurementEvent} from './purpose-measurement';
import { validateRuntimeReportBoundary, registerPurposeValidationContext } from './report-runtime-validation';
export interface PurposeAssessmentOptions {
    mode?: PurposeMode;
    reportLanguage?: ReportLanguage;
    variant?: 'fixed' | 'adaptive';
    flow?: 'explore_final_v1';
    finalFormat?: import('./purpose-contract').PurposeFinalFormat;
    qualifierAssessment?: PurposeQualifierAssessment;
    provider?: PurposeProvider;
    readerWriter?:PurposeReaderWriter;
    stageProviders?: Parameters<typeof createStagedPurposeProvider>[0];
    readSource?: PurposeSourceReader;
    signal?: AbortSignal;
    /** Server-owned current grant; never read from the analysis request body. */
    authorizePrivate?: (signal?: AbortSignal) => Promise<boolean>;
    readCurrentInput?: (signal?: AbortSignal) => Promise<PullRequestInput | null>;
    frozenSpec?: PurposeSpec;
    /** Runtime and its measurement path disable validation replay. */
    validationReplay?: 'disabled';
    /** Two parallel locate+assess samples over one purpose; definite verdicts only where both agree (units v2 only). */
    dualJudgment?: boolean;
    /** E85 S3 (Claude route): a units-v2 final judges each purpose member in its own request over one cached shared prefix. */
    assessFanout?: boolean;
    /** E85 S6 (Claude route): explore-final AI locate requests carry a cached stable block, warmed once before the samples start. */
    locateCache?: boolean;
    /** E86 S2c (Claude route, with dual fan-out member judgment): one read for conditions a supported core left open, then a second
     * judgment of only those members. Any failure keeps the first judgments. */
    conditionFollowup?: boolean;
    /** E86 (Claude route, with dual fan-out member judgment): a member whose two cores are supports and unknown gets one more
     * judgment (sample C); a supported, conflict-free C replaces the abstaining sample. Any failure keeps the pair. */
    coreTiebreak?: boolean;
    /** E87 (Claude route, explore-final reports with a review): one text-only request, beside the writer, comparing every row the report
     * shows as aligned, core-aligned or conflicting with the author's text. A row answered differs gains a stored descriptionCheck and is
     * displayed as needs confirmation. Any failure, same or unclear changes nothing. */
    descriptionCheck?: boolean;
    localization?: { mode: LocalizationMode; timingAnchor?:LocateTimingAnchor; backend: PurposeRepositoryBackend; pairSelectedHunkBases?: boolean; onInvalid?: (event: {reason: string; proposal: string; hash: string}) => void };
}
const contexts = new WeakMap<object, {
    inputHash: string;
    reportHash: string;
    assessmentHash: string;
    summaryHash: string;
    reviewHash: string;
}>();
export function hasPurposeContext(assessment: PurposeAssessment, input: PullRequestInput, report: VerificationReportV2) { const c = contexts.get(assessment); return !!c && c.inputHash === purposeHash(input) && c.assessmentHash === purposeHash(assessment) && c.summaryHash === purposeHash(report.purposeAssessmentSummary) && c.reviewHash === purposeHash(report.purposeReview ?? null) && c.reportHash === purposeHash(withoutPurpose(report)); }
function withoutPurpose(report: VerificationReportV2) { const { purposeAssessment: _a, purposeAssessmentSummary: _s, purposeReview: _r, ...base } = report; return base; }
export async function assessPurpose(input: PullRequestInput, report: VerificationReportV2, options: PurposeAssessmentOptions = {}) {
    if (options.mode !== 'shadow' && options.mode !== 'advisory')
        return { report, assessment: null };
    if (options.flow === 'explore_final_v1' && !options.localization) throw new Error('purpose_final_localization_required');
    if (options.stageProviders && options.flow !== 'explore_final_v1') throw new Error('purpose_stage_flow_required');
    if (input.repositoryPrivate !== false && (input.repositoryPrivate !== true || !options.authorizePrivate))
        throw new Error('purpose_private_consent_required');
    if (options.mode === 'advisory' && !options.readCurrentInput)
        throw new Error('purpose_freshness_required');
    if (options.provider && options.stageProviders) throw new Error('purpose_provider_assignment_conflict');
    const reportLanguage = resolveReportLanguage(options.reportLanguage);
    analysisDiagnostic('settings','success',()=>({locale:reportLanguage,hashes:{profile:analysisHash({flow:options.flow,mode:options.mode,variant:options.variant,reportLanguage})}}));
    const provider = options.stageProviders ? createStagedPurposeProvider(options.stageProviders) : options.provider;
    if (!provider) throw new Error('purpose_provider_unavailable');
    if (input.sourceProvenance?.origin !== 'github_snapshot')
        throw new Error('purpose_snapshot_required');
    const deadline=purposeDeadline(300000,'analysis_deadline',options.signal),signal=deadline.signal;
    let disposeLocalization = () => {};
    // Ends a description check still running when the report has ended another way (for example a failed writer).
    const descriptionCheckAbort = new AbortController();
    let failureStage:PurposeFailureStage='purpose', failurePhase:PurposeFailurePhase='validation';
    const authorizePrivate = async (active=signal) => {active.throwIfAborted();if(input.repositoryPrivate===true&&!await options.authorizePrivate!(active))throw new Error('purpose_private_consent_required');active.throwIfAborted();};
    try {
    // Normal preparation is synchronous; invoke owns the first check. Frozen specs skip invoke.
    if (options.frozenSpec) await authorizePrivate();
    const inputHash = purposeHash(input), sources = buildPurposeSources(input), finalOnly = options.flow === 'explore_final_v1', adaptive = !finalOnly && options.variant !== "fixed";
    let calls = 0;
    const dual = options.dualJudgment === true && options.flow === 'explore_final_v1' && options.finalFormat === 'purpose_units_v2' && Boolean(options.localization);
    let fanout = options.assessFanout === true && finalOnly && options.finalFormat === 'purpose_units_v2';
    let locateCache = options.locateCache === true && finalOnly && options.localization?.mode === 'ai', locateCacheUnavailable = false;
    const descriptionCheck = options.descriptionCheck === true && finalOnly && options.mode !== 'shadow' && options.finalFormat !== 'purpose_units_v3';
    // One more call for the locate cache warm-up, and one for the description check.
    let callCap = (dual ? 18 : 9) + (locateCache ? 1 : 0) + (descriptionCheck ? 1 : 0);
    const stageTimes: {
        stage: string;
        elapsedMs: number;
    }[] = [];
    const started = performance.now();
    type Completion=PurposeProviderCompletion;
    // The description check runs beside the writer: it must not relabel the stage a writer failure is reported under.
    const invoke = async (q: Parameters<PurposeProvider>[0], stageSignal=signal, completed?:(receipt:Completion)=>void, expectedPayloadHash?:string) => { if(!q.descriptionCheck)failureStage=q.stage; const active=AbortSignal.any([signal,stageSignal]); await authorizePrivate(active); if (++calls > callCap)
        throw new Error('purpose_call_budget');
        // Purpose and final assess run within the remaining absolute analysis deadline; locate and other calls keep their own 60s.
        const callDeadline=options.flow==='explore_final_v1'&&(q.stage==='purpose'||q.stage==='assess')?{signal:active,dispose:()=>{}}:purposeDeadline(60000,'provider_timeout',active),start = performance.now();
        const request=structuredClone({...q, reportLanguage, ...(options.flow ? {flow: options.flow} : {})});let proposal:unknown,returned=false;
        const requestHash=purposeHash(request);
        const invocation=completed?createPurposeProviderInvocation(expectedPayloadHash):undefined;
        try {
        proposal=await (invocation?invocation.run(()=>provider(request,callDeadline.signal)):provider(request,callDeadline.signal));returned=true;
        await authorizePrivate(callDeadline.signal);
        if(q.cacheWarmup)return proposal;
        if(q.stage==='purpose')proposal=normalizePurposeGeneratedProse(proposal,'purpose');
        if(q.stage==='assess')proposal=normalizePurposeGeneratedProse(proposal,finalOnly?(q.finalFormat?'units':'final'):'assessment');
        // Providers validate JSON; preserve the same boundary for injected/staged providers before compilation.
        if (q.stage === 'assess' || q.stage === 'purpose' && (options.flow === 'explore_final_v1' ? isPurposeExploreProposal(proposal) : isPurposeProposal(proposal)))
            assertPurposeLanguage(proposal, reportLanguage, {sources: q.sources, evidence: q.evidence});
        return proposal;
    }
    finally {
        try {
            const receipt=invocation?.completion();
            // A wrapper may throw after the adapter succeeds, without returning
            // its proposal. Proof must neither replace that error nor skip cleanup.
            if(receipt&&receipt.requestHash===requestHash&&(receipt.failure!==undefined||returned&&proposal!==undefined&&receipt.valueHash===purposeHash(proposal)))completed?.(receipt);
        }catch{/* Unverifiable proof cannot authorize retry or replace the original outcome. */}
        finally{
            callDeadline.dispose();
            stageTimes.push({ stage: q.descriptionCheck ? 'descheck' : q.stage, elapsedMs: performance.now() - start });
        }
    } };
    const retried=new Set<string>(),attemptFailures:Array<ReturnType<typeof logPurposeAttemptFailure>|ReturnType<typeof logWriterAttemptFailure>>=[];
    async function invokeValidated<T>(q:Parameters<PurposeProvider>[0]&{stage:'purpose'|'assess'},validate:(value:unknown)=>T,proseShape?:(raw:unknown)=>boolean,replayKey:string=q.stage,stageSignal=signal):Promise<T> {
        if(options.validationReplay==='disabled')return validate(await invoke(q,stageSignal));
        const request=structuredClone(q);let completion:Completion|undefined,validationError:unknown,expectedPayloadHash:string|undefined;
        const attempt=async()=>{
            completion=undefined;validationError=undefined;
            const value=await invoke(request,stageSignal,receipt=>{completion=receipt;},expectedPayloadHash);
            if(expectedPayloadHash&&!completion)throw new Error('purpose_provider_assignment_conflict');
            try{return validate(value);}catch(error){validationError=error;throw error;}
        };
        try{return await attempt();}catch(error){
            const receipt=completion as Completion|undefined;
            if(retried.has(replayKey)||!receipt||receipt.raw===undefined||receipt.failure!==undefined&&receipt.failure!==error)throw error;
            let reason:'language'|'purpose_prose_shape'|'assess_prose_shape'|undefined;
            try{
                if(error instanceof PurposeLanguageMismatchError&&purposeFailureDiagnostic(error).languageFailure){
                    // The provider's language callback can precede provenance validation.
                    // Reparse without that callback, then run the same full pure validator.
                    const candidate=q.stage==='assess'&&options.flow==='explore_final_v1'
                        ? request.finalFormat?parsePurposeUnitsWire(receipt.raw,request.finalFormat):parsePurposeFinalWire(receipt.raw)
                        :q.stage==='purpose'&&options.flow==='explore_final_v1'?normalizePurposeExploreWire(receipt.raw):receipt.raw;
                    validate(candidate);reason='language';
                }else if((receipt.failure===error||validationError===error)&&error instanceof Error&&['purpose_provider_schema','purpose_spec_invalid','purpose_final_wire_schema'].includes(error.message)&&proseShape?.(q.stage==='purpose'&&options.flow==='explore_final_v1'?normalizePurposeExploreWire(receipt.raw):receipt.raw)){
                    reason=q.stage==='purpose'?'purpose_prose_shape':'assess_prose_shape';
                }
            }catch{/* Ambiguous/mixed validation failures stay non-retryable. */}
            if(!reason)throw error;
            await authorizePrivate();signal.throwIfAborted();
            retried.add(replayKey);
            expectedPayloadHash=receipt.payloadHash;
            annotatePurposeFailure(error,{stage:q.stage,phase:'validation'});
            attemptFailures.push(logPurposeAttemptFailure(error,{stage:q.stage,callsUsed:calls,reason,requestHash:receipt.requestHash,payloadHash:receipt.payloadHash}));
            // Same invocation path, absolute deadline, call cap and paid scope; no third attempt.
            return attempt();
        }
    }
    analysisDiagnostic('purpose','start',()=>({hashes:{source:sources.sourceBundleHash},counts:{sources:sources.spans.length}}));
    // Repository preparation depends only on the frozen input, so it overlaps the purpose call; its outcome is awaited at the locate stage.
    const repositoryAbort = new AbortController();
    // Each sample owns its repository: read budgets and the selected packet are per repository.
    const openRepository = () => createPurposeRepository(input, options.localization!.backend, {signal: AbortSignal.any([signal, repositoryAbort.signal]), authorizePrivate: options.authorizePrivate, ...(finalOnly && options.localization!.mode === 'ai' ? {manifestScope: 'changed_paths' as const} : {})});
    const pendingRepository = options.localization ? openRepository() : undefined;
    const pendingRepositoryB = dual ? openRepository() : undefined;
    const followupRepositories: PurposeRepository[] = [];
    if (pendingRepository) { const pending = [pendingRepository, ...(pendingRepositoryB ? [pendingRepositoryB] : [])]; pending.forEach(p => p.catch(() => {})); disposeLocalization = () => { repositoryAbort.abort(); for (const p of pending) void p.then(r => r.dispose(), () => {}); }; }
    const sourceSpec = options.frozenSpec ?? await invokeValidated({stage:'purpose',sources},value=>{
        const compiled=compilePurposeSpec(input,value,options.flow);
        if(finalOnly&&!compiled.goals.some(g=>g.clauses.length)){
            const error=new Error('purpose_no_core_goal');annotatePurposeFailure(error,{stage:'purpose',phase:'validation',counts:{clauses:0,evidence:0}});throw error;
        }
        return compiled;
    },value=>purposeProseShapeFailure(input,value,options.flow));
    // A frozen spec must be independently source-validated; a forged accepted-looking object has no authority.
    const sourceProposal = { goals: sourceSpec.goals.map(g => ({ sourceRefs: g.sourceRefs, clauses: g.clauses.map(({ id: _id, canonicalRequirementIds: _r, ...c }) => c) })), contextRefs: sources.spans.filter(s => !sourceSpec.goals.some(g => g.sourceRefs.includes(s.id)) && !sourceSpec.unprocessedSourceRefs.includes(s.id)).map(s => s.id), unprocessedSourceRefs: sourceSpec.unprocessedSourceRefs, ambiguities: sourceSpec.ambiguities.filter(a => a !== 'source_incomplete') };
    if(options.frozenSpec&&normalizePurposeGeneratedProse(sourceProposal,'purpose')!==sourceProposal)throw new Error('purpose_spec_invalid');
    // Preserve legacy context ownership when it fits that contract. Explore-only
    // parent unions must be rederived from validated clauses, then hash-checked too.
    const rebuilt = finalOnly && !isPurposeProposal(sourceProposal as unknown)
        ? compilePurposeSpec(input, {goals: sourceProposal.goals.map(g => ({clauses: g.clauses})), ambiguities: sourceProposal.ambiguities}, 'explore_final_v1')
        : compilePurposeSpec(input, sourceProposal);
    if (purposeHash(rebuilt) !== purposeHash(sourceSpec))
        throw new Error('purpose_frozen_spec_mismatch');
    const spec = structuredClone(sourceSpec), clauses = spec.goals.flatMap(g => g.clauses);
    if(!options.frozenSpec)observePurposeMeasurement(()=>({kind:'spec',members:spec.goals.flatMap((g,goalIndex)=>
        g.clauses.map((clause,clauseIndex)=>({goalIndex,clauseIndex,memberId:clause.id})))}));
    analysisDiagnostic('purpose','success',()=>({hashes:{source:sources.sourceBundleHash,spec:analysisHash(spec)},counts:{clauses:clauses.length,conditions:clauses.reduce((n,c)=>n+c.conditions.length,0),exceptions:clauses.reduce((n,c)=>n+c.exceptions.length,0)},parts:clauses.map(c=>({idHash:analysisHash(c.id),textHash:analysisHash(c.expectedObservable),conditions:c.conditions.map(analysisHash),exceptions:c.exceptions.map(analysisHash),refs:c.sourceRefs.map(analysisHash)}))}));
    if(finalOnly&&!clauses.length){const error=new Error('purpose_no_core_goal');annotatePurposeFailure(error,{stage:'purpose',phase:'validation',counts:{clauses:0,evidence:0}});throw error;}
    const followup=options.conditionFollowup===true&&dual&&options.qualifierAssessment==='member_comparison_v2';
    const tiebreak=options.coreTiebreak===true&&dual&&options.qualifierAssessment==='member_comparison_v2';
    if(fanout)callCap=purposeFanoutCallCap(clauses.length,locateCache,followup,tiebreak,descriptionCheck);
    const readSource:PurposeSourceReader|undefined=options.readSource?async (request,readSignal)=>{await authorizePrivate();const source=await options.readSource!(request,readSignal);await authorizePrivate();return source;}:undefined;
    let collector = createPurposeCollector(input, readSource, signal);
    let localization: Awaited<ReturnType<typeof localizePurpose>> | undefined;
    let dualEvidenceCounts = {a: 0, b: 0, union: 0, omitted: 0};
    let dualRows: ReturnType<typeof mergeDualUnitProposals>['rows'] | undefined;
    let dualFocus: Map<object, PurposeCheckFocus> | undefined;
    let dualClaims: Map<object, PurposeClaimFit> | undefined;
    let dualUnmodified: Map<object, PurposeCheckFocus[]> | undefined;
    let dualConflicts: Map<object, import('./purpose-contract').PurposeSampleConflict> | undefined;
    if (options.localization) {
        failureStage='locate';failurePhase='source';
        const repository = await pendingRepository!;
        const repositoryB = pendingRepositoryB ? await pendingRepositoryB : undefined;
        followupRepositories.push(repository, ...(repositoryB ? [repositoryB] : []));
        failurePhase='validation';
        if (locateCache) {
            // Both samples send their first round at once; one max_tokens 1 request writes the shared block first. It runs before any
            // locate clock starts, so it does not shorten a sample's 90 s budget. A non-fatal failure only loses the cache; an HTTP 400
            // means Claude rejects this request shape, and every locate request goes as the single block.
            const warm = locateWarmupRequest(input, spec, repository);
            if (warm) try { await invoke({...warm, locateCache: true, cacheWarmup: true}); } catch (error) {
                if (isDualSampleFatal(error, signal)) throw error;
                if (purposeFailureDiagnostic(error).providerHTTPStatus === 400) { locateCache = false; locateCacheUnavailable = true; }
            }
        }
        const locateInvoke: PurposeProvider = (q, s) => invoke(locateCache ? {...q, locateCache: true} : q, s);
        const locate = (repo: typeof repository) => localizePurpose(input, spec, repo, {...options.localization!, flow: options.flow, invoke: locateInvoke, signal});
        if (!repositoryB) localization = await locate(repository);
        else {
            const [a, b] = await Promise.allSettled([withPurposeMeasurementSample('A', () => locate(repository)), withPurposeMeasurementSample('B', () => locate(repositoryB))]);
            for (const s of [a, b]) if (s.status === 'rejected' && isDualSampleFatal(s.reason, signal)) throw s.reason;
            if (a.status === 'fulfilled' && b.status === 'fulfilled') { const merged = mergeDualLocalizations(a.value, b.value); dualEvidenceCounts = merged.counts; localization = merged; }
            else if (a.status === 'fulfilled' || b.status === 'fulfilled') {
                const one = a.status === 'fulfilled' ? a.value : (b as PromiseFulfilledResult<Awaited<ReturnType<typeof locate>>>).value;
                localization = {...one, limitations: [...one.limitations, 'dual_locate_single']};
                dualEvidenceCounts = {a: a.status === 'fulfilled' ? one.collector.evidence.length : 0, b: b.status === 'fulfilled' ? one.collector.evidence.length : 0, union: one.collector.evidence.length, omitted: 0};
            }
            else throw (a as PromiseRejectedResult).reason;
        }
        collector = localization!.collector;
    }
    // Exact hunk coordinates are location hints, never support or source-goal association proof.
    const diffIndex = getPurposeDiffIndex(input);
    if (!options.localization) {
    for (const locator of diffIndex.locators) {
        await collector.read({ ...locator, clauseId: "initial_locator", reason: "Original patch hunk locator" });
    }
    if (!diffIndex.locators.length)
        for (const file of input.changedFiles) {
            const hunk = /^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/m.exec(file.patch ?? '');
            if (!hunk || !clauses.length)
                continue;
            const start = Math.max(1, Number(hunk[1])), end = start + Math.min(79, Math.max(0, Number(hunk[2] ?? 1) - 1));
            await collector.read({ path: file.path, side: 'head', startLine: start, endLine: end, clauseId: 'initial_locator', reason: 'Changed hunk locator' });
        }
    }
    const signals = collectPurposeTestEvidence(input);
    const observations = new Map<string, AssessmentProposal['clauses'][number]>(), sent = new Map<string, Set<string>>();
    const limitations = [...(locateCacheUnavailable ? ['locate_cache_unavailable'] : []), ...(localization?.limitations ?? []), ...diffIndex.limitations, ...signals.limitations, ...(spec.unprocessedSourceRefs.length ? ['source_unprocessed'] : []), ...(spec.ambiguities.length ? ['source_ambiguous'] : [])];
    let facts: PurposeFacts | undefined;
    let reportSpec=spec;
    if (finalOnly) {
        failureStage='assess';failurePhase='validation';
        const evidence = collector.evidence;
        if(!evidence.length){const error=new Error('purpose_no_citable_material');annotatePurposeFailure(error,{stage:'assess',phase:'source',counts:{clauses:clauses.length,evidence:0}});throw error;}
        if (evidence.length > (dual ? 32 : 16) || Buffer.byteLength(JSON.stringify(evidence)) > (dual ? 96000 : 48000)) throw new Error('purpose_final_packet_budget');
        analysisDiagnostic('final','start',()=>({hashes:{packet:analysisHash(evidence)},counts:{selected:evidence.length,bytes:Buffer.byteLength(JSON.stringify(evidence))}}));
        const unitFormat=options.finalFormat;
        const counterLinks=localization!.clauses.map(c=>({clauseId:c.clauseId,counterEvidenceRefs:c.counterEvidenceRefs}));
        const collected=localization!.coverage;
        const qualifierAssessment=unitFormat==='purpose_units_v2'?options.qualifierAssessment:undefined;
        const changeStatuses=qualifierAssessment==='member_comparison_v2'?purposeChangeStatuses(input,evidence):new Map();
        const unmodified=new Set([...changeStatuses].filter(([,status])=>status==='unmodified').map(([id])=>id));
        // Request-local fact; stored evidence records stay as collected.
        const issuedEvidence=changeStatuses.size?evidence.map(e=>changeStatuses.has(e.id)?{...e,changeStatus:changeStatuses.get(e.id)}:e):evidence;
        const assessRequest={stage:'assess' as const,flow:'explore_final_v1' as const,...(unitFormat?{finalFormat:unitFormat}:{}),...(qualifierAssessment?{qualifierAssessment}:{}),sources,spec,evidence:issuedEvidence,...(unitFormat?{coverage:{
            omittedEvidence:collected.omittedEvidence, candidateCounterEvidence:counterLinks,
            readOutcomes:collected.readOutcomes, omittedToolResults:collected.omittedToolResults,
            ...(collected.collection?{collection:collected.collection}:{}),
            ...(collected.diffCoverage?{diffCoverage:collected.diffCoverage}:{}),
        }}:{limitations:[...limitations,...collector.limitations],coverage:{omittedEvidence:collected.omittedEvidence,changeInventory:finalChangeInventory(input)}})};
        const diffBase=diffIndex.comparison?.headSha===spec.headSha&&diffIndex.comparison.baseRefSha===spec.baseSha?diffIndex.comparison.diffBaseSha:undefined;
        const validateAssessment=((value:unknown)=>{
            const units=unitFormat==='purpose_units_v2'?normalizePurposeUnitsV2(value,spec,evidence,counterLinks,sources,qualifierAssessment,diffBase,unmodified):unitFormat?validatePurposeUnits(value,spec,evidence,counterLinks):undefined;
            const compiled=units?compilePurposeUnitSpec(spec,units,sources):undefined;
            if(compiled&&!compiled.rows.length)throw new Error('purpose_no_core_goal');
            return {units,compiled,raw:compiled?{clauses:compiled.rows}:validatePurposeFinal(value,spec,evidence)};
        });
        const assessProseShape=unitFormat==='purpose_units_v2'?(value:unknown)=>{
            const proposal=purposeUnitsProseShapeFailure(value,spec,evidence,counterLinks,sources);
            if(!proposal)return false;
            return compilePurposeUnitSpec(spec,proposal,sources).rows.length>0;
        }:undefined;
        // E85 S3: with fanout each member is judged in its own request (one unit with candidateClauseIds [focus], or contextClauseIds [focus]);
        // a sample's answers combine into one proposal for the unchanged validation and dual consensus below.
        const memberIds=clauses.map(c=>c.id);let memberIncomplete=false;
        // The full checks for one member alone, other members held as context.
        const normalizeMember=(id:string,value:unknown,ev:typeof evidence,unm:ReadonlySet<string>,emit:(event:PurposeMeasurementEvent)=>void)=>{
            const p=value as import('./purpose-contract').PurposeUnitProposal,unit=p?.units?.[0];
            if(!Array.isArray(p?.units)||!Array.isArray(p.contextClauseIds)||!(p.units.length===1&&p.contextClauseIds.length===0&&unit!.candidateClauseIds?.length===1&&unit!.candidateClauseIds[0]===id||p.units.length===0&&p.contextClauseIds.length===1&&p.contextClauseIds[0]===id))throw new Error('purpose_final_clause_reference');
            return {raw:p,normalized:withPurposeMeasurement(emit,()=>normalizePurposeUnitsV2({...p,contextClauseIds:[...p.contextClauseIds,...memberIds.filter(x=>x!==id)]},spec,ev,counterLinks.filter(l=>l.clauseId===id),sources,qualifierAssessment,diffBase,unm))};
        };
        // Measurement events come once, from the combined sample.
        const validateMember=(id:string)=>(value:unknown)=>normalizeMember(id,value,evidence,unmodified,()=>{}).raw;
        const rejectedRequest=(error:unknown)=>purposeFailureDiagnostic(error).providerHTTPStatus===400;
        const judgeMember=async<T=import('./purpose-contract').PurposeUnitProposal>(key:string,id:string,request:typeof assessRequest&{followup?:true}=assessRequest,validate:(value:unknown)=>T=validateMember(id) as (value:unknown)=>T,stageSignal=signal)=>{
            const replayKey=`assess:${key}:${id}`,once=()=>invokeValidated({...structuredClone(request),focus:{clauseId:id}},validate,undefined,replayKey,stageSignal);
            try{return await once();}catch(error){
                // One replay per member and sample, shared with the validation replay; a refusal or an HTTP 400 rejection is not sent again.
                if(isDualSampleFatal(error,signal)||isProviderRefusal(error)||rejectedRequest(error)||retried.has(replayKey))throw error;
                retried.add(replayKey);return await once();
            }
        };
        const judgeMembers=async(key:string)=>{
            const settled=await Promise.allSettled(memberIds.map(id=>judgeMember(key,id)));
            for(const s of settled)if(s.status==='rejected'&&isDualSampleFatal(s.reason,signal))throw s.reason;
            const answers=settled.flatMap(s=>s.status==='fulfilled'?[s.value]:[]);
            if(!answers.length)throw (settled[0] as PromiseRejectedResult).reason;
            // A failed member is left out; validation adds it as a minimal unknown unit of its own.
            const result=validateAssessment({units:answers.flatMap(a=>a.units),contextClauseIds:answers.flatMap(a=>a.contextClauseIds)});
            if(answers.length<settled.length)memberIncomplete=true;
            return result;
        };
        if(fanout){
            // Writes the shared prefix to the prompt cache before the parallel member requests; a non-fatal failure only loses the cache.
            try{await invoke({...structuredClone(assessRequest),focus:{clauseId:memberIds[0]},cacheWarmup:true});}
            catch(error){
                if(isDualSampleFatal(error,signal))throw error;
                // The provider rejects this request shape (e.g. "compiled grammar is too large"); every member would be rejected alike.
                // Both samples use the previous single assess request, whose schema differs.
                if(rejectedRequest(error)){fanout=false;limitations.push('assess_fanout_unavailable');}
            }
        }
        type Units=import('./purpose-contract').PurposeUnitProposal;
        // E86 S2c: after both samples, one read for the conditions a supported core left open, and a second judgment of only those
        // members in both samples. Returns the samples to merge, or nothing (first judgments kept). Never fails or limits the report.
        const conditionFollowup=async(a:Units,b:Units):Promise<{a:Units;b:Units;evidence:typeof evidence;added:typeof evidence}|undefined>=>{
            const targets=selectConditionFollowupTargets(spec,a,b);
            if(!targets.length)return undefined;
            const began=performance.now(),remaining=300000-(began-started);
            const record=(event:{outcome:'adopted'|'kept'|'failed';failure?:string;detail?:string;reads?:NonNullable<Extract<PurposeMeasurementEvent,{kind:'followup'}>['reads']>;rejudged?:string[];samples?:{sample:'A'|'B';adopted:string[];kept:string[]}[]})=>
                observePurposeMeasurement(()=>({kind:'followup',targets:targets.map(t=>({memberId:t.memberId,qualifierId:t.qualifierId,open:t.open})),...event,elapsedMs:Math.round(performance.now()-began)}));
            // The writer still needs its share of the absolute analysis deadline.
            if(remaining<150000){record({outcome:'failed',failure:'analysis_time'});return undefined;}
            const deadline=purposeDeadline(Math.min(75000,remaining-120000),'provider_timeout',signal);
            // Each step names its own failure; read counts are kept as far as they got.
            let step='repository',readCounts:ConditionFollowupReadCounts|undefined;
            try{
                const repository=[...followupRepositories].sort((x,y)=>x.metrics().attempts-y.metrics().attempts)[0];
                if(!repository)throw new Error('purpose_followup_repository');
                step='read_request';
                const answer=await invoke({stage:'locate',flow:'explore_final_v1',conditionFollowup:conditionFollowupPacket(input,targets,issuedEvidence)},deadline.signal);
                step='read_resolve';
                const reads=await resolveConditionFollowupReads(input,repository,targets,answer,evidence,{items:32,bytes:96000},deadline.signal,counts=>{readCounts=counts;});
                step='rejudge_request';
                const augmented=reads.evidence;
                // Nothing new to cite: no member is judged again.
                if(!reads.added.length&&augmented.every((e,i)=>e.clauseIds.length===evidence[i].clauseIds.length)){record({outcome:'kept',reads:readCounts,rejudged:[]});return undefined;}
                const statuses=purposeChangeStatuses(input,augmented);
                const augmentedUnmodified=new Set([...statuses].filter(([,status])=>status==='unmodified').map(([id])=>id));
                const request={...structuredClone(assessRequest),evidence:augmented.map(e=>statuses.has(e.id)?{...e,changeStatus:statuses.get(e.id)}:e),followup:true as const};
                const members=[...new Set(targets.map(t=>t.memberId))];
                // Same warm-up as the first judgment, for the new shared block; a failure only loses the cache.
                try{await invoke({...structuredClone(request),focus:{clauseId:members[0]},cacheWarmup:true},deadline.signal);}
                catch(error){if(signal.aborted||error instanceof Error&&error.message==='purpose_private_consent_required')throw error;}
                const rejudge=(key:'A'|'B')=>withPurposeMeasurementSample(key,()=>Promise.allSettled(members.map(id=>judgeMember(`F${key}`,id,request,value=>{
                    const events:PurposeMeasurementEvent[]=[],{normalized}=normalizeMember(id,value,augmented,augmentedUnmodified,event=>events.push(event));
                    return {unit:normalized.units.find(u=>u.candidateClauseIds.includes(id)),events};
                },deadline.signal))));
                const settled=await Promise.all([rejudge('A'),rejudge('B')]);
                step='adoption';
                for(const s of settled.flat())if(s.status==='rejected'&&(signal.aborted||s.reason instanceof Error&&s.reason.message==='purpose_private_consent_required'))throw s.reason;
                const samples:{sample:'A'|'B';adopted:string[];kept:string[]}[]=[];
                const [nextA,nextB]=([a,b] as const).map((proposal,index)=>{
                    const sample:'A'|'B'=index===0?'A':'B',outcome={sample,adopted:[] as string[],kept:[] as string[]};samples.push(outcome);
                    const replaced=new Map<Units['units'][number],{unit:Units['units'][number];events:PurposeMeasurementEvent[]}>();
                    members.forEach((id,i)=>{
                        const result=settled[index][i],before=proposal.units.find(u=>u.candidateClauseIds.includes(id));
                        const after=result.status==='fulfilled'?result.value:undefined;
                        if(before&&after?.unit&&adoptConditionRejudgment(before,after.unit)){replaced.set(before,{unit:after.unit,events:after.events});outcome.adopted.push(id);}
                        else outcome.kept.push(id);
                    });
                    const units=proposal.units.map(u=>replaced.get(u)?.unit??u);
                    // The adopted judgments' gate events again, after the first ones, so the last event per member and sample is the final state.
                    withPurposeMeasurementSample(sample,()=>{for(const {unit,events} of replaced.values())for(const event of events){
                        const {version:_version,sample:_sample,...rest}=event;
                        if(rest.kind==='qualifier')observePurposeMeasurement(()=>({...rest,followup:true}));
                        else if(rest.kind==='unit')observePurposeMeasurement(()=>({...rest,unitIndex:units.indexOf(unit),followup:true}));
                    }});
                    return {units,contextClauseIds:proposal.contextClauseIds};
                });
                const adopted=samples.some(s=>s.adopted.length);
                record({outcome:adopted?'adopted':'kept',reads:readCounts,rejudged:members,samples});
                return adopted?{a:nextA,b:nextB,evidence:augmented,added:reads.added}:undefined;
            }catch(error){
                if(signal.aborted||error instanceof Error&&error.message==='purpose_private_consent_required')throw error;
                const detail=conditionFollowupFailureDetail(error);
                record({outcome:'failed',failure:error instanceof ConditionFollowupStepError?error.step:step,...(detail?{detail}:{}),...(readCounts?{reads:readCounts}:{})});
                return undefined;
            }finally{deadline.dispose();failureStage='assess';}
        };
        // E86 core tie-break: one more judgment (C) of each member whose cores split as supports and unknown, with the first-pass request
        // bytes so the cached prefix is reused. Returns the pair to merge and C's conflicts to show; never fails or limits the report.
        const coreTiebreak=async(a:Units,b:Units):Promise<{a:Units;b:Units;conflicts:Map<string,import('./purpose-contract').PurposeSampleConflict>}|undefined>=>{
            const targets=selectCoreTiebreakTargets(spec,a,b);
            if(!targets.length)return undefined;
            const began=performance.now(),members=new Map(clauses.map(c=>[c.id,c] as const));
            type Record=Extract<PurposeMeasurementEvent,{kind:'tiebreak'}>['members'][number];
            const records:Record[]=targets.map(t=>({memberId:t.memberId,abstained:t.abstained,core:null,contradicts:null,outcome:'kept'}));
            const settled=await withPurposeMeasurementSample('C',()=>Promise.allSettled(targets.map(t=>judgeMember('C',t.memberId,assessRequest,value=>{
                const events:PurposeMeasurementEvent[]=[],{normalized}=normalizeMember(t.memberId,value,evidence,unmodified,event=>events.push(event));
                return {unit:normalized.units.find(u=>u.candidateClauseIds.includes(t.memberId)),events};
            }))));
            for(const s of settled)if(s.status==='rejected'&&(signal.aborted||s.reason instanceof Error&&s.reason.message==='purpose_private_consent_required'))throw s.reason;
            const next={A:{...a,units:[...a.units]},B:{...b,units:[...b.units]}},conflicts=new Map<string,import('./purpose-contract').PurposeSampleConflict>();
            targets.forEach((t,i)=>{
                const result=settled[i],record=records[i];
                try{
                    if(result.status==='rejected'){const detail=conditionFollowupFailureDetail(result.reason);Object.assign(record,{outcome:'failed',failure:'request',...(detail?{detail}:{})});return;}
                    const unit=result.value.unit;
                    if(!unit){Object.assign(record,{outcome:'kept'});return;}
                    record.core=unit.coreImplementation??null;record.contradicts=unitHasContradiction(unit);
                    const outcome=coreTiebreakOutcome(unit);
                    if(outcome==='conflict'){const found=sampleConflict(unit,members);if(found){conflicts.set(t.memberId,found);record.conflictShown=true;}return;}
                    if(outcome!=='replace')return;
                    const target=next[t.abstained],index=target.units.findIndex(u=>u.candidateClauseIds.includes(t.memberId));
                    if(index<0){Object.assign(record,{outcome:'failed',failure:'assembly'});return;}
                    target.units[index]=unit;record.outcome='replaced';
                    // The replaced sample's gate events again, after the first ones, so the last event per member and sample is the final state.
                    withPurposeMeasurementSample(t.abstained,()=>{for(const event of result.value.events){
                        const {version:_version,sample:_sample,...rest}=event;
                        if(rest.kind==='qualifier')observePurposeMeasurement(()=>({...rest,tiebreak:true}));
                        else if(rest.kind==='unit')observePurposeMeasurement(()=>({...rest,unitIndex:index,tiebreak:true}));
                    }});
                }catch(error){const detail=conditionFollowupFailureDetail(error);Object.assign(record,{outcome:'failed',failure:'assembly',...(detail?{detail}:{})});}
            });
            observePurposeMeasurement(()=>({kind:'tiebreak',members:records,elapsedMs:Math.round(performance.now()-began)}));
            failureStage='assess';
            return {a:next.A,b:next.B,conflicts};
        };
        let assessed:ReturnType<typeof validateAssessment>;
        if(!dual)assessed=fanout?await judgeMembers('S'):await invokeValidated(assessRequest,validateAssessment,assessProseShape);
        else {
            // Same request twice in parallel; each sample has its own single validation replay.
            const sample=(key:'A'|'B',attempt=1)=>withPurposeMeasurementSample(key,()=>fanout?judgeMembers(key):invokeValidated(structuredClone(assessRequest),validateAssessment,assessProseShape,`assess:${key}:${attempt}`));
            const settled=await Promise.allSettled([sample('A'),sample('B')]);
            for(const s of settled)if(s.status==='rejected'&&isDualSampleFatal(s.reason,signal))throw s.reason;
            if(settled.every(s=>s.status==='rejected'))throw (settled[0] as PromiseRejectedResult).reason;
            let refused=false;
            const results=await Promise.all(settled.map(async(s,index)=>{
                if(s.status==='fulfilled')return s.value;
                // A refused request is not repeated; the other sample's result is used as it is.
                if(isProviderRefusal(s.reason)){refused=true;return null;}
                // A fan-out sample already had one replay per member.
                if(fanout)return null;
                // One more request for the failed sample; a second failure leaves a single sample.
                try{return await sample(index===0?'A':'B',2);}catch(error){if(isDualSampleFatal(error,signal))throw error;if(isProviderRefusal(error))refused=true;return null;}
            }));
            let [first,second]=results[0]?[results[0],results[1]]:[results[1]!,null];
            let mergeEvidence=evidence,tiebreakConflicts:Map<string,import('./purpose-contract').PurposeSampleConflict>|undefined;
            if(tiebreak&&fanout&&first.units&&second?.units){
                const decided=await coreTiebreak(first.units,second.units);
                if(decided){first={...first,units:decided.a};second={...second,units:decided.b};tiebreakConflicts=decided.conflicts;}
            }
            if(followup&&fanout&&first.units&&second?.units){
                const done=await conditionFollowup(first.units,second.units);
                if(done){
                    first={...first,units:done.a};second={...second,units:done.b};mergeEvidence=done.evidence;
                    // Stored with the report like any acquired source: the adopted judgments may cite it.
                    for(const e of done.added)if(!collector.evidence.some(x=>x.id===e.id))collector.evidence.push(e);
                }
            }
            const merged=mergeDualUnitProposals(first.units!,second?.units??null,spec,mergeEvidence,refused);
            // A conflict only C found is shown like one sample's conflict, on a row the merge leaves without one.
            for(const [id,found] of tiebreakConflicts??[]){const unit=merged.proposal.units.find(u=>u.candidateClauseIds.includes(id));if(unit&&!merged.conflicts.has(unit))merged.conflicts.set(unit,found);}
            if(!second)limitations.push(refused?'dual_sample_refused':'dual_single_sample');
            const compiledDual=compilePurposeUnitSpec(spec,merged.proposal,sources);
            if(!compiledDual.rows.length)throw new Error('purpose_no_core_goal');
            observeDual(()=>({kind:'dual',samples:second?2:1,rows:merged.rows,evidence:dualEvidenceCounts}));
            dualRows=merged.rows;dualFocus=merged.focus;dualClaims=merged.claims;dualUnmodified=merged.unmodified;dualConflicts=merged.conflicts;
            assessed={units:merged.proposal,compiled:compiledDual,raw:{clauses:compiledDual.rows}};
        }
        if(memberIncomplete)limitations.push('assess_member_incomplete');
        const {raw,compiled}=assessed;
        // An unconfirmed row names the original condition or exception left open, when there is one.
        if(compiled&&assessed.units)assessed.units.units.forEach((unit,index)=>{
            const same=dualUnmodified?.get(unit);if(same&&compiled.rows[index])compiled.rows[index].unmodifiedConditions=structuredClone(same);
            const row=compiled.rows[index];if(!row||unitDisplayedFit(unit)!=='unknown')return;
            const focus=dualFocus?.get(unit)??purposeUnitUnresolvedQualifiers(unit)[0];if(focus)row.checkFocus={...focus};
            const claim=dualClaims?.get(unit);if(claim)row.claimFit=structuredClone(claim);
            const conflict=dualConflicts?.get(unit);if(conflict)row.sampleConflict=structuredClone(conflict);
        });
        if(compiled)reportSpec=compiled.spec;
        analysisDiagnostic('final','success',()=>({hashes:{final:analysisHash(raw),packet:analysisHash(evidence)},counts:{clauses:raw.clauses.length},parts:raw.clauses.map(c=>({idHash:analysisHash(c.clauseId),changeHash:analysisHash(c.changeObservations.map(o=>o.text)),testHash:analysisHash(c.testObservations.map(o=>o.text)),textHash:analysisHash(c),refs:c.evidenceRefs.map(analysisHash),counterRefs:c.counterEvidenceRefs.map(analysisHash)}))}));
        facts = {version: 1, clauses: compiled?compiled.rows:raw.clauses.map(c => ({...c, purpose: clauses.find(s => s.id === c.clauseId)!.expectedObservable})), coverage: localization!.coverage};
        for (const row of raw.clauses) {
            const interpreted=[...row.changeObservations,...row.testObservations].some(o=>o.basis==='model_interpretation');
            if(!interpreted)limitations.push('purpose_interpretation_unavailable');
            observations.set(row.clauseId, {...row,implementation:interpreted?row.implementation:'unknown',evidenceRefs:[...new Set([...row.evidenceRefs,...[...row.changeObservations,...row.testObservations].flatMap(o=>o.evidenceRefs)])],openQuestions: row.remainingQuestions.map(q => q.text)});
            sent.set(row.clauseId, new Set(evidence.map(e => e.id)));
        }
    }
    let initial = 0, reassess = 0;
    const work = finalOnly ? [] : [...purposeBatches(collector.evidence)];
    if (!finalOnly && !work.length)
        work.push([]);
    async function assessBatch(batch: typeof collector.evidence) {
        const q = { stage: 'assess' as const, sources, spec, evidence: batch, executionSignals: signals, limitations: [...limitations, ...collector.limitations], inventory: collector.paths(), ...(localization ? { localization: { clauses: localization.clauses, rolesAreHypotheses: true } } : {}) };
        const raw = await invokeValidated(q,value=>{
            if (!isAssessmentProposal(value))throw new Error('purpose_assessment_schema');
            const ids = new Set(batch.map(e => e.id)), clauseIds = new Set(clauses.map(c => c.id));
            if (value.clauses.some(c => !clauseIds.has(c.clauseId) || [...c.evidenceRefs, ...c.counterEvidenceRefs].some(id => !ids.has(id))) || new Set(value.clauses.map(c => c.clauseId)).size !== value.clauses.length || value.readRequests.some(r => !clauseIds.has(r.clauseId)) || value.searchRequests.some(r => !clauseIds.has(r.clauseId)))
                throw new Error('purpose_unsent_reference');
            return value;
        });
        const ids = new Set(batch.map(e => e.id));
        for (const row of raw.clauses) {
            const previous = observations.get(row.clauseId);
            sent.set(row.clauseId, new Set([...(sent.get(row.clauseId) ?? []), ...ids]));
            observations.set(row.clauseId, previous ? { ...row, implementation: previous.implementation === 'contradicts' || row.implementation === 'contradicts' ? 'contradicts' : previous.implementation === 'supports' || row.implementation === 'supports' ? 'supports' : 'unknown', evidenceRefs: [...new Set([...previous.evidenceRefs, ...row.evidenceRefs])], counterEvidenceRefs: [...new Set([...previous.counterEvidenceRefs, ...row.counterEvidenceRefs])], openQuestions: [...new Set([...previous.openQuestions, ...row.openQuestions])].slice(0, 8) } : row);
        }
        return raw;
    }
    while (work.length && initial < (localization ? 1 : 4)) {
        const batch = work.shift()!;
        initial++;
        const raw = await assessBatch(batch);
        if (adaptive && reassess < (localization ? 1 : 2)) {
            const before = collector.evidence.length;
            for (const request of raw.readRequests)
                await collector.read(request);
            for (const search of raw.searchRequests) {
                const hits = collector.search(search.query, search.paths);
                if (!hits.length)
                    limitations.push('search_supplied_no_hit');
                for (const hit of hits)
                    await collector.read({ ...hit, clauseId: search.clauseId, reason: 'Supplied literal hit' });
            }
            const added = collector.evidence.slice(before);
            if (added.length) {
                for (const extra of purposeBatches(added)) {
                    if (reassess >= (localization ? 1 : 2)) {
                        limitations.push('reassessment_budget');
                        break;
                    }
                    const extraResult = await assessBatch(extra);
                    if (extraResult.readRequests.length || extraResult.searchRequests.length)
                        limitations.push("additional_evidence_uncollected");
                    reassess++;
                }
            }
        }
        else if (raw.readRequests.length || raw.searchRequests.length)
            limitations.push('additional_evidence_uncollected');
    }
    if (work.length)
        limitations.push('initial_batch_budget');
    const validBase = validateRuntimeReportBoundary({ boundary: 'generated_private_full', input, report }).valid;
    const disputes = new Set<string>();
    if (adaptive) {
        const candidates = clauses.filter(c => !reduceClause(c,undefined,false,validBase?report:null).reasonCodes.some(r=>r==='source_owned_static_result'||r==='source_owned_execution_result') && (observations.get(c.id)?.implementation === 'supports' || observations.get(c.id)?.implementation === 'contradicts'));
        let checked = 0;
        // The checker receives original conditions and evidence, never the assessor verdict/rationale.
        for (const batch of purposeBatches(collector.evidence)) {
            if (!candidates.length)
                break;
            if (checked >= 2) {
                limitations.push('checker_budget');
                candidates.forEach(c => disputes.add(c.id));
                break;
            }
            checked++;
            const raw = await invoke({ stage: 'check', sources, spec, evidence: batch, executionSignals: signals, limitations: [...limitations, ...collector.limitations] });
            if (!isCheckerProposal(raw) || raw.disputes.some(d => !clauses.some(c => c.id === d.clauseId) || d.evidenceRefs.some(id => !batch.some(e => e.id === id))))
                throw new Error('purpose_checker_schema');
            raw.disputes.forEach(d => disputes.add(d.clauseId));
        }
    }

    const results = new Map(reportSpec.goals.flatMap(g=>g.clauses).map(c => [c.id, reduceClause(c, observations.get(c.id), disputes.has(c.id), validBase ? report : null)]));
    const goals = reportSpec.goals.map(g => { const required = g.clauses.filter(c => c.obligation !== 'optional'), rows = g.clauses.map(c => results.get(c.id)!); const states = required.map(c => clauseAchievement(c, results.get(c.id)!)); const limited = spec.unprocessedSourceRefs.length > 0 || spec.ambiguities.length > 0 || required.some(c => c.obligation === 'ambiguous'); let achievement = aggregate(states); if (limited && achievement === 'fulfilled')
        achievement = 'partial'; return { goalId: g.id, authority: g.authority, clauseResults: rows, achievement, assurance: rows.every(r => r.reasonCodes.includes('source_owned_static_result')||r.reasonCodes.includes('source_owned_execution_result')) ? 'deterministic_checked' as const : rows.some(r => r.implementation === 'supports' && r.evidenceRefs.length && !r.reasonCodes.includes('checker_dispute')) ? 'evidence_assessed' as const : 'insufficient' as const }; });
    const uniqueLimitations = [...new Set([...limitations, ...collector.limitations, ...(goals.some(g => g.clauseResults.some(r => r.reasonCodes.includes('checker_dispute'))) ? ['checker_dispute'] : [])])];
    const closedLimitations = uniqueLimitations.length > 32 ? [...uniqueLimitations.slice(0, 31), "limitation_overflow"] : uniqueLimitations;
    const assessment: PurposeAssessment = { version: 1, ...(facts ? {facts} : {}), scope: 'stated_purpose_at_snapshot', subjectDigest: purposeHash([input.url, spec.headSha, spec.baseSha, spec.sourceBundleHash]), state: closedLimitations.length ? 'limited' : goals.length ? 'complete' : 'unavailable', goals, overall: aggregate(goals.map(g => g.achievement)), limitations: closedLimitations, evidenceIndex: collector.evidence.map(({ content: _content, clauseIds: _clauses, ...e }) => e), traceDigest: purposeHash({ calls, metrics: collector.metrics(), sent: [...sent].map(([id, refs]) => [id, [...refs]]) }) };
    await authorizePrivate();
    // A writer step re-collects the current input once after its call; without a writer, this is the single pre-return check.
    const writes = finalOnly && options.mode !== 'shadow' && !!options.readerWriter && options.finalFormat !== 'purpose_units_v3';
    if (options.readCurrentInput && !writes) {
        failurePhase='freshness';
        const current = await readFreshInput(options.readCurrentInput,signal,finalOnly);
        requireFreshPurposeInput(input,current,finalOnly);
    }
    await authorizePrivate();
    signal.throwIfAborted();
    if (options.mode === 'shadow')
        return { report, assessment, spec, metrics: { calls, attemptFailures, ...collector.metrics(), stageTimes, totalMs: performance.now() - started, ...(localization ? { localization: { clauses: localization.clauses, trace: localization.trace, calls: localization.calls, elapsedMs: localization.elapsedMs, sourceSpecHash: localization.sourceSpecHash } } : {}) } };
    // E87: author references cover the description check spans as they cover source note and conflict spans.
    const withDescriptionCheckReferences=(review:import('./purpose-contract').PurposeReview)=>{
      try{
        const ids=review.clauses.flatMap(c=>[...(c.sourceNotes??[]).flatMap(n=>n.sourceRefs),...(c.sourceConflicts??[]).flatMap(intentPairRefIds),...(c.descriptionCheck?.sourceRefs??[])]);
        return {...review,authorReferences:purposeAuthorReferences(input,sources,ids)};
      }catch{return null;}
    };
    const runDescriptionCheck=async(review:import('./purpose-contract').PurposeReview)=>{
      const began=performance.now();
      type Event=Extract<PurposeMeasurementEvent,{kind:'descriptionCheck'}>;
      const record=(event:Omit<Event,'kind'|'elapsedMs'|'version'|'sample'>)=>observePurposeMeasurement(()=>({kind:'descriptionCheck',...event,elapsedMs:Math.round(performance.now()-began)}));
      let step='packet',rows=0;
      try{
        const packet=descriptionCheckPacket(review,sources);
        if(!packet){record({rows:0,outcome:'skipped',statuses:[]});return undefined;}
        rows=packet.rows.length;
        // Its own short clock inside the absolute analysis deadline, so a slow answer cannot hold the finished report long.
        const remaining=300000-(began-started);
        if(remaining<15000){record({rows,outcome:'failed',statuses:[],failure:'analysis_time'});return undefined;}
        const deadline=purposeDeadline(Math.min(45000,remaining-10000),'provider_timeout',AbortSignal.any([signal,descriptionCheckAbort.signal]));
        try{
          step='request';
          const answer=await invoke({stage:'locate',flow:'explore_final_v1',descriptionCheck:packet},deadline.signal) as DescriptionCheckAnswer;
          step='apply';
          const outcome=descriptionCheckOutcome(review,answer,sources,reportLanguage,packet);
          const checked=outcome.fields.size?withDescriptionCheckReferences(withDescriptionChecks(review,outcome.fields)):review;
          if(!checked||purposeReviewFailure(checked)){record({rows,outcome:'failed',statuses:outcome.rows,failure:'validation'});return undefined;}
          record({rows,outcome:outcome.fields.size?'applied':'none',statuses:outcome.rows});
          return outcome.fields;
        }finally{deadline.dispose();}
      }catch(error){
        if(signal.aborted||error instanceof Error&&error.message==='purpose_private_consent_required')throw error;
        const detail=conditionFollowupFailureDetail(error);
        record({rows,outcome:'failed',statuses:[],failure:step,...(detail?{detail}:{})});
        return undefined;
      }
    };
    failurePhase='projection';
    let summary = projectPurposeSummary(assessment); let purposeReview = finalOnly ? projectReview(assessment, reportSpec, collector.evidence, getPurposeDiffIndex(input).comparison?.diffBaseSha ?? spec.baseSha, reportLanguage, input) : undefined;
    const completionFallbacks:import('./purpose-contract').PurposeCompletionFallback[]=[];
    if(localization?.timeBudgetLimited)completionFallbacks.push({origin:'localization_time_budget'});
    // E87: the description check starts now, from the projected rows, and runs while the writer writes. It never fails or limits the report;
    // only a cancelled analysis or a withdrawn private grant ends it with an error, which the report then takes.
    let descriptionCheckPending=purposeReview&&descriptionCheck?runDescriptionCheck(purposeReview).then(fields=>({fields}),(error:unknown)=>({error})):undefined;
    const settleDescriptionCheck=async()=>{
      const pending=descriptionCheckPending;descriptionCheckPending=undefined;
      if(!pending)return;
      const settled=await pending;
      if('error' in settled)throw settled.error;
      if(!settled.fields?.size||!purposeReview)return;
      const next=withDescriptionCheckReferences(withDescriptionChecks(purposeReview,settled.fields));
      // The written review takes the same fields; should it not validate with them, it is kept as written.
      if(next&&!purposeReviewFailure(next))purposeReview=next;
      else observePurposeMeasurement(()=>({kind:'descriptionCheck',rows:settled.fields!.size,outcome:'failed',statuses:[],failure:'assembly',elapsedMs:0}));
    };
    // v3 finals write the reader report themselves; no separate writer call.
    if(purposeReview&&options.readerWriter&&options.finalFormat!=='purpose_units_v3'){
      failureStage='write';failurePhase='validation';await authorizePrivate();signal.throwIfAborted();
      if(++calls>callCap)throw new Error('purpose_call_budget');
      // Reuse the exact, already redacted evidence in this authorized request. No
      // second source fetch and no source text is added to the stored review.
      const readerSources=purposeReview.references.map(ref=>{
        const evidence=collector.evidence.find(e=>e.id===ref.id);
        if(!evidence)throw new Error('purpose_writer_source_invalid');
        return {...ref,content:evidence.content};
      });
      const writeStarted=performance.now();
      let writing:Awaited<ReturnType<PurposeReaderWriter>>|undefined;
      let writerFallback:Extract<import('./purpose-contract').PurposeCompletionFallback,{origin:'writer_cannot_write'}>['reason']|undefined;
      const callWriter=()=>options.readerWriter!(structuredClone(purposeReview!),signal,readerSources);
      try {
        const attemptStarted=performance.now();
        try { writing=await callWriter(); }
        catch(first){
          // Claude writer only: an answer that failed local validation for a model-output reason gets one more identical request.
          const why=claudeWriterReplayRejection(first);
          if(!why)throw first;
          // Replay needs a call left under the cap and enough of the absolute analysis deadline for another writer call (the first call's duration plus half again).
          const replay=calls<callCap&&300000-(performance.now()-started)>=(performance.now()-attemptStarted)*1.5;
          attemptFailures.push(logWriterAttemptFailure(first,{attempt:1,decision:replay?'retry':'fallback',callsUsed:calls,rejection:why}));
          if(!replay)writerFallback='writer_invalid';
          else{
            await authorizePrivate();signal.throwIfAborted();calls++;
            try { writing=await callWriter(); }
            catch(second){
              const why2=claudeWriterReplayRejection(second);
              if(!why2)throw second;
              attemptFailures.push(logWriterAttemptFailure(second,{attempt:2,decision:'fallback',callsUsed:calls,rejection:why2}));
              writerFallback='writer_invalid';
            }
          }
        }
      }
      catch(error){
        const refusal=readerWriterRejection(error);
        writerFallback=error instanceof PurposeLanguageMismatchError?'language_mismatch':
          error instanceof Error&&error.message==='purpose_writer_cannot_write'&&refusal?.reason==='cannot_write'?refusal.cannotWrite:
          // Claude declined (HTTP 200, stop_reason refusal): billed and settled already; a GPT HTTP 400 stays a failure.
          purposeFailureDiagnostic(error).code==='purpose_provider_refusal'?'provider_refusal':undefined;
        if(!writerFallback)throw error;
      }
      await authorizePrivate();signal.throwIfAborted();
      if(!writerFallback){
        const written=attachReaderWriting(purposeReview,writing!,performance.now()-started);
        try{
          if(reportLanguage==='ko')assertPurposeLanguage(written,reportLanguage,{sources,evidence:collector.evidence});
          purposeReview=written;
        }catch(error){
          if(!(error instanceof PurposeLanguageMismatchError))throw error;
          writerFallback='language_mismatch';
        }
      }
      if(writerFallback){
        completionFallbacks.push({origin:'writer_cannot_write',reason:writerFallback});
        assessment.state='limited';summary=projectPurposeSummary(assessment);
      }
      stageTimes.push({stage:'write',elapsedMs:performance.now()-writeStarted});
      // Before the current-input check, so that check also covers the description check call.
      await settleDescriptionCheck();
      // The only current-input check on the writer path: it covers the analysis and the additional reader call.
      failurePhase='freshness';const current=await readFreshInput(options.readCurrentInput!,signal,finalOnly);signal.throwIfAborted();
      requireFreshPurposeInput(input,current,finalOnly);
      await authorizePrivate();signal.throwIfAborted();failurePhase='projection';
    }
    await settleDescriptionCheck();
    if (purposeReview) {
        if(completionFallbacks.length)purposeReview={...purposeReview,completionFallbacks};
        const unreadChanges = deriveUnreadChanges(input.changedFiles, getPurposeDiffIndex(input), purposeReview.headSha, purposeReview.baseSha, assessment.facts?.coverage.collection, assessment.evidenceIndex);
        if (unreadChanges.length) purposeReview = {...purposeReview, unreadChanges};
        const rejected = purposeReviewFailure(purposeReview);
        if (rejected) throw new Error(rejected);
        for(const row of purposeReview.clauses)observePurposeMeasurement(()=>({
            kind:'row',rowId:row.clauseId,memberIds:(row.intentMembers??[]).map(member=>member.clauseId),implementation:row.implementation,
        }));
    }
    const next = { ...report, purposeAssessment: assessment, purposeAssessmentSummary: summary, ...(purposeReview ? {purposeReview} : {}) };
    contexts.set(assessment, { inputHash, reportHash: purposeHash(report), assessmentHash: purposeHash(assessment), summaryHash: purposeHash(summary), reviewHash: purposeHash(purposeReview ?? null) });
    registerPurposeValidationContext(assessment, (currentInput, currentReport) => hasPurposeContext(assessment, currentInput, currentReport));
    return { report: next, assessment, spec, metrics: { calls, attemptFailures, ...(dualRows ? {dual: {rows: dualRows, evidence: dualEvidenceCounts}} : {}), ...collector.metrics(), stageTimes, totalMs: performance.now() - started, ...(localization ? { localization: { clauses: localization.clauses, trace: localization.trace, calls: localization.calls, elapsedMs: localization.elapsedMs, sourceSpecHash: localization.sourceSpecHash } } : {}) } };
    } catch(error) {annotatePurposeFailure(error,{stage:failureStage,phase:failurePhase});analysisDiagnostic(failureStage==='locate'?'selection':failureStage==='purpose'?'purpose':'final','failure',()=>({failure:purposeFailureDiagnostic(error)}));throw error;} finally { deadline.dispose(); disposeLocalization(); descriptionCheckAbort.abort(); }
}
/** Fan-out call cap: per member one request and at most one replay per sample, plus purpose, locate, the cache warm-ups and the writer.
 * E86 S2c adds one read request, one warm-up, and one request plus one replay per re-judged member (at most 6) and sample.
 * The E86 core tie-break adds one request plus one replay per tie-broken member (at most 4). The E87 description check adds one request. */
export function purposeFanoutCallCap(members:number,locateCache:boolean,followup:boolean,tiebreak=false,descriptionCheck=false){
    return 12+4*members+(locateCache?1:0)+(followup?2+4*Math.min(CONDITION_FOLLOWUP_MAX_TARGETS,members):0)+(tiebreak?2*Math.min(CORE_TIEBREAK_MAX_MEMBERS,members):0)+(descriptionCheck?1:0);
}
/** Request-local changed-path metadata already collected for this PR; complete only for an exact-head reconciled, unredacted list. Never citable code. */
export function finalChangeInventory(input: PullRequestInput) {
    const provenance = input.sourceProvenance, listed = input.changedFiles.slice(0, 300);
    const files = listed.map(f => ({path: redactSecrets(f.path), ...(f.previousPath ? {previousPath: redactSecrets(f.previousPath)} : {}), ...(f.status ? {status: f.status} : {})}));
    const complete = provenance?.origin === 'github_snapshot' && Boolean(provenance.headSha) && provenance.changedFileInventory?.completeness === 'complete' && provenance.changedFileInventory.headSha === provenance.headSha
        && listed.length === input.changedFiles.length && files.every((f, i) => f.path === listed[i].path && (f.previousPath ?? null) === (listed[i].previousPath ?? null));
    return {completeness: complete ? 'complete' as const : 'incomplete' as const, headSha: provenance?.headSha ?? null, baseSha: provenance?.baseSha ?? null, files};
}
function reduceClause(clause: PurposeClause, row: AssessmentProposal['clauses'][number] | undefined, dispute: boolean, report: VerificationReportV2 | null): PurposeClauseResult {
    const result: PurposeClauseResult = { clauseId: clause.id, implementation: (row?.evidenceRefs.length||row?.counterEvidenceRefs.length) ? row!.implementation : 'unknown', testRelation: row?.evidenceRefs.length ? row.testRelation : 'unknown', execution: clause.evidenceNeed === 'static' ? 'not_required' : 'not_observed', evidenceRefs: row?.evidenceRefs ?? [], counterEvidenceRefs: row?.counterEvidenceRefs ?? [], openQuestions: row?.openQuestions ?? [], criterionEvidenceRefs:[], reasonCodes: [...(dispute ? ['checker_dispute'] : [])] };
    // Whole source-owned canonical equality; no semantic similarity receipt transfer.
    const requirement = clause.canonicalRequirementIds.length===1 ? report?.requirements.find(r=>r.requirementId===clause.canonicalRequirementIds[0]) : null;
    const owned = requirement ? report?.ordinaryRequirementOutcomes?.requirements.find(r => r.requirementId === requirement.requirementId) : null;
    if (clause.evidenceNeed === 'static' && owned?.interpretation === 'source_explicit' && owned.criterion && ['documentation_literal', 'typescript_union_member', 'typescript_assignability'].includes(owned.criterion.kind) && owned.criterion.state !== 'unavailable') {
        result.criterionEvidenceRefs=[...owned.criterion.evidenceRefs];
        result.implementation = owned.criterion.state === 'satisfied' ? 'supports' : 'contradicts';
        result.reasonCodes = ['source_owned_static_result', ...(owned.criterion.state === 'violated' ? ['deterministic_violation'] : [])];
    }
    else if((clause.evidenceNeed==='behavioral'||clause.evidenceNeed==='execution_claim')&&owned?.interpretation==='source_explicit'&&owned.criterion?.kind==='standalone_scalar'&&owned.criterion.state!=='unavailable') {
        result.criterionEvidenceRefs=[...owned.criterion.evidenceRefs];
        result.implementation=owned.criterion.state==='satisfied'?'supports':'contradicts';
        result.execution=owned.criterion.state==='satisfied'?'checked_pass':'checked_fail';
        result.testRelation='not_required';
        result.reasonCodes=['source_owned_execution_result','standalone_scalar_case_only',...(owned.criterion.state==='violated'?['deterministic_violation']:[])];
    }
    else
        result.reasonCodes.push(clause.evidenceNeed === 'static' ? 'static_check_not_available' : 'required_execution_not_verified');
    return result;
}
function clauseAchievement(c: PurposeClause, r: PurposeClauseResult): Achievement { if (r.reasonCodes.includes('deterministic_violation'))
    return 'not_fulfilled'; if (r.implementation === 'supports' && (r.reasonCodes.includes('source_owned_static_result')||r.reasonCodes.includes('source_owned_execution_result')) && !r.openQuestions.length && !r.reasonCodes.includes('checker_dispute') && c.obligation !== 'ambiguous')
    return 'fulfilled'; return !r.reasonCodes.includes('checker_dispute') && r.implementation === 'supports' && r.evidenceRefs.length ? 'partial' : 'unclear'; }
export function aggregate(states: Achievement[]): Achievement { return states.includes('not_fulfilled') ? 'not_fulfilled' : states.length && states.every(s => s === 'fulfilled') ? 'fulfilled' : states.some(s => s === 'partial' || s === 'fulfilled') ? 'partial' : 'unclear'; }

/** Bound server callbacks even when they do not cooperate with cancellation. */
async function readFreshInput(read:NonNullable<PurposeAssessmentOptions['readCurrentInput']>,signal:AbortSignal,staticPurpose:boolean) {
 signal.throwIfAborted();
 let onAbort!:()=>void;
 const aborted=new Promise<never>((_,reject)=>{onAbort=()=>reject(signal.reason);signal.addEventListener('abort',onAbort,{once:true});});
 try {
  const current=await Promise.race([aborted,Promise.resolve().then(()=>{signal.throwIfAborted();return read(signal);})]);
  signal.throwIfAborted();return current;
 } catch(error){
  if(staticPurpose&&error instanceof GitHubFetchError)markPurposeFreshnessReadUnavailable(error);
  throw error;
 } finally {signal.removeEventListener('abort',onAbort);}
}

function freshnessHash(input:PullRequestInput,staticPurpose=false){
 if(!staticPurpose)return purposeHash({...input,sourceProvenance:input.sourceProvenance?{...input.sourceProvenance,evidenceCapturedAt:undefined}:undefined});
 return purposeHash({url:input.url,repositoryPrivate:input.repositoryPrivate,title:input.title,description:input.description,taskText:input.taskText,taskSource:input.taskSource,requirementSourceIdentityHash:input.requirementSourceIdentityHash,origin:input.sourceProvenance?.origin,headSha:input.sourceProvenance?.headSha,baseSha:input.sourceProvenance?.baseSha,comparison:getPurposeDiffIndex(input).comparison??null,changes:input.changedFiles.map(({path,previousPath,status,patch})=>({path,previousPath,status,patch}))});
}
function requireFreshPurposeInput(input:PullRequestInput,current:PullRequestInput|null,staticPurpose:boolean) {
 if(!current)throw new Error('purpose_stale',{cause:new GitHubPullRequestSourceUnavailableError()});
 if(freshnessHash(current,staticPurpose)===freshnessHash(input,staticPurpose))return;
 for(const [anchor,key] of [['head','headSha'],['base','baseSha']] as const){
  const expected=input.sourceProvenance?.[key],observed=current.sourceProvenance?.[key];
  if(expected&&observed&&expected!==observed)
   throw new Error('purpose_stale',{cause:new GitHubPullRequestHeadChangedError(expected,observed,'final',anchor)});
 }
 throw new Error('purpose_stale',{cause:new GitHubPullRequestSourceChangedError()});
}

function projectReview(assessment: PurposeAssessment, spec: PurposeSpec, evidence: import('./purpose-contract').PurposeEvidence[], diffBaseSha: string, locale: ReportLanguage, inputForProjection:PullRequestInput): import('./purpose-contract').PurposeReview {
 const facts=assessment.facts;
 const counts={clauses:facts?.clauses.length??0,evidence:evidence.length,changeQuotes:0,changeInterpretations:0,testQuotes:0,testInterpretations:0,projectedDescriptions:0,projectedRefs:0};
 for(const c of facts?.clauses??[]){counts.changeQuotes+=c.changeObservations.filter(o=>o.basis==='source_text').length;counts.changeInterpretations+=c.changeObservations.filter(o=>o.basis==='model_interpretation').length;counts.testQuotes+=c.testObservations.filter(o=>o.basis==='source_text').length;counts.testInterpretations+=c.testObservations.filter(o=>o.basis==='model_interpretation').length;}
 const fail=(code:string):never=>{const error=new Error(code);annotatePurposeFailure(error,{stage:'assess',phase:'projection',counts});throw error;};
 if(!facts?.clauses.length)fail('purpose_no_core_goal');
 const safe=(text:string)=>{if(!safePurposeReviewText(text))fail('purpose_projection_text');return text;};
 // One sample's own sentence is stored only if it passes the report-language check alone; otherwise the reader gets the fixed line and links.
 const conflictLanguage=(text:string)=>{if(locale!=='ko')return true;try{assertPurposeLanguage({text},locale,{sources:buildPurposeSources(inputForProjection),evidence});return true;}catch{return false;}};
 const clauses: import('./purpose-contract').PurposeReview['clauses']=facts!.clauses.map(c=>{const goal=assessment.goals.find(g=>g.clauseResults.some(r=>r.clauseId===c.clauseId))!,clause=spec.goals.flatMap(g=>g.clauses).find(s=>s.id===c.clauseId)!;
  const descriptions=(items:typeof c.changeObservations)=>items.filter(o=>o.basis==='model_interpretation').map(o=>({text:safe(o.text),evidenceRefs:[...o.evidenceRefs]}));
  const changeDescriptions=descriptions(c.changeObservations),testDescriptions=descriptions(c.testObservations);counts.projectedDescriptions+=changeDescriptions.length+testDescriptions.length;
  const storedFit=changeDescriptions.length||testDescriptions.length?goal.clauseResults.find(r=>r.clauseId===c.clauseId)!.implementation:'unknown' as const,storedClaim=c.claimFit&&(changeDescriptions.length||testDescriptions.length)&&!c.sourceConflicts?.length&&storedFit==='unknown';
  return {...(c.unmodifiedConditions?.length&&(storedFit==='supports'||storedClaim)?{unmodifiedConditions:c.unmodifiedConditions.map(x=>({text:safe(x.text),kind:x.kind}))}:{}),...(c.changeSummary?{changeSummary:{text:safe(c.changeSummary.text),evidenceRefs:[...c.changeSummary.evidenceRefs]}}:{}),...(c.scopeNotes?{scopeNotes:c.scopeNotes.map(n=>({text:safe(n.text),evidenceRefs:[...n.evidenceRefs]}))}:{}),clauseId:c.clauseId,goalId:goal.goalId,purpose:safe(c.purpose),...(c.intentMembers?{intentMembers:c.intentMembers.map(m=>({clauseId:m.clauseId,purpose:safe(m.purpose),conditions:m.conditions.map(safe),exceptions:m.exceptions.map(safe)}))}:{conditions:clause.conditions.map(safe),exceptions:clause.exceptions.map(safe)}),implementation:changeDescriptions.length||testDescriptions.length?goal.clauseResults.find(r=>r.clauseId===c.clauseId)!.implementation:'unknown' as const,...(c.claimFit&&(changeDescriptions.length||testDescriptions.length)&&!c.sourceConflicts?.length&&goal.clauseResults.find(r=>r.clauseId===c.clauseId)!.implementation==='unknown'?{claimFit:{...c.claimFit,conditions:c.claimFit.conditions.map(x=>({...x,text:safe(x.text)}))}}:{}),changeDescriptions,testDescriptions,...(c.sourceConflicts?.length?{sourceConflicts:c.sourceConflicts}:{}),...(c.evidenceNotes?.length?{evidenceNotes:c.evidenceNotes.map(n=>({kind:n.kind,explainsPointIndexes:[...n.explainsPointIndexes],text:safe(n.text),evidenceRefs:[...n.evidenceRefs]}))}:{}),...(c.sourceNotes?.length?{sourceNotes:c.sourceNotes.map(n=>({text:safe(n.text),sourceRefs:[...n.sourceRefs],evidenceRefs:[...n.evidenceRefs]}))}:{}),...(c.unconfirmed?.length?{unconfirmed:c.unconfirmed.map(n=>({text:safe(n.text),evidenceRefs:[...n.evidenceRefs]}))}:{}),...(c.checkFocus?{checkFocus:{text:safe(c.checkFocus.text),kind:c.checkFocus.kind}}:{}),...(c.sampleConflict&&storedFit!=='contradicts'?{sampleConflict:{...(c.sampleConflict.text&&safePurposeReviewText(c.sampleConflict.text)&&conflictLanguage(c.sampleConflict.text)?{text:c.sampleConflict.text}:{}),evidenceRefs:[...c.sampleConflict.evidenceRefs]}}:{}),...(c.sourceAssessment?{sourceAssessment:{...c.sourceAssessment,additionalRequirements:c.sourceAssessment.additionalRequirements.map(r=>({...r,text:safe(r.text),evidenceRefs:[...r.evidenceRefs]})),excludedClaims:c.sourceAssessment.excludedClaims.map(r=>({...r,text:safe(r.text)}))}}:{}),evidenceRefs:[...new Set([...c.evidenceRefs,...[...c.changeObservations,...c.testObservations].flatMap(o=>o.evidenceRefs)])],counterEvidenceRefs:[...c.counterEvidenceRefs]};});
 const used=new Set(clauses.flatMap(c=>[...(c.evidenceRefs??[]),...(c.counterEvidenceRefs??[]),...(c.changeSummary?.evidenceRefs??[]),...(c.scopeNotes??[]).flatMap(n=>n.evidenceRefs),...(c.evidenceNotes??[]).flatMap(n=>n.evidenceRefs),...(c.unconfirmed??[]).flatMap(n=>n.evidenceRefs),...(c.sourceNotes??[]).flatMap(n=>n.evidenceRefs),...(c.sourceAssessment?.additionalRequirements??[]).flatMap(r=>r.evidenceRefs),...(c.sampleConflict?.evidenceRefs??[])]));counts.projectedRefs=used.size;
 if([...used].some(id=>!evidence.some(e=>e.id===id)))fail('purpose_projection_refs');
 const sources=buildPurposeSources(inputForProjection);
 const authorReferences=purposeAuthorReferences(inputForProjection,sources,clauses.flatMap(c=>[...(c.sourceNotes??[]).flatMap(n=>n.sourceRefs),...(c.sourceConflicts??[]).flatMap(intentPairRefIds)]));
 const review:import('./purpose-contract').PurposeReview={comparisonBasis:sources.comparisonBasis,...(authorReferences.length?{authorReferences}:{}),version:1,flow:'explore_final_v1',locale,headSha:spec.headSha,baseSha:diffBaseSha,clauses,references:evidence.filter(e=>used.has(e.id)).map(({id,path,side,revision,startLine,endLine})=>({id,path,side,revision,startLine,endLine}))};
 const rejected=purposeReviewFailure(review);if(rejected)fail(rejected);
 if(locale==='ko')assertPurposeLanguage(review,locale,{sources,evidence});
 analysisDiagnostic('projection','success',()=>({hashes:{projection:analysisHash(review)},counts:{clauses:clauses.length,changes:counts.changeInterpretations,tests:counts.testInterpretations,refs:used.size},parts:clauses.map(c=>({idHash:analysisHash(c.clauseId),changeHash:analysisHash(c.changeDescriptions.map(o=>o.text)),testHash:analysisHash(c.testDescriptions.map(o=>o.text)),textHash:analysisHash(c),conditions:(c.conditions??c.intentMembers?.flatMap(m=>m.conditions)??[]).map(analysisHash),exceptions:(c.exceptions??c.intentMembers?.flatMap(m=>m.exceptions)??[]).map(analysisHash),refs:(c.evidenceRefs??[]).map(analysisHash),counterRefs:(c.counterEvidenceRefs??[]).map(analysisHash)}))}));return review;
}
