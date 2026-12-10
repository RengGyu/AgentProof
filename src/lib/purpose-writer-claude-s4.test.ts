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
const writerOf=(model?:'claude-sonnet-5-5'|'claude-haiku-5-5',effort?:'low'|'medium'|'high')=>createPurposeReaderWriter({apiKey:'fixture',model:model??'claude-sonnet-5-5',...(effort?{effort}:{}),format:'rows',contractConfirmed:true,generationRetry:true});

it('sends a writer schema with no request-derived enum or row count: identical for two different reports',()=>{
 const [one,two]=[cases()[0],cases()[1]].map(c=>c.analysis),sent=(a:any)=>JSON.stringify(JSON.parse(prepareClaudeReaderRequest(freezeReaderAnalysis(a),signal(),'rows',{sources:sourcesOf(a)}).generationBody).output_config.format.schema);
 expect(freezeReaderAnalysis(one).view.units.length).not.toBe(freezeReaderAnalysis(two).view.units.length);
 const first=sent(one),second=sent(two);
 expect(first).toBe(second);
 for(const a of [one,two]){const f=freezeReaderAnalysis(a);for(const id of [...f.view.units.map(u=>u.clauseId),...a.references.map((r:any)=>r.id),...Object.values(f.tables).flatMap(t=>Object.keys(t))])expect(first).not.toContain(`"${id}"`);}
 expect(first).not.toMatch(/"minItems":[2-9]|"maxItems"/);
});

it('drops unknown from IDs before validation and counts them; a row with a wrong clauseId is still rejected',async()=>{
 const a=cases()[1].analysis,src=sourcesOf(a);
 const ok=fakeClaude(a,rows=>{rows[0].result.from.push('change:99','not-an-address');});
 const result=await withPaidAnalysis('s4-ids',()=>writerOf()(a,signal(),src));
 expect(result.trimmedNotes).toEqual({conditions:0,details:0,ids:2});expect(result.presentation.status).toBe('ok');
 expect(ok.generation().output_config.format.schema).toBeDefined();
 // The last ID of a list is never dropped: validation rejects the empty-of-valid list instead.
 fakeClaude(a,rows=>{rows[0].result.from=['change:99'];});
 await expect(withPaidAnalysis('s4-last-id',()=>writerOf()(a,signal(),src))).rejects.toThrow('purpose_writer_invalid');
 fakeClaude(a,rows=>{rows[0].clauseId='pc_unknown';});
 await expect(withPaidAnalysis('s4-clause',()=>writerOf()(a,signal(),src))).rejects.toThrow('purpose_writer_invalid');
});

it('keeps sonnet/high by default and settles a haiku/medium writer at Haiku prices with the model recorded',async()=>{
 const a=cases()[1].analysis,src=sourcesOf(a);
 const base=fakeClaude(a);const sonnet=await withPaidAnalysis('s4-default',()=>writerOf()(a,signal(),src));
 expect(base.generation()).toMatchObject({model:'claude-sonnet-5-5',output_config:{effort:'high'}});
 expect(sonnet).toMatchObject({model:'claude-sonnet-5-5',effort:'high'});
 expect(base.actions.find(x=>x.p_action==='settle').p_charge).toBe(Math.ceil((4000*2+600*10)*1500/1000));
 const haiku=fakeClaude(a);const result=await withPaidAnalysis('s4-haiku',()=>writerOf('claude-haiku-5-5','medium')(a,signal(),src));
 expect(haiku.generation()).toMatchObject({model:'claude-haiku-5-5',output_config:{effort:'medium'}});
 expect(haiku.actions.find(x=>x.p_action==='reserve')).toBeDefined();
 expect(haiku.actions.find(x=>x.p_action==='settle').p_charge).toBe(Math.ceil((4000*.1+600*.5)*1500/1000));
 expect(result).toMatchObject({model:'claude-haiku-5-5',effort:'medium'});
 const stored=attachReaderWriting(a,result,1000);
 expect(stored.readerWriting).toMatchObject({model:'claude-haiku-5-5',effort:'medium'});expect(isPurposeReview(stored)).toBe(true);
 // A provider that answers as another model is still refused.
 fakeClaude(a,()=>{},'claude-sonnet-5-5');
 await expect(withPaidAnalysis('s4-mismatch',()=>writerOf('claude-haiku-5-5','low')(a,signal(),src))).rejects.toThrow();
});

it('reads the writer switches in the runtime options and falls back to the default for unknown values',async()=>{
 expect(claudeWriterSettings({})).toEqual({model:'claude-sonnet-5-5',effort:'high'});
 expect(claudeWriterSettings({AGENTPROOF_CLAUDE_WRITER_MODEL:' Haiku ',AGENTPROOF_CLAUDE_WRITER_EFFORT:'low'})).toEqual({model:'claude-haiku-5-5',effort:'low'});
 expect(claudeWriterSettings({AGENTPROOF_CLAUDE_WRITER_MODEL:'opus',AGENTPROOF_CLAUDE_WRITER_EFFORT:'max'})).toEqual({model:'claude-sonnet-5-5',effort:'high'});
 const a=cases()[1].analysis,src=sourcesOf(a),input:any={repositoryPrivate:false,url:'https://github.com/owner/repo/pull/7'};
 const env={ANTHROPIC_API_KEY:'k',AGENTPROOF_ANTHROPIC_PURPOSE_CONTRACT_CONFIRMED:'1',AGENTPROOF_CLAUDE_WRITER_MODEL:'haiku',AGENTPROOF_CLAUDE_WRITER_EFFORT:'medium'};
 const fake=fakeClaude(a),options=createRuntimePurposeOptions(input,{env,readCurrentInput:async()=>input});
 const result=await withPaidAnalysis('s4-runtime',()=>options.readerWriter!(a,signal(),src));
 expect(fake.generation()).toMatchObject({model:'claude-haiku-5-5',output_config:{effort:'medium'}});expect(result.model).toBe('claude-haiku-5-5');
});
