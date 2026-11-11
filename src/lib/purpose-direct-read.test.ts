import {afterEach,expect,it,vi} from 'vitest';
import Ajv from 'ajv';
import {createHash} from 'node:crypto';
import {createPurposeRepository,type DirectSourceAction} from './purpose-repository';
import {directReportInput,directReportNextSchema,parseDirectReportNext,reportWithSourceReads,type DirectReportPacket,type DirectReadProtocol,type DirectReportWire} from './purpose-direct-report';
import {purposeRequestSchema,purposeProviderInput,createPurposeProvider,purposeWireSchema} from './purpose-provider';
import {buildPurposeSources} from './purpose-spec';
import {capturePurposeDiffIndex} from './purpose-github';
import {withPaidAnalysis} from './paid-budget';
import {isPurposeReview} from './purpose-summary';
import type {PullRequestInput} from './types';
const head='a'.repeat(40),base='b'.repeat(40),signal=()=>new AbortController().signal;
const blob=(content:string)=>createHash('sha1').update('blob '+Buffer.byteLength(content)+'\0'+content).digest('hex');
const contents={'src/main.ts':'import {value} from "./value";\nexport function result() { return value(); }','src/value.ts':'import {other} from "./deep";\nexport function value() { return other(); }','src/deep.ts':'export function other() { return 2; }','elsewhere.ts':'export const unrelated = true;'};
function input(paths=['src/main.ts']):PullRequestInput{return {title:'Return the configured result',description:'Preserve conditions.',taskText:'',url:'https://github.com/acme/example/pull/1',repositoryPrivate:false,changedFiles:paths.map(path=>({path,patch:'@@ -1 +1 @@\n-old\n+new',status:'modified'})),checks:[],logs:[],sourceProvenance:{version:1,origin:'github_snapshot',headSha:head,baseSha:base,evidenceCapturedAt:'2026-11-06T00:00:00Z',inputFingerprint:{version:1,algorithm:'sha256',value:'c'.repeat(64),coverage:'github_metadata'}}} as PullRequestInput;}
async function setup(data:Record<string,string>=contents,options:any={},paths=['src/main.ts'],complete=true){
 const i=input(paths),entries=Object.entries(data).map(([path,content])=>({path,blobSha:blob(content),size:Buffer.byteLength(content),mode:'100644' as const}));
 const read=vi.fn(async(e:any,revision:string)=>({path:e.path,revision,blobSha:e.blobSha,content:data[e.path],complete:true,bytesRead:Buffer.byteLength(data[e.path])}));
 const backend={manifest:vi.fn(async(_side:any,revision:string)=>({repository:'acme/example',revision,treeSha:'d'.repeat(40),complete,entries})),readBlob:read};
 capturePurposeDiffIndex(i,i.changedFiles.map(f=>({filename:f.path,patch:f.patch})),{baseRefSha:base,diffBaseSha:base,headSha:head});
 const repo=await createPurposeRepository(i,backend,{signal:signal(),...options});
 const first=repo.initial().changed.find(f=>f.side==='head')!;
 const r=await repo.executeDirect({kind:'inspect',targetId:first.id,startLine:1,endLine:1},'pc_initial',signal());
 const packet:DirectReportPacket={sources:buildPurposeSources(i),evidence:r.evidence,reportLanguage:'en',coverage:{candidateCounterEvidence:[{counterEvidenceRefs:[r.evidence[0].id]}]}};
 return {repo,packet,read,backend,i};
}
function wire(p:DirectReportPacket):DirectReportWire{return {units:[{sourceRefs:[p.sources.spans[0].id],purpose:'Return the configured result',implementation:'supports',result:{text:'Return the result when configured',evidenceRefs:[p.evidence[0].id]},notes:[],unconfirmed:[],counterEvidenceRefs:[],additionalRequirements:[],excludedClaims:[]}]};}
afterEach(()=>{vi.unstubAllGlobals();vi.unstubAllEnvs();});
it('issues exact changed files, then one unique same-revision relative import only after complete JS/TS read',async()=>{
 const {repo,read}=await setup();try{
  const tools=repo.directTools(),target=tools.files.find(f=>f.path==='src/value.ts'&&f.side==='head')!;
  expect(target.origin).toBe('relative_import');expect(target.revision).toBe(head);
  expect(tools.files.some(f=>f.path==='elsewhere.ts'||f.path==='src/deep.ts')).toBe(false);
  await repo.executeDirect({kind:'inspect',targetId:target.id,startLine:1,endLine:2},'pc_read',signal());
  expect(repo.directTools().files.some(f=>f.path==='src/deep.ts')).toBe(false);
  expect(repo.directTools().occurrences.every(o=>tools.files.find(f=>f.id===o.fileId)?.origin==='changed')).toBe(true);
  expect(read).toHaveBeenCalledTimes(2);
 }finally{repo.dispose();}
});
it.each(['ambiguous','partial','dynamic','alias'] as const)('does not issue an inferred import for %s',async mode=>{
 const data={...contents,...(mode==='ambiguous'?{'src/value.js':'export const value=3;'}:{})};
 if(mode==='dynamic')data['src/main.ts']='export const x=import("./value");';if(mode==='alias')data['src/main.ts']='import {value} from "alias/value";';
 const {repo}=await setup(data,{},['src/main.ts'],mode!=='partial');try{expect(repo.directTools().files.some(f=>f.origin==='relative_import')).toBe(false);}finally{repo.dispose();}
});
it('file-only literal search returns locations, then inspect returns exact source; same-file definitions require issued occurrence IDs',async()=>{
 const {repo,packet,read}=await setup();try{
  const f=repo.directTools().files.find(f=>f.path==='src/main.ts'&&f.side==='head')!;
  const found=await repo.executeDirect({kind:'searchText',targetId:f.id,literal:'result'},'pc_read',signal());
  expect(found.evidence).toEqual([]);expect(found.hits?.[0].startLine).toBe(2);
  const source=await repo.executeDirect({kind:'inspect',targetId:f.id,startLine:2,endLine:2},'pc_read',signal());
  expect(source.evidence[0]).toMatchObject({revision:head,startLine:2,endLine:2,content:contents['src/main.ts'].split('\n')[1]});
  expect(read).toHaveBeenCalledTimes(1);expect(packet.evidence[0].id).not.toBe(source.evidence[0].id);
  const occurrence=repo.directTools().occurrences.find(o=>o.name==='result')!;
  const definition=await repo.executeDirect({kind:'definition',targetId:occurrence.id},'pc_read',signal());
  expect(definition.resolution).toBe('resolved_static');expect(definition.evidence).toEqual([]);
  for(const action of [{kind:'searchText',targetId:repo.initial().roots[0].id,literal:'value'},{kind:'definition',targetId:f.id},{kind:'inspect',targetId:'lf_unknown',startLine:1,endLine:2}] as DirectSourceAction[])await expect(repo.executeDirect(action,'pc_read',signal())).rejects.toThrow('localization_tool_reference');
 }finally{repo.dispose();}
});
it('uses distinct read/report branch schemas and exact issued IDs without unused kind fields or provider wire weakening',async()=>{
 const {repo,packet}=await setup();try{
  const protocol:DirectReadProtocol={readsRemaining:2,tools:repo.directTools(),results:[]},schema=directReportNextSchema(packet,protocol);
  const q={stage:'assess' as const,flow:'explore_final_v1' as const,directReport:packet,directRead:protocol};
  expect(purposeRequestSchema(q)).toEqual(schema);expect(purposeProviderInput(q)).toEqual(directReportInput(packet,protocol));expect(()=>purposeWireSchema(schema)).not.toThrow();
  const validate=new Ajv().compile(schema),targetId=protocol.tools.files[0].id,sourceRefs=[packet.sources.spans[0].id];
  expect(validate({next:{kind:'read',sourceRefs,actions:[{kind:'inspect',targetId,startLine:1,endLine:2}]}})).toBe(true);
  for(const action of [{kind:'inspect',targetId:'unknown',startLine:1,endLine:2},{kind:'inspect',targetId,startLine:1,endLine:2,literal:''},{kind:'searchText',targetId,literal:''}])expect(validate({next:{kind:'read',sourceRefs,actions:[action]}})).toBe(false);
  expect(()=>parseDirectReportNext({next:{kind:'read',sourceRefs,actions:[{kind:'inspect',targetId,startLine:2,endLine:1}]}},packet,protocol)).toThrow('purpose_direct_protocol');
  expect(()=>parseDirectReportNext({next:{kind:'read',sourceRefs,actions:[{kind:'inspect',targetId,startLine:1,endLine:2}]}},packet,{...protocol,readsRemaining:0})).toThrow('purpose_direct_protocol');
  expect(()=>purposeRequestSchema({...q,directReport:undefined})).toThrow('purpose_direct_stage');
 }finally{repo.dispose();}
});
it('performs no more than two read turns plus final, appends evidence, preserves initial counters and original packet',async()=>{
 const {repo,packet}=await setup();const original=JSON.stringify(packet),seen:any[]=[],events:any[]=[];
 try{
  const invoke=vi.fn(async(p:DirectReportPacket,protocol:DirectReadProtocol)=>{
   seen.push(structuredClone(protocol));const target=protocol.tools.files.find(f=>f.path==='src/value.ts'&&f.side==='head')!;
   return protocol.readsRemaining===2?{kind:'read' as const,sourceRefs:[p.sources.spans[0].id],actions:[{kind:'searchText' as const,targetId:target.id,literal:'value'}]}:protocol.readsRemaining===1?{kind:'read' as const,sourceRefs:[p.sources.spans[0].id],actions:[{kind:'inspect' as const,targetId:target.id,startLine:1,endLine:2}]}:{kind:'report' as const,report:wire(p)};
  });
  const result=await reportWithSourceReads(packet,repo,invoke,signal(),{initialCalls:5,onTool:e=>events.push(e)});
  expect(invoke).toHaveBeenCalledTimes(3);expect(result.calls).toBe(3);expect(isPurposeReview(result.review)).toBe(true);expect(result.packet.evidence[0]).toEqual(packet.evidence[0]);expect(result.packet.evidence).toHaveLength(2);
  expect(JSON.stringify(packet)).toBe(original);expect(seen.map(p=>p.readsRemaining)).toEqual([2,1,0]);expect(events[0]).toMatchObject({outcome:'literal_only',reads:1});expect(events[1]).toMatchObject({outcome:'available',reads:0});expect(JSON.stringify(events)).not.toContain(contents['src/value.ts']);
 }finally{repo.dispose();}
});
it('does not drop initial evidence/counters to make packet space, and forces report when the shared call budget leaves no read turns',async()=>{
 const data={'src/main.ts':'//'+ 'x'.repeat(46998)+'\ny'.repeat(20)},s=await setup(data);try{
  const file=s.repo.directTools().files.find(f=>f.side==='head')!,first=s.packet.evidence[0];
  const result=await reportWithSourceReads(s.packet,s.repo,async(p,protocol)=>protocol.readsRemaining===2?{kind:'read',sourceRefs:[p.sources.spans[0].id],actions:[{kind:'inspect',targetId:file.id,startLine:1,endLine:21}]}:{kind:'report',report:wire(p)},signal(),{initialCalls:5});
  expect(result.packet.evidence).toEqual([first]);
  const one=vi.fn(async(p:DirectReportPacket,protocol:DirectReadProtocol)=>{expect(protocol.readsRemaining).toBe(0);return {kind:'report' as const,report:wire(p)};});
  await reportWithSourceReads(s.packet,s.repo,one,signal(),{initialCalls:8});expect(one).toHaveBeenCalledTimes(1);
 }finally{s.repo.dispose();}
});
it('shares initial read and byte accounting and reports unavailable without manufacturing evidence',async()=>{
 const {repo,packet}=await setup(contents,{maxReads:1});try{
  const target=repo.directTools().files.find(f=>f.path==='src/value.ts'&&f.side==='head')!;
  const result=await reportWithSourceReads(packet,repo,async(p,protocol)=>protocol.readsRemaining===2?{kind:'read',sourceRefs:[p.sources.spans[0].id],actions:[{kind:'inspect',targetId:target.id,startLine:1,endLine:2}]}:{kind:'report',report:wire(p)},signal(),{initialCalls:5});
  expect(repo.metrics()).toEqual({attempts:1,bytes:Buffer.byteLength(contents['src/main.ts'])});expect(result.packet.evidence).toHaveLength(1);expect(repo.limitations).toContain('localization_read_budget');
 }finally{repo.dispose();}
});
it('propagates wrong SHA, revoked private permission, abort and invalid model action without model retry',async()=>{
 let allowed=true;const {repo,packet,read}=await setup(contents,{authorizePrivate:async()=>allowed});try{
  const invoke=vi.fn(async()=>({kind:'read' as const,sourceRefs:['not-issued'],actions:[]}));
  await expect(reportWithSourceReads(packet,repo,invoke,signal(),{initialCalls:5})).rejects.toThrow('purpose_direct_protocol');expect(invoke).toHaveBeenCalledTimes(1);
  const target=repo.directTools().files.find(f=>f.path==='src/value.ts'&&f.side==='head')!;
  read.mockImplementationOnce(async(e:any)=>({path:e.path,revision:base,blobSha:e.blobSha,content:contents['src/value.ts'],complete:true,bytesRead:Buffer.byteLength(contents['src/value.ts'])}));
  await expect(repo.executeDirect({kind:'inspect',targetId:target.id,startLine:1,endLine:1},'pc_read',signal())).rejects.toThrow('localization_blob_invalid');
  const abort=new AbortController();abort.abort();await expect(repo.executeDirect({kind:'searchText',targetId:target.id,literal:'value'},'pc_read',abort.signal)).rejects.toThrow();
 }finally{repo.dispose();}
 const privateInput={...input(),repositoryPrivate:true},b={manifest:vi.fn(async(_s:any,revision:string)=>({repository:'acme/example',revision,treeSha:head,complete:true,entries:[{path:'src/main.ts',blobSha:blob('code'),size:4,mode:'100644' as const}]})),readBlob:vi.fn()};
 const p=await createPurposeRepository(privateInput,b,{signal:signal(),authorizePrivate:async()=>allowed});allowed=false;
 try{await expect(p.executeDirect({kind:'inspect',targetId:p.initial().changed[0].id,startLine:1,endLine:1},'pc_read',signal())).rejects.toThrow('purpose_private_consent_required');expect(b.readBlob).not.toHaveBeenCalled();}finally{p.dispose();}
});
it('runs the actual provider Next parser with high32768, exact count/generation and real adapter guards (mock network only)',async()=>{
 const {repo,packet}=await setup(),requests:any[]=[],actions:string[]=[];
 try{
  vi.stubEnv('AGENTPROOF_CONTROL_PLANE_SUPABASE_URL','https://budget.fixture');vi.stubEnv('AGENTPROOF_CONTROL_PLANE_SUPABASE_SERVICE_ROLE_KEY','fixture');
  vi.stubGlobal('fetch',vi.fn(async(_url,init)=>{const b=JSON.parse(String(init?.body));actions.push(b.p_action);return Response.json({allowed:true,...(b.p_action==='config'?{config:{timeZone:'UTC',krwPerUsd:'1500',validUntil:'2099-01-01T00:00:00Z',prices:{'openai/gpt-6.1-terra':{inputUsdPerMillion:'1',outputUsdPerMillion:'5',callReserveKrw:'500',source:'https://developers.openai.com/api/docs/pricing'}}}}:{})});}));
  const provider=createPurposeProvider({model:'gpt-6.1-terra',apiKey:'fixture',contractConfirmed:true,fetchFn:async(url,init)=>{requests.push(JSON.parse(String(init?.body)));return Response.json(String(url).endsWith('/input_tokens')?{object:'response.input_tokens',model:'gpt-6.1-terra',input_tokens:100}:{model:'gpt-6.1-terra',status:'completed',usage:{input_tokens:100,output_tokens:80,total_tokens:180,input_tokens_details:{cached_tokens:0,cache_write_tokens:0}},output:[{type:'message',content:[{type:'output_text',text:JSON.stringify({next:{kind:'report',report:wire(packet)}})}]}]});}});
  const result=await withPaidAnalysis('read-report',()=>reportWithSourceReads(packet,repo,(p,d,s)=>provider({stage:'assess',flow:'explore_final_v1',directReport:p,directRead:d},s) as any,signal(),{initialCalls:5}));
  expect(isPurposeReview(result.review)).toBe(true);expect(actions).toEqual(['config','reserve','settle','close']);expect(requests[0].input).toEqual(requests[1].input);expect(requests[0].text).toEqual(requests[1].text);expect(requests[1]).toMatchObject({max_output_tokens:32768,reasoning:{effort:'high'},store:false});
 }finally{repo.dispose();}
});
it('enforces the original 24 reads across initial acquisition and supplemental tools',async()=>{
 const data=Object.fromEntries(Array.from({length:13},(_,i)=>['part'+i+'.py','value = '+i]));const {repo}=await setup(data,{},Object.keys(data));
 try{for(const f of repo.directTools().files)await repo.executeDirect({kind:'inspect',targetId:f.id,startLine:1,endLine:1},'pc_read',signal());expect(repo.metrics().attempts).toBe(24);expect(repo.limitations).toContain('localization_read_budget');}finally{repo.dispose();}
});
it('counts full blob bytes rather than requested lines and retains the original 4MB cumulative source limit',async()=>{
 const large=('value = 1\n'.repeat(209716)).slice(0,2097152),data={'one.py':large,'two.py':large,'three.py':'another'};const {repo}=await setup(data,{},Object.keys(data));
 try{
  const file=(path:string)=>repo.directTools().files.find(f=>f.path===path&&f.side==='head')!;
  await repo.executeDirect({kind:'inspect',targetId:file('two.py').id,startLine:1,endLine:1},'pc_read',signal());
  const blocked=await repo.executeDirect({kind:'inspect',targetId:file('three.py').id,startLine:1,endLine:1},'pc_read',signal());
  expect(repo.metrics()).toEqual({attempts:2,bytes:4194304});expect(blocked.evidence).toEqual([]);expect(blocked.reason).toBe('localization_source_budget');
 }finally{repo.dispose();}
});
