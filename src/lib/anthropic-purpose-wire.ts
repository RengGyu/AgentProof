/** Claude Messages API transport for the purpose analysis and the grounded row writer.
 * Raw HTTP like every other provider here: the injected fetch keeps the paid-call guard,
 * the bounded body read and the private-access checks around each request. */
export const ANTHROPIC_MESSAGES_URL='https://api.anthropic.com/v1/messages';
export const ANTHROPIC_COUNT_URL='https://api.anthropic.com/v1/messages/count_tokens';
export const ANTHROPIC_VERSION='2026-10-21';
/** Option A (E85): analysis on Claude Haiku 5.5, row writing on Claude Sonnet 5.5.
 * Input limit 80k: Claude counts the same text as about 30% more tokens than the 64k GPT limit,
 * and stays under the 100k prompt boundary of Haiku 5.5's lower price. */
/** Effort (E85 practice a-04): at high, Haiku spent about 90% of each assess answer on thinking (24k-28k output tokens,
 * 95-115 s per call) and the report ran past the 300 s deadline. Analysis uses medium, Haiku 5.5's default; the
 * writer stays at high because its text is what the reader sees and it took 5-11 s per report. */
export const CLAUDE_ANALYSIS_PROFILE={model:'claude-haiku-5-5',effort:'medium',maxOutputTokens:32_768,maxInputTokens:80_000} as const;
export const CLAUDE_WRITER_PROFILE={model:'claude-sonnet-5-5',effort:'high',maxOutputTokens:32_768,maxInputTokens:80_000} as const;
export type ClaudeModel=typeof CLAUDE_ANALYSIS_PROFILE.model|typeof CLAUDE_WRITER_PROFILE.model;
export type ClaudeProfile=typeof CLAUDE_ANALYSIS_PROFILE|typeof CLAUDE_WRITER_PROFILE;
export const CLAUDE_MODELS:readonly ClaudeModel[]=[CLAUDE_ANALYSIS_PROFILE.model,CLAUDE_WRITER_PROFILE.model];
export const isClaudeModel=(value:unknown):value is ClaudeModel=>CLAUDE_MODELS.includes(value as ClaudeModel);

/** AGENTPROOF_PURPOSE_PROVIDER=openai keeps the previous GPT route; anything else uses Claude. */
export function purposeProviderFamily(env:Record<string,string|undefined>):'anthropic'|'openai' {
 return env.AGENTPROOF_PURPOSE_PROVIDER?.trim().toLowerCase()==='openai'?'openai':'anthropic';
}

export function anthropicHeaders(apiKey:string):Record<string,string> {
 return {'Content-Type':'application/json','x-api-key':apiKey,'anthropic-version':ANTHROPIC_VERSION};
}

/** Writer only: an array whose items are an anyOf of same-shaped objects (one alternative per row, each pinned to its own
 * clause and source IDs) is sent as one object whose enums are the union. Five such rows were rejected by Claude as
 * "compiled grammar is too large" (E85 practice a-04). The per-row binding is still enforced by the local Ajv check of
 * the full schema and by row binding; only the grammar Claude compiles is looser. Alternatives of different shape stay as they are. */
export function collapseAnthropicRowAlternatives(wireSchema:object):object {
 const visit=(node:any):any=>{
  if(Array.isArray(node))return node.map(visit);
  if(!node||typeof node!=='object')return node;
  const out:Record<string,unknown>={};
  for(const [key,value] of Object.entries(node))out[key]=key==='enum'?value:visit(value);
  const alternatives=(out.items as {anyOf?:unknown[]}|undefined)?.anyOf;
  if(out.type==='array'&&Array.isArray(alternatives)&&alternatives.length>0){
   const merged=alternatives.slice(1).reduce<unknown>((acc,next)=>acc===null?null:mergeSameShape(acc,next),alternatives[0]);
   if(merged!==null&&(merged as {type?:unknown}).type==='object')out.items=merged;
  }
  return out;
 };
 return visit(wireSchema);
}
/** Same keys at every level; enums are unioned. Any other difference returns null (not merged). */
function mergeSameShape(a:unknown,b:unknown):unknown {
 if(Array.isArray(a)||Array.isArray(b))return JSON.stringify(a)===JSON.stringify(b)?a:null;
 if(!a||!b||typeof a!=='object'||typeof b!=='object')return a===b?a:null;
 const ka=Object.keys(a).sort(),kb=Object.keys(b).sort();
 if(JSON.stringify(ka)!==JSON.stringify(kb))return null;
 const out:Record<string,unknown>={};
 for(const key of ka){
  const va=(a as Record<string,unknown>)[key],vb=(b as Record<string,unknown>)[key];
  if(key==='enum'&&Array.isArray(va)&&Array.isArray(vb)){out[key]=[...new Set([...va,...vb])];continue;}
  const merged=mergeSameShape(va,vb);
  if(merged===null)return null;
  out[key]=merged;
 }
 return out;
}

/** The GPT wire schema (purposeWireSchema output) minus keywords Claude's JSON outputs reject. Local Ajv still enforces the full schema.
 * Each distinct ID-list array (an array whose items are an enum) is written once under $defs and referenced: the assess
 * schema repeats the same evidence-ID list in up to a dozen places, and written out in full Claude rejected it as
 * "compiled grammar is too large" (E85 practice a-01). Referenced, the same list passed with 120 IDs; the accepted values are unchanged. */
export function anthropicWireSchema(wireSchema:object):object {
 const stripped=stripAnthropicKeywords(wireSchema) as Record<string,unknown>;
 const defs:Record<string,unknown>={},names=new Map<string,string>();
 const hoist=(node:any):any=>{
  if(Array.isArray(node))return node.map(hoist);
  if(!node||typeof node!=='object')return node;
  const out:Record<string,unknown>={};
  for(const [key,value] of Object.entries(node))out[key]=key==='enum'?value:hoist(value);
  if(out.type==='array'&&Array.isArray((out.items as {enum?:unknown})?.enum)){
   const key=JSON.stringify(out);
   if(!names.has(key)){const name=`ids${names.size}`;names.set(key,name);defs[name]=out;}
   return {$ref:`#/$defs/${names.get(key)}`};
  }
  return out;
 };
 const root=hoist(stripped);
 return names.size?{...root,$defs:defs}:root;
}

function stripAnthropicKeywords(wireSchema:object):object {
 const visit=(node:any):any=>{
  if(!node||typeof node!=='object'||Array.isArray(node))return node;
  const out:Record<string,unknown>={};
  for(const [key,value] of Object.entries(node)){
   if(key==='minimum'||key==='maximum'||key==='maxItems')continue;
   if(key==='minItems'){if(value===0||value===1)out[key]=value;continue;}
   out[key]=key==='properties'?Object.fromEntries(Object.entries(value as object).map(([name,child])=>[name,visit(child)])):key==='items'?visit(value):key==='anyOf'?(value as unknown[]).map(visit):value;
  }
  return out;
 };
 return visit(wireSchema);
}

/** developer/system text becomes the system prompt unchanged; user and assistant turns keep their order. */
export function anthropicMessages(input:readonly {role:string;content:string}[]) {
 const system=input.filter(m=>m.role==='developer'||m.role==='system').map(m=>m.content).join('\n\n');
 const messages=input.filter(m=>m.role==='user'||m.role==='assistant').map(m=>({role:m.role as 'user'|'assistant',content:m.content}));
 if(!messages.length||messages[0].role!=='user'||messages.at(-1)!.role!=='user'||messages.length+input.filter(m=>m.role==='developer'||m.role==='system').length!==input.length)throw new Error('purpose_provider_schema');
 return {system,messages};
}

/** Same messages and schema for the count and the generation, frozen as JSON before any I/O. No cache_control: usage must show no cache reads or writes. */
export function anthropicBodies(options:{model:ClaudeModel;effort:'medium'|'high';input:readonly {role:string;content:string}[];wireSchema:object;maxOutputTokens:number}) {
 const {system,messages}=anthropicMessages(options.input);
 const format={type:'json_schema',schema:anthropicWireSchema(options.wireSchema)};
 const common={model:options.model,...(system?{system}:{}),messages,thinking:{type:'adaptive'},output_config:{format,effort:options.effort}};
 return {countBody:JSON.stringify(common),generateBody:JSON.stringify({...common,max_tokens:options.maxOutputTokens})};
}

const token=(value:unknown):value is number=>typeof value==='number'&&Number.isSafeInteger(value)&&value>=0;

/** count_tokens returns only input_tokens. */
export function readAnthropicCount(ok:boolean,body:unknown,maxInputTokens:number):number|null {
 const n=(body as {input_tokens?:unknown}|null)?.input_tokens;
 return ok&&token(n)&&n<=maxInputTokens?n:null;
}

/** Closed provider codes, reusing the names the GPT route already logs. Error messages are never read. */
export function closedAnthropicFailure(body:unknown):string|undefined {
 const error=(body as {error?:{type?:unknown;details?:{error_code?:unknown}}}|null)?.error;
 if(error?.details?.error_code==='enforced_spend_limit_reached')return 'provider_insufficient_quota';
 switch(error?.type){
  case 'billing_error':return 'provider_credit_balance_exhausted';
  case 'authentication_error':case 'permission_error':return 'provider_invalid_api_key';
  case 'not_found_error':return 'provider_model_not_found';
  case 'rate_limit_error':return 'provider_rate_limit_exceeded';
  case 'invalid_request_error':return 'provider_invalid_request_error';
  default:return undefined;
 }
}

/** Billed usage: output includes thinking. Cache reads or writes mean the request was not the one reserved. */
export function readAnthropicUsage(body:unknown,options:{model:ClaudeModel;maxInputTokens:number;maxOutputTokens:number}):{usage:{input:number;output:number}|null;failureCode?:string} {
 const b=body as {model?:unknown;usage?:Record<string,unknown>}|null;
 if(b?.model!==options.model)return {usage:null,failureCode:'purpose_model_mismatch'};
 const u=b.usage;
 if(!u||!token(u.input_tokens)||!token(u.output_tokens)||u.input_tokens>options.maxInputTokens||u.output_tokens>options.maxOutputTokens)return {usage:null,failureCode:'purpose_usage_unconfirmed'};
 if((u.cache_read_input_tokens??0)!==0||(u.cache_creation_input_tokens??0)!==0)return {usage:null,failureCode:'purpose_cache_usage_unconfirmed'};
 return {usage:{input:u.input_tokens,output:u.output_tokens}};
}

/** Closed response metadata in the shape the failure log already keeps; no text or reasoning is retained. */
export function anthropicResponseMetadata(body:unknown) {
 const b=body as {stop_reason?:unknown;usage?:Record<string,unknown>}|null,u=b?.usage??{};
 const stop=b?.stop_reason;
 return {status:stop==='end_turn'?'completed':stop==='max_tokens'||stop==='refusal'?'incomplete':'unknown',incompleteReason:stop==='max_tokens'?'max_output_tokens':stop==='refusal'?'content_filter':'unknown',
  inputTokens:token(u.input_tokens)?u.input_tokens:null,outputTokens:token(u.output_tokens)?u.output_tokens:null,
  totalTokens:token(u.input_tokens)&&token(u.output_tokens)?u.input_tokens+u.output_tokens:null,
  cachedInputTokens:token(u.cache_read_input_tokens)?u.cache_read_input_tokens:null,reasoningTokens:null};
}

/** The JSON answer is the text after any thinking blocks. A refusal or a cut-off answer is never parsed. */
export function anthropicResponseText(body:unknown):string {
 const b=body as {stop_reason?:unknown;content?:unknown}|null;
 if(b?.stop_reason==='refusal')throw new Error('purpose_provider_refusal');
 if(b?.stop_reason!=='end_turn')throw new Error('purpose_provider_incomplete');
 if(!Array.isArray(b.content))throw new Error('purpose_provider_schema');
 const pieces:string[]=[];
 for(const block of b.content){
  if(block?.type==='thinking'||block?.type==='redacted_thinking')continue;
  if(block?.type!=='text'||typeof block.text!=='string')throw new Error('purpose_provider_schema');
  pieces.push(block.text);
 }
 return pieces.join('');
}
