import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { ReportTopSummary } from "./ReportTopSummary";
import type { DashboardReportDetail } from "@/lib/github-dashboard-view-model";

function summary(report: DashboardReportDetail["report"]) {
  return renderToStaticMarkup(<ReportTopSummary report={report} />);
}
it.each([
  [{ ciStatus: "failed", lintStatus: "passed", typecheckStatus: "unknown" }, "CI failed", "Review the failing CI check."],
  [{ ciStatus: "passed", lintStatus: "unknown", typecheckStatus: "pending" }, "Typecheck pending", "Wait for Typecheck, then refresh."],
  [{ ciStatus: "unknown", lintStatus: "unknown", typecheckStatus: "unknown" }, "Checks not recorded", "Collect execution results for this commit."],
  [{ ciStatus: "passed", lintStatus: "unknown", typecheckStatus: "unknown" }, "Other checks not recorded", "Review the referenced evidence."],
] as const)("shows recorded execution status and one next inspection (%j)", (testing, status, next) => {
  const html = summary({ requirements: [], testing });
  expect(html).toContain(status);
  expect(html).toContain(next);
  expect(html.match(/<dd[ >]/g)).toHaveLength(2);
  expect(html).not.toMatch(/What changed|Needs attention|Next action|correctness confirmed|safe to merge|all checks passed/i);
});
it("colors each recorded check by its state and the next step by urgency", () => {
  const html = summary({ requirements: [], testing: { ciStatus: "failed", lintStatus: "passed", typecheckStatus: "pending" } });
  expect(html).toMatch(/tone-fail"><i aria-hidden="true"><\/i>CI failed/);
  expect(html).toMatch(/tone-ok"><i aria-hidden="true"><\/i>Lint passed/);
  expect(html).toMatch(/tone-wait"><i aria-hidden="true"><\/i>Typecheck pending/);
  expect(html).toContain('report-next tone-fail');
});
it("prioritizes incomplete collection over a long goal and file inventory, even with passing CI", () => {
  const report: DashboardReportDetail["report"] = {
    testing: { ciStatus: "passed", lintStatus: "unknown", typecheckStatus: "unknown" },
    generalPrAssessmentSummary: { version: 1, mode: "ordinary_pr", sourceState: "pr_author_claim", overallConclusion: "collection_blocked", counts: { evidence_supported: 0, evidence_partial: 0, not_demonstrated: 0, contradicted: 0, blocked: 1, not_assessable: 0 }, reasonCodes: [] },
    requirements: [{ requirementId: "req", requirementText: "A long author goal that must remain in the underlying report", status: "missing", gaps: ["A lower-priority gap"], evidenceRefs: [] }],
    evidenceIndex: Array.from({ length: 73 }, (_, i) => ({ id: `file-${i}`, kind: "changed_file", locator: `src/file-${i}.ts` }))
  };
  const before = JSON.stringify(report);
  const html = summary(report);
  expect(html).toContain("CI passed");
  expect(html).toContain("Inspect the linked source and code for unresolved requirements.");
  expect(html).not.toContain("Retry incomplete");
  expect(html).not.toMatch(/A long author goal|src\/file-|73|lower-priority gap|Changed files|Stated change/);
  expect(JSON.stringify(report)).toBe(before);
});
it("keeps a single bounded gap without restating the requirement or implying missing implementation", () => {
  const html = summary({ requirements: [{ requirementId: "req", requirementText: "Reject expired reset links", status: "missing", gaps: ["No linked expiry test result.", "Second gap"], evidenceRefs: [] }], testing: { ciStatus: "passed", lintStatus: "unknown", typecheckStatus: "unknown" } });
  expect(html).toContain("No linked expiry test result.");
  expect(html).not.toMatch(/Reject expired reset links|Second gap|not implemented/i);
});
type Review = NonNullable<NonNullable<DashboardReportDetail["report"]>["purposeReview"]>;
const head = "a".repeat(40), base = "b".repeat(40);
const purposeReport = (clauses: Review["clauses"], references: Review["references"], locale?: "en" | "ko") => ({ requirements: [], testing: { ciStatus: "passed", lintStatus: "unknown", typecheckStatus: "unknown" },
  purposeReview: { version: 1, flow: "explore_final_v1", ...(locale ? { locale } : {}), headSha: head, baseSha: base, clauses, references } }) as DashboardReportDetail["report"];
const refs: Review["references"] = [
  { id: "pe_h", path: "src/queue/worker.py", side: "head", revision: head, startLine: 3, endLine: 9 },
  { id: "pe_b", path: "src/Connect.java", side: "base", revision: base, startLine: 10, endLine: 24 },
  { id: "pe_t", path: "tests/test_queue.py", side: "head", revision: head, startLine: 20, endLine: 31 }];
const clauses: Review["clauses"] = [
  { clauseId: "pc_1", goalId: "pg_1", purpose: "Keep queued work", implementation: "supports", conditions: ["Only for pending items"], exceptions: ["Not for cancelled jobs"],
    changeDescriptions: [{ text: "The queue now keeps pending items.", evidenceRefs: ["pe_h"] }, { text: "Second detail.", evidenceRefs: ["pe_b"] }], testDescriptions: [{ text: "The test asserts retention.", evidenceRefs: ["pe_t"] }] },
  { clauseId: "pc_2", goalId: "pg_1", purpose: "Retry failed jobs", implementation: "contradicts", changeDescriptions: [], testDescriptions: [{ text: "The test expects no retry.", evidenceRefs: ["pe_t"] }] },
  { clauseId: "pc_3", goalId: "pg_1", purpose: "Count failures", implementation: "unknown", changeDescriptions: [{ text: "A counter field is added.", evidenceRefs: ["pe_h"] }], testDescriptions: [] },
  { clauseId: "pc_4", goalId: "pg_1", purpose: "Audit statements", implementation: "contradicts", changeDescriptions: [], testDescriptions: [], evidenceRefs: ["pe_b"] }];

const top=(h:string)=>h.replace(/<tr class="report-purpose-row-detail"[\s\S]*?<\/tr>/g,''),rowOf=(h:string,id:string)=>h.match(new RegExp('<tr class="report-purpose-row-detail" id="purpose-row-'+id+'"[\\s\\S]*?</tr>'))![0];
it("shows every purpose with its own verdict in the table and keeps claims, qualifiers and tests in that row's details", () => {
  const html = summary(purposeReport(clauses, refs));
  for(const text of ['Keep queued work','Second detail.','The test asserts retention.','Only for pending items','Not for cancelled jobs','Audit statements','Needs confirmation','CI passed'])expect(html).toContain(text);
  expect(html).toContain('data-claim="change"');expect(html).toContain('data-claim="test"');expect(html).not.toContain('report-purpose-overflow');
  const first=top(html);for(const purpose of ['Keep queued work','Retry failed jobs','Count failures','Audit statements'])expect(first).toContain(purpose);
  for(const text of ['Second detail.','Only for pending items','Not for cancelled jobs','The test asserts retention.']){expect(first).not.toContain(text);expect(rowOf(html,'pc_1')).toContain(text);}
  // Each row has its own keyboard disclosure bound to its own detail row.
  for(const id of ['pc_1','pc_2','pc_3','pc_4'])expect(html).toContain(`aria-expanded="false" aria-controls="purpose-row-${id}"`);expect(rowOf(html,'pc_2')).toContain('The test expects no retry.');expect(rowOf(html,'pc_1')).not.toContain('The test expects no retry.');
  // Short verdicts, one model-interpretation context, and no blanket disclaimers in the reading view.
  for (const text of ['>Source aligned</span>','>Conflicts</span>','>Needs confirmation</span>']) expect(html).toContain(text);
  expect(html).not.toContain('Model interpretation');
  expect(html).not.toMatch(/model interpretations, not verified|These interpretations cover|Consistent with stated intent|From the stated intent/);
});
it("keeps the full path on the location itself while per-claim links stay exact, without revision or author dumps",()=>{
 const review={mode:'change_summary',source:null,changes:[],objectives:[],nextInspection:'',repositoryFullName:'owner/repo',purpose:{goals:[{goalId:'pg_1',authority:'author_claim'}]}} as any;
 const html=renderToStaticMarkup(<ReportTopSummary report={purposeReport(clauses,refs)} review={review}/>);
 expect(html).toContain(`href="https://github.com/owner/repo/blob/${head}/src/queue/worker.py#L3-L9"`);expect(html).toContain('aria-label="src/queue/worker.py, after change, lines 3-9, open on GitHub"');
 expect(html).toContain('title="src/queue/worker.py"');expect(html).not.toContain('<summary>Path</summary>');expect(html).not.toMatch(/<details[^>]* open/);
 // The exact revision lives only in the links; no revision dump, author source or visible "after change" marker on every reference.
 expect(html.replace(/href="[^"]*"/g,'')).not.toContain(head);expect(html).not.toMatch(/Show full revisions|Author claim|report-ref-side">after change/);
});
it("uses Korean saved labels without changing model text, and legacy without locale stays English",()=>{
 const ko=summary(purposeReport([{...clauses[0],purpose:'대기 중인 작업 유지',changeDescriptions:[{text:'변경된 소스는 대기 중인 작업을 유지합니다.',evidenceRefs:['pe_h']}]}],refs,'ko'));
 for(const text of ['lang="ko"','PR 목적과 실제 수정 비교','<h4>수정 근거</h4>','대기 중인 작업 유지','변경된 소스는 대기 중인 작업을 유지합니다.','CI 통과','>코드 일치</span>'])expect(ko).toContain(text);
 expect(ko).not.toMatch(/전체 커밋 보기|작성자 의도 기준|판정과 설명은 AI 해석이며,|이 해석은 인용된 변경 소스만/);
 expect(ko).not.toContain('Conclusion');expect(summary(purposeReport(clauses,refs))).toContain('PR purposes vs. actual changes');
});
it('puts the short change title in the table, keeps conflicts visible there, and leaves cited behavior, scope and conditions in the row without editing prose',()=>{
 const primary={...clauses[0],changeSummary:{text:'Keep pending items until completed',evidenceRefs:['pe_h']},scopeNotes:[{text:'This is an independent example only.',evidenceRefs:['pe_b']}],changeDescriptions:[{text:'Pending items stay queued unless cancelled.',evidenceRefs:['pe_h']}]};
 const report=purposeReport([primary,...clauses.slice(1)],refs),before=JSON.stringify(report),html=summary(report);
 const first=top(html);expect(first).toContain('Keep pending items until completed');expect(first.match(/>Conflicts<\/span>/g)).toHaveLength(1);expect(first).toContain('>Needs confirmation</span>');
 for(const text of ['Pending items stay queued unless cancelled.','This is an independent example only.','Only for pending items'])expect(rowOf(html,'pc_1')).toContain(text);
 expect(html.indexOf('report-purpose-table')).toBeLessThan(html.indexOf('report-execution-records'));
 expect(html).toContain('data-reference-id="pe_h"');expect(JSON.stringify(report)).toBe(before);
});

it('does not fold a separately selected supported purpose or a conflicting static assertion',()=>{
 const conflict={...clauses[1],changeDescriptions:[{text:'The implementation retries.',evidenceRefs:['pe_h']}],counterEvidenceRefs:['pe_t']};
 const html=summary(purposeReport([clauses[0],clauses[2],conflict],refs)),first=top(html);expect(first).toContain('>Conflicts</span>');expect(first).toContain('>Needs confirmation</span>');
 const row=rowOf(html,'pc_2');expect(row).toContain('The implementation retries.');expect(row).toContain('Counterevidence');expect(row).not.toContain('>Conflicts</span>');expect(first.match(/<tr class="report-purpose-row"[^>]*data-purpose-clause="pc_2"[\s\S]*?<\/tr>/)![0]).toContain('>Conflicts</span>');expect(rowOf(html,'pc_3')).toContain('A counter field is added.');
});

// Four displayed states plus conflicting purposes, which share the stored 'partial' tone with two of them.
const cond=[{text:'Only for pending items',kind:'condition' as const,state:'confirmed' as const},{text:'Not for cancelled jobs',kind:'exception' as const,state:'open' as const}];
const coreClause:Review['clauses'][number]={...clauses[0],clauseId:'pc_core',implementation:'unknown',claimFit:{version:1,status:'core_supported',conditions:cond}};
// Same stored core with a contrary signal (counter evidence): it keeps the weaker core display.
const blockedCore:Review['clauses'][number]={...coreClause,clauseId:'pc_blocked',counterEvidenceRefs:['pe_t']};
const disputed:Review['clauses'][number]={...clauses[2],clauseId:'pc_disputed',sourceConflicts:[{memberId:'pc_disputed',prBodySpanId:'a_body',linkedIssueSpanId:'a_issue',prBodyMeaning:'Keep it on disk.',linkedIssueMeaning:'Keep it in memory.'}] as never};
const stateReport=(locale?:'en'|'ko')=>{const report=purposeReport([clauses[0],coreClause,blockedCore,clauses[1],clauses[2],disputed],refs,locale);(report!.purposeReview as any).authorReferences=[['a_body','pr_body'],['a_issue','linked_issue']].map(([id,kind])=>({id,sourceUnitId:id,kind,start:0,end:9,textHash:'a'.repeat(64),excerpt:kind}));return report;};
const rowHtml=(html:string,id:string)=>html.match(new RegExp('<tr class="report-purpose-row"[^>]*data-purpose-clause="'+id+'"[\\s\\S]*?</tr>'))![0];
it.each([['en',['Source aligned','Source aligned · 1 condition not confirmed','Core aligned · 1 left to confirm','Conflicts','Needs confirmation','PR body and linked issue conflict']],['ko',['코드 일치','코드 일치 · 조건 1개 미확인','핵심 일치 · 남은 확인 1건','불일치','확인 필요','PR 본문과 연결 이슈 충돌']]] as const)('tells the four states apart by icon, visible text and accessible name, not only by colour (%s)',(locale,labels)=>{
 const html=summary(stateReport(locale)),rows=['pc_1','pc_core','pc_blocked','pc_2','pc_3','pc_disputed'].map(id=>rowHtml(html,id));
 const state=(row:string)=>row.match(/state-(\w+)/)![1],icon=(row:string)=>row.match(/<svg[\s\S]*?<\/svg>/)![0].replace(/^<svg[^>]*>/,'');
 expect(rows.map(state)).toEqual(['fit','fit','core','conflict','check','check']);
 expect(new Set([rows[0],rows[2],rows[3],rows[4]].map(icon)).size).toBe(4);expect(icon(rows[1])).toBe(icon(rows[0]));
 // Conflicting purposes never borrow the core-aligned icon or label.
 expect(icon(rows[5])).toBe(icon(rows[4]));expect(rows[5]).not.toMatch(/state-core|Core aligned|핵심 일치/);
 // A fit row with open conditions shows two chips; read together they say the full label.
 const visible=(row:string)=>{const m=row.match(/<span class="report-status-text">([^<]*)<\/span>(?:<span class="report-open-chip"><svg[\s\S]*?<\/svg>([^<]*)<\/span>)?/)!;return m[2]?m[1]+' · '+m[2]:m[1];};
 expect(rows[1]).toContain('report-open-chip');expect(rows.filter(row=>row.includes('report-open-chip')).length).toBe(1);
 rows.forEach((row,i)=>{expect(visible(row)).toBe(labels[i]);expect(row).toMatch(new RegExp('aria-label="[^"]*'+labels[i]+'"'));});
 expect(new Set(rows.map(row=>row.match(/aria-label="[^"]*?· ([^"]*)"/)![1])).size).toBe(6);
});
it('keeps table semantics when cells stack, each row id, and the last place of an opened row for later content',()=>{
 const html=summary(stateReport());
 for(const role of ['table','rowgroup','row','columnheader','rowheader','cell'])expect(html).toContain(`role="${role}"`);
 for(const id of ['pc_1','pc_core','pc_blocked','pc_2','pc_3','pc_disputed']){expect(html).toContain(`data-purpose-clause="${id}"`);expect(html).toContain(`<tr class="report-purpose-row-detail" id="purpose-row-${id}"`);expect(rowOf(html,id)).toMatch(/<div class="report-row-panel">[\s\S]*<\/div><\/td><\/tr>$/);}
});
it('shows what is left to check on its own line after the verdict, with one screen term per idea',()=>{
 const conflict={...clauses[1],unconfirmed:[{text:'The cited retry branch was removed.',evidenceRefs:['pe_t']}]};
 const html=summary(purposeReport([blockedCore,conflict],refs)),note=(id:string)=>html.match(new RegExp('<tr class="report-purpose-row-context[^"]*"[^>]*id="purpose-context-'+id+'"[\\s\\S]*?</tr>'))![0];
 // The row knows its note kind and verdict state, so narrow screens can hide a note the opened list repeats.
 expect(note('pc_blocked')).toMatch(/class="report-purpose-row-context note-condition state-core"/);expect(note('pc_blocked')).toContain('Left to confirm: </span>Not for cancelled jobs');
 // Promoted to fit, the same stored open condition stays under the label.
 const promoted=summary(purposeReport([coreClause],refs));expect(promoted).toMatch(/class="report-purpose-row-context note-condition state-fit"/);expect(promoted).toContain('Left to confirm: </span>Not for cancelled jobs');
 expect(note('pc_2')).toMatch(/note-unconfirmed state-conflict/);expect(note('pc_2')).toContain('Why it conflicts: </span>The cited retry branch was removed.');
 expect(rowHtml(html,'pc_blocked')).not.toContain('Left to confirm:');
});
it.each([['en',['Conflicts','Needs confirmation','Core aligned','Conditions open','Source aligned']],['ko',['불일치','확인 필요','핵심 일치','조건 미확인','코드 일치']]] as const)('counts the verdicts above the table, most urgent first, a fit row with open conditions apart (%s)',(locale,names)=>{
 const html=summary(stateReport(locale)),counts=html.match(/<p class="report-verdict-counts"[\s\S]*?<\/p>/)![0];
 expect(html.indexOf(counts)).toBeGreaterThan(html.indexOf('<caption'));expect(html.indexOf(counts)).toBeLessThan(html.indexOf('</caption>'));
 expect([...counts.matchAll(/class="state-([\w-]+)"><i aria-hidden="true"><\/i>([^<]*) <b>(\d+)<\/b>/g)].map(m=>[m[1],m[2],m[3]])).toEqual([['conflict',names[0],'1'],['check',names[1],'2'],['core',names[2],'1'],['fit-open',names[3],'1'],['fit',names[4],'1']]);
 expect(summary(purposeReport([clauses[0]],refs))).not.toContain('report-verdict-counts');
});
it('puts conditions past the third and the PR\'s own wording behind their own disclosure',()=>{
 // The opened row lists every condition once, open ones first (A, C, E, G), then confirmed (B, D, F).
 const many=['A','B','C','D','E','F','G'].map((text,i)=>({text:'Condition '+text,kind:'condition' as const,state:i%2?'confirmed' as const:'open' as const}));
 const html=summary(purposeReport([{...coreClause,claimFit:{version:1,status:'core_supported',conditions:many}}],refs)),row=rowOf(html,'pc_core');
 const more=row.match(/<details class="report-row-disclosure report-more-conditions">[\s\S]*?<\/details>/)![0];
 expect(more).toContain('<summary>Show 4 more</summary>');
 for(const text of ['Condition A','Condition C','Condition E']){expect(row).toContain(`<span class="report-condition-state is-open">Not confirmed</span> ${text}`);expect(more).not.toContain(text);}
 for(const text of ['Condition G','Condition B','Condition D','Condition F'])expect(more).toContain(text);
 expect(more).toContain('<span class="report-condition-state is-confirmed">Confirmed</span> Condition B');
 expect(more.indexOf('Condition G')).toBeLessThan(more.indexOf('Condition B'));
});
it('says each stored sentence once in an opened row: the change, a shortened note and a complete note are not repeated in the evidence',()=>{
 // The row change is the saved summary; a change description with the same sentence keeps only its evidence below.
 const same={...clauses[2],changeSummary:{text:'A counter field is added',evidenceRefs:['pe_h']},unconfirmed:[{text:'The reset path was not read. The counter type was not read either.',evidenceRefs:[]}]};
 const html=summary(purposeReport([same],refs)),row=rowOf(html,'pc_3'),all=html.replace(/aria-label="[^"]*"/g,'');
 expect(all.split('A counter field is added')).toHaveLength(2);expect(row).toMatch(/<h4>Changes<\/h4><div class="report-claim" data-claim="change"><ul class="report-cited-refs">/);
 // A shortened note leads in the row; the evidence continues with the rest of the same stored text under the same screen term.
 expect(all.split('The reset path was not read.')).toHaveLength(2);expect(top(html)).toContain('Left to confirm: </span>The reset path was not read.');
 expect(row).toMatch(/<h4>Left to confirm<\/h4><div class="report-claim" data-claim="unconfirmed"><p>The counter type was not read either\.<\/p>/);expect(row).not.toContain('Not confirmed');
 // A complete note without evidence adds nothing below; with evidence it keeps the link to the note and its references.
 const bare={...clauses[1],unconfirmed:[{text:'The cited retry branch was removed.',evidenceRefs:[]}]},cited={...bare,clauseId:'pc_cited',unconfirmed:[{text:'The cited retry branch was removed.',evidenceRefs:['pe_t']}]};
 const conflicts=summary(purposeReport([bare,cited],refs));
 expect(rowOf(conflicts,'pc_2')).not.toMatch(/report-unconfirmed|Why it conflicts|report-note-link/);
 expect(rowOf(conflicts,'pc_cited')).toMatch(/<h4>Why it conflicts<\/h4><div class="report-claim" data-claim="unconfirmed"><ul class="report-cited-refs">/);expect(rowOf(conflicts,'pc_cited')).not.toContain('report-note-link');
});
it('opens the evidence under one scope caption, and keeps the verdict itself in the row',()=>{
 const html=summary(stateReport('ko'));
 for(const id of ['pc_1','pc_core','pc_blocked','pc_2','pc_3','pc_disputed']){expect(rowOf(html,id)).toContain('<div class="report-row-panel">');expect(rowOf(html,id).split('읽은 코드 기준')).toHaveLength(2);expect(rowOf(html,id)).not.toMatch(/report-status-text|report-detail-fit/);}
 expect(top(html)).not.toContain('읽은 코드 기준');
});
it('offers the problem report form once per opened row only for a stored report of the member\'s workspace',()=>{
 const report=stateReport('ko'),ids=['pc_1','pc_core','pc_2','pc_3','pc_disputed'];
 const runtime={request:async()=>new Response('{}')};
 const withForm=renderToStaticMarkup(<ReportTopSummary report={report} feedback={{reportId:'r1',runtime}}/>);
 for(const id of ids){expect(rowOf(withForm,id).split(`data-feedback-row="${id}"`)).toHaveLength(2);expect(rowOf(withForm,id)).toContain('이 행의 문제 신고');}
 expect(top(withForm)).not.toContain('data-feedback-row');
 expect(summary(report)).not.toContain('data-feedback-row');
});
