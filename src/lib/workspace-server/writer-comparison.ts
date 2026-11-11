import {createHash} from 'node:crypto';
import {resolveWorkspaceAccess,validWorkspaceMutation} from './access';
import {canUsePrivilegedTenantAccess} from '../tenant-admin-access';
import {csrfFailureResponse} from '../csrf';
import {noStoreJson} from '../http';
import {assertTenantPlanAllowsGitHubAppAnalysis,readUsageQuotaPlanCapabilities} from '../usage-quota';
import {evaluateBillingBetaGate} from '../billing-beta';
import {createWriterComparison,freezeReaderAnalysis} from '../../../scripts/purpose-writer-comparison';
import {writerComparisonCases} from '../../../scripts/purpose-writer-comparison-fixtures';
import type {PurposeReview} from '../purpose-contract';

type Result=Awaited<ReturnType<ReturnType<typeof createWriterComparison>['run']>>;
type Mode='both'|'B'|'C';
export interface WriterComparisonView {
 runId:string;state:'running'|'complete';source:'synthetic';topic:string;locale:'ko'|'en';mode:Mode;
 packetHash:string;analysisHash:string;model:'deepseek-flash';effort:'high';maxOutputTokens:32768;
 startedAt:string;finishedAt?:string;wallMs?:number;baseline:PurposeReview;results:Result[];
}
export interface WriterComparisonCatalog {source:'synthetic';supportsStoredReports:false;maxCalls:2;cases:{topic:string;locale:'ko'|'en';title:string;packetHash:string;analysisHash:string}[];}
const hash=(v:unknown)=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const uuid=(v:unknown):v is string=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);
const failure=(status:number)=>noStoreJson({error:status===401?'로그인 후 다시 열어주세요.':status===403?'이 비교를 실행할 권한이 없습니다.':status===409?'이미 접수된 비교입니다. 결과 확인을 사용하세요.':status===404?'이 실행 결과를 찾을 수 없습니다.':status===400?'비교 자료와 확인 항목을 확인하세요.':'비교를 시작하거나 확인하지 못했습니다. 자동으로 다시 실행하지 않습니다.'},{status});

/** Synthetic-only bounded experiment. No report, PR, tenant, prompt or source selector is accepted. */
export function createWriterComparisonHandlers(options:{apiKey:()=>string;fetchFn?:typeof fetch}){
 // Per-instance replay/busy protection only; not a durable queue or guaranteed cross-instance recovery.
 const runs=new Map<string,{owner:string;tenant:string;created:number;view:WriterComparisonView}>();
 const cases=writerComparisonCases(),packet=(s:typeof cases[number])=>hash({E:s.finalRequest,F:s.analysis});
 const catalog:WriterComparisonCatalog={source:'synthetic',supportsStoredReports:false,maxCalls:2,cases:cases.map(s=>({topic:s.id.split('-')[0],locale:s.analysis.locale??'en',title:s.analysis.clauses[0].changeSummary?.text??s.analysis.clauses[0].purpose,packetHash:packet(s),analysisHash:freezeReaderAnalysis(s.analysis).hash}))};
 const purge=()=>{for(const[id,r]of runs)if(Date.now()-r.created>15*60000)runs.delete(id);};
 const authorize=async(request:Request)=>{
  const a=await resolveWorkspaceAccess(request,'web');
  if(!a.authorized||!a.tenantId||!a.memberId)return {status:401} as const;
  if(!canUsePrivilegedTenantAccess(a))return {status:403} as const;
  return {status:200,access:a,owner:hash([a.tenantId,a.memberId]),tenant:hash(a.tenantId)} as const;
 };
 const plan=(tenantId:string)=>{
  const quotaPlan=readUsageQuotaPlanCapabilities({tenantId}).plan;
  if(!evaluateBillingBetaGate({tenantId,quotaPlan}).allowed)return false;
  try{assertTenantPlanAllowsGitHubAppAnalysis({tenantId});return true;}catch{return false;}
 };
 return {
  async GET(request:Request){
   try{
    const a=await authorize(request);if(a.status!==200)return failure(a.status);purge();
    const q=new URL(request.url).searchParams;if(!q.size)return noStoreJson(catalog);
    const runId=q.get('runId');if(!uuid(runId)||q.size!==1||q.getAll('runId').length!==1)return failure(400);
    const r=runs.get(runId);return r&&r.owner===a.owner?noStoreJson(r.view):failure(404);
   }catch{return failure(503);}
  },
  async POST(request:Request){
   try{
    const a=await authorize(request);if(a.status!==200)return failure(a.status);
    if(!validWorkspaceMutation(request,'web'))return csrfFailureResponse();
    if(request.headers.get('content-type')?.split(';')[0]!=='application/json')return failure(415);
    const reader=request.body?.getReader();if(!reader)return failure(400);
    const chunks:Uint8Array[]=[];let bytes=0,expired=false;
    const cancel=()=>{expired=true;void reader.cancel().catch(()=>{});},timeout=setTimeout(cancel,3000);
    request.signal.addEventListener('abort',cancel,{once:true});
    try{for(;;){request.signal.throwIfAborted();const part=await reader.read();if(part.done)break;bytes+=part.value.byteLength;if(bytes>2048){await reader.cancel();return failure(413);}chunks.push(part.value);}}
    finally{clearTimeout(timeout);request.signal.removeEventListener('abort',cancel);reader.releaseLock();}
    if(expired)return failure(408);
    let b:any;try{b=JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{return failure(400);}
    if(!b||typeof b!=='object'||Array.isArray(b)||Object.keys(b).length!==5||Object.keys(b).some(k=>!['topic','locale','mode','runId','confirmed'].includes(k))||b.confirmed!==true||!uuid(b.runId)||!['both','B','C'].includes(b.mode)||!['behavior','config','docs'].includes(b.topic)||!['ko','en'].includes(b.locale))return failure(400);
    const s=cases.find(s=>s.id===b.topic+'-'+b.locale);if(!s)return failure(400);
    if(!plan(a.access.tenantId!))return failure(403);
    if(!options.apiKey().trim())return failure(503);
    purge();if(runs.has(b.runId)||[...runs.values()].some(r=>r.tenant===a.tenant&&r.view.state==='running'))return failure(409);
    if(runs.size>=64)return failure(429);
    const started=performance.now(),view:WriterComparisonView={runId:b.runId,state:'running',source:'synthetic',topic:b.topic,locale:b.locale,mode:b.mode,packetHash:packet(s),analysisHash:freezeReaderAnalysis(s.analysis).hash,model:'deepseek-flash',effort:'high',maxOutputTokens:32768,startedAt:new Date().toISOString(),baseline:s.analysis,results:[]};
    runs.set(b.runId,{owner:a.owner,tenant:a.tenant,created:Date.now(),view});
    const current=async(signal:AbortSignal)=>{signal.throwIfAborted();const now=await authorize(request);return now.status===200&&now.owner===a.owner&&plan(a.access.tenantId!);};
    const session=createWriterComparison({apiKey:options.apiKey(),fetchFn:options.fetchFn,authorize:current}),arms:('B'|'C')[]=b.mode==='both'?['B','C']:[b.mode];
    // Independent E/F: concurrent calls share one absolute300s window, never two serial300s windows.
    const deadlineAt=started+300000;
    try{view.results=await Promise.all(arms.map(arm=>session.run(s,arm,{signal:request.signal,deadlineAt})));}
    finally{view.state='complete';view.finishedAt=new Date().toISOString();view.wallMs=performance.now()-started;}
    if(!await current(new AbortController().signal))return failure(401);
    return noStoreJson(view);
   }catch{return failure(503);}
  }
 };
}
const handlers=createWriterComparisonHandlers({apiKey:()=>process.env.DEEPSEEK_API_KEY??''});
export const GET=handlers.GET;
export const POST=handlers.POST;
