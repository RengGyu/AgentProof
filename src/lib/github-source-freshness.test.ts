import {createHash} from 'node:crypto';
import {afterEach,expect,it,vi} from 'vitest';
import {buildGitHubPullRequestInput,fetchGitHubPullRequestAnchor} from './github';
import {purposeDeadline} from './purpose-timeout';
import {purposeFailureDiagnostic} from './purpose-failure';

const url='https://github.com/example/work/pull/9';
const api='https://api.github.com/repos/example/work';
const head='a'.repeat(40),base='b'.repeat(40);
const metadata={title:'Keep pending work',body:'Fixes #42',url:api+'/pulls/9',head:{sha:head},base:{sha:base,repo:{private:false}},changed_files:0};
const issue={title:'Keep queue',body:'Retain pending work.'};
const binding=createHash('sha256').update('github_issue:example/work#42').digest('hex');
const scope={purposeEvidence:true,expectedHeadSha:head,expectedBaseSha:base};
const token='fixture-token';
function freshness(pr:()=>Response|Promise<Response>=()=>Response.json(metadata),linked:()=>Response|Promise<Response>=()=>Response.json(issue)) {
 const fetcher=vi.fn(async (u:string, init?:RequestInit)=>{
  expect((init?.headers as Record<string,string>).Authorization).toBe('Bearer '+token);
  if(u===api+'/pulls/9')return pr();
  if(u===api+'/issues/42')return linked();
  if(u.includes('/files?'))return Response.json([]);
  if(u.endsWith('/check-runs'))return Response.json({total_count:0,check_runs:[]});
  if(u.endsWith('/status'))return Response.json({statuses:[]});
  if(u.includes('/compare/'))return Response.json({base_commit:{sha:base},merge_base_commit:{sha:base}});
  return new Response(null,{status:404});
 });
 vi.stubGlobal('fetch',fetcher);
 return {prCalls:()=>fetcher.mock.calls.filter(([u])=>u===api+'/pulls/9'),issueCalls:()=>fetcher.mock.calls.filter(([u])=>u===api+'/issues/42')};
}
const recheck=()=>buildGitHubPullRequestInput(url,token,'',undefined,{...scope,expectedLinkedIssueIdentityHash:binding});
afterEach(()=>{vi.unstubAllGlobals();vi.useRealTimers();});

it.each([408,500,503,599])('retries HTTP %s once on both PR metadata and linked issue in a complete anchored recheck',async status=>{
 let pulls=0,issues=0;
 const f=freshness(
  ()=>++pulls%2?new Response(null,{status}):Response.json(metadata),
  ()=>++issues%2?new Response(null,{status}):Response.json(issue),
 );
 await expect(recheck()).resolves.toMatchObject({taskSource:'issue',requirementSourceIdentityHash:binding});
 expect(f.prCalls()).toHaveLength(4);expect(f.issueCalls()).toHaveLength(4);
});
it.each([400,401,403,404,422,429,502])('fails closed on linked issue HTTP %s without classifying it as an observed change',async status=>{
 let issueReads=0;
 const f=freshness(undefined,()=>++issueReads===1?Response.json(issue):new Response(null,{status}));
 const error=await recheck().catch(e=>e);
 expect(purposeFailureDiagnostic(error)).toMatchObject({code:'github_source_unavailable',sourceReason:'github_source_unavailable',sourceHTTPStatus:status});
 expect(f.issueCalls()).toHaveLength(status===502?3:2);
});
it.each([400,401,403,404,422,429])('never repeats PR metadata HTTP %s',async status=>{
 const f=freshness(()=>new Response(null,{status}));
 await expect(recheck()).rejects.toMatchObject({code:'github_source_unavailable',status});
 expect(f.prCalls()).toHaveLength(1);expect(f.issueCalls()).toHaveLength(0);
});
it.each(['initial','final'] as const)('fails closed on incomplete successful PR %s metadata and leaves ordinary collection compatible',async phase=>{
 let calls=0;
 const f=freshness(()=>Response.json(++calls===(phase==='initial'?1:2)?{...metadata,body:undefined}:metadata));
 await expect(recheck()).rejects.toMatchObject({code:'github_source_unavailable'});
 expect(f.prCalls()).toHaveLength(phase==='initial'?1:2);
 let ordinary=0;
 freshness(()=>Response.json(++ordinary===2?{...metadata,title:undefined,body:undefined}:metadata));
 await expect(buildGitHubPullRequestInput(url,token)).resolves.toMatchObject({title:metadata.title});
 freshness(()=>Response.json({...metadata,body:null}));
 await expect(buildGitHubPullRequestInput(url,token,'',undefined,scope)).resolves.toMatchObject({description:''});
});
it('distinguishes a changed linked issue, a moved PR head, and an unavailable current linked issue',async()=>{
 let reads=0;
 freshness(undefined,()=>Response.json({...issue,body:++reads===1?issue.body:'The requirement changed.'}));
 await expect(recheck()).rejects.toMatchObject({code:'github_source_changed'});
 const headMoved=freshness(()=>Response.json({...metadata,head:{sha:'f'.repeat(40)},body:undefined}));
 await expect(recheck()).rejects.toMatchObject({code:'github_head_changed'});
 expect(headMoved.issueCalls()).toHaveLength(0);
 const failed=freshness(undefined,()=>new Response(null,{status:404}));
 await expect(recheck()).rejects.toMatchObject({code:'github_source_unavailable',status:404});
 expect(failed.issueCalls()).toHaveLength(1);
 const changed=freshness(()=>Response.json({...metadata,body:'Fixes #43'}));
 await expect(recheck()).rejects.toMatchObject({code:'github_source_changed'});
 expect(changed.issueCalls()).toHaveLength(0);
});
it.each(['transport','body'] as const)('retries a first %s timeout with the original PR stage deadline',async kind=>{
 vi.useFakeTimers({toFake:['setTimeout','clearTimeout','performance']});
 const timing:number[]=[];
 const f=freshness(()=>{
  timing.push(performance.now());
  if(timing.length>1)return Response.json(metadata);
  if(kind==='transport')return new Promise<Response>(()=>{});
  return new Response(new ReadableStream({start(){}}));
 });
 const result=fetchGitHubPullRequestAnchor(url,token);
 await vi.advanceTimersByTimeAsync(4000);
 await expect(result).resolves.toEqual({headSha:head,baseSha:base});
 expect(f.prCalls()).toHaveLength(2);expect(timing[1]-timing[0]).toBe(4000);
 expect(vi.getTimerCount()).toBe(0);
});
it.each([['stage',8000],['parent',6000],['parent',2000]] as const)('shares the %s deadline at %i ms without starting a third request',async (kind,time)=>{
 vi.useFakeTimers({toFake:['setTimeout','clearTimeout','performance']});
 const f=freshness(()=>new Promise<Response>(()=>{}));
 const parent=kind==='parent'?purposeDeadline(time,'analysis_deadline'):undefined;
 try{
  const pending=buildGitHubPullRequestInput(url,token,'',undefined,{...scope,signal:parent?.signal}).catch(e=>e);
  await vi.advanceTimersByTimeAsync(time);
  const error=await pending;
  if(parent) expect(error).toBe(parent.signal.reason);
  else expect(error).toMatchObject({code:'github_source_unavailable'});
  expect(f.prCalls()).toHaveLength(time>4000?2:1);
 }finally{parent?.dispose();}
 expect(vi.getTimerCount()).toBe(0);
});
it('does not retry a non-timeout transport error or a malformed body',async()=>{
 let f=freshness(()=>Promise.reject(new TypeError('network failure')));
 await expect(recheck()).rejects.toMatchObject({code:'github_source_unavailable'});expect(f.prCalls()).toHaveLength(1);
 f=freshness(()=>new Response('not json'));
 await expect(recheck()).rejects.toMatchObject({code:'github_source_unavailable'});expect(f.prCalls()).toHaveLength(1);
});

it('retries a linked issue body TimeoutError without retrying the unrelated files read',async()=>{
 let reads=0;
 const f=freshness(undefined,()=>{
  if(++reads===1){
   const response=Response.json(issue);
   vi.spyOn(response,'json').mockRejectedValue(new DOMException('','TimeoutError'));
   return response;
  }
  return Response.json(issue);
 });
 await expect(recheck()).resolves.toMatchObject({taskSource:'issue'});
 expect(f.issueCalls()).toHaveLength(3);
 expect(vi.mocked(fetch).mock.calls.filter(([u])=>String(u).includes('/files?'))).toHaveLength(1);
});
it('preserves a parent cancellation during body collection without retry',async()=>{
 const parent=new AbortController(),reason=new DOMException('','AbortError');
 const f=freshness(()=>{
  const response=Response.json(metadata);
  vi.spyOn(response,'json').mockImplementation(async()=>{parent.abort(reason);return metadata;});
  return response;
 });
 await expect(buildGitHubPullRequestInput(url,token,'',undefined,{...scope,signal:parent.signal})).rejects.toBe(reason);
 expect(f.prCalls()).toHaveLength(1);
});

it('keeps the initial head-pinned worker collection’s authentication error classification',async()=>{
 const f=freshness(()=>new Response(null,{status:403}));
 await expect(buildGitHubPullRequestInput(url,token,'',undefined,{purposeEvidence:true,expectedHeadSha:head})).rejects.toMatchObject({code:'github_permission_denied',status:403,tokenProvided:true});
 expect(f.prCalls()).toHaveLength(1);
});
it('keeps the ordinary final metadata fetch error and authentication guidance',async()=>{
 let calls=0;
 const f=freshness(()=>++calls===1?Response.json(metadata):new Response(null,{status:403}));
 await expect(buildGitHubPullRequestInput(url,token)).rejects.toMatchObject({code:'github_permission_denied',status:403,tokenProvided:true});
 expect(f.prCalls()).toHaveLength(2);
});
