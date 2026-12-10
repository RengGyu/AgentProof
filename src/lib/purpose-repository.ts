import {sourceFileLines} from './source-file-lines';
import {isPurposeImplementationPath} from './purpose-file-role';
import {checkPurposeDeadline, purposeDeadline} from './purpose-timeout';
import {startPurposeSourceTiming, type PurposeSourceReason, type PurposeSourceTimingSink} from './purpose-source-timing';
import {analysisDiagnostic,analysisHash} from './analysis-diagnostics';
import ts from 'typescript';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { safePurposePath } from './purpose-evidence';
import { getPurposeDiffIndex, type PurposeDiffHunk } from './purpose-github';
import { hasMatchingPrivateReadGuards } from './purpose-repository-github';
import { redactSecretsPreservingLines, redactSourceSecretsPreservingLines } from './redact';
import { purposeHash, purposeContentHash, type PurposeEvidence, type PurposeCoverage, type PurposeReadRequest } from './purpose-contract';
import type { PullRequestInput } from './types';
export interface RepositoryEntry {
    path: string;
    blobSha: string;
    mode: '100644' | '100755';
    size: number;
}
export interface RepositoryManifest {
    repository: string;
    revision: string;
    treeSha: string;
    complete: boolean;
    entries: RepositoryEntry[];
    /** Scoped listings only: requested paths whose entry exists but cannot be read as source. */
    unavailable?: Array<{path: string; reason: string}>;
}
export interface PurposeRepositoryBackend {
    onSourceTiming?: PurposeSourceTimingSink;
    /** With `paths`, only those paths are resolved and completeness describes them alone. */
    manifest(side: 'head' | 'base', revision: string, signal: AbortSignal, paths?: readonly string[]): Promise<RepositoryManifest>;
    readFailureReason?(entry: RepositoryEntry, revision: string): string | undefined;
    readBlob(entry: RepositoryEntry, revision: string, endLine: number, signal: AbortSignal, budget?: { reserveRetry: () => boolean }): Promise<{
        path: string;
        revision: string;
        blobSha: string;
        /** A partial blob contains complete lines joined without a final terminator. */
        content: string;
        complete: boolean;
        bytesRead: number;
    } | null>;
}
export interface LocateAction {
    kind: 'browse' | 'inspect' | 'definition' | 'references' | 'searchText';
    targetId: string;
    view: 'none' | 'source' | 'outline' | 'diff';
    startLine: number;
    endLine: number;
    cursor: number;
    literal: string;
    clauseId: string;
    question?: string;
    knownRefs?: string[];
    reportImpact?: string;
}
/** Opt-in final reporter tools. No paths, revisions or directory targets are accepted. */
export type DirectSourceAction =
    | {kind:'inspect';targetId:string;startLine:number;endLine:number}
    | {kind:'searchText';targetId:string;literal:string}
    | {kind:'definition';targetId:string};
type File = RepositoryEntry & {
    id: string;
    side: 'head' | 'base';
    revision: string;
};
type Directory = {
    id: string;
    path: string;
    side: 'head' | 'base';
};
type Loaded = {
    file: File;
    rawLines: string[];
    lines: string[];
    content: string;
    complete: boolean;
    source?: ts.SourceFile;
};
type Occurrence = {
    id: string;
    fileId: string;
    name: string;
    position: number;
    startLine: number;
    endLine: number;
    declaration: boolean;
};
const js = (p: string) => /\.[cm]?[jt]sx?$/.test(p);
// Navigation category only; neither a relevance judgment nor a test-execution claim.
const hunkChangedLines = (h: PurposeDiffHunk) => h.patch.split('\n').slice(1).filter(line => line.startsWith('+') || line.startsWith('-')).length;
const gitHash = (s: string) => createHash('sha1').update('blob ' + Buffer.byteLength(s) + '\0').update(s).digest('hex');
const ordered = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;
/** Authorized request-local source store. No disk reads, plugins, installs, emit or repository execution. */
export async function createPurposeRepository(input: PullRequestInput, backend: PurposeRepositoryBackend, options: {
    signal: AbortSignal;
    maxReads?: number;
    /** The diff-first flow opens changed files only; other flows still browse the whole repository. */
    manifestScope?: 'changed_paths';
    authorizePrivate?: (signal?: AbortSignal) => Promise<boolean>;
}) {
    if (input.repositoryPrivate !== false && (input.repositoryPrivate !== true || !options.authorizePrivate))
        throw new Error('purpose_private_consent_required');
    const authorize = async (active=options.signal) => {active.throwIfAborted();if(input.repositoryPrivate===true&&!await options.authorizePrivate!(active))throw new Error('purpose_private_consent_required');active.throwIfAborted();};
    const match = /^https:\/\/github\.com\/([\w.-]+)\/([\w.-]+)\/pull\/\d+$/.exec(input.url ?? '');
    if (!match || input.sourceProvenance?.origin !== 'github_snapshot')
        throw new Error('localization_manifest_invalid');
    const diffFirst = getPurposeDiffIndex(input).files.length > 0;
    const comparison = getPurposeDiffIndex(input).comparison;
    if (comparison && (comparison.headSha !== input.sourceProvenance.headSha || comparison.baseRefSha !== input.sourceProvenance.baseSha)) throw new Error('localization_diff_snapshot_invalid');
    const repository = match[1] + '/' + match[2], signal = options.signal;
    const manifests = new Map<'head' | 'base', RepositoryManifest>(), files = new Map<string, File>(), directories = new Map<string, Directory>(), exposed = new Set<string>(), loaded = new Map<string, Loaded>(), cache = new Map<string, Promise<Loaded | null>>(), occurrences = new Map<string, Occurrence>();
    const candidates: PurposeEvidence[] = [], limitations: string[] = [];
    const accessFailures: Array<{path: string; side: 'head' | 'base'; revision: string; reason: string}> = [];
    const readStops = new Map<string, string>();
    let sourceVersion = 0;
    let attempts = 0, bytes = 0, disposed = false;
    const services = new Map<'head' | 'base', {
        version: number;
        service: ts.LanguageService;
    }>();
    const maxReads = Math.min(24, Math.max(0, options.maxReads ?? 24));
    const guard = () => { signal.throwIfAborted(); if (disposed)
        throw new Error('localization_disposed'); };
    const limit = (s: string) => { if (!limitations.includes(s))
        limitations.push(s); };
    function sourceChecks<T>(operation: 'manifest_checks' | 'blob_checks', work: (timing: ReturnType<typeof startPurposeSourceTiming>) => T) {
        const timing = startPurposeSourceTiming(operation, null, backend.onSourceTiming);
        let reason: PurposeSourceReason | null = null;
        try { return work(timing); }
        catch (error) {
            reason = error instanceof Error && ['localization_manifest_invalid', 'localization_blob_invalid'].includes(error.message) ? 'integrity' : 'unknown';
            throw error;
        } finally { timing.finish(null, reason); }
    }
    const changedLineCounts = new Map<string, number>();
    for (const h of getPurposeDiffIndex(input).hunks) changedLineCounts.set(h.path, (changedLineCounts.get(h.path) ?? 0) + hunkChangedLines(h));
    // Larger changes first, so a request budget always leaves out the smallest ones.
    const rankedChanges = [...input.changedFiles].sort((a, b) => (changedLineCounts.get(b.path) ?? 0) - (changedLineCounts.get(a.path) ?? 0) || ordered(a.path, b.path));
    for (const side of ['head', 'base'] as const) {
        guard();
        const revision = side === 'head' ? input.sourceProvenance.headSha : getPurposeDiffIndex(input).comparison?.diffBaseSha ?? input.sourceProvenance.baseSha;
        if (!revision || !/^[a-f0-9]{40}$/.test(revision))
            throw new Error('localization_manifest_invalid');
        const manifest=backend.manifest;
        const backendGuardsManifest=hasMatchingPrivateReadGuards(backend,input,options.authorizePrivate,'manifest');
        if (!backendGuardsManifest) await authorize();
        const paths = options.manifestScope === 'changed_paths' ? [...new Set(rankedChanges.map(c => side === 'head' ? c.path : c.previousPath ?? c.path))] : undefined;
        const listed = await manifest.call(backend,side,revision,signal,paths);
        const wanted = paths && new Set(paths);
        const m = wanted ? {...listed, entries: listed.entries.filter(e => wanted.has(e.path))} : listed;
        if (!backendGuardsManifest) await authorize();
        guard();
        sourceChecks('manifest_checks', timing => {
            timing.sync('checksMs', () => {
                if (m.repository !== repository || m.revision !== revision || !/^[a-f0-9]{40}$/.test(m.treeSha) || typeof m.complete !== 'boolean' || !Array.isArray(m.entries) || m.entries.length > 20000 || new Set(m.entries.map(e => e.path)).size !== m.entries.length || m.entries.some(e => !safePurposePath(e.path) || !/^[a-f0-9]{40}$/.test(e.blobSha) || !['100644', '100755'].includes(e.mode) || !Number.isSafeInteger(e.size) || e.size < 0))
                    throw new Error('localization_manifest_invalid');
            });
            timing.sync('localProcessingMs', () => {
                manifests.set(side, m);
                if (!m.complete)
                    limit('localization_partial');
                for (const u of m.unavailable ?? []) if (wanted?.has(u.path)) accessFailures.push({path: u.path, side, revision, reason: u.reason});
                for (const e of m.entries) {
                    const f = { ...e, side, revision, id: 'lf_' + purposeHash([repository, revision, e.path, e.blobSha]).slice(0, 24) };
                    files.set(f.id, f);
                }
                const paths = new Set(['']);
                for (const e of m.entries) {
                    let p = path.posix.dirname(e.path);
                    while (p !== '.') {
                        paths.add(p);
                        p = path.posix.dirname(p);
                    }
                }
                for (const p of paths) {
                    const d = { id: 'ld_' + purposeHash([repository, revision, p]).slice(0, 24), path: p, side };
                    directories.set(d.id, d);
                    if (!p)
                        exposed.add(d.id);
                }
            });
        });
    }
    const baseChanges = new Map<string, number>();
    for (const h of getPurposeDiffIndex(input).hunks) baseChanges.set(h.previousPath, (baseChanges.get(h.previousPath) ?? 0) + hunkChangedLines(h));
    const changedCandidates = [...files.values()].filter(f => input.changedFiles.some(x => (f.side === 'head' ? x.path : (x.previousPath ?? x.path)) === f.path))
        .sort((a, b) => Number(b.side === 'head') - Number(a.side === 'head') || (a.side === 'base' ? (baseChanges.get(b.path) ?? 0) - (baseChanges.get(a.path) ?? 0) : 0) || ordered(a.path, b.path));
    // Over the limit, whole files are offered: head and base together, larger changes first.
    const offered = new Set<string>();
    for (const c of changedCandidates.length > 40 ? rankedChanges : []) {
        const pair = changedCandidates.filter(f => f.path === (f.side === 'head' ? c.path : c.previousPath ?? c.path) && !offered.has(f.id));
        if (offered.size + pair.length <= 40) pair.forEach(f => offered.add(f.id));
    }
    const changed = changedCandidates.length > 40 ? changedCandidates.filter(f => offered.has(f.id)) : changedCandidates;
    if (changedCandidates.length > changed.length) {
        limit('localization_metadata_budget');
        for (const f of changedCandidates) if (!offered.has(f.id)) readStops.set(f.id, 'localization_metadata_budget');
    }
    changed.forEach(f => exposed.add(f.id));
    const changedDirectories = [...directories.values()].filter(d => changed.some(f => f.side === d.side && (path.posix.dirname(f.path) === '.' ? '' : path.posix.dirname(f.path)) === d.path));
    changedDirectories.forEach(d => exposed.add(d.id));
    async function load(f: File, endLine: number, active=signal): Promise<Loaded | null> {
        active.throwIfAborted();
        guard();
        const readBlob=backend.readBlob;
        const backendGuardsPrivateBlobs=hasMatchingPrivateReadGuards(backend,input,options.authorizePrivate,'readBlob');
        // Cached content has no backend boundary; fresh, matching GitHub reads own both guards.
        if (!backendGuardsPrivateBlobs || cache.has(f.id)) await authorize(active);
        if (cache.has(f.id)) {
            const previous = await cache.get(f.id)!;
            await authorize(active);
            if (!previous || previous.complete || previous.lines.length >= endLine) {analysisDiagnostic('cache','reused',()=>({hashes:{path:analysisHash(f.path),head:analysisHash(f.revision)},counts:{cacheHits:1,endLine},reason:previous?.complete?'complete':'partial'}));return previous;}
            // A cached prefix is not the complete blob. A wider explicit request spends another read.
            cache.delete(f.id);
        }
        if (attempts >= maxReads) {
            limit('localization_read_budget');
            readStops.set(f.id, 'localization_read_budget');
            return null;
        }
        if (bytes + Math.min(f.size, f.size > 262144 ? 2097152 : 262144) > 4194304) {
            limit('localization_source_budget');
            readStops.set(f.id, 'localization_source_budget');
            return null;
        }
        attempts++;
        const promise = (async () => {
            const readDeadline=purposeDeadline(8000,'source_read_deadline',active);
            let blob;
            try {
                blob = await readBlob.call(backend, f, f.revision, endLine, readDeadline.signal, {
                    reserveRetry: () => {
                        checkPurposeDeadline(readDeadline.signal);
                        if (attempts >= maxReads) return false;
                        attempts++;
                        return true;
                    },
                });
            } finally { readDeadline.dispose(); }
            active.throwIfAborted();
            if (!backendGuardsPrivateBlobs || !blob) await authorize(active);
            guard();
            if (!blob) {
                const reason = backend.readFailureReason?.(f, f.revision) ?? 'source_unavailable';
                readStops.set(f.id, reason);
                if (reason === 'large_file_budget' || reason === 'source_byte_budget') limit('localization_source_budget');
                else {
                    limit('localization_partial');
                    accessFailures.push({path: f.path, side: f.side, revision: f.revision, reason});
                }
                return null;
            }
            return sourceChecks('blob_checks', timing => {
                const withinBudget = timing.sync('checksMs', () => {
                    if (!Number.isSafeInteger(blob.bytesRead) || blob.bytesRead < Buffer.byteLength(blob.content) || blob.bytesRead > 2097152)
                        throw new Error('localization_blob_invalid');
                    bytes += blob.bytesRead;
                    if (bytes > 4194304) {
                        limit('localization_source_budget');
                        return false;
                    }
                    if (blob.path !== f.path || blob.revision !== f.revision || blob.blobSha !== f.blobSha || typeof blob.complete !== 'boolean' || (blob.complete && (Buffer.byteLength(blob.content) !== f.size || gitHash(blob.content) !== f.blobSha)))
                        throw new Error('localization_blob_invalid');
                    return true;
                });
                if (!withinBudget) return null;
                return timing.sync('localProcessingMs', () => {
                    const raw = blob.content.replace(/\r\n?/g, '\n');
                    if ([...raw.matchAll(/-----BEGIN [A-Z ]*PRIVATE KEY-----/g)].length !== [...raw.matchAll(/-----END [A-Z ]*PRIVATE KEY-----/g)].length) {
                        limit('localization_partial');
                        readStops.set(f.id, 'source_redaction_incomplete');
                        return null;
                    }
                    const content = redactSourceSecretsPreservingLines(raw, f.path);
                    const split = blob.complete ? sourceFileLines : (text: string) => text.split('\n');
                    const b: Loaded = { file: f, rawLines: split(raw), lines: split(content), content, complete: blob.complete };
                    readStops.delete(f.id);
                    loaded.set(f.id, b);
                    sourceVersion++;
                    return b;
                });
            });
        })();
        cache.set(f.id, promise);
        return promise;
    }
    function syntax(b: Loaded) {
        guard();
        if (!js(b.file.path) || !b.complete)
            return undefined;
        if (!b.source)
            b.source = ts.createSourceFile('/repo/' + b.file.path, b.content, ts.ScriptTarget.Latest, true);
        guard();
        return b.source;
    }
    const capabilities = (b?: Loaded) => ({ browse: 'manifest_only', search: 'literal_only', symbolBinding: b && js(b.file.path) && b.complete ? 'loaded_relative_js_ts' : 'unsupported', projectCompleteness: 'loaded_subset_only', parserDeadline: 'cooperative_only', execution: 'never' });
    function symbols(b: Loaded) {
        const s = syntax(b);
        if (!s)
            return [];
        const out: Occurrence[] = [];
        function walk(n: ts.Node) {
            if (out.length >= 128)
                return;
            if (ts.isIdentifier(n)) {
                const pos = n.getStart(s), start = s!.getLineAndCharacterOfPosition(pos).line + 1, end = s!.getLineAndCharacterOfPosition(n.getEnd()).line + 1;
                const parent = n.parent as ts.Node & {
                    name?: ts.Node;
                };
                const o = { id: 'lo_' + purposeHash([b.file.id, pos, n.getText(s)]).slice(0, 24), fileId: b.file.id, name: n.getText(s), position: pos, startLine: start, endLine: end, declaration: parent.name === n && !ts.isPropertyAccessExpression(parent) };
                occurrences.set(o.id, o);
                exposed.add(o.id);
                out.push(o);
            }
            ts.forEachChild(n, walk);
        }
        walk(s);
        guard();
        return out;
    }
    function materialize(b: Loaded, start: number, end: number, clauseId: string, expand = false, maxEvidenceBytes?: number) {
        guard();
        const lines = b.lines;
        if (start < 1 || end < start || start > lines.length || end > lines.length && !b.complete)
            return null;
        end = Math.min(end, lines.length);
        let completeness: 'full_unit' | 'window_only' | 'split_unit' = 'window_only';
        const s = expand ? syntax(b) : undefined;
        if (s) {
            let unit: ts.Node | undefined;
            const position = lines.slice(0, start - 1).join('\n').length + (start > 1 ? 1 : 0);
            function find(n: ts.Node) { if (n.getStart(s) <= position && n.getEnd() >= position) {
                if (ts.isFunctionDeclaration(n) || ts.isMethodDeclaration(n) || ts.isClassDeclaration(n) || ts.isVariableStatement(n) || ts.isExpressionStatement(n) || ts.isIfStatement(n))
                    unit = n;
                ts.forEachChild(n, find);
            } }
            find(s);
            if (unit) {
                const a = s.getLineAndCharacterOfPosition(unit.getStart(s)).line + 1, z = s.getLineAndCharacterOfPosition(unit.getEnd()).line + 1;
                // Expansion may add context but must never remove any requested source line.
                const expandedStart = Math.min(start, a), expandedEnd = Math.min(lines.length, Math.max(end, z));
                if (expandedEnd - expandedStart < 80 && Buffer.byteLength(lines.slice(expandedStart - 1, expandedEnd).join('\n')) <= 8000) {
                    start = expandedStart;
                    end = expandedEnd;
                    completeness = start === a && end === z ? 'full_unit' : 'window_only';
                }
                else {
                    end = Math.min(lines.length, start + 79);
                    completeness = 'split_unit';
                }
            }
        }
        if (!diffFirst && end - start >= 80)
            end = start + 79;
        if (maxEvidenceBytes !== undefined) {
            // Seed only whole lines that fit its share, including provenance/JSON overhead.
            const fits = (last: number) => Buffer.byteLength(JSON.stringify({id: 'pe_' + '0'.repeat(24), repositoryHash: purposeHash(input.url), path: b.file.path, side: b.file.side, revision: b.file.revision, startLine: start, endLine: last, rawHash: '0'.repeat(64), contentHash: '0'.repeat(64), content: lines.slice(start - 1, last).join('\n'), completeness: 'complete_interval', collection: 'exact_blob', clauseIds: [clauseId]})) <= maxEvidenceBytes;
            if (!fits(end)) {
                let low = start - 1, high = end;
                while (low < high) { const middle = Math.ceil((low + high) / 2); if (fits(middle)) low = middle; else high = middle - 1; }
                limit('localization_packet_budget'); readStops.set(b.file.id, 'localization_packet_budget');
                if (low < start) return null;
                end = low; completeness = 'split_unit';
            }
        }
        const content = lines.slice(start - 1, end).join('\n');
        if (!diffFirst && Buffer.byteLength(content) > 8000) {
            limit('localization_packet_budget');
            return null;
        }
        const rawHash = purposeContentHash(b.rawLines.slice(start - 1, end).join('\n')), contentHash = purposeContentHash(content);
        const id = 'pe_' + purposeHash([input.url, b.file.path, b.file.revision, b.file.side, start, end, rawHash, contentHash]).slice(0, 24);
        let e = candidates.find(x => x.id === id);
        if (!e) {
            if (candidates.length >= 96) {
                limit('localization_packet_budget');
                return null;
            }
            e = { id, repositoryHash: purposeHash(input.url), path: b.file.path, side: b.file.side, revision: b.file.revision, startLine: start, endLine: end, rawHash, contentHash, content, completeness: 'complete_interval', collection: 'exact_blob', clauseIds: [clauseId] };
            candidates.push(e);
        }
        else if (!e.clauseIds.includes(clauseId))
            e.clauseIds.push(clauseId);
        exposed.add(e.id);
        return { evidence: e, unitCompleteness: completeness };
    }
    function service(side: 'head' | 'base') {
        const old = services.get(side);
        if (old?.version === sourceVersion)
            return old.service;
        old?.service.dispose();
        const sources = new Map([...loaded.values()].filter(b => b.file.side === side && b.complete && js(b.file.path)).map(b => ['/repo/' + b.file.path, b.content]));
        const host: ts.LanguageServiceHost = { getCompilationSettings: () => ({ allowJs: true, checkJs: true, noEmit: true, noLib: true, module: ts.ModuleKind.CommonJS, moduleResolution: ts.ModuleResolutionKind.Node10, target: ts.ScriptTarget.Latest }), getScriptFileNames: () => [...sources.keys()], getScriptVersion: () => '1', getScriptSnapshot: p => sources.has(p) ? ts.ScriptSnapshot.fromString(sources.get(p)!) : undefined, getCurrentDirectory: () => '/repo', getDefaultLibFileName: () => '/repo/__missing__.d.ts', fileExists: p => sources.has(p), readFile: p => sources.get(p), readDirectory: () => [], directoryExists: p => [...sources.keys()].some(f => f.startsWith(p + '/')), getDirectories: () => [], useCaseSensitiveFileNames: () => true };
        const svc = ts.createLanguageService(host, ts.createDocumentRegistry());
        services.set(side, { version: sourceVersion, service: svc });
        return svc;
    }
    function staticDefinitions(o: Occurrence) {
        const b = loaded.get(o.fileId);
        if (!b || !syntax(b))
            return [];
        const svc = service(b.file.side);
        try {
            if (svc.getSyntacticDiagnostics('/repo/' + b.file.path).length)
                return [];
            const defs = svc.getDefinitionAtPosition('/repo/' + b.file.path, o.position) ?? [];
            guard();
            return defs.filter(d => d.kind !== ts.ScriptElementKind.alias && !(d as ts.DefinitionInfo & {
                unverified?: boolean;
                failedAliasResolution?: boolean;
            }).unverified && !(d as ts.DefinitionInfo & {
                failedAliasResolution?: boolean;
            }).failedAliasResolution && loaded.size && [...loaded.values()].some(x => x.file.side === b.file.side && '/repo/' + x.file.path === d.fileName && x.complete)).map(d => { const target = [...loaded.values()].find(x => x.file.side === b.file.side && '/repo/' + x.file.path === d.fileName)!; const sf = syntax(target)!; const startLine = sf.getLineAndCharacterOfPosition(d.textSpan.start).line + 1; const found = symbols(target).find(x => x.position === d.textSpan.start); return { id: found?.id ?? target.file.id, path: target.file.path, startLine, endLine: sf.getLineAndCharacterOfPosition(d.textSpan.start + d.textSpan.length).line + 1, fileId: target.file.id }; });
        }
        finally {
            guard();
        }
    }
    function validateAction(a: LocateAction) { guard(); if (!a || !['browse', 'inspect', 'definition', 'references', 'searchText'].includes(a.kind) || !exposed.has(a.targetId) || !Number.isSafeInteger(a.cursor) || a.cursor < 0 || !Number.isSafeInteger(a.startLine) || !Number.isSafeInteger(a.endLine) || a.endLine > 1000000 || a.startLine > 1000000 || a.literal.length > 120)
        throw new Error('localization_tool_reference'); }
    async function execute(a: LocateAction, operationSignal=signal): Promise<any> {
        const active=AbortSignal.any([signal,operationSignal]);active.throwIfAborted();
        validateAction(a);
        const dir = directories.get(a.targetId), f = files.get(a.targetId), o = occurrences.get(a.targetId);
        if (a.kind === 'browse') {
            if (!dir)
                throw new Error('localization_tool_reference');
            const parent = (p: string) => path.posix.dirname(p) === '.' ? '' : path.posix.dirname(p);
            const items = [...directories.values()].filter(d => d.side === dir.side && d.id !== dir.id && parent(d.path) === dir.path).map(d => ({ ...d, kind: 'directory' })).concat([...files.values()].filter(x => x.side === dir.side && parent(x.path) === dir.path).map(x => ({ ...x, kind: 'file' })) as any).sort((x, y) => ordered(x.path, y.path));
            const page = items.slice(a.cursor, a.cursor + 32);
            page.forEach(x => exposed.add(x.id));
            return { items: page, nextCursor: a.cursor + page.length < items.length ? a.cursor + page.length : null, complete: manifests.get(dir.side)!.complete, filesAvailable: items.length, capabilities: capabilities() };
        }
        if (a.kind === 'inspect') {
            const target = f ?? (o ? files.get(o.fileId) : undefined);
            if (!target)
                throw new Error('localization_tool_reference');
            if (a.view === 'diff') {
                const changedFile = input.changedFiles.find(x => (target.side === 'head' ? x.path : x.previousPath ?? x.path) === target.path);
                return { path: target.path, revision: target.revision, patch: redactSecretsPreservingLines(changedFile?.patch ?? ''), completeness: 'legacy_patch_may_be_truncated', evidence: [], capabilities: capabilities() };
            }
            if (!['source', 'outline'].includes(a.view) || a.view === 'source' && (a.startLine < 1 || a.endLine < a.startLine || !diffFirst && a.endLine - a.startLine >= 80))
                throw new Error('localization_tool_reference');
            const b = await load(target, a.endLine || 80,active);
            if (!b)
                return { evidence: [], resolution: 'source_unavailable', reason: readStops.get(target.id) ?? 'source_unavailable', capabilities: capabilities() };
            if (a.view === 'outline')
                return { path: target.path, lineCount: b.complete ? b.lines.length : null, occurrences: symbols(b), complete: b.complete, evidence: [], capabilities: capabilities(b) };
            const selected = materialize(b, o?.startLine ?? a.startLine, o?.endLine ?? a.endLine, a.clauseId, Boolean(o));
            return { lineCount: b.complete ? b.lines.length : null, evidence: selected ? [selected.evidence] : [], unitCompleteness: selected?.unitCompleteness ?? 'range_unavailable', requested: {startLine: a.startLine, endLine: a.endLine}, returned: selected ? [{startLine: selected.evidence.startLine, endLine: selected.evidence.endLine}] : [], capabilities: capabilities(b) };
        }
        if (a.kind === 'definition') {
            if (!o)
                throw new Error('localization_tool_reference');
            const defs = staticDefinitions(o);
            defs.forEach(d => exposed.add(d.fileId));
            return { targets: defs, resolution: defs.length ? 'resolved_static' : js(files.get(o.fileId)!.path) ? 'unresolved' : 'unsupported', projectComplete: false, capabilities: capabilities(loaded.get(o.fileId)) };
        }
        if (a.kind === 'searchText' || a.kind === 'references') {
            // An occurrence never silently turns a local question into a repository-root scan.
            const occurrenceFile = o ? files.get(o.fileId)! : undefined;
            const occurrenceDirectory = occurrenceFile ? (path.posix.dirname(occurrenceFile.path) === '.' ? '' : path.posix.dirname(occurrenceFile.path)) : undefined;
            const scope = dir ?? (occurrenceFile ? [...directories.values()].find(d => d.side === occurrenceFile.side && d.path === (diffFirst ? occurrenceDirectory : '')) : undefined);
            if (!scope || a.kind === 'searchText' && !a.literal)
                throw new Error('localization_tool_reference');
            const localRootOccurrence = diffFirst && o && !scope.path;
            const available = [...files.values()].filter(x => x.side === scope.side && (localRootOccurrence ? x.id === o.fileId : !scope.path || x.path.startsWith(scope.path + '/'))).sort((x, y) => ordered(x.path, y.path)), scan = available.slice(a.cursor, a.cursor + 4), hits: any[] = [];
            for (const x of scan) {
                const b = await load(x, 80,active);
                if (!b)
                    continue;
                exposed.add(x.id);
                if (a.kind === 'searchText') {
                    const lines = b.lines;
                    for (let i = 0; i < lines.length && hits.length < 16; i++)
                        if (lines[i].includes(a.literal))
                            hits.push({ fileId: x.id, path: x.path, startLine: i + 1, endLine: i + 1, resolution: 'literal_only' });
                }
                else if (o && js(x.path)) {
                    for (const p of symbols(b)) {
                        if (p.name !== o.name)
                            continue;
                        const original = staticDefinitions(o), defs = staticDefinitions(p);
                        if (original.length && defs.some(d => original.some(t => t.fileId === d.fileId && t.startLine === d.startLine)))
                            hits.push({ ...p, resolution: 'resolved_static' });
                        if (hits.length >= 16)
                            break;
                    }
                }
            }
            guard();
            return { hits, scopeId: localRootOccurrence ? o.id : scope.id, scopePath: localRootOccurrence ? occurrenceFile!.path : scope.path, scopeSide: scope.side, filesAvailable: available.length, filesScanned: scan.length, nextCursor: a.cursor + scan.length < available.length ? a.cursor + scan.length : null, complete: manifests.get(scope.side)!.complete && available.length === scan.length && scan.every(x => loaded.get(x.id)?.complete), resolution: a.kind === 'searchText' ? 'literal_only' : o && js(files.get(o.fileId)!.path) ? 'loaded_subset_static' : 'unsupported', evidence: [], capabilities: capabilities(o ? loaded.get(o.fileId) : undefined) };
        }
        throw new Error('localization_tool_reference');
    }
    const packet: PurposeEvidence[] = [];
    function append(e: PurposeEvidence) {
        const i = packet.findIndex(x => x.id === e.id);
        const merged = i >= 0 ? { ...packet[i], clauseIds: [...new Set([...packet[i].clauseIds, ...e.clauseIds])] } : structuredClone(e);
        const next = i >= 0 ? packet.map((x, n) => n === i ? merged : x) : [...packet, merged];
        if (next.length > 16 || Buffer.byteLength(JSON.stringify(next)) > 48000) {
            limit('localization_packet_budget');
            return null;
        }
        if (i >= 0)
            packet[i] = merged;
        else
            packet.push(merged);
        return merged;
    }
    function select(ids: {
        id: string;
        clauseId: string;
    }[], keepAcquired = false) {
        const planned = new Map<string, PurposeEvidence>();
        for (const { id, clauseId } of ids) {
            const e = candidates.find(x => x.id === id);
            if (!e)
                throw new Error('localization_selection_reference');
            const old = planned.get(id);
            planned.set(id, { ...e, clauseIds: [...new Set([...(old?.clauseIds ?? []), clauseId])] });
        }
        packet.length = 0;
        for (const e of planned.values())
            append(e);
        if (keepAcquired) for (const candidate of candidates)
            if (!planned.has(candidate.id)) append(candidate);
        return packet;
    }
    function collectionFacts() {
        const changedPaths = input.changedFiles.flatMap(change => (['head', 'base'] as const).map(side => {
            const name = side === 'head' ? change.path : change.previousPath ?? change.path;
            const revision = (side === 'head' ? input.sourceProvenance!.headSha : getPurposeDiffIndex(input).comparison?.diffBaseSha ?? input.sourceProvenance!.baseSha)!;
            const ranges = candidates.filter(e => e.path === name && e.side === side).map(({startLine, endLine}) => ({startLine, endLine}));
            const state = ranges.length ? 'acquired' as const : accessFailures.some(f => f.path === name && f.side === side) ? 'unavailable' as const : 'unread' as const;
            return {path: name, side, revision, state, ranges};
        }));
        return {changedPaths, accessFailures: [...accessFailures], readStops: [...readStops].map(([id, reason]) => {const f = files.get(id)!; return {path: f.path, side: f.side, revision: f.revision, reason};})};
    }
    // Only the original changed files may issue one-hop links. Reading an imported
    // file never grants permission to follow its imports or scan its directory.
    function directTools() {
        guard();
        const offered = new Map(changed.map(f => [f.id, {...f, origin:'changed' as 'changed'|'relative_import'}]));
        const linked:{fromFileId:string;targetId:string}[] = [];
        const offeredOccurrences:Occurrence[] = [];
        for (const f of changed) {
            const b=loaded.get(f.id),s=b&&syntax(b);
            if (!s) continue;
            offeredOccurrences.push(...symbols(b!));
            if (!manifests.get(f.side)!.complete || service(f.side).getSyntacticDiagnostics('/repo/'+f.path).length) continue;
            for (const statement of s.statements) {
                if (!ts.isImportDeclaration(statement) || !ts.isStringLiteral(statement.moduleSpecifier)) continue;
                const specifier=statement.moduleSpecifier.text;
                if (!specifier.startsWith('./')&&!specifier.startsWith('../')) continue;
                const relative=path.posix.normalize(path.posix.join(path.posix.dirname(f.path),specifier));
                if (!safePurposePath(relative)) continue;
                const stem=relative.replace(/\.[cm]?jsx?$/, '');
                const names=new Set([relative,...['.ts','.tsx','.js','.jsx','.mts','.cts','.mjs','.cjs'].flatMap(ext=>[stem+ext,relative+'/index'+ext])]);
                const targets=[...files.values()].filter(x=>x.side===f.side&&names.has(x.path)&&js(x.path));
                // Ambiguous and dynamic/alias imports stay unresolved. No guessed binding.
                if (targets.length!==1) continue;
                const target=targets[0];
                if (!offered.has(target.id)) offered.set(target.id,{...target,origin:'relative_import'});
                linked.push({fromFileId:f.id,targetId:target.id});
            }
        }
        return {files:[...offered.values()],occurrences:offeredOccurrences,links:linked};
    }
    async function executeDirect(action:DirectSourceAction,clauseId:string,operationSignal:AbortSignal) {
        const active=AbortSignal.any([signal,operationSignal]);active.throwIfAborted();guard();
        const tools=directTools(),file=tools.files.find(f=>f.id===action.targetId),occurrence=tools.occurrences.find(o=>o.id===action.targetId);
        if (action.kind==='definition'?!occurrence:!file) throw new Error('localization_tool_reference');
        await authorize(active);
        if (action.kind==='searchText') {
            if (!action.literal||action.literal.length>120) throw new Error('localization_tool_reference');
            const b=await load(file!,1000000,active);
            active.throwIfAborted();
            if (!b) return {evidence:[],resolution:'source_unavailable',reason:readStops.get(file!.id)??'source_unavailable'};
            const hits=b.lines.flatMap((line,i)=>line.includes(action.literal)?[{fileId:file!.id,startLine:i+1,endLine:i+1}]:[]).slice(0,16);
            await authorize(active);
            return {evidence:[],resolution:'literal_only',hits,complete:b.complete};
        }
        if (action.kind==='definition') {
            const allowed=new Set([occurrence!.fileId,...tools.links.filter(l=>l.fromFileId===occurrence!.fileId).map(l=>l.targetId)]);
            const targets=staticDefinitions(occurrence!).filter(d=>allowed.has(d.fileId));
            await authorize(active);
            return {evidence:[],targets,resolution:targets.length?'resolved_static':'unresolved'};
        }
        if (!Number.isSafeInteger(action.startLine)||!Number.isSafeInteger(action.endLine)||action.startLine<1||action.endLine<action.startLine||action.endLine>1000000) throw new Error('localization_tool_reference');
        // Reuse the same cache, attempts, actual bytes and exact-blob materializer.
        exposed.add(file!.id);
        const result=await execute({kind:'inspect',view:'source',targetId:file!.id,startLine:action.startLine,endLine:action.endLine,cursor:0,literal:'',clauseId},active);
        await authorize(active);active.throwIfAborted();return result;
    }
    const collector = { evidence: packet, limitations, paths: () => [...files.values()].filter(f => f.side === 'head').map(f => f.path).slice(0, 200), metrics: () => ({ attempts, bytes }), read: async (req: PurposeReadRequest, maxEvidenceBytes?: number, active=signal) => { const f = [...files.values()].find(x => x.path === req.path && x.side === req.side); if (!f || !safePurposePath(req.path) || req.startLine < 1 || req.endLine < req.startLine || !diffFirst && req.endLine - req.startLine >= 80) {
            limit('read_rejected');
            return null;
        } exposed.add(f.id); const b = await load(f, req.endLine, active); const e = b ? materialize(b, req.startLine, req.endLine, req.clauseId, false, maxEvidenceBytes) : null; return e ? append(e.evidence) : null; }, search: (query: string, paths: string[]) => packet.filter(e => paths.includes(e.path) && query && query.length <= 120 && e.content.includes(query)).map(e => ({ path: e.path, side: e.side, startLine: e.startLine, endLine: e.endLine })) };
    /** E85 S7 (Claude route): the base side of each complete changed hunk (one that removes lines) that a selected head source
     * overlaps, read for that source's purpose member. Only within the room the packet has for every member association, so no
     * acquired source is evicted; a skipped pair adds no limitation. Unselected sources stay neutral, as with the unread-hunk seed. */
    async function seedSelectedHunkBases(selections: readonly {id: string; clauseId: string}[], clauseIds: readonly string[], active: AbortSignal) {
        const index = getPurposeDiffIndex(input), comparison = index.comparison, outcomes: PurposeCoverage['readOutcomes'] = [], done = new Set<string>();
        if (!comparison) return outcomes;
        for (const {id, clauseId} of selections) {
            const e = candidates.find(x => x.id === id);
            if (!e || e.side !== 'head' || e.revision !== comparison.headSha) continue;
            for (const h of index.hunks) {
                if (done.has(h.id) || h.path !== e.path || !h.complete || !h.after || !h.before || e.startLine > h.after.endLine || e.endLine < h.after.startLine
                    || !h.patch.split('\n').slice(1).some(line => line.startsWith('-'))) continue;
                done.add(h.id);
                const f = [...files.values()].find(x => x.side === 'base' && x.path === h.previousPath && x.revision === comparison.diffBaseSha), range = h.before;
                if (!f || candidates.some(x => x.side === 'base' && x.path === f.path && x.revision === f.revision && x.startLine <= range.startLine && x.endLine >= range.endLine)) continue;
                active.throwIfAborted(); guard();
                const remaining = 48000 - Buffer.byteLength(JSON.stringify(candidates.map(x => ({...x, clauseIds}))));
                const share = remaining - (Buffer.byteLength(JSON.stringify(clauseIds)) - Buffer.byteLength(JSON.stringify([clauseId]))) - 1;
                if (candidates.length >= 16 || share <= 0) return outcomes;
                const evidence = await collector.read({path: f.path, side: 'base', ...range, clauseId, reason: 'Base side of a selected changed hunk'}, share, active);
                outcomes.push({round: 0, kind: 'inspect', targetId: f.id, startLine: evidence?.startLine ?? range.startLine, endLine: evidence?.endLine ?? range.endLine, requested: range, returned: evidence ? [{startLine: evidence.startLine, endLine: evidence.endLine}] : [], evidenceRefs: evidence ? [evidence.id] : [], outcome: evidence ? 'available' : 'unavailable', ...(evidence ? {} : {reason: readStops.get(f.id) ?? 'source_unavailable'})});
            }
        }
        return outcomes;
    }
    async function seedUnreadChangedHunks(clauseIds: readonly string[], active: AbortSignal) {
        const clauseId = clauseIds[0], index = getPurposeDiffIndex(input);
        const hunks = index.hunks.map(hunk => ({hunk, changedLines: hunkChangedLines(hunk)}));
        const changes = index.files.filter(change => isPurposeImplementationPath(change.path)).map(change => {
            const fileHunks = hunks.filter(h => h.hunk.path === change.path && (h.hunk.after || index.comparison && h.hunk.before));
            return {...change, hunks: fileHunks, changedLines: fileHunks.reduce((sum, h) => sum + h.changedLines, 0)};
        });
        const readFile = (change: typeof changes[number]) => candidates.some(e => e.path === (e.side === 'head' ? change.path : change.previousPath));
        const covered = (h: PurposeDiffHunk) => {
            const side = h.after ? 'head' : 'base', name = h.after ? h.path : h.previousPath, range = (h.after ?? h.before)!;
            const revision = side === 'head' ? input.sourceProvenance!.headSha : index.comparison?.diffBaseSha ?? input.sourceProvenance!.baseSha;
            let next = range.startLine;
            for (const e of candidates.filter(e => e.path === name && e.side === side && e.revision === revision).sort((a, b) => a.startLine - b.startLine)) {
                if (e.startLine > next) break;
                next = Math.max(next, e.endLine + 1);
            }
            return next > range.endLine;
        };
        const outcomes: PurposeCoverage['readOutcomes'] = [], attempted = new Set<string>();
        const readTargets = async (targets: typeof hunks) => {
            for (let i = 0; i < targets.length; i++) {
                const {hunk} = targets[i];
                active.throwIfAborted(); guard();
                const side = hunk.after ? 'head' as const : 'base' as const;
                const f = [...files.values()].find(f => f.side === side && f.path === (side === 'head' ? hunk.path : hunk.previousPath));
                if (!f || covered(hunk)) continue;
                attempted.add(hunk.id);
                const slots = 16 - candidates.length;
                // Reserve possible clause-association growth without evicting any acquired read.
                const remaining = 48000 - Buffer.byteLength(JSON.stringify(candidates.map(e => ({...e, clauseIds}))));
                if (slots <= 0 || remaining <= 0) { limit('localization_packet_budget'); readStops.set(f.id, 'localization_packet_budget'); continue; }
                const associationGrowth = Buffer.byteLength(JSON.stringify(clauseIds)) - Buffer.byteLength(JSON.stringify([clauseId]));
                const share = Math.floor(remaining / Math.min(slots, targets.length - i)) - associationGrowth - 1;
                const range = (hunk.after ?? hunk.before)!;
                const evidence = await collector.read({path: f.path, side, ...range, clauseId, reason: 'Source hunk structural seed'}, share, active);
                const partial = evidence && (evidence.startLine > range.startLine || evidence.endLine < range.endLine);
                if (partial) { limit('localization_packet_budget'); readStops.set(f.id, 'localization_packet_budget'); }
                outcomes.push({round: 0, kind: 'inspect', targetId: f.id, startLine: evidence?.startLine ?? range.startLine, endLine: evidence?.endLine ?? range.endLine, requested: range, returned: evidence ? [{startLine: evidence.startLine, endLine: evidence.endLine}] : [], evidenceRefs: evidence ? [evidence.id] : [], outcome: evidence ? 'available' : 'unavailable', ...(!evidence || partial ? {reason: readStops.get(f.id) ?? 'source_unavailable'} : {})});
            }
        };
        // File breadth first. Stable hunk sorting preserves earlier ties.
        const unread = changes.filter(change => !readFile(change)).sort((a, b) => b.changedLines - a.changedLines || ordered(a.path, b.path));
        await readTargets(unread.flatMap(change => [...change.hunks].sort((a, b) => b.changedLines - a.changedLines).slice(0, 1)));
        // Then deepen already-read files. A clipped seed is not retried in the same pass.
        const uncovered = changes.filter(readFile).flatMap(change => change.hunks).filter(h => !attempted.has(h.hunk.id) && !covered(h.hunk))
            .sort((a, b) => b.changedLines - a.changedLines || ordered(a.hunk.path, b.hunk.path));
        await readTargets(uncovered);
        return outcomes;
    }
    /** E86 S2c (Claude route): one bounded read after judgment, for conditions left open. A path the listing does not hold is
     * resolved alone through the backend's scoped manifest at that side's revision (one listing per side and call) and is not
     * exposed to locate tools. Reads share locate's cache, read/byte budgets, exact-blob checks and materializer, at most 80
     * lines each. A symbol read starts at the symbol's first declaration-like line (else its first occurrence). Nothing here
     * adds a repository limitation, access failure or read stop. Returns one outcome per read, in order. */
    async function followupRead(reads: readonly {path: string; side: 'head' | 'base'; startLine: number; endLine: number; symbol?: string; clauseId: string}[], active: AbortSignal): Promise<Array<{evidence: PurposeEvidence} | {reason: string}>> {
        guard();
        const keptLimitations = [...limitations], keptFailures = accessFailures.length, keptStops = new Map(readStops);
        try {
            const revisionOf = (side: 'head' | 'base') => side === 'head' ? input.sourceProvenance!.headSha! : comparison?.diffBaseSha ?? input.sourceProvenance!.baseSha!;
            const fileOf = (side: 'head' | 'base', name: string) => [...files.values()].find(f => f.side === side && f.path === name && f.revision === revisionOf(side));
            const missing = new Map<string, string>();
            // A source failure (a GitHub status, a slow or rate-limited listing, an undecodable blob) leaves only its own paths unread.
            // Cancellation, access and integrity failures still end the read.
            const sourceFailure = (error: unknown) => {
                if (active.aborted || signal.aborted || disposed || !(error instanceof Error) || ['purpose_private_consent_required', 'localization_private_access_changed', 'localization_public_required', 'localization_disposed', 'localization_manifest_invalid', 'localization_blob_invalid'].includes(error.message)) throw error;
                return 'source_' + (/^[a-z][a-z0-9_]{2,60}$/.test(error.message) ? error.message : /^[A-Za-z]{1,40}$/.test(error.name) ? error.name : 'error');
            };
            for (const side of ['head', 'base'] as const) {
                const paths = [...new Set(reads.filter(r => r.side === side && safePurposePath(r.path) && !fileOf(side, r.path)).map(r => r.path))];
                if (!paths.length) continue;
                const revision = revisionOf(side), known = manifests.get(side);
                const backendGuardsManifest = hasMatchingPrivateReadGuards(backend, input, options.authorizePrivate, 'manifest');
                if (!backendGuardsManifest) await authorize(active);
                let listed: RepositoryManifest;
                try { listed = await backend.manifest.call(backend, side, revision, active, paths); }
                catch (error) { const reason = sourceFailure(error); for (const p of paths) missing.set(side + '\0' + p, reason); continue; }
                if (!backendGuardsManifest) await authorize(active);
                guard(); active.throwIfAborted();
                const wanted = new Set(paths), entries = Array.isArray(listed?.entries) ? listed.entries.filter(e => wanted.has(e.path)) : [];
                if (listed?.repository !== repository || listed.revision !== revision || !known || listed.treeSha !== known.treeSha || new Set(entries.map(e => e.path)).size !== entries.length || entries.some(e => !safePurposePath(e.path) || !/^[a-f0-9]{40}$/.test(e.blobSha) || !['100644', '100755'].includes(e.mode) || !Number.isSafeInteger(e.size) || e.size < 0))
                    throw new Error('localization_manifest_invalid');
                for (const e of entries) { const f = { ...e, side, revision, id: 'lf_' + purposeHash([repository, revision, e.path, e.blobSha]).slice(0, 24) }; files.set(f.id, f); }
                for (const u of listed.unavailable ?? []) if (wanted.has(u.path)) missing.set(side + '\0' + u.path, typeof u.reason === 'string' ? u.reason : 'source_unavailable');
            }
            return await Promise.all(reads.map(async read => { try {
                if (!safePurposePath(read.path)) return {reason: 'path_invalid'};
                const f = fileOf(read.side, read.path);
                if (!f) return {reason: missing.get(read.side + '\0' + read.path) ?? 'not_found'};
                const symbol = read.symbol?.trim();
                if (!symbol && (!Number.isSafeInteger(read.startLine) || !Number.isSafeInteger(read.endLine) || read.startLine < 1 || read.endLine < read.startLine || read.endLine > 1000000)) return {reason: 'range_invalid'};
                const b = await load(f, symbol ? 1000000 : Math.min(read.endLine, read.startLine + 79), active);
                if (!b) return {reason: readStops.get(f.id) ?? 'source_unavailable'};
                let start = read.startLine, end = Math.min(read.endLine, read.startLine + 79), expand = false;
                if (symbol) {
                    if (symbol.length > 120) return {reason: 'symbol_invalid'};
                    const word = new RegExp('(^|[^\\w$])' + symbol.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|[^\\w$])');
                    const declaration = /\b(?:function|class|interface|type|enum|const|let|var|def|fn|func|struct|trait|impl|module)\b/;
                    const at = b.lines.findIndex(l => word.test(l) && declaration.test(l)), first = at >= 0 ? at : b.lines.findIndex(l => word.test(l));
                    if (first < 0) return {reason: 'symbol_not_found'};
                    start = first + 1; end = Math.min(b.lines.length, start + 59); expand = js(f.path) && b.complete;
                }
                const unit = expand ? materialize(b, start, start, read.clauseId, true, 12000) : null;
                const selected = unit && unit.evidence.endLine > unit.evidence.startLine ? unit : materialize(b, start, b.complete ? Math.min(end, b.lines.length) : end, read.clauseId, false, 12000);
                return selected ? {evidence: structuredClone(selected.evidence)} : {reason: readStops.get(f.id) ?? 'range_unavailable'};
            } catch (error) { return {reason: sourceFailure(error)}; } }));
        } finally {
            limitations.splice(0, limitations.length, ...keptLimitations);
            accessFailures.length = keptFailures;
            readStops.clear(); for (const [k, v] of keptStops) readStops.set(k, v);
        }
    }
    return { execute, directTools, executeDirect, collectionFacts, seedUnreadChangedHunks, seedSelectedHunkBases, followupRead, initial: () => ({ roots: [...directories.values()].filter(x => !x.path), changed, changedDirectories, manifestComplete: [...manifests].every(([, m]) => m.complete), capabilities: capabilities(), totalFiles: files.size }), candidates, select, collector, limitations, metrics: collector.metrics, dispose() { disposed = true; for (const s of services.values())
            s.service.dispose(); services.clear(); loaded.clear(); cache.clear(); occurrences.clear(); files.clear(); directories.clear(); exposed.clear(); candidates.length = 0; }, controlSource: async (id: string) => { const f = files.get(id); if (!f)
            throw new Error('localization_tool_reference'); exposed.add(id); return load(f, 80); }, fileLocators: () => [...files.values()].sort((a, b) => ordered(a.path, b.path) || ordered(a.side, b.side)) };
}
export type PurposeRepository = Awaited<ReturnType<typeof createPurposeRepository>>;
