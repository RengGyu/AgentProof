import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { ReportTopSummary } from '@/components/ReportTopSummary';
import { reportCopy } from '@/components/report-copy';
import type { DashboardReportDetail } from './github-dashboard-view-model';
import type { PurposeReview } from './purpose-contract';
import { shownReportVerdict } from './report-feedback';
import { formatPurposeReview, purposeTableRows, purposeVerdictState } from './shared-report-copy';

/**
 * E88 evidence run (no model calls; read-only stored reports outside the repo). Re-renders every stored report and prints, per set,
 * the displayed verdict counts before and after, and every row whose display changed with the contradicted request text.
 * "Before" is a dump taken with this same file at the commit before any E88 display code (E88_EVIDENCE=baseline), so it is the
 * real previous output, not a re-implementation. Writes the changed rows to ~/.codex/artifacts/agentproof-e88/changed-rows.json and the printout to evidence-run.txt.
 * Run: E88_EVIDENCE=1 npx vitest run src/lib/e88-request-conflict-evidence.test.tsx
 */
type Clause = PurposeReview['clauses'][number];
const root = join(homedir(), '.codex/artifacts');
const out = join(root, 'agentproof-e88');
const baselineFile = join(out, 'baseline-display.json');
const measurement = ['s10-a', 's10-b', 's11-a', 's11-b', 's12-a', 's12-b', 's13-a', 's13-b', 'n0-r1', 'n0-r2', 'n1-r1', 'n1-r2', 's12-diag', 's12-debug'];
const sets: [string, string, RegExp][] = [
  ...measurement.map(s => [`e85-measurement/${s}`, join(root, 'agentproof-e85-measurement', s), /\.report\.json$/] as [string, string, RegExp]),
  ['e85-holdout-run/run', join(root, 'agentproof-e85-holdout-run/run'), /^h-\d+\.report\.json$/],
  ['e86-holdout-run/run', join(root, 'agentproof-e86-holdout-run/run'), /^h-\d+\.report\.json$/],
  ['e87-holdout-run/run-1', join(root, 'agentproof-e87-holdout-run/run-1'), /^h-\d+\.report\.json$/],
  ['e87-holdout-run/run-2', join(root, 'agentproof-e87-holdout-run/run-2'), /^h-\d+\.report\.json$/]
];
const sha = (text: string) => createHash('sha256').update(text).digest('hex');
const asReport = (stored: Record<string, unknown>) => ({ requirements: [], testing: { ciStatus: 'unknown', lintStatus: 'unknown', typecheckStatus: 'unknown' }, ...stored }) as unknown as DashboardReportDetail['report'];
type RowShown = { state: string; label: string; notes: string[]; feedback: string };
type ReportShown = { html: string; markdown: string; text: string; rows: RowShown[] };
function shown(stored: { purposeReview: PurposeReview }): ReportShown {
  const review = stored.purposeReview;
  const rows = purposeTableRows(review);
  return {
    html: sha(renderToStaticMarkup(<ReportTopSummary report={asReport(stored)} stored />)),
    markdown: sha(formatPurposeReview(review, { format: 'markdown' })),
    text: sha(formatPurposeReview(review, { format: 'text' })),
    rows: rows.map(r => ({ state: purposeVerdictState(r.clause), label: r.verdict[1], notes: r.verdictNotes.map(n => n.label + ': ' + n.text), feedback: shownReportVerdict(r.clause) }))
  };
}
function collect(): Record<string, { set: string; path: string; shown: ReportShown; review: PurposeReview }> {
  const all: Record<string, { set: string; path: string; shown: ReportShown; review: PurposeReview }> = {};
  for (const [label, dir, pattern] of sets) {
    if (!existsSync(dir)) continue;
    for (const file of readdirSync(dir).filter(f => pattern.test(f)).sort()) {
      const path = join(dir, file);
      const stored = JSON.parse(readFileSync(path, 'utf8'));
      if (!stored.purposeReview?.clauses?.length) continue;
      all[`${label}/${file.replace('.report.json', '')}`] = { set: label, path, shown: shown(stored), review: stored.purposeReview };
    }
  }
  return all;
}
const states = ['fit', 'core', 'check', 'conflict'] as const;
const counts = (rows: RowShown[]) => states.map(s => `${s} ${rows.filter(r => r.state === s).length}`).join(', ');
const clip = (text: string, n = 120) => (text.length > n ? text.slice(0, n - 1) + '…' : text);

it.skipIf(!process.env.E88_EVIDENCE)('E88: re-renders every stored report and lists the rows whose display changed', () => {
  const now = collect();
  mkdirSync(out, { recursive: true });
  if (process.env.E88_EVIDENCE === 'baseline') {
    writeFileSync(baselineFile, JSON.stringify(Object.fromEntries(Object.entries(now).map(([k, v]) => [k, v.shown])), null, 1) + '\n');
    console.log(`baseline written: ${Object.keys(now).length} reports -> ${baselineFile}`);
    return;
  }
  const before = JSON.parse(readFileSync(baselineFile, 'utf8')) as Record<string, ReportShown>;
  expect(Object.keys(now).sort()).toEqual(Object.keys(before).sort());
  const lines: string[] = [];
  const changed: Record<string, unknown>[] = [];
  const identical: string[] = [], differing: string[] = [];
  let totalBefore: RowShown[] = [], totalAfter: RowShown[] = [];
  for (const [label] of sets) {
    const keys = Object.keys(now).filter(k => now[k].set === label);
    if (!keys.length) { lines.push(`== ${label}: missing`); continue; }
    const b = keys.flatMap(k => before[k].rows), a = keys.flatMap(k => now[k].shown.rows);
    totalBefore = totalBefore.concat(b); totalAfter = totalAfter.concat(a);
    lines.push(`== ${label}: ${keys.length} reports, ${a.length} rows`, `   before: ${counts(b)}`, `   after : ${counts(a)}`);
  }
  lines.push(`== all: ${Object.keys(now).length} reports, ${totalAfter.length} rows`, `   before: ${counts(totalBefore)}`, `   after : ${counts(totalAfter)}`, '', 'changed rows:');
  for (const [key, { path, shown: after, review }] of Object.entries(now)) {
    const prev = before[key];
    const same = prev.html === after.html && prev.markdown === after.markdown && prev.text === after.text && JSON.stringify(prev.rows) === JSON.stringify(after.rows);
    (same ? identical : differing).push(key);
    review.clauses.forEach((clause: Clause, i) => {
      const p = prev.rows[i], n = after.rows[i];
      if (JSON.stringify(p) === JSON.stringify(n)) return;
      const requests = (clause.sourceAssessment?.additionalRequirements ?? []).filter(r => r.implementation === 'contradicts');
      const where = (ids: string[]) => ids.map(id => review.references.find(r => r.id === id)).filter(Boolean).map(r => `${r!.path}:${r!.startLine}-${r!.endLine} (${r!.side})`);
      lines.push(`  ${key} r${i + 1}: ${p.label} -> ${n.label} | ${requests.map(r => clip(r.text)).join(' / ')}`);
      changed.push({
        key, row: i + 1, before: { state: p.state, label: p.label, notes: p.notes, feedback: p.feedback }, after: { state: n.state, label: n.label, notes: n.notes, feedback: n.feedback },
        reportPath: path, storedImplementation: clause.implementation,
        requests: requests.map(r => ({ text: r.text, evidence: where(r.evidenceRefs) })),
        // The stored requirement carries no sentence of its own; these are the row's stored reader notes, shown in the opened row.
        explanation: { storedOnRequirement: null, rowNotes: (clause.readerRow?.notes ?? []).map(note => note.text), changeDescriptions: clause.changeDescriptions.map(d => d.text) }
      });
    });
  }
  lines.push('', `reports byte-identical (screen HTML, Markdown, text, row labels/notes/feedback): ${identical.length}; differing: ${differing.length}`, ...differing.map(k => '  ' + k));
  writeFileSync(join(out, 'changed-rows.json'), JSON.stringify({ generatedBy: 'src/lib/e88-request-conflict-evidence.test.tsx', locale: { ko: reportCopy('ko').fit.contradicts, en: reportCopy('en').fit.contradicts }, rows: changed }, null, 1) + '\n');
  lines.push(`changed rows: ${changed.length} -> ${join(out, 'changed-rows.json')}`);
  writeFileSync(join(out, 'evidence-run.txt'), lines.join('\n') + '\n');
  console.log(lines.join('\n'));
});
