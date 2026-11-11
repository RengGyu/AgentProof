/** Authored synthetic E/F pairs, not stored PRs or model-generated baselines. No gold prose is sent. */
import {createHash} from 'node:crypto';
import type {PurposeSpec,PurposeEvidence,PurposeReview} from '../src/lib/purpose-contract';
import type {ComparisonCase} from './purpose-writer-comparison';
const digest=(v:unknown)=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const id=(prefix:string,value:unknown)=>prefix+'_'+digest(value).slice(0,24);
const head='a'.repeat(40),base='b'.repeat(40);
const topics={
 behavior:{
  en:{title:'Reject empty submissions',purpose:'Reject an empty display name before saving; keep names that include spaces.',condition:'Only form submissions use this rule.',exception:'Do not trim or reject names with internal spaces.',points:['The handler checks whether the submitted display name has zero characters before calling save().','An empty name returns 422 and does not save a record. Names containing spaces remain accepted.'],note:'The static test asserts no save call for an empty name and one call for a name with an internal space.'},
  ko:{title:'빈 이름 제출 거부',purpose:'저장 전에 빈 표시 이름을 거부하고 중간에 공백이 있는 이름은 유지한다.',condition:'이 규칙은 양식 제출에만 적용된다.',exception:'중간 공백이 있는 이름을 잘라내거나 거부하지 않는다.',points:['처리 함수는 save()를 부르기 전에 제출한 표시 이름의 길이가 0인지 확인한다.','이름이 비어 있으면 422를 반환하고 저장하지 않는다. 중간에 공백이 있는 이름은 계속 허용한다.'],note:'정적 테스트는 빈 이름에서 저장 호출이 없고 중간 공백 이름에서는 한 번 호출되는지 확인한다.'},
  source:'An empty display name must return 422 without calling save. A name containing internal spaces remains accepted. Only form submissions change.',code:'if (form.name.length === 0) return {status: 422};\nreturn save(form.name);',test:'empty name: expect status 422 and save calls 0; name "A B": expect save calls 1.'
 },
 config:{
  en:{title:'Limit retry delay',purpose:'Retry failed exports after 30 seconds, except cancelled tasks.',condition:'Enable only when retryExports is true.',exception:'Never retry cancelled tasks.',points:['The retryExports option makes failed exports wait 30 seconds before retrying, except cancelled tasks.','When retryExports is false, automatic retries remain disabled.'],note:'Static assertions check the 30-second delay, cancelled task exclusion and the disabled option.'},
  ko:{title:'내보내기 재시도 대기',purpose:'실패한 내보내기는 30초 뒤 재시도하되 취소한 작업은 제외한다.',condition:'retryExports가 true일 때만 적용한다.',exception:'취소한 작업은 절대 재시도하지 않는다.',points:['retryExports를 켜면 실패한 내보내기를 30초 뒤 재시도한다. 취소한 작업은 제외한다.','retryExports를 끄면 자동 재시도하지 않는 기존 동작을 유지한다.'],note:'정적 검사는 30초 대기, 취소 작업 제외, 옵션 비활성화를 다룬다.'},
  source:'With retryExports enabled, retry failed exports after 30 seconds except cancelled tasks. With it disabled, keep retries off. Independently require a 2 MB cap for attachments.',code:'if (retryExports && failed && !cancelled) retryAfterSeconds(30);\n// attachment path is unavailable in this selected source',test:'assert delay 30 seconds; cancelled: no retry; option false: no retry.'
 },
 docs:{
  en:{title:'Document retention and preserve the notice',purpose:'Document automatic deletion after 24 hours and retain the license notice.',condition:'The document describes local preview data only.',exception:'Do not claim production deletion was executed.',points:['The retention guide now says local preview data is deleted after 24 hours. This is documentation, not an observed deletion.','The independent license document keeps the copyright notice required by its redistribution terms.'],note:'Static document assertions check the 24-hour statement and the license notice; no deletion process was run.'},
  ko:{title:'보관 기간과 라이선스 고지 문서화',purpose:'24시간 뒤 자동 삭제를 문서에 쓰고 라이선스 고지를 유지한다.',condition:'문서는 로컬 미리보기 데이터만 설명한다.',exception:'운영 삭제를 실행했다고 주장하지 않는다.',points:['보관 안내에 로컬 미리보기 데이터를 24시간 뒤 삭제한다고 적는다. 삭제 실행을 관찰한 결과는 아니다.','별도의 라이선스 문서는 재배포 조건에 필요한 저작권 고지를 유지한다.'],note:'정적 문서 검사는 24시간 문구와 라이선스 고지를 확인한다. 삭제 작업은 실행하지 않았다.'},
  source:'Document deletion of local preview data after 24 hours, without claiming an actual deletion. Independently preserve the copyright notice required for redistribution.',code:'Preview guide: local preview data is deleted after 24 hours.\nRedistribution requires retaining the copyright notice.',test:'assert guide contains "24 hours" and license contains the copyright notice.'
 }
};
export function writerComparisonCases():ComparisonCase[]{
 const result:ComparisonCase[]=[];
 for(const topic of ['behavior','config','docs'] as const)for(const locale of ['ko','en'] as const){
  const data=topics[topic],copy=data[locale],caseId=topic+'-'+locale;
  const count=topic==='behavior'?1:2,candidateIds=Array.from({length:count},(_,i)=>id('pc',caseId+i));
  const spec:PurposeSpec={version:1,sourceBundleHash:digest(caseId),headSha:head,baseSha:base,goals:[{id:id('pg',caseId),sourceRefs:['synthetic_span'],authority:'author_claim',clauses:candidateIds.map((cid,i)=>({id:cid,sourceRefs:['synthetic_span'],canonicalRequirementIds:[],expectedObservable:i===0?copy.purpose:topic==='config'?(locale==='ko'?'첨부 파일에 2 MB 한도를 적용한다.':'Apply a 2 MB attachment cap.'):(locale==='ko'?'재배포에 필요한 저작권 고지를 유지한다.':'Retain the copyright notice required for redistribution.'),conditions:[copy.condition],exceptions:[copy.exception],obligation:'required',evidenceNeed:topic==='docs'?'static':'behavioral'}))}],unprocessedSourceRefs:[],ambiguities:[]};
  const evidence:PurposeEvidence[]=[data.code,data.test].map((content,i)=>({id:id('pe',caseId+i),repositoryHash:digest('synthetic'),path:topic+(i===0?'.txt':'.test.txt'),side:'head',revision:head,startLine:1,endLine:content.split('\n').length,rawHash:digest(content),contentHash:digest(content),content,completeness:'complete_interval',collection:'exact_blob',clauseIds:candidateIds}));
  const refs=evidence.map(e=>e.id);
  const wire={units:candidateIds.map((cid,i)=>({candidateClauseIds:[cid],purpose:spec.goals[0].clauses[i].expectedObservable,implementation:topic==='config'&&i===1?'unknown':'supports',evidenceRefs:refs,counterEvidenceRefs:topic==='config'&&i===1?[refs[0]]:[],
   changeSummary:{text:copy.title,evidenceRefs:[refs[0]]},scopeNotes:i===1?[{text:copy.condition,evidenceRefs:[refs[0]]}]:[],
   readerPoints:[{text:topic==='config'&&i===1?(locale==='ko'?'선택된 소스에 첨부 파일 경로가 없어 2 MB 제한은 확인되지 않았다.':'The selected source lacks the attachment path, so the 2 MB cap is not confirmed.'):copy.points[Math.min(i,1)],evidenceRefs:refs},...(count===1?[{text:copy.points[1],evidenceRefs:refs}]:[])],
   evidenceNotes:[{kind:'test' as const,explainsPointIndexes:[0],text:copy.note,evidenceRefs:refs}],sourceNotes:[],sourceAssessment:{additionalRequirements:[],excludedClaims:[]}})),contextClauseIds:[]};
  const analysis:PurposeReview={version:1,flow:'explore_final_v1',locale,headSha:head,baseSha:base,clauses:wire.units.map((u,i)=>({clauseId:id('pc',u.candidateClauseIds),goalId:id('pg',u.candidateClauseIds),purpose:u.purpose,implementation:u.implementation as 'supports'|'unknown',evidenceRefs:u.evidenceRefs,counterEvidenceRefs:u.counterEvidenceRefs,intentMembers:[{clauseId:candidateIds[i],purpose:spec.goals[0].clauses[i].expectedObservable,conditions:[copy.condition],exceptions:[copy.exception]}],changeSummary:u.changeSummary,scopeNotes:u.scopeNotes,changeDescriptions:u.readerPoints,testDescriptions:[],evidenceNotes:u.evidenceNotes as PurposeReview['clauses'][number]['evidenceNotes']})),references:evidence.map(({id,path,side,revision,startLine,endLine})=>({id,path,side,revision,startLine,endLine}))};
  result.push({id:caseId,origin:'synthetic',analysis,analysisElapsedMs:null,baselineWire:wire,finalRequest:{stage:'assess',flow:'explore_final_v1',finalFormat:'purpose_units_v2',reportLanguage:locale,spec,evidence,sources:{spans:[{id:'synthetic_span',kind:'pr_body',authority:'author_claim',text:data.source}]},coverage:{candidateCounterEvidence:candidateIds.map((cid,i)=>({clauseId:cid,counterEvidenceRefs:wire.units[i].counterEvidenceRefs}))}}});
 }
 return result;
}
