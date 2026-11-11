import {it,expect} from 'vitest';
import {createHash} from 'node:crypto';
import * as contract from './purpose-contract';
import {compilePurposeSpec,buildPurposeSources} from './purpose-spec';
import {capturePurposeDiffIndex,getPurposeDiffIndex} from './purpose-github';
import {assessPurpose} from './purpose-assessment';
import {purposeProviderInput} from './purpose-provider';
import {generateVerificationReportV2FromInput} from './verifier';
const head='a'.repeat(40),base='b'.repeat(40);
const deepFreeze=<T,>(v:T):T=>{if(v&&typeof v==='object'){Object.values(v).forEach(deepFreeze);Object.freeze(v);}return v;};
const lines=(from:number,to:number,tag:string)=>Array.from({length:to-from+1},(_,i)=>`${tag}${from+i}`).join('\n');
const ev=(id:string,side:'head'|'base',startLine:number,endLine:number,o:any={})=>({id:'pe_'+id.repeat(24),repositoryHash:'r'.repeat(64),path:side==='head'?'lib/a.js':'lib/old-a.js',side,revision:side==='head'?head:base,startLine,endLine,rawHash:'w'.repeat(64),contentHash:'h'.repeat(64),content:lines(startLine,endLine,side),completeness:'complete_interval',collection:'exact_blob',clauseIds:['pc_x'],...o});
// One complete modification hunk: before 10-12, after 10-13; line 11 replaced by two lines.
const PATCH='@@ -10,3 +10,4 @@\n ctx\n-old\n+new\n+added\n ctx2';
const hunk=(o:any={})=>({id:'ph_1',path:'lib/a.js',previousPath:'lib/old-a.js',before:{startLine:10,endLine:12},after:{startLine:10,endLine:13},patch:PATCH,complete:true,targets:[{id:'lf_h',side:'head',revision:head},{id:'lf_b',side:'base',revision:base}],...o});
const request=(hunks:any[],selectionSources:any[],extra:any={})=>deepFreeze({stage:'locate',flow:'explore_final_v1',localization:{diff:{policy:'diff_first_v1',citable:false,hunks},selectionSources,omittedCandidates:[],results:[],readOutcomes:[],...extra}} as any);
const sentDiff=(r:any)=>JSON.parse(String(purposeProviderInput(r)[1].content)).localization.diff;

it('omits a complete hunk patch only when sent sources contain every needed line; coordinates, targets and changed line numbers stay; the request is not modified',()=>{
 const sources=[ev('1','head',5,20),ev('2','base',8,12)],r=request([hunk()],sources),before=JSON.stringify(r);
 const [h]=sentDiff(r).hunks;expect(JSON.stringify(r)).toBe(before);expect(r.localization.diff.hunks[0].patch).toBe(PATCH);
 expect(h).toEqual({id:'ph_1',path:'lib/a.js',previousPath:'lib/old-a.js',before:{startLine:10,endLine:12},after:{startLine:10,endLine:13},complete:true,targets:hunk().targets,patchOmitted:'covered_by_selection_sources',coveredBy:[sources[0].id,sources[1].id],removedLines:[[11,11]],addedLines:[[11,12]]});
 // Adjacent sources together cover the range.
 expect(sentDiff(request([hunk()],[ev('3','head',10,11),ev('4','head',12,13),ev('2','base',10,12)])).hunks[0].coveredBy).toHaveLength(3);
 // Additions need only head, deletions only base.
 expect(sentDiff(request([hunk({before:null,patch:'@@ -0,0 +1,2 @@\n+x\n+y',after:{startLine:1,endLine:2}})],[ev('5','head',1,2)])).hunks[0]).toMatchObject({patchOmitted:'covered_by_selection_sources',removedLines:[],addedLines:[[1,2]]});
 expect(sentDiff(request([hunk({after:null,patch:'@@ -4,1 +3,0 @@\n-z',before:{startLine:4,endLine:4}})],[ev('6','base',4,4)])).hunks[0]).toMatchObject({removedLines:[[4,4]],addedLines:[]});
});
it('keeps the patch for incomplete hunks, one-sided, other revision/side/path, partial, truncated or budget-omitted sources, unverified before side and legacy locate',()=>{
 const full=[ev('1','head',10,13),ev('2','base',10,12)];
 const kept:[string,any][]=[
  ['incomplete hunk',request([hunk({complete:false})],full)],
  ['head only for a modification',request([hunk()],[full[0]])],
  ['base only for a modification',request([hunk()],[full[1]])],
  ['other head revision',request([hunk()],[ev('1','head',10,13,{revision:'c'.repeat(40)}),full[1]])],
  ['other side',request([hunk()],[ev('1','head',10,13,{side:'base',revision:base}),full[1]])],
  ['other path',request([hunk()],[ev('1','head',10,13,{path:'lib/b.js'}),full[1]])],
  ['partial range',request([hunk()],[ev('1','head',10,12),full[1]])],
  ['gap between sources',request([hunk()],[ev('3','head',10,10),ev('4','head',12,13),full[1]])],
  ['truncated content',request([hunk()],[ev('1','head',10,13,{content:lines(10,12,'head')}),full[1]])],
  ['source left out by budget',request([hunk()],[full[1]],{omittedCandidates:[{id:full[0].id,reason:'selection_context_budget'}]})],
  ['before side not verified (no base target)',request([hunk({targets:[{id:'lf_h',side:'head',revision:head}]})],full)]];
 for(const [label,r] of kept){const h=sentDiff(r).hunks[0];expect(h.patch,label).toBe(PATCH);expect(h,label).not.toHaveProperty('patchOmitted');}
 const legacy={...request([hunk()],full)};const legacyView=JSON.parse(String(purposeProviderInput({...legacy,flow:undefined})[1].content)).localization.diff;expect(legacyView.hunks[0].patch).toBe(PATCH);
 const final=request([hunk()],full);expect(sentDiff({...final,stage:'assess'})?.hunks[0].patch).toBe(PATCH);
});
it('says to start from core hunks and extend only for needed conditions, exceptions, definitions or test setup',()=>{
 const text=String(purposeProviderInput(request([hunk()],[]))[0].content);
 for(const rule of ['Start by inspecting the core changed hunk ranges','extend a read only when a needed condition, exception, definition or test setup lies outside them','patchOmitted=inspect_source','patchOmitted=covered_by_selection_sources','Do not read every hunk or both sides by default'])expect(text).toContain(rule);
});

// Actual locate path: after reading the hunk ranges, the next round sends coordinates and changed lines instead of the duplicate patch.
const HEAD_CODE='a\nb\ncompile()\nlookup()\nc\n',BASE_CODE='a\nb\nlookup()\nc\n';
const input:any={title:'Compile routes',description:'Compile routes before ready.',taskText:'',url:'https://github.com/example/work/pull/9',repositoryPrivate:false,changedFiles:[{path:'router.js',status:'modified',patch:'@@ -2,2 +2,3 @@\n b\n+compile()\n lookup()'}],checks:[],logs:[],sourceProvenance:{version:1,origin:'github_snapshot',headSha:head,baseSha:base,evidenceCapturedAt:'2026-10-25T00:00:00Z',inputFingerprint:{version:1,algorithm:'sha256',value:'c'.repeat(64),coverage:'github_metadata'}}};
capturePurposeDiffIndex(input,input.changedFiles.map((f:any)=>({filename:f.path,patch:f.patch})),{baseRefSha:base,diffBaseSha:base,headSha:head});
const source=buildPurposeSources(input),spec=compilePurposeSpec(input,{goals:[{sourceRefs:[source.spans[1].id],clauses:[{sourceRefs:[source.spans[1].id],expectedObservable:'Compile routes before ready',conditions:[],exceptions:[],obligation:'required',evidenceNeed:'behavioral'}]}],contextRefs:[source.spans[0].id],unprocessedSourceRefs:[],ambiguities:[]});
const blob=(c:string)=>createHash('sha1').update('blob '+Buffer.byteLength(c)+'\0'+c).digest('hex');
const backend={manifest:async(_s:any,revision:string)=>{const c=revision===head?HEAD_CODE:BASE_CODE;return {repository:'example/work',revision,treeSha:'d'.repeat(40),complete:true,entries:[{path:'router.js',mode:'100644' as const,size:Buffer.byteLength(c),blobSha:blob(c)}]};},readBlob:async(e:any,revision:string)=>{const c=revision===head?HEAD_CODE:BASE_CODE;return {path:e.path,revision,blobSha:e.blobSha,content:c,complete:true,bytesRead:Buffer.byteLength(c)};}};
it('actual locate rounds: initial selective navigation reaches both source revisions, then covered source replaces the patch, with server originals intact',async()=>{
 const seen:any[]=[],id=spec.goals[0].clauses[0].id;
 const provider=async(q:any)=>{seen.push(q);if(q.stage==='locate'){const l=JSON.parse(String(purposeProviderInput(q)[1].content)).localization;
   if(l.round===0)return {actions:['head','base'].map(side=>({targetId:l.diff.hunks[0].targets.find((f:any)=>f.side===side).id,startLine:l.diff.hunks[0][side==='head'?'after':'before'].startLine,endLine:l.diff.hunks[0][side==='head'?'after':'before'].endLine,clauseId:id})),clauses:[],stopReason:'continue'};
   return {actions:[],clauses:[{clauseId:id,evidenceRefs:l.selectionSources.map((e:any)=>e.id),counterEvidenceRefs:[]}],stopReason:'selected'};}
  const ref=q.evidence[0].id;return contract.parsePurposeUnitsWire({units:[{candidateClauseIds:[id],purpose:'Compile routes',implementation:'supports',evidenceRefs:[ref],counterEvidenceRefs:[],changeSummary:{text:'Compile',evidenceRefs:[ref]},scopeNotes:[],readerPoints:[{text:'Routes compile before lookup.',evidenceRefs:[ref]}],evidenceNotes:[]}],contextClauseIds:[]},'purpose_units_v2');};
 const r=await assessPurpose(input,generateVerificationReportV2FromInput(input),{mode:'advisory',flow:'explore_final_v1',finalFormat:'purpose_units_v2',frozenSpec:spec,provider,reportLanguage:'en',readCurrentInput:async()=>input,localization:{mode:'ai',backend}} as any);
 expect(r.report.purposeReview).toBeTruthy();
 const [round0,round1]=seen.filter(q=>q.stage==='locate').map(q=>JSON.parse(String(purposeProviderInput(q)[1].content)).localization);
 expect(round0.diff.hunks[0]).not.toHaveProperty('patch');expect(round0.diff.hunks[0].patchOmitted).toBe('inspect_source');
 expect(round1.diff.hunks[0]).toMatchObject({before:{startLine:2,endLine:3},after:{startLine:2,endLine:4},patchOmitted:'covered_by_selection_sources',removedLines:[],addedLines:[[3,3]]});
 expect(round1.diff.hunks[0].coveredBy.sort()).toEqual(round1.selectionSources.map((e:any)=>e.id).sort());
 expect(round1.selectionSources.find((e:any)=>e.side==='head').content).toBe('b\ncompile()\nlookup()');
 // Server objects keep the patch.
 expect(getPurposeDiffIndex(input).hunks[0].patch).toContain('+compile()');expect(seen.find(q=>q.stage==='locate'&&q.localization.round===1).localization.diff.hunks[0].patch).toContain('+compile()');
});
