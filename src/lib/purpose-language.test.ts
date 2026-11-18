import {expect,it} from 'vitest';
import {assertPurposeLanguage,PurposeLanguageMismatchError} from './purpose-language';
import {annotatePurposeFailure,logPurposeFailure,purposeFailureDiagnostic} from './purpose-failure';
import {vi} from 'vitest';
import {parsePurposeFinalWire} from './purpose-contract';
it.each(['Ошибка','中文','かな','العربية','हिन्दी','עברית','ภาษาไทย','ქართული'])('rejects a new script in generated prose: %s',text=>{
 expect(()=>assertPurposeLanguage({units:[{purpose:'작업',readerPoints:[{text}]}]},'ko',{title:'Change behavior',evidence:'const value = 1;'})).toThrow(PurposeLanguageMismatchError);
});
it('allows source-attested scripts even when the exact output characters differ',()=>{
 expect(()=>assertPurposeLanguage({text:'Ошибка 中文'},'en',{author:'я',evidence:'字'})).not.toThrow();
});
it('excludes explicit source quotes and matched backtick code while checking ordinary prose',()=>{
 expect(()=>assertPurposeLanguage({changeObservations:[{basis:'source_text',text:'Ошибка'}],text:'Read `中文` and ``かな`x``.\n```\nעברית\n```'},'en',{})).not.toThrow();
 expect(()=>assertPurposeLanguage({text:'Read 中文 outside code.'},'en',{})).toThrow('purpose_language_mismatch');
});
it('keeps ko Latin prose, accents, numbers, common symbols and combining marks allowed',()=>{
 expect(()=>assertPurposeLanguage({purpose:'English identifiers remain allowed',conditions:['é e\u0301 123 + → 😀'],text:'한글 API'},'ko',{})).not.toThrow();
});
it.each(['새 설정을 유지한다(維持).','담당자 王小明에게 결과를 보낸다.','한자 王을 한 글자로 표시한다.'])('preserves contextual Korean Hanja without requiring source-script attestation',text=>{
 expect(()=>assertPurposeLanguage({text},'ko',{})).not.toThrow();
});
it.each([
 ['설명: 同期 処理 更新 完了','han'],
 ['同期処理完了','han'],
 ['새 작업이 同期処理完了했다.','han'],
 ['API로 かな 표시를 바꾼다.','kana'],
 ['API에 “処理を続ける”를 표시한다.','kana'],
 ['API가 `処理を続ける` 값을 표시한다.','kana'],
] as const)('rejects unsupported Korean report prose %s even with a previously attested script', (text,scriptCategory)=>{
 const e=(()=>{try{assertPurposeLanguage({text},'ko',{source:'コンソールログに 変換処理 を表示'});}catch(error){return error;}})();
 expect(e).toBeInstanceOf(PurposeLanguageMismatchError);
 expect(purposeFailureDiagnostic(e)).toMatchObject({languageFailure:{fieldCategory:'text',scriptCategory}});
});
it('preserves exact Korean-context technical literals and existing verified source-text fields',()=>{
 expect(()=>assertPurposeLanguage({text:'API가 `設定と履歴` 값을 읽고 “履歴を残す”를 인용한다.',source:{basis:'source_text',text:'同期処理完了'}},'ko',{
  source:'const 設定と履歴 = "履歴を残す";',
 })).not.toThrow();
});
it.each([
 ['「処理を続けます。」','処理を続けます。','kana'],
 ['“同期処理完全修正”','同期処理完全修正','han'],
 ['`処理を続けます。`','処理を続けます。','kana'],
 ['`API(設定)を更新しました。`','API(設定)を更新しました。','kana'],
] as const)('requires Korean framing for the standalone marked prose %s', (text,source,scriptCategory)=>{
 const e=(()=>{try{assertPurposeLanguage({purpose:text},'ko',{description:source});}catch(error){return error;}})();
 expect(purposeFailureDiagnostic(e)).toMatchObject({code:'purpose_language_mismatch',languageFailure:{fieldCategory:'purpose',scriptCategory}});
});
it('preserves Korean-framed source sentences and standalone technical literals',()=>{
 expect(()=>assertPurposeLanguage({
  purpose:'원문 안내 “処理を続けます。”를 보존한다.',
  conditions:['`SETTING = "設定と履歴"`','“設定値”','`config.設定値`','`NOTICE = "処理を続けます。"`'],
 },'ko',{source:'処理を続けます。 SETTING = "設定と履歴"; config.設定値 = 1; NOTICE = "処理を続けます。";'})).not.toThrow();
});
it('en rejects unattested Hangul but allows it when supplied by the actual input',()=>{
 expect(()=>assertPurposeLanguage({text:'새 결과'},'en',{})).toThrow('purpose_language_mismatch');
 expect(()=>assertPurposeLanguage({text:'새 결과'},'en',{body:'한글'})).not.toThrow();
});
it('reports a closed typed reason without retaining the offending prose',()=>{
 try{assertPurposeLanguage({text:'Ошибка'},'ko',{});throw Error('expected_mismatch');}catch(e){expect(purposeFailureDiagnostic(e).code).toBe('purpose_language_mismatch');expect(JSON.stringify(e)).not.toContain('Ошибка');}
});
it.each([
 ['text','Ошибка','cyrillic'],['title','中文','han'],['purpose','かな','kana'],
 ['expectedObservable','العربية','arabic'],['conditions','한글','hangul'],
 ['exceptions','עברית','other_known'],['ambiguities','\u0378','unclassified'],['openQuestions','カナ','kana']
] as const)('keeps only the %s field category and a closed script category through wrapping', (field,text,scriptCategory)=>{
 const warn=vi.spyOn(console,'warn').mockImplementation(()=>{});
 try {
  let original:unknown;
  try{assertPurposeLanguage({PRIVATE_PATH_CANARY:[{[field]:['PRIVATE_TEXT_CANARY '+text]}]},'en',{});}catch(error){original=error;}
  expect(original).toBeInstanceOf(PurposeLanguageMismatchError);
  expect((original as Error).message).toBe('purpose_language_mismatch');
  expect((original as Error).cause).toBeUndefined();
  annotatePurposeFailure(original,{stage:'assess',phase:'parse',providerHTTPStatus:200});
  const wrapped=new Error('PRIVATE_WRAPPER_CANARY',{cause:original});
  expect(wrapped.cause).toBe(original);
  expect(purposeFailureDiagnostic(wrapped)).toMatchObject({stage:'assess',phase:'parse',code:'purpose_language_mismatch',providerHTTPStatus:200,languageFailure:{fieldCategory:field,scriptCategory}});
  logPurposeFailure(wrapped);expect(JSON.stringify(warn.mock.calls)).not.toContain('CANARY');
  expect(JSON.stringify(purposeFailureDiagnostic(wrapped))).not.toContain(text);
  expect(()=>assertPurposeLanguage({[field]:text},'en',{input:text})).not.toThrow();
 }finally{warn.mockRestore();}
});
it('validates final JSON before language inspection and rejects before wire projection',()=>{
 const validate=(v:unknown)=>assertPurposeLanguage(v,'en',{});
 expect(()=>parsePurposeFinalWire({clauses:'invalid'},validate)).toThrow('purpose_final_wire_schema');
 const wire={clauses:[{clauseId:'pc_fixture',implementation:'supports',evidenceRefs:['pe_fixture'],counterEvidenceRefs:[],changeObservations:[{basis:'model_interpretation',text:'Ошибка',evidenceRefs:['pe_fixture']}],testObservations:[]}]};
 expect(()=>parsePurposeFinalWire(wire,validate)).toThrow('purpose_language_mismatch');
});
it.each(['legacy','explore_final_v1'] as const)('checks an injected %s provider before purpose compilation without a second call',async flow=>{
 const {assessPurpose}=await import('./purpose-assessment'),{buildPurposeSources}=await import('./purpose-spec'),{generateVerificationReportV2FromInput}=await import('./verifier');
 const input:any={title:'Preserve pending work',description:'Retain queued work.',taskText:'',url:'https://github.com/acme/queue/pull/1',repositoryPrivate:false,changedFiles:[],checks:[],logs:[],sourceProvenance:{version:1,origin:'github_snapshot',headSha:'a'.repeat(40),baseSha:'b'.repeat(40),evidenceCapturedAt:'2026-11-10T00:00:00Z',inputFingerprint:{version:1,algorithm:'sha256',value:'c'.repeat(64),coverage:'github_metadata'}}};
 const sources=buildPurposeSources(input);let calls=0;
 const provider=async()=>{calls++;const proposal={goals:[{sourceRefs:[sources.spans[0].id],clauses:[{sourceRefs:[sources.spans[0].id],expectedObservable:'Ошибка',conditions:[],exceptions:[],obligation:'required',evidenceNeed:'behavioral'}]}],contextRefs:sources.spans.slice(1).map(s=>s.id),unprocessedSourceRefs:[],ambiguities:[]};return flow==='legacy'?proposal:{goals:proposal.goals.map(g=>({clauses:g.clauses})),ambiguities:[]};};
 const backend={manifest:async(_side:unknown,revision:string)=>({repository:'acme/queue',revision,treeSha:'d'.repeat(40),complete:true,entries:[]}),readBlob:async()=>{throw Error('unexpected_source_read');}};
 await expect(assessPurpose(input,generateVerificationReportV2FromInput(input),{mode:'advisory',provider,readCurrentInput:async()=>input,reportLanguage:'en',...(flow==='explore_final_v1'?{flow,localization:{mode:'ai' as const,backend}}:{})})).rejects.toThrow('purpose_language_mismatch');
 expect(calls).toBe(1);
});
