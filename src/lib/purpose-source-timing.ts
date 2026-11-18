export type PurposeSourceOperation = 'repository_metadata' | 'commit_metadata' | 'tree_metadata' | 'blob' | 'manifest_checks' | 'blob_checks';
export type PurposeSourceReason = 'http' | 'attempt_timeout' | 'transport_timeout' | 'deadline' | 'cancelled' | 'access' | 'budget' | 'integrity' | 'body' | 'unknown';
export type PurposeSourceTiming = {
    version: 1;
    operation: PurposeSourceOperation;
    attempt: 1 | 2 | null;
    outcome: 'success' | 'failure' | 'abort';
    status: number | null;
    reason: PurposeSourceReason | null;
    elapsedMs: number;
    remoteWaitMs: number;
    localProcessingMs: number;
    checksMs: number;
    unmeasuredMs: number;
};
export type PurposeSourceTimingSink = (event: PurposeSourceTiming) => void;

/** Async wait includes scheduling and can overlap other runtime work. Sync spans are elapsed wall time. */
export function startPurposeSourceTiming(operation: PurposeSourceOperation, attempt: 1 | 2 | null, sink?: PurposeSourceTimingSink) {
    const start = performance.now();
    const timing = { remoteWaitMs: 0, localProcessingMs: 0, checksMs: 0 };
    type Slot = keyof typeof timing;
    return {
        sync<T>(slot: Slot, work: () => T): T {
            const at = performance.now();
            try { return work(); } finally { timing[slot] += performance.now() - at; }
        },
        async wait<T>(slot: Slot, work: () => Promise<T>): Promise<T> {
            const at = performance.now();
            try { return await work(); } finally { timing[slot] += performance.now() - at; }
        },
        finish(status: number | null = null, reason: PurposeSourceReason | null = null, aborted = false) {
            if (!sink) return;
            const elapsedMs = Math.max(0, performance.now() - start);
            const unmeasuredMs = Math.max(0, elapsedMs - timing.remoteWaitMs - timing.localProcessingMs - timing.checksMs);
            try {
                sink({ version: 1, operation, attempt, outcome: aborted ? 'abort' : reason ? 'failure' : 'success',
                    status, reason, elapsedMs, ...timing, unmeasuredMs });
            } catch { /* Observability cannot affect source access. */ }
        }
    };
}
