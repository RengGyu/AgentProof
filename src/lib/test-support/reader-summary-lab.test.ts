import {it,expect} from 'vitest';
// Opt-in report-level summary lab: one paid summary-writer call per run, only with READER_SUMMARY_STEP=run (cap 4 in the ledger).
it.skipIf(process.env.READER_SUMMARY_STEP!=='run')('runs one summary-writer call on a stored analysis',async()=>{
 const {createSummaryLab}=await import('../../../scripts/reader-summary-lab');
 const r=await createSummaryLab().run(process.env.READER_SUMMARY_CASE??'',process.env.READER_SUMMARY_REVIEW??'');
 process.stdout.write('READER_SUMMARY '+JSON.stringify({n:r.n,case:r.case,outcome:r.outcome,wallMs:r.wallMs,blocks:r.summary?.length??0,failure:r.failure,sends:r.sends.map((s:any)=>({status:s.status,responseStatus:s.responseStatus,wallMs:s.wallMs,usage:s.usage}))})+'\n');
 expect(r).toBeTruthy();
},400000);
