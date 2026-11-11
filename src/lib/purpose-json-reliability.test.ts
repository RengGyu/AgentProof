import {afterEach,expect,it,vi} from 'vitest';
import {createDeepSeekPurposeProvider} from './purpose-provider-deepseek';
import {withPaidAnalysis} from './paid-budget';
import {logPurposeFailure,purposeFailureDiagnostic} from './purpose-failure';
import {PurposeAnalysisError} from './purpose-runtime';

afterEach(()=>vi.restoreAllMocks());
const request={stage:'purpose',flow:'explore_final_v1',sources:{spans:[{id:'gpsp_one',text:'SOURCE_CANARY'}]}} as const;
const valid={goals:[],ambiguities:[]},text=JSON.stringify(valid);
const message=(parts:string[],phase?:string)=>({type:'message',status:'completed',...(phase?{phase}:{}),content:parts.map(text=>({type:'output_text',text}))});
async function run(output:unknown[],extra:Record<string,unknown>={}){
 const remote=vi.fn(async()=>Response.json({model:'deepseek-flash',status:'completed',usage:{input_tokens:20,output_tokens:12,total_tokens:32,output_tokens_details:{reasoning_tokens:6}},output,...extra}));
 let value:unknown,error:unknown;try{value=await withPaidAnalysis('json-fixture',()=>createDeepSeekPurposeProvider({apiKey:'KEY_CANARY',fetchFn:remote})(request,new AbortController().signal));}catch(e){error=e;}
 expect(remote).toHaveBeenCalledOnce();return {value,error,sent:JSON.parse(String((remote.mock.calls[0] as any)[1].body))};
}
it('sends a purpose-only standalone JSON contract through the actual structured-output adapter',async()=>{
 const {value,sent}=await run([message([text])]);expect(value).toEqual(valid);
 expect(sent.input[0].role).toBe('system');expect(sent.input[0].content).toContain('Return exactly one complete JSON object');expect(sent.input[0].content).toContain('no Markdown fences, commentary, prefix or suffix');
 expect(sent.text.format).toMatchObject({type:'json_schema',name:'purpose_purpose_v1'});expect(sent.text.format).not.toHaveProperty('strict');expect(sent.model).toBe('deepseek-flash');expect(sent.reasoning.effort).toBe('high');
});
it.each([
 ['markdown','```json\n'+text+'\n```','markdown'],
 ['truncated','{"goals":[','unexpected_end'],
 ['unterminated string','{"goals":"PRIVATE_CANARY','unterminated_string'],
 ['trailing document',text+text,'trailing_content'],
 ['unescaped control','{"goals":"PRIVATE_CANARY\n"}','control_character'],
 ['bad escape','{"goals":"\\q"}','invalid_escape'],
 ['invalid syntax','{"PRIVATE_CANARY":]}','syntax'],
] as const)('rejects %s without repair and logs only closed syntax/length/position and completion counts',async(_name,source,jsonKind)=>{
 const {error}=await run([message([source])]);expect(error).toBeTruthy();
 const d=purposeFailureDiagnostic(error);expect(d).toMatchObject({stage:'purpose',phase:'parse',code:'purpose_provider_schema',providerHTTPStatus:200,schemaFailure:{reason:'json',jsonKind,textBytes:Buffer.byteLength(source),outputMessages:1,outputTextParts:1},providerResponse:{status:'completed',inputTokens:20,outputTokens:12,totalTokens:32,reasoningTokens:6}});
 const offset=(d.schemaFailure as any)?.jsonPosition;if(offset!==undefined)expect(offset).toBeGreaterThanOrEqual(0);if(offset!==undefined)expect(offset).toBeLessThanOrEqual(source.length);
 const warn=vi.spyOn(console,'warn').mockImplementation(()=>{});logPurposeFailure(new PurposeAnalysisError(error),'11111111-1111-4111-8111-111111111111');expect(String(warn.mock.calls[0][1])).not.toMatch(/CANARY|goals|Unexpected|SyntaxError|stack|```/);
});
it('keeps complete JSON fragments and the explicit final answer, but never selects one of two complete legacy documents',async()=>{
 expect((await run([message(['{"goals":','[],"ambiguities":[]}'])])).value).toEqual(valid);
 expect((await run([message(['{"goals":']),message(['[],"ambiguities":[]}'])])).value).toEqual(valid);
 expect((await run([message(['PRIVATE_COMMENTARY'],'commentary'),message([text],'final_answer')])).value).toEqual(valid);
 const {error}=await run([message([text]),message([text])]);expect(purposeFailureDiagnostic(error)).toMatchObject({schemaFailure:{reason:'json',jsonKind:'trailing_content',outputMessages:2,outputTextParts:2}});
});
it.each(['empty','no-message','incomplete'] as const)('retains %s rejection without inventing JSON syntax evidence',async kind=>{
 const {error}=await run(kind==='no-message'?[]:[message([kind==='empty'?'':text])],kind==='incomplete'?{status:'incomplete',incomplete_details:{reason:'max_output_tokens'}}:{});
 const d=purposeFailureDiagnostic(error);expect(d.code).toBe(kind==='incomplete'?'purpose_provider_incomplete':'purpose_provider_schema');expect(d.schemaFailure??{}).not.toHaveProperty('jsonKind');
});
