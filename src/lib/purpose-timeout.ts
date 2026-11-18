/** Timer provenance is process-private and follows the original abort reason, never message text. */
export type PurposeTimeoutOrigin = 'analysis_deadline' | 'localization_deadline' | 'provider_timeout' | 'source_read_deadline' | 'source_manifest_deadline' | 'source_attempt_timeout' | 'budget_call_timeout';
const origins=new Set(['analysis_deadline','localization_deadline','provider_timeout','source_read_deadline','source_manifest_deadline','source_attempt_timeout','budget_call_timeout']);
const reasons = new WeakMap<object,{timeoutOrigin:PurposeTimeoutOrigin;timeoutMs:number;timeoutElapsedMs:number}>();
const deadlineChecks = new WeakMap<AbortSignal,()=>void>();
export function recordPurposeTimeout<T extends Error>(error:T, origin:PurposeTimeoutOrigin, ms:number, started:number):T {
 if(!origins.has(origin)||!Number.isSafeInteger(ms)||ms<0||!Number.isFinite(started))return error;
 if(!reasons.has(error))reasons.set(error,{timeoutOrigin:origin,timeoutMs:ms,timeoutElapsedMs:Math.max(0,Math.round(performance.now()-started))});
 return error;
}
export function purposeTimeoutMetadata(error:unknown) {return error instanceof Error?reasons.get(error):undefined;}
/** Enforce known elapsed boundaries even before a delayed timer callback runs. */
export function checkPurposeDeadline(signal:AbortSignal) {
 signal.throwIfAborted();
 deadlineChecks.get(signal)?.();
 signal.throwIfAborted();
}
export function purposeDeadline(ms:number,origin:PurposeTimeoutOrigin,parent?:AbortSignal) {
 const controller=new AbortController(),started=performance.now();
 const expire=()=>controller.abort(recordPurposeTimeout(new DOMException('','TimeoutError'),origin,ms,started));
 const timer=setTimeout(expire,ms);
 timer.unref?.();
 const signal=parent?AbortSignal.any([parent,controller.signal]):controller.signal;
 const dispose=()=>{clearTimeout(timer);deadlineChecks.delete(signal);signal.removeEventListener('abort',dispose);};
 deadlineChecks.set(signal,()=>{
  if(parent)checkPurposeDeadline(parent);
  if(performance.now()-started>=ms)expire();
 });
 if(signal.aborted)dispose();else signal.addEventListener('abort',dispose,{once:true});
 return {signal,dispose};
}

export function transportTimedOut(error: unknown) {
    if (error instanceof DOMException && error.name === 'TimeoutError') return true;
    const cause = error instanceof TypeError ? error.cause : undefined;
    return cause instanceof Error && 'code' in cause &&
        ['UND_ERR_CONNECT_TIMEOUT', 'UND_ERR_HEADERS_TIMEOUT', 'UND_ERR_BODY_TIMEOUT'].some(code => code === cause.code);
}
export async function untilSourceAbort<T>(signal: AbortSignal, work: () => Promise<T>): Promise<T> {
    checkPurposeDeadline(signal);
    let onAbort!: () => void;
    const aborted = new Promise<never>((_, reject) => {
        onAbort = () => reject(signal.reason);
        signal.addEventListener('abort', onAbort, { once: true });
    });
    try {
        const value = await Promise.race([aborted, work()]);
        checkPurposeDeadline(signal);
        return value;
    } finally { signal.removeEventListener('abort', onAbort); }
}
