import {getPurposeDiffIndex} from './purpose-github';
import type {PurposeEvidence} from './purpose-contract';
import type {PullRequestInput} from './types';

export type PurposeChangeStatus = 'added' | 'modified' | 'unmodified';
/**
 * A diff fact about each acquired interval, never a claim about behavior. It exists only where the file's whole
 * diff is known against the verified comparison base: every hunk complete and its line counts equal to GitHub's own,
 * or the file is absent from a changed-file list the collector proved complete. Anything else has no status.
 */
export function purposeChangeStatuses(input: PullRequestInput, evidence: readonly PurposeEvidence[]): Map<string, PurposeChangeStatus> {
  const index = getPurposeDiffIndex(input), comparison = index.comparison, statuses = new Map<string, PurposeChangeStatus>();
  if (!comparison) return statuses;
  // The collector's own proof that the changed-file list is whole for this head (the same test path-absence criteria use).
  const provenance = input.sourceProvenance, inventory = provenance?.changedFileInventory;
  const inventoryComplete = provenance?.origin === 'github_snapshot' && provenance.headSha === comparison.headSha && inventory?.version === 1 &&
    inventory.completeness === 'complete' && inventory.headSha === comparison.headSha && !input.changedFiles.some(f => f.status === 'renamed' && !f.previousPath);
  for (const e of evidence) {
    if (e.revision !== (e.side === 'head' ? comparison.headSha : comparison.diffBaseSha) || e.completeness !== 'complete_interval') continue;
    const named = (f: {path: string; previousPath?: string}) => (e.side === 'head' ? f.path : f.previousPath ?? f.path) === e.path;
    const files = index.files.filter(named), changes = input.changedFiles.filter(named);
    // A file absent from a proven-complete changed-file list (under either of a rename's paths) is the same text on both revisions.
    if (inventoryComplete && ![...index.files, ...input.changedFiles].some(f => f.path === e.path || f.previousPath === e.path)) { statuses.set(e.id, 'unmodified'); continue; }
    if (files.length !== 1 || changes.length !== 1 || files[0].state !== 'provided') continue;
    const change = changes[0], hunks = index.hunks.filter(named);
    const signed = (sign: string) => hunks.reduce((n, h) => n + h.patch.split('\n').slice(1).filter(l => l.startsWith(sign)).length, 0);
    if (!hunks.length || hunks.some(h => !h.complete) || signed('+') !== change.additions || signed('-') !== change.deletions) continue;
    // A range-less side marks a position between lines, so the interval around it cannot be called untouched.
    const ranges = hunks.map(h => e.side === 'head' ? h.after : h.before);
    if (ranges.some(r => !r) && change.status !== 'added' && change.status !== 'removed') continue;
    const overlapping = hunks.filter((_, i) => ranges[i] && e.startLine <= ranges[i]!.endLine && e.endLine >= ranges[i]!.startLine);
    if (!overlapping.length) { statuses.set(e.id, 'unmodified'); continue; }
    const addedLines = new Set<number>();
    if (e.side === 'head') for (const h of overlapping) {
      let line = h.after!.startLine;
      for (const text of h.patch.split('\n').slice(1)) {
        if (text.startsWith('+')) addedLines.add(line++);
        else if (text.startsWith(' ')) line++;
      }
    }
    const whole = e.side === 'head' && Array.from({length: e.endLine - e.startLine + 1}, (_, i) => e.startLine + i).every(n => addedLines.has(n));
    statuses.set(e.id, whole ? 'added' : 'modified');
  }
  return statuses;
}
