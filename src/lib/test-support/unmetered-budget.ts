import {randomUUID} from 'node:crypto';
/** Only for pre-existing provider/evidence unit fixtures. Budget boundary tests
 * use the real module and durable SQL; this helper is never imported by runtime.
 * A strict generation still gets a call ID, so its one retry runs as it would with the ledger. */
export const unmeteredBudgetFixture = {
  withPaidAnalysis: async <T>(_key: string, work: () => Promise<T>) => work(),
  paidProviderCall: async <T>(options: {invoke:(signal:AbortSignal,markDispatched:()=>void)=>Promise<T>;wireAttempt?:{observe:(event:{transition:'reserved';callId:string;reserveMilliKrw:number})=>void}}) => {
    options.wireAttempt?.observe({transition:'reserved',callId:randomUUID(),reserveMilliKrw:0});
    return options.invoke(new AbortController().signal,()=>{});
  },
  recordPaidGenerationRetryWait: async () => {},
  budgetedOpenAIFetch: (url:string,init:RequestInit,fetchFn:typeof fetch=fetch) => fetchFn(url,init)
};
