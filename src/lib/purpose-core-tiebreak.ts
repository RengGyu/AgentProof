/**
 * E86 (Claude route, dual fan-out): when the two samples split a member's core as supports and unknown, one more independent
 * judgment of that member (sample C) decides which side the abstaining sample takes. Pure helpers; the call runs in purpose-assessment.
 */
import type {PurposeSpec,PurposeUnitProposal} from './purpose-contract';

type Unit = PurposeUnitProposal['units'][number];
export const CORE_TIEBREAK_MAX_MEMBERS = 4;
export interface CoreTiebreakTarget { memberId: string; abstained: 'A' | 'B' }

/** Any contradicts the unit records: its verdict, core, a qualifier, or an ancillary request. */
export function unitHasContradiction(unit: Unit): boolean {
    return unit.implementation === 'contradicts' || unit.coreImplementation === 'contradicts'
        || Boolean(unit.qualifierVerdicts?.some(v => v.implementation === 'contradicts'))
        || Boolean(unit.sourceAssessment?.additionalRequirements?.some(r => r.implementation === 'contradicts'));
}
/** Members, in A's unit order, whose cores after intent handling are exactly supports and unknown, neither sample recording a
 * contradicts for them; at most CORE_TIEBREAK_MAX_MEMBERS. */
export function selectCoreTiebreakTargets(spec: PurposeSpec, a: PurposeUnitProposal, b: PurposeUnitProposal): CoreTiebreakTarget[] {
    const known = new Set(spec.goals.flatMap(g => g.clauses.map(c => c.id))), out: CoreTiebreakTarget[] = [];
    for (const ua of a.units) for (const id of ua.candidateClauseIds) {
        const ub = b.units.find(u => u.candidateClauseIds.includes(id));
        if (!known.has(id) || !ub || out.some(t => t.memberId === id) || unitHasContradiction(ua) || unitHasContradiction(ub)) continue;
        const cores = [ua.coreImplementation, ub.coreImplementation];
        if (cores.includes('supports') && cores.includes('unknown')) out.push({memberId: id, abstained: ua.coreImplementation === 'unknown' ? 'A' : 'B'});
    }
    return out.slice(0, CORE_TIEBREAK_MAX_MEMBERS);
}
export type CoreTiebreakOutcome = 'replace' | 'conflict' | 'keep';
/** Sample C replaces the abstaining sample only with a supported core and no contradicts; a C conflict keeps the pair. */
export function coreTiebreakOutcome(c: Unit | undefined): CoreTiebreakOutcome {
    if (!c) return 'keep';
    if (unitHasContradiction(c)) return 'conflict';
    return c.coreImplementation === 'supports' ? 'replace' : 'keep';
}
