/** Opt-in server-side synthetic experiment; never imported by a service route. */
import {mkdir,open,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {createWriterComparison,freezeReaderAnalysis,prepareWriter,prepareFormattedFinal} from './purpose-writer-comparison';
import {writerComparisonCases} from './purpose-writer-comparison-fixtures';

export async function runSyntheticWriterComparison(options:{mode:'mock'|'live-synthetic';outputDirectory:string;apiKey?:string;fetchFn?:typeof fetch}){
 const cases=writerComparisonCases(),attemptPlan=cases.flatMap(s=>['B','C'].map(arm=>({caseId:s.id,arm,analysisHash:freezeReaderAnalysis(s.analysis).hash}))),
  planHash=createHash('sha256').update(JSON.stringify(attemptPlan)).digest('hex');
 await mkdir(options.outputDirectory,{recursive:true,mode:0o700});
 // An existing ledger must be reviewed, never silently resumed/retried; reserve all12 slots before any live call.
 const ledger=await open(join(options.outputDirectory,'attempt-ledger.json'),'wx',0o600);
 await ledger.writeFile(JSON.stringify({mode:options.mode,planHash,attemptPlan,maxCalls:12,retries:0},null,2));await ledger.close();
 const write=async(name:string,data:unknown)=>writeFile(join(options.outputDirectory,name),JSON.stringify(data,null,2)+'\n',{mode:0o600});
 if(options.mode==='live-synthetic'&&!options.apiKey?.trim()){
  const result={status:'BLOCKED',code:'server_credential_unavailable',actualProviderCalls:0,mode:options.mode,planHash};await write('summary.json',result);return result;
 }
 const fetchFn=options.mode==='mock'?async(_url:Parameters<typeof fetch>[0],init?:RequestInit)=>{
  const body=JSON.parse(String(init?.body)),writer=body.text.format.name==='reader_comparison_v1',packet=JSON.parse(body.input[1].content);
  let value:unknown;
  if(writer)value={status:'ok',units:packet.units.map((u:any)=>({clauseId:u.clauseId,title:null,changes:u.statements.filter((s:any)=>s.address.startsWith('change:')).map((s:any)=>({text:s.text,from:[s.address]})),essentials:[]}))};
  else {const s=cases.find(s=>(s.finalRequest.spec as any).sourceBundleHash===packet.spec.sourceBundleHash)!;value=structuredClone(s.baselineWire);(value as any).units.forEach((u:any)=>u.readerPresentation={title:null,changes:u.readerPoints.map((p:any,i:number)=>({text:p.text,from:['change:'+i]})),essentials:[]});}
  return new Response(JSON.stringify({model:'deepseek-flash',status:'completed',usage:{input_tokens:100,output_tokens:20,total_tokens:120,output_tokens_details:{reasoning_tokens:12}},output:[{type:'message',phase:'final_answer',status:'completed',content:[{type:'output_text',text:JSON.stringify(value)}]}]}),{status:200});
 }:options.fetchFn;
 const session=createWriterComparison({apiKey:options.mode==='mock'?'synthetic-mock':options.apiKey!,fetchFn}),rows=[];
 const start=performance.now();
 for(const s of cases){
  const f=freezeReaderAnalysis(s.analysis),signal=new AbortController().signal,c=prepareWriter(f,signal),b=prepareFormattedFinal(s.finalRequest,signal);
  // Input and prompt digests only; never persist provider request/response or reasoning.
  await write(s.id+'-manifest.json',{origin:s.origin,baseline:'authored_synthetic_not_model',analysisHash:f.hash,B:{bodyHash:createHash('sha256').update(b.bodyJson).digest('hex')},C:{inputHash:c.inputHash,promptHash:c.promptHash,schemaHash:c.schemaHash},wholeAnalysisElapsedMs:null});
  for(const arm of ['B','C'] as const){
   const result=await session.run(s,arm,{signal,deadlineAt:performance.now()+300000});rows.push(result.metrics);
   // All output is synthetic reader prose and original synthetic analysis; no raw Responses envelope.
   await write(s.id+'-'+arm+'.json',{...result,origin:'synthetic',timingScope:'isolated_call_not_whole_analysis',semanticVerification:'human_review_required',originalAnalysis:s.analysis});
   await write('measurements.json',rows);
  }
 }
 const summary={status:'COMPLETE',mode:options.mode,planHash,attempts:rows.length,actualProviderCalls:options.mode==='mock'?0:rows.reduce((n,r)=>n+r.extraCalls,0),mockCalls:options.mode==='mock'?rows.reduce((n,r)=>n+r.extraCalls,0):0,successes:rows.filter(r=>r.outcome==='ok').length,denominator:rows.length,totalComparisonWallMs:performance.now()-start,wholeAnalysisTime:'UNKNOWN',qualityVerdict:'NOT_EVALUATED',productionChanged:false};
 await write('summary.json',summary);return summary;
}
