import {afterEach,expect,it,vi} from 'vitest';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {createRuntimePurposeOptions,requireCompletedPurpose} from './purpose-runtime';
import {assessPurpose} from './purpose-assessment';
import {capturePurposeDiffIndex} from './purpose-github';
import {purposeHash} from './purpose-contract';
import {generateVerificationReportV2FromInput} from './verifier';
import {purposeRuntimeFetch} from './test-support/purpose-runtime-fixture';
import {PaidBudgetError,withPaidAnalysis} from './paid-budget';
import {withAnalysisDiagnostics} from './analysis-diagnostics';
import {recordPurposeTimeout} from './purpose-timeout';
import * as repository from './purpose-repository';
import {prepareTenantDetailReportForStorage} from './server-report-store';
import {projectTenantPersistedReport,validateTenantPersistedReport} from './tenant-report-validation';
import {selectedReportToText,dashboardReportToMarkdown,dashboardReportToJson} from './dashboard-report-export';
import {reportToMarkdown} from './markdown';
import {ReportTopSummary} from '../components/ReportTopSummary';

afterEach(()=>{vi.unstubAllGlobals();vi.unstubAllEnvs();vi.restoreAllMocks();});
const reasons=['localization_schema','localization_action_budget','localization_clause_reference','localization_selection_reference','localization_tool_reference','localization_scope_expansion','localization_diff_base_unconfirmed'] as const;
type Reason=typeof reasons[number];
function setup({reason='localization_scope_expansion',zero=false,locale='en',fail}: {reason?:Reason;zero?:boolean;locale?:'en'|'ko';fail?:(q:any)=>never}={}){
 const head='a'.repeat(40),base='b'.repeat(40);
 const input:any={title:'Retain pending work',taskText:'',description:'Keep pending work.',repositoryPrivate:false,url:'https://github.com/owner/repo/pull/7',changedFiles:[{path:'queue.py',status:'modified',patch:'@@ -1 +1 @@\n-pending = discard()\n+pending = retain()'}],checks:[],logs:[],sourceProvenance:{version:1,origin:'github_snapshot',headSha:head,baseSha:base,evidenceCapturedAt:'2026-11-16T00:00:00Z',inputFingerprint:{version:1,algorithm:'sha256',value:'c'.repeat(64),coverage:'github_metadata'}}};
 capturePurposeDiffIndex(input,input.changedFiles.map((f:any)=>({filename:f.path,patch:f.patch})),{baseRefSha:base,diffBaseSha:base,headSha:head});
 vi.stubEnv('AGENTPROOF_CONTROL_PLANE_SUPABASE_URL','https://budget.fixture');vi.stubEnv('AGENTPROOF_CONTROL_PLANE_SUPABASE_SERVICE_ROLE_KEY','synthetic-service');vi.stubEnv('AGENTPROOF_ANALYSIS_DIAGNOSTICS','1');
 const info=vi.spyOn(console,'info').mockImplementation(()=>{}),requests:{stage:string;count:boolean}[]=[];
 vi.stubGlobal('fetch',purposeRuntimeFetch(async()=>{throw Error('unexpected_network');},'owner/repo','queue.py',{onRequest:(b,count)=>{const q=JSON.parse(b.input[1].content);requests.push({stage:q.stage??'write',count});}}));
 const opts=createRuntimePurposeOptions(input,{env:{OPENAI_API_KEY:'synthetic-key',AGENTPROOF_OPENAI_PURPOSE_CONTRACT_CONFIRMED:'1'},readCurrentInput:async()=>input,reportLanguage:locale}),provider=opts.provider!;
 // These three checks are guarded earlier by the cumulative wire schema or require
 // a repository race; inject their exact boundary errors after one real read.
 const injected=['localization_clause_reference','localization_tool_reference','localization_diff_base_unconfirmed'].includes(reason);
 if(injected){const create=repository.createPurposeRepository;vi.spyOn(repository,'createPurposeRepository').mockImplementation(async(...args)=>{const r=await create(...args),execute=r.execute;let reads=0;r.execute=async(...a)=>{if(++reads===2)throw Error(reason);return execute(...a);};return r;});}
 let rejected:unknown;const seen:any[]=[];
 opts.provider=async(q:any,s)=>{
  seen.push(q);if(q.stage==='locate'&&q.localization.round===(zero?0:1)){
   if(fail)fail(q);
   const clauseId=q.spec.goals[0].clauses[0].id,action={targetId:q.localization.initial.changed.find((f:any)=>f.side==='head').id,startLine:1,endLine:1,clauseId};
   const selection={clauseId,evidenceRefs:q.localization.selectionSources.map((e:any)=>e.id),counterEvidenceRefs:[]};
   rejected=reason==='localization_schema'?{invalid:'PRIVATE_REJECTED_RESPONSE sk-secret-fixture-123456'}
    :reason==='localization_action_budget'?{actions:[action],clauses:[selection],stopReason:'continue'}
    :reason==='localization_selection_reference'?{actions:[],clauses:[{...selection,evidenceRefs:['pe_unissued']}],stopReason:'selected'}
    :{actions:[{...action,targetId:injected?action.targetId:'lf_PRIVATE_REJECTED_RESPONSE'}],clauses:[],stopReason:'continue'};
   return rejected;
  }
  return provider(q,s);
 };
 const run=async()=>{let out!:Awaited<ReturnType<typeof assessPurpose>>;await withAnalysisDiagnostics(new Request('http://localhost/analyze'),async()=>{out=await withPaidAnalysis('localization-recovery',()=>assessPurpose(input,generateVerificationReportV2FromInput(input),opts));return Response.json({ok:true});});return out;};
 return {run,opts,input,requests,seen,rejected:()=>rejected,events:()=>info.mock.calls.filter(c=>c[0]==='agentproof_analysis_diagnostic').map(c=>JSON.parse(String(c[1])))};
}

it.each(reasons)('finishes with acquired evidence after recoverable %s, without another locate request',async reason=>{
 const f=setup({reason}),out=await f.run();requireCompletedPurpose(out.report);
 expect(f.seen.map(q=>q.stage)).toEqual(['purpose','locate','locate','assess']);
 expect(out.assessment!.limitations).toContain('localization_invalid');expect(out.report.purposeAssessmentSummary!.limitations).toContain('localization_invalid');expect(out.assessment!.state).toBe('limited');
 const assessed=f.seen.find(q=>q.stage==='assess');expect(assessed.evidence).toHaveLength(1);expect(assessed.evidence[0]).toMatchObject({path:'queue.py',content:'pending = retain()'});
 expect(out.report.purposeReview!.clauses[0].evidenceRefs).toContain(assessed.evidence[0].id);expect(f.requests.filter(r=>r.stage==='write'&&!r.count)).toHaveLength(1);
 const event=f.events().find(e=>e.localizationInvalid);expect(event).toMatchObject({stage:'selection',outcome:'failure',purposeStage:'locate',localizationInvalid:{reason,hash:purposeHash(f.rejected())}});
 expect(event.localizationInvalid.proposal).toContain(reason==='localization_schema'?'invalid':'actions');expect(JSON.stringify(event)).not.toContain('sk-secret-fixture-123456');
 const secret='synthetic-signing-key';const stored=projectTenantPersistedReport(prepareTenantDetailReportForStorage(out.report,'verified_agentproof',secret),secret);expect(validateTenantPersistedReport(stored,secret).valid).toBe(true);expect(stored.purposeAssessmentSummary!.limitations).toContain('localization_invalid');
 expect(JSON.stringify(stored)).not.toMatch(/PRIVATE_REJECTED_RESPONSE|localizationInvalid|sk-secret-fixture/);
});

it.each(['en','ko'] as const)('keeps the %s limitation visible in collapsed UI and report exports, without the rejected body',async locale=>{
 const f=setup({locale}),out=await f.run(),title=locale==='ko'?'위치 찾기 응답 제한':'Source location response limited';
 const html=renderToStaticMarkup(createElement(ReportTopSummary,{report:out.report}));const visible=html.replace(/<tr class="report-purpose-row-detail"[\s\S]*?<\/tr>/g,'').replace(/<details[\s\S]*?<\/details>/g,'');expect(visible).toContain(title);
 const detail:any={report:out.report,repositoryFullName:'owner/repo',freshness:'current',copyEligible:true};
 for(const text of [selectedReportToText(detail),dashboardReportToMarkdown(detail),reportToMarkdown(out.report)]){expect(text).toContain(title);expect(text).not.toContain('PRIVATE_REJECTED_RESPONSE');}
 expect(dashboardReportToJson(detail)).toContain('localization_invalid');expect(dashboardReportToJson(detail)).not.toContain('PRIVATE_REJECTED_RESPONSE');
});

it('fails closed with purpose_no_citable_material after an invalid round zero with no acquired source',async()=>{
 const f=setup({zero:true});await expect(f.run()).rejects.toThrow('purpose_no_citable_material');expect(f.seen.map(q=>q.stage)).toEqual(['purpose','locate']);expect(f.requests.some(r=>r.stage==='write')).toBe(false);expect(f.events().find(e=>e.localizationInvalid)?.localizationInvalid.reason).toBe('localization_scope_expansion');
});

it.each(['budget','access','source','cancel','integrity','timeout'] as const)('still fails closed for %s after an acquired read',async kind=>{
 const cause=kind==='budget'?new PaidBudgetError('hard_pause'):kind==='timeout'?recordPurposeTimeout(new Error('analysis_deadline'),'analysis_deadline',300000,performance.now()):new Error({access:'purpose_private_consent_required',source:'purpose_provider_http',cancel:'purpose_cancelled',integrity:'localization_blob_invalid'}[kind as 'access'|'source'|'cancel'|'integrity']);
 const controller=new AbortController(),f=setup({fail:()=>{if(kind==='cancel')controller.abort(cause);throw cause;}});if(kind==='cancel')f.opts.signal=controller.signal;
 await expect(f.run()).rejects.toBe(cause);expect(f.seen.map(q=>q.stage)).toEqual(['purpose','locate','locate']);expect(f.events().some(e=>e.localizationInvalid)).toBe(false);expect(f.requests.some(r=>r.stage==='write')).toBe(false);
});
