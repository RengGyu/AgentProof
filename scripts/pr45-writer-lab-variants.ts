/** Writer variants for the isolated PR45 lab, designed after reading real outputs. Production writer is untouched. */
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import type {PurposeReview} from '../src/lib/purpose-contract';
import {object,array,str,strings,enumeration} from '../src/lib/purpose-schema';
import {LAB_DIR,type Variant} from './pr45-writer-lab';
type Kinds={notes:boolean;tests:boolean;scope:boolean;summary:boolean};
/** Same address scheme as production (change:i, test:i, note:i, scope:i, summary:0); omitted kinds are not sent or citable. */
function packet(kinds:Kinds){return (r:PurposeReview)=>{
 const table:Record<string,Record<string,string[]>>={},units:any[]=[];
 for(const c of r.clauses){
  if(!c.changeDescriptions.length&&!c.testDescriptions.length)continue;
  const t:Record<string,string[]>={},statements:{address:string;kind:string;text:string}[]=[];
  const add=(prefix:string,items:{text:string;evidenceRefs:string[]}[])=>items.forEach((d,i)=>{statements.push({address:prefix+':'+i,kind:prefix,text:d.text});t[prefix+':'+i]=[...d.evidenceRefs];});
  add('change',c.changeDescriptions);if(kinds.tests)add('test',c.testDescriptions);if(kinds.notes)add('note',c.evidenceNotes??[]);if(kinds.scope)add('scope',c.scopeNotes??[]);if(kinds.summary)add('summary',c.changeSummary?[c.changeSummary]:[]);
  if(!c.changeDescriptions.length)add('test',c.testDescriptions);
  table[c.clauseId]=t;
  units.push({clauseId:c.clauseId,purpose:c.purpose,verdict:c.implementation,intentQualifiers:c.intentMembers??[{purpose:c.purpose,conditions:c.conditions??[],exceptions:c.exceptions??[]}],statements});
 }
 return {view:{locale:r.locale??'en',units},table};
};}
const block=object({text:str,from:{...strings(32),minItems:1}});
function writerSchema(max:{changes:number;essentials:number}){return (clauseIds:string[])=>({anyOf:[object({status:enumeration('ok'),units:array(object({clauseId:clauseIds.length?{type:'string',enum:clauseIds}:str,title:{anyOf:[block,{type:'null'}]},changes:array(block,max.changes),essentials:array(block,max.essentials)}),32)}),object({status:enumeration('cannot_write'),reason:enumeration('analysis_ambiguous','insufficient_description')})]});}
/** Same shape; Block.from items are limited to the statement addresses actually sent (ownership per unit is still checked after). */
function addressedSchema(max:{changes:number;essentials:number}){return (clauseIds:string[],addresses:string[])=>{const b=object({text:str,from:{...strings(32),minItems:1,items:addresses.length?{type:'string',enum:addresses}:str}});
 return {anyOf:[object({status:enumeration('ok'),units:array(object({clauseId:clauseIds.length?{type:'string',enum:clauseIds}:str,title:{anyOf:[b,{type:'null'}]},changes:array(b,max.changes),essentials:array(b,max.essentials)}),32)}),object({status:enumeration('cannot_write'),reason:enumeration('analysis_ambiguous','insufficient_description')})]};};}
const v1={
 ko:'아래 분석을 바탕으로 PR을 처음 보는 개발자가 바로 이해할 짧은 설명을 쓰세요. 목적·판정·근거는 고정입니다. 새 사실이나 판정을 더하지 말고 코드를 다시 분석하지 마세요. 각 unit마다 title은 바뀐 동작을 짧게 부르는 이름입니다(파일 목록·경로 아님). changes에는 독자가 알아야 할 동작 변화만 쓰세요: 무엇이, 어떤 조건에서, 어떤 결과가 되는지 한두 문장. 같은 규칙의 입력 변형(값이 없을 때, 옵션을 켰을 때 등)은 한 항목에 묶으세요. essentials에는 변화를 바르게 이해하는 데 꼭 필요한 유지 동작이나 한계만 두고, 없으면 []입니다. 코드 이름 대신 역할로 설명하세요: 내부 변수·반환 객체·분기 이름을 나열하지 마세요. 사용자가 설정하는 옵션, 상태 코드, 값처럼 동작을 구별하는 이름과 숫자는 그대로 두세요. 조건·예외·부정·불확실성은 해당 문장 안에 남기고, 중요한 확인 불가 사항도 짧게 남기세요. statements의 구현 단계·반환값 세부는 근거이므로 다시 풀어 쓰지 마세요. 예제·fixture 같은 범위 정보는 오해를 막을 만큼 짧게 한 번만 붙이고(예: "이 예제에서"), 범위 설명을 별도 항목으로 늘어놓지 마세요. 범위·출처·전달 형태 자체가 목적인 unit은 짧은 한 항목으로 쓰세요. 정적 테스트 내용은 실행 결과가 아닙니다. 각 항목의 from에는 그 문장을 뒷받침하는 해당 unit 주소만 쓰세요. intentQualifiers는 작성자 요구이며 구현됐다는 증거가 아닙니다. 중요한 의미가 모호해 충실히 쓸 수 없으면 cannot_write를 반환하세요. 한국어로 쓰고, 주어진 schema의 JSON 객체 하나만 반환하세요.',
 en:'Using the analysis below, write a short explanation a developer new to this PR understands at once. Purposes, verdicts and evidence are fixed; do not add facts or verdicts or reanalyze code. For each unit, title names the changed behavior briefly (not files or paths). changes holds only behavior changes the reader must know: what changes, under which condition, with what result, in one or two sentences. Group input variants of the same rule (missing value, option enabled) in one item. essentials holds only preserved behavior or limits needed to understand the change correctly; otherwise []. Explain roles instead of code names: do not list internal variables, return objects or branch names. Keep option names, status codes and values that distinguish behavior. Keep conditions, exceptions, negation and uncertainty inside the sentence, and keep a material unconfirmed point briefly. Implementation steps and return details in statements are evidence; do not narrate them again. Add example/fixture scope only once and briefly, enough to prevent misreading (e.g. "in the example"); do not list scope explanations as separate items. A unit whose purpose is itself scope, provenance or delivery gets one short item. Static test content is not an execution result. Each item.from lists only supporting addresses of that unit. intentQualifiers are author requirements, not evidence they were implemented. Return cannot_write if material ambiguity prevents a faithful explanation. Write in English and return exactly one JSON object using the supplied schema.'
};
const v2={
 ko:v1.ko.replace('예제·fixture 같은 범위 정보는 오해를 막을 만큼 짧게 한 번만 붙이고(예: "이 예제에서"), 범위 설명을 별도 항목으로 늘어놓지 마세요. 범위·출처·전달 형태 자체가 목적인 unit은 짧은 한 항목으로 쓰세요.',
  'statements는 재료이지 목차가 아닙니다. 항목 수를 statements 수에 맞추지 말고, 독자가 구별해야 할 결과 수만큼만 쓰세요. "기존 동작이 그대로 유지된다"는 여러 statements는 essentials 한 항목으로 합치세요. 예제·fixture라는 범위는 첫 change 문장에 "이 예제에서"처럼 짧게 넣고, 범위·파서 없음 같은 설명을 essentials로 따로 두지 마세요. 범위·출처·전달 형태 자체가 목적인 unit은 change 한 문장으로 끝내고, 그 주장을 확인할 수 없다는 중요한 한계가 있을 때만 essentials 한 항목을 두세요.'),
 en:v1.en.replace('Add example/fixture scope only once and briefly, enough to prevent misreading (e.g. "in the example"); do not list scope explanations as separate items. A unit whose purpose is itself scope, provenance or delivery gets one short item.',
  'statements are material, not an outline: do not match the number of items to the number of statements; write only as many items as the results a reader must tell apart. Merge statements that say existing behavior stays unchanged into one essentials item. Put example/fixture scope briefly into the first change sentence (e.g. "in the example") and do not add scope or no-parser explanations as separate essentials. A unit whose purpose is itself scope, provenance or delivery ends with one change sentence, plus one essentials item only for a material limit on confirming that claim.')
};
const v3={
 ko:v2.ko.replace('"기존 동작이 그대로 유지된다"는 여러 statements는 essentials 한 항목으로 합치세요.','새 규칙이 거부하지 않는 경우(허용된 입력, 규칙이 적용되지 않는 경로 등)에서 기존 동작이 그대로라는 statements는 essentials 한 항목으로 합치고, 상태 코드처럼 구별에 필요한 값만 남기세요.')
  .replace('범위·출처·전달 형태 자체가 목적인 unit은 change 한 문장으로 끝내고,','범위·출처·전달 형태 자체가 목적인 unit은 짧은 change 한 문장으로 끝내고(경로·파일명은 쓰지 않고, 핵심 한정은 한두 개만),'),
 en:v2.en.replace('Merge statements that say existing behavior stays unchanged into one essentials item.','Merge statements saying existing behavior stays the same where the new rule does not reject (allowed inputs, paths the rule does not apply to) into one essentials item, keeping only distinguishing values such as status codes.')
  .replace('A unit whose purpose is itself scope, provenance or delivery ends with one change sentence,','A unit whose purpose is itself scope, provenance or delivery ends with one short change sentence (no paths or file names, at most one or two key qualifiers),')
};
const v4={
 ko:v3.ko.replace('예제·fixture라는 범위는 첫 change 문장에 "이 예제에서"처럼 짧게 넣고,','분석의 purpose나 statements가 스스로 예제·fixture라고 말할 때만 그 범위를 첫 change 문장에 "이 예제에서"처럼 짧게 넣고(그렇지 않으면 넣지 마세요),')
  +' verdict가 unknown인 unit은 changes 한 문장으로 무엇을 요구했고 무엇이 확인되지 않았는지(이유 포함) 쓰세요.',
 en:v3.en.replace('Put example/fixture scope briefly into the first change sentence (e.g. "in the example")','Only when the purpose or statements themselves say this is an example or fixture, put that scope briefly into the first change sentence (e.g. "in the example"); otherwise omit it,')
  +' For a unit whose verdict is unknown, write one changes sentence stating what was requested and what was not confirmed, with the reason.'
};
const v5={
 ko:v4.ko.replace('범위·출처·전달 형태 자체가 목적인 unit은 짧은 change 한 문장으로 끝내고(경로·파일명은 쓰지 않고, 핵심 한정은 한두 개만),','범위·출처·전달 형태 자체가 목적인 unit은 change 한 문장에 무엇이 추가·한정되었는지 한 가지만 쓰고(경로·파일명·라이선스·테스트 범위 같은 부가 설명은 쓰지 않고, 오해를 막는 데 꼭 필요한 한정 하나만),'),
 en:v4.en.replace('A unit whose purpose is itself scope, provenance or delivery ends with one short change sentence (no paths or file names, at most one or two key qualifiers),','A unit whose purpose is itself scope, provenance or delivery states in one change sentence only the one thing added or limited (no paths, file names, license or test-scope extras; only the single qualifier needed to prevent misreading),')
};
export const VARIANTS:Record<string,Variant>={
 v6:{label:'v6-addressed',effort:'high',packet:packet({notes:false,tests:false,scope:true,summary:true}),instructions:l=>v5[l],schema:addressedSchema({changes:8,essentials:8})},
 v5:{label:'v5-scope-one-thing',effort:'high',packet:packet({notes:false,tests:false,scope:true,summary:true}),instructions:l=>v5[l],schema:writerSchema({changes:8,essentials:8})},
 v4:{label:'v4-scoped-qualifier',effort:'high',packet:packet({notes:false,tests:false,scope:true,summary:true}),instructions:l=>v4[l],schema:writerSchema({changes:8,essentials:8})},
 v3:{label:'v3-merge-short',effort:'high',packet:packet({notes:false,tests:false,scope:true,summary:true}),instructions:l=>v3[l],schema:writerSchema({changes:8,essentials:8})},
 v3low:{label:'v3-merge-short-low',effort:'low',packet:packet({notes:false,tests:false,scope:true,summary:true}),instructions:l=>v3[l],schema:writerSchema({changes:8,essentials:8})},
 v2:{label:'v2-select-merge',effort:'high',packet:packet({notes:false,tests:false,scope:true,summary:true}),instructions:l=>v2[l],schema:writerSchema({changes:8,essentials:8})},
 v1:{label:'v1-select',effort:'high',packet:packet({notes:false,tests:false,scope:true,summary:true}),instructions:l=>v1[l],schema:writerSchema({changes:8,essentials:8})},
};
export async function loadCase(id:string):Promise<PurposeReview>{
 if(id==='pr45')return JSON.parse(readFileSync(join(LAB_DIR,'analysis.json'),'utf8'));
 const {writerComparisonCases}=await import('./purpose-writer-comparison-fixtures');
 const c=writerComparisonCases().find(c=>c.id===id);if(!c)throw new Error('lab_case_unknown');return c.analysis;
}
