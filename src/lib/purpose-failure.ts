import {purposeTimeoutMetadata} from './purpose-timeout';
import {GitHubFetchError,GitHubPullRequestHeadChangedError,GitHubPullRequestSourceChangedError,GitHubPullRequestSourceUnavailableError} from './github';
import {PURPOSE_SUMMARY_FAILURES,type PurposeSummaryFailure} from './purpose-summary';
const closedSummaryFailure=(value:unknown):PurposeSummaryFailure|undefined=>typeof value==='string'&&PURPOSE_SUMMARY_FAILURES.includes(value as PurposeSummaryFailure)?value as PurposeSummaryFailure:undefined;
/** Request-local metadata only. Never serialize exceptions or provider bodies. */
const closedCodes = new Set(['provider_invalid_prompt','github_source_unavailable','github_source_changed','github_head_changed','github_base_changed','purpose_language_mismatch','purpose_writer_invalid','purpose_writer_cannot_write','purpose_final_counter_reference', 'purpose_final_note_reference', 'purpose_final_member_reference', 'purpose_final_intent_reference', 'budget_amount_invalid', 'budget_call_timeout', 'budget_fx_invalid', 'budget_period_invalid', 'budget_price_invalid', 'budget_price_unconfigured', 'budget_reserve_invalid', 'budget_scope_required', 'budget_store_unavailable', 'budget_store_unconfigured', 'budget_unavailable', 'budget_unconfigured', 'duplicate', 'hard_pause', 'localization_action_budget', 'localization_blob_invalid', 'localization_clause_reference', 'localization_deadline', 'localization_diff_base_unconfirmed', 'localization_diff_snapshot_invalid', 'localization_disposed', 'localization_manifest_invalid', 'localization_metadata_body', 'localization_metadata_budget', 'localization_public_required', 'localization_private_access_changed', 'localization_schema', 'localization_scope_expansion', 'localization_selection_reference', 'localization_spec_budget', 'localization_tool_reference', 'purpose_account_contract_unconfirmed', 'purpose_assessment_schema', 'purpose_cache_usage_unconfirmed', 'purpose_call_budget', 'purpose_cancelled', 'purpose_checker_schema', 'purpose_core_unavailable', 'purpose_no_core_goal', 'purpose_no_citable_material', 'purpose_projection_shape', 'purpose_projection_text', 'purpose_projection_refs', 'purpose_projection_source', 'purpose_count_mismatch', 'purpose_duplicate_clause', 'purpose_final_checker_forbidden', 'purpose_final_clause_reference', 'purpose_final_counterevidence_budget', 'purpose_final_localization_required', 'purpose_final_packet_budget', 'purpose_final_quote', 'purpose_final_reference', 'purpose_final_schema', 'purpose_final_wire_schema', 'purpose_freshness_required', 'purpose_frozen_spec_mismatch', 'purpose_key_missing', 'purpose_model_mismatch', 'purpose_private_consent_required', 'purpose_provider_assignment_conflict', 'purpose_provider_body', 'purpose_provider_body_budget', 'purpose_provider_http', 'provider_invalid_request_error', 'provider_insufficient_quota', 'provider_credit_balance_exhausted', 'provider_model_not_found', 'provider_unsupported_parameter', 'provider_invalid_api_key', 'provider_rate_limit_exceeded', 'purpose_provider_incomplete', 'purpose_provider_refusal', 'purpose_provider_schema', 'purpose_provider_unavailable', 'purpose_public_required', 'purpose_review_unsafe', 'purpose_snapshot_required', 'purpose_source_closure', 'purpose_source_hash', 'purpose_spec_invalid', 'purpose_stage_flow_required', 'purpose_stage_provider_unavailable', 'purpose_stale', 'purpose_summary_invalid', 'purpose_timeout', 'purpose_token_count_unavailable', 'purpose_unsent_reference', 'purpose_usage_unconfirmed', 'purpose_wire_schema_unsupported', 'soft_stop', 'unknown', 'unsupported_background']);
export type PurposeFailureStage = 'runtime' | 'purpose' | 'locate' | 'assess' | 'check' | 'write';
export type PurposeFailurePhase = 'setup' | 'schema' | 'count' | 'budget' | 'transport' | 'usage' | 'parse' | 'validation' | 'source' | 'freshness' | 'projection';
export type PurposeSchemaFailure = {reason:string;keyword?:string;jsonKind?:string;jsonPosition?:number;textBytes?:number;outputMessages?:number;outputTextParts?:number};
type Context = {stage: PurposeFailureStage; phase: PurposeFailurePhase; providerHTTPStatus?: number | null; code?: string; providerResponse?:ReturnType<typeof closedProviderResponseMetadata>; schemaFailure?:PurposeSchemaFailure; summaryFailure?:PurposeSummaryFailure; counts?: Partial<Record<'clauses'|'evidence'|'changeQuotes'|'changeInterpretations'|'testQuotes'|'testInterpretations'|'projectedDescriptions'|'projectedRefs',number>>};
const contexts = new WeakMap<object, Context>();
const languageFields = ['text','title','purpose','expectedObservable','conditions','exceptions','ambiguities','openQuestions'] as const;
const languageScripts = ['hangul','han','kana','cyrillic','arabic','other_known','unclassified'] as const;
const specReasons = ['explore_shape','proposal_shape','missing_head','missing_base','clause_limit'] as const;
type ValidationFailure = {
 languageFailure?: {fieldCategory:typeof languageFields[number];scriptCategory:typeof languageScripts[number]};
 specFailure?: typeof specReasons[number];
 cannotWriteReason?: 'analysis_ambiguous'|'insufficient_description';
};
const validationFailures = new WeakMap<Error, ValidationFailure>();
/** Source-local closed metadata; it must not claim a stage or replace an existing Error/cause. */
export function annotatePurposeValidationFailure(error: Error, failure: ValidationFailure): void {
 const language=failure.languageFailure;
 validationFailures.set(error,{
  ...(language&&languageFields.includes(language.fieldCategory)&&languageScripts.includes(language.scriptCategory)?{languageFailure:{fieldCategory:language.fieldCategory,scriptCategory:language.scriptCategory}}:{}),
  ...(specReasons.includes(failure.specFailure!)?{specFailure:failure.specFailure}:{}),
  ...(['analysis_ambiguous','insufficient_description'].includes(failure.cannotWriteReason!)?{cannotWriteReason:failure.cannotWriteReason}:{})
 });
}
const failedFreshnessReads = new WeakSet<GitHubFetchError>();
/** Keep the original access error for callers while recording the failed current-source read. */
export function markPurposeFreshnessReadUnavailable(error:GitHubFetchError):void {failedFreshnessReads.add(error);}
/** Typed source failures only; never infer a category from message, class name, URL or response body. */
function sourceFailure(error: Error) {
 if(error instanceof GitHubFetchError && ['github_rate_limited','github_secondary_rate_limited','github_token_rejected','github_auth_required','github_permission_denied','github_not_found','github_fetch_failed'].includes(error.code))
  return {sourceReason:failedFreshnessReads.has(error)?'github_source_unavailable':error.code,sourceHTTPStatus:Number.isInteger(error.status)&&error.status>=100&&error.status<=599?error.status:null};
 if(error instanceof GitHubPullRequestHeadChangedError && (error.anchor==='head'||error.anchor==='base'))return {sourceReason:error.anchor==='head'?'github_head_changed':'github_base_changed'};
 if(error instanceof GitHubPullRequestSourceChangedError)return {sourceReason:'github_source_changed'};
 if(error instanceof GitHubPullRequestSourceUnavailableError)return {sourceReason:'github_source_unavailable',sourceHTTPStatus:Number.isInteger(error.status)&&error.status!>=100&&error.status!<=599?error.status:null};
}
/** Annotating keeps the original Error/PaidBudgetError identity and budget behavior. */
export function annotatePurposeFailure(error: unknown, context: Context): void {
 if(error instanceof Error && !contexts.has(error)) contexts.set(error, {...context,summaryFailure:closedSummaryFailure(context.summaryFailure),...(context.providerResponse?{providerResponse:closedProviderResponseMetadata(context.providerResponse)}:{}),...(context.schemaFailure?{schemaFailure:closedSchemaFailure(context.schemaFailure)}:{})});
}
export function purposeFailureDiagnostic(error: unknown, correlation?: string | null) {
 let current=error, context:Context|undefined, code='unknown';
 let timeout:ReturnType<typeof purposeTimeoutMetadata>;
 let source:ReturnType<typeof sourceFailure>;
 let validation:ValidationFailure|undefined;
 const seen=new Set<unknown>();
 for(let depth=0;current instanceof Error && depth<8 && !seen.has(current);depth++) {
  seen.add(current); timeout??=purposeTimeoutMetadata(current); source??=sourceFailure(current); validation??=validationFailures.get(current); const found=contexts.get(current); if(found)context=found;
  const candidate=current instanceof GitHubFetchError&&failedFreshnessReads.has(current)?'github_source_unavailable':'code' in current ? (current as Error & {code:unknown}).code : current.message;
  if(typeof candidate==='string' && closedCodes.has(candidate))code=candidate;
  if(current.name==='TimeoutError')code='purpose_timeout';
  if(current.name==='AbortError')code='purpose_cancelled';
  current=current.cause;
 }
 if(context?.code && closedCodes.has(context.code))code=context.code;
 const status=context?.providerHTTPStatus;
 const timeoutFields=timeout??(['purpose_timeout','purpose_cancelled'].includes(code)?{timeoutOrigin:'external_unknown' as const}:{});
 return {...timeoutFields,stage:context?.stage??'runtime',phase:context?.phase??'setup',code,
  providerHTTPStatus:Number.isInteger(status)&&status!>=100&&status!<=599?status!:null,
  ...(source??{}),
  ...(validation?{...validation,...(validation.languageFailure?{languageFailure:{...validation.languageFailure}}:{})}:{}),
  ...(context?.counts ? {counts:Object.fromEntries(['clauses','evidence','changeQuotes','changeInterpretations','testQuotes','testInterpretations','projectedDescriptions','projectedRefs'].flatMap(key=>{const n=context.counts![key as keyof NonNullable<Context['counts']>];return typeof n==='number'&&Number.isSafeInteger(n)&&n>=0&&n<=1024?[[key,n]]:[];}))} : {}),
  ...(context?.providerResponse?{providerResponse:closedProviderResponseMetadata(context.providerResponse)}:{}),
  ...(context?.schemaFailure?{schemaFailure:closedSchemaFailure(context.schemaFailure)}:{}),
  ...(closedSummaryFailure(context?.summaryFailure)?{summaryFailure:closedSummaryFailure(context?.summaryFailure)}:{}),
  requestCorrelation:typeof correlation==='string' && (/^[a-z0-9]{1,12}(?:::[a-z0-9]{1,12})?-\d{13}-[a-f0-9]{12,32}$/.test(correlation)||/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(correlation))?correlation:null};
}
/** The closed cause behind a generic analysis error, for the operator only. */
export function operatorFailureCode(error:Error&{code:string}):string {
 const diagnostic=purposeFailureDiagnostic(error);
 const source='sourceReason' in diagnostic?diagnostic.sourceReason:undefined;
 return source??(diagnostic.code==='unknown'?error.code:diagnostic.code);
}
export function logPurposeFailure(error:unknown, correlation?:string|null, anchor?:{repositoryHash:string;pullRequestNumber:number}):void {
 const safeAnchor=anchor&&/^[a-f0-9]{64}$/.test(anchor.repositoryHash)&&Number.isSafeInteger(anchor.pullRequestNumber)&&anchor.pullRequestNumber>0?{repositoryHash:anchor.repositoryHash,pullRequestNumber:anchor.pullRequestNumber}:{};
 console.warn('agentproof_purpose_failure',JSON.stringify({...purposeFailureDiagnostic(error,correlation),...safeAnchor}));
}

/** A consumed, settled attempt failed; this is not a terminal request failure. */
export function logPurposeAttemptFailure(error:unknown, context:{stage:'purpose'|'assess';callsUsed:number;reason:'language'|'purpose_prose_shape'|'assess_prose_shape';requestHash:string;payloadHash:string}) {
 const record={event:'attempt_failed' as const,stage:context.stage,attempt:1 as const,decision:'retry' as const,
  retryReason:context.reason,origin:'model_output' as const,usageKnown:true,settlementConfirmed:true,
  callsUsed:context.callsUsed,requestHash:context.requestHash,payloadHash:context.payloadHash,failure:purposeFailureDiagnostic(error)};
 console.warn('agentproof_purpose_attempt_failure',JSON.stringify(record));
 return record;
}

/** E85: a Claude writer answer failed local validation. Rejection reason and keyword only, never text. */
export function logWriterAttemptFailure(error:unknown,context:{attempt:1|2;decision:'retry'|'fallback';callsUsed:number;rejection:{reason:string;keyword?:string}}) {
 const record={event:'attempt_failed' as const,stage:'write' as const,attempt:context.attempt,decision:context.decision,retryReason:'writer_invalid' as const,origin:'model_output' as const,usageKnown:true,settlementConfirmed:true,
  callsUsed:context.callsUsed,writerRejection:{reason:context.rejection.reason,...(context.rejection.keyword?{keyword:context.rejection.keyword}:{})},failure:purposeFailureDiagnostic(error)};
 console.warn('agentproof_purpose_attempt_failure',JSON.stringify(record));
 return record;
}

/** Only fixed provider discriminators, never arbitrary message/type/param or body. */
export function closedProviderFailure(body:unknown):string|undefined {
 const code=(body as {error?:{code?:unknown}}|null)?.error?.code;
 return typeof code==='string' && ['invalid_request_error','insufficient_quota','credit_balance_exhausted','model_not_found','unsupported_parameter','invalid_api_key','rate_limit_exceeded','invalid_prompt'].includes(code)?'provider_'+code:undefined;
}

const ACCOUNT_BALANCE_CODES=new Set(['provider_credit_balance_exhausted','provider_insufficient_quota']);
/** Our own provider balance is an operator matter: tenants see only a communication failure. The diagnostic log keeps the exact code. */
export function tenantFailureMessage(error:Error):string {
 return ACCOUNT_BALANCE_CODES.has(purposeFailureDiagnostic(error).code)?'A communication error occurred during analysis. No report was saved. Please try again later.':error.message;
}

/** Fixed schema/JSON failure kinds and bounded numbers; arbitrary parser messages and field names never escape. */
export function closedSchemaFailure(value:unknown) {
 const v=value&&typeof value==='object'&&!Array.isArray(value)?value as Record<string,unknown>:{};
 const keyword=typeof v.keyword==='string'&&['required','additionalProperties','enum','type','minItems','maxItems','minLength','maxLength','anyOf','pattern','const'].includes(v.keyword)?v.keyword:undefined;
 const reason=typeof v.reason==='string'&&['output_bound','empty','size','json','schema'].includes(v.reason)?v.reason:'unknown';
 const kinds=['markdown','unexpected_end','unterminated_string','invalid_escape','control_character','trailing_content','syntax','unknown'];
 const numbers=reason==='json'?Object.fromEntries(Object.entries({jsonPosition:256000,textBytes:256000,outputMessages:4096,outputTextParts:4096}).flatMap(([key,max])=>typeof v[key]==='number'&&Number.isSafeInteger(v[key])&&v[key]>=0&&v[key]<=max?[[key,v[key]]]:[])):{};
 return {reason,...(keyword?{keyword}:{}),...(reason==='json'&&v.jsonKind!==undefined?{jsonKind:typeof v.jsonKind==='string'&&kinds.includes(v.jsonKind)?v.jsonKind:'unknown'}:{}),...numbers};
}

/** Flat closed metadata only: never retain a provider body, reason text or reasoning. */
export function closedProviderResponseMetadata(value:unknown) {
 const v=value&&typeof value==='object'&&!Array.isArray(value)?value as Record<string,unknown>:{};
 const token=(key:string)=>typeof v[key]==='number'&&Number.isSafeInteger(v[key])&&v[key]>=0?v[key] as number:null;
 return {
  status:typeof v.status==='string'&&['in_progress','completed','incomplete','failed'].includes(v.status)?v.status:'unknown',
  incompleteReason:typeof v.incompleteReason==='string'&&['max_output_tokens','content_filter'].includes(v.incompleteReason)?v.incompleteReason:'unknown',
  inputTokens:token('inputTokens'),outputTokens:token('outputTokens'),totalTokens:token('totalTokens'),
  cachedInputTokens:token('cachedInputTokens'),reasoningTokens:token('reasoningTokens')
 };
}
