import {afterEach,it,expect,vi} from 'vitest';
import {createPurposeReaderWriter,attachReaderWriting,freezeReaderAnalysis,prepareWriter,prepareLunaReaderRequest} from './purpose-reader-writing';
import {writerComparisonCases} from '../../scripts/purpose-writer-comparison-fixtures';
import {withPaidAnalysis} from './paid-budget';
import {isPurposeReview} from './purpose-summary';
import {purposeFailureDiagnostic} from './purpose-failure';
import {purposeDeadline,purposeTimeoutMetadata} from './purpose-timeout';
import {formatPurposeReview} from './shared-report-copy';
import {createVerifiedAuthenticity,verifyVerifiedAuthenticity} from './report-authenticity';
const analysis=()=>structuredClone(writerComparisonCases()[0].analysis);
const wire=(review=analysis())=>({status:'ok',summary:[{text:'Unfinished work stays available unless cancelled.',from:[{clauseId:review.clauses[0].clauseId,address:'change:0'}]}]});
const raw=(value:any={result:wire()})=>({model:'gpt-6-luna',status:'completed',usage:{input_tokens:30,output_tokens:20,total_tokens:50,input_tokens_details:{cached_tokens:0,cache_write_tokens:0},output_tokens_details:{reasoning_tokens:10}},output:[{type:'message',content:[{type:'output_text',text:JSON.stringify(value)}]}]});
function budget(kind='ok'){
 const actions:any[]=[];vi.stubEnv('AGENTPROOF_CONTROL_PLANE_SUPABASE_URL','https://budget.fixture');vi.stubEnv('AGENTPROOF_CONTROL_PLANE_SUPABASE_SERVICE_ROLE_KEY','fixture-service');
 vi.stubGlobal('fetch',vi.fn(async(_url,init)=>{const b=JSON.parse(String(init?.body));actions.push(b);return Response.json({allowed:kind!=='pause',...(kind==='pause'?{reason:'hard_pause'}:{}),...(b.p_action==='config'?{config:{timeZone:'UTC',krwPerUsd:'1500',validUntil:'2099-01-01T00:00:00Z',prices:kind==='price'?{}:{'openai/gpt-6-luna':{inputUsdPerMillion:'0.1',outputUsdPerMillion:'0.5',callReserveKrw:kind==='reserve'?'0':'50',source:'https://developers.openai.com/api/docs/models/gpt-6-luna'}}}}:{})});}));return actions;
}
function adapter(value:any=raw(),authorizePrivate?:(s?:AbortSignal)=>Promise<boolean>){
 const calls:any[]=[],fetchFn=vi.fn(async(url,init)=>{calls.push({url:String(url),body:JSON.parse(String(init?.body)),signal:init?.signal});return Response.json(String(url).endsWith('input_tokens')?{object:'response.input_tokens',input_tokens:30}:value);});
 return {calls,fetchFn,writer:createPurposeReaderWriter({model:'gpt-6-luna',format:'summary',contractConfirmed:true,apiKey:'KEY_CANARY_NEVER_LOG',fetchFn,authorizePrivate})};
}
afterEach(()=>{vi.restoreAllMocks();vi.unstubAllGlobals();vi.unstubAllEnvs();vi.useRealTimers();});
it('uses the unchanged free summary instructions and meaning schema inside a strict object transport, without selection-copy adoption',()=>{
 const f=freezeReaderAnalysis(analysis()),s=new AbortController().signal,old=JSON.parse(prepareWriter(f,s,'summary').bodyJson),p=prepareLunaReaderRequest(f,s),count=JSON.parse(p.countBody),gen=JSON.parse(p.generationBody);
 expect(count.input[0].content).toBe(old.input[0].content+' Transport only: Put the original response object inside the single result property of the supplied envelope schema.');expect(count.input[0].role).toBe('developer');expect(count.input[1]).toEqual(old.input[1]);
 expect(count.text.format.schema.properties.result).toEqual(old.text.format.schema);expect(count.text.format).toMatchObject({type:'json_schema',strict:true});expect(count.text.verbosity).toBe('low');expect(count.input).toEqual(gen.input);expect(count.text).toEqual(gen.text);
 expect(gen).toMatchObject({model:'gpt-6-luna',reasoning:{effort:'high'},max_output_tokens:32768,store:false,service_tier:'default',prompt_cache_options:{mode:'explicit'}});expect(JSON.stringify(count)).not.toContain('selectableAddresses');
});
it('counts, reserves and settles actual Luna usage once, attaches honest model metadata and signs the unchanged analysis beside free prose',async()=>{
 const actions=budget(),a=analysis(),before=structuredClone(a),{writer,calls}=adapter();const result=await withPaidAnalysis('reader-luna',()=>writer(a,new AbortController().signal));const saved=attachReaderWriting(a,result,Math.max(100,Math.ceil(result.wallMs)));
 expect(calls.map(c=>c.url)).toEqual(['https://api.openai.com/v1/responses/input_tokens','https://api.openai.com/v1/responses']);expect(calls[0].body.input).toEqual(calls[1].body.input);expect(calls[0].body.text).toEqual(calls[1].body.text);
 expect(actions.filter(a=>a.p_action==='reserve')).toHaveLength(1);expect(actions.find(a=>a.p_action==='settle').p_charge).toBe(20);expect(actions.filter(a=>a.p_action==='close')).toHaveLength(1);
 expect(actions.find(a=>a.p_action==='reserve').p_reserve).toBe(50000);
 expect(saved.readerWriting).toMatchObject({model:'gpt-6-luna',effort:'high',input:30,output:20,reasoning:10});expect(saved.readerSummary?.blocks[0].evidenceRefs).toEqual(a.clauses[0].changeDescriptions[0].evidenceRefs);expect(a).toEqual(before);expect(saved.clauses).toEqual(a.clauses);expect(saved.references).toEqual(a.references);expect(isPurposeReview(saved)).toBe(true);
 expect(formatPurposeReview(saved,{part:'main'})).toContain(wire().summary[0].text);expect(formatPurposeReview(saved,{format:'markdown'})).toContain(wire().summary[0].text);
 const report:any={purposeReview:saved};report.authenticity=createVerifiedAuthenticity(report,'fixture-secret');expect(verifyVerifiedAuthenticity(report,'fixture-secret')).toBe(true);report.purposeReview.readerSummary.blocks[0].text+=' changed';expect(verifyVerifiedAuthenticity(report,'fixture-secret')).toBe(false);
});
it.each(['bare','extra','wrong_pair','unknown_ref','unsafe','cannot_write','invalid_json'] as const)('strictly rejects %s with known usage settled and no repair/retry',async kind=>{
 const actions=budget(),v:any={result:wire()};if(kind==='extra')v.extra='no';if(kind==='wrong_pair')v.result.summary[0].from[0].clauseId='pc_'+'f'.repeat(24);if(kind==='unknown_ref')v.result.summary[0].from[0].address='change:999';if(kind==='unsafe')v.result.summary[0].text='API_KEY=private_canary';if(kind==='cannot_write')v.result={status:'cannot_write',reason:'analysis_ambiguous'};
 const response=raw(kind==='bare'?wire():v);if(kind==='invalid_json')response.output[0].content[0].text='```not JSON';const a=analysis(),before=structuredClone(a),{writer,calls}=adapter(response);
 await expect(withPaidAnalysis('reader-luna-bad-'+kind,()=>writer(a,new AbortController().signal))).rejects.toThrow();expect(calls).toHaveLength(2);expect(actions.find(a=>a.p_action==='settle').p_charge).toBe(20);expect(a).toEqual(before);
});
it('accepts a provider-reported input that differs from the pre-count and settles the reported usage',async()=>{
 const actions=budget(),v=raw();v.usage.input_tokens=1030;v.usage.total_tokens=1050;
 const {writer,calls}=adapter(v);await withPaidAnalysis('reader-luna-count-differs',()=>writer(analysis(),new AbortController().signal));
 expect(calls).toHaveLength(2);expect(actions.find(a=>a.p_action==='settle').p_charge).toBe(170);
});
it.each(['model','cache','total','reasoning','overflow'] as const)('retains unknown usage reservation for %s without false completion',async kind=>{
 const actions=budget(),v=raw();if(kind==='model')v.model='deepseek-flash';if(kind==='cache')v.usage.input_tokens_details.cached_tokens=1;if(kind==='total')v.usage.total_tokens++;if(kind==='reasoning')v.usage.output_tokens_details.reasoning_tokens=21;if(kind==='overflow'){v.usage.output_tokens=32769;v.usage.total_tokens=32799;}
 const {writer,calls}=adapter(v);await expect(withPaidAnalysis('reader-luna-usage-'+kind,()=>writer(analysis(),new AbortController().signal))).rejects.toThrow();expect(calls).toHaveLength(2);expect(actions.find(a=>a.p_action==='settle').p_charge).toBeNull();
});
it.each(['price','reserve','pause'])('fails closed for %s before model generation',async kind=>{
 const actions=budget(kind),{writer,calls}=adapter();await expect(withPaidAnalysis('reader-luna-budget-'+kind,()=>writer(analysis(),new AbortController().signal))).rejects.toThrow();expect(calls).toHaveLength(1);expect(actions.some(a=>a.p_action==='settle')).toBe(false);
});
it('rechecks private authorization after count and again before paid source transmission',async()=>{
 const actions=budget(),auth=vi.fn().mockResolvedValueOnce(true).mockResolvedValueOnce(true).mockResolvedValueOnce(false),{writer,calls}=adapter(raw(),auth);
 await expect(withPaidAnalysis('reader-luna-revoked',()=>writer(analysis(),new AbortController().signal))).rejects.toThrow('purpose_private_consent_required');expect(calls).toHaveLength(1);expect(actions.find(a=>a.p_action==='settle').p_charge).toBeNull();
});
it('keeps incomplete status/reason/usage closed and writer-specific without logging arbitrary output',async()=>{
 budget();const log=vi.spyOn(console,'info').mockImplementation(()=>{}),v:any=raw();v.status='incomplete';v.incomplete_details={reason:'max_output_tokens',detail:'PRIVATE_CANARY'};const {writer}=adapter(v);let error;try{await withPaidAnalysis('reader-luna-incomplete',()=>writer(analysis(),new AbortController().signal));}catch(e){error=e;}
 expect(purposeFailureDiagnostic(error)).toMatchObject({stage:'write',phase:'parse',code:'purpose_provider_incomplete',providerResponse:{status:'incomplete',incompleteReason:'max_output_tokens',outputTokens:20}});expect(JSON.stringify(log.mock.calls)).not.toMatch(/PRIVATE_CANARY|KEY_CANARY|Bearer|intentQualifiers/);expect(log.mock.calls[0][0]).toContain('gpt-6-luna');
});
it('uses only the remaining shared deadline and never starts a new provider timeout or retries',async()=>{
 vi.useFakeTimers();budget();const parent=purposeDeadline(300000,'analysis_deadline');await vi.advanceTimersByTimeAsync(299990);const f=vi.fn(()=>new Promise<Response>(()=>{})),writer=createPurposeReaderWriter({model:'gpt-6-luna',format:'summary',contractConfirmed:true,apiKey:'fixture',fetchFn:f});
 const pending=withPaidAnalysis('reader-luna-abort',()=>writer(analysis(),parent.signal)).catch(e=>e);await vi.advanceTimersByTimeAsync(10);expect(purposeTimeoutMetadata(await pending)).toMatchObject({timeoutOrigin:'analysis_deadline',timeoutMs:300000});expect(f).toHaveBeenCalledTimes(1);parent.dispose();expect(vi.getTimerCount()).toBe(0);
});
it.each([
 ['unmarked','処理を続ける',false],
 ['exact literal','API가 `SETTING = "設定と履歴"` 값을 유지한다.',true],
] as const)('validates %s Korean writer output against the structured supplied view',async(_kind,text,accepted)=>{
 const actions=budget(),a=analysis();
 a.locale='ko';a.clauses[0].changeDescriptions[0].text='대기 작업에서 `SETTING = "設定と履歴"` 값을 유지한다.';
 const v=wire(a);v.summary[0].text=text;
 const {writer,calls}=adapter(raw({result:v})),pending=withPaidAnalysis('reader-luna-korean',()=>writer(a,new AbortController().signal));
 if(accepted)await expect(pending).resolves.toMatchObject({presentation:{status:'ok',blocks:[{text}]}});
 else {
  const error=await pending.catch(e=>e);
  expect(purposeFailureDiagnostic(error)).toMatchObject({stage:'write',phase:'parse',code:'purpose_language_mismatch',languageFailure:{fieldCategory:'text',scriptCategory:'kana'}});
 }
 expect(calls).toHaveLength(2);
 expect(actions.filter(a=>a.p_action==='settle')).toHaveLength(1);
});
