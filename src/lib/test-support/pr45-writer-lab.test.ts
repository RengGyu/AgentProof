import {it,expect} from 'vitest';
// Opt-in isolated PR45 writer lab. Never runs without LAB_STEP; makes paid DeepSeek calls only in that case.
const step=process.env.LAB_STEP;
it.skipIf(step!=='analysis')('runs the single real PR45 analysis with the production writer as baseline',async()=>{
 const {runAnalysisOnce}=await import('../../../scripts/pr45-writer-lab');
 const out=await runAnalysisOnce();
 process.stdout.write('LAB_ANALYSIS '+JSON.stringify({totalMs:out.totalMs,collectedMs:out.collectedMs,assessmentMs:out.assessmentMs,stageTimes:out.stageTimes,calls:out.modelCalls.map((c:any)=>({n:c.n,status:c.status,wallMs:c.wallMs,responseStatus:c.responseStatus,usage:c.usage})),failure:out.failure,reviewHash:out.reviewHash})+'\n');
 expect(out).toBeTruthy();
},400000);
it.skipIf(step!=='writer')('runs one writer-only variant call on the frozen analysis',async()=>{
 const lab=await import('../../../scripts/pr45-writer-lab'),variants=await import('../../../scripts/pr45-writer-lab-variants');
 const variant=(variants.VARIANTS as any)[process.env.LAB_VARIANT??''];if(!variant)throw new Error('lab_variant_unknown');
 const review=await variants.loadCase(process.env.LAB_CASE??'pr45');
 const out=await lab.runWriter(variant,review,process.env.LAB_CASE??'pr45');
 process.stdout.write('LAB_WRITER '+JSON.stringify({n:out.n,label:out.label,case:out.case,outcome:out.outcome,wallMs:out.wallMs,usage:out.usage,packetBytes:out.packetBytes,status:out.status,responseStatus:out.responseStatus})+'\n');
 expect(out).toBeTruthy();
},400000);
// No-network boundary checks for the lab options (run before any paid call).
it('builds runtime-equivalent private lab options scoped to the approved repository and head',async()=>{
 const {buildLabOptions,PR_URL,HEAD}=await import('../../../scripts/pr45-writer-lab');
 const input:any={url:PR_URL,title:'t',description:'',taskText:'',repositoryPrivate:true,changedFiles:[],checks:[],logs:[],sourceProvenance:{version:1,origin:'github_snapshot',headSha:HEAD,baseSha:'b'.repeat(40),evidenceCapturedAt:'2026-10-27T00:00:00Z'}};
 let visible:boolean|null=true;const o={key:'sk-'+'x'.repeat(30),token:'token-fixture',repositoryId:123,refetch:async()=>input,readVisibility:async()=>visible};
 for(const bad of [{...input,repositoryPrivate:false},{...input,sourceProvenance:{...input.sourceProvenance,headSha:'c'.repeat(40)}},{...input,url:PR_URL.replace('/45','/46')}])expect(()=>buildLabOptions(bad,o)).toThrow();
 expect(()=>buildLabOptions(input,{...o,repositoryId:0})).toThrow('lab_repository_id_invalid');
 const options:any=buildLabOptions(input,o);
 expect(options).toMatchObject({mode:'advisory',flow:'explore_final_v1',finalFormat:'purpose_units_v2',reportLanguage:'ko'});expect(options.signal).toBeUndefined();
 for(const fn of [options.provider,options.readerWriter,options.authorizePrivate,options.readCurrentInput])expect(typeof fn).toBe('function');
 expect(options.localization.mode).toBe('ai');expect(typeof options.localization.backend.manifest).toBe('function');
 expect(await options.authorizePrivate()).toBe(true);visible=false;expect(await options.authorizePrivate()).toBe(false);visible=null;expect(await options.authorizePrivate()).toBe(false);
 await expect(options.readCurrentInput()).rejects.toThrow('purpose_private_consent_required');
 const c=new AbortController();c.abort();visible=true;await expect(options.authorizePrivate(c.signal)).rejects.toThrow();
});
it('refuses another analysis once the allowed count is used',async()=>{
 const lab=await import('../../../scripts/pr45-writer-lab');if(lab.ledger().analysisRuns<1)return;
 const previous=process.env.LAB_ANALYSIS_ALLOWED;process.env.LAB_ANALYSIS_ALLOWED=String(lab.ledger().analysisRuns);
 try{await expect(lab.runAnalysisOnce()).rejects.toThrow('lab_analysis_already_run');}finally{if(previous===undefined)delete process.env.LAB_ANALYSIS_ALLOWED;else process.env.LAB_ANALYSIS_ALLOWED=previous;}
});
