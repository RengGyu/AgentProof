import {afterEach,expect,it,vi} from 'vitest';
import {createHash} from 'node:crypto';
import {assessPurpose,type PurposeAssessmentOptions} from './purpose-assessment';
import {createPurposeProvider} from './purpose-provider';
import {withPaidAnalysis} from './paid-budget';
import {capturePurposeDiffIndex} from './purpose-github';
import {generateVerificationReportV2FromInput} from './verifier';
import {purposeFailureDiagnostic} from './purpose-failure';
import {purposeFinalRequestSchema} from './purpose-contract';
import {purposeWireSchema} from './purpose-provider';
import {anthropicWireSchema,ANTHROPIC_COUNT_URL} from './anthropic-purpose-wire';
import {withPurposeMeasurement,type PurposeMeasurementEvent} from './purpose-measurement';
import {createRuntimePurposeOptions} from './purpose-runtime';
import type {PullRequestInput} from './types';

/** E85 S3: Claude assess judges one purpose member per request over a shared, cached prefix. Fake fetch only; no network. */
afterEach(()=>{vi.unstubAllGlobals();vi.unstubAllEnvs();vi.restoreAllMocks();vi.useRealTimers();});
const head='a'.repeat(40),base='b'.repeat(40),content='export const work = true;';
const haiku={inputUsdPerMillion:'0.1',outputUsdPerMillion:'0.5',callReserveKrw:'1',source:'https://platform.claude.com/docs/en/about-claude/pricing'};
const message=(text:string,o:{tokens?:number;stop?:string;input?:number;cacheRead?:number}={})=>({id:'msg',type:'message',role:'assistant',model:'claude-haiku-5-5',stop_reason:o.stop??'end_turn',
 content:[{type:'thinking',thinking:'PRIVATE_THINKING_CANARY',signature:'s'},{type:'text',text}],usage:{input_tokens:o.input??100,output_tokens:o.tokens??20,cache_read_input_tokens:o.cacheRead??0,cache_creation_input_tokens:0}});
type Generation={q:any;focus?:string;body:any;n:number};
function fixture(o:{answer?:(g:Generation,wire:any)=>any;warmup?:(body:any)=>Response;conditions?:boolean}={}){
 const input:PullRequestInput={title:'Retain work',description:'Keep pending work until completion.\n\nLog every retained item.',taskText:'',repositoryPrivate:false,url:'https://github.com/acme/work/pull/8',changedFiles:[{path:'work.ts',status:'modified',patch:'@@ -1 +1 @@\n-old\n+new'}],checks:[],logs:[],sourceProvenance:{version:1,origin:'github_snapshot',headSha:head,baseSha:base,evidenceCapturedAt:'2026-11-13T00:00:00Z',inputFingerprint:{version:1,algorithm:'sha256',value:'c'.repeat(64),coverage:'github_metadata'}}};
 capturePurposeDiffIndex(input,input.changedFiles.map(f=>({filename:f.path,patch:f.patch})),{baseRefSha:base,diffBaseSha:base,headSha:head});
 const ledger:any[]=[],requests:Array<{count:boolean;body:any}>=[],generations:Generation[]=[],ordinals:Record<string,number>={};
 vi.spyOn(console,'warn').mockImplementation(()=>{});vi.spyOn(console,'info').mockImplementation(()=>{});
 vi.stubEnv('AGENTPROOF_CONTROL_PLANE_SUPABASE_URL','https://budget.fixture');vi.stubEnv('AGENTPROOF_CONTROL_PLANE_SUPABASE_SERVICE_ROLE_KEY','SERVICE_CANARY');
 vi.stubGlobal('fetch',vi.fn(async(_url,init)=>{const body=JSON.parse(String(init?.body));ledger.push(body);
  return Response.json({allowed:true,...(body.p_action==='config'?{config:{timeZone:'UTC',krwPerUsd:'1500',validUntil:'2099-01-01T00:00:00Z',prices:{'anthropic/claude-haiku-5-5':haiku}}}:{})});}));
 const provider=createPurposeProvider({model:'claude-haiku-5-5',apiKey:'API_CANARY',contractConfirmed:true,generationRetry:true,fetchFn:async(url,init)=>{
  const body=JSON.parse(String(init?.body)),count=String(url)===ANTHROPIC_COUNT_URL;requests.push({count,body});
  if(count)return Response.json({input_tokens:100});
  if(body.max_tokens===1)return o.warmup?.(body)??Response.json(message('',{tokens:1,stop:'max_tokens'}));
  const blocks=body.messages[0].content,q=typeof blocks==='string'?JSON.parse(blocks):Object.assign({},...blocks.map((b:any)=>JSON.parse(b.text)));
  const focus=q.focus?.clauseId,key=q.stage+':'+(focus??''),n=ordinals[key]=(ordinals[key]??0)+1,g={q,focus,body,n};generations.push(g);
  const wire=answer(q,focus,o.conditions);const out=o.answer?.(g,wire)??wire;
  return out instanceof Response?out:Response.json(message(JSON.stringify(out)));
 }});
 const blobSha=createHash('sha1').update('blob '+Buffer.byteLength(content)+'\0'+content).digest('hex');
 const backend={manifest:vi.fn(async(_side:unknown,revision:string)=>({repository:'acme/work',revision,treeSha:'d'.repeat(40),complete:true,entries:[{path:'work.ts',blobSha,size:Buffer.byteLength(content),mode:'100644' as const}]})),readBlob:vi.fn(async(e:{path:string},revision:string)=>({path:e.path,revision,blobSha,content,bytesRead:Buffer.byteLength(content),complete:true}))};
 const run=(extra:Partial<PurposeAssessmentOptions>={})=>withPaidAnalysis('fanout-'+Math.random(),()=>assessPurpose(input,generateVerificationReportV2FromInput(input),{mode:'advisory',reportLanguage:'en',flow:'explore_final_v1',finalFormat:'purpose_units_v2',localization:{mode:'hunk',backend},provider,readCurrentInput:async()=>input,dualJudgment:true,assessFanout:true,...(o.conditions?{qualifierAssessment:'member_v1' as const}:{}),...extra}));
 const members=()=>generations.filter(g=>g.q.stage==='assess');
 return {input,run,ledger,requests,generations,members};
}
function answer(q:any,focus:string|undefined,conditions=false):any {
 if(q.stage==='purpose'){
  const ids=q.sources.documents.flatMap((d:any)=>d.spans.map((s:any)=>s.id));
  return {goals:[{clauses:[
   {sourceRefs:[ids[0]],expectedObservable:'Retain work',conditions:conditions?['until completion']:[],exceptions:[],obligation:'required',evidenceNeed:'static'},
   {sourceRefs:[ids.at(-1)],expectedObservable:'Log retained items',conditions:[],exceptions:[],obligation:'required',evidenceNeed:'static'}]}],ambiguities:[]};
 }
 const evidenceRefs=q.evidence.map((e:any)=>e.id),ids=q.spec.goals.flatMap((g:any)=>g.clauses.map((c:any)=>c.id));
 const unit=(id:string)=>({candidateClauseIds:[id],purpose:'Retain work',implementation:'supports',changeSummary:null,scopeNotes:[],evidenceRefs,counterEvidenceRefs:[],readerPoints:[{text:'Pending work stays available.',evidenceRefs}],evidenceNotes:[],
  ...(conditions?{qualifierVerdicts:q.spec.goals.flatMap((g:any)=>g.clauses).find((c:any)=>c.id===id).qualifiers.map((x:any)=>({qualifierId:x.id,implementation:'supports',evidenceRefs:evidenceRefs.slice(0,1)}))}:{})});
 return {units:(focus?[focus]:ids).map(unit),contextClauseIds:[]};
}
const rows=(report:any)=>report.purposeReview.clauses.map((c:any)=>c.implementation);

it('sends a fixed assess schema: byte-identical for different requests and free of their IDs',()=>{
 const one={spec:{goals:[{clauses:[{id:'pc_aaaaaaaa',sourceRefs:['ps_one'],conditions:['x'],exceptions:[]}]}]},evidence:[{id:'pe_one'}],sources:{spans:[{id:'ps_one',kind:'pr_body'},{id:'ps_iss',kind:'linked_issue'}]}};
 const two={spec:{goals:[{clauses:[{id:'pc_bbbbbbbb',sourceRefs:['ps_two'],conditions:[],exceptions:['y']},{id:'pc_cccccccc',sourceRefs:[],conditions:[],exceptions:[]}]}]},evidence:[{id:'pe_two'},{id:'pe_three'}],sources:{spans:[{id:'ps_two',kind:'pr_body'}]}};
 const sent=(r:any)=>JSON.stringify(anthropicWireSchema(purposeWireSchema(purposeFinalRequestSchema(r.spec,r.evidence,'purpose_units_v2',r.sources,'member_comparison_v2',true))));
 expect(sent(one)).toBe(sent(two));
 for(const id of ['pc_aaaaaaaa','pe_one','ps_one','ps_iss','pc_aaaaaaaa:condition:0','pc_bbbbbbbb','pe_two'])expect(sent(one)).not.toContain(id);
 expect(sent(one)).toContain('"enum":["supports","contradicts","unknown"]');
 // Repeated plain lists are referenced once (E85 S3 live check: inline, Claude rejected the grammar as too large).
 const wire=JSON.parse(sent(one));expect(Object.keys(wire.$defs)).toHaveLength(3);expect(sent(one).length).toBeLessThan(4300);
 // The ID schema still exists for restore and differs per request.
 expect(JSON.stringify(purposeFinalRequestSchema(one.spec,one.evidence,'purpose_units_v2',one.sources as any,'member_comparison_v2'))).toContain('pe_one');
 expect(()=>purposeFinalRequestSchema(one.spec,one.evidence,'purpose_units_v1',undefined,undefined,true)).toThrow('purpose_wire_schema_unsupported');
});

it('sends one warm-up and one request per member and sample over an identical cached prefix',async()=>{
 const f=fixture(),events:PurposeMeasurementEvent[]=[];
 const result=await withPurposeMeasurement(e=>events.push(e),()=>f.run());
 const assess=f.requests.filter(r=>!r.count&&(typeof r.body.messages[0].content!=='string'));
 const warm=assess.filter(r=>r.body.max_tokens===1),members=assess.filter(r=>r.body.max_tokens!==1);
 expect(warm).toHaveLength(1);expect(members).toHaveLength(4);
 expect(members.every(r=>r.body.max_tokens===16384)).toBe(true);
 const shared=(r:any)=>JSON.stringify([r.body.system,r.body.messages[0].content[0],r.body.thinking,r.body.output_config]);
 expect(new Set(assess.map(shared)).size).toBe(1);
 expect(assess[0].body.messages[0].content[0].cache_control).toEqual({type:'ephemeral'});expect(assess[0].body.messages[0].content[1].cache_control).toBeUndefined();
 expect(JSON.parse(assess[0].body.messages[0].content[0].text)).toMatchObject({stage:'assess'});
 // The warm-up goes first, with the first member's focus.
 const firstAssess=f.requests.findIndex(r=>!r.count&&typeof r.body.messages[0].content!=='string');
 expect(f.requests[firstAssess].body.max_tokens).toBe(1);
 const ids=result.spec!.goals.flatMap(g=>g.clauses.map(c=>c.id));expect(ids).toHaveLength(2);
 expect(JSON.parse(warm[0].body.messages[0].content[1].text)).toEqual({focus:{clauseId:ids[0]}});
 const focusOf=(r:any)=>JSON.parse(r.body.messages[0].content[1].text).focus.clauseId;
 expect(members.map(focusOf).sort()).toEqual([...ids,...ids].sort());
 const samples=events.filter(e=>e.kind==='generation'&&e.stage==='assess'&&e.transition==='reserved').map(e=>e.sample??null);
 expect(samples.sort()).toEqual(['A','A','B','B',null].sort());
 // The count body is the generation body without max_tokens, cache_control included.
 const counts=f.requests.filter(r=>r.count&&typeof r.body.messages[0].content!=='string');
 expect(counts.map(c=>JSON.stringify(c.body))).toEqual(assess.map(r=>{const {max_tokens:_m,...rest}=r.body;return JSON.stringify(rest);}));
 expect(rows(result.report)).toEqual(['supports','supports']);
 expect(result.assessment!.limitations).not.toContain('assess_member_incomplete');
 expect(events.filter(e=>e.kind==='dual')).toHaveLength(1);
 expect(JSON.stringify(result.report)).not.toContain('PRIVATE_THINKING_CANARY');
});

it('settles a cached member response with the cache-read formula through the runtime path',async()=>{
 const f=fixture({answer:(g,wire)=>g.focus?Response.json(message(JSON.stringify(wire),{input:500,cacheRead:20000,tokens:30})):undefined});
 await f.run({dualJudgment:false});
 const reserves=f.ledger.filter(b=>b.p_action==='reserve'),settles=f.ledger.filter(b=>b.p_action==='settle');
 expect(settles.map(b=>b.p_call)).toEqual(reserves.map(b=>b.p_call));
 // S2: input 500 + ceil(0.1 × 20,000 cache reads), output 30, for each of the two members.
 expect(settles.filter(b=>b.p_charge===Math.ceil(((500+2000)*.1+30*.5)*1500/1000))).toHaveLength(2);
 // The warm-up settles its exact one output token.
 expect(settles.some(b=>b.p_charge===Math.ceil((100*.1+1*.5)*1500/1000))).toBe(true);
});

it('fills one member that fails twice with an unknown row and the member limitation; the report completes',async()=>{
 let bad='';
 const f=fixture({answer:(g,wire)=>{if(g.q.stage!=='assess')return;bad||=g.focus!;if(g.focus===bad)return {units:[],contextClauseIds:[]};return wire;}});
 const result=await f.run({dualJudgment:false});
 expect(f.members().filter(g=>g.focus===bad)).toHaveLength(2);
 expect(f.members().filter(g=>g.focus!==bad)).toHaveLength(1);
 const ids=result.spec!.goals.flatMap(g=>g.clauses.map(c=>c.id));
 const byId=Object.fromEntries(result.report.purposeReview!.clauses.map(c=>[c.clauseId,c.implementation]));
 expect(Object.values(byId).sort()).toEqual(['supports','unknown']);expect(ids).toContain(bad);
 expect(result.assessment!.limitations).toContain('assess_member_incomplete');
});

it('replays a member cut at max_tokens once and keeps both samples',async()=>{
 const f=fixture({answer:(g,wire)=>g.q.stage==='assess'&&g.n===1?Response.json(message('{',{stop:'max_tokens'})):wire});
 const result=await f.run();
 // The first answer for each member (one sample) stops at max_tokens; each is sent once more.
 expect(f.members()).toHaveLength(6);
 expect(rows(result.report)).toEqual(['supports','supports']);
 expect(result.assessment!.limitations).not.toContain('assess_member_incomplete');
});

it('stops the analysis on a fatal member failure',async()=>{
 const f=fixture({answer:(g,wire)=>g.q.stage==='assess'&&g.n===1&&f.members().length===1?Response.json({type:'error',error:{type:'authentication_error',message:'x'}},{status:401}):wire});
 let error:unknown;try{await f.run();}catch(e){error=e;}
 expect(error).toBeDefined();expect(purposeFailureDiagnostic(error).providerHTTPStatus).toBe(401);
});

it('continues without the cache when the warm-up fails with a server error',async()=>{
 const f=fixture({warmup:()=>Response.json({type:'error',error:{type:'api_error',message:'x'}},{status:500})});
 const result=await f.run();
 expect(f.requests.filter(r=>!r.count&&r.body.max_tokens===1)).toHaveLength(1);
 expect(f.members()).toHaveLength(4);
 expect(rows(result.report)).toEqual(['supports','supports']);
});

it('drops an unknown ID in an array and counts it; a wrong single ID is replayed once',async()=>{
 const events:PurposeMeasurementEvent[]=[];
 const f=fixture({conditions:true,answer:(g,wire)=>{
  if(g.q.stage!=='assess')return;
  wire.units[0].evidenceRefs=[...wire.units[0].evidenceRefs,'pe_not_issued'];
  if(g.focus===g.q.spec.goals[0].clauses[0].id&&g.n===1)wire.units[0].qualifierVerdicts[0].qualifierId='not_issued:condition:0';
  return wire;
 }});
 const result=await withPurposeMeasurement(e=>events.push(e),()=>f.run({dualJudgment:false}));
 const restore=events.filter(e=>e.kind==='restore');
 expect(restore.length).toBe(3);expect(restore.every(e=>e.kind==='restore'&&e.ids===1&&e.stage==='assess')).toBe(true);
 const first=result.spec!.goals[0].clauses[0].id;
 expect(f.members().filter(g=>g.focus===first)).toHaveLength(2);
 expect(result.assessment!.limitations).not.toContain('assess_member_incomplete');
 expect(JSON.stringify(result.report)).not.toContain('pe_not_issued');
});

it('keeps one assess request per sample when the switch is off',async()=>{
 const f=fixture();
 const result=await f.run({assessFanout:false});
 const assess=f.generations.filter(g=>g.q.stage==='assess');
 expect(assess).toHaveLength(2);expect(assess.every(g=>!g.focus&&typeof g.body.messages[0].content==='string'&&g.body.max_tokens===32768)).toBe(true);
 expect(JSON.stringify(f.requests.map(r=>r.body))).not.toContain('cache_control');
 expect(rows(result.report)).toEqual(['supports','supports']);
 const input:any={repositoryPrivate:false,url:'https://github.com/owner/repo/pull/7'},env={ANTHROPIC_API_KEY:'k',AGENTPROOF_ANTHROPIC_PURPOSE_CONTRACT_CONFIRMED:'1'};
 expect(createRuntimePurposeOptions(input,{env,readCurrentInput:async()=>input}).assessFanout).toBe(true);
 expect(createRuntimePurposeOptions(input,{env:{...env,AGENTPROOF_CLAUDE_ASSESS_FANOUT:'0'},readCurrentInput:async()=>input}).assessFanout).toBe(false);
 expect(createRuntimePurposeOptions(input,{env:{OPENAI_API_KEY:'k',AGENTPROOF_OPENAI_PURPOSE_CONTRACT_CONFIRMED:'1',AGENTPROOF_PURPOSE_PROVIDER:'openai'},readCurrentInput:async()=>input}).assessFanout).toBe(false);
});

/** Property names and required lists at every object level, by path; anyOf branches and array items included. */
function shape(node:any,path='$',out:Record<string,string>={}):Record<string,string>{
 if(!node||typeof node!=='object')return out;
 if(node.properties)out[path]=JSON.stringify([Object.keys(node.properties).sort(),[...(node.required??[])].sort()]);
 for(const [k,v] of Object.entries(node.properties??{}))shape(v,path+'.'+k,out);
 if(node.items)shape(node.items,path+'[]',out);
 (node.anyOf??[]).forEach((b:any,i:number)=>shape(b,path+'|'+i,out));
 return out;
}
it.each([['with a linked issue',true],['without a linked issue',false]] as const)('keeps the request schema property set and required lists in the fixed schema (%s)',(_name,issue)=>{
 const spans=[{id:'ps_body',kind:'pr_body',sourceUnitId:'su_b',start:0,end:4,text:'Keep'},...(issue?[{id:'ps_issue',kind:'linked_issue',sourceUnitId:'su_i',start:0,end:4,text:'Keep'}]:[])];
 const spec={goals:[{clauses:[{id:'pc_one',sourceRefs:spans.map(s=>s.id),conditions:['when queued'],exceptions:['not on retry']}]}]},evidence=[{id:'pe_one'}];
 for(const qualifiers of ['member_comparison_v2','member_v1',undefined] as const){
  const request=purposeFinalRequestSchema(spec,evidence,'purpose_units_v2',{spans} as any,qualifiers),fixed=purposeFinalRequestSchema(spec,evidence,'purpose_units_v2',{spans} as any,qualifiers,true);
  expect(shape(fixed)).toEqual(shape(request));
  expect(Object.keys(shape(fixed)).length).toBeGreaterThan(8);
 }
});

it('does not replay a member request the provider rejects with HTTP 400',async()=>{
 let bad='';
 const f=fixture({answer:(g,wire)=>{if(g.q.stage!=='assess')return;bad||=g.focus!;return g.focus===bad?Response.json({type:'error',error:{type:'invalid_request_error',message:'x'}},{status:400}):wire;}});
 const result=await f.run({dualJudgment:false});
 expect(f.members().filter(g=>g.focus===bad)).toHaveLength(1);
 expect(Object.values(Object.fromEntries(result.report.purposeReview!.clauses.map(c=>[c.clauseId,c.implementation]))).sort()).toEqual(['supports','unknown']);
 expect(result.assessment!.limitations).toContain('assess_member_incomplete');
});

it('falls back to one assess request per sample when the warm-up is rejected with HTTP 400',async()=>{
 const f=fixture({warmup:()=>Response.json({type:'error',error:{type:'invalid_request_error',message:'The compiled grammar is too large'}},{status:400})});
 const result=await f.run();
 expect(f.requests.filter(r=>!r.count&&r.body.max_tokens===1)).toHaveLength(1);
 const assess=f.members();
 expect(assess).toHaveLength(2);expect(assess.every(g=>!g.focus&&typeof g.body.messages[0].content==='string'&&g.body.max_tokens===32768)).toBe(true);
 expect(rows(result.report)).toEqual(['supports','supports']);
 expect(result.assessment!.limitations).toContain('assess_fanout_unavailable');
 expect(result.assessment!.limitations).not.toContain('assess_member_incomplete');
});
