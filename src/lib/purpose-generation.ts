import {randomUUID} from 'node:crypto';
import {paidProviderCall,recordPaidGenerationRetryWait,type PaidUsage} from './paid-budget';
import {observePurposeMeasurement,type PurposeGenerationObservation,type PurposeGenerationStage} from './purpose-measurement';
import {checkPurposeDeadline,untilSourceAbort} from './purpose-timeout';

export const PURPOSE_GENERATION_FIRST_BACKOFF_MS=200;
/** Longest wait a provider's retry-after can ask for before the one retry. */
export const PURPOSE_GENERATION_RETRY_AFTER_CAP_MS=10_000;
/** Statuses retried once. 529 is Claude's overloaded status; GPT does not send it. 429 is a rate limit.
 * The paid ledger accepts retry_planned only for these (supabase/migrations/202612150001_*). */
export const PURPOSE_GENERATION_RETRY_STATUSES=[429,502,503,504,529] as const;
const retryStatus=new Set<number>(PURPOSE_GENERATION_RETRY_STATUSES);

/** Delay before the one retry: a 429's retry-after seconds, capped; otherwise the first backoff step. */
export function purposeGenerationRetryDelayMs(status:number,headers:Headers):number {
    if(status!==429)return PURPOSE_GENERATION_FIRST_BACKOFF_MS;
    const value=headers.get('retry-after')?.trim()??'';
    if(!/^\d+(?:\.\d+)?$/.test(value))return PURPOSE_GENERATION_FIRST_BACKOFF_MS;
    return Math.min(PURPOSE_GENERATION_RETRY_AFTER_CAP_MS,Math.max(PURPOSE_GENERATION_FIRST_BACKOFF_MS,Math.ceil(Number(value)*1000)));
}

/** Wait the planned delay before the first (and only) retry; the analysis deadline aborts it. */
async function waitForRetry(signal:AbortSignal,delayMs:number) {
    let timer:ReturnType<typeof setTimeout>|undefined;
    try{
        await untilSourceAbort(signal,()=>new Promise<void>(resolve=>{timer=setTimeout(resolve,delayMs);}));
    }finally{clearTimeout(timer);}
}

/** A logical generation can send at most two identical POSTs, each with its own durable reservation. */
export async function paidPurposeGeneration<T>(options:{
    stage:PurposeGenerationStage;
    provider?:'openai'|'anthropic';
    model:string;
    signal:AbortSignal;
    deadlineSignal?:AbortSignal;
    admission:PaidUsage;
    retryExposureCeiling?:PaidUsage;
    authorize:(signal:AbortSignal)=>Promise<void>;
    fetchHeaders:(signal:AbortSignal)=>Promise<Response>;
    process:(response:Response,signal:AbortSignal)=>Promise<T>;
    usage:(result:T)=>PaidUsage|null;
}):Promise<T> {
    const {signal,retryExposureCeiling}=options;
    const requestId=retryExposureCeiling?randomUUID():undefined;
    const observe=(attempt:1|2,data:PurposeGenerationObservation)=>{
        if(requestId)observePurposeMeasurement(()=>({kind:'generation',stage:options.stage,requestId,attempt,...data}));
    };
    const send=async(attempt:1|2)=>{
        let status:number|null=null,callId:string|undefined,retryDelayMs=PURPOSE_GENERATION_FIRST_BACKOFF_MS;
        let decision:'processed'|'failed'|'retry_planned'='failed';
        checkPurposeDeadline(signal);
        try{
            const result=await paidProviderCall({
                provider:options.provider??'openai',model:options.model,admission:options.admission,
                deadlineSignal:retryExposureCeiling?signal:options.deadlineSignal,
                ...(retryExposureCeiling&&requestId?{wireAttempt:{
                    exposureCeiling:retryExposureCeiling,
                    identity:{requestId,attempt,stage:options.stage==='write'?'writer':'analysis'},
                    settlement:()=>({decision,status}),
                    observe:data=>{if(data.transition==='reserved')callId=data.callId;observe(attempt,data);},
                }}:{}),
                invoke:async(budgetSignal,markDispatched)=>{
                    const joined=AbortSignal.any([signal,budgetSignal]);
                    await options.authorize(joined);
                    if(retryExposureCeiling)checkPurposeDeadline(signal);
                    joined.throwIfAborted();
                    if(retryExposureCeiling)markDispatched();
                    const response=await options.fetchHeaders(joined);
                    status=response.status;
                    observe(attempt,{transition:'headers',status});
                    if(retryExposureCeiling&&attempt===1&&retryStatus.has(status)&&!response.bodyUsed&&!response.body?.locked){
                        // No usage is assumed for a gateway or rate-limit response. Keep the first reservation
                        // and discard the unread body without waiting on its stream or cancellation.
                        if(response.body)void response.body.cancel().catch(()=>{});
                        checkPurposeDeadline(signal);
                        joined.throwIfAborted();
                        decision='retry_planned';
                        retryDelayMs=purposeGenerationRetryDelayMs(status,response.headers);
                        observe(attempt,{transition:'retry_planned',status,plannedWaitMs:retryDelayMs});
                        return {retry:true as const,status};
                    }
                    const value=await options.process(response,joined);
                    if(retryExposureCeiling)checkPurposeDeadline(signal);
                    joined.throwIfAborted();
                    decision='processed';
                    return {retry:false as const,value};
                },
                usage:result=>result.retry?null:options.usage(result.value),
            });
            observe(attempt,{transition:'finished',reason:result.retry?'retry_planned':'processed',...(status===null?{}:{status})});
            return {...result,callId,retryDelayMs};
        }catch(error){
            observe(attempt,{transition:'finished',reason:'failed',...(status===null?{}:{status})});
            throw error;
        }
    };
    const first=await send(1);
    if(!first.retry)return first.value;
    const started=performance.now();
    let waited=false;
    try{await waitForRetry(signal,first.retryDelayMs);waited=true;}
    finally{
        const waitMs=Math.max(0,Math.ceil(performance.now()-started));
        const outcome=waited?'elapsed':'aborted';
        observe(1,{transition:'retry_wait',status:first.status,waitMs,reason:outcome});
        if(!first.callId)throw new Error('purpose_provider_http');
        try{await recordPaidGenerationRetryWait(first.callId,outcome,waitMs);}
        catch(error){observe(1,{transition:'ledger_failed',callId:first.callId,reason:'retry_wait'});throw error;}
    }
    checkPurposeDeadline(signal);
    const last=await send(2);
    if(last.retry)throw new Error('purpose_provider_http'); // send(2) is terminal.
    return last.value;
}
