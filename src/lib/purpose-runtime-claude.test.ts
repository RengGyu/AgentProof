import {afterEach,expect,it,vi} from 'vitest';
import {createRuntimePurposeOptions} from './purpose-runtime';
import {createPurposeProvider,claudePurposeText,LUNA_PURPOSE_PROFILE} from './purpose-provider';
import {TERRA_READER_PROFILE} from './purpose-reader-writing';
import {assessPurpose} from './purpose-assessment';
import {generateVerificationReportV2FromInput} from './verifier';
import {capturePurposeDiffIndex} from './purpose-github';
import {purposeRuntimeFetch,joinClaudeUserBlocks} from './test-support/purpose-runtime-fixture';
import {withPaidAnalysis} from './paid-budget';
import {purposeFailureDiagnostic} from './purpose-failure';
import {isDualSampleFatal} from './purpose-dual-consensus';
import {isPurposeReview} from './purpose-summary';
import {withPurposeMeasurement} from './purpose-measurement';
import {purposeVerdict,purposeVerdictState} from './shared-report-copy';
import {reportCopy} from '@/components/report-copy';
import {CLAUDE_DESCRIPTION_CHECK_TEXT,descriptionCheckSchema} from './purpose-description-check';
import {purposeWireSchema} from './purpose-provider';
import {ANTHROPIC_COUNT_URL,ANTHROPIC_MESSAGES_URL,ANTHROPIC_VERSION,CLAUDE_ANALYSIS_PROFILE,CLAUDE_WRITER_PROFILE,collapseAnthropicRowAlternatives,restoreAnthropicLimits,anthropicBodies,anthropicMessages,anthropicResponseText,anthropicWireSchema,closedAnthropicFailure,purposeProviderFamily,readAnthropicCount,readAnthropicUsage} from './anthropic-purpose-wire';

afterEach(()=>{vi.unstubAllGlobals();vi.unstubAllEnvs();vi.restoreAllMocks();vi.useRealTimers();});
// E87: these runtime tests pin the request sequence and bytes with the description check switched off; with it off they are today's.
// The description check tests below switch it on (the runtime default).
const env={ANTHROPIC_API_KEY:'ANTHROPIC_CANARY',AGENTPROOF_ANTHROPIC_PURPOSE_CONTRACT_CONFIRMED:'1',AGENTPROOF_CLAUDE_DESCRIPTION_CHECK:'0'};
const req={stage:'purpose',flow:'explore_final_v1',sources:{spans:[{id:'gpsp_one'}]}} as const;
const signal=()=>new AbortController().signal;
const prices={
 'anthropic/claude-haiku-5-5':{inputUsdPerMillion:'0.1',outputUsdPerMillion:'0.5',callReserveKrw:'100',source:'https://platform.claude.com/docs/en/about-claude/pricing'},
 'anthropic/claude-sonnet-5-5':{inputUsdPerMillion:'2',outputUsdPerMillion:'10',callReserveKrw:'500',source:'https://platform.claude.com/docs/en/about-claude/pricing'},
};
const message=(options:{model?:string;tokens?:number;stop?:string;text?:string;cacheRead?:number;cacheWrite?:number;cacheUsage?:object;input?:number}={})=>({id:'msg_fixture',type:'message',role:'assistant',model:options.model??'claude-haiku-5-5',stop_reason:options.stop??'end_turn',
 content:[{type:'thinking',thinking:'PRIVATE_THINKING_CANARY',signature:'sig'},{type:'text',text:options.text??'{"goals":[],"ambiguities":[]}'}],
 usage:{input_tokens:options.input??100,output_tokens:options.tokens??2,cache_read_input_tokens:options.cacheRead??0,cache_creation_input_tokens:options.cacheWrite??0,...options.cacheUsage}});
function remoteBudget(){
 const actions:any[]=[];
 vi.stubEnv('AGENTPROOF_CONTROL_PLANE_SUPABASE_URL','https://budget.fixture');vi.stubEnv('AGENTPROOF_CONTROL_PLANE_SUPABASE_SERVICE_ROLE_KEY','SERVICE_CANARY');
 vi.stubGlobal('fetch',vi.fn(async(_u,init)=>{const b=JSON.parse(String(init?.body));actions.push(b);return Response.json({allowed:true,...(b.p_action==='config'?{config:{timeZone:'UTC',krwPerUsd:'1500',validUntil:'2099-01-01T00:00:00Z',prices}}:{})});}));
 return actions;
}
function provider(responses:Response[],count=100){
 const calls:any[]=[];
 const fetchFn=vi.fn(async(url,init)=>{calls.push({url:String(url),headers:init?.headers,body:JSON.parse(String(init?.body))});return String(url)===ANTHROPIC_COUNT_URL?Response.json({input_tokens:count}):responses.shift()!;});
 return {calls,fetchFn,p:createPurposeProvider({model:'claude-haiku-5-5',apiKey:env.ANTHROPIC_API_KEY,contractConfirmed:true,generationRetry:true,fetchFn})};
}
/** The pull request input the runtime tests share; its diff index is captured so the fixture can serve the file. */
function pullRequestInput(){
 const head='a'.repeat(40),base='b'.repeat(40),path='queue.py',patch='@@ -1 +1 @@\n-pending = discard()\n+pending = retain()';
 const input:any={title:'Retain pending work',taskText:'',description:'Keep pending work.',repositoryPrivate:false,url:'https://github.com/owner/repo/pull/7',changedFiles:[{path,status:'modified',patch}],checks:[],logs:[],sourceProvenance:{version:1,origin:'github_snapshot',headSha:head,baseSha:base,evidenceCapturedAt:new Date().toISOString(),inputFingerprint:{version:1,algorithm:'sha256',value:'c'.repeat(64),coverage:'github_metadata'}}};
 capturePurposeDiffIndex(input,[{filename:path,patch}],{baseRefSha:base,diffBaseSha:base,headSha:head});
 return {input,path};
}
/** The writer is told from analysis calls by its request (only it carries draftAnalysis), not by model: both run on Haiku by default. */
const isWriter=(body:any)=>JSON.stringify(body.messages).includes('draftAnalysis');
/** Speaks the Claude wire to the runtime and the existing OpenAI-shaped fixture underneath, so the same fixture proposals drive both routes. */
function claudeRuntimeFetch(inner:typeof fetch,requests:any[],writer:Parameters<typeof message>[0]={},mutateWriter?:(rows:any[])=>void,descheck?:(packet:any)=>Response):typeof fetch {
 return async(target,init)=>{
  const u=String(target);
  if(/^https:\/\/budget\.fixture\//.test(u)){
   const response=await inner(target,init),body=await response.json();
   if(body.config)body.config.prices={...body.config.prices,...prices};
   return Response.json(body,{status:response.status});
  }
  if(u!==ANTHROPIC_COUNT_URL&&u!==ANTHROPIC_MESSAGES_URL)return inner(target,init);
  const body=JSON.parse(String(init?.body)),count=u===ANTHROPIC_COUNT_URL;requests.push({url:u,body,count,headers:init?.headers});
  // The cache warm-up stops at its one output token; its content is never read.
  if(body.max_tokens===1)return Response.json(message({model:body.model,tokens:1,stop:'max_tokens',text:''}));
  // E87: the description check request (user JSON stage descheck) is answered by the test.
  if(typeof body.messages[0].content==='string'&&JSON.parse(body.messages[0].content).stage==='descheck'){
   if(count)return Response.json({input_tokens:100});
   return descheck?descheck(JSON.parse(body.messages[0].content)):new Response('{}',{status:500});
  }
  // A member request's shared and focus blocks read as one user JSON object for the OpenAI-shaped fixture.
  const turns=body.messages.map((m:any)=>typeof m.content==='string'?m:{...m,content:JSON.stringify(joinClaudeUserBlocks(m.content))});
  const openai={model:body.model,input:[{role:'developer',content:body.system},...turns],text:{format:{type:'json_schema',strict:true,schema:body.output_config.format.schema}}};
  const response=await inner(count?'https://api.openai.com/v1/responses/input_tokens':'https://api.openai.com/v1/responses',{method:'POST',body:JSON.stringify(openai)});
  const out=await response.json();
  if(count)return Response.json({input_tokens:out.input_tokens});
  let text=out.output[0].content[0].text;
  if(isWriter(body)){
   const parsed=JSON.parse(text);if(mutateWriter&&Array.isArray(parsed.result?.rows))mutateWriter(parsed.result.rows);
   // The sent schema asks for rows as an object keyed by clauseId; answer in that shape like the model would.
   if(Array.isArray(parsed.result?.rows)&&body.output_config.format.schema.properties.result.anyOf[0].properties.rows.type==='object')parsed.result.rows=Object.fromEntries(parsed.result.rows.map(({clauseId,...row}:any)=>[clauseId,row]));
   text=JSON.stringify(parsed);
  }
  return Response.json(message({model:body.model,text,...(isWriter(body)?writer:{})}));
 };
}

it('selects Claude by default and keeps GPT behind AGENTPROOF_PURPOSE_PROVIDER=openai',()=>{
 expect(purposeProviderFamily({})).toBe('anthropic');
 expect(purposeProviderFamily({AGENTPROOF_PURPOSE_PROVIDER:'anthropic'})).toBe('anthropic');
 expect(purposeProviderFamily({AGENTPROOF_PURPOSE_PROVIDER:' OpenAI '})).toBe('openai');
 const input:any={repositoryPrivate:false,url:'https://github.com/owner/repo/pull/7'};
 // A GPT key alone no longer starts analysis on the default route, and a Claude key alone does not start the GPT route.
 expect(()=>createRuntimePurposeOptions(input,{env:{OPENAI_API_KEY:'OPENAI_CANARY'},readCurrentInput:async()=>input})).toThrow();
 expect(()=>createRuntimePurposeOptions(input,{env:{...env,AGENTPROOF_PURPOSE_PROVIDER:'openai'},readCurrentInput:async()=>input})).toThrow();
 expect(()=>createRuntimePurposeOptions(input,{env,readCurrentInput:async()=>input})).not.toThrow();
});

it('requires the Anthropic account contract switch for both analysis and writing, without a network call',async()=>{
 const input:any={repositoryPrivate:false,url:'https://github.com/owner/repo/pull/7'},network=vi.fn();vi.stubGlobal('fetch',network);
 for(const confirmed of [undefined,'true','0']){
  const r=createRuntimePurposeOptions(input,{env:{...env,AGENTPROOF_ANTHROPIC_PURPOSE_CONTRACT_CONFIRMED:confirmed,AGENTPROOF_OPENAI_PURPOSE_CONTRACT_CONFIRMED:'1'},readCurrentInput:async()=>input});
  await expect(withPaidAnalysis('claude-missing-contract',()=>r.provider!(req,signal()))).rejects.toThrow('purpose_account_contract_unconfirmed');
  const {writerComparisonCases}=await import('../../scripts/purpose-writer-comparison-fixtures');await expect(withPaidAnalysis('claude-missing-writer-contract',()=>r.readerWriter!(writerComparisonCases()[0].analysis,signal()))).rejects.toThrow('purpose_account_contract_unconfirmed');
 }
 expect(network).not.toHaveBeenCalled();
});

it('runs Haiku analysis then Sonnet rows through the actual runtime with the same instructions as the GPT route',async()=>{
  const {input,path}=pullRequestInput();
 const actions=remoteBudget(),budget=fetch,requests:any[]=[];
 vi.stubGlobal('fetch',claudeRuntimeFetch(purposeRuntimeFetch(budget,'owner/repo',path,{onBudget:b=>actions.push(b)}),requests));
 const options=createRuntimePurposeOptions(input,{env,readCurrentInput:async()=>input,reportLanguage:'ko'});options.dualJudgment=false; // single-sample path under test
 const result=await withPaidAnalysis('runtime-claude',()=>assessPurpose(input,generateVerificationReportV2FromInput(input),options));
 const generation=requests.filter(r=>!r.count),analysis=generation.slice(0,-1),writer=generation.at(-1);
 // E85 S3/S6: locate and assess each start with one cache warm-up (max_tokens 1); then locate rounds and one assess request per member, over a cached shared block.
 const shared=(r:any)=>typeof r.body.messages[0].content==='string'?r.body.messages[0].content:r.body.messages[0].content[0].text;
 expect(analysis.map(r=>JSON.parse(shared(r)).stage)).toEqual(['purpose','locate','locate','locate','assess','assess']);
 expect(analysis.map(r=>r.body.max_tokens)).toEqual([32768,1,32768,32768,1,16384]);
 expect(requests.filter(r=>r.count)).toHaveLength(7);
 for(const r of requests)expect(r.headers).toMatchObject({'x-api-key':'ANTHROPIC_CANARY','anthropic-version':ANTHROPIC_VERSION});
 for(const {body} of analysis){
  expect(body).toMatchObject({model:CLAUDE_ANALYSIS_PROFILE.model,thinking:{type:'adaptive'},output_config:{effort:'medium',format:{type:'json_schema'}}});
  expect(body.messages).toHaveLength(1);expect(typeof body.system).toBe('string');
  expect(JSON.stringify(body)).not.toMatch(/"maximum"|"minimum"|"maxItems"/);
  expect(JSON.stringify(body).includes('cache_control')).toBe(JSON.parse(shared({body})).stage!=='purpose');
  const {$defs:_defs,...inline}=body.output_config.format.schema;expect(JSON.stringify(inline)).not.toMatch(/"type":"array","items":\{"type":"string","enum"/);
 }
 expect(writer.body).toMatchObject({model:CLAUDE_WRITER_PROFILE.model,max_tokens:32768,output_config:{effort:'high'}});
 // The count body is the generation body without max_tokens.
 const counts=requests.filter(r=>r.count);
 for(const [i,{body}] of generation.entries()){const {max_tokens:_max,...rest}=body;expect(counts[i].body).toEqual(rest);}
 expect(result.report.purposeReview?.clauses[0]).toMatchObject({implementation:'supports',purpose:'대기 중인 작업 유지',readerRow:{change:{text:'대기 중인 작업을 완료할 때까지 유지합니다.'}}});
 expect(result.report.purposeReview?.readerWriting?.model).toBe('claude-haiku-5-5');
 const settled=actions.filter(a=>a.p_action==='settle');
 expect(settled).toHaveLength(7);
 // Haiku 100/2 tokens: ceil((100*0.1+2*0.5)*1500/1000); each warm-up 100/1; the Haiku writer settles at the same Haiku price, in milli-won.
 const haiku=Math.ceil((100*.1+2*.5)*1500/1000),warm=Math.ceil((100*.1+1*.5)*1500/1000);
 expect(settled.slice(0,6).map(a=>a.p_charge)).toEqual([haiku,warm,haiku,haiku,warm,haiku]);
 expect(settled[6].p_charge).toBe(haiku);
 expect(JSON.stringify(result.report)).not.toContain('PRIVATE_THINKING_CANARY');
});

it('trims Sonnet row notes beyond the row limits (2 conditions, 1 detail) before validation and records counts only',async()=>{
 // Claude's wire schema cannot carry maxItems (live API: "property 'maxItems' is not supported"), so Sonnet can return 2 details.
 const {input,path}=pullRequestInput();
 const actions=remoteBudget(),budget=fetch,requests:any[]=[];
 vi.stubGlobal('fetch',claudeRuntimeFetch(purposeRuntimeFetch(budget,'owner/repo',path,{onBudget:b=>actions.push(b)}),requests,{},rows=>{
  const block=(t:string)=>({text:t,from:[...rows[0].result.from]});
  rows[0].conditions=[block('Condition one holds.'),block('Condition two holds.'),block('Condition three holds.')];
  rows[0].details=[block('First detail stays.'),block('Second detail goes.')];
 }));
 const options=createRuntimePurposeOptions(input,{env,readCurrentInput:async()=>input,reportLanguage:'en'});options.dualJudgment=false;
 const direct=vi.spyOn(console,'info').mockImplementation(()=>{});
 const result=await withPaidAnalysis('claude-writer-trim',()=>assessPurpose(input,generateVerificationReportV2FromInput(input),options));
 direct.mockRestore();
 expect(JSON.stringify(requests.filter(r=>!r.count).at(-1).body.output_config.format.schema)).not.toContain('maxItems');
 const notes=result.report.purposeReview?.clauses[0].readerRow?.notes.map(n=>n.text);
 expect(notes).toEqual(['Condition one holds.','Condition two holds.','First detail stays.']);
 expect(result.report.purposeReview?.readerWriting?.model).toBe('claude-haiku-5-5');
});

it('sends the Sonnet row schema as one row shape',async()=>{
 // Claude rejected five per-row alternatives as "compiled grammar is too large" (E85 practice a-04).
 const {input,path}=pullRequestInput();
 remoteBudget();const budget=fetch,requests:any[]=[];
 vi.stubGlobal('fetch',claudeRuntimeFetch(purposeRuntimeFetch(budget,'owner/repo',path,{onBudget:()=>{}}),requests));
 const options=createRuntimePurposeOptions(input,{env,readCurrentInput:async()=>input,reportLanguage:'en'});options.dualJudgment=false;
 const direct=vi.spyOn(console,'info').mockImplementation(()=>{});
 await withPaidAnalysis('claude-writer-shape',()=>assessPurpose(input,generateVerificationReportV2FromInput(input),options));
 direct.mockRestore();
 const rows=requests.filter(r=>!r.count).at(-1).body.output_config.format.schema.properties.result.anyOf[0].properties.rows;
 // E85 S9: rows are sent as an object with one required property per clauseId, all pointing at one shared row definition.
 const sent=requests.filter(r=>!r.count).at(-1).body.output_config.format.schema,row=sent.$defs.row;
 expect(rows.type).toBe('object');expect(rows.required).toHaveLength(1);expect(rows.additionalProperties).toBe(false);
 expect(Object.values(rows.properties)).toEqual([{$ref:'#/$defs/row'}]);
 expect(row.anyOf).toBeUndefined();expect(row.properties.clauseId).toBeUndefined();expect(row.required).toEqual(['result','conditions','details']);
});

it('merges same-shaped row alternatives with unioned enums and leaves differently shaped ones alone',()=>{
 const row=(id:string,refs:string[])=>({type:'object',additionalProperties:false,required:['clauseId','from'],properties:{clauseId:{type:'string',enum:[id]},from:{type:'array',items:{type:'string',enum:refs}}}});
 const schema={type:'object',properties:{rows:{type:'array',items:{anyOf:[row('pc_a',['pe_1','pe_2']),row('pc_b',['pe_2','pe_3'])]}},result:{anyOf:[{type:'object',properties:{status:{type:'string',enum:['ok']}}},{type:'object',properties:{reason:{type:'string'}}}]}}};
 const wire:any=collapseAnthropicRowAlternatives(schema);
 expect(wire.properties.rows.items).toEqual({type:'object',additionalProperties:false,required:['clauseId','from'],properties:{clauseId:{type:'string',enum:['pc_a','pc_b']},from:{type:'array',items:{type:'string',enum:['pe_1','pe_2','pe_3']}}}});
 expect(wire.properties.result).toEqual(schema.properties.result);
 const odd={type:'array',items:{anyOf:[row('pc_a',['pe_1']),{type:'object',properties:{other:{type:'string'}}}]}};
 expect(collapseAnthropicRowAlternatives(odd)).toEqual(odd);
});

it('sends the same system text, user turn and schema to Claude as the GPT route sends as developer and user input',async()=>{
 remoteBudget();const gpt:any[]=[],claude:any[]=[];
 const luna=createPurposeProvider({model:LUNA_PURPOSE_PROFILE.model,apiKey:'k',contractConfirmed:true,fetchFn:vi.fn(async(url,init)=>{const body=JSON.parse(String(init?.body));gpt.push(body);return Response.json(String(url).endsWith('/input_tokens')?{object:'response.input_tokens',model:'gpt-6-luna',input_tokens:100}:{model:'gpt-6-luna',status:'completed',usage:{input_tokens:100,output_tokens:2,total_tokens:102,input_tokens_details:{cached_tokens:0,cache_write_tokens:0},output_tokens_details:{reasoning_tokens:1}},output:[{type:'message',content:[{type:'output_text',text:'{"goals":[],"ambiguities":[]}'}]}]});})});
 const prices2={...prices,'openai/gpt-6-luna':{inputUsdPerMillion:'0.1',outputUsdPerMillion:'0.5',callReserveKrw:'100',source:'https://developers.openai.com/api/docs/models/gpt-6-luna'}};
 vi.stubGlobal('fetch',vi.fn(async(_u,init)=>{const b=JSON.parse(String(init?.body));return Response.json({allowed:true,...(b.p_action==='config'?{config:{timeZone:'UTC',krwPerUsd:'1500',validUntil:'2099-01-01T00:00:00Z',prices:prices2}}:{})});}));
 const {p,calls}=provider([Response.json(message())]);
 await withPaidAnalysis('gpt-shape',()=>luna(req,signal()));await withPaidAnalysis('claude-shape',()=>p(req,signal()));
 claude.push(...calls.map(c=>c.body));
 const g=gpt.at(-1),c=claude.at(-1);
 expect(c.system).toBe(claudePurposeText(g.input.filter((m:any)=>m.role==='developer').map((m:any)=>m.content).join('\n\n')));expect(c.system).not.toBe(g.input[0].content);expect(c.system).toContain('A clause is one row of the final report');expect(c.system).not.toContain('Use one clause for one intended rule');expect(c.system).toContain('Do not turn steps, parts or details of the change itself into conditions.');
 expect(c.messages).toEqual(g.input.filter((m:any)=>m.role==='user'));
 expect(c.output_config.format.schema).toEqual(anthropicWireSchema(g.text.format.schema));
});

it.each([6001,32768])('admits and settles the 32768 output cap for Haiku output %s, thinking included in output',async tokens=>{
 const actions=remoteBudget(),{p,calls}=provider([Response.json(message({tokens}))]);
 expect(await withPaidAnalysis('claude-cap-'+tokens,()=>p(req,signal()))).toEqual({goals:[],ambiguities:[]});
 expect(calls.map(c=>c.url)).toEqual([ANTHROPIC_COUNT_URL,ANTHROPIC_MESSAGES_URL]);
 expect(actions.find(a=>a.p_action==='settle').p_charge).toBe(Math.ceil((100*.1+tokens*.5)*1500/1000));
});

it.each([
 ['overflow',message({tokens:32769}),'purpose_usage_unconfirmed'],
 ['cache write 1h',message({cacheWrite:5,cacheUsage:{cache_creation:{ephemeral_5m_input_tokens:0,ephemeral_1h_input_tokens:5}}}),'purpose_cache_usage_unconfirmed'],
 ['cache write mismatch',message({cacheWrite:5,cacheUsage:{cache_creation:{ephemeral_5m_input_tokens:4,ephemeral_1h_input_tokens:0}}}),'purpose_cache_usage_unconfirmed'],
 ['cache prompt size',message({input:100,cacheRead:80000}),'purpose_usage_unconfirmed'],
 ['model',message({model:'claude-sonnet-5-5'}),'purpose_model_mismatch'],
 ['input',message({input:80001}),'purpose_usage_unconfirmed'],
] as const)('keeps unknown usage reserved and rejects %s without retry',async(_kind,raw,code)=>{
 const actions=remoteBudget(),{p,calls}=provider([Response.json(raw)]);let error;
 try{await withPaidAnalysis('claude-invalid-'+_kind,()=>p(req,signal()));}catch(e){error=e;}
 expect(purposeFailureDiagnostic(error)).toMatchObject({code});
 expect(calls).toHaveLength(2);expect(actions.find(a=>a.p_action==='settle').p_charge).toBeNull();expect(actions.at(-1).p_action).toBe('close');
});

it('settles cache reads and 5-minute writes as input-equivalent tokens, rounded up',async()=>{
 const actions=remoteBudget(),{p}=provider([Response.json(message({tokens:50,input:1000,cacheRead:20000,cacheWrite:8001,cacheUsage:{cache_creation:{ephemeral_5m_input_tokens:8001,ephemeral_1h_input_tokens:0}}}))]);
 expect(await withPaidAnalysis('claude-cache-settle',()=>p(req,signal()))).toEqual({goals:[],ambiguities:[]});
 expect(actions.find(a=>a.p_action==='settle').p_charge).toBe(Math.ceil((13002*.1+50*.5)*1500/1000));
 const opts={model:'claude-haiku-5-5',maxInputTokens:80000,maxOutputTokens:32768} as const;
 expect(readAnthropicUsage(message({input:1,cacheRead:1,cacheWrite:1}),opts)).toEqual({usage:{input:4,output:2}});
});

it('reports a 400 provider rejection as its provider failure, not the budget text, and keeps the reservation held',async()=>{
 const rejected=()=>Response.json({type:'error',error:{type:'invalid_request_error',message:'PRIVATE_MESSAGE_CANARY'}},{status:400});
 const actions=remoteBudget(),{p,calls}=provider([rejected()]);let error:any;
 try{await withPaidAnalysis('claude-400',()=>p(req,signal()));}catch(e){error=e;}
 expect(error).toBeInstanceOf(Error);expect(error.name).not.toBe('PaidBudgetError');expect(error.message).not.toMatch(/budget/i);
 expect(purposeFailureDiagnostic(error)).toMatchObject({stage:'purpose',phase:'usage',providerHTTPStatus:400,code:'provider_invalid_request_error'});
 expect(calls.filter(c=>c.url===ANTHROPIC_MESSAGES_URL)).toHaveLength(1);
 expect(actions.find(a=>a.p_action==='settle').p_charge).toBeNull();
});

it('settles a refusal as billed usage, reports purpose_provider_refusal and never parses it',async()=>{
 const actions=remoteBudget(),{p}=provider([Response.json(message({stop:'refusal',text:'{"goals":[],"ambiguities":[]}'}))]);let error;
 try{await withPaidAnalysis('claude-refusal',()=>p(req,signal()));}catch(e){error=e;}
 expect(purposeFailureDiagnostic(error)).toMatchObject({stage:'purpose',phase:'parse',code:'purpose_provider_refusal',providerResponse:{status:'incomplete',incompleteReason:'content_filter'}});
 expect(actions.find(a=>a.p_action==='settle').p_charge).toBe(Math.ceil((100*.1+2*.5)*1500/1000));
});

it('reports max_tokens as purpose_provider_incomplete with closed metadata and no thinking text',async()=>{
 remoteBudget();const {p}=provider([Response.json(message({stop:'max_tokens'}))]);let error;
 try{await withPaidAnalysis('claude-incomplete',()=>p(req,signal()));}catch(e){error=e;}
 expect(purposeFailureDiagnostic(error)).toMatchObject({stage:'purpose',phase:'parse',code:'purpose_provider_incomplete',providerHTTPStatus:200,providerResponse:{status:'incomplete',incompleteReason:'max_output_tokens',outputTokens:2}});
 expect(JSON.stringify(purposeFailureDiagnostic(error))).not.toContain('PRIVATE_THINKING_CANARY');
});

it('retries one 529 overloaded generation and settles only the answered call',async()=>{
 const overloaded=()=>Response.json({type:'error',error:{type:'overloaded_error',message:'PRIVATE_MESSAGE_CANARY'}},{status:529});
 const actions=remoteBudget(),{p,calls}=provider([overloaded(),Response.json(message())]);
 expect(await withPaidAnalysis('claude-529',()=>p(req,signal()))).toEqual({goals:[],ambiguities:[]});
 expect(calls.filter(c=>c.url===ANTHROPIC_MESSAGES_URL)).toHaveLength(2);
 expect(actions.filter(a=>a.p_action==='settle').map(a=>a.p_charge).filter(c=>c!==null&&c!==0)).toEqual([Math.ceil((100*.1+2*.5)*1500/1000)]);
});

it('records the 529 retry as retry_planned with its status for the ledger',async()=>{
 const overloaded=()=>Response.json({type:'error',error:{type:'overloaded_error',message:'PRIVATE_MESSAGE_CANARY'}},{status:529});
 const actions=remoteBudget(),{p}=provider([overloaded(),Response.json(message())]);
 await withPaidAnalysis('claude-529-ledger',()=>p(req,signal()));
 expect(actions.filter(a=>a.p_action==='settle').map(a=>a.p_retry)).toEqual([
  {decision:'retry_planned',status:529,dispatched:true},{decision:'processed',status:200,dispatched:true}]);
 expect(actions.find(a=>a.p_action==='retry_wait').p_retry).toMatchObject({outcome:'elapsed'});
});

const rateLimited=(retryAfter?:string)=>Response.json({type:'error',error:{type:'rate_limit_error',message:'PRIVATE_MESSAGE_CANARY'}},{status:429,headers:retryAfter===undefined?{}:{'retry-after':retryAfter}});
it('retries one 429 after its retry-after and settles only the answered call',async()=>{
 const actions=remoteBudget(),{p,calls}=provider([rateLimited('1'),Response.json(message())]);
 expect(await withPaidAnalysis('claude-429',()=>p(req,signal()))).toEqual({goals:[],ambiguities:[]});
 const sent=calls.filter(c=>c.url===ANTHROPIC_MESSAGES_URL);
 expect(sent).toHaveLength(2);expect(sent[1].body).toEqual(sent[0].body);
 expect(actions.filter(a=>a.p_action==='settle').map(a=>a.p_retry)).toEqual([
  {decision:'retry_planned',status:429,dispatched:true},{decision:'processed',status:200,dispatched:true}]);
 expect(actions.find(a=>a.p_action==='retry_wait').p_retry.waitMs).toBeGreaterThanOrEqual(1000);
 expect(actions.filter(a=>a.p_action==='settle').map(a=>a.p_charge).filter(c=>c!==null&&c!==0)).toEqual([Math.ceil((100*.1+2*.5)*1500/1000)]);
});

it('fails as before when the one 429 retry is rate limited again',async()=>{
 const actions=remoteBudget(),{p,calls}=provider([rateLimited('0'),rateLimited('0')]),s=signal();let error:any;
 try{await withPaidAnalysis('claude-429-twice',()=>p(req,s));}catch(e){error=e;}
 expect(purposeFailureDiagnostic(error)).toMatchObject({stage:'purpose',providerHTTPStatus:429,code:'provider_rate_limit_exceeded'});
 expect(isDualSampleFatal(error,s)).toBe(true);
 expect(calls.filter(c=>c.url===ANTHROPIC_MESSAGES_URL)).toHaveLength(2);
 expect(actions.filter(a=>a.p_action==='settle').map(a=>[a.p_retry.decision,a.p_retry.status,a.p_charge])).toEqual([['retry_planned',429,null],['processed',429,null]]);
 expect(JSON.stringify(error)+String(error?.message)).not.toContain('PRIVATE_MESSAGE_CANARY');
});

it('does not send the 429 retry once the analysis is aborted during the retry-after wait',async()=>{
 const actions=remoteBudget(),{p,calls}=provider([rateLimited('10'),Response.json(message())]);
 const controller=new AbortController(),abort=new DOMException('fixture deadline','TimeoutError');
 const run=withPaidAnalysis('claude-429-deadline',()=>p(req,controller.signal));
 setTimeout(()=>controller.abort(abort),50);
 await expect(run).rejects.toBe(abort);
 expect(calls.filter(c=>c.url===ANTHROPIC_MESSAGES_URL)).toHaveLength(1);
 expect(actions.find(a=>a.p_action==='retry_wait').p_retry).toMatchObject({outcome:'aborted'});
 expect(actions.find(a=>a.p_action==='retry_wait').p_retry.waitMs).toBeLessThan(5000);
});

it('maps Anthropic error types to the existing closed provider codes without reading the message',()=>{
 const e=(type:string,details?:object)=>({type:'error',error:{type,message:'PRIVATE_MESSAGE_CANARY',...(details?{details}:{})}});
 expect(closedAnthropicFailure(e('billing_error'))).toBe('provider_credit_balance_exhausted');
 expect(closedAnthropicFailure(e('rate_limit_error',{error_code:'enforced_spend_limit_reached'}))).toBe('provider_insufficient_quota');
 expect(closedAnthropicFailure(e('authentication_error'))).toBe('provider_invalid_api_key');
 expect(closedAnthropicFailure(e('permission_error'))).toBe('provider_invalid_api_key');
 expect(closedAnthropicFailure(e('not_found_error'))).toBe('provider_model_not_found');
 expect(closedAnthropicFailure(e('rate_limit_error'))).toBe('provider_rate_limit_exceeded');
 expect(closedAnthropicFailure(e('invalid_request_error'))).toBe('provider_invalid_request_error');
 expect(closedAnthropicFailure(e('overloaded_error'))).toBeUndefined();
 expect(closedAnthropicFailure(null)).toBeUndefined();
});

it('rejects an unconfirmed count before any paid generation',async()=>{
 remoteBudget();
 for(const count of [80001,-1]){const {p,calls}=provider([],count);await expect(withPaidAnalysis('claude-count-'+count,()=>p(req,signal()))).rejects.toThrow('purpose_token_count_unavailable');expect(calls).toHaveLength(1);}
 expect(readAnthropicCount(false,{input_tokens:5},80000)).toBeNull();
 expect(readAnthropicCount(true,{input_tokens:5},80000)).toBe(5);
});

it('moves the schema limits Claude rejects into descriptions and keeps the rest of the wire schema',()=>{
 const schema={type:'object',additionalProperties:false,required:['a','b','c'],properties:{a:{type:'array',minItems:2,maxItems:3,items:{type:'integer',minimum:0,maximum:9}},b:{type:'array',minItems:1,items:{anyOf:[{type:'string'},{type:'null'}]}},c:{type:'array',maxItems:0,items:{type:'string',enum:['x']}}}};
 expect(anthropicWireSchema(schema)).toEqual({type:'object',additionalProperties:false,required:['a','b','c'],properties:{a:{type:'array',items:{type:'integer',description:'Between 0 and 9.'},description:'At least 2 items. At most 3 items.'},b:{type:'array',minItems:1,items:{anyOf:[{type:'string'},{type:'null'}]}},c:{$ref:'#/$defs/ids0'}},$defs:{ids0:{type:'array',items:{type:'string',enum:['x']},description:'Must be empty.'}}});
 expect(anthropicWireSchema({type:'string',description:'An ID.',maxLength:5})).toEqual({type:'string',description:'An ID. At most 5 characters.',maxLength:5});
});

it('restores limits on a Claude answer: keeps the first items and drops entries with an empty required ID, counts only',()=>{
 const wire={type:'object',properties:{units:{type:'array',items:{type:'object',required:['refs','links'],properties:{
  refs:{type:'array',maxItems:2,items:{type:'string',minLength:1}},
  links:{type:'array',items:{type:'object',required:['id','meaning'],properties:{id:{type:'string',minLength:1},meaning:{type:'string'}}}},
  keep:{type:'array',minItems:1,items:{type:'object',required:['id'],properties:{id:{type:'string',minLength:1}}}},
  score:{type:'integer',minimum:0,maximum:3}}}}}};
 const answer={units:[{refs:['a','b','c'],links:[{id:'',meaning:'none'},{id:'s1',meaning:'ok'}],keep:[{id:''}],score:9}]};
 const r=restoreAnthropicLimits(answer,wire);
 expect(r).toEqual({value:{units:[{refs:['a','b'],links:[{id:'s1',meaning:'ok'}],keep:[{id:''}],score:9}]},items:1,entries:1,ids:0});
 expect(answer.units[0].refs).toHaveLength(3);
 const clean={units:[{refs:['a'],links:[]}]};
 expect(restoreAnthropicLimits(clean,wire)).toEqual({value:clean,items:0,entries:0,ids:0});
});

it('writes each repeated ID list once and references it, keeping the accepted values',()=>{
 const ids={type:'array',items:{type:'string',enum:['pe_1a2b3c','pe_4d5e6f']}},one={...ids,minItems:1};
 const schema={type:'object',additionalProperties:false,required:['units'],properties:{units:{type:'array',items:{type:'object',additionalProperties:false,required:['a','b','c','d'],properties:{a:ids,b:ids,c:one,d:{type:'string',enum:['supports','unknown']}}}}}};
 const wire:any=anthropicWireSchema(schema);
 expect(wire.$defs).toEqual({ids0:ids,ids1:one});
 expect(wire.properties.units.items.properties).toEqual({a:{$ref:'#/$defs/ids0'},b:{$ref:'#/$defs/ids0'},c:{$ref:'#/$defs/ids1'},d:{type:'string',enum:['supports','unknown']}});
 expect(anthropicWireSchema({type:'object',properties:{x:{type:'string'}}})).toEqual({type:'object',properties:{x:{type:'string'}}});
 // A plain array written identically twice is referenced too; one written once stays inline.
 const plain={type:'array',items:{type:'string'}},other={type:'array',items:{type:'integer'}};
 expect(anthropicWireSchema({type:'object',properties:{p:plain,q:plain,r:other}})).toEqual({type:'object',properties:{p:{$ref:'#/$defs/ids0'},q:{$ref:'#/$defs/ids0'},r:other},$defs:{ids0:plain}});
});

it('moves developer text to system without changing it and requires a user turn at both ends',()=>{
 expect(anthropicMessages([{role:'developer',content:'D1'},{role:'user',content:'U1'}])).toEqual({system:'D1',messages:[{role:'user',content:'U1'}]});
 expect(()=>anthropicMessages([{role:'developer',content:'D1'}])).toThrow('purpose_provider_schema');
 expect(()=>anthropicMessages([{role:'user',content:'U'},{role:'assistant',content:'A'}])).toThrow('purpose_provider_schema');
 expect(()=>anthropicMessages([{role:'tool',content:'T'},{role:'user',content:'U'}])).toThrow('purpose_provider_schema');
 const {countBody,generateBody}=anthropicBodies({model:'claude-haiku-5-5',effort:'high',input:[{role:'developer',content:'D'},{role:'user',content:'U'}],wireSchema:{type:'object'},maxOutputTokens:32768});
 expect(JSON.parse(generateBody)).toEqual({...JSON.parse(countBody),max_tokens:32768});
});

it('reads only text after thinking and rejects refusal, truncation and unknown blocks',()=>{
 expect(anthropicResponseText(message({text:'{"a":1}'}))).toBe('{"a":1}');
 expect(()=>anthropicResponseText(message({stop:'refusal'}))).toThrow('purpose_provider_refusal');
 expect(()=>anthropicResponseText(message({stop:'max_tokens'}))).toThrow('purpose_provider_incomplete');
 expect(()=>anthropicResponseText({...message(),content:[{type:'tool_use',id:'x',name:'y',input:{}}]})).toThrow('purpose_provider_schema');
 expect(readAnthropicUsage(message(),{model:'claude-haiku-5-5',maxInputTokens:80000,maxOutputTokens:32768})).toEqual({usage:{input:100,output:2}});
});

it('keeps the profiles in step with the GPT route limits',()=>{
 expect(CLAUDE_ANALYSIS_PROFILE).toMatchObject({model:'claude-haiku-5-5',effort:'medium',maxOutputTokens:LUNA_PURPOSE_PROFILE.maxOutputTokens});
 expect(CLAUDE_WRITER_PROFILE).toMatchObject({model:'claude-haiku-5-5',effort:'high',maxOutputTokens:TERRA_READER_PROFILE.maxOutputTokens});
});

it.each([
 ['model',{model:'claude-sonnet-5-5'},'purpose_model_mismatch',null],
] as const)('fails closed on a Sonnet writer %s with an exact ledger',async(_kind,writer,code,charge)=>{
  const {input,path}=pullRequestInput();
 const actions=remoteBudget(),budget=fetch,requests:any[]=[];
 vi.stubGlobal('fetch',claudeRuntimeFetch(purposeRuntimeFetch(budget,'owner/repo',path,{onBudget:b=>actions.push(b)}),requests,writer));
 const options=createRuntimePurposeOptions(input,{env,readCurrentInput:async()=>input,reportLanguage:'en'});options.dualJudgment=false;
 let report:any,error:unknown;
 try{report=(await withPaidAnalysis('claude-writer-'+_kind,()=>assessPurpose(input,generateVerificationReportV2FromInput(input),options))).report;}catch(e){error=e;}
 const settled=actions.filter(a=>a.p_action==='settle');
 expect(settled).toHaveLength(7);expect(settled[6].p_charge).toBe(charge);
 expect(requests.filter(r=>!r.count).at(-1).body.model).toBe('claude-haiku-5-5');
 const outcome=error?{code:purposeFailureDiagnostic(error)?.code}:{readerWriting:report.purposeReview?.readerWriting,fallbacks:report.purposeReview?.completionFallbacks};
 if(error)expect(outcome).toEqual({code});else expect(outcome.readerWriting).toBeUndefined();
 expect(JSON.stringify({report,error:error?purposeFailureDiagnostic(error):null})).not.toContain('PRIVATE_THINKING_CANARY');
});

it.each([
 ['refusal',{stop:'refusal'},Math.ceil((100*.1+2*.5)*1500/1000)],
 ['refusal with cache read',{stop:'refusal',input:1000,cacheRead:20000},Math.ceil((3000*.1+2*.5)*1500/1000)],
] as const)('stores a Sonnet writer %s as a limited report with provider_refusal and the billed settlement',async(_kind,writer,charge)=>{
 const {input,path}=pullRequestInput();
 const actions=remoteBudget(),budget=fetch,requests:any[]=[];
 vi.stubGlobal('fetch',claudeRuntimeFetch(purposeRuntimeFetch(budget,'owner/repo',path,{onBudget:b=>actions.push(b)}),requests,writer));
 const options=createRuntimePurposeOptions(input,{env,readCurrentInput:async()=>input,reportLanguage:'en'});options.dualJudgment=false;
 const out=await withPaidAnalysis('claude-writer-limited-'+_kind,()=>assessPurpose(input,generateVerificationReportV2FromInput(input),options)),r=out.report.purposeReview!;
 expect(r.completionFallbacks).toEqual([{origin:'writer_cannot_write',reason:'provider_refusal'}]);
 expect(out.assessment!.state).toBe('limited');expect(out.report.purposeAssessmentSummary!.state).toBe('limited');
 expect(r.readerWriting).toBeUndefined();expect(r.clauses.every(c=>!c.readerRow)).toBe(true);
 const settled=actions.filter(a=>a.p_action==='settle');expect(settled).toHaveLength(7);expect(settled[6].p_charge).toBe(charge);
 expect(requests.filter(r=>!r.count).at(-1).body.model).toBe('claude-haiku-5-5');
 expect(JSON.stringify(out.report)).not.toContain('PRIVATE_THINKING_CANARY');
});

const writerCalls=(requests:any[])=>requests.filter(r=>!r.count&&isWriter(r.body));
async function runWithWriterMutation(label:string,mutate:(rows:any[],call:number)=>void,extraEnv:Record<string,string>={}){
 const {input,path}=pullRequestInput();
 const actions=remoteBudget(),budget=fetch,requests:any[]=[];let call=0;
 vi.stubGlobal('fetch',claudeRuntimeFetch(purposeRuntimeFetch(budget,'owner/repo',path,{onBudget:b=>actions.push(b)}),requests,{},rows=>mutate(rows,++call)));
 const options=createRuntimePurposeOptions(input,{env:{...env,...extraEnv},readCurrentInput:async()=>input,reportLanguage:'en'});options.dualJudgment=false;
 const out=await withPaidAnalysis(label,()=>assessPurpose(input,generateVerificationReportV2FromInput(input),options));
 return {out,actions,requests,writes:writerCalls(requests),settled:actions.filter(a=>a.p_action==='settle')};
}

it('replays a Claude writer answer that fails local validation once and completes the report from the second answer',async()=>{
 const {out,writes,settled}=await runWithWriterMutation('claude-writer-replay',(rows,call)=>{if(call===1)rows.splice(0);});
 const r=out.report.purposeReview!;
 expect(writes).toHaveLength(2);expect(writes[1].body).toEqual(writes[0].body);
 expect(settled).toHaveLength(8);expect(settled.slice(-2).every(a=>typeof a.p_charge==='number')).toBe(true);
 expect(r.completionFallbacks).toBeUndefined();expect(r.readerWriting?.model).toBe('claude-haiku-5-5');expect(r.clauses[0].readerRow).toBeDefined();
 const failed=out.metrics!.attemptFailures.filter((f:any)=>f.stage==='write');
 expect(failed).toHaveLength(1);expect(failed[0]).toMatchObject({attempt:1,decision:'retry',retryReason:'writer_invalid',writerRejection:{reason:expect.stringMatching(/^(schema|row_coverage)$/)}});
 expect(JSON.stringify(failed)).not.toContain('Keep');
});

it.each([['haiku',{}],['sonnet',{AGENTPROOF_CLAUDE_WRITER_MODEL:'sonnet'}]] as const)('stores a limited report with writer_invalid when the %s writer fails validation twice',async(_m,extra)=>{
 const {out,writes,settled}=await runWithWriterMutation('claude-writer-invalid-'+_m,rows=>{rows.splice(0);},extra);
 const r=out.report.purposeReview!;
 expect(writes).toHaveLength(2);expect(settled).toHaveLength(8);
 expect(r.completionFallbacks).toEqual([{origin:'writer_cannot_write',reason:'writer_invalid'}]);
 expect(out.assessment!.state).toBe('limited');expect(out.report.purposeAssessmentSummary!.state).toBe('limited');
 expect(r.readerWriting).toBeUndefined();expect(isPurposeReview(r)).toBe(true);
 expect(out.metrics!.attemptFailures.filter((f:any)=>f.stage==='write').map((f:any)=>[f.attempt,f.decision])).toEqual([[1,'retry'],[2,'fallback']]);
 expect(writes[0].body.model).toBe(_m==='sonnet'?'claude-sonnet-5-5':'claude-haiku-5-5');
});

it('does not replay a refused Claude writer',async()=>{
 const {input,path}=pullRequestInput();
 remoteBudget();const budget=fetch,requests:any[]=[];
 vi.stubGlobal('fetch',claudeRuntimeFetch(purposeRuntimeFetch(budget,'owner/repo',path,{onBudget:()=>{}}),requests,{stop:'refusal'}));
 const options=createRuntimePurposeOptions(input,{env,readCurrentInput:async()=>input,reportLanguage:'en'});options.dualJudgment=false;
 const out=await withPaidAnalysis('claude-writer-no-replay',()=>assessPurpose(input,generateVerificationReportV2FromInput(input),options));
 expect(writerCalls(requests)).toHaveLength(1);expect(out.report.purposeReview!.completionFallbacks).toEqual([{origin:'writer_cannot_write',reason:'provider_refusal'}]);
});

// E87: the description check, on by default on the Claude route, beside the writer.
async function runDescriptionCheck(locale:'ko'|'en',descheck?:(packet:any)=>Response,switchValue?:string){
 const {input,path}=pullRequestInput();
 const actions=remoteBudget(),budget=fetch,requests:any[]=[],events:any[]=[],packets:any[]=[];
 vi.stubGlobal('fetch',claudeRuntimeFetch(purposeRuntimeFetch(budget,'owner/repo',path,{onBudget:b=>actions.push(b)}),requests,{},undefined,packet=>{packets.push(packet);return descheck?descheck(packet):new Response('{}',{status:500});}));
 const options=createRuntimePurposeOptions(input,{env:{...env,AGENTPROOF_CLAUDE_DESCRIPTION_CHECK:switchValue},readCurrentInput:async()=>input,reportLanguage:locale});options.dualJudgment=false;
 const direct=vi.spyOn(console,'info').mockImplementation(()=>{});
 const out=await withPurposeMeasurement(e=>events.push(e),()=>withPaidAnalysis('claude-descheck',()=>assessPurpose(input,generateVerificationReportV2FromInput(input),options)));
 direct.mockRestore();
 const generation=requests.filter(r=>!r.count),stage=(r:any)=>{const c=r.body.messages[0].content;return isWriter(r.body)?'write':JSON.parse(typeof c==='string'?c:c[0].text).stage;};
 return {out,options,requests,generation,stages:generation.map(stage),settled:actions.filter(a=>a.p_action==='settle'),events:events.filter(e=>e.kind==='descriptionCheck'),packets};
}
const checkAnswer=(rows:any[])=>Response.json(message({text:JSON.stringify({rows})}));
const bodySpan=(packet:any)=>packet.sources.documents.find((d:any)=>d.kind==='pr_body').spans[0].id;
/** The stored review without the writer's timing, which differs between runs. */
const stable=(r:any)=>{const {readerWriting,...rest}=r;return {...rest,readerWriting:readerWriting&&{...readerWriting,wallMs:0,totalMs:0}};};

it('is on by default on the Claude route, off with AGENTPROOF_CLAUDE_DESCRIPTION_CHECK=0, and never on the GPT route',()=>{
 const input:any={repositoryPrivate:false,url:'https://github.com/owner/repo/pull/7'},make=(e:Record<string,string|undefined>)=>createRuntimePurposeOptions(input,{env:e,readCurrentInput:async()=>input});
 const on={...env,AGENTPROOF_CLAUDE_DESCRIPTION_CHECK:undefined};
 expect(make(on).descriptionCheck).toBe(true);
 expect(make({...on,AGENTPROOF_CLAUDE_DESCRIPTION_CHECK:'1'}).descriptionCheck).toBe(true);
 expect(make({...on,AGENTPROOF_CLAUDE_DESCRIPTION_CHECK:'0'}).descriptionCheck).toBe(false);
 for(const value of [undefined,'1'])expect(make({OPENAI_API_KEY:'OPENAI_CANARY',AGENTPROOF_OPENAI_PURPOSE_CONTRACT_CONFIRMED:'1',AGENTPROOF_PURPOSE_PROVIDER:'openai',AGENTPROOF_CLAUDE_DESCRIPTION_CHECK:value}).descriptionCheck).toBe(false);
});

it('sends one Haiku request beside the writer, and a differs answer lowers the row without changing its stored verdict',async()=>{
 const off=await runDescriptionCheck('ko',undefined,'0');
 const on=await runDescriptionCheck('ko',packet=>checkAnswer([{rowId:'r1',status:'differs',reason:'본문은 작업을 유지하라고 하지만 이 행은 다른 범위를 적었습니다.',sourceRefs:[bodySpan(packet)]}]));
 expect(off.stages).not.toContain('descheck');
 expect(on.stages.filter(s=>s!=='descheck')).toEqual(off.stages);
 expect(on.stages.filter(s=>s==='descheck')).toHaveLength(1);
 // Every other request, the writer's included, is byte-identical with the check on and off.
 expect(on.generation.filter((_r,i)=>on.stages[i]!=='descheck').map(r=>r.body)).toEqual(off.generation.map(r=>r.body));
 const check=on.generation[on.stages.indexOf('descheck')].body;
 expect(check).toMatchObject({model:CLAUDE_ANALYSIS_PROFILE.model,max_tokens:8192,thinking:{type:'adaptive'},output_config:{effort:'medium',format:{type:'json_schema',schema:anthropicWireSchema(purposeWireSchema(descriptionCheckSchema()))}}});
 expect(check.system.startsWith(CLAUDE_DESCRIPTION_CHECK_TEXT)).toBe(true);expect(check.system).toContain('Write reason in Korean');
 expect(JSON.stringify(check)).not.toContain('cache_control');
 expect(on.packets).toHaveLength(1);expect(on.packets[0].rows.map((r:any)=>[r.rowId,r.verdict])).toEqual([['r1','fits']]);
 // One more reservation, settled at the exact Haiku price; one more call within the raised cap.
 expect(on.settled).toHaveLength(off.settled.length+1);expect(on.settled.every(a=>typeof a.p_charge==='number')).toBe(true);
 expect(on.out.metrics!.calls).toBe(off.out.metrics!.calls+1);
 expect(on.out.metrics!.stageTimes.filter((t:any)=>t.stage==='descheck')).toHaveLength(1);
 const before=off.out.report.purposeReview!,after=on.out.report.purposeReview!;
 expect(isPurposeReview(after)).toBe(true);
 expect(after.clauses[0]).toMatchObject({implementation:'supports',descriptionCheck:{version:1,status:'differs',text:'본문은 작업을 유지하라고 하지만 이 행은 다른 범위를 적었습니다.',sourceRefs:[bodySpan(on.packets[0])]}});
 expect(after.authorReferences?.map(a=>a.id)).toEqual([bodySpan(on.packets[0])]);
 const {descriptionCheck:_d,...rest}=after.clauses[0];expect(rest).toEqual(before.clauses[0]);
 expect(on.out.report.purposeAssessment).toEqual(off.out.report.purposeAssessment);
 expect(on.out.report.purposeAssessmentSummary).toEqual(off.out.report.purposeAssessmentSummary);
 expect(purposeVerdictState(before.clauses[0])).toBe('fit');expect(purposeVerdictState(after.clauses[0])).toBe('check');
 expect(purposeVerdict(after.clauses[0],reportCopy('ko'))).toEqual(['partial','확인 필요 · 본문과 다른 점']);
 expect(on.events).toEqual([expect.objectContaining({kind:'descriptionCheck',rows:1,outcome:'applied',statuses:[{rowId:'r1',clauseId:after.clauses[0].clauseId,status:'differs',applied:true}],elapsedMs:expect.any(Number)})]);
});

it.each([
 ['same',()=>checkAnswer([{rowId:'r1',status:'same',reason:'',sourceRefs:[]}]),'none',undefined],
 ['unclear',()=>checkAnswer([{rowId:'r1',status:'unclear',reason:'',sourceRefs:[]}]),'none',undefined],
 ['no answer for the row',()=>checkAnswer([]),'none',undefined],
 ['a differs answer citing an unknown span',()=>checkAnswer([{rowId:'r1',status:'differs',reason:'The body keeps work.',sourceRefs:['gpsp_unknown']}]),'none',undefined],
 ['a differs answer without a reason',(p:any)=>checkAnswer([{rowId:'r1',status:'differs',reason:'',sourceRefs:[bodySpan(p)]}]),'none',undefined],
 ['an answer outside the schema',()=>checkAnswer([{rowId:'r1',status:'maybe',reason:'',sourceRefs:[]}]),'failed','request'],
 ['an answer that is not JSON',()=>Response.json(message({text:'not json'})),'failed','request'],
 ['a refusal',()=>Response.json(message({stop:'refusal'})),'failed','request'],
 ['an answer cut at max_tokens',()=>Response.json(message({stop:'max_tokens',tokens:8192})),'failed','request'],
 ['an HTTP 500',()=>new Response('{}',{status:500}),'failed','request'],
 ['an HTTP 400',()=>Response.json({type:'error',error:{type:'invalid_request_error',message:'x'}},{status:400}),'failed','request'],
] as const)('changes nothing on %s',async(_name,answer,outcome,failure)=>{
 const off=await runDescriptionCheck('en',undefined,'0');
 const on=await runDescriptionCheck('en',answer as (p:any)=>Response);
 expect(stable(on.out.report.purposeReview)).toEqual(stable(off.out.report.purposeReview));
 expect(on.out.report.purposeAssessmentSummary).toEqual(off.out.report.purposeAssessmentSummary);
 expect(on.events).toHaveLength(1);expect(on.events[0]).toMatchObject({outcome,...(failure?{failure}:{})});
 if(failure)expect(on.events[0].detail).toMatch(/^[A-Za-z:_<]+$/);
});

it('skips the request when no row is shown as aligned, core-aligned or conflicting',async()=>{
 const {input,path}=pullRequestInput();
 remoteBudget();const budget=fetch,requests:any[]=[],events:any[]=[];
 // The fixture's single row has no interpretation: it already needs confirmation.
 vi.stubGlobal('fetch',claudeRuntimeFetch(purposeRuntimeFetch(budget,'owner/repo',path,{onBudget:()=>{},variant:'ref_only'}),requests));
 const options=createRuntimePurposeOptions(input,{env:{...env,AGENTPROOF_CLAUDE_DESCRIPTION_CHECK:undefined},readCurrentInput:async()=>input,reportLanguage:'en'});options.dualJudgment=false;
 const direct=vi.spyOn(console,'info').mockImplementation(()=>{});
 const out=await withPurposeMeasurement(e=>events.push(e),()=>withPaidAnalysis('claude-descheck-skip',()=>assessPurpose(input,generateVerificationReportV2FromInput(input),options)));
 direct.mockRestore();
 expect(out.report.purposeReview!.clauses.map(c=>purposeVerdictState(c))).toEqual(['check']);
 expect(requests.some(r=>JSON.stringify(r.body).includes('descheck'))).toBe(false);
 expect(events.filter(e=>e.kind==='descriptionCheck')).toEqual([expect.objectContaining({rows:0,outcome:'skipped',statuses:[]})]);
});

it('leaves a writer failure reported as the writer stage while the description check runs beside it',async()=>{
 const {input,path}=pullRequestInput();
 remoteBudget();const budget=fetch,requests:any[]=[];
 vi.stubGlobal('fetch',claudeRuntimeFetch(purposeRuntimeFetch(budget,'owner/repo',path,{onBudget:()=>{}}),requests,{model:'claude-sonnet-5-5'},undefined,packet=>checkAnswer([{rowId:'r1',status:'differs',reason:'The body keeps work.',sourceRefs:[bodySpan(packet)]}])));
 const options=createRuntimePurposeOptions(input,{env:{...env,AGENTPROOF_CLAUDE_DESCRIPTION_CHECK:undefined},readCurrentInput:async()=>input,reportLanguage:'en'});options.dualJudgment=false;
 const error=await withPaidAnalysis('claude-descheck-writer-failure',()=>assessPurpose(input,generateVerificationReportV2FromInput(input),options)).then(()=>null,e=>e);
 expect(purposeFailureDiagnostic(error)).toMatchObject({code:'purpose_model_mismatch',stage:'write'});
 expect(requests.some(r=>!r.count&&JSON.stringify(r.body).includes('descheck'))).toBe(true);
});
