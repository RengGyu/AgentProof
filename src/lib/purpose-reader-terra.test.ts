import {afterEach,expect,it,vi} from 'vitest';
import {createPurposeReaderWriter,freezeReaderAnalysis,prepareLunaReaderRequest,type ReaderSource} from './purpose-reader-writing';
import {withPaidAnalysis} from './paid-budget';
import {writerComparisonCases} from '../../scripts/purpose-writer-comparison-fixtures';

afterEach(()=>{vi.restoreAllMocks();vi.unstubAllGlobals();vi.unstubAllEnvs();});
const analysis=()=>writerComparisonCases()[0].analysis;
const sources=():ReaderSource[]=>analysis().references.map(r=>({...r,content:Array.from({length:r.endLine-r.startLine+1},()=> 'synthetic source line').join('\n')}));
const signal=()=>new AbortController().signal;

it('uses the same source-bound input/schema for Terra count and generation, without altering analysis or output settings',()=>{
 const a=analysis(),before=JSON.stringify(a),source=sources(),p=prepareLunaReaderRequest(freezeReaderAnalysis(a),signal(),'rows',{sources:source,model:'gpt-6.1-terra'});
 const count=JSON.parse(p.countBody),gen=JSON.parse(p.generationBody);
 expect(count.model).toBe('gpt-6.1-terra');expect(count.input).toEqual(gen.input);expect(count.text).toEqual(gen.text);
 expect(gen).toMatchObject({model:'gpt-6.1-terra',reasoning:{effort:'high'},max_output_tokens:32768,store:false,service_tier:'default',prompt_cache_options:{mode:'explicit'}});
 const sent=JSON.parse(gen.input[1].content).suppliedSource;expect(sent.map((x:any)=>x.content)).toEqual(source.map(x=>x.content));expect(sent.map((x:any)=>x.path)).toEqual(source.map(x=>x.path));expect(sent[0]).not.toHaveProperty('revision');expect(JSON.stringify(a)).toBe(before);
});

it.each(['missing','subset','revision'] as const)('refuses %s source context before a Terra request rather than silently using draft prose',async kind=>{
 const fetchFn=vi.fn(),src=sources();if(kind==='subset')src.pop();if(kind==='revision')src[0].revision='f'.repeat(40);
 const writer=createPurposeReaderWriter({apiKey:'test',model:'gpt-6.1-terra',format:'rows',contractConfirmed:true,fetchFn});
 await expect(withPaidAnalysis('terra-source-'+kind,()=>writer(analysis(),signal(),kind==='missing'?undefined:src))).rejects.toThrow('purpose_writer_source_invalid');
 expect(fetchFn).not.toHaveBeenCalled();
});

it('does not send source lines to the provider after private authorization is revoked',async()=>{
 const fetchFn=vi.fn(),authorize=vi.fn().mockResolvedValue(false),writer=createPurposeReaderWriter({apiKey:'test',model:'gpt-6.1-terra',format:'rows',contractConfirmed:true,fetchFn,authorizePrivate:authorize});
 await expect(withPaidAnalysis('terra-source-revoked',()=>writer(analysis(),signal(),sources()))).rejects.toThrow('purpose_private_consent_required');
 expect(authorize).toHaveBeenCalledTimes(1);expect(fetchFn).not.toHaveBeenCalled();
});

it('fails closed without a configured Terra price instead of charging Luna or bypassing the existing budget',async()=>{
 vi.stubEnv('AGENTPROOF_CONTROL_PLANE_SUPABASE_URL','https://budget.fixture');vi.stubEnv('AGENTPROOF_CONTROL_PLANE_SUPABASE_SERVICE_ROLE_KEY','fixture');
 vi.stubGlobal('fetch',vi.fn(async()=>Response.json({allowed:true,config:{timeZone:'UTC',krwPerUsd:'1500',validUntil:'2099-01-01T00:00:00Z',prices:{'openai/gpt-6-luna':{inputUsdPerMillion:'0.1',outputUsdPerMillion:'0.5',callReserveKrw:'100',source:'https://developers.openai.com/api/docs/pricing'}}}})));
 const fetchFn=vi.fn(async(_url:RequestInfo|URL,_init?:RequestInit)=>Response.json({object:'response.input_tokens',model:'gpt-6.1-terra',input_tokens:100}));
 const writer=createPurposeReaderWriter({apiKey:'test',model:'gpt-6.1-terra',format:'rows',contractConfirmed:true,fetchFn});
 await expect(withPaidAnalysis('terra-price-missing',()=>writer(analysis(),signal(),sources()))).rejects.toThrow();
 expect(fetchFn).toHaveBeenCalledTimes(1);expect(String(fetchFn.mock.calls[0][0])).toBe('https://api.openai.com/v1/responses/input_tokens');
});

it('completes the Terra rows adapter with a 50 KRW service reservation and the unchanged output ceiling',async()=>{
 const actions:any[]=[],requests:any[]=[];
 vi.stubEnv('AGENTPROOF_CONTROL_PLANE_SUPABASE_URL','https://budget.fixture');vi.stubEnv('AGENTPROOF_CONTROL_PLANE_SUPABASE_SERVICE_ROLE_KEY','fixture');
 vi.stubGlobal('fetch',vi.fn(async(_url,init)=>{const b=JSON.parse(String(init?.body));actions.push(b);return Response.json({allowed:true,...(b.p_action==='config'?{config:{timeZone:'UTC',krwPerUsd:'1500',validUntil:'2099-01-01T00:00:00Z',prices:{'openai/gpt-6.1-terra':{inputUsdPerMillion:'1',outputUsdPerMillion:'5',callReserveKrw:'50',source:'https://developers.openai.com/api/docs/models/gpt-6.1-terra'}}}}:{})});}));
 const a=analysis(),before=JSON.stringify(a),f=freezeReaderAnalysis(a);
 // Mock prose exercises the adapter/budget contract, not source interpretation quality.
 const wire={status:'ok',rows:f.view.units.map(u=>({clauseId:u.clauseId,result:{text:'Keep unfinished work available.',from:[Object.keys(f.tables[u.clauseId])[0]]},conditions:[],details:[]}))};
 const fetchFn=vi.fn(async(url:RequestInfo|URL,init?:RequestInit)=>{
  requests.push(JSON.parse(String(init?.body)));
  return Response.json(String(url).endsWith('/input_tokens')?{object:'response.input_tokens',model:'gpt-6.1-terra',input_tokens:4000}:{model:'gpt-6.1-terra',status:'completed',usage:{input_tokens:4000,output_tokens:600,total_tokens:4600,input_tokens_details:{cached_tokens:0,cache_write_tokens:0},output_tokens_details:{reasoning_tokens:400}},output:[{type:'message',content:[{type:'output_text',text:JSON.stringify({result:wire})}]}]});
 });
 const writer=createPurposeReaderWriter({apiKey:'fixture',model:'gpt-6.1-terra',format:'rows',contractConfirmed:true,fetchFn});
 const result=await withPaidAnalysis('terra-service-reserve-50',()=>writer(a,signal(),sources()));
 expect(result.presentation.status).toBe('ok');expect(fetchFn).toHaveBeenCalledTimes(2);
 expect(requests[1]).toMatchObject({model:'gpt-6.1-terra',reasoning:{effort:'high'},max_output_tokens:32768});
 expect(actions.map(a=>a.p_action)).toEqual(['config','reserve','settle','close']);
 expect(actions.find(a=>a.p_action==='reserve')).toMatchObject({p_reserve:50000});
 expect(actions.find(a=>a.p_action==='settle')).toMatchObject({p_charge:10500});
 expect(JSON.stringify(a)).toBe(before);
});

it('fails writer language mismatch before presentation projection and never retries or edits analysis',async()=>{
 vi.stubEnv('AGENTPROOF_CONTROL_PLANE_SUPABASE_URL','https://budget.fixture');vi.stubEnv('AGENTPROOF_CONTROL_PLANE_SUPABASE_SERVICE_ROLE_KEY','fixture');
 vi.stubGlobal('fetch',vi.fn(async(_url,init)=>{const b=JSON.parse(String(init?.body));return Response.json({allowed:true,...(b.p_action==='config'?{config:{timeZone:'UTC',krwPerUsd:'1500',validUntil:'2099-01-01T00:00:00Z',prices:{'openai/gpt-6.1-terra':{inputUsdPerMillion:'1',outputUsdPerMillion:'5',callReserveKrw:'50',source:'https://developers.openai.com/api/docs/models/gpt-6.1-terra'}}}}:{})});}));
 const a=analysis(),before=JSON.stringify(a),f=freezeReaderAnalysis(a);
 const wire={status:'ok',rows:f.view.units.map(u=>({clauseId:u.clauseId,result:{text:'Ошибка',from:[Object.keys(f.tables[u.clauseId])[0]]},conditions:[],details:[]}))};
 const fetchFn=vi.fn(async(url:RequestInfo|URL)=>Response.json(String(url).endsWith('/input_tokens')?{object:'response.input_tokens',model:'gpt-6.1-terra',input_tokens:100}:{model:'gpt-6.1-terra',status:'completed',usage:{input_tokens:100,output_tokens:20,total_tokens:120,output_tokens_details:{reasoning_tokens:10},input_tokens_details:{cached_tokens:0,cache_write_tokens:0}},output:[{type:'message',content:[{type:'output_text',text:JSON.stringify({result:wire})}]}]}));
 const writer=createPurposeReaderWriter({apiKey:'fixture',model:'gpt-6.1-terra',format:'rows',contractConfirmed:true,fetchFn});
 await expect(withPaidAnalysis('writer-language',()=>writer(a,signal(),sources()))).rejects.toThrow('purpose_language_mismatch');
 expect(fetchFn).toHaveBeenCalledTimes(2);expect(JSON.stringify(a)).toBe(before);
});
