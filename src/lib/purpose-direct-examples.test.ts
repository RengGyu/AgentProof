import {afterEach,expect,it,vi} from 'vitest';
import Ajv from 'ajv';
import examples from './purpose-direct-examples.json';
import {directReportInput,directReportSchema,projectDirectReport,type DirectReportPacket,type DirectReportWire} from './purpose-direct-report';
import {createPurposeProvider,purposeProviderInput,purposeRequestSchema} from './purpose-provider';
import {purposeContentHash,purposeHash} from './purpose-contract';
import {isPurposeReview} from './purpose-summary';
import {withPaidAnalysis} from './paid-budget';
import type {ReportLanguage} from './tenant-report-language';
const packet=(i=0,locale:ReportLanguage='en')=>structuredClone({...examples.examples[i].packet,reportLanguage:locale}) as DirectReportPacket;
const wire=(i=0,locale:ReportLanguage='en')=>structuredClone(examples.examples[i].outputs[locale]) as DirectReportWire;
const request=(p=packet())=>({stage:'assess' as const,flow:'explore_final_v1' as const,directReport:p});
// Captured before examples were connected: verifies OFF serialization, not semantic model quality.
const originalHashes=[
 {ko:'b2c736b700008658459c27b680e785ca8015c5d4b5e890388e339644ad08f1c1',en:'577685278f6112664c61198194c124caf28c060b240bc4920fd1b746bf9b98ad'},
 {ko:'75496ea72a007a8fafce6f46f3bd4fe56524a47244233b3501cd52f7c9e17a2c',en:'659d7134aef1b04f24889ec863375b8ac8fdbf8ea08d997d67cd2c74c0b6512d'},
];
afterEach(()=>{vi.unstubAllGlobals();vi.unstubAllEnvs();});
it.each([0,1])('validates authored synthetic example %i in both languages with exact source provenance and the existing projection',i=>{
 expect(examples.examples).toHaveLength(2);expect(examples.examples[i].authoredSynthetic).toBe(true);
 for(const locale of ['ko','en'] as const){const p=packet(i,locale),w=wire(i,locale),before=JSON.stringify(p);
  expect(new Ajv().compile(directReportSchema(p))(w)).toBe(true);const result=projectDirectReport(w,p);expect(isPurposeReview(result.review)).toBe(true);
  expect(result.review.locale).toBe(locale);expect(result.review.headSha).toBe(p.sources.headSha);expect(result.review.baseSha).toBe(p.sources.baseSha);
  for(const s of p.sources.spans)expect(purposeContentHash(s.text)).toBe(s.textHash);
  for(const e of p.evidence){expect(purposeContentHash(e.content)).toBe(e.contentHash);expect(e.content.split('\n')).toHaveLength(e.endLine-e.startLine+1);expect(e.revision).toBe(e.side==='head'?p.sources.headSha:p.sources.baseSha);}
  const input=directReportInput(p),sent=JSON.parse(input[1].content);
  for(const doc of sent.author.documents)for(const span of doc.spans){const s=p.sources.spans.find(x=>x.id===span.id)!;expect(doc).toMatchObject({kind:s.kind,authority:s.authority,sourceUnitId:s.sourceUnitId});expect(span).toEqual({id:s.id,text:s.text,start:s.start,end:s.end});}
  expect(JSON.stringify(p)).toBe(before);
 }
});
it('keeps OFF input byte-identical to the pre-edit hashes and preserves ON developer/schema/current packet in KO/EN',()=>{
 for(const i of [0,1])for(const locale of ['ko','en'] as const){const p=packet(i,locale),q=request(p),before=JSON.stringify(p),off=purposeProviderInput(q),on=purposeProviderInput({...q,directExamples:'synthetic_v1'});
  expect(purposeHash(off)).toBe(originalHashes[i][locale]);expect(on.map(m=>m.role)).toEqual(['developer','user','assistant','user','assistant','user']);
  expect(on[0]).toEqual(off[0]);expect(on.at(-1)).toEqual(off.at(-1));expect(purposeRequestSchema({...q,directExamples:'synthetic_v1'})).toEqual(purposeRequestSchema(q));
  for(const j of [0,1]){expect(on[1+j*2]).toEqual(directReportInput(packet(j,locale))[1]);expect(JSON.parse(on[2+j*2].content)).toEqual(wire(j,locale));}
  expect(JSON.stringify(p)).toBe(before);expect(JSON.stringify(on)).not.toContain('sourceTools');
 }
});
it('rejects demonstration evidence/source contamination and unissued refs without changing counter/unknown/authority checks',()=>{
 const p=packet(1),valid=wire(1),foreign=wire(0),schema=new Ajv().compile(directReportSchema(p));
 expect(schema(foreign)).toBe(false);expect(()=>projectDirectReport(foreign,p)).toThrow('purpose_direct_schema');
 const badRef=structuredClone(valid);badRef.units[0].result!.evidenceRefs=[packet(0).evidence[0].id];expect(()=>projectDirectReport(badRef,p)).toThrow('purpose_direct_schema');
 const badSpan=structuredClone(valid);badSpan.units[0].sourceRefs=['gpsp_2_4'];expect(()=>projectDirectReport(badSpan,p)).toThrow('purpose_direct_schema');
 const noCounter=structuredClone(valid);noCounter.units[1].counterEvidenceRefs=[];expect(()=>projectDirectReport(noCounter,p)).toThrow('purpose_direct_judgment');
 const unknown=structuredClone(valid);unknown.units[0].implementation='unknown';expect(()=>projectDirectReport(unknown,p)).toThrow('purpose_direct_judgment');
 const lost=structuredClone(valid);lost.units[0].result!.evidenceRefs=[p.evidence[1].id];expect(()=>projectDirectReport(lost,p)).toThrow('purpose_direct_counter');
 const unsafe=structuredClone(valid);unsafe.units[0].purpose+='\ninvalid';expect(()=>projectDirectReport(unsafe,p)).toThrow(/^purpose_direct_/);
 const wrongSha=packet(1);wrongSha.evidence[0].revision='f'.repeat(40);expect(()=>purposeProviderInput({...request(wrongSha),directExamples:'synthetic_v1'})).toThrow('purpose_direct_source');
});
it('does not enable examples outside fixed direct, with tools, or for an unsupported example version',()=>{
 const p=packet(),protocol={readsRemaining:0,tools:{files:[],occurrences:[],links:[]},results:[]};
 for(const q of [{stage:'purpose',directExamples:'synthetic_v1'},{...request(p),directExamples:'other'},{...request(p),directRead:protocol,directExamples:'synthetic_v1'}])for(const fn of [purposeProviderInput,purposeRequestSchema])expect(()=>fn(q as any)).toThrow('purpose_direct_examples');
 expect(()=>directReportInput(p,protocol,'synthetic_v1')).toThrow('purpose_direct_examples');
 expect(()=>purposeProviderInput({...request(p),stage:'purpose',directExamples:'synthetic_v1'})).toThrow('purpose_direct_stage');
});
it('uses the actual high32768 provider with identical examples in count/generation and the unchanged paid/private boundaries (mock network)',async()=>{
 const actions:string[]=[],requests:any[]=[];
 vi.stubEnv('AGENTPROOF_CONTROL_PLANE_SUPABASE_URL','https://budget.fixture');vi.stubEnv('AGENTPROOF_CONTROL_PLANE_SUPABASE_SERVICE_ROLE_KEY','fixture');
 vi.stubGlobal('fetch',vi.fn(async(_url,init)=>{const b=JSON.parse(String(init?.body));actions.push(b.p_action);return Response.json({allowed:true,...(b.p_action==='config'?{config:{timeZone:'UTC',krwPerUsd:'1500',validUntil:'2099-01-01T00:00:00Z',prices:{'openai/gpt-6.1-terra':{inputUsdPerMillion:'1',outputUsdPerMillion:'5',callReserveKrw:'50',source:'https://developers.openai.com/api/docs/models/gpt-6.1-terra'}}}}:{})});}));
 const fetchFn=vi.fn(async(url:any,init:any)=>{requests.push(JSON.parse(init.body));return Response.json(String(url).endsWith('/input_tokens')?{object:'response.input_tokens',model:'gpt-6.1-terra',input_tokens:100}:{model:'gpt-6.1-terra',status:'completed',usage:{input_tokens:100,output_tokens:80,total_tokens:180,input_tokens_details:{cached_tokens:0,cache_write_tokens:0},output_tokens_details:{reasoning_tokens:40}},output:[{type:'message',content:[{type:'output_text',text:JSON.stringify(wire())}]}]});});
 const invoke=createPurposeProvider({model:'gpt-6.1-terra',apiKey:'fixture-key',contractConfirmed:true,fetchFn}),q={...request(),directExamples:'synthetic_v1' as const};
 const result:any=await withPaidAnalysis('direct-examples-offline',()=>invoke(q,new AbortController().signal));
 expect(isPurposeReview(result.review)).toBe(true);expect(actions).toEqual(['config','reserve','settle','close']);expect(requests).toHaveLength(2);
 expect(requests[0].input).toEqual(purposeProviderInput(q));expect(requests[0].input).toEqual(requests[1].input);expect(requests[0].text).toEqual(requests[1].text);expect(requests[1]).toMatchObject({model:'gpt-6.1-terra',reasoning:{effort:'high'},max_output_tokens:32768,store:false});
 const denied=vi.fn(),privateProvider=createPurposeProvider({model:'gpt-6.1-terra',apiKey:'fixture-key',contractConfirmed:true,fetchFn:denied,authorizePrivate:async()=>false});
 await expect(withPaidAnalysis('direct-examples-denied',()=>privateProvider(q,new AbortController().signal))).rejects.toThrow('purpose_private_consent_required');expect(denied).not.toHaveBeenCalled();
});
