import {afterEach,expect,it,vi} from 'vitest';
import {createHash} from 'node:crypto';
import {assessPurpose,type PurposeAssessmentOptions} from './purpose-assessment';
import {createPurposeProvider,purposeProviderInput,claudeLocateCacheText,type PurposeProviderRequest} from './purpose-provider';
import {withPaidAnalysis} from './paid-budget';
import {capturePurposeDiffIndex} from './purpose-github';
import {generateVerificationReportV2FromInput} from './verifier';
import {ANTHROPIC_COUNT_URL} from './anthropic-purpose-wire';
import {createRuntimePurposeOptions} from './purpose-runtime';
import {joinClaudeUserBlocks} from './test-support/purpose-runtime-fixture';

/** E85 S6: Claude explore-final locate requests carry a cached stable block and a per-round block; fake fetch only. */
afterEach(()=>{vi.unstubAllGlobals();vi.unstubAllEnvs();vi.restoreAllMocks();});
const head='a'.repeat(40),base='b'.repeat(40),N=6;
const lines=(v:string,i:number)=>Array.from({length:60},(_,k)=>`export const item${i}_${k} = ${k===5||k===40?v:'1'}; // line ${k} of file ${i}`).join('\n')+'\n';
const message=(text:string,o:{tokens?:number;stop?:string;input?:number;cacheRead?:number}={})=>Response.json({id:'m',type:'message',role:'assistant',model:'claude-haiku-5-5',stop_reason:o.stop??'end_turn',content:[{type:'text',text}],usage:{input_tokens:o.input??100,output_tokens:o.tokens??2,cache_read_input_tokens:o.cacheRead??0,cache_creation_input_tokens:0}});
function fixture(o:{warmup?:()=>Response;locateUsage?:{input:number;cacheRead:number}}={}){
 const files=Array.from({length:N},(_,i)=>({path:`src/mod${i}/file${i}.ts`,head:lines('2',i),base:lines('1',i)}));
 const patch=(i:number)=>[6,41].map(l=>`@@ -${l-1},3 +${l-1},3 @@\n export const item${i}_${l-2} = 1; // line ${l-2} of file ${i}\n-export const item${i}_${l-1} = 1; // line ${l-1} of file ${i}\n+export const item${i}_${l-1} = 2; // line ${l-1} of file ${i}\n export const item${i}_${l} = 1; // line ${l} of file ${i}`).join('\n');
 const input:any={title:'Retain work across restarts',description:'Keep pending queue items across restarts.\n\nLog every retained item and keep the retry limit unchanged.',taskText:'',repositoryPrivate:false,url:'https://github.com/acme/work/pull/8',changedFiles:files.map((f,i)=>({path:f.path,status:'modified',patch:patch(i)})),checks:[],logs:[],sourceProvenance:{version:1,origin:'github_snapshot',headSha:head,baseSha:base,evidenceCapturedAt:'2026-11-13T00:00:00Z',inputFingerprint:{version:1,algorithm:'sha256',value:'c'.repeat(64),coverage:'github_metadata'}}};
 capturePurposeDiffIndex(input,input.changedFiles.map((f:any)=>({filename:f.path,patch:f.patch})),{baseRefSha:base,diffBaseSha:base,headSha:head});
 const ledger:any[]=[],bodies:any[]=[],requests:PurposeProviderRequest[]=[];
 vi.spyOn(console,'warn').mockImplementation(()=>{});vi.spyOn(console,'info').mockImplementation(()=>{});
 vi.stubEnv('AGENTPROOF_CONTROL_PLANE_SUPABASE_URL','https://budget.fixture');vi.stubEnv('AGENTPROOF_CONTROL_PLANE_SUPABASE_SERVICE_ROLE_KEY','S');
 vi.stubGlobal('fetch',vi.fn(async(_u,init)=>{const b=JSON.parse(String(init?.body));ledger.push(b);return Response.json({allowed:true,...(b.p_action==='config'?{config:{timeZone:'UTC',krwPerUsd:'1500',validUntil:'2099-01-01T00:00:00Z',prices:{'anthropic/claude-haiku-5-5':{inputUsdPerMillion:'0.1',outputUsdPerMillion:'0.5',callReserveKrw:'1',source:'https://platform.claude.com/docs/en/about-claude/pricing'}}}}:{})});}));
 const claude=createPurposeProvider({model:'claude-haiku-5-5',apiKey:'k',contractConfirmed:true,generationRetry:true,fetchFn:async(url,init)=>{
  const body=JSON.parse(String(init?.body));if(String(url)===ANTHROPIC_COUNT_URL)return Response.json({input_tokens:100});
  bodies.push(body);const q=joinClaudeUserBlocks(body.messages[0].content);
  if(body.max_tokens===1)return q.stage==='locate'&&o.warmup?o.warmup():message('',{tokens:1,stop:'max_tokens'});
  if(q.stage==='purpose'){const ids=q.sources.documents.flatMap((d:any)=>d.spans.map((s:any)=>s.id));return message(JSON.stringify({goals:[{clauses:[{sourceRefs:[ids[0]],expectedObservable:'Retain work',conditions:[],exceptions:[],obligation:'required',evidenceNeed:'static'},{sourceRefs:[ids.at(-1)],expectedObservable:'Log retained items',conditions:[],exceptions:[],obligation:'required',evidenceNeed:'static'}]}],ambiguities:[]}));}
  if(q.stage==='locate'){
   const l=q.localization,ids=q.spec.goals[0].clauses.map((c:any)=>c.id),usage=o.locateUsage??{input:100,cacheRead:0};
   // Round 0 reads both sides of file 0 (its hunks become covered); round 1 reads two more head files; round 2 selects.
   const target=(side:string,i:number)=>l.initial.changed.find((f:any)=>f.side===side&&f.path===files[i].path).id;
   const actions=l.round===0?[target('head',0),target('base',0)]:l.round===1?[target('head',1),target('head',2)]:[];
   if(actions.length&&l.actionsRemaining>0)return message(JSON.stringify({actions:actions.map((t,k)=>({targetId:t,startLine:3,endLine:45,clauseId:ids[k%2]})),clauses:[],stopReason:'continue'}),usage);
   return message(JSON.stringify({actions:[],clauses:ids.map((id:string)=>({clauseId:id,evidenceRefs:l.selectionSources.map((e:any)=>e.id).slice(0,2),counterEvidenceRefs:[]})),stopReason:'selected'}),usage);
  }
  const ev=q.evidence.map((e:any)=>e.id).slice(0,2),ids=q.focus?[q.focus.clauseId]:q.spec.goals.flatMap((g:any)=>g.clauses.map((c:any)=>c.id));
  return message(JSON.stringify({units:ids.map((id:string)=>({candidateClauseIds:[id],purpose:'Retain work',implementation:'supports',changeSummary:null,scopeNotes:[],evidenceRefs:ev,counterEvidenceRefs:[],readerPoints:[{text:'Pending work stays.',evidenceRefs:ev}],evidenceNotes:[]})),contextClauseIds:[]}));
 }});
 const provider=(request:PurposeProviderRequest,signal:AbortSignal)=>{requests.push(structuredClone(request));return claude(request,signal);};
 const sha=(c:string)=>createHash('sha1').update('blob '+Buffer.byteLength(c)+'\0'+c).digest('hex');
 const backend={manifest:vi.fn(async(side:string,revision:string)=>({repository:'acme/work',revision,treeSha:(side==='head'?'d':'e').repeat(40),complete:true,entries:files.map(f=>{const c=revision===head?f.head:f.base;return {path:f.path,blobSha:sha(c),size:Buffer.byteLength(c),mode:'100644' as const};})})),
  readBlob:vi.fn(async(e:{path:string},revision:string)=>{const f=files.find(x=>x.path===e.path)!,c=revision===head?f.head:f.base;return {path:e.path,revision,blobSha:sha(c),content:c,bytesRead:Buffer.byteLength(c),complete:true};})};
 const run=(extra:Partial<PurposeAssessmentOptions>={})=>withPaidAnalysis('locate-cache-'+Math.random(),()=>assessPurpose(input,generateVerificationReportV2FromInput(input),{mode:'advisory',reportLanguage:'en',flow:'explore_final_v1',finalFormat:'purpose_units_v2',localization:{mode:'ai',backend},provider,readCurrentInput:async()=>input,dualJudgment:true,assessFanout:true,locateCache:true,...extra}));
 const locates=()=>bodies.filter(b=>joinClaudeUserBlocks(b.messages[0].content).stage==='locate');
 return {run,ledger,bodies,requests,locates};
}

it('sends every locate request of both samples over one identical cached block, warmed first',async()=>{
 const f=fixture();
 const result=await f.run();
 const locate=f.locates();expect(locate).toHaveLength(7);
 expect(locate[0].max_tokens).toBe(1);expect(locate.slice(1).every(b=>b.max_tokens===32768)).toBe(true);
 const shared=(b:any)=>JSON.stringify([b.system,b.messages[0].content[0],b.thinking,b.output_config.effort]);
 expect(new Set(locate.map(shared)).size).toBe(1);
 for(const b of locate){
  expect(b.messages).toHaveLength(1);expect(b.messages[0].content).toHaveLength(2);
  expect(b.messages[0].content[0].cache_control).toEqual({type:'ephemeral'});expect(JSON.stringify(b).split('cache_control')).toHaveLength(2);
  expect(JSON.parse(b.messages[0].content[0].text)).toMatchObject({stage:'locate',flow:'explore_final_v1'});
 }
 const rounds=locate.slice(1).map(b=>JSON.parse(b.messages[0].content[1].text).localization.round);
 expect(rounds.sort()).toEqual([0,0,1,1,2,2]);
 // The warm-up sends the first round's request and format, so both samples' first rounds read its entry.
 const first=locate.slice(1).filter(b=>JSON.parse(b.messages[0].content[1].text).localization.round===0);
 for(const b of first){expect(b.output_config.format).toEqual(locate[0].output_config.format);expect(b.messages[0].content[1]).toEqual(locate[0].messages[0].content[1]);}
 // After file 0 was read on both sides its hunks are reported covered in the round block, not in the shared diff.
 const updates=locate.slice(1).map(b=>JSON.parse(b.messages[0].content[1].text).localization.hunkUpdates);
 expect(updates.some(u=>u.length===2&&u.every((h:any)=>h.patchOmitted==='covered_by_selection_sources'))).toBe(true);
 expect(result.report.purposeReview!.clauses.length).toBeGreaterThan(0);
 expect(result.assessment!.limitations).not.toContain('locate_cache_unavailable');
});

it('carries exactly the single-block request content: the joined blocks equal it for every round',async()=>{
 const f=fixture();await f.run();
 const locate=f.requests.filter(r=>r.stage==='locate'&&!r.cacheWarmup);expect(locate.length).toBe(6);
 let updated=0;
 for(const request of locate){
  const split=purposeProviderInput(request,{claude:true}),single=purposeProviderInput({...request,locateCache:undefined},{claude:true});
  expect(split).toHaveLength(3);expect(single).toHaveLength(2);
  expect(split[0].content).toBe(claudeLocateCacheText(single[0].content));
  expect(joinClaudeUserBlocks([{text:split[1].content},{text:split[2].content}])).toEqual(JSON.parse(single[1].content));
  updated+=JSON.parse(split[2].content).localization.hunkUpdates.length;
 }
 expect(updated).toBeGreaterThan(0);
 // Round r's block is not a prefix of round r+1's (state is rewritten each round), so only the stable block is cached.
 const blocks=locate.map(r=>purposeProviderInput(r,{claude:true})[2].content);
 expect(blocks.some((b,i)=>i>0&&!b.startsWith(blocks[i-1].slice(0,-2)))).toBe(true);
});

it('settles cached locate responses with the cache-read formula',async()=>{
 const f=fixture({locateUsage:{input:300,cacheRead:9000}});await f.run({dualJudgment:false});
 const settles=f.ledger.filter(b=>b.p_action==='settle').map(b=>b.p_charge);
 expect(settles.filter(c=>c===Math.ceil(((300+900)*.1+2*.5)*1500/1000))).toHaveLength(3);
});

it('keeps the split request when the warm-up fails with a server error',async()=>{
 const f=fixture({warmup:()=>Response.json({type:'error',error:{type:'api_error',message:'x'}},{status:500})});
 const result=await f.run();
 expect(f.locates().slice(1).every(b=>Array.isArray(b.messages[0].content))).toBe(true);
 expect(result.assessment!.limitations).not.toContain('locate_cache_unavailable');
});

it('falls back to the single-block locate request when the warm-up is rejected with HTTP 400',async()=>{
 const f=fixture({warmup:()=>Response.json({type:'error',error:{type:'invalid_request_error',message:'x'}},{status:400})});
 const result=await f.run();
 const locate=f.locates();expect(locate[0].max_tokens).toBe(1);
 expect(locate.slice(1).every(b=>typeof b.messages[0].content==='string'&&!JSON.stringify(b).includes('cache_control'))).toBe(true);
 expect(locate.slice(1).every(b=>!b.system.includes('hunkUpdates'))).toBe(true);
 expect(result.assessment!.limitations).toContain('locate_cache_unavailable');
});

it('sends the single-block request without a warm-up when the switch is off, and leaves the GPT route unchanged',async()=>{
 const f=fixture();await f.run({locateCache:false});
 const locate=f.locates();expect(locate).toHaveLength(6);
 expect(locate.every(b=>typeof b.messages[0].content==='string'&&b.max_tokens===32768)).toBe(true);
 const input:any={repositoryPrivate:false,url:'https://github.com/owner/repo/pull/7'},env={ANTHROPIC_API_KEY:'k',AGENTPROOF_ANTHROPIC_PURPOSE_CONTRACT_CONFIRMED:'1'};
 expect(createRuntimePurposeOptions(input,{env,readCurrentInput:async()=>input}).locateCache).toBe(true);
 expect(createRuntimePurposeOptions(input,{env:{...env,AGENTPROOF_CLAUDE_LOCATE_CACHE:'0'},readCurrentInput:async()=>input}).locateCache).toBe(false);
 expect(createRuntimePurposeOptions(input,{env:{OPENAI_API_KEY:'k',AGENTPROOF_OPENAI_PURPOSE_CONTRACT_CONFIRMED:'1',AGENTPROOF_PURPOSE_PROVIDER:'openai'},readCurrentInput:async()=>input}).locateCache).toBe(false);
 const request=f.requests.find(r=>r.stage==='locate')!;
 expect(purposeProviderInput({...request,locateCache:true})).toEqual(purposeProviderInput(request));
});
