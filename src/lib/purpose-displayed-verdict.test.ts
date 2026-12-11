import { describe, expect, it } from 'vitest';
import type { PurposeReview } from './purpose-contract';
import { purposeDisplayedFit, purposeVerdict, purposeVerdictState } from './shared-report-copy';
import { reportCopy } from '@/components/report-copy';

type Clause = PurposeReview['clauses'][number];
const point = { text: 'The changed path keeps pending work.', evidenceRefs: [] };
const conditions = [
  { text: 'Unless cancelled', kind: 'condition' as const, state: 'open' as const },
  { text: 'Even when empty', kind: 'exception' as const, state: 'confirmed' as const },
  { text: 'After a retry', kind: 'condition' as const, state: 'open' as const }
];
const core = {
  clauseId: 'pc_1', implementation: 'unknown', changeDescriptions: [point], testDescriptions: [],
  claimFit: { version: 1, status: 'core_supported', conditions }
} as unknown as Clause;
const withExtra = (extra: Record<string, unknown>) => ({ ...core, ...extra }) as unknown as Clause;
const requirement = (implementation: string) => ({ text: 'r', evidenceRefs: [], implementation });

describe('displayed fit of a stored row', () => {
  it('promotes a plain core_supported row and counts its open conditions only', () => {
    expect(purposeDisplayedFit(core)).toEqual({ state: 'fit', promoted: true, openConditions: 2, blockers: [] });
    expect(purposeVerdictState(core)).toBe('fit');
    expect(purposeVerdict(core, reportCopy('en'))).toEqual(['fit', 'Source aligned · 2 conditions not confirmed']);
    expect(purposeVerdict(core, reportCopy('ko'))).toEqual(['fit', '소스 부합 · 조건 2개 미확인']);
    expect(purposeVerdict(withExtra({ claimFit: { version: 1, status: 'core_supported', conditions: [conditions[0]] } }), reportCopy('en'))[1])
      .toBe('Source aligned · 1 condition not confirmed');
  });

  it.each([
    ['a sample conflict', { sampleConflict: { evidenceRefs: [] } }, 'sample_conflict'],
    ['a contradicted additional requirement', { sourceAssessment: { additionalRequirements: [requirement('supports'), requirement('contradicts')] } }, 'additional_requirement_contradicts'],
    ['counter evidence', { counterEvidenceRefs: ['pe_1'] }, 'counter_evidence'],
    ['an author source conflict', { sourceConflicts: [{ memberId: 'm' }] }, 'author_source_conflict'],
    ['a source note without evidence refs', { sourceNotes: [{ text: 'Order differs.', sourceRefs: ['sr_1'], evidenceRefs: [] }] }, 'source_note'],
    ['a source note with evidence refs', { sourceNotes: [{ text: 'Order differs.', sourceRefs: ['sr_1'], evidenceRefs: ['pe_1'] }] }, 'source_note']
  ])('does not promote a row with %s', (_name, extra, blocker) => {
    const clause = withExtra(extra);
    // E88: a contradicted additional request now shows as a conflict; the blocker list is the display before that rule.
    const e88 = blocker === 'additional_requirement_contradicts';
    const shown = purposeDisplayedFit(clause, { beforeRequestConflict: true });
    expect(shown.promoted).toBe(false);
    expect(shown.blockers).toEqual([blocker]);
    expect(purposeDisplayedFit(clause).promoted).toBe(false);
    expect(purposeVerdict(clause, reportCopy('en'))[0]).toBe(e88 ? 'conflict' : 'partial');
    expect(purposeVerdict(clause, reportCopy('en'))[1]).toBe(blocker === 'author_source_conflict' ? reportCopy('en').intentConflict : e88 ? 'Conflicts · additional request' : 'Core aligned · 2 left to confirm');
  });

  it('does not block on an empty sourceNotes list', () => {
    expect(purposeDisplayedFit(withExtra({ sourceNotes: [] })).promoted).toBe(true);
  });

  it('keeps an empty counterEvidenceRefs and supporting requirements from blocking', () => {
    expect(purposeDisplayedFit(withExtra({ counterEvidenceRefs: [], sourceAssessment: { additionalRequirements: [requirement('supports'), requirement('unknown')] } })).promoted).toBe(true);
  });

  it('never promotes unknown without claimFit, contradicts, or a row with no interpretation', () => {
    const plain = withExtra({ claimFit: undefined });
    expect(purposeDisplayedFit(plain)).toMatchObject({ promoted: false, state: 'check' });
    expect(purposeVerdict(plain, reportCopy('en'))).toEqual(['partial', 'Needs confirmation']);
    expect(purposeDisplayedFit(withExtra({ implementation: 'contradicts' }))).toMatchObject({ promoted: false, state: 'conflict' });
    expect(purposeDisplayedFit(withExtra({ changeDescriptions: [] }))).toMatchObject({ promoted: false, state: 'check' });
  });

  it('leaves a supports row as it was', () => {
    const supports = withExtra({ implementation: 'supports', claimFit: undefined });
    expect(purposeDisplayedFit(supports)).toEqual({ state: 'fit', promoted: false, openConditions: 0, blockers: [] });
    expect(purposeVerdict(supports, reportCopy('en'))).toEqual(['fit', 'Source aligned']);
  });
});
