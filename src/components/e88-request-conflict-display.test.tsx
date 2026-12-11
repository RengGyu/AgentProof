import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ReportTopSummary } from './ReportTopSummary';
import { reportCopy } from './report-copy';
import type { DashboardReportDetail } from '@/lib/github-dashboard-view-model';
import type { PurposeReview } from '@/lib/purpose-contract';
import { descriptionCheckPacket, descriptionCheckTargets } from '@/lib/purpose-description-check';
import { isPurposeReview } from '@/lib/purpose-summary';
import { shownReportVerdict } from '@/lib/report-feedback';
import { formatPurposeReview, purposeClauseDisplay, purposeConflictingRequests, purposeDisplayedFit, purposeTableRows, purposeVerdict, purposeVerdictState } from '@/lib/shared-report-copy';

/** E88: a row whose stored analysis judged an explicit author request as contradicted shows as a conflict naming that request. Synthetic rows. */
type Clause = PurposeReview['clauses'][number];
const head = 'a'.repeat(40), base = 'b'.repeat(40);
const id = (prefix: string, n: number) => `${prefix}_${String(n).padStart(24, '0')}`;
const pe = id('pe', 1), pe2 = id('pe', 2);
const REQUEST = { en: 'Other subclasses get the same behaviour from the default hook.', ko: '다른 하위 클래스는 기본 훅으로 같은 동작을 얻는다.' };
const contradicted = (locale: 'en' | 'ko', extra: { text: string; implementation: 'supports' | 'contradicts' | 'unknown' }[] = []) => ({
  version: 1 as const, scope: 'collected_source_at_snapshot' as const,
  additionalRequirements: [{ text: REQUEST[locale], implementation: 'contradicts' as const, evidenceRefs: [pe2] }, ...extra.map(r => ({ ...r, evidenceRefs: r.implementation === 'unknown' ? [] : [pe2] }))],
  excludedClaims: []
});
const row = (n: number, extra: Partial<Clause>): Clause => ({
  clauseId: id('pc', n), goalId: id('pg', n), purpose: `Purpose ${n} keeps pending work`,
  intentMembers: [{ clauseId: id('pc', 100 + n), purpose: `Purpose ${n} keeps pending work`, conditions: ['Unless cancelled'], exceptions: [] }],
  implementation: 'supports', changeDescriptions: [{ text: `Change ${n} retains pending work.`, evidenceRefs: [pe] }], testDescriptions: [],
  evidenceRefs: [pe, pe2], counterEvidenceRefs: [], ...extra
}) as Clause;
const promotedCore = { implementation: 'unknown' as const, claimFit: { version: 1 as const, status: 'core_supported' as const, conditions: [{ text: 'Unless cancelled', kind: 'condition' as const, state: 'open' as const }] } };
const differs = { version: 1 as const, status: 'differs' as const, text: 'The PR body keeps pending work; this row drops it instead.', sourceRefs: ['gpsp_body1'] };
const authorReferences = [{ id: 'gpsp_body1', sourceUnitId: 'gpsu_body', kind: 'pr_body' as const, start: 0, end: 40, textHash: 'c'.repeat(64), excerpt: 'Keep pending work until it completes.', url: 'https://github.com/owner/repo/pull/7' }];
/** Rows: 1 stored supports + contradicted request (E87 h-13 shape), 2 promoted core + contradicted request, 3 unknown without claimFit +
 * contradicted request (E85 h-14 shape), 4 stored contradicts + contradicted request, 5 promoted core without any (control). */
function review(locale: 'en' | 'ko' = 'en', rows: Partial<Clause>[] = []): PurposeReview {
  const base5: Partial<Clause>[] = [
    { sourceAssessment: contradicted(locale) },
    { ...promotedCore, sourceAssessment: contradicted(locale) },
    { implementation: 'unknown', sourceAssessment: contradicted(locale) },
    { implementation: 'contradicts', counterEvidenceRefs: [pe2], sourceAssessment: contradicted(locale) },
    { ...promotedCore }
  ];
  return {
    version: 1, flow: 'explore_final_v1', locale, headSha: head, baseSha: base,
    clauses: (rows.length ? rows : base5).map((extra, i) => row(i + 1, extra)),
    references: [{ id: pe, path: 'src/queue.ts', side: 'head', revision: head, startLine: 1, endLine: 3 }, { id: pe2, path: 'src/hook.ts', side: 'head', revision: head, startLine: 10, endLine: 20 }]
  };
}
const asReport = (r: PurposeReview) => ({ requirements: [], testing: { ciStatus: 'unknown', lintStatus: 'unknown', typecheckStatus: 'unknown' }, purposeReview: r }) as unknown as DashboardReportDetail['report'];
const html = (r: PurposeReview) => renderToStaticMarkup(<ReportTopSummary report={asReport(r)} stored />);

describe('E88 precedence of a contradicted additional request', () => {
  it('the synthetic report is a valid stored report', () => {
    expect(isPurposeReview(review('en'))).toBe(true);
    expect(isPurposeReview(review('ko'))).toBe(true);
  });

  it('stored supports, promoted core and unknown rows with a contradicted request show as a conflict naming it', () => {
    const r = review('en');
    for (const clause of r.clauses.slice(0, 3)) {
      expect(purposeDisplayedFit(clause)).toMatchObject({ state: 'conflict', promoted: false, conflictingRequests: [clause.sourceAssessment!.additionalRequirements[0]] });
      expect(purposeVerdictState(clause)).toBe('conflict');
      expect(purposeVerdict(clause, reportCopy('en'))).toEqual(['conflict', 'Conflicts · additional request']);
      expect(purposeVerdict(clause, reportCopy('ko'))).toEqual(['conflict', '불일치 · 추가 요청']);
    }
  });

  it('the E86 promotion loses: a promoted core row with a contradicted request never shows fit', () => {
    const clause = review('en').clauses[1];
    expect(purposeDisplayedFit(clause, { beforeRequestConflict: true })).toMatchObject({ state: 'core', promoted: false, blockers: ['additional_requirement_contradicts'] });
    expect(purposeDisplayedFit(clause).state).toBe('conflict');
    expect(purposeVerdict(clause, reportCopy('en'))[0]).not.toBe('fit');
  });

  it('a stored contradicts row stays a plain conflict, unchanged', () => {
    const clause = review('en').clauses[3];
    expect(purposeConflictingRequests(clause)).toEqual([]);
    expect(purposeDisplayedFit(clause)).toEqual({ state: 'conflict', promoted: false, openConditions: 0, blockers: [] });
    expect(purposeVerdict(clause, reportCopy('en'))).toEqual(['conflict', 'Conflicts']);
    // Its request keeps today's place in the details list.
    expect(purposeClauseDisplay(clause).unconfirmed.map(u => u.text)).toEqual([REQUEST.en]);
  });

  it('a row without a contradicted request, or with only supporting/unknown ones, is unaffected', () => {
    const r = review('en', [{ ...promotedCore }, { sourceAssessment: { ...contradicted('en'), additionalRequirements: [{ text: 'x', implementation: 'unknown', evidenceRefs: [] }, { text: 'y', implementation: 'supports', evidenceRefs: [pe2] }] } }]);
    expect(purposeDisplayedFit(r.clauses[0])).toMatchObject({ state: 'fit', promoted: true });
    expect(purposeDisplayedFit(r.clauses[1])).toEqual({ state: 'fit', promoted: false, openConditions: 0, blockers: [] });
  });

  it('an author source conflict (PR body vs linked issue) keeps its own display: no settled request to contradict', () => {
    const clause = { ...review('en').clauses[2], sourceConflicts: [{ memberId: 'm' }] } as unknown as Clause;
    expect(purposeConflictingRequests(clause)).toEqual([]);
    expect(purposeVerdict(clause, reportCopy('en'))).toEqual(['partial', reportCopy('en').intentConflict]);
  });

  it('wins over the E87 description check and keeps its reason as a second closed-card note', () => {
    const r = { ...review('ko', [{ ...promotedCore, sourceAssessment: contradicted('ko'), descriptionCheck: differs }]), authorReferences };
    expect(isPurposeReview(r)).toBe(true);
    const clause = r.clauses[0], t = reportCopy('ko');
    expect(purposeDisplayedFit(clause).state).toBe('conflict');
    expect(purposeDisplayedFit(clause).descriptionCheck).toBeUndefined();
    const [tableRow] = purposeTableRows(r);
    expect(tableRow.verdict).toEqual(['conflict', '불일치 · 추가 요청']);
    expect(tableRow.verdictNotes.map(n => [n.kind, n.label, n.text])).toEqual([['request_conflict', t.requestConflict, REQUEST.ko], ['description', t.descriptionCheck, differs.text]]);
    const screen = html(r);
    expect(screen).toContain(`<span class="report-note-kind">${t.requestConflict}: </span>${REQUEST.ko}`);
    expect(screen).toContain(`<span class="report-note-kind">${t.descriptionCheck}: </span>${differs.text}`);
    const md = formatPurposeReview(r, { format: 'markdown' });
    expect(md).toContain(`${t.requestConflict}: ${REQUEST.ko} · ${t.descriptionCheck}: ${differs.text} | 불일치 · 추가 요청 |`);
    // The details point to the row notes instead of repeating them; the author's excerpt stays.
    const details = md.slice(md.indexOf('## 상세'));
    expect(details).toContain(`#### ${t.descriptionCheck}`);
    expect(details).not.toContain(differs.text);
    expect(details).toContain('PR 본문: Keep pending work until it completes.');
  });

  it('wins over a one-sample conflict hint, which stays visible in the opened row', () => {
    const r = review('en', [{ ...promotedCore, sourceAssessment: contradicted('en'), sampleConflict: { text: 'One sample found the hook missing.', evidenceRefs: [pe2] } }]);
    expect(isPurposeReview(r)).toBe(true);
    const [tableRow] = purposeTableRows(r);
    expect(tableRow.verdict[0]).toBe('conflict');
    expect(tableRow.verdictNotes.map(n => n.kind)).toEqual(['request_conflict']);
    expect(html(r)).toContain('One sample found the hook missing.');
  });
});

describe('E88 surfaces', () => {
  it.each(['en', 'ko'] as const)('%s: closed card, opened row, counts, Markdown and text use the same rule', locale => {
    const r = review(locale), t = reportCopy(locale);
    const rows = purposeTableRows(r);
    expect(rows.map(x => x.verdict[1])).toEqual([t.requestConflictVerdict, t.requestConflictVerdict, t.requestConflictVerdict, t.fit.contradicts, t.fitOneConditionOpen.replace('{n}', '1')]);
    for (const x of rows.slice(0, 3)) expect(x.verdictNotes).toEqual([{ kind: 'request_conflict', index: 0, label: t.requestConflict, text: REQUEST[locale], complete: true }]);
    const screen = html(r);
    // Counts: four conflicts, one fit; no row reads as needs confirmation any more.
    expect(screen).toContain(`<span class="state-conflict"><i aria-hidden="true"></i>${t.stateName.conflict} <b>4</b></span>`);
    expect(screen).not.toContain('state-check');
    // Closed card names what conflicts with its own label (not "why it conflicts").
    expect(screen).toContain(`<span class="report-note-kind">${t.requestConflict}: </span>${REQUEST[locale]}`);
    // Opened row: the request's own section with its evidence; it is no longer listed as not confirmed.
    expect(screen).toContain(`aria-label="${t.requestConflict}"><h4>${t.requestConflict}</h4>`);
    expect(purposeClauseDisplay(r.clauses[0]).unconfirmed).toEqual([]);
    expect(purposeClauseDisplay(r.clauses[0]).conflictingRequests.map(q => q.text)).toEqual([REQUEST[locale]]);
    const md = formatPurposeReview(r, { format: 'markdown' });
    expect(md).toContain(` · ${t.requestConflict}: ${REQUEST[locale]} | ${t.requestConflictVerdict} |`);
    expect(md).toContain(`#### ${t.requestConflict}\n\n${t.requestConflict} 1\n  - src/hook.ts:10-20`);
    const text = formatPurposeReview(r, { format: 'text' });
    expect(text).toContain(`1. Purpose 1 keeps pending work | ${t.changesInDetails.replace('{n}', '1')} | ${t.requestConflictVerdict}\n  ${t.requestConflict}: ${REQUEST[locale]}`);
    // A details-only export is self-contained: it prints the request in full.
    expect(formatPurposeReview(r, { format: 'markdown', part: 'details' })).toContain(`#### ${t.requestConflict}\n\n- ${REQUEST[locale].replace(/[\\`*_{}[\]<>#!|]/g, '\\$&')}\n  - src/hook.ts:10-20`);
  });

  it('two or more contradicted requests: the card lists two and counts the rest; the opened row lists every one', () => {
    const extra = [{ text: 'Second request.', implementation: 'contradicts' as const }, { text: 'Third request.', implementation: 'contradicts' as const }, { text: 'Open request.', implementation: 'unknown' as const }];
    const r = review('en', [{ sourceAssessment: contradicted('en', extra) }]), t = reportCopy('en');
    expect(isPurposeReview(r)).toBe(true);
    const [x] = purposeTableRows(r);
    expect(x.verdictNotes[0]).toMatchObject({ kind: 'request_conflict', text: `${REQUEST.en} / Second request. and 1 more`, complete: false });
    const screen = html(r);
    for (const text of [REQUEST.en, 'Second request.', 'Third request.']) expect(screen).toContain(`<p>${text}</p>`);
    // The still-open request stays under "left to confirm", not under the conflict label.
    expect(purposeClauseDisplay(r.clauses[0]).unconfirmed.map(u => u.text)).toEqual(['Open request.']);
    expect(screen).toContain(`<section class="report-primary-changes report-unconfirmed"><h4>${t.rowNoteLeft}</h4>`);
  });

  it('feedback keeps the value the row sent before E88; the description check selects and labels rows as before', () => {
    const r = review('en');
    expect(r.clauses.map(shownReportVerdict)).toEqual(['unknown', 'core_supported', 'unknown', 'contradicts', 'core_supported']);
    // Row 2 (core before E88) and row 5 stay description-check targets with the same verdict value; nothing else changes in the packet.
    expect(descriptionCheckTargets(r).map(x => x.clause.clauseId)).toEqual([r.clauses[1].clauseId, r.clauses[4].clauseId]);
    expect(descriptionCheckPacket(r, { spans: [{ id: 'gpsp_body1', kind: 'pr_body', text: 'Keep pending work.' }] })!.rows.map(x => x.verdict)).toEqual(['core_fits', 'core_fits']);
  });
});
