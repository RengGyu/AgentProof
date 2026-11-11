/** Explicit server/CLI experiment only. No application route, stored-schema change or runtime import. */
import {createHash} from 'node:crypto';
import {contract,object,array,str,strings,enumeration} from '../src/lib/purpose-schema';
import {isPurposeReview,safePurposeReviewText} from '../src/lib/purpose-summary';
import {purposeResponseText,boundedPurposeJson,purposeWireSchema,type PurposeProviderRequest} from '../src/lib/purpose-provider';
import {prepareDeepSeekPurposeRequest,decodeDeepSeekPurposeResponse,readDeepSeekUsage,DEEPSEEK_PURPOSE_PROFILE} from '../src/lib/purpose-provider-deepseek';
import {validatePurposeUnits,type PurposeReview,type PurposeSpec,type PurposeEvidence,type PurposeUnitProposal} from '../src/lib/purpose-contract';
import {withPaidAnalysis,assertPaidAnalysisScope} from '../src/lib/paid-budget';

const hash=(v:unknown)=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
export interface ComparisonCase {id:string;origin:'synthetic';analysis:PurposeReview;finalRequest:PurposeProviderRequest;baselineWire:unknown;analysisElapsedMs:number|null;}
import {freezeReaderAnalysis,projectWriter,prepareWriter,editing,presentationSchema} from '../src/lib/purpose-reader-writing';
export {freezeReaderAnalysis,projectWriter,prepareWriter} from '../src/lib/purpose-reader-writing';
/** B changes the experimental final wire only; E is unchanged and its analysis can differ from F. */
export function prepareFormattedFinal(request:PurposeProviderRequest,signal:AbortSignal){
 if(request.stage!=='assess'||request.flow!=='explore_final_v1'||request.finalFormat!=='purpose_units_v2')throw new Error('comparison_final_required');
 const base=prepareDeepSeekPurposeRequest(request,DEEPSEEK_PURPOSE_PROFILE,signal),body=JSON.parse(base.bodyJson),schema=JSON.parse(base.schemaJson),row=schema.properties.units.items;
 row.properties.readerPresentation=presentationSchema;row.required.push('readerPresentation');
 const original=body.input[0].content as string,split=original.indexOf(' Judge the cited core change'),language=original.indexOf(' Write reader-facing prose');
 if(split<0||language<split)throw new Error('comparison_prompt_contract_changed');
 const protection=' supports means the cited change fits; contradicts requires actual conflict; unknown means missing material evidence or unclear intent. Preserve counterevidence, required conditions and exceptions. Use before evidence for transition claims. ';
 body.input[0].content=original.slice(0,split).replace('readerPoints, evidenceNotes.','readerPoints, evidenceNotes, readerPresentation.')+protection+
  'After assessing the evidence, express those results in readerPresentation using the reader questions below. Do not change your analysis to make prose simpler. readerPresentation has title (Block or null), changes and essentials (Block arrays). A Block has text and from. Addresses refer to that response unit: change:n=readerPoints, note:n=evidenceNotes, scope:n=scopeNotes, summary:0=changeSummary. Only addresses that exist in that unit are allowed. '+editing[request.reportLanguage??'en']+original.slice(language);
 body.text.format.schema=purposeWireSchema(schema);
 return {...base,bodyJson:JSON.stringify(body),comparisonSchema:schema,request:structuredClone(request)};
}
function reviewFromUnits(request:PurposeProviderRequest,value:PurposeUnitProposal):PurposeReview{
 const spec=request.spec as PurposeSpec,evidence=request.evidence as PurposeEvidence[];
 return {version:1,flow:'explore_final_v1',locale:request.reportLanguage??'en',headSha:spec.headSha,baseSha:spec.baseSha,
  clauses:value.units.map(u=>({clauseId:'pc_'+hash(u.candidateClauseIds).slice(0,24),goalId:'pg_'+hash(u.candidateClauseIds).slice(0,24),purpose:u.purpose,implementation:u.implementation,evidenceRefs:[...u.evidenceRefs],counterEvidenceRefs:[...u.counterEvidenceRefs],
   intentMembers:u.candidateClauseIds.map(id=>{const c=spec.goals.flatMap(g=>g.clauses).find(c=>c.id===id)!;return {clauseId:c.id,purpose:c.expectedObservable,conditions:[...c.conditions],exceptions:[...c.exceptions]};}),
   ...(u.changeSummary?{changeSummary:u.changeSummary}:{}),scopeNotes:u.scopeNotes??[],changeDescriptions:u.changeObservations.map(o=>({text:o.text,evidenceRefs:[...o.evidenceRefs]})),testDescriptions:u.testObservations.map(o=>({text:o.text,evidenceRefs:[...o.evidenceRefs]})),...(u.evidenceNotes?.length?{evidenceNotes:u.evidenceNotes}:{})})),
  references:evidence.map(({id,path,side,revision,startLine,endLine})=>({id,path,side,revision,startLine,endLine}))};
}
export function decodeFormattedFinal(prepared:ReturnType<typeof prepareFormattedFinal>,raw:any,s:ComparisonCase,signal:AbortSignal){
 signal.throwIfAborted();if(hash(prepared.request)!==hash(s.finalRequest))throw new Error('comparison_input_mismatch');
 const text=purposeResponseText(raw?.output);if(Buffer.byteLength(text)>256000)throw new Error('comparison_output_bound');
 let value:any;try{value=JSON.parse(text);}catch{throw new Error('comparison_json_invalid');}
 if(!contract<any>(prepared.comparisonSchema)(value))throw new Error('comparison_final_invalid');
 const presentations=value.units.map((u:any)=>u.readerPresentation);
 const analysisWire={...value,units:value.units.map(({readerPresentation:_presentation,...unit}:any)=>unit)};
 const decoded=decodeDeepSeekPurposeResponse(prepared,{...raw,output:[{type:'message',content:[{type:'output_text',text:JSON.stringify(analysisWire)}]}]},signal);
 const request=s.finalRequest;
 const units=validatePurposeUnits(decoded.value,request.spec as PurposeSpec,request.evidence as PurposeEvidence[],(request.coverage as any)?.candidateCounterEvidence??[]);
 const analysis=reviewFromUnits(request,units),f=freezeReaderAnalysis(analysis);
 const writing={status:'ok',units:units.units.flatMap((u,i)=>{const clauseId=analysis.clauses[i].clauseId;return f.tables[clauseId]?[{clauseId,...presentations[i]}]:[];})};
 return {analysis,presentation:projectWriter(f,writing),usage:decoded.usage};
}

type Outcome='ok'|'cannot_write'|'http_error'|'invalid_output'|'incomplete'|'usage_unknown'|'transport_error'|'unauthorized'|'deadline'|'aborted'|'credential_missing';
type Usage=ReturnType<typeof readDeepSeekUsage>;
export function createWriterComparison(options:{apiKey:string;fetchFn?:typeof fetch;authorize?:(signal:AbortSignal)=>Promise<boolean>}){
 const attempted=new Set<string>();
 return {async run(s:ComparisonCase,arm:'B'|'C',control:{signal:AbortSignal;deadlineAt:number}){
  const key=s.id+':'+arm;if(attempted.has(key)||attempted.size>=12)throw new Error('comparison_attempt_limit');attempted.add(key);
  return withPaidAnalysis('writer-comparison:'+key,async()=>{
  const start=performance.now(),f=freezeReaderAnalysis(s.analysis),remaining=control.deadlineAt-start;
  let outcome:Outcome='invalid_output',usage:Usage|null=null,status:number|null=null,providerMs:number|null=null,parseMs:number|null=null,authorizeMs=0,callMade=false;
  let presentation:ReturnType<typeof projectWriter>|undefined,analysis:PurposeReview|undefined;
  const controller=new AbortController(),signal=AbortSignal.any([control.signal,controller.signal]);
  const timer=setTimeout(()=>controller.abort(),Math.max(0,remaining));timer.unref?.();
  const authorize=async()=>{assertPaidAnalysisScope();signal.throwIfAborted();const t=performance.now();try{if(options.authorize&&!await options.authorize(signal))throw new Error('comparison_unauthorized');}finally{authorizeMs+=performance.now()-t;}signal.throwIfAborted();};
  let onAbort=()=>{};
  try{
   if(!Number.isFinite(control.deadlineAt)||remaining<=0){outcome='deadline';throw new Error();}
   signal.throwIfAborted();
   if(arm==='C'&&!f.view.units.length){presentation=projectWriter(f,{status:'ok',units:[]});outcome='ok';}
   else {
   if(!options.apiKey.trim()){outcome='credential_missing';throw new Error();}
   const prepared=arm==='B'?prepareFormattedFinal(s.finalRequest,signal):prepareWriter(f,signal);
   const exchange=(async()=>{
    await authorize();signal.throwIfAborted();callMade=true;
    const t=performance.now();const response=await (options.fetchFn??fetch)('https://api.deepseek.com/responses',{method:'POST',redirect:'error',signal,headers:{'Content-Type':'application/json',Authorization:`Bearer ${options.apiKey}`},body:prepared.bodyJson});status=response.status;
    if(!response.ok){await response.body?.cancel().catch(()=>{});outcome='http_error';throw new Error();}
    const raw=await boundedPurposeJson(response,signal);providerMs=performance.now()-t;
    try{usage=readDeepSeekUsage(raw?.usage);if(usage.input>1048576||usage.output>32768)throw new Error();}catch{usage=null;outcome='usage_unknown';throw new Error();}
    if(raw.model!=='deepseek-flash'){outcome='invalid_output';throw new Error();}
    if(raw.status!=='completed'){outcome='incomplete';throw new Error();}
    await authorize();signal.throwIfAborted();const parsed=performance.now();
    try{
     if(arm==='B'){const result=decodeFormattedFinal(prepared as ReturnType<typeof prepareFormattedFinal>,raw,s,signal);analysis=result.analysis;presentation=result.presentation;}
     else {const text=purposeResponseText(raw.output);if(Buffer.byteLength(text)>256000)throw new Error();presentation=projectWriter(f,JSON.parse(text));}
    }finally{parseMs=performance.now()-parsed;}
    signal.throwIfAborted();outcome=presentation.status==='ok'?'ok':'cannot_write';
   })();exchange.catch(()=>{});
   const abort=new Promise<never>((_,reject)=>{onAbort=()=>reject(new Error());signal.addEventListener('abort',onAbort,{once:true});if(signal.aborted)onAbort();});
   await Promise.race([exchange,abort]);
   }
  }catch(error){
   if(signal.aborted)outcome=controller.signal.aborted?'deadline':'aborted';
   else if(error instanceof Error&&error.message==='comparison_unauthorized')outcome='unauthorized';
   else if(outcome==='invalid_output'&&status===null)outcome='transport_error';
   presentation=undefined;analysis=undefined;
  }finally{clearTimeout(timer);signal.removeEventListener('abort',onAbort);}
  const wallMs=performance.now()-start;
  return {metrics:{caseId:s.id,origin:s.origin,arm,outcome:outcome as Outcome,httpStatus:status as number|null,wallMs,providerMs:providerMs as number|null,parseMs:parseMs as number|null,authorizeMs,usage:usage as Usage|null,extraCalls:callMade?1:0,
   analysisHash:f.hash,analysisUnchanged:hash(s.analysis)===f.hash,analysisRegenerated:arm==='B',deadlineRemainingMs:Math.max(0,control.deadlineAt-performance.now()),
   finalInputHash:hash(s.finalRequest),profileHash:hash(DEEPSEEK_PURPOSE_PROFILE),
   analysisLinksAndVerdicts:analysis?hash(analysis.clauses.map(c=>({members:c.intentMembers?.map(m=>m.clauseId).sort(),implementation:c.implementation,evidenceRefs:c.evidenceRefs,counterEvidenceRefs:c.counterEvidenceRefs})))===hash(s.analysis.clauses.map(c=>({members:c.intentMembers?.map(m=>m.clauseId).sort(),implementation:c.implementation,evidenceRefs:c.evidenceRefs,counterEvidenceRefs:c.counterEvidenceRefs})))?'same':'changed':null,
   estimatedSequentialTotalMs:arm==='C'&&s.analysisElapsedMs!==null?s.analysisElapsedMs+wallMs:null,invoiceUsd:'UNKNOWN' as const},presentation,analysis};
  });
 }};
}
