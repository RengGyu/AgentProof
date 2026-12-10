import {afterEach,expect,it,vi} from 'vitest';
import {attachReaderWriting,createPurposeReaderWriter,freezeReaderAnalysis,prepareClaudeReaderRequest,type ReaderSource} from './purpose-reader-writing';
import {createRuntimePurposeOptions} from './purpose-runtime';
import {withPaidAnalysis} from './paid-budget';
import {isPurposeReview} from './purpose-summary';
import {claudeWriterSettings,ANTHROPIC_COUNT_URL} from './anthropic-purpose-wire';
import {writerComparisonCases} from '../../scripts/purpose-writer-comparison-fixtures';

afterEach(()=>{vi.restoreAllMocks();vi.unstubAllGlobals();vi.unstubAllEnvs();});
const cases=()=>writerComparisonCases().filter(c=>c.id.endsWith('-en'));
const sourcesOf=(a:any):ReaderSource[]=>a.references.map((r:any)=>({...r,content:Array.from({length:r.endLine-r.startLine+1},()=>'synthetic source line').join('\n')}));
const signal=()=>new AbortController().signal;
const prices={'anthropic/claude-haiku-5-5':{inputUsdPerMillion:'0.1',outputUsdPerMillion:'0.5',callReserveKrw:'100',source:'https://platform.claude.com/docs/en/about-claude/pricing'},
 'anthropic/claude-sonnet-5-5':{inputUsdPerMillion:'2',outputUsdPerMillion:'10',callReserveKrw:'500',source:'https://platform.claude.com/docs/en/about-claude/pricing'}};
/** Budget plus Anthropic fake: the writer answer is built from the frozen analysis and may be altered before it is sent. */
function fakeClaude(a:any,mutate:(rows:any[])=>void=()=>{},model?:string){
 const actions:any[]=[],bodies:any[]=[],f=freezeReaderAnalysis(a);
 vi.stubEnv('AGENTPROOF_CONTROL_PLANE_SUPABASE_URL','https://budget.fixture');vi.stubEnv('AGENTPROOF_CONTROL_PLANE_SUPABASE_SERVICE_ROLE_KEY','fixture');
 vi.spyOn(console,'info').mockImplementation(()=>{});
 const rows=f.view.units.map(u=>({clauseId:u.clauseId,result:{text:'Keep unfinished work available.',from:[Object.keys(f.tables[u.clauseId]).find(x=>/^(change|test):/.test(x))!]},conditions:[],details:[]}));
 mutate(rows);
 const fetchFn=vi.fn(async(url:RequestInfo|URL,init?:RequestInit)=>{
  const body=JSON.parse(String(init?.body));
  if(String(url).includes('budget.fixture')){actions.push(body);return Response.json({allowed:true,...(body.p_action==='config'?{config:{timeZone:'UTC',krwPerUsd:'1500',validUntil:'2099-01-01T00:00:00Z',prices}}:{})});}
  bodies.push({url:String(url),body});
  if(String(url)===ANTHROPIC_COUNT_URL)return Response.json({input_tokens:4000});
  return Response.json({id:'m',type:'message',role:'assistant',model:model??body.model,stop_reason:'end_turn',content:[{type:'text',text:JSON.stringify({result:{status:'ok',rows}})}],usage:{input_tokens:4000,output_tokens:600}});
 });
 vi.stubGlobal('fetch',fetchFn);
 return {actions,bodies,generation:()=>bodies.find(b=>b.url!==ANTHROPIC_COUNT_URL)!.body,f};
}
const writerOf=(model?:'claude-sonnet-5-5'|'claude-haiku-5-5',effort?:'low'|'medium'|'high')=>createPurposeReaderWriter({apiKey:'fixture',model:model??claudeWriterSettings({}).model,...(effort?{effort}:{}),format:'rows',contractConfirmed:true,generationRetry:true});

it('sends the writer schema with the row clause and address enums (request IDs stay in the sent schema)',()=>{
 const a=cases()[1].analysis,f=freezeReaderAnalysis(a),sent=JSON.stringify(JSON.parse(prepareClaudeReaderRequest(f,signal(),'rows',{sources:sourcesOf(a)}).generationBody).output_config.format.schema);
 for(const u of f.view.units){expect(sent).toContain(`"${u.clauseId}"`);for(const address of Object.keys(f.tables[u.clauseId]).filter(x=>!x.startsWith("summary:")))expect(sent).toContain(`"${address}"`);}
});

it('rejects a row with a wrong clauseId or an unknown from address, and counts only condition and detail trimming',async()=>{
 const a=cases()[1].analysis,src=sourcesOf(a);
 fakeClaude(a,rows=>{rows[0].clauseId='pc_unknown';});
 await expect(withPaidAnalysis('s4-clause',()=>writerOf()(a,signal(),src))).rejects.toThrow('purpose_writer_invalid');
 fakeClaude(a,rows=>{rows[0].result.from.push('change:99');});
 await expect(withPaidAnalysis('s4-address',()=>writerOf()(a,signal(),src))).rejects.toThrow('purpose_writer_invalid');
 const block=(rows:any[])=>({text:'More detail stays.',from:[...rows[0].result.from]});
 fakeClaude(a,rows=>{rows[0].details=[block(rows),block(rows)];});
 expect((await withPaidAnalysis('s4-trim',()=>writerOf()(a,signal(),src))).trimmedNotes).toEqual({conditions:0,details:1});
});

it('defaults to haiku/high and settles a sonnet/medium writer at Sonnet prices with the model recorded',async()=>{
 const a=cases()[1].analysis,src=sourcesOf(a);
 const base=fakeClaude(a);const haiku=await withPaidAnalysis('s4-default',()=>writerOf()(a,signal(),src));
 expect(base.generation()).toMatchObject({model:'claude-haiku-5-5',output_config:{effort:'high'}});
 expect(haiku).toMatchObject({model:'claude-haiku-5-5',effort:'high'});
 expect(base.actions.find(x=>x.p_action==='settle').p_charge).toBe(Math.ceil((4000*.1+600*.5)*1500/1000));
 const sonnet=fakeClaude(a);const result=await withPaidAnalysis('s4-sonnet',()=>writerOf('claude-sonnet-5-5','medium')(a,signal(),src));
 expect(sonnet.generation()).toMatchObject({model:'claude-sonnet-5-5',output_config:{effort:'medium'}});
 expect(sonnet.actions.find(x=>x.p_action==='settle').p_charge).toBe(Math.ceil((4000*2+600*10)*1500/1000));
 expect(result).toMatchObject({model:'claude-sonnet-5-5',effort:'medium'});
 const stored=attachReaderWriting(a,result,1000);
 expect(stored.readerWriting).toMatchObject({model:'claude-sonnet-5-5',effort:'medium'});expect(isPurposeReview(stored)).toBe(true);
 // A provider that answers as another model is still refused.
 fakeClaude(a,()=>{},'claude-haiku-5-5');
 await expect(withPaidAnalysis('s4-mismatch',()=>writerOf('claude-sonnet-5-5','low')(a,signal(),src))).rejects.toThrow();
});

it('reads the writer switches in the runtime options and falls back to the default for unknown values',async()=>{
 expect(claudeWriterSettings({})).toEqual({model:'claude-haiku-5-5',effort:'high'});
 expect(claudeWriterSettings({AGENTPROOF_CLAUDE_WRITER_MODEL:' Sonnet ',AGENTPROOF_CLAUDE_WRITER_EFFORT:'low'})).toEqual({model:'claude-sonnet-5-5',effort:'low'});
 expect(claudeWriterSettings({AGENTPROOF_CLAUDE_WRITER_MODEL:'opus',AGENTPROOF_CLAUDE_WRITER_EFFORT:'max'})).toEqual({model:'claude-haiku-5-5',effort:'high'});
 const a=cases()[1].analysis,src=sourcesOf(a),input:any={repositoryPrivate:false,url:'https://github.com/owner/repo/pull/7'};
 const env={ANTHROPIC_API_KEY:'k',AGENTPROOF_ANTHROPIC_PURPOSE_CONTRACT_CONFIRMED:'1',AGENTPROOF_CLAUDE_WRITER_MODEL:'sonnet',AGENTPROOF_CLAUDE_WRITER_EFFORT:'medium'};
 const fake=fakeClaude(a),options=createRuntimePurposeOptions(input,{env,readCurrentInput:async()=>input});
 const result=await withPaidAnalysis('s4-runtime',()=>options.readerWriter!(a,signal(),src));
 expect(fake.generation()).toMatchObject({model:'claude-sonnet-5-5',output_config:{effort:'medium'}});expect(result.model).toBe('claude-sonnet-5-5');
});
