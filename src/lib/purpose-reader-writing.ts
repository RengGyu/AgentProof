import {ANTHROPIC_COUNT_URL,ANTHROPIC_MESSAGES_URL,CLAUDE_WRITER_PROFILE,collapseAnthropicRowAlternatives,anthropicBodies,anthropicHeaders,anthropicResponseMetadata,anthropicResponseText,closedAnthropicFailure,isClaudeModel,readAnthropicCount,readAnthropicUsage,type ClaudeModel} from './anthropic-purpose-wire';
import {normalizePurposeGeneratedProse} from './purpose-generated-prose';
import {assertPurposeLanguage} from './purpose-language';
/** Shared reader-only writing. Original analysis and source authority stay server-owned. */
import {createHash} from 'node:crypto';
import {prepareChangeFacts,projectChangeFacts,type ChangeFactsContext} from './purpose-change-facts';
import {contract,object,array,str,strings,enumeration} from './purpose-schema';
import {isPurposeReview,safePurposeReviewText} from './purpose-summary';
import {containsSecretPattern} from './redact';
import Ajv from 'ajv';
import {purposeResponseText,boundedPurposeJson,purposeWireSchema,LUNA_PURPOSE_PROFILE} from './purpose-provider';
import {readDeepSeekUsage,DEEPSEEK_PURPOSE_PROFILE} from './purpose-provider-deepseek';
import type {PurposeReview} from './purpose-contract';
import {paidPurposeGeneration} from './purpose-generation';
import {untilSourceAbort} from './purpose-timeout';
import {assertPaidAnalysisScope,PaidBudgetError} from './paid-budget';
import {annotatePurposeFailure,annotatePurposeValidationFailure,closedProviderResponseMetadata,closedProviderFailure,type PurposeFailurePhase} from './purpose-failure';
import type {LocateTimingAnchor} from './purpose-locate-timing';
const hash=(v:unknown)=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
function frozen<T>(value:T):Readonly<T>{if(value&&typeof value==='object'){Object.values(value).forEach(frozen);Object.freeze(value);}return value;}
type Block={text:string;from:string[]};
type Presentation={title:Block|null;changes:Block[];essentials:Block[]};
type CitedBlock=Block&{evidenceRefs:string[]};
type ReaderUnit={sourceAssessment?:import('./purpose-source-assessment').PurposeSourceAssessment;clauseId:string;purpose:string;implementation:string;intentQualifiers:{purpose:string;conditions:string[];exceptions:string[]}[];statements:{address:string;text:string;explains?:string[]}[]};
export function freezeReaderAnalysis(value:PurposeReview){
 if(!isPurposeReview(value))throw new Error('comparison_analysis_invalid');
 const analysis=frozen(structuredClone(value)),tables:Record<string,Record<string,string[]>>={},units:ReaderUnit[]=[];
 for(const c of analysis.clauses){
  if(!c.changeDescriptions.length&&!c.testDescriptions.length)continue;
  const table:Record<string,string[]>={},statements:ReaderUnit['statements']=[];
  // Preserve only explicit stored note-to-point edges; never infer a relation from prose or paths.
  const add=(prefix:string,items:{text:string;evidenceRefs:string[];explainsPointIndexes?:number[]}[])=>items.forEach((d,i)=>{const address=prefix+':'+i;statements.push({address,text:d.text,...(prefix==='note'&&d.explainsPointIndexes?{explains:d.explainsPointIndexes.map(index=>'change:'+index)}:{})});table[address]=[...d.evidenceRefs];});
  add('change',c.changeDescriptions);add('test',c.testDescriptions);add('note',c.evidenceNotes??[]);add('scope',c.scopeNotes??[]);add('summary',c.changeSummary?[c.changeSummary]:[]);
  tables[c.clauseId]=table;
  units.push({...(c.sourceAssessment?{sourceAssessment:structuredClone(c.sourceAssessment)}:{}),clauseId:c.clauseId,purpose:c.purpose,implementation:c.implementation,intentQualifiers:structuredClone(c.intentMembers??[{purpose:c.purpose,conditions:c.conditions??[],exceptions:c.exceptions??[]}]),statements});
 }
 return frozen({analysis,hash:hash(analysis),tables,view:{locale:analysis.locale??'en',units}});
}
type FrozenAnalysis=ReturnType<typeof freezeReaderAnalysis>;
const blockSchema=object({text:str,from:{...strings(32),minItems:1}});
export const presentationSchema=object({title:{anyOf:[blockSchema,{type:'null'}]},changes:array(blockSchema,8),essentials:array(blockSchema,8)});
const writerSchema={anyOf:[object({status:enumeration('ok'),units:array(object({clauseId:str,...presentationSchema.properties}),32)}),object({status:enumeration('cannot_write'),reason:enumeration('analysis_ambiguous','insufficient_description')})]};
type WriterWire={status:'ok';units:({clauseId:string}&Presentation)[]}|{status:'cannot_write';reason:'analysis_ambiguous'|'insufficient_description'};
const validWriter=contract<WriterWire>(writerSchema);
export function projectWriter(f:FrozenAnalysis,value:unknown){
 value=normalizePurposeGeneratedProse(value,'writerUnits');
 const invalid=()=>new Error('comparison_writer_invalid');
 if(!validWriter(value))throw invalid();
 if(value.status==='cannot_write')return {status:value.status,reason:value.reason,analysisHash:f.hash} as const;
 if(value.units.length!==f.view.units.length||new Set(value.units.map(u=>u.clauseId)).size!==value.units.length)throw invalid();
 const units=value.units.map(u=>{
  const table=Object.hasOwn(f.tables,u.clauseId)?f.tables[u.clauseId]:undefined;if(!table||!u.changes.length&&!u.essentials.length)throw invalid();
  const bind=(b:Block):CitedBlock=>{
   if(!safePurposeReviewText(b.text)||b.from.some(a=>!Object.hasOwn(table,a)))throw invalid();
   return {text:b.text,from:[...b.from],evidenceRefs:[...new Set(b.from.flatMap(a=>table[a]))]};
  };
  return {clauseId:u.clauseId,title:u.title?bind(u.title):null,changes:u.changes.map(bind),essentials:u.essentials.map(bind)};
 });
 // Structural provenance is not a semantic preservation test. Keep original analysis beside the prose.
 return {status:'ok',analysisHash:f.hash,units,semanticVerification:'human_review_required'} as const;
}

// Per-purpose rows: one row per supplied unit. The model separates the core result, what limits it, and supporting detail;
// the stored row keeps result as change and conditions before details as notes. 2+1 fits the stored limit of three notes.
const rowBlockSchema=object({text:str,from:{...strings(32),minItems:1}});
const rowsWriterSchema={anyOf:[object({status:enumeration('ok'),rows:array(object({clauseId:str,result:rowBlockSchema,conditions:array(rowBlockSchema,2),details:array(rowBlockSchema,1)}),32)}),object({status:enumeration('cannot_write'),reason:enumeration('analysis_ambiguous','insufficient_description')})]};
type RowsWire={status:'ok';rows:{clauseId:string;result:Block;conditions:Block[];details:Block[]}[]}|{status:'cannot_write';reason:'analysis_ambiguous'|'insufficient_description'};
const validRows=contract<RowsWire>(rowsWriterSchema);
// Same schema, compiled separately only to name the first failing keyword/field for the harness.
const rowsShape=new Ajv({allErrors:false}).compile(rowsWriterSchema);
const validStoredRows=contract<{rows:StoredRow[]}>(object({rows:array(object({clauseId:str,change:rowBlockSchema,notes:array(rowBlockSchema,3)}),32)}));
type StoredRow={clauseId:string;change:Block;notes:Block[]};
const resultAddress=(address:string)=>/^(change|test):/.test(address),supportAddress=(address:string)=>!address.startsWith('summary:');
/** A repeated address inside one sentence's from carries no meaning (refs are a set); collapse it before validation. Nothing else is altered. */
function dedupeRowAddresses(value:unknown):{value:unknown;duplicates:number}{
 const v=value as any;if(!v||v.status!=='ok'||!Array.isArray(v.rows))return {value,duplicates:0};
 let duplicates=0;const once=(b:any)=>b&&Array.isArray(b.from)?(()=>{const from=[...new Set(b.from)];duplicates+=b.from.length-from.length;return {...b,from};})():b;
 return {value:{...v,rows:v.rows.map((r:any)=>r&&typeof r==='object'?{...r,result:once(r.result),...(Array.isArray(r.conditions)?{conditions:r.conditions.map(once)}:{}),...(Array.isArray(r.details)?{details:r.details.map(once)}:{})}:r)},duplicates};
}
/** Claude's JSON outputs cannot carry maxItems, so the model never sees the per-row note limits. Keep the first-listed conditions (2) and details (1) of each row; anything else is validated unchanged. */
function trimRowNotes(value:unknown):{value:unknown;conditions:number;details:number}{
 const rows=(value as any)?.result?.rows;if(!Array.isArray(rows))return {value,conditions:0,details:0};
 let conditions=0,details=0;
 const next=rows.map((r:any)=>{
  if(!r||typeof r!=='object')return r;const out={...r};
  if(Array.isArray(r.conditions)&&r.conditions.length>2){conditions+=r.conditions.length-2;out.conditions=r.conditions.slice(0,2);}
  if(Array.isArray(r.details)&&r.details.length>1){details+=r.details.length-1;out.details=r.details.slice(0,1);}
  return out;
 });
 return {value:{...(value as object),result:{...(value as any).result,rows:next}},conditions,details};
}
function bindRows(f:FrozenAnalysis,rows:StoredRow[],invalid:(reason:SummaryRejection['reason'])=>Error){
 // No new or missing purpose: the rows are the supplied units, each once.
 if(rows.length!==f.view.units.length||new Set(rows.map(r=>r.clauseId)).size!==rows.length||rows.some(r=>!Object.hasOwn(f.tables,r.clauseId)))throw invalid('row_coverage');
 return f.view.units.map(u=>{const r=rows.find(x=>x.clauseId===u.clauseId)!,table=f.tables[u.clauseId];
  const bind=(b:Block):CitedBlock=>{
   if(!safePurposeReviewText(b.text))throw invalid('unsafe_text');
   if(b.from.some(a=>!Object.hasOwn(table,a)))throw invalid('unknown_pair');
   return {text:b.text,from:[...b.from],evidenceRefs:[...new Set(b.from.flatMap(a=>table[a]))]};
  };
  return {clauseId:u.clauseId,change:bind(r.change),notes:r.notes.map(bind)};
 });
}
export function projectRowsWriter(f:FrozenAnalysis,raw:unknown){
 raw=normalizePurposeGeneratedProse(raw,'writerRows');
 const {value,duplicates}=dedupeRowAddresses(raw);
 const invalid=(reason:SummaryRejection['reason'],detail:Partial<SummaryRejection>={})=>rejected('comparison_writer_invalid',{reason,...detail},value);
 if(!validRows(value)){
  rowsShape(value);const e=rowsShape.errors?.[0],field=(e?.dataPath??'').split(/[.[\]'"]/).filter((p:string)=>p&&!/^[0-9]+$/.test(p)).pop()??'';
  const detail={...(e&&SCHEMA_KEYWORDS.has(e.keyword)?{keyword:e.keyword}:{}),...(SCHEMA_FIELDS.has(field)?{field}:{})};
  throw detail.keyword||!containsSecretPattern(JSON.stringify(value)??'')?invalid('schema',detail):invalid('secret_pattern');
 }
 if(value.status==='cannot_write')return {status:value.status,reason:value.reason,analysisHash:f.hash} as const;
 // A result rests on what changed; conditions and details may also rest on notes and scope, never on the title.
 if(value.rows.some(r=>!r.result.from.every(resultAddress)||![...r.conditions,...r.details].every(b=>b.from.every(supportAddress))))throw invalid('unknown_pair');
 const rows=bindRows(f,value.rows.map(r=>({clauseId:r.clauseId,change:r.result,notes:[...r.conditions,...r.details]})),reason=>invalid(reason));
 return {status:'ok',analysisHash:f.hash,rows,normalized:{duplicateAddresses:duplicates},semanticVerification:'human_review_required'} as const;
}

/** Closed rejection reason kept beside a writer error for experiment harnesses only: an enum plus counts, never output text. */
export type SummaryRejection={reason:'size'|'json'|'schema'|'secret_pattern'|'unsafe_text'|'duplicate_from'|'unknown_pair'|'row_coverage'|'cannot_write';keyword?:string;field?:string;cannotWrite?:'analysis_ambiguous'|'insufficient_description';blocks?:number;rows?:number;maxTextChars?:number};
const SCHEMA_KEYWORDS=new Set(['required','additionalProperties','enum','type','minItems','maxItems','minLength','maxLength','uniqueItems','anyOf']),SCHEMA_FIELDS=new Set(['status','summary','rows','result','conditions','details','text','from','clauseId','address','reason']);
const rejections=new WeakMap<Error,SummaryRejection>();
const claudeInvalid=new WeakSet<object>();
/** E85: a Claude writer answer that failed local validation for a model-output reason (never refusals, HTTP, budget or deadline errors); only these are replayed once. */
export function claudeWriterReplayRejection(error:unknown):SummaryRejection|undefined{
 const r=readerWriterRejection(error);
 return error instanceof Error&&claudeInvalid.has(error)&&error.message==='purpose_writer_invalid'&&r&&['schema','row_coverage','unknown_pair','duplicate_from','json','size'].includes(r.reason)?r:undefined;
}
export function readerWriterRejection(error:unknown):SummaryRejection|undefined{return error instanceof Error?rejections.get(error):undefined;}
function rejected(code:string,rejection:SummaryRejection,value?:unknown){
 const summary=(value as any)?.summary,rows=(value as any)?.rows;
 const blocks:any[]=Array.isArray(summary)?summary:Array.isArray(rows)?rows.flatMap((r:any)=>[r?.result,...(Array.isArray(r?.conditions)?r.conditions:[]),...(Array.isArray(r?.details)?r.details:[])]):[];
 const texts=blocks.map((b:any)=>b?.text).filter((t:unknown)=>typeof t==='string') as string[];
 const error=new Error(code);rejections.set(error,{...rejection,...(Array.isArray(summary)?{blocks:summary.length}:{}),...(Array.isArray(rows)?{rows:rows.length}:{}),...(texts.length?{maxTextChars:Math.max(...texts.map(t=>t.length))}:{})});
 if(rejection.reason==='cannot_write')annotatePurposeValidationFailure(error,{cannotWriteReason:rejection.cannotWrite});
 return error;
}
// Report-level summary: one list for the whole PR; each block names the original (clauseId, address) statements it rests on.
const summaryFromSchema=object({clauseId:str,address:str});
const summaryWriterSchema={anyOf:[object({status:enumeration('ok'),summary:{...array(object({text:str,from:{...array(summaryFromSchema,32),minItems:1}}),12),minItems:1}}),object({status:enumeration('cannot_write'),reason:enumeration('analysis_ambiguous','insufficient_description')})]};
type SummaryWire={status:'ok';summary:{text:string;from:{clauseId:string;address:string}[]}[]}|{status:'cannot_write';reason:'analysis_ambiguous'|'insufficient_description'};
const validSummary=contract<SummaryWire>(summaryWriterSchema);
// Same schema, compiled separately only to name the first failing keyword/field for the harness.
const summaryShape=new Ajv({allErrors:false}).compile(summaryWriterSchema);
function schemaDetail(value:unknown):Pick<SummaryRejection,'keyword'|'field'>{
 if(summaryShape(value))return {};const e=summaryShape.errors?.[0],field=(e?.dataPath??'').split(/[.[\]'"]/).filter((p:string)=>p&&!/^[0-9]+$/.test(p)).pop()??'';
 return {...(e&&SCHEMA_KEYWORDS.has(e.keyword)?{keyword:e.keyword}:{}),...(SCHEMA_FIELDS.has(field)?{field}:{})};
}
export function projectSummaryWriter(f:FrozenAnalysis,value:unknown){
 value=normalizePurposeGeneratedProse(value,'writerSummary');
 const invalid=(reason:SummaryRejection['reason'],detail:Partial<SummaryRejection>={})=>rejected('comparison_writer_invalid',{reason,...detail},value);
 if(!validSummary(value)){const detail=schemaDetail(value);throw detail.keyword||!containsSecretPattern(JSON.stringify(value)??'')?invalid('schema',detail):invalid('secret_pattern');}
 if(value.status==='cannot_write')return {status:value.status,reason:value.reason,analysisHash:f.hash} as const;
 // Units may be combined or omitted; every cited address must exist in its own unit, once per block.
 const blocks=value.summary.map(b=>{
  const keys=b.from.map(a=>JSON.stringify([a.clauseId,a.address]));
  if(!safePurposeReviewText(b.text))throw invalid('unsafe_text');
  if(new Set(keys).size!==keys.length)throw invalid('duplicate_from');
  if(b.from.some(a=>!Object.hasOwn(f.tables,a.clauseId)||!Object.hasOwn(f.tables[a.clauseId],a.address)))throw invalid('unknown_pair');
  return {text:b.text,from:b.from.map(a=>({clauseId:a.clauseId,address:a.address})),evidenceRefs:[...new Set(b.from.flatMap(a=>f.tables[a.clauseId][a.address]))]};
 });
 return {status:'ok',analysisHash:f.hash,blocks,semanticVerification:'human_review_required'} as const;
}
// Example input/output for a different PR; the model is told to copy no IDs, wording or topic from it.
const summaryExample={
 ko:'예시(다른 PR이며 ID·문장·주제를 복사하지 마세요). 입력 units: [{"clauseId":"pc_example_a","purpose":"반복 로그인 시도 제한","implementation":"supports","statements":[{"address":"change:0","text":"같은 IP의 로그인 요청이 1분에 5회를 넘으면 비밀번호 확인 전에 429를 반환합니다."},{"address":"note:0","text":"limiter.ts가 IP별 카운터를 두고 60초마다 초기화합니다.","explains":["change:0"]},{"address":"test:0","text":"테스트는 요청 6회를 보내 6번째가 429인지 확인합니다."}]},{"clauseId":"pc_example_b","purpose":"로그인 지연 감소","implementation":"unknown","statements":[{"address":"change:0","text":"선택된 소스에 벤치마크나 시간 측정이 없습니다."}]}] 출력: {"status":"ok","summary":[{"text":"같은 IP에서 1분 안에 6번째 로그인 시도부터는 비밀번호 확인 전에 429를 받습니다.","from":[{"clauseId":"pc_example_a","address":"change:0"},{"clauseId":"pc_example_a","address":"test:0"}]},{"text":"주장한 지연 감소는 확인되지 않았습니다.","from":[{"clauseId":"pc_example_b","address":"change:0"}]}]}',
 en:'Example (a different PR; copy no IDs, wording or topic). Input units: [{"clauseId":"pc_example_a","purpose":"Limit repeated login attempts","implementation":"supports","statements":[{"address":"change:0","text":"Login requests over 5 per minute from one IP return 429 before the password check."},{"address":"note:0","text":"limiter.ts keeps a counter per IP and resets it every 60 seconds.","explains":["change:0"]},{"address":"test:0","text":"The test sends six requests and asserts the sixth returns 429."}]},{"clauseId":"pc_example_b","purpose":"Reduce login latency","implementation":"unknown","statements":[{"address":"change:0","text":"The selected source has no benchmark or timing data."}]}] Output: {"status":"ok","summary":[{"text":"From the sixth login attempt within a minute, the same IP gets 429 before the password check.","from":[{"clauseId":"pc_example_a","address":"change:0"},{"clauseId":"pc_example_a","address":"test:0"}]},{"text":"The claimed latency improvement is not shown.","from":[{"clauseId":"pc_example_b","address":"change:0"}]}]}'
};
/** Summary task only: short change sentences for the top of the report; the analysis, purposes and verdicts stay in the details. */
export const summaryInstructions={
 ko:'이 PR 보고서 맨 위에 둘 짧은 변경 요약을 쓰세요. 이 PR로 새로 바뀌는 결과와 그 밖의 중요한 독립 변경을 평이한 문장으로 씁니다. 새로 달라진 동작과 결과를 빠르게 이해할 수 있는 짧은 문장으로 쓰고, 같은 결과의 반복은 합치세요. 그대로 유지되는 동작은 변경이 아니므로 상세에 맡기고, 바뀌었다고 오해할 수 있을 때만 짧은 구절로 덧붙이세요. 조건에 따라 새 결과가 다를 때만 문장을 나누고, 문장을 참으로 만드는 조건·예외·부정은 빼거나 한 문장에 몰지 마세요. summary 항목 하나는 한 문장입니다. 단위는 자유롭게 합치고 배경은 빼세요. 목적·판정·분석을 소개하지 말고, 테스트·파일·소스 메타데이터를 나열하지 마세요. 처리 순서와 내부 변수·오류 이름은 상세에 두고, 바뀐 공개 계약을 식별하는 데 필요한 이름·값은 본문에 남기세요. 목적별 분석·판정·근거 위치는 아래 상세에 그대로 나옵니다. 확인되지 않은 점·반대 근거·예외는 요약한 변경이나 요청된 결과의 의미를 바꿀 때만 별도의 짧은 문장으로 쓰고, 근거·환경·검토 범위의 일반적인 한계는 반복하지 마세요. 각 주장은 from에 연결한 문장이 뒷받침해야 합니다. 그 문장이 보여 주는 직접적인 결과는 평이한 말로 쓸 수 있지만, 보여 주지 않는 것은 쓰지 마세요. purpose·intentQualifiers와 summary:* 제목은 무엇을 요청했는지 알려 주므로 뒷받침된 효과 중 무엇이 중요한지 고르는 데만 쓰고, 그것만으로 조건이나 효과의 근거로 삼지 마세요. change:*는 무엇이 바뀌었는지이고, note:*·test:*·scope:*는 그것을 뒷받침하므로 from에 연결할 수는 있지만 다시 풀어 쓰지 않습니다. 코드를 다시 분석하거나 새 사실을 추가하지 말고, 정적 테스트를 실행 결과로 쓰지 마세요. from에는 각 문장을 뒷받침하는 clauseId와 address 쌍을 넣으세요. 정확한 근거는 from이 담으므로 문장에서 풀어 설명하지 않습니다. 중요한 의미가 모호해 충실히 쓸 수 없을 때만 cannot_write를 반환하세요. 제공된 schema에 맞는 JSON 객체 하나만 Markdown이나 설명 없이 반환하세요. 한국어로 쓰세요.',
 en:'Write the short change summary at the top of this PR report: what this PR newly changes, plus any other important independent change, in plain sentences. Write short, scannable sentences about what is new: behavior or results that now differ from before; combine repeated descriptions of the same result. Behavior that stays the same is not a change: leave it to the details unless a reader would otherwise think it changed, and then use a short clause. Split sentences only for new outcomes that differ by condition, and do not omit or crowd the condition, exception or negation that makes a sentence true. Each summary item is one sentence. Combine units freely and leave out background. Do not introduce purposes, verdicts or the analysis, and do not list tests, files or source metadata. Leave processing steps and internal variable or error names in the details; keep names and values needed to identify the changed public contract; the per-purpose analysis, verdicts and reference locations appear in the details below. State an unknown, contradiction or exception in its own short sentence only when it changes the meaning of a summarized change or of a requested outcome; do not repeat general limits of the evidence, setup or review. Each claim must be supported by the statements cited in from: you may state their direct consequences in plain words, but not what they do not show. purpose, intentQualifiers and the summary:* title show what was asked; use them to choose which supported effect matters, never on their own as evidence for a condition or effect. change:* says what changed; note:*, test:* and scope:* support it and may be cited in from, but are not restated. Do not reanalyze code or add facts; static tests are not execution results. from holds the clauseId and address pairs supporting each sentence; exact proof belongs in from, not in the prose. Return cannot_write only if material ambiguity prevents a faithful summary. Return exactly one JSON object using the supplied schema, without Markdown or commentary. Write in English.'
};
/** Per-purpose row task: concrete change and the notes needed to read it, for each supplied purpose only. */
export const rowsInstructions={
 ko:"이 PR을 처음 보는 개발자가 요청에 대한 실제 수정 결과를 이해하도록 unit마다 입력 순서대로 한 행을 쓰세요. purpose와 intentQualifiers는 작성자의 요청이지 구현 근거가 아닙니다. 목적·판정은 고정이며 다시 쓰거나 바꾸지 마세요.\nresult: 대상과 달라진 결과를 먼저 제시하세요. 같은 결과의 반복은 합치고 별개의 핵심 결과를 보존하세요. result만 읽어도 잘못 이해하지 않도록 빠지면 거짓이 되는 조건·부정·수치를 함께 남기고, 미확인이나 반대 근거를 확인된 효과로 쓰지 마세요. 구현 절차·입증 과정·배경을 다시 설명하지 마세요. 테스트·문서·타입·유지 동작 자체가 요청된 변경이면 그것이 핵심 결과입니다.\nconditions: 적용 범위나 판단을 바꾸는 보충 조건·예외·실제 반대 근거만 중요한 순서로 쓰세요. 인용 자료가 보여 주는 한정만 쓰고, 다른 라이브러리·환경의 동작을 추측하지 마세요. details: 이해에 꼭 필요한 나머지 설명만 쓰세요. 두 필드 모두 필요한 내용이 없으면 []로 두고, result나 서로의 내용을 반복하지 마세요. 일반 주의 문구와 테스트 절차는 넣지 마세요.\n필요한 이름·값을 보존한 자연스러운 변경 기록 문구로 쓰고, 한국어는 '추가·제외·유지·지정' 같은 동작 표현으로 끝내세요. 문서의 설명·정적 테스트·실제 실행을 구분하세요. 고정 목적·판정을 유지하면서 자료에 충실히 쓸 수 없으면 cannot_write를 반환하세요.\n각 from에는 해당 text를 실제 뒷받침하는 주소만 연결하고 result는 change:*나 test:*만 인용하세요. text는 600자 이하 한 줄이고 from 주소는 중복 없이 넣으세요. 제공된 schema에 맞는 JSON 객체 하나만 한국어로 반환하세요.",
 en:"For a developer new to this PR, write one row per unit in input order explaining the actual change in answer to the request. purpose and intentQualifiers are the author's requests, not implementation evidence. Purposes and verdicts are fixed; do not restate or change them.\nresult: lead with the target and the changed outcome. Combine repeated descriptions of the same result and preserve independent core outcomes. Keep the conditions, negations and values needed for result to be true on its own; do not state unknowns or counterevidence as established effects. Leave out implementation steps, proof walkthroughs and background. When tests, documentation, types or preserved behavior are themselves requested changes, they are core results.\nconditions: only supplementary conditions, exceptions or actual counterevidence that change the scope or judgment, most important first. Use limits shown by the cited material; do not infer behavior of other libraries or environments. details: only remaining explanation necessary for understanding. Leave either list empty when unnecessary, and do not repeat result or content across fields. No general cautions or test procedures.\nUse natural, concise changelog phrases, retaining necessary names and values. Distinguish documentation, static assertions and actual execution. If faithful writing would require changing a fixed purpose or verdict, return cannot_write.\nEach from lists only addresses that support its text; result cites only change:* or test:*. Each text is one line of at most 600 characters; from addresses are unique. Return one JSON object matching the supplied schema, in English."
};
export const editing={
 ko:'원래 분석을 항목마다 다시 쓰지 말고, 처음 읽는 사람이 알아야 할 변화와 결과를 요약하세요. title은 변경의 이름입니다. changes는 독립적으로 중요한 결과별로 쓰되, 같은 결과의 입력 변형과 옵션별 예외는 한 항목에서 비교하세요. 결과를 바꾸는 조건·부정·수치·불확실성·반대 근거는 행동 옆에 남기세요. essentials는 여러 항목에 공통으로 꼭 필요한 전제만 담고, 이미 설명했으면 비우세요. note:*의 explains는 그 설명이 뒷받침하는 change:* 주소입니다. 코드 기구·반환 예·변경 전 비교·테스트 assertion은 기존 상세에 두고 요약에서 다시 풀지 마세요. 단 그것 자체가 요청된 변화이면 핵심입니다. 배경은 오해를 막는 짧은 한정만 쓰세요. 모든 분석 문장을 요약에 하나씩 배정할 필요는 없습니다. 독립 목적을 빼거나 판정을 합치지 마세요. from에는 요약과 필수 예외를 실제로 뒷받침하는 원래 주소들을 연결하세요. 정적 테스트를 실행 결과로 쓰지 마세요.',
 en:"Summarize the changes and results a new reader needs, rather than rewriting each analysis item. title names the change. Write changes by independently important outcome; combine input variants and option-dependent exceptions of the same outcome. Keep any condition, negation, value, uncertainty or counterevidence that changes the result beside that action. Use essentials only for a necessary premise shared by several items; leave it empty if already explained. A note:* item's explains addresses identify the change:* items it supports. Leave mechanisms, return examples, before/after proof and assertion walkthroughs in the existing details instead of narrating them again, unless they are themselves the requested change. Use only a short background qualifier needed to prevent misunderstanding. Not every analysis sentence needs its own summary item. Do not drop independent purposes or merge their verdicts. In from, link the original addresses supporting the summary and its necessary exceptions. Static tests are not execution results."
};
export type ReaderWriterFormat='units'|'summary'|'rows';
/** The already evaluated rows profile; analysis remains on Luna. */
export const TERRA_READER_PROFILE={model:'gpt-6.1-terra',effort:'high',maxInputTokens:64_000,maxOutputTokens:32_768} as const;
type ReaderModel='deepseek-flash'|'gpt-6-luna'|typeof TERRA_READER_PROFILE.model|ClaudeModel;
/** Exact source lines of a selected report reference, read for one request only and never stored. */
export type ReaderSource={id:string;path:string;side:'head'|'base';revision:string;startLine:number;endLine:number;content:string};
/** Source-first rule for grounded rows: statements are a draft; the cited lines decide. */
const sourceRule={
 ko:' suppliedSource는 선택된 근거 위치의 실제 소스 줄이며 각 statement의 evidenceRefs가 그 id입니다. statement는 틀릴 수 있는 초안입니다. from이 연결한 근거 소스를 우선하고, 소스가 뒷받침하지 않는 설명은 바로잡거나 빼세요.',
 en:' suppliedSource holds the actual selected source lines; each statement\'s evidenceRefs are their ids. Statements are a draft and may be wrong. The source lines behind from take priority: correct or drop descriptions they do not support.'
};
/** Only exact selected references: same id, path, side, revision and range, with the full line count. */
function checkedSources(f:FrozenAnalysis,sources:readonly ReaderSource[]):ReaderSource[] {
 const ids=new Set<string>();
 if(sources.length!==f.analysis.references.length)throw new Error('purpose_writer_source_invalid');
 return sources.map(x=>{const r=f.analysis.references.find(r=>r.id===x.id);
  if(!r||ids.has(x.id)||r.path!==x.path||r.side!==x.side||r.revision!==x.revision||r.startLine!==x.startLine||r.endLine!==x.endLine||typeof x.content!=='string'||x.content.split('\n').length!==x.endLine-x.startLine+1)throw new Error('purpose_writer_source_invalid');
  ids.add(x.id);return {id:x.id,path:x.path,side:x.side,revision:x.revision,startLine:x.startLine,endLine:x.endLine,content:x.content};});
}
/** What the rows task reads: no title statement, no empty qualifiers, no execution-scope notices, no SHAs, and short source keys. Server tables keep the real refs. */
function rowsView(f:FrozenAnalysis,sources?:readonly ReaderSource[]){
 const clause=(id:string)=>f.analysis.clauses.find(c=>c.clauseId===id)!;
 const used=new Set(f.view.units.flatMap(u=>[...u.statements.filter(st=>supportAddress(st.address)).flatMap(st=>f.tables[u.clauseId][st.address]),...(u.sourceAssessment?.additionalRequirements??[]).flatMap(r=>r.evidenceRefs),...(clause(u.clauseId).counterEvidenceRefs??[])]));
 const supplied=sources?.filter(x=>used.has(x.id))??[],keys=new Map(supplied.map((x,i)=>[x.id,'s'+(i+1)]));
 const refs=(ids:readonly string[])=>sources?{evidenceRefs:ids.map(id=>keys.get(id)!)}:{};
 const units=f.view.units.map(u=>{
  const intent=u.intentQualifiers.filter(m=>m.purpose!==u.purpose||m.conditions.length||m.exceptions.length).map(m=>({...(m.purpose!==u.purpose?{purpose:m.purpose}:{}),conditions:m.conditions,exceptions:m.exceptions}));
  const requirements=u.sourceAssessment?.additionalRequirements??[],counter=clause(u.clauseId).counterEvidenceRefs??[];
  return {clauseId:u.clauseId,purpose:u.purpose,implementation:u.implementation,...(intent.length?{intentQualifiers:intent}:{}),...(requirements.length?{additionalRequirements:requirements.map(r=>({text:r.text,implementation:r.implementation,...refs(r.evidenceRefs)}))}:{}),...(sources&&counter.length?{counterEvidenceRefs:refs(counter).evidenceRefs}:{}),
   statements:u.statements.filter(st=>supportAddress(st.address)).map(st=>({...st,...refs(f.tables[u.clauseId][st.address])}))};
 });
 const analysis={locale:f.view.locale,units};
 return sources?{draftAnalysis:analysis,suppliedSource:supplied.map(x=>({id:keys.get(x.id)!,path:x.path,side:x.side,startLine:x.startLine,endLine:x.endLine,content:x.content}))}:analysis;
}
export function prepareWriter(f:FrozenAnalysis,signal:AbortSignal,format:ReaderWriterFormat='units',options:{sources?:readonly ReaderSource[];changeFacts?:ChangeFactsContext}={}){
 signal.throwIfAborted();const locale=f.view.locale;
 if(options.sources&&format!=='rows')throw new Error('purpose_writer_source_invalid');
 const sources=options.sources?checkedSources(f,options.sources):undefined;
 const sourceScope=f.view.units.some(u=>u.sourceAssessment)?(locale==='ko'?' 이 보고서는 수집된 소스에 대한 요구 부합도만 설명합니다. sourceAssessment.excludedClaims는 실행·외부 환경 검증의 범위 안내이며 확인 실패나 구현된 사실로 쓰지 마세요. 추가 요구가 미충족이면 전체 요구가 충족됐다고 쓰지 마세요.':' This report assesses only alignment with the collected source. sourceAssessment.excludedClaims are execution/environment scope notices, not failed checks or established behavior. Do not claim all requirements are met when an additional requirement is unresolved or contradicted.'):'';
 const formal=options.changeFacts?(format==='rows'&&sources?prepareChangeFacts(f,sources,options.changeFacts):(()=>{throw new Error('purpose_change_facts_context');})()):undefined;
 const rowsRequirement=f.view.units.some(u=>u.sourceAssessment?.additionalRequirements.length)?(locale==='ko'?' 추가 요구가 미충족이면 전체 요구가 충족됐다고 쓰지 마세요.':' Do not claim all requirements are met when an additional requirement is unresolved or contradicted.'):'';
 const instructions=formal?formal.instructions:format==='rows'?rowsInstructions[locale]+rowsRequirement+(sources?sourceRule[locale]:''):format==='summary'?summaryInstructions[locale]+sourceScope+' '+summaryExample[locale]:(locale==='ko'?'제공된 분석으로 PR을 처음 보는 개발자에게 설명하세요. 목적·판정·근거는 입력에 고정되어 있습니다. 코드를 다시 분석하거나 새 사실·판정을 추가하지 마세요. ':'Explain the supplied analysis to a developer new to this PR. Its purposes and verdicts are fixed; do not reanalyze code or add facts. ')+editing[locale]+(locale==='ko'?' 중요한 의미가 모호해 충실히 작성할 수 없으면 cannot_write를 반환하세요. 설명 언어는 한국어입니다.':' Return cannot_write if material ambiguity prevents a faithful explanation. Write in English.')+' Return exactly one JSON object using the supplied schema, without Markdown or commentary. change:* and test:* are candidate changes to summarize. note:* contains supporting detail for its explains change addresses; it is not an independent behavior. scope:* is context. summary:* is title context, not repeated body text. intentQualifiers are author requirements, not evidence that they were implemented. Only units supplied here are writable.';
 const schema:any=structuredClone(formal?formal.schema:format==='rows'?rowsWriterSchema:format==='summary'?summaryWriterSchema:writerSchema);const ok=schema.anyOf[0];
 if(format==='rows'&&!formal){
  // One row item per supplied unit: its clauseId and only that unit's addresses.
  const block=(addresses:string[])=>object({text:str,from:{type:'array',items:enumeration(...addresses),minItems:1,maxItems:32}});
  if(f.view.units.length){ok.properties.rows.items={anyOf:f.view.units.map(u=>{const all=Object.keys(f.tables[u.clauseId]),support=block(all.filter(supportAddress));return object({clauseId:enumeration(u.clauseId),result:block(all.filter(resultAddress)),conditions:array(support,2),details:array(support,1)});})};ok.properties.rows.minItems=f.view.units.length;ok.properties.rows.maxItems=f.view.units.length;}
  else ok.properties.rows.maxItems=0;
 }else if(format==='summary'){
  // Each from item pairs a supplied unit with one of that unit's own addresses.
  if(f.view.units.length)ok.properties.summary.items.properties.from.items={anyOf:f.view.units.map(u=>object({clauseId:enumeration(u.clauseId),address:enumeration(...Object.keys(f.tables[u.clauseId]))}))};
  else ok.properties.summary.maxItems=0;
 }else if(!formal&&f.view.units.length)ok.properties.units.items.properties.clauseId={enum:f.view.units.map(u=>u.clauseId),type:'string'};
 else if(!formal)ok.properties.units.maxItems=0;
 // Without sources no source content or path is sent. Grounded rows add the selected lines and each statement's source keys.
 const view=formal?formal.view:format==='rows'?rowsView(f,sources):f.view;
 const body={model:DEEPSEEK_PURPOSE_PROFILE.model,input:[{role:'system',content:instructions},{role:'user',content:JSON.stringify(view)}],reasoning:{effort:DEEPSEEK_PURPOSE_PROFILE.effort},text:{format:{type:'json_schema',name:formal?'reader_rows_v1':format==='rows'?'reader_rows_v2':format==='summary'?'reader_summary_v1':'reader_comparison_v1',schema:purposeWireSchema(schema)}},max_output_tokens:DEEPSEEK_PURPOSE_PROFILE.maxOutputTokens,store:false,stream:false};
 return {bodyJson:JSON.stringify(body),schemaJson:JSON.stringify(schema),inputHash:hash(view),promptHash:hash(instructions),schemaHash:hash(schema)};
}

/** Shared OpenAI transport; preserve the existing strict object-root envelope. */
export function prepareLunaReaderRequest(f:FrozenAnalysis,signal:AbortSignal,format:ReaderWriterFormat='summary',options:{sources?:readonly ReaderSource[];model?:'gpt-6-luna'|'gpt-6.1-terra';changeFacts?:ChangeFactsContext}={}) {
 const prepared=prepareWriter(f,signal,format,options),original=JSON.parse(prepared.bodyJson);
 const profile=options.model===TERRA_READER_PROFILE.model?TERRA_READER_PROFILE:LUNA_PURPOSE_PROFILE;
 const schema={type:'object',properties:{result:original.text.format.schema},required:['result'],additionalProperties:false};
 const input=original.input.map((m:{role:string;content:string},i:number)=>({...m,role:i===0?'developer':m.role,content:m.content+(i===0?' Transport only: Put the original response object inside the single result property of the supplied envelope schema.':'')}));
 const common={model:profile.model,input,text:{format:{type:'json_schema',name:original.text.format.name,strict:true,schema},verbosity:'low'},reasoning:{effort:profile.effort}};
 return {schema,countBody:JSON.stringify(common),generationBody:JSON.stringify({...common,max_output_tokens:profile.maxOutputTokens,store:false,service_tier:'default',prompt_cache_options:{mode:'explicit'}})};
}
/** E85 S9: Claude's grammar cannot enforce a row count on an array, so the writer's rows are sent as an object with one required property per clauseId, all sharing one row definition.
 * Only the sent schema changes; local validation keeps the full per-row array schema and row binding. Returns null when the collapsed schema has no single row shape. */
function rowsObjectSchema(schema:any,ids:readonly string[]):any|null{
 const rows=schema?.properties?.result?.anyOf?.[0]?.properties?.rows,item=rows?.items;
 if(!ids.length||rows?.type!=='array'||item?.type!=='object'||!item.properties?.clauseId)return null;
 const {clauseId:_id,...properties}=item.properties,out=structuredClone(schema);
 out.properties.result.anyOf[0].properties.rows={type:'object',properties:Object.fromEntries(ids.map(id=>[id,{$ref:'#/$defs/row'}])),required:[...ids],additionalProperties:false};
 out.$defs={...out.$defs,row:{...item,properties,required:(item.required??[]).filter((k:string)=>k!=='clauseId')}};
 return out;
}
const ROWS_OBJECT_NOTE=' Transport only: result.rows is an object with one entry per supplied clauseId; write every entry.';
/** The object-shaped rows answer back to the array the validation expects, in supplied unit order. An array passes through unchanged. */
function rowsObjectToArray(value:any,ids:readonly string[]):any{
 const rows=value?.result?.rows;if(!rows||typeof rows!=='object'||Array.isArray(rows))return value;
 const entry=(id:string)=>({clauseId:id,...(rows[id]&&typeof rows[id]==='object'?rows[id]:{})});
 const known=ids.filter(id=>Object.hasOwn(rows,id)).map(entry),extra=Object.keys(rows).filter(k=>!ids.includes(k)).map(entry);
 return {...value,result:{...value.result,rows:[...known,...extra]}};
}
/** The same envelope, instructions and input as the GPT writer request, sent to Claude. */
export function prepareClaudeReaderRequest(f:FrozenAnalysis,signal:AbortSignal,format:ReaderWriterFormat='rows',options:{sources?:readonly ReaderSource[];changeFacts?:ChangeFactsContext;model?:ClaudeModel;effort?:'low'|'medium'|'high'}={}) {
 const {model,effort,...rest}=options,shared=prepareLunaReaderRequest(f,signal,format,{...rest,model:TERRA_READER_PROFILE.model}),common=JSON.parse(shared.countBody);
 const collapsed=collapseAnthropicRowAlternatives(common.text.format.schema),asObject=format==='rows'&&!rest.changeFacts?rowsObjectSchema(collapsed,f.view.units.map(u=>u.clauseId)):null;
 const input=asObject?common.input.map((m:{content:string},i:number)=>i===0?{...m,content:m.content+ROWS_OBJECT_NOTE}:m):common.input;
 const bodies=anthropicBodies({model:model??CLAUDE_WRITER_PROFILE.model,effort:effort??CLAUDE_WRITER_PROFILE.effort,input,wireSchema:asObject??collapsed,maxOutputTokens:CLAUDE_WRITER_PROFILE.maxOutputTokens});
 return {rowsAsObject:Boolean(asObject),schema:shared.schema,countBody:bodies.countBody,generationBody:bodies.generateBody};
}

export interface ReaderWritingResult {
 model?:ReaderModel;
 presentation:Extract<ReturnType<typeof projectWriter>|ReturnType<typeof projectSummaryWriter>|ReturnType<typeof projectRowsWriter>,{status:'ok'}>;
 usage:ReturnType<typeof readDeepSeekUsage>;
 wallMs:number;
 /** Claude only: notes beyond the row limits that were dropped before validation. Counts, never text. */
 trimmedNotes?:{conditions:number;details:number};
 effort?:'low'|'medium'|'high';
}
export type PurposeReaderWriter=(review:PurposeReview,signal:AbortSignal,sources?:readonly ReaderSource[])=>Promise<ReaderWritingResult>;
/** Generates reader prose inside the existing analysis scope and absolute deadline. */
export function createPurposeReaderWriter(options:{apiKey:string;fetchFn?:typeof fetch;anchor?:LocateTimingAnchor;format?:ReaderWriterFormat;model?:ReaderModel;effort?:'low'|'medium'|'high';contractConfirmed?:boolean;generationRetry?:boolean;changeFacts?:ChangeFactsContext;authorizePrivate?:(signal?:AbortSignal)=>Promise<boolean>}):PurposeReaderWriter {
 return async(review,signal,suppliedSource)=>{
  const model=options.model??'deepseek-flash',claude=isClaudeModel(model),effort=claude?options.effort??CLAUDE_WRITER_PROFILE.effort:'high' as const,strictGeneration=options.generationRetry&&(model===TERRA_READER_PROFILE.model||claude),started=performance.now();let failureCode:string|undefined;let phase:PurposeFailurePhase='schema',status:number|null=null,usage:ReturnType<typeof readDeepSeekUsage>|undefined,providerResponse:ReturnType<typeof closedProviderResponseMetadata>|undefined;
  let outcome:'ok'|'failed'='failed';
  try{
   assertPaidAnalysisScope();signal.throwIfAborted();if(!options.apiKey.trim())throw new Error('purpose_key_missing');
   if(!['gpt-6-luna','gpt-6.1-terra','deepseek-flash'].includes(model)&&!claude)throw new Error('purpose_model_mismatch');
   if(model!=='deepseek-flash'&&!options.contractConfirmed)throw new Error('purpose_account_contract_unconfirmed');
   const format=options.format??'units',f=freezeReaderAnalysis(review);
   if((model==='gpt-6.1-terra'||claude)&&(format!=='rows'||!suppliedSource?.length))throw new Error('purpose_writer_source_invalid');
   const sourceOptions=format==='rows'&&suppliedSource?{sources:suppliedSource,...(options.changeFacts?{changeFacts:options.changeFacts}:{})}:{};
   if(options.changeFacts&&(format!=='rows'||!suppliedSource))throw new Error('purpose_change_facts_context');
   const prepared=prepareWriter(f,signal,format,sourceOptions);
   phase='transport';
   const exchange=(async()=>{
    const fetchFn=options.fetchFn??fetch;
    const authorize=async(active=signal)=>{
     active.throwIfAborted();
     if(options.authorizePrivate){
      const read=()=>options.authorizePrivate!(active);
      if(!await (strictGeneration?untilSourceAbort(active,read):read()))throw new Error('purpose_private_consent_required');
     }
     active.throwIfAborted();
    };
    let raw:any,luna:ReturnType<typeof prepareLunaReaderRequest>|undefined;
    if(model==='gpt-6-luna'||model==='gpt-6.1-terra'||claude){
     const profile=claude?{...CLAUDE_WRITER_PROFILE,model}:model===TERRA_READER_PROFILE.model?TERRA_READER_PROFILE:LUNA_PURPOSE_PROFILE;
     // Claude (E85) receives the same envelope, instructions and input; only the transport and usage fields differ.
     luna=claude?prepareClaudeReaderRequest(f,signal,format,{...sourceOptions,model:model as ClaudeModel,effort}):prepareLunaReaderRequest(f,signal,format,{...sourceOptions,model:model as 'gpt-6-luna'|'gpt-6.1-terra'});
     const headers=claude?anthropicHeaders(options.apiKey):{'Content-Type':'application/json',Authorization:`Bearer ${options.apiKey}`};
     await authorize();phase='count';
     const countHeaders=()=>fetchFn(claude?ANTHROPIC_COUNT_URL:'https://api.openai.com/v1/responses/input_tokens',{method:'POST',redirect:'error',signal,headers,body:luna!.countBody});
     const counted=await (strictGeneration?untilSourceAbort(signal,countHeaders):countHeaders());status=counted.status;
     const count=await boundedPurposeJson(counted,signal);signal.throwIfAborted();
     if(!counted.ok)failureCode=claude?closedAnthropicFailure(count):closedProviderFailure(count);
     if(claude?readAnthropicCount(counted.ok,count,profile.maxInputTokens)===null:!counted.ok||count.model!==undefined&&count.model!==model||count.object!=='response.input_tokens'||!Number.isSafeInteger(count.input_tokens)||count.input_tokens<0||count.input_tokens>profile.maxInputTokens)throw new Error('purpose_token_count_unavailable');
     await authorize();phase='budget';status=null;
     const measured=(body:any)=>{
      if(claude){const read=readAnthropicUsage(body,{model:model as ClaudeModel,maxInputTokens:profile.maxInputTokens,maxOutputTokens:profile.maxOutputTokens});failureCode=read.failureCode;return read.usage?{input:read.usage.input,output:read.usage.output,total:read.usage.input+read.usage.output,cachedInput:0,reasoning:null}:null;}
      try{
       if(body?.model!==model){failureCode='purpose_model_mismatch';return null;}
       const u=readDeepSeekUsage(body.usage);
       // The pre-count only sizes the reservation; the provider's reported input is settled, within the profile limit below.
       if(body.usage.input_tokens_details?.cached_tokens!==0||body.usage.input_tokens_details?.cache_write_tokens!==0){failureCode='purpose_cache_usage_unconfirmed';return null;}
       if(u.input>profile.maxInputTokens||u.output>profile.maxOutputTokens)throw new Error();
       return u;
      }catch{failureCode='purpose_usage_unconfirmed';return null;}
     };
     const result=await paidPurposeGeneration({
      stage:'write',provider:claude?'anthropic':'openai',model,signal,deadlineSignal:signal,admission:{input:count.input_tokens,output:profile.maxOutputTokens},
      ...(strictGeneration?{retryExposureCeiling:{input:profile.maxInputTokens,output:profile.maxOutputTokens}}:{}),
      authorize,
      fetchHeaders:async joined=>{
       phase='transport';
       const response=await fetchFn(claude?ANTHROPIC_MESSAGES_URL:'https://api.openai.com/v1/responses',{method:'POST',redirect:'error',signal:joined,headers,body:luna!.generationBody});
       status=response.status;
       return response;
      },
      process:async(response,joined)=>{
       const body=await boundedPurposeJson(response,joined);joined.throwIfAborted();
       providerResponse=closedProviderResponseMetadata(claude?anthropicResponseMetadata(body):{status:body?.status,incompleteReason:body?.incomplete_details?.reason,inputTokens:body?.usage?.input_tokens,outputTokens:body?.usage?.output_tokens,totalTokens:body?.usage?.total_tokens,cachedInputTokens:body?.usage?.input_tokens_details?.cached_tokens,reasoningTokens:body?.usage?.output_tokens_details?.reasoning_tokens});
       return {ok:response.ok,body};
      },usage:r=>{phase='usage';if(!r.ok){failureCode=(claude?closedAnthropicFailure(r.body):closedProviderFailure(r.body))??'purpose_provider_http';return null;}const u=measured(r.body);return u?{input:u.input,output:u.output}:null;}});
     if(!result.ok)throw new Error('purpose_provider_http');
     usage=measured(result.body)??undefined;if(!usage)throw new PaidBudgetError('purpose_usage_unconfirmed');
     raw=result.body;await authorize();
    }else{
     await authorize();
     const response=await fetchFn('https://api.deepseek.com/responses',{method:'POST',redirect:'error',signal,headers:{'Content-Type':'application/json',Authorization:`Bearer ${options.apiKey}`},body:prepared.bodyJson});
     status=response.status;raw=await boundedPurposeJson(response,signal);signal.throwIfAborted();
     if(!response.ok)throw new Error('purpose_provider_http');
     providerResponse=closedProviderResponseMetadata({status:raw?.status,incompleteReason:raw?.incomplete_details?.reason,inputTokens:raw?.usage?.input_tokens,outputTokens:raw?.usage?.output_tokens,totalTokens:raw?.usage?.total_tokens,reasoningTokens:raw?.usage?.output_tokens_details?.reasoning_tokens});
     phase='usage';if(raw?.model!==DEEPSEEK_PURPOSE_PROFILE.model)throw new Error('purpose_model_mismatch');
     usage=readDeepSeekUsage(raw.usage);
     if(usage.input>DEEPSEEK_PURPOSE_PROFILE.inputUpperBound||usage.output>DEEPSEEK_PURPOSE_PROFILE.maxOutputTokens)throw new Error('purpose_usage_unconfirmed');
     await authorize();
    }
    phase='parse';if(!claude&&raw.status!=='completed')throw new Error('purpose_provider_incomplete');
    const text=claude?anthropicResponseText(raw):purposeResponseText(raw.output);if(Buffer.byteLength(text)>256000)throw rejected('purpose_writer_invalid',{reason:'size'});
    let trimmedNotes:{conditions:number;details:number}|undefined;
    let value:unknown;try{value=JSON.parse(text);}catch{throw rejected('purpose_writer_invalid',{reason:'json'});}
    if(claude&&(luna as {rowsAsObject?:boolean}|undefined)?.rowsAsObject)value=rowsObjectToArray(value,f.view.units.map(u=>u.clauseId));
    value=normalizePurposeGeneratedProse(value,options.changeFacts?'writerFacts':format==='rows'?'writerRows':format==='summary'?'writerSummary':'writerUnits',luna?'result':undefined);
    if(claude){const t=trimRowNotes(value);value=t.value;if(t.conditions||t.details)trimmedNotes={conditions:t.conditions,details:t.details};}
    if(luna){if(!new Ajv().compile(luna.schema)(value))throw rejected('purpose_writer_invalid',{reason:'schema'});value=(value as {result:unknown}).result;}
    if(new Ajv().compile(JSON.parse(prepared.schemaJson))(value)){
     const supplied=JSON.parse(prepared.bodyJson).input.filter((m:{role:string})=>m.role==='user').map((m:{content:string})=>f.view.locale==='ko'?JSON.parse(m.content):m.content);
     assertPurposeLanguage(value,f.view.locale,supplied);
    }
    let presentation:ReturnType<typeof projectWriter>|ReturnType<typeof projectSummaryWriter>|ReturnType<typeof projectRowsWriter>;try{presentation=options.changeFacts?projectChangeFacts(f,suppliedSource!,options.changeFacts,value):format==='rows'?projectRowsWriter(f,value):format==='summary'?projectSummaryWriter(f,value):projectWriter(f,value);}catch(error){const r=readerWriterRejection(error);throw r?rejected('purpose_writer_invalid',r,value):new Error('purpose_writer_invalid');}
    if(presentation.status!=='ok')throw rejected('purpose_writer_cannot_write',{reason:'cannot_write',cannotWrite:presentation.reason});
    return {model,effort,presentation,usage:usage!,wallMs:performance.now()-started,...(trimmedNotes?{trimmedNotes}:{})};
   })();exchange.catch(()=>{});
   if(strictGeneration){const result=await exchange;signal.throwIfAborted();outcome='ok';return result;}
   let onAbort=()=>{};
   const aborted=new Promise<never>((_resolve,reject)=>{onAbort=()=>reject(signal.reason);signal.addEventListener('abort',onAbort,{once:true});if(signal.aborted)onAbort();});aborted.catch(()=>{});
   try{const result=await Promise.race([exchange,aborted]);signal.throwIfAborted();outcome='ok';return result;}finally{signal.removeEventListener('abort',onAbort);}
  }catch(error){if(claude&&error instanceof Error&&error.message==='purpose_writer_invalid')claudeInvalid.add(error);if(error instanceof PaidBudgetError&&error.code!=='purpose_usage_unconfirmed'){failureCode=undefined;if(error.code!=='budget_call_timeout')phase='budget';}annotatePurposeFailure(error,{stage:'write',phase,code:failureCode,providerHTTPStatus:status,...(providerResponse?{providerResponse}:{})});throw error;}
  finally{
   // Fixed metadata only; logging failure never changes analysis. No generic diagnostics flag is enabled.
   try{const a=options.anchor;console.info(JSON.stringify({event:'agentproof_reader_write',stage:'write',outcome,model,effort,wallMs:Math.round(performance.now()-started),
    ...(a?.requestCorrelation&&/^[a-zA-Z0-9_-]{1,160}$/.test(a.requestCorrelation)?{requestCorrelation:a.requestCorrelation}:{}),
    ...(a?.repositoryHash&&/^[a-f0-9]{64}$/.test(a.repositoryHash)?{repositoryHash:a.repositoryHash}:{}),
    ...(Number.isSafeInteger(a?.pullRequestNumber)&&a!.pullRequestNumber!>0?{pullRequestNumber:a!.pullRequestNumber}:{}),
    ...(usage?{inputTokens:usage.input,outputTokens:usage.output,reasoningTokens:usage.reasoning}:{}),providerHTTPStatus:status}));}catch{/* No analysis impact. */}
  }
 };
}
/** Attach prose only after checking the exact immutable analysis hash. References are rebuilt from original statement ownership. */
export function attachReaderWriting(review:PurposeReview,result:ReaderWritingResult,totalMs:number):PurposeReview {
 const f=freezeReaderAnalysis(review);if(result.presentation.analysisHash!==f.hash)throw new Error('purpose_writer_invalid');
 const readerWriting={version:1 as const,model:result.model??'deepseek-flash',effort:result.effort??'high' as const,wallMs:Math.round(result.wallMs),totalMs:Math.round(totalMs),input:result.usage.input,output:result.usage.output,reasoning:result.usage.reasoning};
 if('rows' in result.presentation){
  // Rows attach to their own existing purposes; analysis, verdicts and refs stay as stored.
  const stored={rows:result.presentation.rows.map(({clauseId,change,notes})=>({clauseId,change:{text:change.text,from:change.from},notes:notes.map(({text,from})=>({text,from}))}))};
  if(!validStoredRows(stored))throw new Error('purpose_writer_invalid');
  const checked=bindRows(f,stored.rows,()=>new Error('purpose_writer_invalid'));
  const next:PurposeReview={...review,clauses:review.clauses.map(c=>{const r=checked.find(x=>x.clauseId===c.clauseId);return r?{...c,readerRow:{version:1,change:r.change,notes:r.notes}}:c;}),readerWriting};
  if(!isPurposeReview(next))throw new Error('purpose_writer_invalid');return next;
 }
 if('blocks' in result.presentation){
  // Summary sits beside the untouched clauses; refs are re-derived from the original addresses.
  const checked=projectSummaryWriter(f,{status:'ok',summary:result.presentation.blocks.map(({text,from})=>({text,from}))});
  if(checked.status!=='ok')throw new Error('purpose_writer_invalid');
  const next:PurposeReview={...review,readerSummary:{version:1,blocks:checked.blocks},readerWriting};
  if(!isPurposeReview(next))throw new Error('purpose_writer_invalid');return next;
 }
 const checked=projectWriter(f,{status:'ok',units:result.presentation.units.map(({clauseId,title,changes,essentials})=>({clauseId,title:title?{text:title.text,from:title.from}:null,changes:changes.map(({text,from})=>({text,from})),essentials:essentials.map(({text,from})=>({text,from}))}))});
 if(checked.status!=='ok')throw new Error('purpose_writer_invalid');
 const next:PurposeReview={...review,clauses:review.clauses.map(c=>{const u=checked.units.find(u=>u.clauseId===c.clauseId);return u?{...c,readerPresentation:{version:1,title:u.title,changes:u.changes,essentials:u.essentials}}:c;}),
  readerWriting};
 if(!isPurposeReview(next))throw new Error('purpose_writer_invalid');return next;
}
