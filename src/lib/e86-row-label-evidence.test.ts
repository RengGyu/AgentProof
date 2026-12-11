import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { it } from 'vitest';
import { purposeDisplayedFit, purposeVerdictState } from './shared-report-copy';
import { sourceFitImplementation } from './purpose-source-assessment';
import type { PurposeReview } from './purpose-contract';

/**
 * E86 S1 evidence run (no model calls; read-only inputs outside the repo). Prints, per set, the rows by displayed verdict
 * before and after the new row rule and the core_supported rows that were not promoted, with the blocking signal.
 * Run: E86_EVIDENCE=1 npx vitest run src/lib/e86-row-label-evidence.test.ts
 */
type Clause = PurposeReview['clauses'][number];
const root = join(homedir(), '.codex/artifacts');
const sets: [string, string, RegExp][] = [
  ['sealed holdout run', join(root, 'agentproof-e85-holdout-run/run'), /^h-\d+\.report\.json$/],
  ['practice s10-a', join(root, 'agentproof-e85-measurement/s10-a'), /^a-\d+\.report\.json$/],
  ['practice s10-b', join(root, 'agentproof-e85-measurement/s10-b'), /^b-\d+\.report\.json$/],
  ['practice s13-a', join(root, 'agentproof-e85-measurement/s13-a'), /^a-\d+\.report\.json$/],
  ['practice s13-b', join(root, 'agentproof-e85-measurement/s13-b'), /^b-\d+\.report\.json$/]
];
const names = ['fit', 'core-open', 'unknown', 'conflict'] as const;
type Name = (typeof names)[number];
/** The display before E86 (cf9e691d..E85): stored fit as is; a confirmed core stayed the weaker core label. */
const before = (c: Clause): Name => {
  const hasInterpretation = c.changeDescriptions.length > 0 || c.testDescriptions.length > 0;
  if (c.sourceConflicts?.length || !hasInterpretation) return 'unknown';
  const implementation = sourceFitImplementation(c);
  return implementation === 'supports' ? 'fit' : implementation === 'contradicts' ? 'conflict' : c.claimFit ? 'core-open' : 'unknown';
};
const after = (c: Clause): Name => { const s = purposeVerdictState(c); return s === 'fit' ? 'fit' : s === 'core' ? 'core-open' : s === 'conflict' ? 'conflict' : 'unknown'; };

it.skipIf(!process.env.E86_EVIDENCE)('prints the E86 S1 evidence for the stored sealed and practice reports', () => {
  const out: string[] = [];
  for (const [label, dir, pattern] of sets) {
    if (!existsSync(dir)) { out.push(`${label}: missing ${dir}`); continue; }
    const files = readdirSync(dir).filter(f => pattern.test(f)).sort();
    const b = Object.fromEntries(names.map(n => [n, 0])) as Record<Name, number>, a = { ...b };
    const kept: string[] = [];
    let promoted = 0, rows = 0;
    for (const file of files) {
      const review = JSON.parse(readFileSync(join(dir, file), 'utf8')).purposeReview as PurposeReview | undefined;
      review?.clauses.forEach((clause, i) => {
        rows++; b[before(clause)]++; a[after(clause)]++;
        if (clause.claimFit?.status === 'core_supported' && clause.implementation === 'unknown') {
          const shown = purposeDisplayedFit(clause);
          if (shown.promoted) promoted++; else kept.push(`  ${file.replace('.report.json', '')} r${i + 1}: ${shown.blockers.join(', ') || 'no interpretation'}`);
        }
      });
    }
    out.push('', `== ${label}: ${files.length} reports, ${rows} rows`, 'before: ' + names.map(n => `${n} ${b[n]}`).join(', '), 'after : ' + names.map(n => `${n} ${a[n]}`).join(', '),
      `core_supported rows promoted: ${promoted}; not promoted: ${kept.length}`, ...kept);
  }
  // The two sealed rows the design names must not read as fit.
  for (const h of ['h-09', 'h-14']) {
    const file = join(sets[0][1], `${h}.report.json`);
    if (existsSync(file)) out.push('', `${h} r1 displays as: ${after(JSON.parse(readFileSync(file, 'utf8')).purposeReview.clauses[0])}`);
  }
  console.log(out.join('\n'));
});
