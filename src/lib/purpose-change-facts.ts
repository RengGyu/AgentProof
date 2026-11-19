import {normalizePurposeGeneratedProse} from './purpose-generated-prose';
/** Optional facts-to-rows boundary. Source truth remains a model/human question; placement and provenance are deterministic. */
import {createHash} from 'node:crypto';
import {object,array,str,strings,enumeration,contract} from './purpose-schema';
import {safePurposeReviewText} from './purpose-summary';
import type {PurposeReview} from './purpose-contract';
import type {PurposeDiffHunk} from './purpose-github';
type Ref=PurposeReview['references'][number];
type Source=Ref&{content:string};
type Frozen={hash:string;analysis:Readonly<PurposeReview>;tables:Readonly<Record<string,Readonly<Record<string,readonly string[]>>>>;view:{locale:string;units:readonly {clauseId:string;statements:readonly {address:string;text:string;explains?:string[]}[]}[]}};
const hash=(v:unknown)=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
export type ChangeFactsContext={readonly references:readonly {id:string;side:'head'|'base';fileChange:'added'|'removed'|'modified'|'renamed';changedLines:readonly number[]}[]};
const trusted=new WeakMap<ChangeFactsContext,{analysisHash:string;sourcesHash:string;contextHash:string}>();
/** Only complete actual diff hunks whose changed line text matches the exact selected source interval qualify. Context lines do not. */
export function createChangeFactsContext(review:PurposeReview,sources:readonly Source[],index:{comparison?:{headSha:string;diffBaseSha:string};hunks:readonly PurposeDiffHunk[];changeFiles:readonly {filename:string;previous_filename?:string;status:string}[]}):ChangeFactsContext{
 if(index.comparison?.headSha!==review.headSha||index.comparison.diffBaseSha!==review.baseSha||sources.length!==review.references.length)throw new Error('purpose_change_facts_context');
 const changed=new Map<string,Set<number>>();
 // Compare named fields rather than trusting additional caller fields or property ordering.
 const seen=new Set<string>();
 for(const src of sources){const r=review.references.find(r=>r.id===src.id);if(!r||seen.has(src.id)||r.path!==src.path||r.side!==src.side||r.revision!==src.revision||r.startLine!==src.startLine||r.endLine!==src.endLine||src.revision!==(src.side==='head'?review.headSha:review.baseSha)||src.content.split('\n').length!==src.endLine-src.startLine+1)throw new Error('purpose_change_facts_context');seen.add(src.id);
  const file=index.changeFiles.find(x=>(src.side==='head'?x.filename:x.previous_filename??x.filename)===src.path);
  if(!file||!['added','removed','modified','renamed'].includes(file.status))continue;
  const selected=src.content.split('\n');
  for(const h of index.hunks){if(!h.complete||(src.side==='head'?h.path:h.previousPath)!==src.path)continue;
   let before=h.before?.startLine??0,after=h.after?.startLine??0;
   for(const line of h.patch.split('\n').slice(1)){
    const removed=line.startsWith('-'),added=line.startsWith('+'),context=line.startsWith(' ');
    const pos=src.side==='head'?after:before;
    if((src.side==='head'?added:removed)&&pos>=src.startLine&&pos<=src.endLine){if(selected[pos-src.startLine]!==line.slice(1))throw new Error('purpose_change_facts_context');if(!changed.has(src.id))changed.set(src.id,new Set());changed.get(src.id)!.add(pos);}
    if(context||removed)before++;if(context||added)after++;
   }
  }
 }
 const result={references:sources.filter(s=>changed.has(s.id)).map(s=>({id:s.id,side:s.side,fileChange:index.changeFiles.find(x=>(s.side==='head'?x.filename:x.previous_filename??x.filename)===s.path)!.status as 'added'|'removed'|'modified'|'renamed',changedLines:[...changed.get(s.id)!]}))};
 trusted.set(result,{analysisHash:hash(review),sourcesHash:hash(sources.map(s=>({id:s.id,content:s.content}))),contextHash:hash(result)});return result;
}
const cited=object({text:str,from:{...strings(32),minItems:1}});
const fact=object({target:str,operation:enumeration('add','remove','modify'),applicability:array(str,8),result:str,exceptions:array(str,8),attribution:enumeration('implementation','configuration','documentation','static_test','type','example'),from:{...strings(32),minItems:1},changeRefs:{...strings(16),minItems:1},before:{anyOf:[object({text:str,evidenceRefs:{...strings(16),minItems:1}}),{type:'null'}]}});
const detail=object({kind:enumeration('preserved','proof','procedure','scope','uncertainty','counter'),...cited.properties});
const schema={anyOf:[object({status:enumeration('ok'),rows:array(object({clauseId:str,changes:array(fact,8),unresolved:array(cited,8),details:array(detail,3)}),32)}),object({status:enumeration('cannot_write'),reason:enumeration('analysis_ambiguous','insufficient_description')})]};
type Cited={text:string;from:string[]};
type Fact={target:string;operation:'add'|'remove'|'modify';applicability:string[];result:string;exceptions:string[];attribution:'implementation'|'configuration'|'documentation'|'static_test'|'type'|'example';from:string[];changeRefs:string[];before:{text:string;evidenceRefs:string[]}|null};
export type FormalChangeFacts={status:'ok';rows:{clauseId:string;changes:Fact[];unresolved:Cited[];details:(Cited&{kind:'preserved'|'proof'|'procedure'|'scope'|'uncertainty'|'counter'})[]}[]}|{status:'cannot_write';reason:'analysis_ambiguous'|'insufficient_description'};
const valid=contract<FormalChangeFacts>(schema);
export const CHANGE_FACTS_INSTRUCTIONS="Return formal source-grounded change facts, not a summary paragraph or content selection plan. Each existing purpose exactly once; no new verdicts. A change fact has one concrete target, add/remove/modify operation, applicability conditions, changed result, necessary exceptions, source attribution, original statement addresses and actual changed-line reference IDs. Keep result as the result for that target, not an inventory of proof, procedures, tests or scope. Truth-critical conditions and exceptions belong in that fact, not a separate supporting note. Preserve independently requested outcomes. Preserved behavior alone is supporting detail, unless it is itself the requested change. A documentation, static-test, configuration or type change may be core; identify its source kind honestly. A document statement or test expectation is not observed execution. changeMap identifies selected refs with actual diff changed lines and the file's actual add/remove/modify status; an artifact added at head is an addition, not a modification of base history; cite changeRefs that really establish this fact, not just a ref whose interval happens to contain some edit. The source lines take priority over fallible draft analysis. before is null unless making an actual transition comparison and citing supplied base-revision evidence; a head-added before/example artifact is not base production history. Added/removed artifacts need no invented before state. Put necessary proof/procedure/scope/preserved material only in details; important uncertainty/counterevidence must remain visible. unresolved is only for an original unknown unit when the changed result is not established. Keep existing purposes/conditions/verdicts and do not promote unknown. Use original own non-summary addresses in from; author intent/title is not implementation evidence. Write factual fragments in draftAnalysis.locale. Fields are factual fragments for fixed code formatting: nominal Korean or action/result English, no new free paragraph in target/result. Do not shorten by deleting material negation, values or conditions. Use the supplied schema only; cannot_write when material faithful facts cannot be established.";
function context(f:Frozen,sources:readonly Source[],c:ChangeFactsContext){const t=trusted.get(c);if(!t||t.analysisHash!==f.hash||t.sourcesHash!==hash(sources.map(s=>({id:s.id,content:s.content})))||t.contextHash!==hash(c))throw new Error('purpose_change_facts_context');}
export function prepareChangeFacts(f:Frozen,sources:readonly Source[],c:ChangeFactsContext){
 context(f,sources,c);const local:any=structuredClone(schema),row=local.anyOf[0].properties.rows;
 row.minItems=f.view.units.length;row.maxItems=f.view.units.length;
 if(f.view.units.length)row.items={anyOf:f.view.units.map(u=>{const item:any=structuredClone((schema as any).anyOf[0].properties.rows.items),p=item.properties,addresses=Object.keys(f.tables[u.clauseId]).filter(a=>!a.startsWith('summary:')),refs=[...new Set(addresses.flatMap(a=>f.tables[u.clauseId][a]))];p.clauseId=enumeration(u.clauseId);for(const b of [p.changes.items,p.unresolved.items,p.details.items])b.properties.from.items=enumeration(...addresses);p.changes.items.properties.changeRefs.items=enumeration(...refs);return item;})};
 return {schema:local,instructions:CHANGE_FACTS_INSTRUCTIONS,view:{draftAnalysis:{...f.view,units:f.view.units.map(u=>({...u,statements:u.statements.map(st=>({...st,evidenceRefs:[...f.tables[u.clauseId][st.address]]}))}))},suppliedSource:sources,changeMap:c.references}};
}
const labels={ko:{add:'추가',remove:'삭제',modify:'수정',implementation:'구현',configuration:'설정',documentation:'문서',static_test:'정적 테스트',type:'타입',example:'예제',condition:'적용',except:'예외',before:'이전 소스',unresolved:'미확인',preserved:'유지 동작',proof:'근거 설명',procedure:'처리 절차',scope:'범위',uncertainty:'미확인',counter:'반대 근거'},en:{add:'Add',remove:'Remove',modify:'Modify',implementation:'Implementation',configuration:'Configuration',documentation:'Documentation',static_test:'Static test',type:'Type',example:'Example',condition:'Applies when',except:'Exception',before:'Base source',unresolved:'Unconfirmed',preserved:'Preserved behavior',proof:'Evidence detail',procedure:'Procedure',scope:'Scope',uncertainty:'Unconfirmed',counter:'Counterevidence'}};
/** Formatting is field order only. No semantic regex, automatic summarization or truncation. */
export function projectChangeFacts(f:Frozen,sources:readonly Source[],c:ChangeFactsContext,value:unknown){
 value=normalizePurposeGeneratedProse(value,'writerFacts');
 context(f,sources,c);const invalid=()=>new Error('purpose_change_facts_invalid');if(!valid(value))throw invalid();if(value.status==='cannot_write')return {status:value.status,reason:value.reason,analysisHash:f.hash} as const;
 if(value.rows.length!==f.view.units.length||new Set(value.rows.map(r=>r.clauseId)).size!==value.rows.length)throw invalid();
 const l=labels[f.view.locale==='ko'?'ko':'en'];
 const rows=f.view.units.map(u=>{const r=value.rows.find(r=>r.clauseId===u.clauseId);if(!r)throw invalid();const table=f.tables[u.clauseId],original=f.analysis.clauses.find(x=>x.clauseId===u.clauseId)!;
  const refs=(from:string[])=>{if(from.some(a=>a.startsWith('summary:')||!Object.hasOwn(table,a)))throw invalid();return [...new Set(from.flatMap(a=>table[a]))];};
  const rendered=r.changes.map(fact=>{const ids=refs(fact.from),neededSide=fact.operation==='remove'?'base':'head';
   if(fact.changeRefs.some(id=>!ids.includes(id)||!c.references.some(x=>x.id===id&&x.side===neededSide&&x.changedLines.length&&(fact.operation!=='modify'||x.fileChange==='modified'||x.fileChange==='renamed'))))throw invalid();
   if(fact.before&&(fact.operation!=='modify'||fact.before.evidenceRefs.some(id=>!ids.includes(id)||!sources.some(s=>s.id===id&&s.side==='base'&&s.revision===f.analysis.baseSha))))throw invalid();
   return `${l[fact.attribution]} · ${l[fact.operation]}: ${fact.target} — ${fact.result}${fact.applicability.length?` (${l.condition}: ${fact.applicability.join('; ')})`:''}${fact.exceptions.length?` (${l.except}: ${fact.exceptions.join('; ')})`:''}${fact.before?` (${l.before}: ${fact.before.text})`:''}`;
  });
  if(r.unresolved.length&&original.implementation!=='unknown'||!r.changes.length&&!r.unresolved.length)throw invalid();
  const text=[...rendered,...r.unresolved.map(x=>`${l.unresolved}: ${x.text}`)].join('\n');const from=[...new Set([...r.changes,...r.unresolved].flatMap(x=>x.from))];
  const bind=(text:string,from:string[])=>{if(!safePurposeReviewText(text))throw invalid();return {text,from:[...from],evidenceRefs:refs(from)};};
  return {clauseId:u.clauseId,change:bind(text,from),notes:r.details.map(d=>bind(`${l[d.kind]}: ${d.text}`,d.from))};
 });
 return {status:'ok',analysisHash:f.hash,rows,normalized:{duplicateAddresses:0},formalFacts:value,semanticVerification:'human_review_required'} as const;
}
