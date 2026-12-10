import {afterEach,expect,it,vi} from 'vitest';
import {createHash} from 'node:crypto';
import {assessPurpose,type PurposeAssessmentOptions} from './purpose-assessment';
import {createPurposeProvider} from './purpose-provider';
import {withPaidAnalysis} from './paid-budget';
import {capturePurposeDiffIndex} from './purpose-github';
import {generateVerificationReportV2FromInput} from './verifier';
import {ANTHROPIC_COUNT_URL} from './anthropic-purpose-wire';
import {createRuntimePurposeOptions} from './purpose-runtime';
import {withPurposeMeasurement,type PurposeMeasurementEvent} from './purpose-measurement';
import {joinClaudeUserBlocks} from './test-support/purpose-runtime-fixture';

/** E85 S7: the base side of a changed hunk that a selected head source overlaps is acquired for members with conditions or exceptions.
 * Shape of a practice case (synthetic text): a preservation exception about code inside a modified hunk, locate reads only head. */
afterEach(()=>{vi.unstubAllGlobals();vi.unstubAllEnvs();vi.restoreAllMocks();});
const head='a'.repeat(40),base='b'.repeat(40);
const lines=(v:string,i:number)=>Array.from({length:60},(_,k)=>`export const item${i}_${k} = ${k===5||k===40?v:'1'}; // line ${k} of file ${i}`).join('\n')+'\n';
const message=(text:string)=>Response.json({id:'m',type:'message',role:'assistant',model:'claude-haiku-5-5',stop_reason:'end_turn',content:[{type:'text',text}],usage:{input_tokens:100,output_tokens:2,cache_read_input_tokens:0,cache_creation_input_tokens:0}});
function fixture(o:{exceptions?:string[];addedOnly?:boolean}={}){
 const files=Array.from({length:3},(_,i)=>({path:`src/mod${i}/file${i}.go`,head:lines('2',i),base:o.addedOnly?lines('2',i).split('\n').filter((_,k)=>k!==5&&k!==40).join('\n'):lines('1',i)}));
 const patch=(i:number)=>[6,41].map(l=>o.addedOnly?`@@ -${l-1},2 +${l-1},3 @@\n export const item${i}_${l-2} = 1; // line ${l-2} of file ${i}\n+export const item${i}_${l-1} = 2; // line ${l-1} of file ${i}\n export const item${i}_${l} = 1; // line ${l} of file ${i}`
  :`@@ -${l-1},3 +${l-1},3 @@\n export const item${i}_${l-2} = 1; // line ${l-2} of file ${i}\n-export const item${i}_${l-1} = 1; // line ${l-1} of file ${i}\n+export const item${i}_${l-1} = 2; // line ${l-1} of file ${i}\n export const item${i}_${l} = 1; // line ${l} of file ${i}`).join('\n');
 const input:any={title:'Track renderer state',description:'Track the renderer state across screens.\n\nThe cleanup path stays unchanged.',taskText:'',repositoryPrivate:false,url:'https://github.com/acme/work/pull/9',changedFiles:files.map((f,i)=>({path:f.path,status:'modified',patch:patch(i),additions:2,deletions:o.addedOnly?0:2})),checks:[],logs:[],sourceProvenance:{version:1,origin:'github_snapshot',headSha:head,baseSha:base,evidenceCapturedAt:'2026-11-13T00:00:00Z',inputFingerprint:{version:1,algorithm:'sha256',value:'c'.repeat(64),coverage:'github_metadata'}}};
 capturePurposeDiffIndex(input,input.changedFiles.map((f:any)=>({filename:f.path,patch:f.patch})),{baseRefSha:base,diffBaseSha:base,headSha:head});
 const assess:any[]=[];
 vi.spyOn(console,'warn').mockImplementation(()=>{});vi.spyOn(console,'info').mockImplementation(()=>{});
 vi.stubEnv('AGENTPROOF_CONTROL_PLANE_SUPABASE_URL','https://budget.fixture');vi.stubEnv('AGENTPROOF_CONTROL_PLANE_SUPABASE_SERVICE_ROLE_KEY','S');
 vi.stubGlobal('fetch',vi.fn(async(_u,init)=>{const b=JSON.parse(String(init?.body));return Response.json({allowed:true,...(b.p_action==='config'?{config:{timeZone:'UTC',krwPerUsd:'1500',validUntil:'2099-01-01T00:00:00Z',prices:{'anthropic/claude-haiku-5-5':{inputUsdPerMillion:'0.1',outputUsdPerMillion:'0.5',callReserveKrw:'1',source:'https://platform.claude.com/docs/en/about-claude/pricing'}}}}:{})});}));
 const provider=createPurposeProvider({model:'claude-haiku-5-5',apiKey:'k',contractConfirmed:true,generationRetry:true,fetchFn:async(url,init)=>{
  const body=JSON.parse(String(init?.body));if(String(url)===ANTHROPIC_COUNT_URL)return Response.json({input_tokens:100});
  if(body.max_tokens===1)return Response.json({id:'m',type:'message',role:'assistant',model:'claude-haiku-5-5',stop_reason:'max_tokens',content:[],usage:{input_tokens:100,output_tokens:1}});
  const q=joinClaudeUserBlocks(body.messages[0].content);
  if(q.stage==='purpose'){const ids=q.sources.documents.flatMap((d:any)=>d.spans.map((s:any)=>s.id));return message(JSON.stringify({goals:[{clauses:[{sourceRefs:[ids[0]],expectedObservable:'Track renderer state',conditions:[],exceptions:o.exceptions??['The cleanup path is unchanged.'],obligation:'required',evidenceNeed:'static'}]}],ambiguities:[]}));}
  if(q.stage==='locate'){
   const l=q.localization,id=q.spec.goals[0].clauses[0].id,target=(i:number)=>l.initial.changed.find((f:any)=>f.side==='head'&&f.path===files[i].path).id;
   if(l.round===0)return message(JSON.stringify({actions:[0,1].map(i=>({targetId:target(i),startLine:3,endLine:45,clauseId:id})),clauses:[],stopReason:'continue'}));
   return message(JSON.stringify({actions:[],clauses:[{clauseId:id,evidenceRefs:l.selectionSources.filter((e:any)=>e.side==='head').map((e:any)=>e.id),counterEvidenceRefs:[]}],stopReason:'selected'}));
  }
  assess.push(q);
  const member=q.spec.goals[0].clauses.find((c:any)=>c.id===q.focus.clauseId),refs=member.qualifierEvidenceRefs,headRefs=q.evidence.filter((e:any)=>e.side==='head').map((e:any)=>e.id);
  return message(JSON.stringify({units:[{candidateClauseIds:[member.id],purpose:'Track renderer state',implementation:'supports',coreImplementation:'supports',changeSummary:null,scopeNotes:[],evidenceRefs:headRefs.slice(0,2),counterEvidenceRefs:[],readerPoints:[{text:'The renderer state is tracked.',evidenceRefs:headRefs.slice(0,1)}],evidenceNotes:[],intentRelations:[],
   qualifierVerdicts:member.qualifiers.map((x:any)=>({qualifierId:x.id,implementation:'supports',comparison:'preservation',evidenceRefs:refs.slice(0,4)}))}],contextClauseIds:[]}));
 }});
 const sha=(c:string)=>createHash('sha1').update('blob '+Buffer.byteLength(c)+'\0'+c).digest('hex');
 const backend={manifest:vi.fn(async(side:string,revision:string)=>({repository:'acme/work',revision,treeSha:(side==='head'?'d':'e').repeat(40),complete:true,entries:files.map(f=>{const c=revision===head?f.head:f.base;return {path:f.path,blobSha:sha(c),size:Buffer.byteLength(c),mode:'100644' as const};})})),
  readBlob:vi.fn(async(e:{path:string},revision:string)=>{const f=files.find(x=>x.path===e.path)!,c=revision===head?f.head:f.base;return {path:e.path,revision,blobSha:sha(c),content:c,bytesRead:Buffer.byteLength(c),complete:true};})};
 const run=(pair:boolean,extra:Partial<PurposeAssessmentOptions>={})=>{const events:PurposeMeasurementEvent[]=[];return withPurposeMeasurement(e=>events.push(e),()=>withPaidAnalysis('pair-'+Math.random(),()=>assessPurpose(input,generateVerificationReportV2FromInput(input),{mode:'advisory',reportLanguage:'en',flow:'explore_final_v1',finalFormat:'purpose_units_v2',qualifierAssessment:'member_comparison_v2',localization:{mode:'ai',backend,pairSelectedHunkBases:pair},provider,readCurrentInput:async()=>input,dualJudgment:false,assessFanout:true,locateCache:true,...extra}))).then(result=>({result,events}));};
 return {run,assess,files};
}
const bases=(q:any)=>q.evidence.filter((e:any)=>e.side==='base');

it('acquires the base side of each changed hunk a selected head source overlaps, for the member, and lets a preservation pass',async()=>{
 const f=fixture(),{result,events}=await f.run(true);
 const q=f.assess[0],member=q.spec.goals[0].clauses[0];
 expect(bases(q).map((e:any)=>[e.path,e.startLine,e.endLine,e.changeStatus])).toEqual([[f.files[0].path,5,7,'modified'],[f.files[0].path,40,42,'modified'],[f.files[1].path,5,7,'modified'],[f.files[1].path,40,42,'modified']]);
 for(const e of bases(q))expect(member.qualifierEvidenceRefs).toContain(e.id);
 const qualifier=events.find(e=>e.kind==='qualifier') as any;
 expect(qualifier).toMatchObject({comparison:'preservation',proposed:'supports',head:true,base:true,result:'passed'});
 // Acquired, not selected: the read is recorded, the selection is the model's.
 expect(result.assessment!.facts!.coverage.readOutcomes.filter((r:any)=>r.requested&&r.kind==='inspect').length).toBe(6);
 expect(result.report.purposeReview!.clauses[0].implementation).toBe('supports');
 expect(result.assessment!.limitations).not.toContain('localization_packet_budget');
});

it('without the pairing the same preservation has no base and stays open',async()=>{
 const f=fixture(),{result,events}=await f.run(false);
 expect(bases(f.assess[0])).toEqual([]);
 expect(events.find(e=>e.kind==='qualifier')).toMatchObject({comparison:'preservation',head:true,base:false,result:'missing_base'});
 expect(result.report.purposeReview!.clauses[0].implementation).toBe('unknown');
});

it('reads no base for a member without conditions or exceptions, or for hunks that only add lines',async()=>{
 const plain=fixture({exceptions:[]});await plain.run(true);expect(bases(plain.assess[0])).toEqual([]);
 vi.unstubAllGlobals();vi.restoreAllMocks();
 const added=fixture({addedOnly:true});await added.run(true);expect(bases(added.assess[0])).toEqual([]);
});

it('is set on the Claude route only',()=>{
 const input:any={repositoryPrivate:false,url:'https://github.com/owner/repo/pull/7'};
 expect(createRuntimePurposeOptions(input,{env:{ANTHROPIC_API_KEY:'k',AGENTPROOF_ANTHROPIC_PURPOSE_CONTRACT_CONFIRMED:'1'},readCurrentInput:async()=>input}).localization?.pairSelectedHunkBases).toBe(true);
 expect(createRuntimePurposeOptions(input,{env:{OPENAI_API_KEY:'k',AGENTPROOF_OPENAI_PURPOSE_CONTRACT_CONFIRMED:'1',AGENTPROOF_PURPOSE_PROVIDER:'openai'},readCurrentInput:async()=>input}).localization?.pairSelectedHunkBases).toBe(false);
});
