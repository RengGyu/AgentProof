import { afterEach, it, expect, vi } from 'vitest';
import { createHash } from 'node:crypto';
import { createGitHubPurposeRepositoryBackend } from './purpose-repository-github';
import { createPurposeRepository } from './purpose-repository';
import { capturePurposeDiffIndex } from './purpose-github';
import type { PullRequestInput } from './types';
import { purposeDeadline, purposeTimeoutMetadata } from './purpose-timeout';
import type { PurposeSourceTiming } from './purpose-source-timing';
import { createRuntimePurposeOptions } from './purpose-runtime';
const head = 'a'.repeat(40), base = 'b'.repeat(40), tree = 'c'.repeat(40), text = '// fixed public source\n';
const sha = createHash('sha1').update('blob ' + Buffer.byteLength(text) + '\0').update(text).digest('hex');
const input = { url: 'https://github.com/acme/jobs/pull/1', repositoryPrivate: false, changedFiles: [], sourceProvenance: { origin: 'github_snapshot', headSha: head, baseSha: base } } as unknown as PullRequestInput;
const entry = { path: 'source.py', blobSha: sha, mode: '100644' as const, size: Buffer.byteLength(text) };
const signal = () => new AbortController().signal;
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });
function transport() { return vi.fn(async (url: any, init: any) => String(url).endsWith('/acme/jobs') ? Response.json({ full_name: 'acme/jobs', private: false }) : String(url).includes('/commits/') ? Response.json({ sha: String(url).split('/').at(-1), tree: { sha: tree } }) : String(url).includes('/trees/') ? Response.json({ sha: tree, truncated: false, tree: [{ path: 'source.py', sha, mode: '100644', type: 'blob', size: Buffer.byteLength(text) }, { path: 'link.py', sha, mode: '120000', type: 'blob', size: 12 }] }) : new Response(text)); }
it('validates public repo, commit/tree/blob and excludes symlinks with honest partial inventory', async () => {
    const f = transport(), backend = createGitHubPurposeRepositoryBackend(input, { token: 'test-not-a-real-key', fetchFn: f });
    const r = await createPurposeRepository(input, backend, { signal: new AbortController().signal });
    expect(r.initial().manifestComplete).toBe(false);
    const root = r.initial().roots.find(x => x.side === 'head')!;
    const listing = await r.execute({ kind: 'browse', targetId: root.id, clauseId: 'c', view: 'none', startLine: 0, endLine: 0, cursor: 0, literal: '' });
    expect(listing.items.map((x: any) => x.path)).toEqual(['source.py']);
    expect(f.mock.calls.every(([, i]) => i.redirect === 'error' && String(i.headers.Authorization).includes('test-not-a-real-key'))).toBe(true);
    const data = await r.execute({ kind: 'inspect', targetId: listing.items[0].id, clauseId: 'c', view: 'source', startLine: 1, endLine: 1, cursor: 0, literal: '' });
    expect(data.evidence[0].revision).toBe(head);
    expect(JSON.stringify(data)).not.toContain('test-not-a-real-key');
    r.dispose();
});
it('actual private repo and commit mismatch fail before raw blob request', async () => {
    const f = vi.fn(async () => Response.json({ full_name: 'acme/jobs', private: true })), b = createGitHubPurposeRepositoryBackend(input, { fetchFn: f });
    await expect(b.manifest('head', head, new AbortController().signal)).rejects.toThrow('localization_public_required');
    expect(f).toHaveBeenCalledTimes(1);
    const g = transport();
    g.mockImplementation(async (url: any) => String(url).endsWith('/acme/jobs') ? Response.json({ full_name: 'acme/jobs', private: false }) : Response.json({ sha: base, tree: { sha: tree } }));
    await expect(createGitHubPurposeRepositoryBackend(input, { fetchFn: g }).manifest('head', head, new AbortController().signal)).rejects.toThrow('localization_manifest_invalid');
});
it('truncated tree is partial, missing metadata size is rejected and no remote retry occurs', async () => {
    const f = transport();
    f.mockImplementation(async (url: any) => String(url).endsWith('/acme/jobs') ? Response.json({ full_name: 'acme/jobs', private: false }) : String(url).includes('/commits/') ? Response.json({ sha: head, tree: { sha: tree } }) : Response.json({ sha: tree, truncated: true, tree: [{ path: 'source.py', sha, mode: '100644', type: 'blob' }] }));
    await expect(createGitHubPurposeRepositoryBackend(input, { fetchFn: f }).manifest('head', head, new AbortController().signal)).rejects.toThrow('localization_manifest_invalid');
    expect(f).toHaveBeenCalledTimes(3);
});

it('large prefix can be reread wider for the same blob without allowing a second distinct large file',async()=>{
 const entry={path:'large.py',blobSha:sha,mode:'100644' as const,size:300000};
 const f=vi.fn(async()=>new Response(new ReadableStream({start(c){c.enqueue(new TextEncoder().encode('one\ntwo\n'));c.enqueue(new TextEncoder().encode('three\nfour\n'));c.close();}})));
 const b=createGitHubPurposeRepositoryBackend(input,{fetchFn:f}),signal=new AbortController().signal;
 const first=await b.readBlob(entry,head,1,signal),second=await b.readBlob(entry,head,4,signal);
 expect(first?.complete).toBe(false);expect(second?.content).toContain('four');expect(f).toHaveBeenCalledTimes(2);
 expect(await b.readBlob({...entry,blobSha:tree},head,4,signal)).toBeNull();expect(f).toHaveBeenCalledTimes(2);
 expect(b.readFailureReason?.({...entry,blobSha:tree},head)).toBe('large_file_budget');
});
it('failed access records HTTP reason without keeping response body or credentials',async()=>{
 const b=createGitHubPurposeRepositoryBackend(input,{fetchFn:vi.fn(async()=>new Response('private response not retained',{status:403}))});
 const entry={path:'source.py',blobSha:sha,mode:'100644' as const,size:10};
 expect(await b.readBlob(entry,head,1,new AbortController().signal)).toBeNull();expect(b.readFailureReason?.(entry,head)).toBe('http_403');
});

it('preserves a streamed UTF-8 BOM until complete-blob size and Git SHA verification',async()=>{
 const content='\uFEFFfirst()\r\nsecond()\r\n',raw=Buffer.from(content),blobSha=createHash('sha1').update('blob '+raw.length+'\0').update(raw).digest('hex');
 const f=vi.fn(async()=>new Response(new ReadableStream({start(c){c.enqueue(raw.subarray(0,1));c.enqueue(raw.subarray(1,3));c.enqueue(raw.subarray(3));c.close();}})));
 const backend=createGitHubPurposeRepositoryBackend(input,{fetchFn:f});
 const entry={path:'source.py',blobSha,mode:'100644' as const,size:raw.length};
 const b={...backend,manifest:async(_side:'head'|'base',revision:string)=>({repository:'acme/jobs',revision,treeSha:tree,complete:true,entries:[entry]})};
 const repository=await createPurposeRepository({...input,changedFiles:[{path:'source.py',status:'modified'}]},b,{signal:new AbortController().signal});
 const target=repository.initial().changed.find(e=>e.side==='head')!;
 const result=await repository.execute({kind:'inspect',targetId:target.id,clauseId:'c',view:'source',startLine:2,endLine:2,cursor:0,literal:''});
 expect(result.evidence[0].content).toBe('second()');expect(result.evidence[0].revision).toBe(head);expect(f).toHaveBeenCalledTimes(1);repository.dispose();
});
it('reads base blobs at the verified merge-base used by the diff-first manifest, and still rejects other revisions',async()=>{
 const mergeBase='d'.repeat(40),signal=new AbortController().signal;
 const diffInput={...input,changedFiles:[{path:'source.py',status:'modified'}]} as unknown as PullRequestInput;
 capturePurposeDiffIndex(diffInput,[{filename:'source.py',patch:'@@ -1 +1 @@\n-old\n+// fixed public source'}],{baseRefSha:base,diffBaseSha:mergeBase,headSha:head});
 const f=vi.fn(async(url:any)=>String(url).includes('/git/blobs/')?new Response(text):Response.json({}));
 const b=createGitHubPurposeRepositoryBackend(diffInput,{fetchFn:f});
 const entry={path:'source.py',blobSha:sha,mode:'100644',size:Buffer.byteLength(text)} as any;
 const read=await b.readBlob(entry,mergeBase,1,signal);
 expect(read?.content).toBe(text);expect(read?.revision).toBe(mergeBase);
 await expect(b.readBlob(entry,'e'.repeat(40),1,signal)).rejects.toThrow('localization_blob_invalid');
});


it('requires current private authority and immutable repository identity before reading private blobs',async()=>{
 const sample={...input,repositoryPrivate:true};let current=true,repoId=9,privateNow=true;
 const original=transport(),f=vi.fn(async(u:any,i:any)=>String(u).endsWith('/acme/jobs')?Response.json({id:repoId,full_name:'acme/jobs',private:privateNow}):original(u,i));
 const authorizePrivate=async()=>current;
 const b=createGitHubPurposeRepositoryBackend(sample,{token:'fixture-installation',fetchFn:f,privateAccess:{repositoryId:9,authorize:authorizePrivate}} as any);
 const r=await createPurposeRepository(sample,b,{signal:new AbortController().signal,authorizePrivate} as any);const root=r.initial().roots.find(x=>x.side==='head')!;
 const list=await r.execute({kind:'browse',targetId:root.id,clauseId:'c',view:'none',startLine:0,endLine:0,cursor:0,literal:''});const a={kind:'inspect' as const,targetId:list.items[0].id,clauseId:'c',view:'source' as const,startLine:1,endLine:1,cursor:0,literal:''};
 expect((await r.execute(a)).evidence[0].revision).toBe(head);const blobCalls=f.mock.calls.filter(([u])=>String(u).includes('/blobs/')).length;
 current=false;await expect(r.execute(a)).rejects.toThrow('purpose_private_consent_required');expect(f.mock.calls.filter(([u])=>String(u).includes('/blobs/'))).toHaveLength(blobCalls);r.dispose();
 for(const change of ['identity','visibility']){current=true;repoId=change==='identity'?10:9;privateNow=change!=='visibility';const bad=createGitHubPurposeRepositoryBackend(sample,{token:'fixture-installation',fetchFn:f,privateAccess:{repositoryId:9,authorize:authorizePrivate}} as any);await expect(bad.manifest('head',head,new AbortController().signal)).rejects.toThrow('localization_private_access_changed');}
});
it('does not grant private source access with a token or caller consent flag alone',async()=>{
 expect(()=>createGitHubPurposeRepositoryBackend({...input,repositoryPrivate:true},{token:'fixture-installation'})).toThrow('purpose_private_consent_required');
 const b={manifest:vi.fn(),readBlob:vi.fn()};await expect(createPurposeRepository({...input,repositoryPrivate:true},b,{signal:new AbortController().signal})).rejects.toThrow('purpose_private_consent_required');expect(b.manifest).not.toHaveBeenCalled();
});

it.each([
    ['repository_metadata', '/acme/jobs'],
    ['commit_metadata', '/git/commits/'],
    ['tree_metadata', '/git/trees/'],
] as const)('retries one HTTP 5xx for %s on the same GET', async (operation, path) => {
    const fallback = transport(), events: PurposeSourceTiming[] = [];
    let calls = 0;
    const f = vi.fn(async (url, init) => {
        const matches = path === '/acme/jobs' ? String(url).endsWith(path) : String(url).includes(path);
        if (matches && ++calls === 1) return new Response('PRIVATE_5XX_CANARY', { status: 503 });
        return fallback(url, init);
    });
    const backend = createGitHubPurposeRepositoryBackend(input, { fetchFn: f, onSourceTiming: e => events.push(e) });
    expect((await backend.manifest('head', head, signal())).entries).toEqual([entry]);
    expect(f).toHaveBeenCalledTimes(4);
    expect(events.filter(e => e.operation === operation)).toEqual([
        expect.objectContaining({ attempt: 1, status: 503, outcome: 'failure', reason: 'http' }),
        expect.objectContaining({ attempt: 2, status: 200, outcome: 'success', reason: null }),
    ]);
    expect(events).toContainEqual(expect.objectContaining({ operation: 'manifest_checks', attempt: null, checksMs: expect.any(Number) }));
    expect(JSON.stringify(events)).not.toMatch(/PRIVATE_5XX_CANARY|acme|source\.py/);
});

it.each([401, 403, 404, 408, 422, 429, 503])('bounds manifest HTTP %s to the authorized attempts', async status => {
    const f = vi.fn(async () => new Response(null, { status }));
    await expect(createGitHubPurposeRepositoryBackend(input, { fetchFn: f }).manifest('head', head, signal()))
        .rejects.toThrow('localization_metadata_http_' + status);
    expect(f).toHaveBeenCalledTimes(status === 408 || status === 503 ? 2 : 1);
});

it.each([401, 403, 404, 408, 422, 429, 503])('treats raw HTTP %s with the same retry boundary', async status => {
    const f = transport();
    f.mockResolvedValueOnce(new Response(null, { status }));
    const backend = createGitHubPurposeRepositoryBackend(input, { fetchFn: f });
    const result = await backend.readBlob(entry, head, 1, signal());
    if (status === 408 || status === 503) {
        expect(result).toMatchObject({ content: text, complete: true });
        expect(f).toHaveBeenCalledTimes(2);
    } else {
        expect(result).toBeNull();
        expect(backend.readFailureReason?.(entry, head)).toBe('http_' + status);
        expect(f).toHaveBeenCalledOnce();
    }
});

it('charges retries to the original eight metadata GETs across both manifests', async () => {
    const fallback = transport(), seen = new Set<string>();
    const f = vi.fn(async (url, init) => {
        if (!seen.has(String(url))) { seen.add(String(url)); return new Response(null, { status: 500 }); }
        return fallback(url, init);
    });
    const backend = createGitHubPurposeRepositoryBackend(input, { fetchFn: f });
    await backend.manifest('head', head, signal());
    await expect(backend.manifest('base', base, signal())).rejects.toThrow('localization_metadata_budget');
    expect(f).toHaveBeenCalledTimes(8);
});

function stalledBody(prefix: Uint8Array, cancel = vi.fn()) {
    return new Response(new ReadableStream({ start(c) { c.enqueue(prefix); }, cancel }));
}

it('restarts a timed out metadata body from an empty decoder and records the failed wait', async () => {
    vi.useFakeTimers();
    const events: PurposeSourceTiming[] = [], cancel = vi.fn();
    const f = transport();
    f.mockResolvedValueOnce(stalledBody(Buffer.from('{"PRIVATE_PREFIX_CANARY":'), cancel));
    const backend = createGitHubPurposeRepositoryBackend(input, { fetchFn: f, onSourceTiming: e => events.push(e) });
    const pending = backend.manifest('head', head, signal());
    await vi.advanceTimersByTimeAsync(7500);
    expect((await pending).entries).toEqual([entry]);
    expect(f).toHaveBeenCalledTimes(4);
    expect(cancel).toHaveBeenCalledOnce();
    const attempted = events.filter(e => e.operation === 'repository_metadata');
    expect(attempted).toEqual([
        expect.objectContaining({ attempt: 1, status: 200, reason: 'attempt_timeout', outcome: 'failure', remoteWaitMs: 7500 }),
        expect.objectContaining({ attempt: 2, status: 200, reason: null, outcome: 'success', localProcessingMs: expect.any(Number) }),
    ]);
    expect(JSON.stringify(events)).not.toContain('PRIVATE_PREFIX_CANARY');
    expect(vi.getTimerCount()).toBe(0);
});

it('charges discarded metadata chunks to the original metadata byte cap', async () => {
    vi.useFakeTimers();
    const f = vi.fn<typeof fetch>()
        .mockResolvedValueOnce(stalledBody(new Uint8Array(5_000_000)))
        .mockResolvedValueOnce(new Response(new Uint8Array(4_000_000)));
    const backend = createGitHubPurposeRepositoryBackend(input, { fetchFn: f });
    const failure = backend.manifest('head', head, signal()).catch(e => e);
    await vi.advanceTimersByTimeAsync(7500);
    expect(await failure).toMatchObject({ message: 'localization_metadata_budget' });
    expect(f).toHaveBeenCalledTimes(2);
});

it('keeps the 15s manifest deadline when a later 5xx arrives after elapsed time but before its timer ran', async () => {
    let now = 0;
    vi.spyOn(performance, 'now').mockImplementation(() => now);
    const events: PurposeSourceTiming[] = [], f = transport();
    f.mockImplementationOnce(async () => { now = 15001; return new Response(null, { status: 503 }); });
    const backend = createGitHubPurposeRepositoryBackend(input, { fetchFn: f, onSourceTiming: e => events.push(e) });
    const failure = await backend.manifest('head', head, signal()).catch(e => e);
    expect(purposeTimeoutMetadata(failure)).toMatchObject({ timeoutOrigin: 'source_manifest_deadline', timeoutMs: 15000 });
    expect(f).toHaveBeenCalledOnce();
    expect(events).toContainEqual(expect.objectContaining({ operation: 'repository_metadata', attempt: 1, outcome: 'failure', reason: 'deadline' }));
});

it('uses the remaining 8s stage budget and discards a failed blob prefix while charging its bytes', async () => {
    vi.useFakeTimers();
    const cancelled = vi.fn(), prefix = Buffer.from('PRIVATE_DROPPED_PREFIX\n'), f = transport();
    f.mockResolvedValueOnce(stalledBody(prefix, cancelled));
    const stage = purposeDeadline(8000, 'source_read_deadline');
    const events: PurposeSourceTiming[] = [];
    const backend = createGitHubPurposeRepositoryBackend(input, { fetchFn: f, onSourceTiming: e => events.push(e) });
    try {
        const pending = backend.readBlob(entry, head, 1, stage.signal);
        await vi.advanceTimersByTimeAsync(4000);
        expect(await pending).toMatchObject({ content: text, complete: true, bytesRead: prefix.length + Buffer.byteLength(text) });
        expect(f).toHaveBeenCalledTimes(2);
        expect(cancelled).toHaveBeenCalledOnce();
        expect(events.filter(e => e.operation === 'blob')).toEqual([
            expect.objectContaining({ attempt: 1, reason: 'attempt_timeout', remoteWaitMs: 4000 }),
            expect.objectContaining({ attempt: 2, reason: null }),
        ]);
        expect(JSON.stringify(events)).not.toContain('PRIVATE_DROPPED_PREFIX');
    } finally { stage.dispose(); }
});

it('does not reset the per-read byte cap after a body timeout', async () => {
    vi.useFakeTimers();
    const f = vi.fn<typeof fetch>()
        .mockResolvedValueOnce(stalledBody(new Uint8Array(200_000)))
        .mockResolvedValueOnce(new Response(new Uint8Array(100_000)));
    const stage = purposeDeadline(8000, 'source_read_deadline');
    const backend = createGitHubPurposeRepositoryBackend(input, { fetchFn: f });
    try {
        const pending = backend.readBlob(entry, head, 1, stage.signal);
        await vi.advanceTimersByTimeAsync(4000);
        expect(await pending).toBeNull();
        expect(backend.readFailureReason?.(entry, head)).toBe('source_byte_budget');
        expect(f).toHaveBeenCalledTimes(2);
    } finally { stage.dispose(); }
});

it('second non-cooperative transport expires at the original read deadline', async () => {
    vi.useFakeTimers();
    const f = vi.fn<typeof fetch>(() => new Promise(() => {}));
    const stage = purposeDeadline(8000, 'source_read_deadline');
    const events: PurposeSourceTiming[] = [];
    const backend = createGitHubPurposeRepositoryBackend(input, { fetchFn: f, onSourceTiming: e => events.push(e) });
    try {
        const pending = backend.readBlob(entry, head, 1, stage.signal).catch(e => e);
        await vi.advanceTimersByTimeAsync(3999);
        expect(f).toHaveBeenCalledOnce();
        await vi.advanceTimersByTimeAsync(4001);
        expect(purposeTimeoutMetadata(await pending)).toMatchObject({ timeoutOrigin: 'source_read_deadline', timeoutMs: 8000 });
        expect(f).toHaveBeenCalledTimes(2);
        expect(events.filter(e => e.operation === 'blob').map(e => [e.attempt, e.reason, e.remoteWaitMs])).toEqual([
            [1, 'attempt_timeout', 4000], [2, 'deadline', 4000],
        ]);
    } finally { stage.dispose(); }
});

it.each([
    [new DOMException('PRIVATE_TIMEOUT', 'TimeoutError'), true],
    [new TypeError('PRIVATE_ERROR', { cause: Object.assign(new Error(), { code: 'UND_ERR_CONNECT_TIMEOUT' }) }), true],
    [new TypeError('PRIVATE_ERROR'), false],
    [new DOMException('PRIVATE_ABORT', 'AbortError'), false],
] as const)('classifies transport rejection %s without matching text', async (error, recover) => {
    const f = transport();
    f.mockRejectedValueOnce(error);
    const backend = createGitHubPurposeRepositoryBackend(input, { fetchFn: f });
    const pending = backend.readBlob(entry, head, 1, signal());
    if (recover) expect(await pending).toMatchObject({ content: text });
    else await expect(pending).rejects.toBe(error);
    expect(f).toHaveBeenCalledTimes(recover ? 2 : 1);
});

it('keeps caller abort identity and ignores a late transport response', async () => {
    const controller = new AbortController(), cancel = vi.fn();
    let start!: () => void, deliver!: (response: Response) => void;
    const started = new Promise<void>(resolve => { start = resolve; });
    const late = new Promise<Response>(resolve => { deliver = resolve; });
    const f = vi.fn<typeof fetch>(() => { start(); return late; });
    const events: PurposeSourceTiming[] = [];
    const backend = createGitHubPurposeRepositoryBackend(input, { fetchFn: f, onSourceTiming: e => events.push(e) });
    const error = new Error('PRIVATE_CANCEL_CANARY');
    const pending = backend.readBlob(entry, head, 1, controller.signal).catch(e => e);
    await started;
    controller.abort(error);
    expect(await pending).toBe(error);
    deliver(stalledBody(Buffer.from('discarded'), cancel));
    await Promise.resolve();
    expect(cancel).toHaveBeenCalledOnce();
    expect(f).toHaveBeenCalledOnce();
    expect(events).toContainEqual(expect.objectContaining({ operation: 'blob', attempt: 1, outcome: 'abort', reason: 'cancelled' }));
    expect(JSON.stringify(events)).not.toContain('PRIVATE_CANCEL_CANARY');
});

it.each([1, 2])('charges a raw retry to the original repository read cap (%s)', async maxReads => {
    const current = { ...input, changedFiles: [{ path: 'source.py', status: 'modified' as const }] };
    const fallback = transport();
    let calls = 0;
    const f = vi.fn(async (url, init) => String(url).includes('/blobs/') && ++calls === 1
        ? new Response(null, { status: 502 }) : fallback(url, init));
    const backend = createGitHubPurposeRepositoryBackend(current, { fetchFn: f });
    const repository = await createPurposeRepository(current, backend, { signal: signal(), maxReads });
    try {
        for (const side of ['head', 'base'] as const) {
            const target = repository.initial().changed.find(item => item.side === side)!;
            const response = await repository.execute({ kind: 'inspect', targetId: target.id, clauseId: 'c', view: 'source', startLine: 1, endLine: 1, cursor: 0, literal: '' });
            expect(response.evidence).toHaveLength(side === 'head' && maxReads === 2 ? 1 : 0);
        }
        expect(calls).toBe(maxReads);
    } finally { repository.dispose(); }
});

it('rechecks private authority before reissuing a blob GET after a transient failure', async () => {
    let granted = true;
    const f = vi.fn(async () => { granted = false; return new Response(null, { status: 503 }); });
    const backend = createGitHubPurposeRepositoryBackend({ ...input, repositoryPrivate: true }, {
        token: 'PRIVATE_TOKEN_CANARY', fetchFn: f, privateAccess: { repositoryId: 1, authorize: async () => granted },
    });
    await expect(backend.readBlob(entry, head, 1, signal())).rejects.toThrow('purpose_private_consent_required');
    expect(f).toHaveBeenCalledOnce();
});

it('stops an authenticated public blob retry if visibility changed', async () => {
    const f = vi.fn(async url => String(url).includes('/blobs/')
        ? new Response(null, { status: 503 }) : Response.json({ full_name: 'acme/jobs', private: true }));
    const events: PurposeSourceTiming[] = [];
    const backend = createGitHubPurposeRepositoryBackend(input, { token: 'PRIVATE_TOKEN_CANARY', fetchFn: f, onSourceTiming: e => events.push(e) });
    await expect(backend.readBlob(entry, head, 1, signal())).rejects.toThrow('localization_public_required');
    expect(f).toHaveBeenCalledTimes(2);
    expect(f.mock.calls.filter(([url]) => String(url).includes('/blobs/'))).toHaveLength(1);
    expect(events.filter(e => e.operation === 'blob')).toHaveLength(1);
    expect(events).toContainEqual(expect.objectContaining({ operation: 'blob_checks', attempt: null, status: null, outcome: 'failure', reason: 'access' }));
    expect(JSON.stringify(events)).not.toMatch(/acme|PRIVATE_TOKEN_CANARY/);
});

it('verifies the retried body at the normal repository boundary before exposing evidence', async () => {
    const current = { ...input, changedFiles: [{ path: 'source.py', status: 'modified' as const }] };
    const fallback = transport(), events: PurposeSourceTiming[] = [];
    let blobCalls = 0;
    const f = vi.fn(async (url, init) => String(url).includes('/blobs/')
        ? (++blobCalls === 1 ? new Response(null, { status: 503 }) : new Response('PRIVATE_WRONG_BODY_CANARY'))
        : fallback(url, init));
    const backend = createGitHubPurposeRepositoryBackend(current, { fetchFn: f, onSourceTiming: e => events.push(e) });
    const repository = await createPurposeRepository(current, backend, { signal: signal() });
    try {
        const target = repository.initial().changed.find(item => item.side === 'head')!;
        await expect(repository.execute({ kind: 'inspect', targetId: target.id, clauseId: 'c', view: 'source', startLine: 1, endLine: 1, cursor: 0, literal: '' }))
            .rejects.toThrow('localization_blob_invalid');
        expect(blobCalls).toBe(2);
        expect(events).toContainEqual(expect.objectContaining({ operation: 'blob_checks', attempt: null, reason: 'integrity', outcome: 'failure' }));
        expect(JSON.stringify(events)).not.toContain('PRIVATE_WRONG_BODY_CANARY');
    } finally { repository.dispose(); }
});

it('emits the bounded timing contract from the normal runtime without verbose analysis diagnostics', async () => {
    const f = transport(), log = vi.spyOn(console, 'info').mockImplementation(() => {});
    vi.stubGlobal('fetch', f);
    const correlation = '12de46cf-1155-4284-b387-088f5ee38930';
    const options = createRuntimePurposeOptions(input, {
        env: { AGENTPROOF_PURPOSE_PROVIDER: 'openai', OPENAI_API_KEY: 'PRIVATE_KEY_CANARY' }, requestCorrelation: correlation,
        token: 'PRIVATE_TOKEN_CANARY', readCurrentInput: async () => input,
    });
    await options.localization!.backend.manifest('head', head, signal());
    const events = log.mock.calls.filter(([name]) => name === 'agentproof_source_timing').map(([,data]) => JSON.parse(String(data)));
    expect(events).toContainEqual(expect.objectContaining({
        version: 1, requestCorrelation: correlation, operation: 'tree_metadata', attempt: 1, outcome: 'success',
        status: 200, elapsedMs: expect.any(Number), remoteWaitMs: expect.any(Number),
        localProcessingMs: expect.any(Number), checksMs: expect.any(Number), unmeasuredMs: expect.any(Number),
    }));
    expect(JSON.stringify(events)).not.toMatch(/PRIVATE_|acme|source\.py|[a-f0-9]{40}/);
});

it('keeps actual blank lines in a CRLF prefix without inventing an EOF or skipping a wider reread',async()=>{
 const prefix=['first\r\n\r','\n','last useful line\r','\n','unfinished'];
 const content=prefix.join('')+'x'.repeat(270000),raw=Buffer.from(content);
 const blobSha=createHash('sha1').update('blob '+raw.length+'\0').update(raw).digest('hex');
 const fetchFn=vi.fn(async()=>new Response(new ReadableStream<Uint8Array>({
  start(controller){for(const chunk of prefix)controller.enqueue(Buffer.from(chunk));controller.enqueue(raw.subarray(Buffer.byteLength(prefix.join(''))));controller.close();}
 })));
 const backend=createGitHubPurposeRepositoryBackend(input,{fetchFn});
 const file={path:'source.py',blobSha,mode:'100644' as const,size:raw.length};
 const repository=await createPurposeRepository({...input,changedFiles:[{path:file.path,status:'modified'}]},
  {...backend,manifest:async(_side,revision)=>({repository:'acme/jobs',revision,treeSha:tree,complete:true,entries:[file]})},{signal:signal()});
 try {
  const target=repository.initial().changed.find(e=>e.side==='head')!;
  const inspect=(startLine:number,endLine:number)=>repository.execute({kind:'inspect',targetId:target.id,clauseId:'c',view:'source',startLine,endLine,cursor:0,literal:''});
  const prefixResult=await inspect(1,2);
  expect(prefixResult.lineCount).toBeNull();
  expect(prefixResult.evidence[0]).toMatchObject({startLine:1,endLine:2,content:'first\n'});
  expect((await inspect(2,2)).evidence[0].content).toBe('');
  expect(fetchFn).toHaveBeenCalledTimes(1);
  const wider=await inspect(2,3);
  expect(wider.lineCount).toBeNull();
  expect(wider.evidence[0]).toMatchObject({startLine:2,endLine:3,content:'\nlast useful line'});
  expect(fetchFn).toHaveBeenCalledTimes(2);
 } finally {repository.dispose();}
});
