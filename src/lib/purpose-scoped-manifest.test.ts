import {expect,it,vi} from 'vitest';
import {createHash} from 'node:crypto';
import {createGitHubPurposeRepositoryBackend} from './purpose-repository-github';
import {createPurposeRepository} from './purpose-repository';
import {capturePurposeDiffIndex} from './purpose-github';
import type {PullRequestInput} from './types';

const head='a'.repeat(40),base='b'.repeat(40),repo='acme/work',root='https://api.github.com/repos/'+repo;
const sha=(s:string)=>createHash('sha1').update(s).digest('hex'),blobSha=(s:string)=>sha('blob '+Buffer.byteLength(s)+'\0'+s);
type Node=string|{mode:string;type:string}|{[name:string]:Node};
const isLeaf=(n:Node):n is string|{mode:string;type:string}=>typeof n==='string'||typeof (n as any).mode==='string';
function fixture(trees:Record<'head'|'base',{[name:string]:Node}>,changed:Array<{path:string;previousPath?:string;patch?:string}>,options:{isPrivate?:boolean;truncated?:string}={}){
 const levels=new Map<string,any>(),add=(node:{[name:string]:Node}):string=>{
  const tree=Object.entries(node).map(([path,n])=>typeof n==='string'?{path,mode:'100644',type:'blob',sha:blobSha(n),size:Buffer.byteLength(n)}:isLeaf(n)?{path,...n,sha:sha(path)}:{path,mode:'040000',type:'tree',sha:add(n as any)});
  const id=sha('tree'+JSON.stringify(tree));levels.set(id,{sha:id,truncated:options.truncated===id,tree});return id;
 };
 const roots={head:add(trees.head),base:add(trees.base)};
 const input:PullRequestInput={title:'t',description:'d',taskText:'',repositoryPrivate:options.isPrivate??false,url:'https://github.com/'+repo+'/pull/1',changedFiles:changed.map(c=>({path:c.path,...(c.previousPath?{previousPath:c.previousPath}:{}),status:'modified',patch:c.patch??'@@ -1 +1 @@\n-a\n+b'})),checks:[],logs:[],sourceProvenance:{version:1,origin:'github_snapshot',headSha:head,baseSha:base,evidenceCapturedAt:'2026-12-03T00:00:00Z',inputFingerprint:{version:1,algorithm:'sha256',value:'c'.repeat(64),coverage:'github_metadata'}}};
 capturePurposeDiffIndex(input,input.changedFiles.map(f=>({filename:f.path,previous_filename:f.previousPath,patch:f.patch})) as any,{baseRefSha:base,diffBaseSha:base,headSha:head});
 const urls:string[]=[],authorize=vi.fn(async()=>true);
 const fetchFn=vi.fn(async(url:any)=>{const u=String(url);urls.push(u.slice(root.length));
  if(u===root)return Response.json({id:9,private:options.isPrivate??false,full_name:repo});
  if(u===root+'/git/commits/'+head)return Response.json({sha:head,tree:{sha:roots.head}});
  if(u===root+'/git/commits/'+base)return Response.json({sha:base,tree:{sha:roots.base}});
  const m=/\/git\/trees\/([0-9a-f]{40})$/.exec(u);if(m&&levels.has(m[1]))return Response.json(levels.get(m[1]));
  throw new Error('unexpected_url '+u);});
 const backend=createGitHubPurposeRepositoryBackend(input,{token:'t',fetchFn:fetchFn as any,...(options.isPrivate?{privateAccess:{repositoryId:9,authorize}}:{})});
 const open=()=>createPurposeRepository(input,backend,{signal:new AbortController().signal,manifestScope:'changed_paths',...(options.isPrivate?{authorizePrivate:authorize}:{})});
 return {input,backend,open,urls,authorize,levels,roots,trees:()=>urls.filter(u=>u.startsWith('/git/trees/'))};
}
it('resolves only the changed paths, following renames, and leaves absent sides absent',async()=>{
 const f=fixture({head:{src:{deep:{'new.ts':'n','other.ts':'x'}},'added.ts':'added',docs:{'a.md':'a'}},base:{src:{deep:{'old.ts':'o','other.ts':'x'}},'removed.ts':'gone',docs:{'a.md':'a'}}},[{path:'src/deep/new.ts',previousPath:'src/deep/old.ts'},{path:'added.ts'},{path:'removed.ts'}]);
 const r=await f.open();
 expect(r.fileLocators().map(x=>[x.path,x.side,x.blobSha])).toEqual([['added.ts','head',blobSha('added')],['removed.ts','base',blobSha('gone')],['src/deep/new.ts','head',blobSha('n')],['src/deep/old.ts','base',blobSha('o')]]);
 expect(r.limitations).toEqual([]);
 expect(f.trees().every(u=>!u.includes('recursive'))).toBe(true);
});
it('ignores unrelated symlinks and submodules, and marks only a changed one unreadable',async()=>{
 const link={mode:'120000',type:'blob'},module={mode:'160000',type:'commit'};
 const clean=fixture({head:{'a.ts':'a',link,vendor:module},base:{'a.ts':'b',link}},[{path:'a.ts'}]);
 expect((await clean.open()).limitations).toEqual([]);
 const changed=fixture({head:{'a.ts':'a',link,vendor:module},base:{'a.ts':'b'}},[{path:'a.ts'},{path:'link'},{path:'vendor'}]);
 const r=await changed.open();
 expect(r.fileLocators().map(x=>x.path)).toEqual(['a.ts','a.ts']);
 expect(r.collectionFacts().accessFailures.map(x=>[x.path,x.side,x.reason])).toEqual([['link','head','unsupported_file_mode'],['vendor','head','unsupported_file_mode']]);
 expect(r.limitations).toContain('localization_partial');
});
it('shares directory listings between revisions and samples',async()=>{
 const same={lib:{'x.ts':'x'}},f=fixture({head:{src:{'a.ts':'1'},...same},base:{src:{'a.ts':'2'},...same}},[{path:'src/a.ts'},{path:'lib/x.ts'}]);
 const [a,b]=await Promise.all([f.open(),f.open()]);
 expect(f.trees()).toHaveLength(5); // two roots, two src, one shared lib
 expect(new Set(f.trees()).size).toBe(5);
 expect(a.fileLocators()).toEqual(b.fileLocators());
});
it('stops at the request limit, keeping the larger changes and reporting the rest as unread',async()=>{
 const many=Object.fromEntries(Array.from({length:200},(_,i)=>['d'+String(i).padStart(3,'0'),{'f.ts':String(i)}])),big='@@ -1,4 +1,4 @@\n-a\n-b\n-c\n-d\n+a\n+b\n+c\n+e';
 const f=fixture({head:many,base:{}},[...Array.from({length:199},(_,i)=>({path:`d${String(i).padStart(3,'0')}/f.ts`})),{path:'d199/f.ts',patch:big}]);
 const r=await f.open();
 expect(f.trees().length).toBeLessThanOrEqual(160);
 expect(r.fileLocators().some(x=>x.path==='d199/f.ts')).toBe(true);
 expect(r.collectionFacts().accessFailures.some(x=>x.reason==='localization_metadata_budget')).toBe(true);
 expect(r.limitations).toContain('localization_partial');
});
it('rejects a directory listing that is not the one requested',async()=>{
 const f=fixture({head:{src:{'a.ts':'1'}},base:{src:{'a.ts':'2'}}},[{path:'src/a.ts'}]);
 f.levels.set(f.roots.head,{...f.levels.get(f.roots.head),sha:'f'.repeat(40)});
 await expect(f.open()).rejects.toThrow('localization_manifest_invalid');
});
it('does not treat a truncated directory as proof that a file is absent',async()=>{
 const probe=fixture({head:{'a.ts':'1'},base:{'a.ts':'2'}},[{path:'missing.ts'}]);
 const f=fixture({head:{'a.ts':'1'},base:{'a.ts':'2'}},[{path:'missing.ts'}],{truncated:probe.roots.head});
 expect((await f.open()).collectionFacts().accessFailures.map(x=>[x.side,x.reason])).toEqual([['head','tree_truncated']]);
});
it('checks private access on every manifest, including a reused one, and stops when it is revoked',async()=>{
 const f=fixture({head:{'a.ts':'1'},base:{'a.ts':'2'}},[{path:'a.ts'}],{isPrivate:true});
 await f.open();const first=f.authorize.mock.calls.length;expect(first).toBeGreaterThanOrEqual(4);
 await f.open();expect(f.authorize.mock.calls.length-first).toBeGreaterThanOrEqual(4);
 f.authorize.mockResolvedValue(false);await expect(f.open()).rejects.toThrow('purpose_private_consent_required');
});
it('keeps the recursive listing when the caller does not scope it',async()=>{
 const f=fixture({head:{'a.ts':'1'},base:{'a.ts':'2'}},[{path:'a.ts'}]);
 await expect(createPurposeRepository(f.input,f.backend,{signal:new AbortController().signal})).rejects.toThrow('unexpected_url '+root+'/git/trees/'+f.roots.head+'?recursive=1');
});
