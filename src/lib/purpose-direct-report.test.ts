import {afterEach,expect,it,vi} from 'vitest';
import {directReportInput,directReportSchema,projectDirectReport,type DirectReportPacket,type DirectReportWire} from './purpose-direct-report';
import {purposeContentHash,purposeHash} from './purpose-contract';
import {isPurposeReview,purposeVisibleClauses} from './purpose-summary';
import {createPurposeProvider,purposeProviderInput,purposeRequestSchema} from './purpose-provider';
import {prepareDeepSeekPurposeRequest} from './purpose-provider-deepseek';
import {withPaidAnalysis} from './paid-budget';

const head='a'.repeat(40),base='b'.repeat(40),ref='pe_'+'c'.repeat(24),other='pe_'+'d'.repeat(24);
function packet():DirectReportPacket {
 const content='if (!allowed) return 415;\nreturn validate(body);';
 return {reportLanguage:'ko',sources:{sourceBundleHash:purposeHash('author'),headSha:head,baseSha:base,complete:true,spans:[{id:'gpsp_body',sourceUnitId:'source_body',kind:'pr_body',authority:'author_claim',text:'Reject unsupported formats before handling.',start:0,end:43,textHash:purposeContentHash('Reject unsupported formats before handling.'),canonicalAliases:[]}]},evidence:[{id:ref,path:'src/handler.ts',side:'head',revision:head,startLine:1,endLine:2,content,rawHash:purposeContentHash(content),contentHash:purposeContentHash(content),repositoryHash:purposeHash('repo'),collection:'exact_blob',completeness:'complete_interval',clauseIds:['pc_'+'e'.repeat(24)]}]};
}
function wire():DirectReportWire{return {units:[{sourceRefs:['gpsp_body'],purpose:'지원하지 않는 형식을 처리 전에 거부',implementation:'supports',result:{text:'미지원 형식은 처리 전에 415로 거부',evidenceRefs:[ref]},notes:[],unconfirmed:[],counterEvidenceRefs:[],additionalRequirements:[],excludedClaims:[]}]};}
afterEach(()=>{vi.unstubAllGlobals();vi.unstubAllEnvs();});
it('reads original author spans and exact source once, without inherited purposes/verdicts or analysis-address ownership',()=>{
 const p=packet(),frozen=JSON.stringify(p);Object.freeze(p);
 const request={stage:'assess' as const,flow:'explore_final_v1' as const,directReport:p,spec:{expectedObservable:'WRONG_DRAFT_CANARY',implementation:'contradicts'}};
 const input=purposeProviderInput(request),sent=JSON.parse(input[1].content);
 expect(input).toEqual(directReportInput(p));expect(JSON.stringify(sent)).not.toMatch(/WRONG_DRAFT_CANARY|clauseIds|contentHash|textHash|canonicalAliases/);
 expect(sent.author.documents[0].spans[0].text).toBe(p.sources.spans[0].text);expect(sent.evidence[0].content).toBe(p.evidence[0].content);
 expect(purposeRequestSchema(request)).toEqual(directReportSchema(p));expect(JSON.stringify(p)).toBe(frozen);
 expect(()=>purposeRequestSchema({...request,stage:'purpose'})).toThrow('purpose_direct_stage');
 expect(()=>prepareDeepSeekPurposeRequest(request,{model:'deepseek-flash',effort:'high'},new AbortController().signal)).toThrow('purpose_direct_provider');
});
it('projects source refs into the existing row contract without changing purpose or judgment in a separate writer',()=>{
 const p=packet(),w=wire(),before=JSON.stringify(p);w.units[0].notes=[{text:'요청한 형식 목록이 있는 경우에 적용',evidenceRefs:[ref]}];
 const wireBefore=JSON.stringify(w);
 const {review,purposeSources}=projectDirectReport(w,p);expect(isPurposeReview(review)).toBe(true);
 const row=review.clauses[0];expect(row.readerRow?.change).toEqual({...w.units[0].result,from:['change:0']});expect(row.readerRow?.notes[0].from).toEqual(['change:1']);
 expect(purposeSources).toEqual([{clauseId:row.clauseId,sourceRefs:['gpsp_body']}]);
 expect(review.references).toEqual([{id:ref,path:'src/handler.ts',side:'head',revision:head,startLine:1,endLine:2}]);
 expect(JSON.stringify(review)).not.toContain(p.evidence[0].content);expect(JSON.stringify(p)).toBe(before);expect(JSON.stringify(w)).toBe(wireBefore);
});
it.each(['span','ref','newline','duplicate','supportWithoutResult','conflictWithoutCounter','unknownWithoutReason','ancillaryWithoutRefs'] as const)('rejects %s without a repair or weakening the stored review validator',kind=>{
 const p=packet(),w=wire(),u=w.units[0];
 if(kind==='span')u.sourceRefs=['gpsp_not_sent'];if(kind==='ref')u.result!.evidenceRefs=[other];
 if(kind==='newline')u.notes=[{text:'condition\nmore',evidenceRefs:[ref]}];
 if(kind==='duplicate')w.units.push(structuredClone(u));if(kind==='supportWithoutResult')u.result=null;
 if(kind==='conflictWithoutCounter')u.implementation='contradicts';if(kind==='unknownWithoutReason')u.implementation='unknown';
 if(kind==='ancillaryWithoutRefs')u.additionalRequirements=[{text:'Other request',implementation:'supports',evidenceRefs:[]}];
 expect(()=>projectDirectReport(w,p)).toThrow(/^purpose_direct_/);
});
it('retains unknown purposes without code refs and keeps provisional counters without forcing the old candidate ownership',()=>{
 const p=packet();p.coverage={candidateCounterEvidence:[{counterEvidenceRefs:[ref]}]};
 const w=wire();w.units.push({...structuredClone(w.units[0]),purpose:'독립 요청',implementation:'unknown',result:null,unconfirmed:[{text:'필요한 설정 소스가 수집되지 않음',evidenceRefs:[]}]});
 const {review}=projectDirectReport(w,p);expect(purposeVisibleClauses(review)).toHaveLength(2);expect(review.clauses[1].unconfirmed?.[0].evidenceRefs).toEqual([]);
 const lost=wire();lost.units[0].result=null;lost.units[0].implementation='unknown';lost.units[0].unconfirmed=[{text:'Missing source',evidenceRefs:[]}];expect(()=>projectDirectReport(lost,p)).toThrow('purpose_direct_counter');
});
it('rejects mismatched SHA/hash/range and over-budget packets before transport, and uses the verified diff base',()=>{
 for(const change of [(p:DirectReportPacket)=>p.evidence[0].revision='d'.repeat(40),(p:DirectReportPacket)=>p.evidence[0].contentHash='f'.repeat(64),(p:DirectReportPacket)=>p.evidence[0].endLine=4,(p:DirectReportPacket)=>p.evidence=Array(17).fill(p.evidence[0])]){const p=packet();change(p);expect(()=>directReportSchema(p)).toThrow(/^purpose_direct_/);}
 const p=packet(),diffBase='d'.repeat(40);p.evidence[0].side='base';p.evidence[0].revision=diffBase;p.coverage={diffCoverage:{comparison:{baseRefSha:base,diffBaseSha:diffBase,headSha:head},files:[],hunks:[]}};
 expect(projectDirectReport(wire(),p).review.baseSha).toBe(diffBase);
});
it('uses Terra high with identical counted/generated source packets and the existing paid/privacy guards',async()=>{
 const actions:string[]=[],requests:any[]=[];
 vi.stubEnv('AGENTPROOF_CONTROL_PLANE_SUPABASE_URL','https://budget.fixture');vi.stubEnv('AGENTPROOF_CONTROL_PLANE_SUPABASE_SERVICE_ROLE_KEY','fixture');
 vi.stubGlobal('fetch',vi.fn(async(_url,init)=>{const b=JSON.parse(String(init?.body));actions.push(b.p_action);return Response.json({allowed:true,...(b.p_action==='config'?{config:{timeZone:'UTC',krwPerUsd:'1500',validUntil:'2099-01-01T00:00:00Z',prices:{'openai/gpt-6.1-terra':{inputUsdPerMillion:'1',outputUsdPerMillion:'5',callReserveKrw:'50',source:'https://developers.openai.com/api/docs/models/gpt-6.1-terra'}}}}:{})});}));
 const fetchFn=vi.fn(async(url:any,init:any)=>{requests.push(JSON.parse(init.body));return Response.json(String(url).endsWith('/input_tokens')?{object:'response.input_tokens',model:'gpt-6.1-terra',input_tokens:100}:{model:'gpt-6.1-terra',status:'completed',usage:{input_tokens:100,output_tokens:80,total_tokens:180,input_tokens_details:{cached_tokens:0,cache_write_tokens:0},output_tokens_details:{reasoning_tokens:40}},output:[{type:'message',content:[{type:'output_text',text:JSON.stringify(wire())}]}]});});
 const invoke=createPurposeProvider({model:'gpt-6.1-terra',apiKey:'fixture-key',contractConfirmed:true,fetchFn});
 const result:any=await withPaidAnalysis('direct-report',()=>invoke({stage:'assess',flow:'explore_final_v1',directReport:packet()},new AbortController().signal));
 expect(isPurposeReview(result.review)).toBe(true);expect(actions).toEqual(['config','reserve','settle','close']);expect(requests).toHaveLength(2);expect(requests[0].input).toEqual(requests[1].input);expect(requests[0].text).toEqual(requests[1].text);expect(requests[1]).toMatchObject({model:'gpt-6.1-terra',reasoning:{effort:'high'},max_output_tokens:32768,store:false});
 const denied=vi.fn(),privateProvider=createPurposeProvider({model:'gpt-6.1-terra',apiKey:'fixture-key',contractConfirmed:true,fetchFn:denied,authorizePrivate:async()=>false});
 await expect(withPaidAnalysis('direct-denied',()=>privateProvider({stage:'assess',flow:'explore_final_v1',directReport:packet()},new AbortController().signal))).rejects.toThrow('purpose_private_consent_required');expect(denied).not.toHaveBeenCalled();
});

it('normalizes direct generated prose before ID construction without changing the wire or the saved contract',()=>{
 const p=packet(),plain=wire(),padded=wire();
 padded.units[0].purpose='\t'+plain.units[0].purpose+'　\n';
 padded.units[0].result!.text='　'+plain.units[0].result!.text+' \t';
 const before=JSON.stringify(padded);
 expect(projectDirectReport(padded,p)).toEqual(projectDirectReport(plain,p));
 expect(JSON.stringify(padded)).toBe(before);
 const saved=projectDirectReport(plain,p).review;saved.clauses[0].purpose+=' ';
 expect(isPurposeReview(saved)).toBe(false);
});
