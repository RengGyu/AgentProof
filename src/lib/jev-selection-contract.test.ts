import { expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import { prepareJevSelection, applyJevSelection, type JevSelectionContext } from './jev-selection-contract';
import { reviewArtifactId } from './review-navigation-diagnostics';
import { extractReviewSnippets } from './review-snippets';
import { enrichReviewNavigation, validReviewNavigation, type ReviewNavigationRequest } from './review-intent';
import { generateVerificationReportV2FromInput } from './verifier';
import type { PullRequestInput } from './types';
const head='a'.repeat(40),base='b'.repeat(40);
const artifact=(n:number,kind:'code'|'test'='code',goalIds=['goal_1'])=>{
 const content=`function work${n}() { return mainValue${n}; }`,hash=createHash('sha256').update(content).digest('hex');
 const data={path:`${kind==='test'?'tests':'src'}/work${n}.ts`,revision:head,side:'head' as const,startLine:1,endLine:1,hash,kind,origin:'snapshot' as const,content,goalIds};
 return {...data,id:reviewArtifactId(data)};
};
const context=(count=2):JevSelectionContext=>({repositoryPrivate:false,headSha:head,baseSha:base,protectedIds:[],packet:{stage:'ranking',model:'unchanged-final',sources:[],goals:[],artifacts:Array.from({length:count},(_,i)=>artifact(i)),inventory:[],capabilities:{readPaths:false,searchScope:'supplied_artifacts',wholeRepository:false}},candidates:[artifact(99)]});

it('adds one supplied interval and preserves the final model and original packet',()=>{
 const c=context(),p=prepareJevSelection(c)!;
 const r=applyJevSelection(c,p.proposals[0]);
 expect(r.accepted).toBe(true);expect(r.artifacts.map(a=>a.id)).toEqual([...c.packet.artifacts.map(a=>a.id),artifact(99).id]);
 expect(c.packet.artifacts).toHaveLength(2);expect(c.packet.model).toBe('unchanged-final');
});
it('allows at most one replacement and refuses protected IDs or lost goal/kind coverage',()=>{
 const c=context(16);c.protectedIds=c.packet.artifacts.slice(0,15).map(a=>a.id);
 const proposal=prepareJevSelection(c)!.proposals[0];expect(proposal.removeId).toBe(c.packet.artifacts[15].id);
 expect(applyJevSelection(c,proposal).artifacts).toHaveLength(16);
 expect(applyJevSelection(c,{addId:artifact(99).id,removeId:c.packet.artifacts[0].id}).accepted).toBe(false);
 c.packet.artifacts[15]={...c.packet.artifacts[15],goalIds:['goal_2']};
 expect(applyJevSelection(c,proposal).accepted).toBe(false);
 c.protectedIds=c.packet.artifacts.map(a=>a.id);expect(prepareJevSelection(c)).toBeNull();
});
it('refuses stale, non-redacted, forged and oversized artifacts without mutating baseline',()=>{
 for(const candidate of [{...artifact(99),revision:base},{...artifact(99),content:'password="secret-value"'},{...artifact(99),id:'forged'}, {...artifact(99),endLine:200}]){
 const c=context();c.candidates=[candidate];expect(prepareJevSelection(c)).toBeNull();expect(applyJevSelection(c,{addId:candidate.id,removeId:null}).accepted).toBe(false);
 }
 expect(prepareJevSelection({...context(),repositoryPrivate:true})).toBeNull();
});
it('keeps exact serialized UTF-8 bytes at 48k and rejects the next byte without truncation',()=>{
 const content=(a:ReviewNavigationRequest['artifacts'][number],value:string)=>{const next={...a,content:value,hash:createHash('sha256').update(value).digest('hex')};return {...next,id:reviewArtifactId(next)};};
 const c=context(5);c.packet.artifacts=c.packet.artifacts.map(a=>content(a,'é'.repeat(3800)));
 c.protectedIds=c.packet.artifacts.map(a=>a.id);
 let extra=content(artifact(99),'é'.repeat(3800));
 let remaining=48000-Buffer.byteLength(JSON.stringify([...c.packet.artifacts,extra]));
 expect(remaining).toBeGreaterThan(0);
 c.packet.artifacts=c.packet.artifacts.map(a=>{const size=Math.min(remaining,8000-Buffer.byteLength(a.content));remaining-=size;return content(a,a.content+'x'.repeat(size));});
 expect(remaining).toBe(0);c.protectedIds=c.packet.artifacts.map(a=>a.id);c.candidates=[extra];
 const proposal={addId:extra.id,removeId:null};
 expect(applyJevSelection(c,proposal).accepted).toBe(true);
 expect(Buffer.byteLength(JSON.stringify(applyJevSelection(c,proposal).artifacts))).toBe(48000);
 c.candidates=[content(extra,extra.content+'x')];
 expect(applyJevSelection(c,{addId:c.candidates[0].id,removeId:null}).accepted).toBe(false);expect(prepareJevSelection(c)).toBeNull();
});
it('captures bounded pre-budget candidates without changing normal snippet selection',async()=>{
 const content=Array.from({length:24},(_,n)=>`function work${n}() { return mainValue${n}; }`).join('\n');
 const files=[{path:'src/work.ts',headSha:head,content}],goals=[{id:'goal_1',terms:['main'],anchors:[]}];
 let candidates:unknown[]=[];
 const normal=await extractReviewSnippets(files,goals);
 const observed=await extractReviewSnippets(files,goals,undefined,pool=>{candidates=pool;});
 expect(observed).toEqual(normal);expect(candidates.length).toBeGreaterThan(observed.snippets.length);expect(candidates.length).toBeLessThanOrEqual(64);
});

it('runs opt-in once and exposes a pre-snippet-budget interval to the final model and local validator',async()=>{
 const content=Array.from({length:24},(_,n)=>`function work${n}() { return mainValue${n}; }`).join('\n');
 const i:PullRequestInput={title:'Inspect main behavior',taskSource:'task',taskText:'Inspect main behavior',description:'',url:'https://github.com/example/repo/pull/1',repositoryPrivate:false,changedFiles:[{path:'src/work.ts',status:'modified',patch:''}],checks:[],logs:[],sourceProvenance:{version:1,origin:'github_snapshot',headSha:head,baseSha:base,evidenceCapturedAt:'2026-10-06T00:00:00Z',inputFingerprint:{version:1,algorithm:'sha256',value:'c'.repeat(64),coverage:'github_metadata'}}};
 let supplements=0,chosen:string|undefined,final:ReviewNavigationRequest|undefined;
 const r=await enrichReviewNavigation(i,generateVerificationReportV2FromInput(i),{model:'fixture',readArtifacts:async paths=>paths.map(path=>({path,headSha:head,content})),selectionExperiment:async c=>{
 supplements++;const p=prepareJevSelection(c);expect(p).not.toBeNull();chosen=p!.proposals[0].addId;return p!.proposals[0];
 },provider:async q=>{
 if(q.stage==='intent')return {goals:[{summary:'Inspect main behavior',emphasis:'primary',sourceRefs:[q.sources[0].spans[0].id],facets:[],openQuestions:[]}],unprocessed:[]};
 final=q;return {rankings:q.goals.map(g=>({goalId:g.id,firstInspection:chosen??q.artifacts[0].id,candidates:[{artifactId:chosen??q.artifacts[0].id,relevance:'relevant',whyInspect:'Inspect bounded supplied logic',reviewQuestion:'Does the supplied interval support this goal?',uncertainty:'Not executed'}],uncertainty:[]})),readPaths:[]};
 }});
 expect(supplements).toBe(1);expect(final!.artifacts.some(a=>a.id===chosen)).toBe(true);expect(r.reviewCandidates?.navigation?.goals[0].firstInspection).toBe(chosen);expect(validReviewNavigation(r.reviewCandidates?.navigation)).toBe(true);
});

it('slims metadata with closed aliases, preserves all source and caps candidates in supplied order',()=>{
 const c=context(16);c.candidates=Array.from({length:9},(_,i)=>artifact(100+i));
 const before=structuredClone(c),p=prepareJevSelection(c)!;
 expect(p.proposals).toHaveLength(4);expect(p.excluded).toBe(5);
 expect(p.proposals.map(x=>x.addId)).toEqual(c.candidates.slice(0,4).map(a=>a.id));
 expect(p.request.state.baseline.map(a=>a.content)).toEqual(c.packet.artifacts.map(a=>a.content));
 expect(p.request.state.candidates.map(a=>a.content)).toEqual(c.candidates.slice(0,4).map(a=>a.content));
 expect(p.request.state.goals).toEqual(c.packet.goals);expect(c).toEqual(before);
 expect(p.request.state.baseline[0].id).toBe('a0');expect(p.request.state.candidates[0].id).toBe('a16');
 expect(p.request.questions.selection.criteria.option_1).toEqual({add:'a16',remove:'a15'});
 expect(JSON.stringify(p.request)).not.toContain(c.packet.artifacts[0].revision);
 expect(JSON.stringify(p.request)).not.toContain(c.packet.artifacts[0].id);
 expect(Buffer.byteLength(JSON.stringify(p.request))).toBeLessThanOrEqual(40000);
 for(let i=0;i<c.packet.artifacts.length;i++)for(const k of ['path','side','startLine','endLine','kind','origin','goalIds','content'] as const)expect(p.request.state.baseline[i][k]).toEqual(c.packet.artifacts[i][k]);
});
it('reports oversize baseline as a local no-op and skips oversized whole candidates without truncation',()=>{
 const replace=(a:ReviewNavigationRequest['artifacts'][number],content:string)=>{const next={...a,content,hash:createHash('sha256').update(content).digest('hex')};return {...next,id:reviewArtifactId(next)};};
 const c=context(5);c.packet.artifacts=c.packet.artifacts.map(a=>replace(a,'x'.repeat(7300)));
 c.protectedIds=c.packet.artifacts.map(a=>a.id);c.candidates=[replace(artifact(98),'x'.repeat(7300)),artifact(99)];
 const d:NonNullable<Parameters<typeof prepareJevSelection>[1]>={};const p=prepareJevSelection(c,d)!;
 expect(p.proposals.map(x=>x.addId)).toEqual([artifact(99).id]);expect(p.excluded).toBe(1);expect(d.reason).toBe('ready');
 expect(p.request.state.baseline.map(a=>a.content)).toEqual(c.packet.artifacts.map(a=>a.content));
 c.packet.artifacts=c.packet.artifacts.map(a=>replace(a,'x'.repeat(7900)));const before=structuredClone(c);
 expect(prepareJevSelection(c,d)).toBeNull();expect(d.reason).toBe('baseline_byte_cap');expect(c).toEqual(before);
});
