import type {PurposeCoverage, PurposeEvidence, PurposeUnreadChange} from './purpose-contract';
import type {PurposeDiffHunk} from './purpose-github';
import {isPurposeImplementationPath} from './purpose-file-role';
import {redactSecrets} from './redact';
import {safePurposeReviewPath} from './purpose-summary';

type Index = {comparison?: {headSha: string; diffBaseSha: string}; hunks: PurposeDiffHunk[]};
type Acquired = Pick<PurposeEvidence, 'path' | 'side' | 'revision' | 'startLine' | 'endLine'>;
/** File-level reading coverage, not completeness or source fit. Raw downloads never enter this boundary. */
export function deriveUnreadChanges(files: readonly {path: string}[], index: Index, headSha: string, baseSha: string,
    collection: PurposeCoverage['collection'], evidence: readonly Acquired[] = []): PurposeUnreadChange[] {
    const acquired: Acquired[] = [...evidence, ...(collection?.changedPaths ?? []).filter(p => p.state === 'acquired')
        .flatMap(p => p.ranges.map(r => ({path: p.path, side: p.side, revision: p.revision, ...r})))];
    const matched = index.comparison?.headSha === headSha && index.comparison.diffBaseSha === baseSha;
    return [...new Set(files.map(f => f.path))].filter(isPurposeImplementationPath).sort().flatMap(path => {
        const hunks = index.hunks.filter(h => h.path === path);
        const read = hunks.some(h => acquired.some(e => {
            const range = e.side === 'head' ? h.after : matched ? h.before : null;
            return e.path === (e.side === 'head' ? path : h.previousPath) && e.revision === (e.side === 'head' ? headSha : baseSha)
                && range !== null && e.startLine <= range.endLine && e.endLine >= range.startLine;
        }));
        if (read) return [];
        const safePath = redactSecrets(path);
        if (!safePurposeReviewPath(safePath)) throw new Error('purpose_unread_change_path');
        return [{path: safePath, source: 'diff_and_source_collection' as const, reason: 'no_acquired_hunk_overlap' as const, confidence: 'high' as const,
            hunks: hunks.map(h => {
                // Header context is navigation metadata, never source evidence or a model-generated symbol.
                const context = redactSecrets(h.patch.split('\n', 1)[0].replace(/^@@.*?@@/, '').trim()).replace(/[\u0000-\u001f\u007f]/g, ' ').slice(0, 600).trim();
                return {id: h.id, before: h.before, after: h.after, ...(context ? {context} : {})};
            })}];
    });
}
