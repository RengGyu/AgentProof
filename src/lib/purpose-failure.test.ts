import {it,expect,vi,afterEach} from 'vitest';
import {annotatePurposeFailure,annotatePurposeValidationFailure,purposeFailureDiagnostic,logPurposeFailure,tenantFailureMessage} from './purpose-failure';
import {PurposeAnalysisError,createRuntimePurposeOptions} from './purpose-runtime';
import {GitHubFetchError,GitHubPullRequestHeadChangedError,GitHubPullRequestSourceChangedError} from './github';
afterEach(()=>{vi.restoreAllMocks();vi.unstubAllEnvs();});
it('copies only closed validation categories while preserving stage, usage and Error identity without inventing a timeout',()=>{
 const cause=new Error('PRIVATE_CAUSE_CANARY'),error=new Error('purpose_language_mismatch',{cause});
 const detail={languageFailure:{fieldCategory:'text',scriptCategory:'cyrillic',raw:'PRIVATE_TEXT_CANARY'},raw:'PRIVATE_BODY_CANARY'};
 annotatePurposeValidationFailure(error,detail as any);
 detail.languageFailure.fieldCategory='PRIVATE_PATH_CANARY';
 annotatePurposeFailure(error,{stage:'assess',phase:'parse',providerResponse:{status:'completed',incompleteReason:'unknown',inputTokens:10,outputTokens:4,totalTokens:14,cachedInputTokens:0,reasoningTokens:1}});
 expect(error.cause).toBe(cause);
 const diagnostic=purposeFailureDiagnostic(new Error('PRIVATE_WRAPPER_CANARY',{cause:error}));
 expect(diagnostic).toMatchObject({stage:'assess',phase:'parse',languageFailure:{fieldCategory:'text',scriptCategory:'cyrillic'},providerResponse:{inputTokens:10,outputTokens:4,totalTokens:14}});
 expect(diagnostic).not.toHaveProperty('timeoutMs');expect(JSON.stringify(diagnostic)).not.toContain('CANARY');
 diagnostic.languageFailure!.fieldCategory='PRIVATE_RETURNED_CANARY' as any;
 expect(purposeFailureDiagnostic(error).languageFailure).toEqual({fieldCategory:'text',scriptCategory:'cyrillic'});
 for(const field of ['fieldCategory','scriptCategory']){
  const forged=new Error('purpose_language_mismatch');
  annotatePurposeValidationFailure(forged,{languageFailure:{fieldCategory:'text',scriptCategory:'cyrillic',[field]:'PRIVATE_CANARY'},specFailure:'PRIVATE_REASON_CANARY',cannotWriteReason:'PRIVATE_REASON_CANARY'} as any);
  const safe=purposeFailureDiagnostic(forged);expect(safe).not.toHaveProperty('languageFailure');expect(safe).not.toHaveProperty('specFailure');expect(safe).not.toHaveProperty('cannotWriteReason');expect(JSON.stringify(safe)).not.toContain('CANARY');
 }
});
it.each(['github_rate_limited','github_secondary_rate_limited','github_token_rejected','github_auth_required','github_permission_denied','github_not_found','github_fetch_failed'] as const)('preserves typed source reason %s separately from provider HTTP without error text',sourceReason=>{
 const original=new GitHubFetchError(429,sourceReason,'https://private.invalid/TOKEN_CANARY BODY_CANARY');
 annotatePurposeFailure(original,{stage:'write',phase:'freshness',providerHTTPStatus:200});
 const wrapped=new PurposeAnalysisError(new Error('WRAPPER_CANARY',{cause:original})),warn=vi.spyOn(console,'warn').mockImplementation(()=>{});
 const safe=purposeFailureDiagnostic(wrapped);expect(safe).toMatchObject({stage:'write',phase:'freshness',code:'unknown',sourceReason,sourceHTTPStatus:429,providerHTTPStatus:200});
 expect(wrapped.cause).toBeInstanceOf(Error);expect((wrapped.cause as Error).cause).toBe(original);logPurposeFailure(wrapped);
 expect(JSON.stringify(warn.mock.calls)).not.toMatch(/CANARY|private\.invalid|stack|tokenProvided|reason"/);
});
it.each(['head','base','source'] as const)('keeps only the typed %s anchor/source change discriminator',kind=>{
 const error=kind==='source'?new GitHubPullRequestSourceChangedError():new GitHubPullRequestHeadChangedError('EXPECTED_SHA_CANARY','OBSERVED_SHA_CANARY','final',kind);
 expect(purposeFailureDiagnostic(new Error('WRAPPER_CANARY',{cause:error}))).toMatchObject({sourceReason:'github_'+kind+'_changed'});
 expect(JSON.stringify(purposeFailureDiagnostic(error))).not.toMatch(/CANARY|expected|observed|phase.*final/);
});
it.each([0,99,600,Infinity,NaN,'429'])('bounds source HTTP status %s and rejects forged names/codes',status=>{
 const error=new GitHubFetchError(status as number,'github_fetch_failed','TOKEN_CANARY');
 expect(purposeFailureDiagnostic(error)).toMatchObject({sourceReason:'github_fetch_failed',sourceHTTPStatus:null});
 const forged=Object.assign(new Error('TOKEN_CANARY'),{name:'GitHubFetchError',code:'github_rate_limited',status:429});
 expect(purposeFailureDiagnostic(forged)).toMatchObject({code:'unknown'});expect(purposeFailureDiagnostic(forged)).not.toHaveProperty('sourceReason');
});
it('limits JSON diagnostics to closed kinds and bounded integers without retaining parser messages or raw fields',()=>{
 const e=new Error('purpose_provider_schema');annotatePurposeFailure(e,{stage:'purpose',phase:'parse',schemaFailure:{reason:'json',jsonKind:'KEY_CANARY',jsonPosition:-1,textBytes:Infinity,outputMessages:5000,outputTextParts:'SOURCE_CANARY',message:'RAW_CANARY',fieldName:'AUTHOR_CANARY'}} as any);
 expect(purposeFailureDiagnostic(e).schemaFailure).toEqual({reason:'json',jsonKind:'unknown'});
 const safe=new Error('purpose_provider_schema');annotatePurposeFailure(safe,{stage:'purpose',phase:'parse',schemaFailure:{reason:'json',jsonKind:'trailing_content',jsonPosition:24,textBytes:42,outputMessages:2,outputTextParts:3}} as any);
 expect(purposeFailureDiagnostic(safe).schemaFailure).toEqual({reason:'json',jsonKind:'trailing_content',jsonPosition:24,textBytes:42,outputMessages:2,outputTextParts:3});
});
it('preserves a closed nested failure and never logs arbitrary messages, proposals, headers or stack',()=>{
 const error=new Error('purpose_final_quote',{cause:new Error('secret source prompt')});
 annotatePurposeFailure(error,{stage:'assess',phase:'validation',providerHTTPStatus:200});
 const wrapped=new PurposeAnalysisError(error);const warn=vi.spyOn(console,'warn').mockImplementation(()=>{});
 logPurposeFailure(wrapped,'cookie secret');
 expect(warn).toHaveBeenCalledWith('agentproof_purpose_failure',JSON.stringify({stage:'assess',phase:'validation',code:'purpose_final_quote',providerHTTPStatus:200,requestCorrelation:null}));
 expect(wrapped.message).toBe('Core purpose analysis could not be completed. No report was saved.');
 expect(purposeFailureDiagnostic(new Error('private unknown code/prompt'))).toMatchObject({code:'unknown'});
});
it('keeps inner transport stage over outer wrapping and restricts correlation to existing validated IDs',()=>{
 const e=new Error('purpose_token_count_unavailable');annotatePurposeFailure(e,{stage:'purpose',phase:'count',providerHTTPStatus:400});annotatePurposeFailure(e,{stage:'runtime',phase:'validation'});
 expect(purposeFailureDiagnostic(new PurposeAnalysisError(e),'p87dg-1791872898005-1e3d54e4fb97')).toEqual({stage:'purpose',phase:'count',code:'purpose_token_count_unavailable',providerHTTPStatus:400,requestCorrelation:'p87dg-1791872898005-1e3d54e4fb97'});
});
it('does not throw or log a recoverable rejection with diagnostics off; missing key still fails',()=>{
 vi.stubEnv('AGENTPROOF_ANALYSIS_DIAGNOSTICS','0');const info=vi.spyOn(console,'info').mockImplementation(()=>{});
 const input={repositoryPrivate:false,url:'https://github.com/owner/repo/pull/7'} as any;
 const o=createRuntimePurposeOptions(input,{env:{AGENTPROOF_PURPOSE_PROVIDER:'openai',OPENAI_API_KEY:'OPENAI_CANARY',DEEPSEEK_API_KEY:'fixture'},readCurrentInput:async()=>null});
 expect(()=>o.localization!.onInvalid!({reason:'localization_clause_reference',proposal:'secret code',hash:'a'.repeat(64)})).not.toThrow();expect(info).not.toHaveBeenCalled();
 try{createRuntimePurposeOptions(input,{env:{},readCurrentInput:async()=>null});}catch(x){expect(purposeFailureDiagnostic(x)).toMatchObject({code:'purpose_key_missing'});}
});
it('keeps projection diagnostics limited to closed code and bounded numeric counts',()=>{
 const error=new Error('purpose_projection_refs');annotatePurposeFailure(error,{stage:'assess',phase:'projection',counts:{clauses:2,evidence:3,projectedDescriptions:1,projectedRefs:3,changeQuotes:NaN,testQuotes:2048,rawText:'SECRET',prompt:'CODE'} as any});
 const d=purposeFailureDiagnostic(error);expect(d).toMatchObject({code:'purpose_projection_refs',counts:{clauses:2,evidence:3,projectedDescriptions:1,projectedRefs:3}});expect(JSON.stringify(d)).not.toMatch(/SECRET|CODE|NaN|2048|rawText|prompt/);
});
it('logs only a tenant-bound repository hash and PR number beside the existing private correlation',()=>{
 const warn=vi.spyOn(console,'warn').mockImplementation(()=>{});const error=new Error('secret prose');
 logPurposeFailure(error,null,{repositoryHash:'a'.repeat(64),pullRequestNumber:48});
 expect(JSON.parse(warn.mock.calls[0][1] as string)).toMatchObject({repositoryHash:'a'.repeat(64),pullRequestNumber:48,code:'unknown'});
 logPurposeFailure(error,null,{repositoryHash:'raw/private-repo TOKEN',pullRequestNumber:NaN});expect(warn.mock.calls[1][1]).not.toMatch(/repositoryHash|TOKEN|private-repo|secret/);
});

it('normalizes malformed provider completion fields and token values without logging free text',()=>{
 const e=new Error('purpose_provider_incomplete');annotatePurposeFailure(e,{stage:'purpose',phase:'parse',providerHTTPStatus:200,providerResponse:{status:'PRIVATE_STATUS_CANARY',incompleteReason:'PRIVATE_REASON_CANARY',inputTokens:NaN,outputTokens:Infinity,totalTokens:-1,cachedInputTokens:'TOKEN_CANARY',reasoningTokens:{raw:'SOURCE_CANARY'},raw:'RAW_CANARY'}} as any);
 const safe=purposeFailureDiagnostic(new PurposeAnalysisError(e));expect(safe).toMatchObject({providerResponse:{status:'unknown',incompleteReason:'unknown',inputTokens:null,outputTokens:null,totalTokens:null,cachedInputTokens:null,reasoningTokens:null}});expect(JSON.stringify(safe)).not.toMatch(/CANARY|NaN|Infinity|raw/);
});

it.each(['in_progress','completed','incomplete','failed'] as const)('keeps only allowlisted provider status %s and preserves valid zero token counts',status=>{
 const e=new Error('purpose_provider_incomplete');annotatePurposeFailure(e,{stage:'purpose',phase:'parse',providerResponse:{status,incompleteReason:'content_filter',inputTokens:0,outputTokens:1,totalTokens:1,cachedInputTokens:0,reasoningTokens:0}});
 expect(purposeFailureDiagnostic(e)).toMatchObject({providerResponse:{status,incompleteReason:'content_filter',inputTokens:0,outputTokens:1,totalTokens:1,cachedInputTokens:0,reasoningTokens:0}});
});
it.each([undefined,null,[],{status:{raw:'PRIVATE_CANARY'},incompleteReason:['PRIVATE_CANARY'],inputTokens:1.5,outputTokens:Number.MAX_SAFE_INTEGER+1}])('maps missing/malformed completion metadata to unknown and missing counts to null',value=>{
 const e=new Error('purpose_provider_incomplete');annotatePurposeFailure(e,{stage:'purpose',phase:'parse',providerResponse:value??{}} as any);const safe=purposeFailureDiagnostic(e);
 expect(safe).toMatchObject({providerResponse:{status:'unknown',incompleteReason:'unknown',inputTokens:null,outputTokens:null,totalTokens:null,cachedInputTokens:null,reasoningTokens:null}});expect(JSON.stringify(safe)).not.toMatch(/PRIVATE_CANARY|9007199254740992|1\.5/);
});

it('reports the final unit counter-reference rejection as its closed code instead of unknown',async()=>{
 const {purposeFailureDiagnostic,annotatePurposeFailure}=await import('./purpose-failure');const error=new Error('purpose_final_counter_reference');annotatePurposeFailure(error,{stage:'assess',phase:'validation'});
 expect(purposeFailureDiagnostic(error)).toMatchObject({stage:'assess',phase:'validation',code:'purpose_final_counter_reference'});
 expect(purposeFailureDiagnostic(new Error('purpose_final_counter_reference PRIVATE_CANARY')).code).toBe('unknown');
});


it('distinguishes summary contract failures without changing the public code or leaking canary values',async()=>{
 const {purposeSummaryFailure,isPurposeSummary}=await import('./purpose-summary');
 const {projectPurposeSummary}=await import('./purpose-contract');
 const valid:any={version:1,flow:'explore_final_v1',scope:'stated_purpose_at_snapshot',state:'limited',overall:'partial',goals:[{goalId:'pg_'+'a'.repeat(24),authority:'author_claim',achievement:'partial',assurance:'evidence_assessed',implementation:'supports',testRelation:'unknown',execution:'not_observed'}],limitations:['localization_invalid']};
 expect(purposeSummaryFailure(valid)).toBeNull();expect(isPurposeSummary(valid)).toBe(true);
 const duplicate=structuredClone(valid);duplicate.goals.push({...duplicate.goals[0]});
 const ceiling=structuredClone(valid);ceiling.overall='fulfilled';ceiling.goals[0].achievement='fulfilled';
 for(const [value,reason] of [[{...valid,limitations:['RAW_FIELD_CANARY']},'limitation_enum'],[{...valid,extra:'RAW_VALUE_CANARY'},'shape'],[duplicate,'duplicate_goal'],[{...valid,overall:'unclear'},'overall_mismatch'],[ceiling,'assurance_ceiling']] as const){expect(purposeSummaryFailure(value)).toBe(reason);expect(isPurposeSummary(value)).toBe(false);}
 for(const malformed of [null,[],false,'RAW_CANARY',{}, {...valid,limitations:'RAW_CANARY'}])expect(purposeSummaryFailure(malformed)).toBe('shape');
 for(const summaryFailure of ['limitation_enum','shape','duplicate_goal','overall_mismatch','assurance_ceiling','RAW_REASON_CANARY',{raw:'RAW_CANARY'}]){
  const e=new Error('purpose_summary_invalid');annotatePurposeFailure(e,{stage:'assess',phase:'projection',summaryFailure} as any);
  const d=purposeFailureDiagnostic(new PurposeAnalysisError(e));expect(d.code).toBe('purpose_summary_invalid');expect(JSON.stringify(d)).not.toContain('CANARY');if(typeof summaryFailure==='string'&&!summaryFailure.includes('CANARY'))expect(d.summaryFailure).toBe(summaryFailure);else expect(d).not.toHaveProperty('summaryFailure');
 }
 const a:any={scope:valid.scope,state:valid.state,overall:valid.overall,goals:[{...valid.goals[0],clauseResults:[{implementation:'supports',testRelation:'unknown',execution:'not_observed'}]}],limitations:['RAW_LIMITATION_CANARY']};
 const warn=vi.spyOn(console,'warn').mockImplementation(()=>{});let error:unknown;try{projectPurposeSummary(a);}catch(e){error=e;}
 expect((error as Error).message).toBe('purpose_summary_invalid');expect(purposeFailureDiagnostic(error)).toMatchObject({stage:'assess',phase:'projection',code:'purpose_summary_invalid',summaryFailure:'limitation_enum'});logPurposeFailure(error);expect(warn.mock.calls[0][1]).not.toContain('CANARY');
});
it('replaces the tenant message only for an exhausted provider balance',()=>{
 const of=(code:string)=>{const e=new Error('OWN_MESSAGE');annotatePurposeFailure(e,{stage:'locate',phase:'usage',providerHTTPStatus:429,code});return e;};
 for(const code of ['provider_credit_balance_exhausted','provider_insufficient_quota'])expect(tenantFailureMessage(of(code))).toBe('A communication error occurred during analysis. No report was saved. Please try again later.');
 for(const code of ['purpose_provider_http','provider_rate_limit_exceeded','provider_invalid_api_key','purpose_usage_unconfirmed'])expect(tenantFailureMessage(of(code))).toBe('OWN_MESSAGE');
 expect(tenantFailureMessage(new Error('OWN_MESSAGE'))).toBe('OWN_MESSAGE');
});
