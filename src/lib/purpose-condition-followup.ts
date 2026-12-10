/**
 * E86 S2c (Claude route): one targeted read after judgment for conditions a supported core left open, then a second
 * judgment of only the members concerned. Pure helpers here; the calls run in purpose-assessment.
 */
import {purposeMemberQualifiers,purposeUnitPassedQualifiers,type PurposeEvidence,type PurposeSpec,type PurposeUnitProposal} from './purpose-contract';
import {getPurposeDiffIndex} from './purpose-github';
import {purposeChangeStatuses} from './purpose-diff-facts';
import type {PurposeRepository} from './purpose-repository';
import type {PullRequestInput} from './types';

type Unit = PurposeUnitProposal['units'][number];
/** A failed follow-up step, named for measurement; the cause stays attached for the detail. */
export class ConditionFollowupStepError extends Error {
    constructor(readonly step: string, cause: unknown) { super('purpose_followup_' + step, {cause}); this.name = 'ConditionFollowupStepError'; }
}
/** Error names and snake_case codes along the cause chain, never free text, source or secrets. */
export function conditionFollowupFailureDetail(error: unknown): string | undefined {
    const parts: string[] = [], seen = new Set<unknown>();
    for (let current = error, depth = 0; current instanceof Error && depth < 6 && !seen.has(current); depth++) {
        seen.add(current);
        if (!(current instanceof ConditionFollowupStepError)) {
            const name = /^[A-Za-z]{1,40}$/.test(current.name) ? current.name : 'Error';
            const code = (current as {code?: unknown}).code, message = current.message;
            const snake = [code, message].find(x => typeof x === 'string' && /^[a-z][a-z0-9_]{2,80}$/.test(x)) as string | undefined;
            parts.push(snake ? name + ':' + snake : name);
        }
        current = current.cause;
    }
    return parts.length ? parts.join('<').slice(0, 200) : undefined;
}
export const CONDITION_FOLLOWUP_MAX_TARGETS = 6;
export const CONDITION_FOLLOWUP_MAX_READS = 8;
export const CONDITION_FOLLOWUP_IDS = ['q1', 'q2', 'q3', 'q4', 'q5', 'q6'] as const;

export interface ConditionFollowupTarget {
    conditionId: string; memberId: string; qualifierId: string; kind: 'condition' | 'exception'; text: string; purpose: string;
    open: 'both' | 'one'; citedEvidenceRefs: string[];
}
const unitOf = (p: PurposeUnitProposal, id: string) => p.units.find(u => u.candidateClauseIds.includes(id));
const hasContradiction = (u: Unit) => u.implementation === 'contradicts' || u.coreImplementation === 'contradicts' || Boolean(u.qualifierVerdicts?.some(v => v.implementation === 'contradicts'));

/** Members whose core is supports in both samples: their qualifiers that did not pass the server gate in at least one
 * sample and are contradicts in neither. Open in both samples first, then open in one; member and qualifier order kept. */
export function selectConditionFollowupTargets(spec: PurposeSpec, a: PurposeUnitProposal, b: PurposeUnitProposal): ConditionFollowupTarget[] {
    const found: Omit<ConditionFollowupTarget, 'conditionId'>[] = [];
    for (const member of spec.goals.flatMap(g => g.clauses)) {
        const ua = unitOf(a, member.id), ub = unitOf(b, member.id);
        if (!ua || !ub || ua.coreImplementation !== 'supports' || ub.coreImplementation !== 'supports') continue;
        if (ua.implementation === 'contradicts' || ub.implementation === 'contradicts') continue;
        for (const q of purposeMemberQualifiers(member)) {
            const va = ua.qualifierVerdicts?.find(v => v.qualifierId === q.id), vb = ub.qualifierVerdicts?.find(v => v.qualifierId === q.id);
            if (va?.implementation === 'contradicts' || vb?.implementation === 'contradicts') continue;
            const openA = !purposeUnitPassedQualifiers(ua).has(q.id), openB = !purposeUnitPassedQualifiers(ub).has(q.id);
            if (!openA && !openB) continue;
            found.push({memberId: member.id, qualifierId: q.id, kind: q.kind, text: q.text, purpose: member.expectedObservable, open: openA && openB ? 'both' : 'one',
                citedEvidenceRefs: [...new Set([...(va?.evidenceRefs ?? []), ...(vb?.evidenceRefs ?? [])])]});
        }
    }
    return [...found.filter(t => t.open === 'both'), ...found.filter(t => t.open === 'one')].slice(0, CONDITION_FOLLOWUP_MAX_TARGETS)
        .map((t, i) => ({conditionId: CONDITION_FOLLOWUP_IDS[i], ...t}));
}

/** Fixed answer schema: no request IDs, so every report sends the same grammar. A symbol read ignores the line fields. */
export function conditionFollowupSchema(): object {
    return {type: 'object', additionalProperties: false, required: ['reads'], properties: {reads: {type: 'array', maxItems: CONDITION_FOLLOWUP_MAX_READS, items: {
        type: 'object', additionalProperties: false, required: ['conditionIds', 'path', 'symbol', 'startLine', 'endLine'], properties: {
            conditionIds: {type: 'array', minItems: 1, maxItems: CONDITION_FOLLOWUP_MAX_TARGETS, items: {type: 'string', enum: [...CONDITION_FOLLOWUP_IDS]}},
            path: {type: 'string', minLength: 1, maxLength: 600},
            symbol: {type: 'string', maxLength: 120},
            startLine: {type: 'integer', minimum: 0, maximum: 1000000},
            endLine: {type: 'integer', minimum: 0, maximum: 1000000},
        }}}}};
}
export type ConditionFollowupRead = {conditionIds: string[]; path: string; symbol: string; startLine: number; endLine: number};

/** The model-facing packet: the open conditions with their member purposes, the changed paths, and the evidence already
 * acquired as the final request carries it (id, place, change status, content). */
export function conditionFollowupPacket(input: PullRequestInput, targets: readonly ConditionFollowupTarget[], issuedEvidence: readonly (PurposeEvidence & {changeStatus?: string})[]) {
    return {
        conditions: targets.map(t => ({conditionId: t.conditionId, memberId: t.memberId, purpose: t.purpose, kind: t.kind, text: t.text, citedEvidenceRefs: t.citedEvidenceRefs})),
        changedFiles: input.changedFiles.slice(0, 300).map(f => ({path: f.path, ...(f.previousPath ? {previousPath: f.previousPath} : {}), ...(f.status ? {status: f.status} : {})})),
        evidence: issuedEvidence.map(e => ({id: e.id, path: e.path, side: e.side, startLine: e.startLine, endLine: e.endLine, ...(e.changeStatus ? {changeStatus: e.changeStatus} : {}), content: e.content})),
    };
}

export type ConditionFollowupReadCounts = {requested: number; accepted: number; associated: number; added: number; outsideDiff: number; baseReads: number; rejected: {reason: string; count: number}[]};
export interface ConditionFollowupReadResult {
    /** Existing evidence (with the members its reads serve added) followed by new evidence, within the final packet bounds. */
    evidence: PurposeEvidence[];
    added: PurposeEvidence[];
    requested: number; accepted: number; associated: number; outsideDiff: number; baseReads: number;
    rejected: {reason: string; count: number}[];
}
/** Resolves the answer's reads at head, pairs base the way selected hunks are paired (and, for a file outside the diff whose
 * lines get no unmodified status, the same range at the diff base), and attaches every read to the members of its conditions.
 * At most CONDITION_FOLLOWUP_MAX_READS new intervals; the packet stays within the given item and byte bounds. */
export async function resolveConditionFollowupReads(input: PullRequestInput, repository: PurposeRepository, targets: readonly ConditionFollowupTarget[], answer: unknown,
    evidence: readonly PurposeEvidence[], bounds: {items: number; bytes: number}, signal: AbortSignal, progress?: (counts: ConditionFollowupReadCounts) => void): Promise<ConditionFollowupReadResult> {
    const reads = (answer as {reads?: unknown})?.reads;
    if (!Array.isArray(reads)) throw new ConditionFollowupStepError('read_answer', new Error('purpose_followup_schema'));
    const rejected = new Map<string, number>(), reject = (reason: string) => rejected.set(reason, (rejected.get(reason) ?? 0) + 1);
    const byCondition = new Map(targets.map(t => [t.conditionId, t.memberId]));
    const planned: {path: string; symbol: string; startLine: number; endLine: number; members: string[]}[] = [];
    for (const raw of reads as ConditionFollowupRead[]) {
        const members = [...new Set((Array.isArray(raw?.conditionIds) ? raw.conditionIds : []).flatMap(id => byCondition.has(id) ? [byCondition.get(id)!] : []))];
        if (!members.length) { reject('condition_unknown'); continue; }
        if (typeof raw.path !== 'string' || typeof raw.symbol !== 'string' || !Number.isSafeInteger(raw.startLine) || !Number.isSafeInteger(raw.endLine)) { reject('read_invalid'); continue; }
        const symbol = raw.symbol.trim();
        if (!symbol && (raw.startLine < 1 || raw.endLine < raw.startLine)) { reject('range_invalid'); continue; }
        const read = {path: raw.path, symbol, startLine: symbol ? 0 : raw.startLine, endLine: symbol ? 0 : Math.min(raw.endLine, raw.startLine + 79), members};
        const same = planned.find(p => p.path === read.path && p.symbol === read.symbol && p.startLine === read.startLine && p.endLine === read.endLine);
        if (same) { same.members = [...new Set([...same.members, ...members])]; continue; }
        if (planned.length >= CONDITION_FOLLOWUP_MAX_READS) { reject('read_budget'); continue; }
        planned.push(read);
    }
    const index = getPurposeDiffIndex(input), headSha = input.sourceProvenance?.headSha, diffBaseSha = index.comparison?.diffBaseSha;
    const out = evidence.map(e => structuredClone(e)), added: PurposeEvidence[] = [];
    let accepted = 0, associated = 0, outsideDiff = 0, baseReads = 0;
    const bytesOf = (list: readonly PurposeEvidence[]) => Buffer.byteLength(JSON.stringify(list));
    const attach = (e: PurposeEvidence, members: readonly string[]) => {
        const known = out.find(x => x.id === e.id);
        if (known) { known.clauseIds = [...new Set([...known.clauseIds, ...members])]; return 'associated' as const; }
        const next = {...e, clauseIds: [...new Set(members)]};
        if (added.length >= CONDITION_FOLLOWUP_MAX_READS || out.length + 1 > bounds.items || bytesOf([...out, next]) > bounds.bytes) return 'packet_budget' as const;
        out.push(next); added.push(next); return 'added' as const;
    };
    const counts = (): ConditionFollowupReadCounts => ({requested: reads.length, accepted, associated, added: added.length, outsideDiff, baseReads, rejected: [...rejected].map(([reason, count]) => ({reason, count}))});
    progress?.(counts());
    const step = async <T>(name: string, work: () => Promise<T>) => { try { return await work(); } catch (error) { progress?.(counts()); throw new ConditionFollowupStepError(name, error); } };
    const heads = await step('read_head', () => repository.followupRead(planned.map(p => ({path: p.path, side: 'head' as const, startLine: p.startLine, endLine: p.endLine, symbol: p.symbol, clauseId: p.members[0]})), signal));
    const bases: {path: string; startLine: number; endLine: number; members: string[]}[] = [];
    heads.forEach((result, i) => {
        const read = planned[i];
        if (!('evidence' in result)) { reject(result.reason); return; }
        const e = result.evidence;
        if (e.side !== 'head' || e.revision !== headSha) { reject('revision_mismatch'); return; }
        const state = attach(e, read.members);
        if (state === 'packet_budget') { reject('packet_budget'); return; }
        accepted++; if (state === 'associated') associated++;
        const change = input.changedFiles.find(f => f.path === e.path);
        if (!change) {
            outsideDiff++;
            // A file a proven-complete list leaves out is unmodified; otherwise read the same range at the diff base for a two-sided comparison.
            if (diffBaseSha && purposeChangeStatuses(input, [e]).get(e.id) !== 'unmodified') bases.push({path: e.path, startLine: e.startLine, endLine: e.endLine, members: [...read.members]});
            return;
        }
        for (const h of index.hunks) {
            if (h.path !== e.path || !h.complete || !h.after || !h.before || e.startLine > h.after.endLine || e.endLine < h.after.startLine || !h.patch.split('\n').slice(1).some(l => l.startsWith('-'))) continue;
            const covering = out.find(x => x.side === 'base' && x.path === h.previousPath && x.revision === diffBaseSha && x.startLine <= h.before!.startLine && x.endLine >= h.before!.endLine);
            if (covering) { attach(covering, read.members); continue; }
            if (!bases.some(b => b.path === h.previousPath && b.startLine === h.before!.startLine && b.endLine === h.before!.endLine)) bases.push({path: h.previousPath, ...h.before, members: [...read.members]});
            else bases.find(b => b.path === h.previousPath && b.startLine === h.before!.startLine && b.endLine === h.before!.endLine)!.members.push(...read.members);
        }
    });
    if (bases.length) {
        progress?.(counts());
        const results = await step('read_base', () => repository.followupRead(bases.map(b => ({path: b.path, side: 'base' as const, startLine: b.startLine, endLine: Math.min(b.endLine, b.startLine + 79), clauseId: b.members[0]})), signal));
        results.forEach((result, i) => {
            if (!('evidence' in result)) { reject('base_' + result.reason); return; }
            if (result.evidence.side !== 'base' || result.evidence.revision !== diffBaseSha) { reject('revision_mismatch'); return; }
            const state = attach(result.evidence, bases[i].members);
            if (state === 'packet_budget') reject('base_packet_budget'); else baseReads++;
        });
    }
    progress?.(counts());
    return {evidence: out, added, requested: reads.length, accepted, associated, outsideDiff, baseReads, rejected: [...rejected].map(([reason, count]) => ({reason, count}))};
}

/** Per sample and member: adopt a second judgment that finds a conflict, or one whose core is still supports and that keeps every
 * qualifier the first judgment passed; a first judgment with a conflict is never replaced by one without. Otherwise keep the first. */
export function adoptConditionRejudgment(first: Unit | undefined, second: Unit | undefined): boolean {
    if (!second) return false;
    if (hasContradiction(second)) return true;
    if (first && hasContradiction(first)) return false;
    if (second.coreImplementation !== 'supports') return false;
    const after = purposeUnitPassedQualifiers(second);
    return [...(first ? purposeUnitPassedQualifiers(first) : [])].every(id => after.has(id));
}
