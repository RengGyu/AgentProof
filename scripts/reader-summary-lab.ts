/** Isolated report-level reader summary lab (not production): one summary-writer call on a stored analysis. Cap 4 calls, no retry. */
import {chmodSync,existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {join,resolve,sep} from 'node:path';
import {tmpdir} from 'node:os';
import {createHash} from 'node:crypto';
import {attachReaderWriting,createPurposeReaderWriter,freezeReaderAnalysis,prepareWriter,readerWriterRejection} from '../src/lib/purpose-reader-writing';
import {isPurposeReview} from '../src/lib/purpose-summary';
import {formatPurposeReview} from '../src/lib/shared-report-copy';
import {withPaidAnalysis} from '../src/lib/paid-budget';
import {purposeDeadline} from '../src/lib/purpose-timeout';
import {purposeFailureDiagnostic} from '../src/lib/purpose-failure';
import {observingFetch} from './v3-final-lab';
import type {PurposeReview} from '../src/lib/purpose-contract';
import type {PurposeReaderWriter} from '../src/lib/purpose-reader-writing';

export const SUMMARY_LAB_CAP=4;
const hash=(v:unknown)=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
/** The original analysis without any earlier reader layer (per-unit writer or summary). */
export function baseAnalysis(value:unknown):PurposeReview{
 const r=structuredClone(value) as PurposeReview;
 delete r.readerWriting;delete r.readerSummary;r.clauses=r.clauses.map(({readerPresentation:_p,...c})=>c);
 if(!isPurposeReview(r))throw new Error('lab_analysis_invalid');
 return r;
}
export function createSummaryLab(dir:string=process.env.READER_SUMMARY_LAB_DIR??'/private/tmp/diffevidence-reader-summary-lab'){
 const root=resolve(dir);if(!(root.startsWith('/private/tmp/')||root.startsWith(resolve(tmpdir())+sep)))throw new Error('lab_dir_outside_tmp');
 const write=(name:string,value:unknown)=>{mkdirSync(root,{recursive:true,mode:0o700});chmodSync(root,0o700);const p=join(root,name);writeFileSync(p,typeof value==='string'?value:JSON.stringify(value,null,1),{mode:0o600});chmodSync(p,0o600);};
 const ledger=():{n:number;case:string;outcome:string;wallMs:number}[]=>existsSync(join(root,'ledger.json'))?JSON.parse(readFileSync(join(root,'ledger.json'),'utf8')):[];
 /** deps.writer exists for no-network tests only. */
 async function run(caseId:string,reviewPath:string,deps:{writer?:PurposeReaderWriter;now?:()=>number}={}){
  if(!/^[a-z0-9-]{1,32}$/.test(caseId))throw new Error('lab_case_invalid');
  const rows=ledger();if(rows.length>=SUMMARY_LAB_CAP)throw new Error('lab_summary_cap');
  const analysis=baseAnalysis(JSON.parse(readFileSync(reviewPath,'utf8')));
  const f=freezeReaderAnalysis(analysis),prepared=prepareWriter(f,new AbortController().signal,'summary');
  const n=rows.length+1;write('ledger.json',[...rows,{n,case:caseId,outcome:'started',wallMs:0}]);
  const sends:any[]=[],now=deps.now??(()=>performance.now()),deadline=purposeDeadline(300000,'analysis_deadline'),started=now();
  let outcome='failed',failure:unknown=null,rejection:unknown=null,saved:PurposeReview|null=null;
  try{
   const key=deps.writer?'':process.env.DEEPSEEK_API_KEY?.trim()??'';if(!deps.writer&&!/^sk-[A-Za-z0-9]{20,}$/.test(key))throw new Error('lab_key_unavailable');
   const writer=deps.writer??createPurposeReaderWriter({apiKey:key,fetchFn:observingFetch(sends),format:'summary'});
   const result=await withPaidAnalysis('lab:summary:'+caseId+':'+n,()=>writer(structuredClone(analysis),deadline.signal));
   saved=attachReaderWriting(analysis,result,result.wallMs);outcome='ok';
  }catch(error){failure=purposeFailureDiagnostic(error);rejection=readerWriterRejection(error)??null;outcome=deadline.signal.aborted?'timeout':'failed';}finally{deadline.dispose();}
  const wallMs=Math.round(now()-started);
  write('ledger.json',ledger().map(r=>r.n===n?{...r,outcome,wallMs}:r));
  const at=(ids:string[])=>ids.map(id=>{const e=analysis.references.find(r=>r.id===id)!;return `${e.path}:${e.startLine}-${e.endLine}${e.side==='base'?' (base)':''}`;});
  // rejection: closed reason enum and counts only (why the writer output was refused); never the output text.
  const artifact={n,case:caseId,outcome,failure,rejection,wallMs,sends,analysisHash:f.hash,inputHash:prepared.inputHash,promptHash:prepared.promptHash,schemaHash:prepared.schemaHash,
   units:f.view.units.length,summary:saved?.readerSummary?.blocks.map(b=>({text:b.text,from:b.from,refs:at(b.evidenceRefs)}))??null,savedHash:saved?hash(saved):null};
  const name=`summary-${String(n).padStart(2,'0')}-${caseId}`;
  write(name+'.json',artifact);
  // Readable top of report and details exactly as Copy produces them.
  if(saved)write(name+'.txt',formatPurposeReview(saved,{format:'text'}));
  return artifact;
 }
 return {root,ledger,run};
}
