import {it,expect,vi,afterEach} from 'vitest';
import {mkdtempSync,writeFileSync,statSync,existsSync,readFileSync,readdirSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import * as contract from '../purpose-contract';
import {compilePurposeSpec,buildPurposeSources} from '../purpose-spec';
// Opt-in isolated v3 lab. Paid steps run only with V3_LAB_STEP; everything else here is no-network.
const step=process.env.V3_LAB_STEP;
const out=(label:string,value:unknown)=>process.stdout.write(label+' '+JSON.stringify(value)+'\n');
it.skipIf(step!=='collect')('S1: one real purpose+locate collection that stops at the final request',async()=>{
 const {createV3Lab}=await import('../../../scripts/v3-final-lab');
 const r=await createV3Lab().collect(process.env.V3_LAB_CASE??'',process.env.V3_LAB_PR_URL??'',process.env.V3_LAB_HEAD??'');
 out('V3_LAB_COLLECT',{outcome:r.outcome,sends:r.sends,wallMs:r.wallMs,failure:r.failure});expect(r).toBeTruthy();
},400000);
it.skipIf(step!=='final')('S2: one final call (v2 baseline or v3) on the frozen request',async()=>{
 const {createV3Lab}=await import('../../../scripts/v3-final-lab');
 const format=({v2:'purpose_units_v2',v3:'purpose_units_v3'} as const)[process.env.V3_LAB_FORMAT as 'v2'|'v3'];if(!format)throw new Error('lab_format_unknown');
 const r=await createV3Lab().runFinal(process.env.V3_LAB_CASE??'',format);
 out('V3_LAB_FINAL',{n:r.n,case:r.case,format:r.format,outcome:r.outcome,wallMs:r.wallMs,sends:r.sends.map((s:any)=>({status:s.status,responseStatus:s.responseStatus,wallMs:s.wallMs,usage:s.usage}))});expect(r).toBeTruthy();
},400000);
it.skipIf(step!=='review')('records the human verdict for one final against the fact sheet',async()=>{
 const {createV3Lab}=await import('../../../scripts/v3-final-lab');const lab=createV3Lab();
 out('V3_LAB_REVIEW',{row:lab.review(Number(process.env.V3_LAB_RUN),process.env.V3_LAB_VERDICT as 'ok'|'wrong'),stopped:lab.ledger().stopped});
});
it.skipIf(step!=='cleanup')('removes the private packets (V3_LAB_ALL=1 removes the lab folder)',async()=>{
 const {createV3Lab}=await import('../../../scripts/v3-final-lab');out('V3_LAB_CLEANUP',{removed:createV3Lab().cleanup(process.env.V3_LAB_ALL==='1')});
});

// No-network harness checks with a synthetic frozen request.
const head='a'.repeat(40),base='b'.repeat(40),KEY='sk-'+'x'.repeat(30),CONTENT='retain_marker()';
const input:any={title:'Retain pending work',description:'Keep work pending unless cancelled. Retain it for retries.',taskText:'',url:'https://github.com/example/work/pull/9',repositoryPrivate:false,changedFiles:[],checks:[],logs:[],sourceProvenance:{version:1,origin:'github_snapshot',headSha:head,baseSha:base,evidenceCapturedAt:'2026-10-25T00:00:00Z'}};
const sources=buildPurposeSources(input),ref=sources.spans[0].id;
const spec=compilePurposeSpec(input,{goals:[{sourceRefs:[ref],clauses:['Keep pending work','Retain work for retry'].map(expectedObservable=>({sourceRefs:[ref],expectedObservable,conditions:[],exceptions:[],obligation:'required' as const,evidenceNeed:"behavioral" as const}))}],contextRefs:sources.spans.slice(1).map(s=>s.id),unprocessedSourceRefs:[],ambiguities:[]});
const ids=spec.goals[0].clauses.map(c=>c.id),eid='pe_'+'1'.repeat(24);
const request:any={stage:'assess',flow:'explore_final_v1',finalFormat:'purpose_units_v2',sources,spec,evidence:[{id:eid,path:'queue.py',side:'head',revision:head,startLine:1,endLine:1,content:CONTENT,clauseIds:ids}],coverage:{omittedEvidence:[],candidateCounterEvidence:[]},reportLanguage:'ko'};
const v3=(edit=(v:any)=>v)=>contract.parsePurposeUnitsWire(edit({units:[{candidateClauseIds:ids,implementation:'supports',title:'Keep work',points:[{text:'Pending work stays queued unless cancelled.',evidenceRefs:[eid]}],unconfirmed:[{text:'Expiry handling is not shown.',evidenceRefs:[]}],counterEvidenceRefs:[]}],contextClauseIds:[]}),'purpose_units_v3');
const v2=()=>contract.parsePurposeUnitsWire({units:[{candidateClauseIds:ids,purpose:'Keep work',implementation:'supports',evidenceRefs:[eid],counterEvidenceRefs:[],changeSummary:{text:'Keep work',evidenceRefs:[eid]},scopeNotes:[],readerPoints:[{text:'Pending work stays queued.',evidenceRefs:[eid]}],evidenceNotes:[]}],contextClauseIds:[]},'purpose_units_v2');
const dirs:string[]=[];
afterEach(()=>{vi.useRealTimers();for(const d of dirs.splice(0))rmSync(d,{recursive:true,force:true});});
async function lab(cases=['pr-a']){
 const {createV3Lab}=await import('../../../scripts/v3-final-lab');
 const dir=mkdtempSync(join(tmpdir(),'v3-lab-test-'));dirs.push(dir);const l=createV3Lab(dir);
 for(const c of cases){writeFileSync(l.factsPath(c),'facts');writeFileSync(l.packetPath(c),JSON.stringify({case:c,url:input.url,headSha:head,repositoryPrivate:false,repositoryId:null,request}),{mode:0o600});}
 return l;
}
const by=(format:string)=>async(q:any)=>{expect(q.finalFormat).toBe(format);return format==='purpose_units_v3'?v3():v2();};

it('keeps the lab folder outside the repository with owner-only files, and requires the fact sheet first',async()=>{
 const {createV3Lab}=await import('../../../scripts/v3-final-lab');
 expect(()=>createV3Lab(process.cwd()+'/lab')).toThrow('lab_dir_outside_tmp');
 const l=await lab();await l.runFinal('pr-a','purpose_units_v3',{provider:by('purpose_units_v3'),key:KEY});
 expect(statSync(l.root).mode&0o777).toBe(0o700);
 for(const f of readdirSync(l.root).filter(f=>f.endsWith('.json')&&!f.startsWith('packet-')))expect(statSync(join(l.root,f)).mode&0o777).toBe(0o600);
 rmSync(l.factsPath('pr-a'));await expect(l.runFinal('pr-a','purpose_units_v2',{provider:by('purpose_units_v2'),key:KEY})).rejects.toThrow('lab_fact_sheet_missing');
 await expect(l.collect('pr-a',input.url,head,{key:KEY,token:'t'})).rejects.toThrow('lab_fact_sheet_missing');
 await expect(l.runFinal('Bad Case','purpose_units_v3',{provider:by('purpose_units_v3')})).rejects.toThrow('lab_case_invalid');
});
it('records v2 and v3 on the same frozen request with timing and a location-only preview; no source text or key in artifacts',async()=>{
 const l=await lab(),a=await l.runFinal('pr-a','purpose_units_v2',{provider:by('purpose_units_v2'),key:KEY}),b=await l.runFinal('pr-a','purpose_units_v3',{provider:by('purpose_units_v3'),key:KEY});
 expect([a.outcome,b.outcome]).toEqual(['ok','ok']);expect(a.packetHash).toBe(b.packetHash);expect(a.promptHash).not.toBe(b.promptHash);
 expect(b.report!.units[0]).toEqual({candidates:2,title:'Keep work',points:[{text:'Pending work stays queued unless cancelled.',refs:['queue.py:1-1']}],unconfirmed:[{text:'Expiry handling is not shown.',refs:[]}],verdict:'supports',counter:[]});
 expect(a.report!.units[0]).toMatchObject({title:'Keep work',points:[{text:'Pending work stays queued.',refs:['queue.py:1-1']}],notes:[],scope:[]});
 for(const f of readdirSync(l.root).filter(f=>!f.startsWith('packet-'))){const text=readFileSync(join(l.root,f),'utf8');expect(text).not.toContain(CONTENT);expect(text).not.toContain(KEY);}
 expect(l.ledger().finals.map(f=>[f.n,f.format,f.outcome])).toEqual([[1,'purpose_units_v2','ok'],[2,'purpose_units_v3','ok']]);
});
it('enforces per-case caps, a review before the second v3 attempt, and stops after two wrong v3 outputs for one case',async()=>{
 const l=await lab(['pr-a','pr-b']),p3={provider:by('purpose_units_v3'),key:KEY};
 await l.runFinal('pr-a','purpose_units_v2',{provider:by('purpose_units_v2'),key:KEY});
 await expect(l.runFinal('pr-a','purpose_units_v2',{provider:by('purpose_units_v2'),key:KEY})).rejects.toThrow('lab_case_format_cap');
 const first=await l.runFinal('pr-a','purpose_units_v3',p3);
 await expect(l.runFinal('pr-a','purpose_units_v3',p3)).rejects.toThrow('lab_review_pending');
 l.review(first.n,'wrong');const second=await l.runFinal('pr-a','purpose_units_v3',p3);
 await expect(l.runFinal('pr-a','purpose_units_v3',p3)).rejects.toThrow('lab_case_format_cap');
 expect(()=>l.review(99,'ok')).toThrow('lab_final_not_reviewable');
 l.review(second.n,'wrong');expect(l.ledger().stopped).toBe('v3_wrong_twice:pr-a');
 await expect(l.runFinal('pr-b','purpose_units_v3',p3)).rejects.toThrow('lab_stopped');
});
it('stops after two validator failures and never retries automatically',async()=>{
 const l=await lab(['pr-a','pr-b']);let calls=0;
 const bad={provider:async()=>{calls++;return v3(v=>{v.units[0].points[0].evidenceRefs=['pe_'+'9'.repeat(24)];return v;});},key:KEY};
 expect((await l.runFinal('pr-a','purpose_units_v3',bad)).outcome).toBe('validator_failed');expect(calls).toBe(1);
 const schema=await l.runFinal('pr-b','purpose_units_v3',{provider:async()=>{calls++;throw new Error('purpose_provider_schema');},key:KEY});
 expect(schema.outcome).toBe('validator_failed');expect(calls).toBe(2);
 expect(l.ledger()).toMatchObject({validatorFailures:2,stopped:'validator_failed_twice'});
 await expect(l.runFinal('pr-b','purpose_units_v2',{provider:by('purpose_units_v2'),key:KEY})).rejects.toThrow('lab_stopped');
});
it('caps the experiment at nine finals across cases',async()=>{
 const cases=['c1','c2','c3','c4','c5'],l=await lab(cases);
 for(const c of cases.slice(0,4)){await l.runFinal(c,'purpose_units_v2',{provider:by('purpose_units_v2'),key:KEY});const r=await l.runFinal(c,'purpose_units_v3',{provider:by('purpose_units_v3'),key:KEY});l.review(r.n,'ok');}
 await l.runFinal('c5','purpose_units_v2',{provider:by('purpose_units_v2'),key:KEY});
 expect(l.ledger()).toMatchObject({stopped:'final_cap_reached'});expect(l.ledger().finals).toHaveLength(9);
 await expect(l.runFinal('c5','purpose_units_v3',{provider:by('purpose_units_v3'),key:KEY})).rejects.toThrow('lab_stopped');
});
it('measures wall time and the 300s final deadline with fake timers',async()=>{
 vi.useFakeTimers();const l=await lab(['pr-a','pr-b']),now=()=>Date.now();
 const slow=l.runFinal('pr-a','purpose_units_v3',{key:KEY,now,provider:async(q:any)=>{await new Promise(r=>setTimeout(r,42000));return by('purpose_units_v3')(q);}});
 await vi.advanceTimersByTimeAsync(42000);expect((await slow).wallMs).toBe(42000);
 const hung=l.runFinal('pr-b','purpose_units_v3',{key:KEY,now,provider:(_q:any,signal:AbortSignal)=>new Promise((_r,reject)=>signal.addEventListener('abort',()=>reject(signal.reason)))});
 await vi.advanceTimersByTimeAsync(300000);const timed=await hung;expect(timed.outcome).toBe('timeout');expect(timed.wallMs).toBe(300000);
 expect(l.ledger().validatorFailures).toBe(0);
});
it('refuses collection without a key, past the cap, or for an unapproved private PR; cleanup removes packets only, or everything',async()=>{
 const {labOptions}=await import('../../../scripts/v3-final-lab');
 const l=await lab(['pr-a','pr-b']),previous=process.env.DEEPSEEK_API_KEY;
 delete process.env.DEEPSEEK_API_KEY;try{await expect(l.collect('pr-c',input.url,head,{token:'t'})).rejects.toThrow(/lab_fact_sheet_missing/);writeFileSync(l.factsPath('pr-c'),'facts');await expect(l.collect('pr-c',input.url,head,{token:'t'})).rejects.toThrow('lab_key_unavailable');}finally{if(previous!==undefined)process.env.DEEPSEEK_API_KEY=previous;}
 await expect(l.collect('pr-a',input.url,head,{key:KEY,token:'t'})).rejects.toThrow('lab_case_collected');
 expect(l.ledger().collections).toEqual([]);
 const refetch=async()=>input;
 const pub:any=labOptions(input,{key:KEY,token:'t',repositoryId:null,refetch});
 expect(pub).toMatchObject({mode:'advisory',flow:'explore_final_v1',finalFormat:'purpose_units_v2',reportLanguage:'ko'});expect(pub.readerWriter).toBeUndefined();expect(pub.authorizePrivate).toBeUndefined();
 expect(()=>labOptions({...input,repositoryPrivate:true},{key:KEY,token:'t',repositoryId:5,refetch})).toThrow('lab_private_not_approved');
 const pr45={...input,repositoryPrivate:true,url:'https://github.com/RengGyu/agentproof-evaluation-fixtures/pull/45',sourceProvenance:{...input.sourceProvenance,headSha:'7709125b5f2fe51f376e3d52701d12607e3f4a5b'}};
 let visible:boolean|null=true;const priv:any=labOptions(pr45,{key:KEY,token:'t',repositoryId:5,refetch,readVisibility:async()=>visible});
 expect(await priv.authorizePrivate()).toBe(true);visible=null;expect(await priv.authorizePrivate()).toBe(false);
 expect(()=>labOptions({...pr45,sourceProvenance:{...pr45.sourceProvenance,headSha:'c'.repeat(40)}},{key:KEY,token:'t',repositoryId:5,refetch})).toThrow('lab_private_not_approved');
 expect(l.cleanup().sort()).toEqual(['packet-pr-a.json','packet-pr-b.json']);expect(existsSync(l.factsPath('pr-a'))).toBe(true);
 await expect(l.runFinal('pr-a','purpose_units_v3',{provider:by('purpose_units_v3'),key:KEY})).rejects.toThrow('lab_packet_missing');
 expect(l.cleanup(true)).toEqual(['*']);expect(existsSync(l.root)).toBe(false);
});

it('closes observer provider discriminators and rejects nonnumeric usage without persisting free text',async()=>{
 const {observingFetch}=await import('../../../scripts/v3-final-lab');const log:any[]=[];
 await observingFetch(log,(async()=>Response.json({status:'PRIVATE_CANARY',incomplete_details:{reason:'PRIVATE_CANARY'},usage:{input_tokens:'PRIVATE_CANARY',output_tokens:-1,output_tokens_details:{reasoning_tokens:7}}})) as any)('https://mock.test');
 expect(log[0]).toMatchObject({responseStatus:'unknown',incompleteReason:'unknown',usage:{input:null,output:null,reasoning:7,cached:null}});expect(JSON.stringify(log)).not.toContain('PRIVATE_CANARY');
});
