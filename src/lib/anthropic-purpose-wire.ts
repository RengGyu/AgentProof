/** Claude Messages API transport for the purpose analysis and the grounded row writer.
 * Raw HTTP like every other provider here: the injected fetch keeps the paid-call guard,
 * the bounded body read and the private-access checks around each request. */
export const ANTHROPIC_MESSAGES_URL='https://api.anthropic.com/v1/messages';
export const ANTHROPIC_COUNT_URL='https://api.anthropic.com/v1/messages/count_tokens';
export const ANTHROPIC_VERSION='2026-10-21';
/** Option A (E85): analysis on Claude Haiku 5.5, row writing on Claude Haiku 5.5 at high effort (Sonnet 5.5 selectable, E85 S4).
 * Input limit 80k: Claude counts the same text as about 30% more tokens than the 64k GPT limit,
 * and stays under the 100k prompt boundary of Haiku 5.5's lower price. */
/** Effort (E85 practice a-04): at high, Haiku spent about 90% of each assess answer on thinking (24k-28k output tokens,
 * 95-115 s per call) and the report ran past the 300 s deadline. Analysis uses medium, Haiku 5.5's default; the
 * writer stays at high because its text is what the reader sees and it took 5-11 s per report. */
export const CLAUDE_ANALYSIS_PROFILE={model:'claude-haiku-5-5',effort:'medium',maxOutputTokens:32_768,maxInputTokens:80_000} as const;
/** E85 S3: one assess request per purpose member; the usage reader uses the same ceiling as the request. */
export const CLAUDE_ASSESS_MEMBER_MAX_OUTPUT_TOKENS=16_384;
/** E85 S4 live check: Haiku at high effort wrote as well as Sonnet at about a tenth of the cost, so it is the default writer. Sonnet stays selectable (AGENTPROOF_CLAUDE_WRITER_MODEL=sonnet). */
export const CLAUDE_WRITER_PROFILE={model:'claude-haiku-5-5',effort:'high',maxOutputTokens:32_768,maxInputTokens:80_000} as const;
export const CLAUDE_SONNET_MODEL='claude-sonnet-5-5';
export type ClaudeModel=typeof CLAUDE_ANALYSIS_PROFILE.model|typeof CLAUDE_WRITER_PROFILE.model|typeof CLAUDE_SONNET_MODEL;
export type ClaudeProfile=typeof CLAUDE_ANALYSIS_PROFILE|typeof CLAUDE_WRITER_PROFILE;
/** E85 S4 experiment switches (Claude route): AGENTPROOF_CLAUDE_WRITER_MODEL=haiku (default)|sonnet, AGENTPROOF_CLAUDE_WRITER_EFFORT=high|medium|low. Unknown values keep the default. */
export function claudeWriterSettings(env:Record<string,string|undefined>):{model:ClaudeModel;effort:'low'|'medium'|'high'} {
 const model=env.AGENTPROOF_CLAUDE_WRITER_MODEL?.trim().toLowerCase()==='sonnet'?CLAUDE_SONNET_MODEL:CLAUDE_WRITER_PROFILE.model,e=env.AGENTPROOF_CLAUDE_WRITER_EFFORT?.trim().toLowerCase();
 return {model,effort:e==='medium'||e==='low'?e:CLAUDE_WRITER_PROFILE.effort};
}
export const CLAUDE_MODELS:readonly ClaudeModel[]=[CLAUDE_ANALYSIS_PROFILE.model,CLAUDE_SONNET_MODEL];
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
 * "compiled grammar is too large" (E85 practice a-01). Referenced, the same list passed with 120 IDs; the accepted values are unchanged.
 * A schema's own $defs (E85 S9: the shared writer row) are kept and processed the same way.
 * Any other array written identically more than once is referenced the same way: the fixed member schema (no ID enums) was
 * rejected as too large with its plain string lists inline and accepted with them referenced (E85 S3 live check, a-04). */
export function anthropicWireSchema(wireSchema:object):object {
 const {$defs:given,...plain}=wireSchema as {$defs?:Record<string,unknown>};
 const stripped=stripAnthropicKeywords(plain) as Record<string,unknown>,givenDefs=Object.fromEntries(Object.entries(given??{}).map(([k,v])=>[k,stripAnthropicKeywords(v as object)]));
 const defs:Record<string,unknown>={},names=new Map<string,string>(),seen=new Map<string,number>();
 const count=(node:any):void=>{
  if(Array.isArray(node)){node.forEach(count);return;}
  if(!node||typeof node!=='object')return;
  for(const [key,value] of Object.entries(node))if(key!=='enum')count(value);
  if(node.type==='array'){const key=JSON.stringify(node);seen.set(key,(seen.get(key)??0)+1);}
 };
 count(stripped);Object.values(givenDefs).forEach(count);
 const hoist=(node:any):any=>{
  if(Array.isArray(node))return node.map(hoist);
  if(!node||typeof node!=='object')return node;
  const repeated=node.type==='array'&&(seen.get(JSON.stringify(node))??0)>1;
  const out:Record<string,unknown>={};
  for(const [key,value] of Object.entries(node))out[key]=key==='enum'?value:hoist(value);
  if(out.type==='array'&&(repeated||Array.isArray((out.items as {enum?:unknown})?.enum))){
   const key=JSON.stringify(out);
   if(!names.has(key)){const name=`ids${names.size}`;names.set(key,name);defs[name]=out;}
   return {$ref:`#/$defs/${names.get(key)}`};
  }
  return out;
 };
 const root=hoist(stripped),own=Object.fromEntries(Object.entries(givenDefs).map(([k,v])=>[k,hoist(v)]));
 return names.size||Object.keys(own).length?{...root,$defs:{...own,...defs}}:root;
}

/** Layer 1 of the limit restoration: a limit Claude's grammar cannot carry is stated in the node's description instead,
 * so the model still reads it (E85). Layer 2 is restoreAnthropicLimits on the answer; layer 3 is the unchanged local validation. */
function stripAnthropicKeywords(wireSchema:object):object {
 const visit=(node:any):any=>{
  if(!node||typeof node!=='object'||Array.isArray(node))return node;
  const out:Record<string,unknown>={},notes:string[]=[];
  for(const [key,value] of Object.entries(node)){
   if(key==='minimum'||key==='maximum')continue;
   if(key==='maxItems'){notes.push(value===0?'Must be empty.':`At most ${value} items.`);continue;}
   // Claude's grammar does not enforce string length; the keyword stays and the limit is also stated for the model (E85 S8: purposes over 600 characters failed local validation twice).
   if(key==='maxLength'&&typeof value==='number')notes.push(`At most ${value} characters.`);
   if(key==='minItems'){if(value===0||value===1)out[key]=value;else notes.push(`At least ${value} items.`);continue;}
   out[key]=key==='properties'?Object.fromEntries(Object.entries(value as object).map(([name,child])=>[name,visit(child)])):key==='items'?visit(value):key==='anyOf'?(value as unknown[]).map(visit):value;
  }
  const min=node.minimum,max=node.maximum;
  if(typeof min==='number'&&typeof max==='number')notes.unshift(`Between ${min} and ${max}.`);
  else if(typeof min==='number')notes.unshift(`Minimum ${min}.`);
  else if(typeof max==='number')notes.unshift(`Maximum ${max}.`);
  if(notes.length)out.description=[typeof node.description==='string'?node.description:'',...notes].filter(Boolean).join(' ');
  return out;
 };
 return visit(wireSchema);
}

/** Layer 2: limits Claude's grammar cannot enforce are restored on the parsed answer before local validation, using the
 * same wire schema the GPT route sends. An array longer than maxItems keeps its first items. An array item whose required
 * string is shorter than its minLength (an empty ID, E85 practice a-01) is removed when the array keeps its minItems.
 * Numeric ranges and minimum counts cannot be repaired and are left to the local validation. anyOf branches are not entered.
 * With ids (E85 S3, sent schema without request IDs), an ID in an array that is not in that array's enum here is removed when the
 * array keeps its minItems; a single ID field is never repaired. Returns counts only, never text. */
export function restoreAnthropicLimits(value:unknown,wireSchema:object,options:{ids?:boolean}={}):{value:unknown;items:number;entries:number;ids:number} {
 let items=0,entries=0,ids=0;
 const short=(entry:any,schema:any)=>Boolean(entry&&typeof entry==='object'&&!Array.isArray(entry)&&schema?.type==='object'&&schema.properties&&
  (schema.required??[]).some((name:string)=>{const p=schema.properties[name];return typeof p?.minLength==='number'&&typeof entry[name]==='string'&&entry[name].length<p.minLength;}));
 const visit=(v:any,schema:any):any=>{
  if(!schema||typeof schema!=='object'||schema.anyOf)return v;
  if(Array.isArray(v)&&schema.type==='array'){
   let next=v;
   const valid=schema.items?.enum;
   if(options.ids&&Array.isArray(valid)){const known=next.filter(entry=>typeof entry!=='string'||valid.includes(entry));if(known.length<next.length&&known.length>=(schema.minItems??0)){ids+=next.length-known.length;next=known;}}
   const kept=next.filter(entry=>!short(entry,schema.items));
   if(kept.length<next.length&&kept.length>=(schema.minItems??0)){entries+=next.length-kept.length;next=kept;}
   if(typeof schema.maxItems==='number'&&next.length>schema.maxItems){items+=next.length-schema.maxItems;next=next.slice(0,schema.maxItems);}
   return next.map(entry=>visit(entry,schema.items));
  }
  if(v&&typeof v==='object'&&!Array.isArray(v)&&schema.properties){
   const out:Record<string,unknown>={...v};
   for(const [name,child] of Object.entries(schema.properties))if(Object.hasOwn(out,name))out[name]=visit(out[name],child);
   return out;
  }
  return v;
 };
 const next=visit(value,wireSchema);
 return {value:items||entries||ids?next:value,items,entries,ids};
}

/** developer/system text becomes the system prompt unchanged; user and assistant turns keep their order. */
export function anthropicMessages(input:readonly {role:string;content:string}[]) {
 const system=input.filter(m=>m.role==='developer'||m.role==='system').map(m=>m.content).join('\n\n');
 const messages=input.filter(m=>m.role==='user'||m.role==='assistant').map(m=>({role:m.role as 'user'|'assistant',content:m.content}));
 if(!messages.length||messages[0].role!=='user'||messages.at(-1)!.role!=='user'||messages.length+input.filter(m=>m.role==='developer'||m.role==='system').length!==input.length)throw new Error('purpose_provider_schema');
 return {system,messages};
}

/** Same messages and schema for the count and the generation, frozen as JSON before any I/O. Without cachePrefix no cache_control is sent.
 * cachePrefix (E85 S3 member requests): the two user turns become one turn of two text blocks; the first (shared) block carries cache_control. */
export function anthropicBodies(options:{model:ClaudeModel;effort:'low'|'medium'|'high';input:readonly {role:string;content:string}[];wireSchema:object;maxOutputTokens:number;cachePrefix?:boolean}) {
 const {system,messages:turns}=anthropicMessages(options.input);
 if(options.cachePrefix&&(turns.length!==2||turns.some(m=>m.role!=='user')))throw new Error('purpose_provider_schema');
 const messages=options.cachePrefix?[{role:'user' as const,content:[{type:'text',text:turns[0].content,cache_control:{type:'ephemeral'}},{type:'text',text:turns[1].content}]}]:turns;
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

/** Billed usage: output includes thinking. Cache reads (0.1x) and 5-minute writes (1.25x) settle as input-equivalent tokens, rounded up; 1-hour writes are never requested and stay unconfirmed. The prompt limit applies to the real prompt size. */
export function readAnthropicUsage(body:unknown,options:{model:ClaudeModel;maxInputTokens:number;maxOutputTokens:number}):{usage:{input:number;output:number}|null;failureCode?:string} {
 const b=body as {model?:unknown;usage?:Record<string,unknown>}|null;
 if(b?.model!==options.model)return {usage:null,failureCode:'purpose_model_mismatch'};
 const u=b.usage,unconfirmed={usage:null,failureCode:'purpose_usage_unconfirmed'};
 if(!u||!token(u.input_tokens)||!token(u.output_tokens)||u.output_tokens>options.maxOutputTokens)return unconfirmed;
 const read=u.cache_read_input_tokens??0,write=u.cache_creation_input_tokens??0;
 if(!token(read)||!token(write)||u.input_tokens+read+write>options.maxInputTokens)return unconfirmed;
 if(u.cache_creation!=null){
  const d=u.cache_creation as Record<string,unknown>|null,h=d?.ephemeral_1h_input_tokens??0;
  if(typeof d!=='object'||d===null||!token(h)||d.ephemeral_5m_input_tokens!==write||h!==0)return {usage:null,failureCode:'purpose_cache_usage_unconfirmed'};
 }
 return {usage:{input:u.input_tokens+Math.ceil(write*5/4)+Math.ceil(read/10),output:u.output_tokens}};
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
