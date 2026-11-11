import {it,expect} from 'vitest';
import {mkdtemp,readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {runSyntheticWriterComparison} from '../../../scripts/purpose-writer-comparison-runner';

it('runs all12 mock attempts without credentials and will not resume an existing ledger',async()=>{
 const outputDirectory=await mkdtemp(join(tmpdir(),'diffevidence-writer-mock-'));
 const r=await runSyntheticWriterComparison({mode:'mock',outputDirectory});expect(r).toMatchObject({attempts:12,actualProviderCalls:0,mockCalls:12,successes:12,qualityVerdict:'NOT_EVALUATED'});
 expect(JSON.parse(await readFile(join(outputDirectory,'measurements.json'),'utf8'))).toHaveLength(12);
 await expect(runSyntheticWriterComparison({mode:'mock',outputDirectory})).rejects.toMatchObject({code:'EEXIST'});
});
it('fails closed before any live call if the normal server process has no credential',async()=>{
 const outputDirectory=await mkdtemp(join(tmpdir(),'diffevidence-writer-blocked-'));
 expect(await runSyntheticWriterComparison({mode:'live-synthetic',outputDirectory})).toMatchObject({status:'BLOCKED',actualProviderCalls:0,code:'server_credential_unavailable'});
});
// Sole manual entry point. Default is no paid call. Uses only an inherited server credential, never env files.
it.runIf(process.env.AGENTPROOF_WRITER_COMPARISON_MODE==='mock'||process.env.AGENTPROOF_WRITER_COMPARISON_MODE==='live-synthetic')('explicitly requested comparison batch',async()=>{
 const outputDirectory=process.env.AGENTPROOF_WRITER_COMPARISON_OUTPUT;if(!outputDirectory)throw new Error('comparison_output_directory_required');
 const mode=process.env.AGENTPROOF_WRITER_COMPARISON_MODE as 'mock'|'live-synthetic';
 await runSyntheticWriterComparison({mode,outputDirectory,apiKey:mode==='live-synthetic'?process.env.DEEPSEEK_API_KEY:undefined});
},3700000);
