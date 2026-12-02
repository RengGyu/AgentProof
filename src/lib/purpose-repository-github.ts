import {checkPurposeDeadline, purposeDeadline, purposeTimeoutMetadata, transportTimedOut, untilSourceAbort} from './purpose-timeout';
import {startPurposeSourceTiming, type PurposeSourceOperation, type PurposeSourceReason, type PurposeSourceTimingSink} from './purpose-source-timing';
import type { PullRequestInput } from './types';
import type { PurposeRepositoryBackend, RepositoryManifest } from './purpose-repository';
import { safePurposePath } from './purpose-evidence';
import { getPurposeDiffIndex } from './purpose-github';
type PrivateAuthorizer = (signal?: AbortSignal) => Promise<boolean>;
// Describes this factory's guard ownership, never a retained permission result.
const privateReadGuards = new WeakMap<PurposeRepositoryBackend, { subject: string; authorize: PrivateAuthorizer; readBlob: PurposeRepositoryBackend['readBlob']; manifest: PurposeRepositoryBackend['manifest'] }>();
class SourceHttpError extends Error {
    constructor(readonly status: number) { super('source_http'); }
}
class SourceBodyError extends Error {
    constructor(readonly code: string, readonly reason: 'body' | 'budget') { super(code); }
}
function failureReason(error: unknown): PurposeSourceReason {
    if (error instanceof SourceHttpError) return 'http';
    if (error instanceof SourceBodyError) return error.reason;
    if (error instanceof Error) {
        if (error.name === 'AbortError') return 'cancelled';
        if (error.name === 'TimeoutError') return 'deadline';
        if (['purpose_private_consent_required', 'localization_private_access_changed', 'localization_public_required'].includes(error.message)) return 'access';
        if (['localization_manifest_invalid', 'localization_blob_invalid'].includes(error.message)) return 'integrity';
    }
    return 'unknown';
}
function cancelBody(body: ReadableStream<Uint8Array> | ReadableStreamDefaultReader<Uint8Array> | null) {
    if (body && !('locked' in body && body.locked)) void body.cancel().catch(() => {});
}
const privateSubject = (input: PullRequestInput) => JSON.stringify([input.url,input.repositoryPrivate,input.sourceProvenance?.headSha,input.sourceProvenance?.baseSha,getPurposeDiffIndex(input).comparison?.diffBaseSha]);
export function hasMatchingPrivateReadGuards(backend: PurposeRepositoryBackend, input: PullRequestInput, authorize: PrivateAuthorizer | undefined, operation: 'manifest' | 'readBlob'): boolean {
    const owner = privateReadGuards.get(backend);
    return !!owner && input.repositoryPrivate === true && owner.authorize === authorize && owner[operation] === backend[operation] && owner.subject === privateSubject(input);
}
/** Fixed official endpoints only. Server credential is never returned. Metadata/raw transport budgets are request-local. */
export function createGitHubPurposeRepositoryBackend(input: PullRequestInput, options: {
    token?: string;
    fetchFn?: typeof fetch;
    onSourceTiming?: PurposeSourceTimingSink;
    privateAccess?: {repositoryId: number; authorize: (signal?: AbortSignal) => Promise<boolean>};
} = {}): PurposeRepositoryBackend {
    if (input.repositoryPrivate !== false && (input.repositoryPrivate !== true || !options.token || !options.privateAccess || !Number.isSafeInteger(options.privateAccess.repositoryId) || options.privateAccess.repositoryId<=0))
        throw new Error('purpose_private_consent_required');
    const repositoryPrivate=input.repositoryPrivate, privateAuthorize=options.privateAccess?.authorize;
    const parsed = /^https:\/\/github\.com\/([\w.-]+)\/([\w.-]+)\/pull\/\d+$/.exec(input.url ?? '');
    if (!parsed)
        throw new Error('localization_manifest_invalid');
    const repo = parsed[1] + '/' + parsed[2], root = 'https://api.github.com/repos/' + repo, fetchFn = options.fetchFn ?? fetch;
    const headers = { 'X-GitHub-Api-Version': '2022-11-28', Accept: 'application/vnd.github+json', ...(options.token ? { Authorization: 'Bearer ' + options.token } : {}) };
    let metadataCalls = 0, metadataBytes = 0, rawBytes = 0, largeRead: string | undefined;
    const manifestCache = new Map<string, Promise<RepositoryManifest>>();
    const failures = new Map<string, string>();
    let publicCheck: Promise<void> | undefined;
    function checkVisibility(metadata: {private?: unknown; full_name?: string; id?: unknown}) {
        if (metadata.private !== repositoryPrivate || metadata.full_name?.toLowerCase() !== repo.toLowerCase() ||
            (repositoryPrivate === true && metadata.id !== options.privateAccess!.repositoryId))
            throw new Error(repositoryPrivate === true ? 'localization_private_access_changed' : 'localization_public_required');
    }
    const reserveMetadata = () => {
        if (metadataCalls >= 8) return false;
        metadataCalls++;
        return true;
    };
    const authorize = async (signal: AbortSignal) => {
        checkPurposeDeadline(signal);
        if (repositoryPrivate === true && !await untilSourceAbort(signal, () => privateAuthorize!(signal)))
            throw new Error('purpose_private_consent_required');
        checkPurposeDeadline(signal);
    };
    async function checks<T>(operation: 'manifest_checks' | 'blob_checks', signal: AbortSignal, work: () => Promise<T>): Promise<T> {
        const timing = startPurposeSourceTiming(operation, null, options.onSourceTiming);
        let reason: PurposeSourceReason | null = null;
        try { return await timing.wait('checksMs', async () => {
            checkPurposeDeadline(signal);
            const value = await work();
            checkPurposeDeadline(signal);
            return value;
        }); }
        catch (error) { reason = signal.aborted ? failureReason(signal.reason) : failureReason(error); throw error; }
        finally { timing.finish(null, reason, signal.aborted && reason !== 'deadline'); }
    }
    type BodyAttempt = {
        remote: <T>(work: () => Promise<T>) => Promise<T>;
        timing: ReturnType<typeof startPurposeSourceTiming>;
    };
    async function sourceGet<T>(
        operation: Exclude<PurposeSourceOperation, 'manifest_checks' | 'blob_checks'>,
        url: string, parent: AbortSignal, requestHeaders: typeof headers,
        reserveRetry: () => boolean, consume: (response: Response, attempt: BodyAttempt) => Promise<T>,
    ): Promise<T> {
        async function run(attempt: 1 | 2): Promise<T> {
            checkPurposeDeadline(parent);
            if (attempt === 2) {
                await checks(operation === 'blob' ? 'blob_checks' : 'manifest_checks', parent, async () => {
                    await authorize(parent);
                    // A token can still fetch a repository that became private after the manifest check.
                    if (repositoryPrivate === false && options.token && operation !== 'repository_metadata')
                        checkVisibility(await requestJson('repository_metadata', root, parent, false));
                });
            }
            const timer = attempt === 1 ? purposeDeadline(operation === 'blob' ? 4000 : 7500, 'source_attempt_timeout', parent) : undefined;
            const signal = timer?.signal ?? parent;
            const timing = startPurposeSourceTiming(operation, attempt, options.onSourceTiming);
            let status: number | null = null, reason: PurposeSourceReason | null = null, aborted = false;
            let received: Response | undefined;
            const remote = async <V>(work: () => Promise<V>) => {
                checkPurposeDeadline(signal);
                try { return await timing.wait('remoteWaitMs', () => untilSourceAbort(signal, work)); }
                catch (error) {
                    if (timer?.signal.aborted && error === timer.signal.reason && purposeTimeoutMetadata(error)?.timeoutOrigin === 'source_attempt_timeout')
                        reason = 'attempt_timeout';
                    else if (!signal.aborted && transportTimedOut(error)) reason = 'transport_timeout';
                    throw error;
                }
            };
            try {
                const response = await remote(async () => {
                    const r = received = await fetchFn(url, { headers: requestHeaders, signal, redirect: 'error', cache: 'no-store' });
                    // A non-cooperative transport can resolve after we have stopped waiting.
                    if (signal.aborted) cancelBody(r.body);
                    return r;
                });
                status = response.status;
                if (!response.ok) throw new SourceHttpError(status);
                const value = await consume(response, { remote, timing });
                checkPurposeDeadline(parent);
                return value;
            } catch (error) {
                cancelBody(received?.body ?? null);
                try { checkPurposeDeadline(parent); }
                catch (parentError) {
                    aborted = !purposeTimeoutMetadata(parentError) && failureReason(parentError) !== 'deadline';
                    reason = aborted ? 'cancelled' : 'deadline';
                    throw parentError;
                }
                reason ??= failureReason(error);
                aborted = reason === 'cancelled';
                const retry = attempt === 1 && (reason === 'attempt_timeout' || reason === 'transport_timeout' ||
                    error instanceof SourceHttpError && (error.status === 408 || error.status >= 500 && error.status <= 599)) && reserveRetry();
                if (!retry) throw error;
            } finally {
                timer?.dispose();
                timing.finish(status, reason, aborted);
            }
            return run(2);
        }
        return run(1);
    }
    async function consumeBody<T>(response: Response, attempt: BodyAttempt, missing: string, work: (reader: ReadableStreamDefaultReader<Uint8Array>) => Promise<T>) {
        const reader = attempt.timing.sync('localProcessingMs', () => response.body?.getReader());
        if (!reader) throw new SourceBodyError(missing, 'body');
        try {
            return await work(reader);
        } finally {
            // A cancelled attempt never contributes data or waits for background stream cleanup.
            cancelBody(reader);
        }
    }
    async function requestJson(operation: 'repository_metadata' | 'commit_metadata' | 'tree_metadata', url: string, signal: AbortSignal, retry = true) {
        checkPurposeDeadline(signal);
        if (!reserveMetadata()) throw new SourceBodyError('localization_metadata_budget', 'budget');
        try {
            return await sourceGet(operation, url, signal, headers, () => retry && reserveMetadata(), (response, attempt) =>
                consumeBody(response, attempt, 'localization_metadata_body', async reader => {
                    const chunks: Uint8Array[] = [];
                    while (true) {
                        const { done, value } = await attempt.remote(() => reader.read());
                        if (done) break;
                        attempt.timing.sync('localProcessingMs', () => {
                            metadataBytes += value.byteLength;
                            if (metadataBytes > 8388608) throw new SourceBodyError('localization_metadata_budget', 'budget');
                            chunks.push(value);
                        });
                    }
                    return attempt.timing.sync('localProcessingMs', () =>
                        JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks))));
                }));
        } catch (error) {
            if (error instanceof SourceHttpError) throw new Error('localization_metadata_http_' + error.status);
            throw error;
        }
    }
    const backend: PurposeRepositoryBackend = {
        ...(options.onSourceTiming ? { onSourceTiming: options.onSourceTiming } : {}),
        readFailureReason: (entry, revision) => failures.get(revision + ':' + entry.blobSha),
        async manifest(side, revision, parent) {
            const expected = side === 'head' ? input.sourceProvenance?.headSha : getPurposeDiffIndex(input).comparison?.diffBaseSha ?? input.sourceProvenance?.baseSha;
            if (revision !== expected || !/^[a-f0-9]{40}$/.test(revision))
                throw new Error('localization_manifest_invalid');
            const deadline = purposeDeadline(15000, 'source_manifest_deadline', parent), signal = deadline.signal;
            try {
                await checks('manifest_checks', signal, () => authorize(signal));
                publicCheck ??= requestJson('repository_metadata', root, signal).then(r =>
                    checks('manifest_checks', signal, async () => checkVisibility(r)));
                await publicCheck;
                // Parallel repositories of one analysis share the same revision listing; access is still checked per call.
                let listing = manifestCache.get(revision);
                const reused = Boolean(listing);
                if (!listing) {
                    listing = (async () => {
                        const commit = await requestJson('commit_metadata', root + '/git/commits/' + revision, signal);
                        await checks('manifest_checks', signal, async () => {
                            if (commit.sha !== revision || !/^[a-f0-9]{40}$/.test(commit.tree?.sha ?? ''))
                                throw new Error('localization_manifest_invalid');
                        });
                        const tree = await requestJson('tree_metadata', root + '/git/trees/' + commit.tree.sha + '?recursive=1', signal);
                        return await checks('manifest_checks', signal, async () => {
                            if (tree.sha !== commit.tree.sha || typeof tree.truncated !== 'boolean' || !Array.isArray(tree.tree))
                                throw new Error('localization_manifest_invalid');
                            const entries: RepositoryManifest['entries'] = [];
                            let excluded = false;
                            for (const e of tree.tree) {
                                if (e.type === 'tree' && e.mode === '040000')
                                    continue;
                                if (e.type !== 'blob' || !['100644', '100755'].includes(e.mode)) {
                                    excluded = true;
                                    continue;
                                }
                                if (!safePurposePath(e.path) || !/^[a-f0-9]{40}$/.test(e.sha) || !Number.isSafeInteger(e.size) || e.size < 0)
                                    throw new Error('localization_manifest_invalid');
                                if (entries.length >= 20000) {
                                    excluded = true;
                                    break;
                                }
                                entries.push({ path: e.path, mode: e.mode, blobSha: e.sha, size: e.size });
                            }
                            await authorize(signal);
                            return { repository: repo, revision, treeSha: tree.sha, complete: !tree.truncated && !excluded, entries };
                        });
                    })();
                    manifestCache.set(revision, listing);
                    listing.catch(() => { if (manifestCache.get(revision) === listing) manifestCache.delete(revision); });
                }
                const manifest = structuredClone(await listing);
                // The first caller's listing already ends with an access check; a reused listing gets its own.
                if (reused) await authorize(signal);
                return manifest;
            } finally { deadline.dispose(); }
        },
        async readBlob(entry, revision, endLine, signal, budget) {
            await checks('blob_checks', signal, async () => {
                if (!safePurposePath(entry.path) || !/^[a-f0-9]{40}$/.test(entry.blobSha) || ![input.sourceProvenance?.headSha, input.sourceProvenance?.baseSha, getPurposeDiffIndex(input).comparison?.diffBaseSha].includes(revision))
                    throw new Error('localization_blob_invalid');
                await authorize(signal);
            });
            const large = entry.size > 262144;
            const key = revision + ':' + entry.blobSha;
            const unavailable = (reason: string) => { failures.set(key, reason); return null; };
            if (large && largeRead && largeRead !== key) return unavailable('large_file_budget');
            if (large) largeRead = key;
            const cap = large ? 2097152 : 262144;
            let bytesRead = 0;
            try {
                const result = await sourceGet('blob', root + '/git/blobs/' + entry.blobSha, signal, { ...headers, Accept: 'application/vnd.github.raw+json' },
                    () => bytesRead < cap && rawBytes < 4194304 && (budget?.reserveRetry() ?? true),
                    (response, attempt) => consumeBody(response, attempt, 'response_body_unavailable', async reader => {
                        // Attempt-local state preserves the BOM and never combines prefixes.
                        const decoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });
                        let content = '';
                        while (true) {
                            const { done, value } = await attempt.remote(() => reader.read());
                            if (done) return attempt.timing.sync('localProcessingMs', () => ({content: content + decoder.decode(), complete: true}));
                            const reachedLine = attempt.timing.sync('localProcessingMs', () => {
                                bytesRead += value.byteLength;
                                rawBytes += value.byteLength;
                                if (bytesRead > cap || rawBytes > 4194304) throw new SourceBodyError('source_byte_budget', 'budget');
                                content += decoder.decode(value, { stream: true });
                                return large && content.split('\n').length > endLine;
                            });
                            if (reachedLine) {
                                const terminator = content.lastIndexOf('\n');
                                const end = content[terminator - 1] === '\r' ? terminator - 1 : terminator;
                                return {content: content.slice(0, end), complete: false};
                            }
                        }
                    }));
                await checks('blob_checks', signal, () => authorize(signal));
                return { path: entry.path, revision, blobSha: entry.blobSha, ...result, bytesRead };
            } catch (error) {
                if (error instanceof SourceHttpError) return unavailable('http_' + error.status);
                if (error instanceof SourceBodyError) return unavailable(error.code);
                throw error;
            }
        }
    };
    if (repositoryPrivate === true && privateAuthorize) privateReadGuards.set(backend,{subject:privateSubject(input),authorize:privateAuthorize,readBlob:backend.readBlob,manifest:backend.manifest});
    return backend;
}
