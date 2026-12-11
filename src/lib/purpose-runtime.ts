import {createPurposeReaderWriter,TERRA_READER_PROFILE} from './purpose-reader-writing';
import {createHash} from 'node:crypto';
import {timeLocate} from './purpose-locate-timing';
import {resolveReportLanguage,type ReportLanguage} from './tenant-report-language';
import {isPrivateAnalysisGrantCurrent} from './github-analysis-access';
import {readGitHubRepositoryPrivate} from './github-repository-visibility';
import {isPurposeReviewForSummary} from './purpose-summary';
import {analysisDiagnostic} from './analysis-diagnostics';
import {createPurposeProvider,LUNA_PURPOSE_PROFILE} from './purpose-provider';
import {CLAUDE_ANALYSIS_PROFILE,claudeWriterSettings,purposeProviderFamily} from './anthropic-purpose-wire';
import {createGitHubPurposeRepositoryBackend} from './purpose-repository-github';
import {purposeFailureDiagnostic} from './purpose-failure';
import type {PurposeSourceTiming} from './purpose-source-timing';
import type {PurposeAssessmentOptions} from './purpose-assessment';
import type {PullRequestInput,VerificationReportV2} from './types';
/** Closed failure, safe to return to a tenant. Rejected proposals belong only to opt-in private diagnostics. */
export class PurposeAnalysisError extends Error {
 readonly code='purpose_unavailable';
 constructor(cause?:unknown){super('Core purpose analysis could not be completed. No report was saved.',{cause});this.name='PurposeAnalysisError';}
}
/** Operational advisory analyses use one pinned provider; off/shadow legacy contracts remain separate. */
export function createRuntimePurposeOptions(input:PullRequestInput,options:{env:Record<string,string|undefined>;requestCorrelation?:string|null;token?:string;signal?:AbortSignal;readCurrentInput:(signal?:AbortSignal)=>Promise<PullRequestInput|null>;reportLanguage?:ReportLanguage;privateGrant?:{tenantId:string;repositoryFullName:string;installationId:number;repositoryId:number}}):PurposeAssessmentOptions {
 const grant=options.privateGrant, repo=/^https:\/\/github\.com\/([\w.-]+\/[\w.-]+)\/pull\/\d+$/.exec(input.url??'')?.[1];
 if(input.repositoryPrivate!==false && (input.repositoryPrivate!==true||!grant||!options.token||!repo||repo.toLowerCase()!==grant.repositoryFullName.toLowerCase()||!Number.isSafeInteger(grant.repositoryId)||grant.repositoryId<=0||!Number.isSafeInteger(grant.installationId)||grant.installationId<=0))throw new PurposeAnalysisError(new Error('purpose_private_consent_required'));
 const authorizePrivate=input.repositoryPrivate===true?async(signal?:AbortSignal)=>timeLocate('authorization',async()=>{
  signal?.throwIfAborted();
  // The metadata-only visibility read is independent of the first grant read; a denied grant still wins first.
  const granted=timeLocate('private_grant',()=>isPrivateAnalysisGrantCurrent(grant!,options.env as NodeJS.ProcessEnv));
  const visibility=timeLocate('repository_visibility',()=>readGitHubRepositoryPrivate(grant!.repositoryFullName,options.token!,{repositoryId:grant!.repositoryId,signal}));
  visibility.catch(()=>{});
  if(!await granted)return false;
  const privateNow=await visibility;
  signal?.throwIfAborted();
  return privateNow===true&&await timeLocate('private_grant',()=>isPrivateAnalysisGrantCurrent(grant!,options.env as NodeJS.ProcessEnv));
 }):undefined;
 // E85: Claude by default; AGENTPROOF_PURPOSE_PROVIDER=openai restores the previous Luna/Terra route.
 const claude=purposeProviderFamily(options.env)==='anthropic';
 const apiKey=(claude?options.env.ANTHROPIC_API_KEY:options.env.OPENAI_API_KEY)?.trim();
 if(!apiKey)throw new PurposeAnalysisError(new Error('purpose_key_missing'));
 // An API key alone does not attest the account's count/uncached-price contract.
 const contractConfirmed=(claude?options.env.AGENTPROOF_ANTHROPIC_PURPOSE_CONTRACT_CONFIRMED:options.env.AGENTPROOF_OPENAI_PURPOSE_CONTRACT_CONFIRMED)==='1';
 const requestCorrelation=purposeFailureDiagnostic(null,options.requestCorrelation).requestCorrelation;
 const onSourceTiming=(event:PurposeSourceTiming)=>console.info('agentproof_source_timing',JSON.stringify({...event,requestCorrelation}));
 // Luna (or Claude Haiku) analyzes; Terra (or Claude Sonnet) writes source-grounded rows for those same purposes.
 return {readerWriter:createPurposeReaderWriter({apiKey,...(claude?claudeWriterSettings(options.env):{model:TERRA_READER_PROFILE.model}),generationRetry:true,format:'rows',contractConfirmed,authorizePrivate,anchor:{requestCorrelation:options.requestCorrelation,repositoryHash:createHash('sha256').update(repo?.toLowerCase()??'').digest('hex'),pullRequestNumber:Number(input.url?.match(/\/pull\/(\d+)$/)?.[1])}}),mode:'advisory',flow:'explore_final_v1',finalFormat:'purpose_units_v2',qualifierAssessment:'member_comparison_v2',dualJudgment:options.env.AGENTPROOF_PURPOSE_DUAL_JUDGMENT!=='0',assessFanout:claude&&options.env.AGENTPROOF_CLAUDE_ASSESS_FANOUT!=='0',locateCache:claude&&options.env.AGENTPROOF_CLAUDE_LOCATE_CACHE!=='0',conditionFollowup:claude&&options.env.AGENTPROOF_CLAUDE_CONDITION_FOLLOWUP==='1',coreTiebreak:claude&&options.env.AGENTPROOF_CLAUDE_CORE_TIEBREAK!=='0',descriptionCheck:claude&&options.env.AGENTPROOF_CLAUDE_DESCRIPTION_CHECK!=='0',reportLanguage:resolveReportLanguage(options.reportLanguage),provider:createPurposeProvider({model:claude?CLAUDE_ANALYSIS_PROFILE.model:LUNA_PURPOSE_PROFILE.model,generationRetry:true,apiKey,contractConfirmed,authorizePrivate}),signal:options.signal,authorizePrivate,readCurrentInput:async(signal)=>{
   const active=signal&&options.signal?AbortSignal.any([signal,options.signal]):signal??options.signal;
   active?.throwIfAborted();
   if(authorizePrivate&&!await authorizePrivate(active))throw new Error('purpose_private_consent_required');
   const current=await options.readCurrentInput(active);
   active?.throwIfAborted();
   if(authorizePrivate&&!await authorizePrivate(active))throw new Error('purpose_private_consent_required');
   return current;
  },localization:{mode:'ai',pairSelectedHunkBases:claude,timingAnchor:{requestCorrelation:options.requestCorrelation,repositoryHash:createHash('sha256').update(repo?.toLowerCase()??'').digest('hex'),pullRequestNumber:Number(input.url?.match(/\/pull\/(\d+)$/)?.[1])},backend:createGitHubPurposeRepositoryBackend(input,{token:options.token,onSourceTiming,...(authorizePrivate?{privateAccess:{repositoryId:grant!.repositoryId,authorize:authorizePrivate}}:{})}),onInvalid:event=>analysisDiagnostic('selection','failure',()=>({purposeStage:'locate',reason:'rejected',localizationInvalid:event}))}};
}
export function requireCompletedPurpose(report:VerificationReportV2):void {
 if(!report.purposeAssessment||!isPurposeReviewForSummary(report.purposeReview,report.purposeAssessmentSummary))throw new PurposeAnalysisError(new Error('purpose_core_unavailable'));
}
