import {expect,it} from 'vitest';
import {purposeChangeStatuses} from './purpose-diff-facts';
import {capturePurposeDiffIndex} from './purpose-github';
import {normalizePurposeUnitsV2,purposeUnitPassedQualifiers,purposeUnitUnmodifiedQualifiers} from './purpose-contract';
import {purposeProviderInput} from './purpose-provider';

const head='a'.repeat(40),base='b'.repeat(40);
type F={path:string;previousPath?:string;status?:any;patch?:string;additions?:number;deletions?:number};
// Lines 10-14 hold one replacement, two added lines, and context. Later lines shift by two.
const patch='@@ -10,3 +10,5 @@\n keep\n-old\n+new\n+more\n+extra\n tail';
const counts={additions:3,deletions:1};
function statuses(files:F[],ev:Array<{side?:'head'|'base';path?:string;from:number;to:number;revision?:string;completeness?:string}>,comparison:any={baseRefSha:base,diffBaseSha:base,headSha:head},provenance?:any){
 const input:any={url:'u',changedFiles:files.map(f=>({status:'modified',...f})),...(provenance?{sourceProvenance:provenance}:{})};
 capturePurposeDiffIndex(input,files.map(f=>({filename:f.path,previous_filename:f.previousPath,patch:f.patch})),comparison);
 const evidence=ev.map((e,i)=>({id:'e'+i,path:e.path??'a.ts',side:e.side??'head',revision:e.revision??(e.side==='base'?base:head),startLine:e.from,endLine:e.to,completeness:e.completeness??'complete_interval'})) as any;
 const m=purposeChangeStatuses(input,evidence);return evidence.map((e:any)=>m.get(e.id));
}
const file=(x:Partial<F>={}):F=>({path:'a.ts',patch,...counts,...x});
it('W6-1 separates untouched, touched and wholly added intervals, with hunk edges counted as touched',()=>{
 expect(statuses([file()],[{from:1,to:9},{from:1,to:10},{from:14,to:20},{from:15,to:20},{from:11,to:13},{from:11,to:14}])).toEqual(['unmodified','modified','modified','unmodified','added','modified']);
});
it('W6-1 uses each side\'s own line numbers after a shift',()=>{
 expect(statuses([file()],[{side:'base',from:13,to:20},{side:'base',from:12,to:20},{side:'head',from:13,to:20}])).toEqual(['unmodified','modified','modified']);
});
it('W6-1 follows a rename by its own path on each side, and never trusts a rename without a patch',()=>{
 const renamed=file({path:'new.ts',previousPath:'old.ts',status:'renamed'});
 expect(statuses([renamed],[{path:'new.ts',from:1,to:5},{side:'base',path:'old.ts',from:1,to:5},{path:'old.ts',from:1,to:5},{side:'base',path:'new.ts',from:1,to:5}])).toEqual(['unmodified','unmodified',undefined,undefined]);
 expect(statuses([{path:'new.ts',previousPath:'old.ts',status:'renamed',additions:0,deletions:0}],[{path:'new.ts',from:1,to:5}])).toEqual([undefined]);
});
it('W6-1 handles added and removed files',()=>{
 expect(statuses([{path:'a.ts',status:'added',patch:'@@ -0,0 +1,3 @@\n+x\n+y\n+z',additions:3,deletions:0}],[{from:1,to:3}])).toEqual(['added']);
 expect(statuses([{path:'a.ts',status:'removed',patch:'@@ -1,2 +0,0 @@\n-x\n-y',additions:0,deletions:2}],[{side:'base',from:1,to:2}])).toEqual(['modified']);
});
it.each([
 ['an incomplete hunk',file({patch:'@@ -10,3 +10,5 @@\n keep\n-old\n+new'})],
 ['a missing later hunk (line counts disagree)',file({additions:40})],
 ['unknown line counts',file({additions:undefined,deletions:undefined})],
 ['no patch',file({patch:undefined})],
 ['a pure deletion with no current range',file({patch:'@@ -10,2 +9,0 @@\n-x\n-y',additions:0,deletions:2})],
])('W6-1 gives no status for %s',(_n,f)=>{expect(statuses([f],[{from:1,to:5},{from:30,to:40}])).toEqual([undefined,undefined]);});
it('W6-1 gives no status without a verified comparison, for another revision, a partial interval, or an ambiguous path',()=>{
 expect(statuses([file()],[{from:1,to:5}],null as any)).toEqual([undefined]);
 expect(statuses([file()],[{from:1,to:5,revision:'c'.repeat(40)},{from:1,to:5,completeness:'partial'},{path:'other.ts',from:1,to:5}])).toEqual([undefined,undefined,undefined]);
 expect(statuses([file(),file()],[{from:1,to:5}])).toEqual([undefined]);
});

// E86 S2a: the collector's proof that the changed-file list is whole for this head.
const whole=(x:any={})=>({version:1,origin:'github_snapshot',headSha:head,baseSha:base,changedFileInventory:{version:1,completeness:'complete',headSha:head},...x});
it('E86 S2a gives unmodified to an interval in a file the PR does not touch, on either side, when the list is proven complete',()=>{
 expect(statuses([file()],[{path:'other.ts',from:1,to:5},{side:'base',path:'other.ts',from:1,to:5}],undefined,whole())).toEqual(['unmodified','unmodified']);
 // The revision, interval completeness and comparison checks still apply first.
 expect(statuses([file()],[{path:'other.ts',from:1,to:5,revision:'c'.repeat(40)},{side:'base',path:'other.ts',from:1,to:5,revision:head},{path:'other.ts',from:1,to:5,completeness:'partial'}],undefined,whole())).toEqual([undefined,undefined,undefined]);
 expect(statuses([file()],[{path:'other.ts',from:1,to:5}],null as any,whole())).toEqual([undefined]);
 expect(statuses([file()],[{side:'base',path:'other.ts',from:1,to:5}],{baseRefSha:base,diffBaseSha:'d'.repeat(40),headSha:head},whole())).toEqual([undefined]);
});
it.each([
 ['no provenance',undefined],
 ['an incomplete list',whole({changedFileInventory:{version:1,completeness:'incomplete',headSha:head}})],
 ['a list for another head',whole({changedFileInventory:{version:1,completeness:'complete',headSha:'c'.repeat(40)}})],
 ['provenance for another head',whole({headSha:'c'.repeat(40)})],
 ['a pasted input',whole({origin:'pasted'})],
])('E86 S2a gives no status to an untouched file with %s',(_n,p)=>{
 expect(statuses([file()],[{path:'other.ts',from:1,to:5},{side:'base',path:'other.ts',from:1,to:5}],undefined,p)).toEqual([undefined,undefined]);
});
it('E86 S2a treats both paths of a rename as changed, and a rename without its previous path as an incomplete list',()=>{
 const renamed=file({path:'new.ts',previousPath:'old.ts',status:'renamed'});
 expect(statuses([renamed],[{path:'old.ts',from:1,to:5},{side:'base',path:'new.ts',from:1,to:5},{side:'base',path:'old.ts',from:1,to:5},{path:'new.ts',from:1,to:5}],undefined,whole())).toEqual([undefined,undefined,'unmodified','unmodified']);
 expect(statuses([file({path:'new.ts',status:'renamed'})],[{path:'other.ts',from:1,to:5}],undefined,whole())).toEqual([undefined]);
 // A listed file without a usable patch stays without status.
 expect(statuses([file(),{path:'bin.dat',status:'modified'}],[{path:'bin.dat',from:1,to:5}],undefined,whole())).toEqual([undefined]);
});
it('E86 S2a leaves every interval in a changed file exactly as before',()=>{
 const cases:Array<[F[],any[]]>=[
  [[file()],[{from:1,to:9},{from:1,to:10},{from:14,to:20},{from:15,to:20},{from:11,to:13},{from:11,to:14},{side:'base',from:13,to:20},{side:'base',from:12,to:20}]],
  [[{path:'a.ts',status:'added',patch:'@@ -0,0 +1,3 @@\n+x\n+y\n+z',additions:3,deletions:0}],[{from:1,to:3}]],
  [[{path:'a.ts',status:'removed',patch:'@@ -1,2 +0,0 @@\n-x\n-y',additions:0,deletions:2}],[{side:'base',from:1,to:2}]],
  [[file({patch:'@@ -10,3 +10,5 @@\n keep\n-old\n+new'})],[{from:1,to:5},{from:30,to:40}]],
  [[file({additions:40})],[{from:1,to:5}]],
  [[file({patch:undefined})],[{from:1,to:5}]],
  [[file(),file()],[{from:1,to:5}]],
 ];
 for(const [files,ev] of cases)expect(statuses(files,ev,undefined,whole())).toEqual(statuses(files,ev));
});

const h='pe_'+'1'.repeat(24),b='pe_'+'2'.repeat(24),h2='pe_'+'3'.repeat(24);
const spec:any={version:1,sourceBundleHash:'x',headSha:head,baseSha:base,unprocessedSourceRefs:[],ambiguities:[],goals:[{id:'g',sourceRefs:['s'],authority:'authoritative',clauses:[{id:'m',sourceRefs:['s'],canonicalRequirementIds:[],expectedObservable:'M',conditions:['Existing output is unchanged'],exceptions:[],obligation:'required',evidenceNeed:'static'}]}]};
const ev=(id:string,side:'head'|'base')=>({id,path:'a.ts',side,revision:side==='head'?head:base,startLine:1,endLine:2,content:'x',clauseIds:['m'],completeness:'complete_interval',collection:'exact_blob'});
function gate(refs:string[],options:{comparison?:string;verdict?:string;unmodified?:string[];diffBase?:string|null}={}){
 const p=normalizePurposeUnitsV2({units:[{candidateClauseIds:['m'],purpose:'M',implementation:'supports',testRelation:'unknown',evidenceRefs:[h],counterEvidenceRefs:[],changeObservations:[{basis:'model_interpretation',text:'t',evidenceRefs:[h]}],testObservations:[],remainingQuestions:[],intentRelations:[],
  qualifierVerdicts:[{qualifierId:'m:condition:0',implementation:options.verdict??'supports',evidenceRefs:refs,comparison:options.comparison??'preservation'}]}],contextClauseIds:[]},spec,[ev(h,'head'),ev(h2,'head'),ev(b,'base')] as any,[],{spans:[]} as any,'member_comparison_v2',options.diffBase===null?undefined:options.diffBase??base,new Set(options.unmodified??[]));
 return {fit:p.units[0].implementation,passed:purposeUnitPassedQualifiers(p.units[0]).has('m:condition:0'),shown:purposeUnitUnmodifiedQualifiers(p.units[0]).has('m:condition:0')};
}
it('W6-2 accepts untouched current lines in place of a repeated base citation, for preservation only',()=>{
 expect(gate([h],{unmodified:[h]})).toEqual({fit:'supports',passed:true,shown:true});
 expect(gate([h])).toEqual({fit:'unknown',passed:false,shown:false});
 expect(gate([h,h2],{unmodified:[h]})).toEqual({fit:'unknown',passed:false,shown:false}); // one cited interval was touched
 expect(gate([h,b])).toEqual({fit:'supports',passed:true,shown:false}); // a real base citation still works as before
 expect(gate([h],{unmodified:[h],comparison:'current'})).toEqual({fit:'unknown',passed:false,shown:false}); // explicit prior-state wording still requires a preservation comparison
});
it('W6-2 never turns the model\'s own verdict around, and needs a current citation and a verified base',()=>{
 expect(gate([h],{unmodified:[h],verdict:'unknown'}).passed).toBe(false);
 expect(gate([h],{unmodified:[h],verdict:'contradicts'}).passed).toBe(false);
 expect(gate([h],{unmodified:[h],comparison:'uncertain'}).passed).toBe(false);
 expect(gate([b],{unmodified:[h]}).passed).toBe(false);
 expect(gate([h],{unmodified:[h],diffBase:null}).passed).toBe(false);
});
it('W6 sends the fact with the evidence it describes',()=>{
 const user=JSON.parse((purposeProviderInput({stage:'assess',flow:'explore_final_v1',finalFormat:'purpose_units_v2',qualifierAssessment:'member_comparison_v2',sources:{documents:[],spans:[]},spec,evidence:[{...ev(h,'head'),changeStatus:'unmodified'},ev(b,'base')]} as any) as any)[1].content);
 expect(user.evidence.map((e:any)=>e.changeStatus)).toEqual(['unmodified',undefined]);
});
it('E86 S2a lets a preservation verdict citing only head lines of an untouched file pass the unchanged gate',()=>{
 const input:any={url:'u',changedFiles:[{status:'modified',...file()}],sourceProvenance:whole()};
 capturePurposeDiffIndex(input,[{filename:'a.ts',patch}],{baseRefSha:base,diffBaseSha:base,headSha:head});
 const untouched={...ev(h,'head'),path:'other.ts'},evidence=[untouched,ev(b,'base')] as any;
 const run=(inp:any)=>{
  const unmodified=new Set([...purposeChangeStatuses(inp,evidence)].filter(([,s])=>s==='unmodified').map(([id])=>id));
  const p=normalizePurposeUnitsV2({units:[{candidateClauseIds:['m'],purpose:'M',implementation:'supports',testRelation:'unknown',evidenceRefs:[h],counterEvidenceRefs:[],changeObservations:[{basis:'model_interpretation',text:'t',evidenceRefs:[h]}],testObservations:[],remainingQuestions:[],intentRelations:[],
   qualifierVerdicts:[{qualifierId:'m:condition:0',implementation:'supports',evidenceRefs:[h],comparison:'preservation'}]}],contextClauseIds:[]},spec,evidence,[],{spans:[]} as any,'member_comparison_v2',base,unmodified);
  return {fit:p.units[0].implementation,passed:purposeUnitPassedQualifiers(p.units[0]).has('m:condition:0')};
 };
 expect(run(input)).toEqual({fit:'supports',passed:true});
 // Without the completeness proof the same answer is held back, as before.
 const unproven:any={...input,sourceProvenance:undefined};
 capturePurposeDiffIndex(unproven,[{filename:'a.ts',patch}],{baseRefSha:base,diffBaseSha:base,headSha:head});
 expect(run(unproven)).toEqual({fit:'unknown',passed:false});
});
