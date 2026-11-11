/** Isolated PR45 writer lab (not production): one real analysis, then sequential writer-only variants on the frozen result. */
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import Ajv from 'ajv';
import {buildGitHubPullRequestInput} from '../src/lib/github';
import {generateVerificationReportV2FromInput} from '../src/lib/verifier';
import {assessPurpose} from '../src/lib/purpose-assessment';
import {PurposeAnalysisError} from '../src/lib/purpose-runtime';
import {createDeepSeekPurposeProvider} from '../src/lib/purpose-provider-deepseek';
import {createPurposeReaderWriter} from '../src/lib/purpose-reader-writing';
import {readGitHubRepositoryPrivate} from '../src/lib/github-repository-visibility';
import {annotatePurposeFailure} from '../src/lib/purpose-failure';
import type {PullRequestInput} from '../src/lib/types';
import type {PurposeAssessmentOptions} from '../src/lib/purpose-assessment';
import {createGitHubPurposeRepositoryBackend} from '../src/lib/purpose-repository-github';
import {withPaidAnalysis} from '../src/lib/paid-budget';
import {purposeFailureDiagnostic} from '../src/lib/purpose-failure';
import {purposeResponseText,boundedPurposeJson,purposeWireSchema} from '../src/lib/purpose-provider';
import {readDeepSeekUsage} from '../src/lib/purpose-provider-deepseek';
import {safePurposeReviewText} from '../src/lib/purpose-summary';
import type {PurposeReview} from '../src/lib/purpose-contract';

export const LAB_DIR='/private/tmp/diffevidence-writer-pr45-claude-20261027';
export const WRITER_CAP=12;
export const REPO='RengGyu/agentproof-evaluation-fixtures',PR_URL='https://github.com/'+REPO+'/pull/45',HEAD='7709125b5f2fe51f376e3d52701d12607e3f4a5b';
const KEY_FILE='/Users/jeonggyuju/.paseo/uploads/upload_3680467b-98a3-4432-bd5f-6d13f31e37d5/Agentproof_Deepseek_API';
export const hash=(v:unknown)=>createHash('sha256').update(typeof v==='string'?v:JSON.stringify(v)).digest('hex');
const write=(name:string,value:unknown)=>{mkdirSync(LAB_DIR,{recursive:true,mode:0o700});writeFileSync(join(LAB_DIR,name),JSON.stringify(value,null,1),{mode:0o600});};
/** Key stays inside this process: read, trim, never returned, logged or written. */
function deepseekKey():string{const k=readFileSync(KEY_FILE,'utf8').trim();if(!/^sk-[A-Za-z0-9]{20,}$/.test(k))throw new Error('lab_key_shape');return k;}
function githubToken():string{return execFileSync('gh',['auth','token'],{encoding:'utf8'}).trim();}
type Ledger={analysisRuns:number;writerCalls:{n:number;label:string;case:string;outcome:string;wallMs:number}[]};
export function ledger():Ledger{const p=join(LAB_DIR,'ledger.json');return existsSync(p)?JSON.parse(readFileSync(p,'utf8')):{analysisRuns:0,writerCalls:[]};}
const saveLedger=(l:Ledger)=>write('ledger.json',l);

/** Numbers-only observation of each DeepSeek exchange (wall, status, usage). No body, prompt or reasoning kept. */
function observeDeepSeek(log:any[]){
 const original=globalThis.fetch;
 globalThis.fetch=(async(input:any,init?:any)=>{
  const url=String(input?.url??input);if(!url.startsWith('https://api.deepseek.com/'))return original(input,init);
  const started=performance.now(),entry:any={n:log.length+1,startedMs:Math.round(started)};log.push(entry);
  try{const response=await original(input,init);entry.status=response.status;entry.headersMs=Math.round(performance.now()-started);
   response.clone().json().then((b:any)=>{entry.wallMs=Math.round(performance.now()-started);entry.responseStatus=b?.status;entry.incompleteReason=b?.incomplete_details?.reason??null;entry.usage={input:b?.usage?.input_tokens??null,output:b?.usage?.output_tokens??null,reasoning:b?.usage?.output_tokens_details?.reasoning_tokens??null,cached:b?.usage?.input_tokens_details?.cached_tokens??null};},()=>{entry.wallMs=Math.round(performance.now()-started);entry.bodyUnread=true;});
   return response;}catch(error){entry.failed=true;entry.wallMs=Math.round(performance.now()-started);throw error;}
 }) as typeof fetch;
 return ()=>{globalThis.fetch=original;};
}

/** Runtime-equivalent options for this one private PR. The tenant grant is replaced only by the user's explicit approval for this
 * repository, head and provider; GitHub visibility is still re-read by repository id at every authorization, like the runtime. */
export function buildLabOptions(input:PullRequestInput,o:{key:string;token:string;repositoryId:number;refetch:()=>Promise<PullRequestInput|null>;readVisibility?:(signal?:AbortSignal)=>Promise<boolean|null>}):PurposeAssessmentOptions{
 if(input.repositoryPrivate!==true)throw new Error('lab_private_repository_expected');
 if(input.url!==PR_URL||input.sourceProvenance?.headSha!==HEAD)throw new Error('lab_scope_mismatch');
 if(!Number.isSafeInteger(o.repositoryId)||o.repositoryId<=0)throw new Error('lab_repository_id_invalid');
 const readVisibility=o.readVisibility??((signal?:AbortSignal)=>readGitHubRepositoryPrivate(REPO,o.token,{repositoryId:o.repositoryId,signal}));
 const approved=async(signal?:AbortSignal)=>{signal?.throwIfAborted();if(input.url!==PR_URL||input.sourceProvenance?.headSha!==HEAD)return false;const privateNow=await readVisibility(signal);signal?.throwIfAborted();return privateNow===true;};
 const anchor={requestCorrelation:'lab-pr45',repositoryHash:createHash('sha256').update(REPO.toLowerCase()).digest('hex'),pullRequestNumber:45};
 return {readerWriter:createPurposeReaderWriter({apiKey:o.key,anchor}),mode:'advisory',flow:'explore_final_v1',finalFormat:'purpose_units_v2',reportLanguage:'ko',
  provider:createDeepSeekPurposeProvider({apiKey:o.key,authorizePrivate:approved,callerAuthorizesAround:true}),authorizePrivate:approved,
  readCurrentInput:async()=>{if(!await approved())throw new Error('purpose_private_consent_required');const current=await o.refetch();if(!await approved())throw new Error('purpose_private_consent_required');return current;},
  localization:{mode:'ai',timingAnchor:anchor,backend:createGitHubPurposeRepositoryBackend(input,{token:o.token,privateAccess:{repositoryId:o.repositoryId,authorize:approved}}),onInvalid:({reason})=>{const cause=new Error(reason);annotatePurposeFailure(cause,{stage:'locate',phase:'validation'});throw new PurposeAnalysisError(cause);}}} as PurposeAssessmentOptions;
}

/** Exactly one real analysis (purpose/locate/final + production writer as baseline). Refuses to run twice. */
export async function runAnalysisOnce(){
 const l=ledger(),allowed=Number(process.env.LAB_ANALYSIS_ALLOWED??'1');if(l.analysisRuns>=allowed||existsSync(join(LAB_DIR,'analysis.json')))throw new Error('lab_analysis_already_run');
 if(l.writerCalls.length>=WRITER_CAP)throw new Error('lab_writer_cap');
 l.analysisRuns+=1;saveLedger(l);
 const token=githubToken(),key=deepseekKey(),calls:any[]=[],restore=observeDeepSeek(calls);
 const t0=performance.now();
 try{
  const input=await buildGitHubPullRequestInput(PR_URL,token,'',undefined,{expectedHeadSha:HEAD,purposeEvidence:true,now:()=>new Date()});
  if(!input||input.sourceProvenance?.headSha!==HEAD)throw new Error('lab_input_unavailable');
  const collectedMs=performance.now()-t0;
  const repositoryId=Number(execFileSync('gh',['api','repos/'+REPO,'--jq','.id'],{encoding:'utf8'}).trim());
  const local=input;
  const meta={url:PR_URL,headSha:input.sourceProvenance?.headSha,baseSha:input.sourceProvenance?.baseSha,title:input.title,descriptionBytes:Buffer.byteLength(input.description??''),files:input.changedFiles.map(f=>({path:f.path,status:f.status})),repositoryPrivate:input.repositoryPrivate,repositoryId};
  const options=buildLabOptions(local,{key,token,repositoryId,refetch:()=>buildGitHubPullRequestInput(PR_URL,token,'',undefined,{expectedHeadSha:HEAD,purposeEvidence:true,now:()=>new Date()})});
  const report=generateVerificationReportV2FromInput(local);
  let result:any,failure:any=null;
  try{result=await withPaidAnalysis('lab:pr45:'+Date.now(),()=>assessPurpose(local,report,options));}catch(error){failure=purposeFailureDiagnostic(error);}
  await new Promise(r=>setTimeout(r,300));
  const review:PurposeReview|undefined=result?.report?.purposeReview;
  const out={meta,collectedMs:Math.round(collectedMs),totalMs:Math.round(performance.now()-t0),assessmentMs:result?Math.round(result.metrics.totalMs):null,stageTimes:result?.metrics.stageTimes?.map((s:any)=>({stage:s.stage,elapsedMs:Math.round(s.elapsedMs)})),modelCalls:calls,failure,reviewHash:review?hash(review):null};
  write(`analysis-run-${l.analysisRuns}.json`,out);
  if(review)write('analysis.json',review);
  const l2=ledger();l2.writerCalls.push({n:l2.writerCalls.length+1,label:'production-writer-in-analysis',case:'pr45',outcome:review?.readerWriting?'ok':(failure?.stage==='write'?'failed':'not_reached'),wallMs:review?.readerWriting?.wallMs??0});saveLedger(l2);
  return out;
 }finally{restore();}
}

export type Variant={label:string;effort:'none'|'low'|'high'|'max';packet:(r:PurposeReview)=>{view:unknown;table:Record<string,Record<string,string[]>>};instructions:(locale:'ko'|'en')=>string;schema:(clauseIds:string[],addresses:string[])=>object};
/** One writer-only call on a frozen analysis. Structural checks only: unit IDs, address ownership, safe prose. */
export async function runWriter(variant:Variant,review:PurposeReview,caseId:string){
 const l=ledger();if(l.writerCalls.length>=WRITER_CAP)throw new Error('lab_writer_cap');
 const {view,table}=variant.packet(review),locale=(review.locale??'en') as 'ko'|'en',instructions=variant.instructions(locale),clauseIds=Object.keys(table),addresses=[...new Set(Object.values(table).flatMap(t=>Object.keys(t)))],schema=variant.schema(clauseIds,addresses);
 const body={model:'deepseek-flash',input:[{role:'system',content:instructions},{role:'user',content:JSON.stringify(view)}],reasoning:{effort:variant.effort},text:{format:{type:'json_schema',name:'reader_lab_v1',schema:purposeWireSchema(schema)}},max_output_tokens:32768,store:false,stream:false};
 const entry:any={n:l.writerCalls.length+1,label:variant.label,case:caseId,effort:variant.effort,analysisHash:hash(review),packetHash:hash(view),promptHash:hash(instructions),schemaHash:hash(schema),packetBytes:Buffer.byteLength(JSON.stringify(view))};
 l.writerCalls.push({n:entry.n,label:variant.label,case:caseId,outcome:'started',wallMs:0});saveLedger(l);
 const started=performance.now();let outcome='failed',output:unknown=null;
 try{
  const response=await fetch('https://api.deepseek.com/responses',{method:'POST',redirect:'error',signal:AbortSignal.timeout(300000),headers:{'Content-Type':'application/json',Authorization:`Bearer ${deepseekKey()}`},body:JSON.stringify(body)});
  entry.status=response.status;const raw=await boundedPurposeJson(response,AbortSignal.timeout(300000));
  entry.responseStatus=raw?.status;entry.incompleteReason=raw?.incomplete_details?.reason??null;
  try{const u=readDeepSeekUsage(raw?.usage);entry.usage={input:u.input,output:u.output,reasoning:u.reasoning,cached:u.cachedInput};}catch{entry.usage=null;}
  if(response.ok&&raw?.status==='completed'){
   const value=JSON.parse(purposeResponseText(raw.output));
   if(!new Ajv().compile(schema)(value))outcome='schema_invalid';
   else{
    const v:any=value;if(v.status!=='ok'){outcome='cannot_write';output=v;}
    else{const bad=v.units.some((u:any)=>!table[u.clauseId]||[u.title,...(u.main??u.changes??[]),...(u.keep??u.essentials??[])].filter(Boolean).some((b:any)=>!safePurposeReviewText(b.text)||b.from.some((a:string)=>!Object.hasOwn(table[u.clauseId],a))));
     outcome=bad?'address_or_text_invalid':'ok';output=value;}
   }
  }else outcome=response.ok?'incomplete':'http_'+response.status;
 }catch(error){outcome='error_'+(error instanceof Error?error.name:'unknown');}
 entry.wallMs=Math.round(performance.now()-started);entry.outcome=outcome;
 const l2=ledger();const row=l2.writerCalls.find(c=>c.n===entry.n)!;row.outcome=outcome;row.wallMs=entry.wallMs;saveLedger(l2);
 write(`writer-${String(entry.n).padStart(2,'0')}-${variant.label}-${caseId}.json`,{...entry,output});
 return {...entry,output};
}
