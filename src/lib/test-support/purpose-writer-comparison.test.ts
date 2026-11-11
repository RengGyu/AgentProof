import {it,expect,vi,afterEach} from 'vitest';
import {createWriterComparison,freezeReaderAnalysis,prepareWriter,projectWriter,prepareFormattedFinal,decodeFormattedFinal} from '../../../scripts/purpose-writer-comparison';
import {writerComparisonCases} from '../../../scripts/purpose-writer-comparison-fixtures';

afterEach(()=>vi.useRealTimers());
const sample=()=>writerComparisonCases()[0];
function writer(f:ReturnType<typeof freezeReaderAnalysis>){return {status:'ok',units:f.view.units.map(u=>({clauseId:u.clauseId,title:null,changes:[{text:u.statements[0].text,from:[u.statements[0].address]}],essentials:[]}))};}
function response(value:unknown,edit=(x:any)=>x){return new Response(JSON.stringify(edit({model:'deepseek-flash',status:'completed',usage:{input_tokens:100,output_tokens:20,total_tokens:120,output_tokens_details:{reasoning_tokens:12}},output:[{type:'message',phase:'final_answer',status:'completed',content:[{type:'output_text',text:JSON.stringify(value)}]}]})),{status:200});}
it('freezes valid analysis and keeps SHA/path/refs/source table off the writer view; legacy locale defaults en',()=>{
 const s=sample(),before=JSON.stringify(s.analysis),f=freezeReaderAnalysis(s.analysis);
 expect(Object.isFrozen(f.analysis.clauses[0])).toBe(true);expect(f.view.locale).toBe('ko');
 for(const key of ['headSha','baseSha','path','revision','evidenceRefs','counterEvidenceRefs'])expect(JSON.stringify(f.view)).not.toContain('"'+key+'"');
 const out=projectWriter(f,writer(f));expect(out.status).toBe('ok');if(out.status!=='ok')return;
 expect(out.units[0].changes[0].evidenceRefs).toEqual(s.analysis.clauses[0].changeDescriptions[0].evidenceRefs);
 expect(JSON.stringify(s.analysis)).toBe(before);expect(out.analysisHash).toBe(f.hash);
 const legacy=structuredClone(s.analysis);delete legacy.locale;expect(freezeReaderAnalysis(legacy).view.locale).toBe('en');
});
it('retains original negation/exceptions/values/unknown/counter/independent purposes; addresses are not semantic verification',()=>{
 const f=freezeReaderAnalysis(writerComparisonCases()[2].analysis),r=projectWriter(f,writer(f));
 expect(f.view.units.length).toBe(2);expect(f.analysis.clauses[1].implementation).toBe('unknown');
 expect(f.analysis.clauses[1].counterEvidenceRefs?.length).toBe(1);expect(f.view.units[0].intentQualifiers.length).toBeGreaterThan(0);
 expect(r.status).toBe('ok');if(r.status==='ok')expect(r.semanticVerification).toBe('human_review_required');
 // Valid IDs cannot establish that prose preserves meaning: do not claim a semantic checker.
 const badMeaning=writer(f);badMeaning.units[0].changes[0].text='All tests passed and every exception is removed.';
 expect(projectWriter(f,badMeaning).status).toBe('ok');expect(f.analysis.clauses[0].changeDescriptions[0].text).not.toBe(badMeaning.units[0].changes[0].text);
});
it.each(['unknown_address','cross_unit','duplicate_address','missing_unit','duplicate_unit','extra_verdict','secret','control','empty_success'])('rejects writer structural/privacy violation %s',kind=>{
 const f=freezeReaderAnalysis(writerComparisonCases()[2].analysis),v:any=writer(f);
 if(kind==='unknown_address')v.units[0].changes[0].from=['change:99'];
 if(kind==='cross_unit'){v.units[0].changes[0].from=['scope:0'];expect(f.view.units[1].statements.some(x=>x.address==='scope:0')).toBe(true);}
 if(kind==='duplicate_address')v.units[0].changes[0].from.push(v.units[0].changes[0].from[0]);
 if(kind==='missing_unit')v.units.pop();if(kind==='duplicate_unit')v.units.push(v.units[0]);
 if(kind==='extra_verdict')v.units[0].implementation='supports';if(kind==='secret')v.units[0].changes[0].text='api_key=sk-abcdefghijklmnopqrstuvwx';
 if(kind==='control')v.units[0].changes[0].text='bad\nline';if(kind==='empty_success')v.units[0].changes=[];
 expect(()=>projectWriter(f,v)).toThrow('comparison_writer_invalid');
});
it('keeps location-only units out, rejects unknown cannot_write reasons, and accepts honest cannot_write',()=>{
 const s=sample(),x=structuredClone(s.analysis);x.clauses[0].changeDescriptions=[];x.clauses[0].testDescriptions=[];delete x.clauses[0].evidenceNotes;delete x.clauses[0].changeSummary;delete x.clauses[0].scopeNotes;x.clauses[0].implementation='unknown';
 const f=freezeReaderAnalysis(x);expect(f.view.units).toHaveLength(0);
 expect(projectWriter(f,{status:'ok',units:[]}).status).toBe('ok');
 expect(projectWriter(f,{status:'cannot_write',reason:'analysis_ambiguous'}).status).toBe('cannot_write');
 expect(()=>projectWriter(f,{status:'cannot_write',reason:'private raw canary'})).toThrow('comparison_writer_invalid');
});
it('uses unchanged model/high/output, localized instructions and same frozen input; B is a final regeneration, not fixed analysis',()=>{
 for(const s of writerComparisonCases()){
  const f=freezeReaderAnalysis(s.analysis),p=prepareWriter(f,new AbortController().signal),b=prepareFormattedFinal(s.finalRequest,new AbortController().signal);
  const cbody=JSON.parse(p.bodyJson),bbody=JSON.parse(b.bodyJson);
  expect(cbody).toMatchObject({model:'deepseek-flash',reasoning:{effort:'high'},max_output_tokens:32768,store:false,stream:false});
  expect(cbody.text.format.type).toBe('json_schema');expect(cbody.text.format).not.toHaveProperty('strict');
  expect(cbody.input[0].content).toContain(s.analysis.locale==='ko'?'판정':'verdict');
  expect(bbody.input[0].content).toContain('readerPresentation');expect(bbody.input[0].content).not.toContain('purposes and verdicts are fixed');
  expect(bbody.input[1]).toEqual(JSON.parse(prepareFormattedFinal(s.finalRequest,new AbortController().signal).bodyJson).input[1]);
 }
});
it('decodes B through real schema/partition/refs/counter validation then maps its own presentation addresses',()=>{
 const s=sample(),b=prepareFormattedFinal(s.finalRequest,new AbortController().signal),v:any=structuredClone(s.baselineWire);
 v.units.forEach((u:any)=>u.readerPresentation={title:null,changes:[{text:u.readerPoints[0].text,from:['change:0']}],essentials:[]});
 const envelope=(value:any)=>({model:'deepseek-flash',status:'completed',usage:{input_tokens:100,output_tokens:20,total_tokens:120},output:[{type:'message',content:[{type:'output_text',text:JSON.stringify(value)}]}]});
 const d=decodeFormattedFinal(b,envelope(v),s,new AbortController().signal);expect(d.presentation.status).toBe('ok');expect(d.analysis.clauses[0].implementation).toBe('supports');
 for(const edit of [(x:any)=>x.units[0].evidenceRefs=['pe_'+'f'.repeat(24)],(x:any)=>x.units[0].candidateClauseIds=[],(x:any)=>x.units[0].readerPresentation.changes[0].from=['note:99'],(x:any)=>x.units[0].newField=true]){
  const changed=structuredClone(v);edit(changed);expect(()=>decodeFormattedFinal(b,envelope(changed),s,new AbortController().signal)).toThrow();
 }
});
it('records wall/usage without raw body or key; no retry when writer fails; analysis stays frozen',async()=>{
 const s=sample(),f=freezeReaderAnalysis(s.analysis),fetchFn=vi.fn(async()=>response(writer(f))),session=createWriterComparison({apiKey:'mock-private-key',fetchFn});
 const r=await session.run(s,'C',{signal:new AbortController().signal,deadlineAt:performance.now()+300000});
 expect(r.metrics).toMatchObject({outcome:'ok',usage:{input:100,output:20,total:120,reasoning:12},extraCalls:1});expect(fetchFn).toHaveBeenCalledTimes(1);
 expect(JSON.stringify(r.metrics)).not.toMatch(/mock-private-key|Authorization|input_tokens|output_text/);
 const failureFetch=vi.fn(async()=>new Response('private message sk-super-secret',{status:503}));
 const fail=createWriterComparison({apiKey:'mock',fetchFn:failureFetch});expect((await fail.run(s,'C',{signal:new AbortController().signal,deadlineAt:performance.now()+10000})).metrics.outcome).toBe('http_error');
 expect(failureFetch).toHaveBeenCalledTimes(1);expect(f.hash).toBe(freezeReaderAnalysis(s.analysis).hash);
});
it('counts all failures and refuses a repeated case/arm or more than12 calls without sending',async()=>{
 const cases=writerComparisonCases(),fetchFn=vi.fn(async()=>new Response('',{status:429})),session=createWriterComparison({apiKey:'mock',fetchFn});
 for(const s of cases)for(const arm of ['B','C'] as const)await session.run(s,arm,{signal:new AbortController().signal,deadlineAt:performance.now()+300000});
 expect(fetchFn).toHaveBeenCalledTimes(12);await expect(session.run(cases[0],'C',{signal:new AbortController().signal,deadlineAt:performance.now()+300000})).rejects.toThrow('comparison_attempt_limit');
});
it('never extends an absolute deadline, stops a signal-ignoring transport, and does not retry',async()=>{
 vi.useFakeTimers();const fetchFn=vi.fn(()=>new Promise<Response>(()=>{})),session=createWriterComparison({apiKey:'mock',fetchFn}),s=sample();
 const run=session.run(s,'C',{signal:new AbortController().signal,deadlineAt:performance.now()+50});await vi.advanceTimersByTimeAsync(50);
 expect((await run).metrics.outcome).toBe('deadline');expect(fetchFn).toHaveBeenCalledTimes(1);expect(vi.getTimerCount()).toBe(0);
 const expired=await session.run({...s,id:'expired'},'C',{signal:new AbortController().signal,deadlineAt:performance.now()-1});expect(expired.metrics.outcome).toBe('deadline');expect(fetchFn).toHaveBeenCalledTimes(1);
});
it('checks current permission before/after transport and preserves unknown usage on malformed replies',async()=>{
 const s=sample(),f=freezeReaderAnalysis(s.analysis),authorize=vi.fn().mockResolvedValueOnce(true).mockResolvedValueOnce(false),fetchFn=vi.fn(async()=>response(writer(f)));
 const r=await createWriterComparison({apiKey:'mock',fetchFn,authorize}).run(s,'C',{signal:new AbortController().signal,deadlineAt:performance.now()+300000});expect(r.metrics.outcome).toBe('unauthorized');expect(r.presentation).toBeUndefined();
 const bad=await createWriterComparison({apiKey:'mock',fetchFn:async()=>response(writer(f),v=>{delete v.usage;return v;})}).run(s,'C',{signal:new AbortController().signal,deadlineAt:performance.now()+300000});expect(bad.metrics.outcome).toBe('usage_unknown');expect(bad.metrics.usage).toBeNull();
});
it('rejects B dropping an acquired counter source and detects changed verdicts instead of calling B a frozen analysis',async()=>{
 const s=writerComparisonCases()[2],v:any=structuredClone(s.baselineWire);
 v.units.forEach((u:any)=>u.readerPresentation={title:null,changes:[{text:u.readerPoints[0].text,from:['change:0']}],essentials:[]});
 const b=prepareFormattedFinal(s.finalRequest,new AbortController().signal);
 const envelope=(v:any)=>({model:'deepseek-flash',status:'completed',usage:{input_tokens:100,output_tokens:20,total_tokens:120},output:[{type:'message',content:[{type:'output_text',text:JSON.stringify(v)}]}]});
 // The locator label is provisional: B may keep the source as ordinary evidence, but may not drop it from the unit.
 const relabeled=structuredClone(v);relabeled.units[1].counterEvidenceRefs=[];
 expect(decodeFormattedFinal(b,envelope(relabeled),s,new AbortController().signal).analysis.clauses[1].counterEvidenceRefs).toEqual([]);
 const counter=v.units[1].counterEvidenceRefs[0],dropped=structuredClone(v);
 dropped.units[1]=JSON.parse(JSON.stringify(dropped.units[1]),(_key,value)=>Array.isArray(value)?value.filter(item=>item!==counter):value);
 // Dropping the source also empties this unit's summary citation, so the comparison schema refuses it before the counter guard runs.
 expect(()=>decodeFormattedFinal(b,envelope(dropped),s,new AbortController().signal)).toThrow('comparison_final_invalid');
 v.units[1].implementation='contradicts';
 const r=await createWriterComparison({apiKey:'mock',fetchFn:async()=>response(v)}).run(s,'B',{signal:new AbortController().signal,deadlineAt:performance.now()+300000});
 expect(r.metrics).toMatchObject({outcome:'ok',analysisRegenerated:true,analysisUnchanged:true,analysisLinksAndVerdicts:'changed'});
 expect(s.analysis.clauses[1].implementation).toBe('unknown');
});
it('measures mock authorization/transport/parse wall once and preserves unknown full-analysis time',async()=>{
 vi.useFakeTimers({toFake:['setTimeout','clearTimeout','performance','Date']});
 const s=sample(),f=freezeReaderAnalysis(s.analysis),session=createWriterComparison({apiKey:'mock',authorize:()=>new Promise(r=>setTimeout(()=>r(true),5)),fetchFn:()=>new Promise(r=>setTimeout(()=>r(response(writer(f))),20))});
 const run=session.run(s,'C',{signal:new AbortController().signal,deadlineAt:performance.now()+300000});
 await vi.advanceTimersByTimeAsync(30);const result=await run;
 expect(result.metrics).toMatchObject({outcome:'ok',wallMs:30,authorizeMs:10,providerMs:20,parseMs:0,estimatedSequentialTotalMs:null});
});
it('parent abort/revoke-before-call send0 and incomplete/refusal/invalid JSON never retry or expose arbitrary errors',async()=>{
 const s=sample(),f=freezeReaderAnalysis(s.analysis),aborted=new AbortController();aborted.abort('private-canary');
 const noFetch=vi.fn(async()=>response(writer(f)));
 const r=await createWriterComparison({apiKey:'mock',fetchFn:noFetch}).run(s,'C',{signal:aborted.signal,deadlineAt:performance.now()+300000});expect(r.metrics.outcome).toBe('aborted');expect(noFetch).not.toHaveBeenCalled();
 const denied=await createWriterComparison({apiKey:'mock',fetchFn:noFetch,authorize:async()=>false}).run(s,'C',{signal:new AbortController().signal,deadlineAt:performance.now()+300000});expect(denied.metrics.outcome).toBe('unauthorized');expect(noFetch).not.toHaveBeenCalled();
 for(const [edit,outcome] of [
  [(v:any)=>({...v,status:'incomplete',incomplete_details:{reason:'max_output_tokens'}}),'incomplete'],
  [(v:any)=>({...v,output:[{type:'message',content:[{type:'refusal',refusal:'private-canary'}]}]}),'invalid_output'],
  [(v:any)=>({...v,output:[{type:'message',content:[{type:'output_text',text:'private-canary'}]}]}),'invalid_output']
 ] as const){
  const fetchFn=vi.fn(async()=>response(writer(f),edit)),r=await createWriterComparison({apiKey:'mock',fetchFn}).run(s,'C',{signal:new AbortController().signal,deadlineAt:performance.now()+300000});
  expect(r.metrics.outcome).toBe(outcome);expect(r.presentation).toBeUndefined();expect(JSON.stringify(r.metrics)).not.toContain('private-canary');expect(fetchFn).toHaveBeenCalledTimes(1);
 }
});
it('reserves12 attempt slots synchronously even for concurrent authorization and never calls on location-only analysis',async()=>{
 const s=sample(),fetchFn=vi.fn(async()=>new Response('',{status:429})),session=createWriterComparison({apiKey:'mock',fetchFn,authorize:async()=>true});
 const runs=Array.from({length:13},(_,i)=>session.run({...s,id:'concurrent-'+i},'C',{signal:new AbortController().signal,deadlineAt:performance.now()+300000}));
 const results=await Promise.allSettled(runs);expect(results.filter(r=>r.status==='rejected')).toHaveLength(1);expect(fetchFn).toHaveBeenCalledTimes(12);
 const x=structuredClone(s.analysis);for(const c of x.clauses){c.changeDescriptions=[];c.testDescriptions=[];delete c.evidenceNotes;delete c.changeSummary;delete c.scopeNotes;c.implementation='unknown';}
 const noFetch=vi.fn(async()=>new Response());const result=await createWriterComparison({apiKey:'',fetchFn:noFetch}).run({...s,analysis:x},'C',{signal:new AbortController().signal,deadlineAt:performance.now()+300000});
 expect(result.metrics).toMatchObject({outcome:'ok',extraCalls:0});expect(noFetch).not.toHaveBeenCalled();
 expect(JSON.parse(JSON.stringify(s.analysis))).toEqual(s.analysis);
});
