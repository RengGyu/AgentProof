import type {PaidWireLedgerEvent} from './paid-budget';
import {AsyncLocalStorage} from 'node:async_hooks';
import {createHash} from 'node:crypto';

type Implementation = 'supports'|'contradicts'|'unknown';
type Comparison = 'current'|'preservation'|'uncertain';
export type PurposeIntentObservation={missing:boolean;ambiguous:boolean;confirmed:{memberId:string;prBodySpanId:string;linkedIssueSpanId:string}[]};
export type PurposeGenerationStage='purpose'|'locate'|'assess'|'check'|'write';
export type PurposeGenerationObservation =
    | PaidWireLedgerEvent
    | {transition:'headers';status:number}
    | {transition:'retry_planned';status:number;plannedWaitMs:number}
    | {transition:'retry_wait';status:number;waitMs:number;reason:'elapsed'|'aborted'}
    | {transition:'finished';status?:number;reason:'processed'|'retry_planned'|'failed'};
type MeasurementEvent =
    | {kind:'trim';variant:string;path:(string|number)[];normalizedHash:string;rowId?:string;readerRowPath?: (string|number)[]}
    | {kind:'spec';members:{goalIndex:number;clauseIndex:number;memberId:string}[]}
    | {kind:'qualifier';memberIds:string[];memberId:string;qualifierId:string;qualifierKind:'condition'|'exception';
       requiresPriorState:boolean;unmodified?:true;comparison:Comparison|null;proposed:Implementation|null;head:boolean;base:boolean;removedRefs:number;evidenceRefs:string[];
       result:'missing'|'nonpositive'|'missing_head'|'comparison_uncertain'|'missing_base'|'passed';followup?:true;tiebreak?:true}
    | {kind:'unit';unitIndex:number;memberIds:string[];proposed:Implementation;afterIntent:Implementation;afterQualifiers:Implementation;coreProposed?:Implementation;coreAfterIntent?:Implementation;intent?:PurposeIntentObservation;followup?:true;tiebreak?:true}
    | {kind:'row';rowId:string;memberIds:string[];implementation:Implementation}
    | {kind:'dual';samples:1|2;rows:{members:string[];a:Implementation;b:Implementation|null;agreement:string;conflictHint?:'a'|'b'}[];evidence:{a:number;b:number;union:number;omitted:number}}
    | ({kind:'generation';stage:PurposeGenerationStage;requestId:string;attempt:1|2}&PurposeGenerationObservation)
    | {kind:'restore';stage:string;items:number;entries:number;ids?:number}
    | {kind:'followup';targets:{memberId:string;qualifierId:string;open:'both'|'one'}[];outcome:'adopted'|'kept'|'failed';failure?:string;detail?:string;
       reads?:{requested:number;accepted:number;associated:number;added:number;outsideDiff:number;baseReads:number;rejected:{reason:string;count:number}[]};
       rejudged?:string[];samples?:{sample:'A'|'B';adopted:string[];kept:string[]}[];elapsedMs:number}
    | {kind:'tiebreak';members:{memberId:string;abstained:'A'|'B';core:Implementation|null;contradicts:boolean|null;outcome:'replaced'|'kept'|'failed';conflictShown?:boolean;failure?:string;detail?:string}[];elapsedMs:number}
    | {kind:'descriptionCheck';rows:number;outcome:'applied'|'none'|'skipped'|'failed';statuses:{rowId:string;clauseId:string;status:'same'|'differs'|'unclear'|'missing'|'invalid';invalid?:string;applied:boolean}[];failure?:string;detail?:string;elapsedMs:number}
    | {kind:'overflow'};
/** C is the core tie-break judgment of one member (E86); it is never a third sample of the report. */
export type PurposeMeasurementEvent = MeasurementEvent & {version:1;sample?:'A'|'B'|'C'};
const sampleScope = new AsyncLocalStorage<'A'|'B'|'C'>();
/** Tags events emitted while one of two parallel samples runs; no effect on the analysis. */
export function withPurposeMeasurementSample<T>(sample:'A'|'B'|'C',work:()=>T):T {
    return sampleScope.run(sample,work);
}
const scope = new AsyncLocalStorage<{emit:(event:PurposeMeasurementEvent)=>void;count:number}>();

/** Explicit process-local instrumentation. Neither the runtime nor a request can enable it. */
export function withPurposeMeasurement<T>(emit:(event:PurposeMeasurementEvent)=>void,work:()=>T):T {
    return scope.run({emit,count:0},work);
}
export const observingPurposeMeasurement=()=>scope.getStore()!==undefined;
export const purposeMeasurementHash=(value:unknown)=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
export function observePurposeMeasurement(make:()=>MeasurementEvent):void {
    const current=scope.getStore();
    if(!current||current.count>8192)return;
    try{
        const event=current.count++===8192?{kind:'overflow' as const}:make();
        const sample=sampleScope.getStore();
        current.emit({...event,version:1,...(sample?{sample}:{})});
    }catch{/* The subscriber cannot change the analyzed report. */}
}
