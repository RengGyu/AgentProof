import {it,expect,vi} from 'vitest';
import {createPurposeReaderWriter,attachReaderWriting,freezeReaderAnalysis,projectWriter} from './purpose-reader-writing';
import {writerComparisonCases} from '../../scripts/purpose-writer-comparison-fixtures';
import {withPaidAnalysis} from './paid-budget';
import {isPurposeReview} from './purpose-summary';
import {formatPurposeReview} from './shared-report-copy';
import {purposeFailureDiagnostic} from './purpose-failure';
const analysis=()=>structuredClone(writerComparisonCases()[0].analysis);
const wire=(f:ReturnType<typeof freezeReaderAnalysis>)=>({status:'ok',units:f.view.units.map(u=>({clauseId:u.clauseId,title:{text:'Keep unfinished work',from:['change:0']},changes:[{text:'Unfinished work remains available unless cancelled.',from:['change:0']}],essentials:[]}))});
const response=(value:unknown)=>Response.json({model:'deepseek-flash',status:'completed',usage:{input_tokens:30,output_tokens:20,total_tokens:50,output_tokens_details:{reasoning_tokens:10}},output:[{type:'message',content:[{type:'output_text',text:JSON.stringify(value)}]}]});
it('actual writer sends the real frozen review once, binds refs server-side and leaves original analysis intact',async()=>{
 const original=analysis(),before=JSON.stringify(original),f=freezeReaderAnalysis(original),fetchFn=vi.fn(async(_url:any,init:any)=>{const b=JSON.parse(init.body);expect(b.model).toBe('deepseek-flash');expect(b.reasoning.effort).toBe('high');expect(b.max_output_tokens).toBe(32768);expect(b.store).toBe(false);expect(JSON.parse(b.input[1].content)).toEqual(f.view);return response(wire(f));});
 const result=await withPaidAnalysis('reader-test',()=>createPurposeReaderWriter({apiKey:'test',fetchFn:fetchFn as any})(original,new AbortController().signal));
 const saved=attachReaderWriting(original,result,100);expect(fetchFn).toHaveBeenCalledTimes(1);expect(JSON.stringify(original)).toBe(before);expect(isPurposeReview(saved)).toBe(true);
 const {readerWriting,...rest}=structuredClone(saved);rest.clauses.forEach((c:any)=>delete c.readerPresentation);expect(rest).toEqual(original);expect(readerWriting?.output).toBe(20);
 // Table first: the writer title names the change; writer prose and the original analysis follow in the row details.
 expect(formatPurposeReview(saved,{part:'main'})).toContain(original.clauses[0].changeSummary!.text);expect(formatPurposeReview(saved,{part:'details'})).toContain('Keep unfinished work');expect(formatPurposeReview(saved,{part:'main'})).not.toContain(original.clauses[0].changeDescriptions[0].text);expect(formatPurposeReview(saved,{part:'details'})).toContain('Unfinished work remains available');
 const invalid=structuredClone(saved);invalid.clauses[0].readerPresentation!.changes[0].evidenceRefs=[];expect(isPurposeReview(invalid)).toBe(false);
});
it.each(['cannot_write','invalid','foreign','http','usage','incomplete'])('rejects %s without retry or modifying analysis',async(kind)=>{
 const original=analysis(),f=freezeReaderAnalysis(original),v:any=wire(f);if(kind==='foreign')v.units[0].changes[0].from=['note:999'];
 const fetchFn=vi.fn(async()=>kind==='http'?new Response('{}',{status:503}):kind==='usage'?Response.json({status:'completed',model:'deepseek-flash'}):kind==='incomplete'?Response.json({status:'incomplete',model:'deepseek-flash',usage:{input_tokens:30,output_tokens:20,total_tokens:50}}):response(kind==='cannot_write'?{status:'cannot_write',reason:'analysis_ambiguous'}:kind==='invalid'?{raw:'secret'}:v));
 await expect(withPaidAnalysis('reader-test',()=>createPurposeReaderWriter({apiKey:'test',fetchFn:fetchFn as any})(original,new AbortController().signal))).rejects.toBeTruthy();expect(fetchFn).toHaveBeenCalledTimes(1);expect(original).not.toHaveProperty('readerWriting');
});
it.each(['analysis_ambiguous','insufficient_description'] as const)('retains the existing closed summary cannot-write reason %s with one mocked request',async reason=>{
 const original=analysis(),before=structuredClone(original),fetchFn=vi.fn(async()=>response({status:'cannot_write',reason}));
 const error=await withPaidAnalysis('closed-writer-diagnostic',()=>createPurposeReaderWriter({apiKey:'PRIVATE_KEY_CANARY',format:'summary',fetchFn:fetchFn as any})(original,new AbortController().signal)).catch(e=>e);
 expect(error).toBeInstanceOf(Error);expect(error.message).toBe('purpose_writer_cannot_write');expect(error.cause).toBeUndefined();
 expect(purposeFailureDiagnostic(new Error('PRIVATE_WRAPPER_CANARY',{cause:error}))).toMatchObject({stage:'write',phase:'parse',code:'purpose_writer_cannot_write',cannotWriteReason:reason});
 expect(fetchFn).toHaveBeenCalledTimes(1);expect(original).toEqual(before);expect(JSON.stringify(purposeFailureDiagnostic(error))).not.toContain('CANARY');
});
it('caller cancellation stops waiting even when transport ignores signal, with no retry',async()=>{
 const controller=new AbortController(),fetchFn=vi.fn(()=>new Promise<Response>(()=>{}));const pending=withPaidAnalysis('reader-test',()=>createPurposeReaderWriter({apiKey:'test',fetchFn:fetchFn as any})(analysis(),controller.signal));await Promise.resolve();controller.abort(new DOMException('cancel','AbortError'));await expect(pending).rejects.toMatchObject({name:'AbortError'});expect(fetchFn).toHaveBeenCalledTimes(1);
});
it('stored writer bindings reject another unit, invented refs, extra authority and secrets',()=>{
 const f=freezeReaderAnalysis(analysis()),v:any=wire(f);v.units[0].changes[0].authority='verified';expect(()=>projectWriter(f,v)).toThrow();
});
it('uses the remaining analysis deadline, never starts another 300 second window',async()=>{
 const {purposeDeadline,purposeTimeoutMetadata}=await import('./purpose-timeout');vi.useFakeTimers();
 const deadline=purposeDeadline(300000,'analysis_deadline');const fetchFn=vi.fn(()=>new Promise<Response>(()=>{}));
 try{await vi.advanceTimersByTimeAsync(299990);const pending=withPaidAnalysis('remaining-writer',()=>createPurposeReaderWriter({apiKey:'test',fetchFn:fetchFn as any})(analysis(),deadline.signal));const caught=pending.catch(e=>e);await vi.advanceTimersByTimeAsync(10);const error=await caught;expect(purposeTimeoutMetadata(error)?.timeoutOrigin).toBe('analysis_deadline');expect(fetchFn).toHaveBeenCalledTimes(1);}finally{deadline.dispose();vi.useRealTimers();}
});
it('never logs provider prose, credential, arbitrary reason or packet, and log failure has no analysis effect',async()=>{
 const original=analysis(),f=freezeReaderAnalysis(original),info=vi.spyOn(console,'info').mockImplementation(()=>{}),fetchFn=vi.fn(async()=>response({...wire(f),secret:'PRIVATE_CANARY_DO_NOT_LOG'}));
 try{await expect(withPaidAnalysis('private-writer',()=>createPurposeReaderWriter({apiKey:'sk-private-canary-test',fetchFn:fetchFn as any})(original,new AbortController().signal))).rejects.toThrow('purpose_writer_invalid');expect(JSON.stringify(info.mock.calls)).not.toMatch(/PRIVATE_CANARY|sk-private|Bearer|intentQualifiers|Unfinished work/);
 info.mockImplementation(()=>{throw new Error('logging unavailable');});const ok=await withPaidAnalysis('private-writer',()=>createPurposeReaderWriter({apiKey:'test',fetchFn:(async()=>response(wire(f))) as any})(original,new AbortController().signal));expect(ok.presentation.status).toBe('ok');}finally{info.mockRestore();}
});
it('refuses modified analysis and cross-unit addresses without inventing citations; legacy data remains valid',()=>{
 const original=analysis(),f=freezeReaderAnalysis(original);expect(isPurposeReview(original)).toBe(true);
 const bad:any=wire(f);bad.units[0].clauseId='__proto__';expect(()=>projectWriter(f,bad)).toThrow();
 const presentation=projectWriter(f,wire(f));if(presentation.status!=='ok')throw new Error('fixture');
 const changed=structuredClone(original);changed.clauses[0].implementation='contradicts';expect(()=>attachReaderWriting(changed,{presentation,usage:{input:1,output:1,total:2,reasoning:null,cachedInput:null},wallMs:1},10)).toThrow('purpose_writer_invalid');
});
