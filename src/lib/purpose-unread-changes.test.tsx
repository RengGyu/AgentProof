import {expect,it,vi} from 'vitest';
import {createHash} from 'node:crypto';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {deriveUnreadChanges} from './purpose-unread-changes';
import {capturePurposeDiffIndex,getPurposeDiffIndex} from './purpose-github';
import {isPurposeReview} from './purpose-summary';
import {buildPurposeSources,compilePurposeSpec} from './purpose-spec';
import {assessPurpose} from './purpose-assessment';
import {parsePurposeUnitsWire} from './purpose-contract';
import type {PurposeCoverage,PurposeReview} from './purpose-contract';
import type {PullRequestInput} from './types';
import {generateVerificationReportV2FromInput} from './verifier';
import {prepareTenantDetailReportForStorage} from './server-report-store';
import {projectTenantPersistedReport,validateTenantPersistedReport} from './tenant-report-validation';
import {formatPurposeReview} from './shared-report-copy';
import {ReportTopSummary} from '../components/ReportTopSummary';
const head='a'.repeat(40),base='b'.repeat(40);
const patch='@@ -20,2 +20,2 @@ fn start_worker()\n-old\n-old\n+new\n+new';
function fixture(paths=['src/unread.rs']){
 const input={title:'Keep work',description:'Keep queued work until complete.',taskText:'',url:'https://github.com/acme/work/pull/1',repositoryPrivate:false,
 changedFiles:paths.map(path=>({path,status:'modified',patch})),checks:[],logs:[],sourceProvenance:{version:1,origin:'github_snapshot',headSha:head,baseSha:base,evidenceCapturedAt:'2026-11-15T00:00:00Z',inputFingerprint:{version:1,algorithm:'sha256',value:'c'.repeat(64),coverage:'github_metadata'}}} as PullRequestInput;
 capturePurposeDiffIndex(input,input.changedFiles.map(f=>({filename:f.path,patch:f.patch})),{headSha:head,baseRefSha:base,diffBaseSha:base});return input;
}
const collection=(path:string,startLine:number,endLine:number,side:'head'|'base'='head',revision=head):PurposeCoverage['collection']=>({changedPaths:[{path,side,revision,state:'acquired',ranges:[{startLine,endLine}]}],accessFailures:[],explorationCallExhausted:false,searchActions:0});
const derive=(input:PullRequestInput,c?:PurposeCoverage['collection'])=>deriveUnreadChanges(input.changedFiles,getPurposeDiffIndex(input),head,base,c);
it('records deterministic unread paths, actual hunk ranges and header context without source text',()=>{
 const input=fixture(),before=JSON.stringify(input),out=derive(input);
 expect(out).toEqual([{path:'src/unread.rs',source:'diff_and_source_collection',confidence:'high',reason:'no_acquired_hunk_overlap',hunks:[{id:expect.stringMatching(/^ph_/),before:{startLine:20,endLine:21},after:{startLine:20,endLine:21},context:'fn start_worker()'}]}]);
 expect(JSON.stringify(out)).not.toContain('+new');expect(JSON.stringify(input)).toBe(before);
});
it('requires an acquired original-source interval overlapping a changed hunk, at the matching side/revision',()=>{
 const input=fixture(),path=input.changedFiles[0].path;
 expect(derive(input,collection(path,21,22))).toEqual([]);
 expect(derive(input,collection(path,1,19))).toHaveLength(1);
 expect(derive(input,collection(path,22,30))).toHaveLength(1);
 expect(derive(input,collection(path,20,21,'head',base))).toHaveLength(1);
 expect(derive(input,collection(path,20,21,'base',base))).toEqual([]);
 const c=collection(path,20,21)!;c.changedPaths[0].state='unread';expect(derive(input,c)).toHaveLength(1);
});
it('uses all acquired collection ranges, including omitted sources, and respects rename and deletion coordinates',()=>{
 const input=fixture(['src/new.rs']);input.changedFiles[0].previousPath='src/old.rs';
 capturePurposeDiffIndex(input,[{filename:'src/new.rs',previous_filename:'src/old.rs',patch}],{headSha:head,baseRefSha:base,diffBaseSha:base});
 expect(derive(input,collection('src/old.rs',20,20,'base',base))).toEqual([]);
 capturePurposeDiffIndex(input,[{filename:'src/new.rs',previous_filename:'src/old.rs',patch:'@@ -20,2 +19,0 @@ fn removed()\n-old\n-old'}],{headSha:head,baseRefSha:base,diffBaseSha:base});
 expect(derive(input)[0].hunks[0].after).toBeNull();expect(derive(input,collection('src/old.rs',20,20,'base',base))).toEqual([]);
 capturePurposeDiffIndex(input,[{filename:'src/new.rs',previous_filename:'src/old.rs',patch}]);
 expect(derive(input,collection('src/old.rs',20,20,'base',base))).toHaveLength(1);
});
it('reuses implementation roles and keeps unknown diff ranges visible instead of silently omitting a file',()=>{
 const input=fixture(['src/main.rs','src/check.test.ts','tests/run.py','docs/example.ts','CHANGELOG.md','pnpm-lock.yaml','src/main.generated.ts','generated/run.rs','dist/run.js','vendor/run.rs']);
 expect(derive(input).map(c=>c.path)).toEqual(['src/main.rs']);
 capturePurposeDiffIndex(input,[]);expect(derive(input)).toEqual([expect.objectContaining({path:'src/main.rs',hunks:[]})]);
});
it('a file is covered by any acquired overlapping hunk; unrelated region reads do not count',()=>{
 const input=fixture();capturePurposeDiffIndex(input,[{filename:'src/unread.rs',patch:patch+'\n@@ -40 +40 @@ fn finish()\n-old\n+new'}],{headSha:head,baseRefSha:base,diffBaseSha:base});
 expect(derive(input,collection('src/unread.rs',40,40))).toEqual([]);
 expect(derive(input,collection('src/unread.rs',25,30))[0].hunks).toHaveLength(2);
});
const id='pc_'+'1'.repeat(24),goal='pg_'+'2'.repeat(24),ref='pe_'+'3'.repeat(24);
function review():PurposeReview{return {version:1,flow:'explore_final_v1',locale:'ko',headSha:head,baseSha:base,clauses:[{clauseId:id,goalId:goal,purpose:'작업 유지',implementation:'supports',changeDescriptions:[{text:'작업을 유지합니다.',evidenceRefs:[ref]}],testDescriptions:[]}],references:[{id:ref,path:'src/core.ts',side:'head',revision:head,startLine:1,endLine:2}]};}
it('keeps every notice in persisted JSON and only the bounded first five files in the collapsed top, with an exact remainder',()=>{
 const r=review();r.unreadChanges=derive(fixture(Array.from({length:8},(_,i)=>`src/unread-${i}.rs`)));
 expect(isPurposeReview(r)).toBe(true);const before=JSON.stringify(r);
 const html=renderToStaticMarkup(createElement(ReportTopSummary,{report:{purposeReview:r} as any}));
 const visible=html.replace(/<tr class="report-purpose-row-detail"[\s\S]*?<\/tr>/g,'').replace(/<details[\s\S]*?<\/details>/g,'');
 // E89: the screen folds the notice to one line with the file count; opened, it lists paths only (ranges and context stay in the exports).
 expect(visible).not.toContain('src/unread-0.rs');expect(html).toContain('<summary>확인하지 않은 파일 8개</summary>');expect(html).toContain('외 3개');expect(html).not.toContain('20-21');expect(html).not.toContain('fn start_worker()');
 for(let i=0;i<5;i++)expect(html).toContain(`src/unread-${i}.rs`);
 for(let i=5;i<8;i++)expect(html).not.toContain(`src/unread-${i}.rs`);
 expect(html).toContain('aria-expanded="false"');expect(JSON.stringify(r)).toBe(before);
 for(const format of ['text','markdown'] as const){const copy=formatPurposeReview(r,{format,part:'main'});expect(copy).toContain('확인하지 않은 변경');for(let i=0;i<8;i++)expect(copy).toContain(`src/unread-${i}.rs`);}
 const restored=JSON.parse(before);expect(isPurposeReview(restored)).toBe(true);expect(restored.unreadChanges).toHaveLength(8);
});
it('accepts legacy reports and validates new notice boundaries without weakening the old contract',()=>{
 const r=review();expect(isPurposeReview(r)).toBe(true);r.unreadChanges=derive(fixture());expect(isPurposeReview(r)).toBe(true);
 for(const edit of [(v:any)=>v.unreadChanges[0].path='../secret.rs',(v:any)=>v.unreadChanges[0].hunks[0].after.endLine=1,(v:any)=>v.unreadChanges[0].hunks[0].context='unsafe\ncontext',(v:any)=>v.unreadChanges[0].modelVerdict='supports',(v:any)=>v.unreadChanges.push(v.unreadChanges[0])]){const v=structuredClone(r);edit(v);expect(isPurposeReview(v)).toBe(false);}
});
it('active assessment adds notices after final model input and preserves judgments, calls, reads, and tenant storage',async()=>{
 const input=fixture(['src/core.ts','src/unread.rs']);input.changedFiles[0].patch='@@ -1,2 +1,2 @@\n-old\n-old\n+new\n+new';
 capturePurposeDiffIndex(input,input.changedFiles.map(f=>({filename:f.path,patch:f.patch})),{headSha:head,baseRefSha:base,diffBaseSha:base});
 const sources=buildPurposeSources(input),s=sources.spans[0].id,spec=compilePurposeSpec(input,{goals:[{sourceRefs:[s],clauses:[{sourceRefs:[s],expectedObservable:'Keep queued work',conditions:[],exceptions:[],obligation:'required',evidenceNeed:'behavioral'}]}],contextRefs:sources.spans.slice(1).map(s=>s.id),unprocessedSourceRefs:[],ambiguities:[]}),clause=spec.goals[0].clauses[0].id;
 const content='retain()\nkeep()',blobSha=createHash('sha1').update('blob '+Buffer.byteLength(content)+'\0'+content).digest('hex');
 const readBlob=vi.fn(async(e:any,revision:string)=>({path:e.path,revision,blobSha:e.blobSha,content,complete:true,bytesRead:Buffer.byteLength(content)}));
 const provider=vi.fn(async(q:any)=>{expect(JSON.stringify(q)).not.toContain('unreadChanges');if(q.stage==='locate'){const l=q.localization;return l.round===0?{actions:[{targetId:l.initial.changed.find((f:any)=>f.path==='src/core.ts'&&f.side==='head').id,startLine:1,endLine:2,clauseId:clause}],clauses:[],stopReason:'continue'}:{actions:[],clauses:[{clauseId:clause,evidenceRefs:l.selectionSources.map((e:any)=>e.id),counterEvidenceRefs:[]}],stopReason:'selected'};}
 const refs=[q.evidence[0].id];return parsePurposeUnitsWire({units:[{candidateClauseIds:[clause],purpose:'Keep queued work',implementation:'supports',evidenceRefs:refs,counterEvidenceRefs:[],changeSummary:{text:'Queued work is retained.',evidenceRefs:refs},scopeNotes:[],readerPoints:[{text:'Queued work stays pending.',evidenceRefs:refs}],evidenceNotes:[]}],contextClauseIds:[]},'purpose_units_v2');});
 const result=await assessPurpose(input,generateVerificationReportV2FromInput(input),{mode:'advisory',flow:'explore_final_v1',finalFormat:'purpose_units_v2',frozenSpec:spec,provider,reportLanguage:'ko',readCurrentInput:async()=>input,localization:{mode:'ai',backend:{manifest:async(_s:any,revision:string)=>({repository:'acme/work',revision,treeSha:'d'.repeat(40),complete:true,entries:input.changedFiles.map(f=>({path:f.path,mode:'100644' as const,size:Buffer.byteLength(content),blobSha}))}),readBlob}}});
 const r=result.report.purposeReview!;expect(r.unreadChanges?.map(c=>c.path)).toEqual(['src/unread.rs']);expect(r.clauses[0].implementation).toBe('supports');expect(result.assessment!.goals[0].clauseResults[0].implementation).toBe('supports');expect(result.report.purposeAssessmentSummary!.goals[0].implementation).toBe('supports');
 expect(provider.mock.calls.map(c=>c[0].stage)).toEqual(['locate','locate','assess']);expect(readBlob).toHaveBeenCalledTimes(1);expect(isPurposeReview(r)).toBe(true);
 const persisted=projectTenantPersistedReport(prepareTenantDetailReportForStorage(result.report,'verified_agentproof','synthetic-unread-test-signing-secret-32'),'synthetic-unread-test-signing-secret-32');expect(validateTenantPersistedReport(persisted,'synthetic-unread-test-signing-secret-32').valid).toBe(true);expect(persisted.purposeReview).toEqual(r);
});
