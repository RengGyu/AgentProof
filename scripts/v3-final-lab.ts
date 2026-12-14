/** Isolated single-final v3 lab (not production). Collection runs the real purpose+locate path and stops before the final call,
 * saving that exact final request (private source, 0600, outside git). Finals replay the same request as the current v2 format
 * (baseline) and as v3. Caps: 3 collections, 9 finals (per case v2<=1, v3<=2). No automatic retry. */
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {chmodSync,existsSync,mkdirSync,readFileSync,readdirSync,rmSync,statSync,writeFileSync} from 'node:fs';
import {join,resolve,sep} from 'node:path';
import {tmpdir} from 'node:os';
import {buildGitHubPullRequestInput} from '../src/lib/github';
import {generateVerificationReportV2FromInput} from '../src/lib/verifier';
import {assessPurpose,type PurposeAssessmentOptions} from '../src/lib/purpose-assessment';
import {PurposeAnalysisError} from '../src/lib/purpose-runtime';
import {createDeepSeekPurposeProvider} from '../src/lib/purpose-provider-deepseek';
import {purposeProviderInput,purposeRequestSchema,type PurposeProvider,type PurposeProviderRequest} from '../src/lib/purpose-provider';
import {readGitHubRepositoryPrivate} from '../src/lib/github-repository-visibility';
import {createGitHubPurposeRepositoryBackend} from '../src/lib/purpose-repository-github';
import {annotatePurposeFailure,purposeFailureDiagnostic} from '../src/lib/purpose-failure';
import {withPaidAnalysis} from '../src/lib/paid-budget';
import {purposeDeadline} from '../src/lib/purpose-timeout';
import {validatePurposeUnits,type PurposeEvidence,type PurposeFinalFormat,type PurposeSpec,type PurposeUnitProposal} from '../src/lib/purpose-contract';
import {compilePurposeUnitSpec} from '../src/lib/purpose-spec';
import type {PullRequestInput} from '../src/lib/types';

export const LAB_CAPS={collections:3,finals:9,perCase:{purpose_units_v2:1,purpose_units_v3:2}} as const;
export const DEFAULT_LAB_DIR='/private/tmp/diffevidence-v3-final-lab';
/** Previously approved private PR (user approval for this repository/head only). Other private PRs need V3_LAB_PRIVATE_APPROVED=<url>@<head>. */
const APPROVED_PRIVATE=['https://github.com/RengGyu/agentproof-evaluation-fixtures/pull/45@7709125b5f2fe51f376e3d52701d12607e3f4a5b'];
type Format='purpose_units_v2'|'purpose_units_v3';
type Final={n:number;case:string;format:Format;outcome:string;wallMs:number;review?:'ok'|'wrong'};
export type LabLedger={collections:{case:string;outcome:string;sends:number;wallMs:number}[];finals:Final[];validatorFailures:number;stopped:string|null};
export type LabPacket={case:string;url:string;headSha:string;repositoryPrivate:boolean;repositoryId:number|null;request:PurposeProviderRequest};
const hash=(v:unknown)=>createHash('sha256').update(typeof v==='string'?v:JSON.stringify(v)).digest('hex');
const CASE=/^[a-z0-9-]{1,32}$/;
class FinalCaptured extends Error{constructor(){super('lab_final_captured');}}

/** Numbers-only DeepSeek observer passed as the provider fetch: status, wall and usage counts; never body, prompt or reasoning text. */
export function observingFetch(log:any[],base:typeof fetch=fetch):typeof fetch{
 return (async(input:any,init?:any)=>{
  const started=performance.now(),entry:any={send:log.length+1};log.push(entry);
  try{const response=await base(input,init);entry.status=response.status;
   await response.clone().json().then((b:any)=>{entry.responseStatus=['completed','incomplete','failed','cancelled','queued','in_progress'].includes(b?.status)?b.status:'unknown';entry.incompleteReason=b?.incomplete_details?.reason==null?null:['max_output_tokens','content_filter'].includes(b.incomplete_details.reason)?b.incomplete_details.reason:'unknown';const count=(v:unknown)=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0?v:null;entry.usage={input:count(b?.usage?.input_tokens),output:count(b?.usage?.output_tokens),reasoning:count(b?.usage?.output_tokens_details?.reasoning_tokens),cached:count(b?.usage?.input_tokens_details?.cached_tokens)};},()=>{entry.bodyUnread=true;});
   entry.wallMs=Math.round(performance.now()-started);return response;
  }catch(error){entry.failed=true;entry.wallMs=Math.round(performance.now()-started);throw error;}
 }) as typeof fetch;
}

export function createV3Lab(dir:string=process.env.V3_LAB_DIR??DEFAULT_LAB_DIR){
 const root=resolve(dir);
 // Private packets must stay outside any repository checkout.
 if(!(root.startsWith('/private/tmp/')||root.startsWith(resolve(tmpdir())+sep)))throw new Error('lab_dir_outside_tmp');
 const ensure=()=>{mkdirSync(root,{recursive:true,mode:0o700});chmodSync(root,0o700);};
 const write=(name:string,value:unknown)=>{ensure();const p=join(root,name);writeFileSync(p,JSON.stringify(value,null,1),{mode:0o600});chmodSync(p,0o600);return p;};
 const ledger=():LabLedger=>{const p=join(root,'ledger.json');return existsSync(p)?JSON.parse(readFileSync(p,'utf8')):{collections:[],finals:[],validatorFailures:0,stopped:null};};
 const save=(l:LabLedger)=>write('ledger.json',l);
 const packetPath=(c:string)=>join(root,`packet-${c}.json`);
 const factsPath=(c:string)=>join(root,`facts-${c}.md`);
 const checkCase=(c:string)=>{if(!CASE.test(c))throw new Error('lab_case_invalid');};
 // S0 order: the source fact sheet exists before any model output for the case is produced or read.
 const requireFacts=(c:string)=>{if(!existsSync(factsPath(c))||!statSync(factsPath(c)).size)throw new Error('lab_fact_sheet_missing');};

 /** Admission only; never retries. Returns the next final number. */
 function admitFinal(l:LabLedger,c:string,format:Format):number{
  if(l.stopped)throw new Error('lab_stopped');
  if(l.finals.length>=LAB_CAPS.finals)throw new Error('lab_final_cap');
  const mine=l.finals.filter(f=>f.case===c&&f.format===format);
  if(mine.length>=LAB_CAPS.perCase[format])throw new Error('lab_case_format_cap');
  // A second v3 attempt follows only a human review of the first against the fact sheet (no unattended reruns or per-answer tuning).
  if(mine.some(f=>!f.review&&f.outcome==='ok'))throw new Error('lab_review_pending');
  return l.finals.length+1;
 }

 /** S1: real purpose+locate with runtime-equivalent options; the final request is captured and never sent. */
 async function collect(c:string,url:string,headSha:string,deps:{key?:string;token?:string}={}){
  checkCase(c);requireFacts(c);
  const l=ledger();
  if(l.stopped)throw new Error('lab_stopped');
  if(l.collections.length>=LAB_CAPS.collections)throw new Error('lab_collection_cap');
  if(l.collections.some(x=>x.case===c)||existsSync(packetPath(c)))throw new Error('lab_case_collected');
  const repo=/^https:\/\/github\.com\/([\w.-]+\/[\w.-]+)\/pull\/\d+$/.exec(url)?.[1];
  if(!repo||!/^[a-f0-9]{40}$/.test(headSha))throw new Error('lab_scope_invalid');
  const key=deps.key??labKey(),token=deps.token??execFileSync('gh',['auth','token'],{encoding:'utf8'}).trim();
  l.collections.push({case:c,outcome:'started',sends:0,wallMs:0});save(l);
  const sends:any[]=[],started=performance.now();let outcome='failed',failure:unknown=null;
  try{
   const fetchInput=()=>buildGitHubPullRequestInput(url,token,'',undefined,{expectedHeadSha:headSha,purposeEvidence:true,now:()=>new Date()});
   const input=await fetchInput();
   if(!input||input.url!==url||input.sourceProvenance?.headSha!==headSha)throw new Error('lab_input_unavailable');
   const repositoryId=input.repositoryPrivate===true?Number(execFileSync('gh',['api','repos/'+repo,'--jq','.id'],{encoding:'utf8'}).trim()):null;
   const options=labOptions(input,{key,token,repositoryId,refetch:fetchInput,fetchFn:observingFetch(sends)});
   const deepseek=options.provider!;
   const provider:PurposeProvider=async(q,signal)=>{
    if(q.stage==='assess'&&q.flow==='explore_final_v1'){write(`packet-${c}.json`,{case:c,url,headSha,repositoryPrivate:input.repositoryPrivate===true,repositoryId,request:q} satisfies LabPacket);throw new FinalCaptured();}
    return deepseek(q,signal);
   };
   try{await withPaidAnalysis('lab:v3:'+c+':'+Date.now(),()=>assessPurpose(input,generateVerificationReportV2FromInput(input),{...options,provider}));outcome='no_final_request';}
   catch(error){if(error instanceof FinalCaptured)outcome='captured';else{failure=purposeFailureDiagnostic(error);}}
  }catch(error){failure=purposeFailureDiagnostic(error);}
  const l2=ledger(),row=l2.collections.find(x=>x.case===c)!;row.outcome=outcome;row.sends=sends.length;row.wallMs=Math.round(performance.now()-started);save(l2);
  write(`collection-${c}.json`,{case:c,url,headSha,outcome,failure,wallMs:row.wallMs,sends});
  return {outcome,failure,sends:sends.length,wallMs:row.wallMs};
 }

 /** S2: one final call on the frozen request. deps.provider/now exist for no-network tests only. */
 async function runFinal(c:string,format:Format,deps:{provider?:PurposeProvider;key?:string;now?:()=>number;deadlineMs?:number}={}){
  checkCase(c);requireFacts(c);
  if(!existsSync(packetPath(c)))throw new Error('lab_packet_missing');
  const packet:LabPacket=JSON.parse(readFileSync(packetPath(c),'utf8'));
  const l=ledger(),n=admitFinal(l,c,format);
  l.finals.push({n,case:c,format,outcome:'started',wallMs:0});save(l);
  const request={...packet.request,finalFormat:format as PurposeFinalFormat},spec=request.spec as PurposeSpec,evidence=request.evidence as PurposeEvidence[];
  const counterLinks=((request.coverage as any)?.candidateCounterEvidence??[]) as {clauseId:string;counterEvidenceRefs:string[]}[];
  const sends:any[]=[],now=deps.now??(()=>performance.now());
  const approved=packet.repositoryPrivate&&!deps.provider?privateApproval(packet,githubToken()):undefined;
  const provider=deps.provider??createDeepSeekPurposeProvider({apiKey:deps.key??labKey(),fetchFn:observingFetch(sends),...(approved?{authorizePrivate:approved}:{})});
  const deadline=purposeDeadline(deps.deadlineMs??300000,'analysis_deadline');
  const started=now();let outcome='failed',failure:unknown=null,units:PurposeUnitProposal|null=null;
  try{
   const value=await withPaidAnalysis('lab:v3:'+c+':final:'+n,()=>provider(structuredClone(request),deadline.signal));
   if(approved&&!await approved())throw new Error('purpose_private_consent_required');
   units=validatePurposeUnits(value,spec,evidence,counterLinks);
   if(!compilePurposeUnitSpec(spec,units,request.sources as any).rows.length)throw new Error('purpose_no_core_goal');
   outcome='ok';
  }catch(error){
   const code=error instanceof Error?error.message:'unknown';failure=purposeFailureDiagnostic(error);
   outcome=deadline.signal.aborted?'timeout':/^purpose_(final_|provider_schema)/.test(code)?'validator_failed':'failed';
  }finally{deadline.dispose();}
  const wallMs=Math.round(now()-started),l2=ledger(),row=l2.finals.find(f=>f.n===n)!;row.outcome=outcome;row.wallMs=wallMs;
  if(outcome==='validator_failed'&&++l2.validatorFailures>=2)l2.stopped='validator_failed_twice';
  if(l2.finals.length>=LAB_CAPS.finals&&!l2.stopped)l2.stopped='final_cap_reached';
  save(l2);
  const artifact={n,case:c,format,outcome,failure,wallMs,sends,packetHash:hash(packet.request),promptHash:hash(purposeProviderInput(request)[0]),schemaHash:hash(purposeRequestSchema(request)),
   report:units?readerPreview(units,format,evidence):null};
  write(`final-${String(n).padStart(2,'0')}-${c}-${format==='purpose_units_v3'?'v3':'v2'}.json`,artifact);
  return artifact;
 }

 /** Human verdict against the S0 fact sheet. Two wrong v3 outputs for one case stop the experiment. */
 function review(n:number,verdict:'ok'|'wrong'){
  if(verdict!=='ok'&&verdict!=='wrong')throw new Error('lab_verdict_invalid');
  const l=ledger(),row=l.finals.find(f=>f.n===n);if(!row||row.outcome!=='ok')throw new Error('lab_final_not_reviewable');
  row.review=verdict;
  if(l.finals.filter(f=>f.case===row.case&&f.format==='purpose_units_v3'&&f.review==='wrong').length>=2&&!l.stopped)l.stopped='v3_wrong_twice:'+row.case;
  save(l);return row;
 }

 /** Removes private source packets (all=true removes the whole lab folder). */
 function cleanup(all=false){
  if(!existsSync(root))return [];
  if(all){rmSync(root,{recursive:true,force:true});return ['*'];}
  const removed=readdirSync(root).filter(f=>/^packet-[a-z0-9-]+\.json$/.test(f));
  for(const f of removed)rmSync(join(root,f),{force:true});
  return removed;
 }
 return {root,ledger,collect,runFinal,review,cleanup,admitFinal,packetPath,factsPath};
}

/** Key stays in-process: from the environment the operator injects; never returned, logged or written. */
function labKey():string{const k=process.env.DEEPSEEK_API_KEY?.trim()??'';if(!/^sk-[A-Za-z0-9]{20,}$/.test(k))throw new Error('lab_key_unavailable');return k;}
function githubToken():string{return execFileSync('gh',['auth','token'],{encoding:'utf8'}).trim();}

/** Private access only for an approved repository/head; GitHub visibility is re-read by repository id at every authorization. */
function privateApproval(p:{url:string;headSha:string;repositoryId:number|null},token:string,readVisibility?:(signal?:AbortSignal)=>Promise<boolean|null>){
 const scope=p.url+'@'+p.headSha,repo=/^https:\/\/github\.com\/([\w.-]+\/[\w.-]+)\/pull\/\d+$/.exec(p.url)?.[1];
 if(![...APPROVED_PRIVATE,process.env.V3_LAB_PRIVATE_APPROVED??''].includes(scope))throw new Error('lab_private_not_approved');
 if(!repo||!Number.isSafeInteger(p.repositoryId)||p.repositoryId!<=0)throw new Error('lab_repository_id_invalid');
 const read=readVisibility??((signal?:AbortSignal)=>readGitHubRepositoryPrivate(repo,token,{repositoryId:p.repositoryId!,signal}));
 return async(signal?:AbortSignal)=>{signal?.throwIfAborted();const privateNow=await read(signal);signal?.throwIfAborted();return privateNow===true;};
}

/** Runtime-equivalent options up to the final request (v2 format, as production builds it); no writer is attached. */
export function labOptions(input:PullRequestInput,o:{key:string;token:string;repositoryId:number|null;refetch:()=>Promise<PullRequestInput|null>;fetchFn?:typeof fetch;readVisibility?:(signal?:AbortSignal)=>Promise<boolean|null>}):PurposeAssessmentOptions{
 const repo=/^https:\/\/github\.com\/([\w.-]+\/[\w.-]+)\/pull\/(\d+)$/.exec(input.url??'');
 if(!repo||input.repositoryPrivate!==true&&input.repositoryPrivate!==false)throw new Error('lab_scope_invalid');
 const approved=input.repositoryPrivate?privateApproval({url:input.url??"",headSha:input.sourceProvenance?.headSha??'',repositoryId:o.repositoryId},o.token,o.readVisibility):undefined;
 const anchor={requestCorrelation:'lab-v3',repositoryHash:createHash('sha256').update(repo[1].toLowerCase()).digest('hex'),pullRequestNumber:Number(repo[2])};
 return {mode:'advisory',flow:'explore_final_v1',finalFormat:'purpose_units_v2',reportLanguage:'ko',
  provider:createDeepSeekPurposeProvider({apiKey:o.key,...(o.fetchFn?{fetchFn:o.fetchFn}:{}),...(approved?{authorizePrivate:approved,callerAuthorizesAround:true}:{})}),
  ...(approved?{authorizePrivate:approved}:{}),
  readCurrentInput:async()=>{if(approved&&!await approved())throw new Error('purpose_private_consent_required');const current=await o.refetch();if(approved&&!await approved())throw new Error('purpose_private_consent_required');return current;},
  localization:{mode:'ai',timingAnchor:anchor,backend:createGitHubPurposeRepositoryBackend(input,{token:o.token,...(approved?{privateAccess:{repositoryId:o.repositoryId!,authorize:approved}}:{})}),onInvalid:({reason})=>{const cause=new Error(reason);annotatePurposeFailure(cause,{stage:'locate',phase:'validation'});throw new PurposeAnalysisError(cause);}}} as PurposeAssessmentOptions;
}

/** What a reader would see as the main body, from validated units; locations only (path:lines), never source content. */
export function readerPreview(units:PurposeUnitProposal,format:Format,evidence:PurposeEvidence[]){
 const at=(ids:string[])=>ids.map(id=>{const e=evidence.find(x=>x.id===id);return e?`${e.path}:${e.startLine}-${e.endLine}${e.side==='base'?' (base)':''}`:id;});
 const cited=(d:{text:string;evidenceRefs:string[]})=>({text:d.text,refs:at(d.evidenceRefs)});
 return {contextCandidates:units.contextClauseIds.length,units:units.units.map(u=>{
  const points=u.changeObservations.filter(o=>o.basis==='model_interpretation').map(cited);
  // Mirrors the assessment rule: without a stored interpretation the verdict is shown as unknown.
  const verdict=points.length?u.implementation:'unknown';
  return format==='purpose_units_v3'
   ?{candidates:u.candidateClauseIds.length,title:u.purpose,points,unconfirmed:(u.unconfirmed??[]).map(cited),verdict,counter:at(u.counterEvidenceRefs)}
   :{candidates:u.candidateClauseIds.length,title:u.changeSummary?.text??u.purpose,purpose:u.purpose,points,notes:(u.evidenceNotes??[]).map(n=>({kind:n.kind,points:n.explainsPointIndexes,...cited(n)})),scope:(u.scopeNotes??[]).map(cited),verdict,counter:at(u.counterEvidenceRefs)};
 })};
}
