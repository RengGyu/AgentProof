import type { ReportLanguage } from "./tenant-report-language";

/**
 * Code-keyed report copy: every fixed sentence the evidence pipeline writes into a report, with its Korean.
 *
 * Stored reports keep their English bytes; logic still reads them (scope, limitation and gap checks), and
 * signed tenant reports must match the fixed English exactly. Display looks the stored English up here:
 * - only an exact match (or a template whose English rebuilds the text byte for byte) yields a code;
 * - an unknown sentence is never folded into a similar code: it stays in its original English.
 * `en` must stay byte-identical to the generator's text (report-copy-codes.test.ts checks every source).
 */

/** Where a code's English is written. */
export type CopySource =
  | "verifier"
  | "extractors"
  | "tenant-report-validation"
  | "tenant-report-language"
  | "purpose-summary"
  | "general-pr-assessment-presentation"
  | "requirement-presentation-v2"
  | "github-dashboard-view-model"
  | "pr-evidence-review"
  | "general-pr-documentation-presentation"
  | "general-pr-static-types-presentation"
  | "types";

export interface FixedCopy {
  readonly en: string;
  readonly ko: string;
  readonly source: CopySource;
}

/**
 * Korean output piece: copy, material shown exactly as recorded (quotes, paths, ids, check names),
 * or English the table does not know.
 */
export type CopySegment = string | { readonly verbatim: string } | { readonly original: string };

type Localize = (text: string) => CopySegment[];

export interface TemplateCopy<A extends string = string> {
  readonly source: CopySource;
  readonly args: readonly A[];
  readonly pattern: RegExp;
  readonly en: (args: Record<A, string>) => string;
  /** `inner` localizes an argument that is itself generated report text. */
  readonly ko: (args: Record<A, string>, inner: Localize) => CopySegment[];
  /** Sample arguments for the review table and tests. */
  readonly example: Record<A, string>;
  /** Extra guard on a match, for patterns whose parts are otherwise optional. */
  readonly accept?: (args: Record<A, string>) => boolean;
}

const fixed = (source: CopySource, en: string, ko: string): FixedCopy => ({ source, en, ko });
const v = (verbatim: string) => ({ verbatim });

/** Glossary applied to every Korean entry (also in docs/review-requests/report-copy-ko-review.md). */
export const REPORT_COPY_GLOSSARY: ReadonlyArray<readonly [string, string, string]> = [
  ["evidence", "근거", ""],
  ["requirement", "요구사항", ""],
  ["criterion / acceptance criteria", "기준 / 인수 기준", ""],
  ["objective / goal", "목표 / 검토 목표", ""],
  ["implementation", "구현", ""],
  ["targeted test", "대상 테스트", "그 요구사항을 겨냥한 테스트"],
  ["execution", "실행", "테스트·빌드·검사를 실제로 돌린 결과"],
  ["check", "검사", "CI / GitHub Check"],
  ["proof / not proven", "증명 / 증명되지 않음", "반증(실패)으로 바꾸지 않음"],
  ["verified / not verified", "검증됨 / 검증되지 않음", ""],
  ["established / not established", "확인됨 / 확인되지 않음", "없음·실패로 강화하지 않음"],
  ["observed / not observed", "관찰됨 / 관찰되지 않음", "없다는 증거가 아님"],
  ["collected", "수집됨", ""],
  ["unavailable", "확보하지 못함", "없음과 구분"],
  ["missing / absent", "없음 / 빠짐", "영어가 missing·absent일 때만"],
  ["appears / may", "~로 보입니다 / ~일 수 있습니다", "추정 표현 유지"],
  ["clearly maps", "명확히 연결되는", "\"clearly\" 유지"],
  ["inconclusive", "판단할 수 없음", ""],
  ["author claim", "작성자 주장", ""],
  ["reviewer", "검토자", ""],
  ["risk-sensitive", "위험 민감", ""],
  ["scope creep", "범위 이탈", ""],
  ["snapshot / analyzed head", "스냅숏 / 분석한 헤드", ""],
  ["receipt", "확인 기록", ""],
  ["semantic / deterministic", "의미 기반 / 결정적", ""],
  ["candidate", "후보", ""],
  ["verification contract", "검증 계약", ""],
  ["coverage", "근거 범위", "기존 화면 용어"],
  ["limitation / budget", "한계 / 한도", ""]
];

export const REPORT_FIXED_COPY = {
  // verifier.ts: requirement reviewer notes and gaps
  "verifier.note.authorIntentNotAuthoritative": fixed("verifier", "PR author intent is not an authoritative linked requirement.", "PR 작성자의 의도는 권위 있는 연결 요구사항이 아닙니다."),
  "verifier.note.reviewAuthorIntentConsistency": fixed("verifier", "Review consistency between the PR intent, changed files, tests, and checks; do not treat author intent as requirement satisfaction.", "PR 의도, 변경 파일, 테스트, 검사 사이의 일관성을 검토하세요. 작성자의 의도를 요구사항 충족으로 보지 마세요."),
  "verifier.note.linkedIssueAmbiguous": fixed("verifier", "The linked issue source is ambiguous or unavailable, so the PR body alone is not enough to verify this requirement.", "연결된 이슈 출처가 모호하거나 확보되지 않아, PR 본문만으로는 이 요구사항을 검증하기에 부족합니다."),
  "verifier.note.fetchOriginalIssue": fixed("verifier", "Fetch or paste the original issue/task before treating this requirement as satisfied.", "이 요구사항을 충족된 것으로 보기 전에 원래 이슈/작업을 가져오거나 붙여 넣으세요."),
  "verifier.note.taskTooVague": fixed("verifier", "The task is too vague to map to concrete PR evidence.", "작업이 너무 모호해 구체적인 PR 근거에 연결할 수 없습니다."),
  "verifier.note.askAcceptanceCriteria": fixed("verifier", "Ask for explicit acceptance criteria before trusting this result.", "이 결과를 신뢰하기 전에 명시적인 인수 기준을 요청하세요."),
  "verifier.note.testFilesWithoutExecution": fixed("verifier", "Test files changed, but no passing test check or log proves those tests executed.", "테스트 파일이 바뀌었지만, 그 테스트가 실행됐음을 증명하는 통과 테스트 검사나 로그가 없습니다."),
  "verifier.note.artifactWithoutExecution": fixed("verifier", "The required artifact changed, but no passing execution evidence was collected.", "요구된 산출물이 바뀌었지만, 통과한 실행 근거는 수집되지 않았습니다."),
  "verifier.note.requestPassingCheckForObjective": fixed("verifier", "Request a passing check or log tied to this explicit objective.", "이 명시적 목표에 연결된 통과 검사나 로그를 요청하세요."),
  "verifier.note.artifactObjectiveMatched": fixed("verifier", "The explicit artifact objective has matching deterministic evidence.", "명시적 산출물 목표에 맞는 결정적 근거가 있습니다."),
  "verifier.note.documentationObjectiveMatched": fixed("verifier", "The explicit documentation artifact has matching deterministic evidence; no execution proof is required by this objective.", "명시적 문서 산출물에 맞는 결정적 근거가 있습니다. 이 목표는 실행 증명을 요구하지 않습니다."),
  "verifier.note.testEvidenceConnected": fixed("verifier", "Test evidence appears connected to this criterion.", "테스트 근거가 이 기준에 연결된 것으로 보입니다."),
  "verifier.note.requestExactPassingTest": fixed("verifier", "Request the exact passing test command or CI check tied to this criterion.", "이 기준에 연결된 정확한 통과 테스트 명령이나 CI 검사를 요청하세요."),
  "verifier.note.testsRequestedNotFound": fixed("verifier", "The requirement asks for tests, but no matching test evidence was found.", "요구사항이 테스트를 요구하지만, 맞는 테스트 근거를 찾지 못했습니다."),
  "verifier.note.requestTestEvidence": fixed("verifier", "Request test evidence tied to this criterion.", "이 기준에 연결된 테스트 근거를 요청하세요."),
  "verifier.note.uxWithoutVisualProof": fixed("verifier", "Implementation evidence exists, but no browser, screenshot, or visual QA artifact verifies this UX criterion.", "구현 근거는 있지만, 이 UX 기준을 검증하는 브라우저·스크린숏·시각 QA 산출물은 없습니다."),
  "verifier.note.ciIsNotVisualProof": fixed("verifier", "Treat CI/build evidence as execution proof, not visual proof for this requirement.", "CI/빌드 근거는 실행 증명으로 보고, 이 요구사항의 시각적 증명으로 보지 마세요."),
  "verifier.note.visualEvidenceConnected": fixed("verifier", "Implementation evidence and visual QA evidence both appear connected to this criterion.", "구현 근거와 시각 QA 근거가 모두 이 기준에 연결된 것으로 보입니다."),
  "verifier.note.testArtifactWithoutProof": fixed("verifier", "A matching test artifact changed, but no passing test check or implementation diff proves this criterion.", "맞는 테스트 산출물이 바뀌었지만, 이 기준을 증명하는 통과 테스트 검사나 구현 diff는 없습니다."),
  "verifier.note.testChangesAreLeads": fixed("verifier", "Treat test-file changes as reviewer leads until execution and implementation evidence are connected.", "실행 근거와 구현 근거가 연결될 때까지 테스트 파일 변경은 검토 단서로만 보세요."),
  "verifier.note.implementationWithoutTest": fixed("verifier", "Implementation evidence exists, but no matching test, log, or check evidence verifies this criterion.", "구현 근거는 있지만, 이 기준을 검증하는 맞는 테스트·로그·검사 근거는 없습니다."),
  "verifier.note.diffIsNotBehaviorProof": fixed("verifier", "Treat diff evidence as implementation evidence, not proof that behavior is verified.", "diff 근거는 구현 근거로 보고, 동작이 검증됐다는 증명으로 보지 마세요."),
  "verifier.note.evidenceConnected": fixed("verifier", "Evidence appears connected to this criterion.", "근거가 이 기준에 연결된 것으로 보입니다."),
  "verifier.note.relatedFileWithoutProof": fixed("verifier", "A related file changed, but no diff, test, or log evidence proves this criterion.", "관련 파일이 바뀌었지만, 이 기준을 증명하는 diff·테스트·로그 근거는 없습니다."),
  "verifier.note.leadNotProof": fixed("verifier", "Treat this as a lead for human review, not proof of satisfaction.", "이것은 사람이 검토할 단서로 보고, 충족의 증명으로 보지 마세요."),
  "verifier.note.noChangedFileMapsCriterion": fixed("verifier", "No changed-file evidence clearly maps to this criterion.", "이 기준에 명확히 연결되는 변경 파일 근거가 없습니다."),
  "verifier.note.askAgentToConnect": fixed("verifier", "Ask the coding agent to connect implementation changes to this requirement.", "코딩 에이전트에게 구현 변경을 이 요구사항에 연결해 달라고 요청하세요."),
  "verifier.gap.patchUnavailableInconclusive": fixed("verifier", "Changed-file metadata matched this requirement, but its patch text was unavailable; implementation proof is inconclusive rather than absent.", "변경 파일 메타데이터는 이 요구사항과 맞았지만 패치 내용을 확보하지 못했습니다. 구현 증명은 없는 것이 아니라 판단할 수 없는 상태입니다."),
  "verifier.gap.changedFilesUncollected": fixed("verifier", "Changed-file evidence could not be collected, so missing required artifact proof is inconclusive rather than proven absent.", "변경 파일 근거를 수집하지 못해, 요구 산출물 증명이 빠졌는지는 없다고 증명된 것이 아니라 판단할 수 없는 상태입니다."),
  "verifier.gap.noTargetedTestMaps": fixed("verifier", "No targeted test-file evidence clearly maps to this requirement.", "이 요구사항에 명확히 연결되는 대상 테스트 파일 근거가 없습니다."),
  "verifier.gap.noDocumentationMaps": fixed("verifier", "No documentation artifact evidence clearly maps to this requirement.", "이 요구사항에 명확히 연결되는 문서 산출물 근거가 없습니다."),
  "verifier.gap.noCiWorkflowMaps": fixed("verifier", "No CI workflow artifact evidence clearly maps to this requirement.", "이 요구사항에 명확히 연결되는 CI 워크플로 산출물 근거가 없습니다."),
  "verifier.gap.noImplementationMaps": fixed("verifier", "No implementation artifact evidence clearly maps to this requirement.", "이 요구사항에 명확히 연결되는 구현 산출물 근거가 없습니다."),
  "verifier.gap.testCasesNotEstablished": fixed("verifier", "A related test file was found, but two distinct direct assertion cases and an exact-head suite execution were not established.", "관련 테스트 파일은 찾았지만, 서로 다른 직접 단언 사례 두 개와 정확한 헤드의 테스트 묶음 실행은 확인되지 않았습니다."),
  "verifier.gap.targetedTestWithoutReceipt": fixed("verifier", "Targeted-test evidence was collected, but no validated requirement-local test-relation receipt authorizes promotion.", "대상 테스트 근거는 수집됐지만, 승격을 허용하는 검증된 요구사항 단위 테스트 관계 확인 기록이 없습니다."),
  "verifier.gap.executionWithoutReceipt": fixed("verifier", "Execution evidence was collected, but no validated requirement-local test-relation receipt authorizes promotion.", "실행 근거는 수집됐지만, 승격을 허용하는 검증된 요구사항 단위 테스트 관계 확인 기록이 없습니다."),
  "verifier.gap.forbiddenImplementationChanged": fixed("verifier", "Implementation files changed even though this requirement forbids implementation changes.", "이 요구사항이 구현 변경을 금지하는데도 구현 파일이 바뀌었습니다."),
  "verifier.gap.inventoryIncomplete": fixed("verifier", "The changed-file inventory was incomplete, so implementation absence could not be proven.", "변경 파일 목록이 불완전해, 구현이 없다는 것을 증명할 수 없었습니다."),
  "verifier.gap.needsHumanInterpretation": fixed("verifier", "Requirement needs human interpretation before trusting the report.", "보고서를 신뢰하기 전에 요구사항에 사람의 해석이 필요합니다."),
  "verifier.gap.patchUnavailableForMappedFile": fixed("verifier", "Changed-file metadata was collected, but patch evidence was unavailable for at least one mapped file.", "변경 파일 메타데이터는 수집됐지만, 연결된 파일 중 하나 이상은 패치 근거를 확보하지 못했습니다."),
  "verifier.gap.executionFailedNotReady": fixed("verifier", "A relevant test/build execution signal failed, so this requirement is not proven ready.", "관련 테스트/빌드 실행 신호가 실패해, 이 요구사항이 준비됐다고 증명되지 않았습니다."),
  "verifier.gap.interactionNeedsComponentEvidence": fixed("verifier", "User-facing interaction needs component or browser evidence beyond logic and suite execution.", "사용자 상호작용은 로직과 테스트 묶음 실행 외에 컴포넌트나 브라우저 근거가 필요합니다."),
  "verifier.gap.selfReportedTestGap": fixed("verifier", "The PR text indicates targeted tests may be absent or incomplete.", "PR 본문에 따르면 대상 테스트가 없거나 불완전할 수 있습니다."),
  "verifier.gap.visualNeedsProof": fixed("verifier", "Visual or browser-facing behavior needs proof beyond test/build status.", "시각적이거나 브라우저에 보이는 동작은 테스트/빌드 상태 외의 증명이 필요합니다."),
  "verifier.gap.noExecutionEvidence": fixed("verifier", "No deterministic test/build execution evidence was collected for this requirement.", "이 요구사항에 대한 결정적 테스트/빌드 실행 근거가 수집되지 않았습니다."),
  // verifier.ts: missing tests, scope and priority reasons
  "verifier.test.relatedTestPassing": fixed("verifier", "Related test evidence and passing execution exist; verify the test actually covers this file.", "관련 테스트 근거와 통과한 실행이 있습니다. 그 테스트가 실제로 이 파일을 다루는지 확인하세요."),
  "verifier.test.relatedTestNoPassingRun": fixed("verifier", "A related test file changed, but no passing test check or log was provided.", "관련 테스트 파일이 바뀌었지만, 통과한 테스트 검사나 로그는 제공되지 않았습니다."),
  "verifier.test.passingWithoutTargeted": fixed("verifier", "Passing test evidence exists, but no targeted test evidence clearly maps to this file.", "통과한 테스트 근거는 있지만, 이 파일에 명확히 연결되는 대상 테스트 근거는 없습니다."),
  "verifier.test.changedTestNotMapped": fixed("verifier", "Test evidence changed, but none clearly maps to this implementation file.", "테스트 근거가 바뀌었지만, 이 구현 파일에 명확히 연결되는 것은 없습니다."),
  "verifier.test.behaviorWithoutTestFile": fixed("verifier", "Behavior-affecting file changed without matching test-file evidence.", "동작에 영향을 주는 파일이 맞는 테스트 파일 근거 없이 바뀌었습니다."),
  "verifier.priority.executionCheckFailed": fixed("verifier", "At least one test, build, or CI execution check failed; requirement satisfaction is not proven.", "테스트·빌드·CI 실행 검사가 하나 이상 실패했습니다. 요구사항 충족은 증명되지 않았습니다."),
  "verifier.priority.nonTestCheckFailed": fixed("verifier", "A non-test/build check failed; review merge policy separately from requirement and execution proof.", "테스트/빌드가 아닌 검사가 실패했습니다. 병합 정책은 요구사항·실행 증명과 따로 검토하세요."),
  "verifier.scope.riskFileOutsideRequirement": fixed("verifier", "Risk-sensitive file appears outside the stated requirement.", "위험 민감 파일이 명시된 요구사항 밖에 있는 것으로 보입니다."),
  "verifier.scope.fileNotMapped": fixed("verifier", "Changed file does not clearly map to acceptance criteria.", "변경 파일이 인수 기준에 명확히 연결되지 않습니다."),
  "verifier.priority.riskPathChanged": fixed("verifier", "Risk-sensitive path changed; verify manually even if other evidence passes.", "위험 민감 경로가 바뀌었습니다. 다른 근거가 통과해도 직접 확인하세요."),
  "verifier.priority.noBlocker": fixed("verifier", "No blocker found from deterministic evidence; spot-check requirement mapping.", "결정적 근거에서 막는 문제는 찾지 못했습니다. 요구사항 연결을 표본으로 확인하세요."),
  // verifier.ts: summary risks and limitations
  "verifier.risk.executionFailed": fixed("verifier", "Test/build execution failed, so the PR is not proven ready.", "테스트/빌드 실행이 실패해, PR이 준비됐다고 증명되지 않았습니다."),
  "verifier.risk.staticChecksFailed": fixed("verifier", "Static or merge-gate checks failed outside test/build proof.", "테스트/빌드 증명과 별개로 정적 검사나 병합 게이트 검사가 실패했습니다."),
  "verifier.risk.implementationProofUnavailable": fixed("verifier", "Some implementation proof is unavailable because file or patch evidence could not be collected.", "파일이나 패치 근거를 수집하지 못해 일부 구현 증명을 확보하지 못했습니다."),
  "verifier.risk.missingTargetedProof": fixed("verifier", "Requirement-level proof graph found missing targeted proof.", "요구사항 단위 증명 그래프에서 빠진 대상 증명을 찾았습니다."),
  "verifier.risk.noImplementationEvidence": fixed("verifier", "One or more requirements have no matching implementation evidence.", "맞는 구현 근거가 없는 요구사항이 하나 이상 있습니다."),
  "verifier.risk.vagueRequirements": fixed("verifier", "Some requirements are too vague or weakly evidenced.", "일부 요구사항은 너무 모호하거나 근거가 약합니다."),
  "verifier.risk.goalsNeedEvidence": fixed("verifier", "Some review goals need additional evidence.", "일부 검토 목표에 추가 근거가 필요합니다."),
  "verifier.risk.broadTestsOnly": fixed("verifier", "Some changed files have broad test evidence, but no targeted test mapping.", "일부 변경 파일은 넓은 범위의 테스트 근거만 있고 대상 테스트 연결은 없습니다."),
  "verifier.risk.behaviorWithoutTests": fixed("verifier", "Behavior changed without strong test evidence.", "강한 테스트 근거 없이 동작이 바뀌었습니다."),
  "verifier.risk.scopeCreep": fixed("verifier", "Potential scope creep in changed files.", "변경 파일에 범위 이탈 가능성이 있습니다."),
  "verifier.risk.noMajorGap": fixed("verifier", "No major evidence gap found from available evidence.", "확보한 근거에서 큰 근거 공백은 찾지 못했습니다."),
  "verifier.limit.authorContextOnly": fixed("verifier", "No original task text was provided and no single valid linked issue was available; the PR description is retained only as unverified author context.", "원래 작업 내용이 제공되지 않았고 유효한 연결 이슈도 하나로 정해지지 않아, PR 설명은 검증되지 않은 작성자 맥락으로만 남겼습니다."),
  "verifier.limit.statusWithoutExecution": fixed("verifier", "Check/status metadata was available, but no test/build execution evidence was found.", "검사/상태 메타데이터는 있었지만, 테스트/빌드 실행 근거는 찾지 못했습니다."),
  "verifier.limit.noCiData": fixed("verifier", "No test/build workflow run, check, or raw CI log was available.", "테스트/빌드 워크플로 실행, 검사, 원본 CI 로그를 확보하지 못했습니다."),
  "verifier.limit.confidenceWithoutExecution": fixed("verifier", "Confidence is based only on issue, diff, and test-artifact evidence because no test/build execution evidence was found.", "테스트/빌드 실행 근거를 찾지 못해, 신뢰도는 이슈·diff·테스트 산출물 근거만으로 정했습니다."),
  "verifier.risk.humanInterpretation": fixed("verifier", "At least one requirement needs human interpretation.", "사람의 해석이 필요한 요구사항이 하나 이상 있습니다."),
  // verifier.ts: re-prompt lines (the copied prompt itself stays in English; only its lead line is read in the card)
  "verifier.reprompt.revising": fixed("verifier", "You are revising an AI-generated PR for AgentProof verification.", "AgentProof 검증을 위해 AI가 만든 PR을 고치는 중입니다."),
  "verifier.reprompt.fixFailingCheck": fixed("verifier", "Fix the failing test/build check and summarize the exact log line that proves it now passes.", "실패한 테스트/빌드 검사를 고치고, 이제 통과함을 증명하는 정확한 로그 줄을 요약하세요."),
  "verifier.reprompt.summarizeMapping": fixed("verifier", "Summarize how each acceptance criterion maps to the changed files and test evidence.", "각 인수 기준이 변경 파일과 테스트 근거에 어떻게 연결되는지 요약하세요."),
  // extractors.ts
  "extractors.requirement.tooVague": fixed("extractors", "Original requirement is too vague to verify automatically.", "원래 요구사항이 너무 모호해 자동으로 검증할 수 없습니다."),
  "extractors.evidenceLabel.linkedIssue": fixed("extractors", "Linked issue", "연결된 이슈"),
  "extractors.evidenceLabel.originalTask": fixed("extractors", "Original task", "원래 작업"),
  "extractors.evidenceLabel.prDescription": fixed("extractors", "PR description", "PR 설명"),
  // tenant-report-validation.ts: the only free text a signed tenant report may carry
  "tenant.fixed.sourceTitle": fixed("tenant-report-validation", "GitHub pull request evidence report", "GitHub 풀 리퀘스트 근거 보고서"),
  "tenant.fixed.summary": fixed("tenant-report-validation", "Grounded verification result; review structured evidence.", "근거에 기반한 검증 결과입니다. 구조화된 근거를 검토하세요."),
  "tenant.fixed.topRisk": fixed("tenant-report-validation", "Verification evidence requires reviewer attention.", "검증 근거를 검토자가 살펴봐야 합니다."),
  "tenant.fixed.reviewerNote": fixed("tenant-report-validation", "Review the linked evidence and safe locations.", "연결된 근거와 안전한 위치를 검토하세요."),
  "tenant.fixed.scopeReason": fixed("tenant-report-validation", "Scope evidence requires reviewer confirmation.", "범위 근거는 검토자의 확인이 필요합니다."),
  "tenant.fixed.missingTestReason": fixed("tenant-report-validation", "Targeted test evidence is missing.", "대상 테스트 근거가 없습니다."),
  "tenant.fixed.priorityReason": fixed("tenant-report-validation", "Review priority based on grounded evidence.", "근거에 기반한 검토 우선순위입니다."),
  "tenant.fixed.evidenceSummary": fixed("tenant-report-validation", "Bounded evidence metadata.", "범위가 제한된 근거 메타데이터입니다."),
  "tenant.fixed.limitation": fixed("tenant-report-validation", "Some evidence was unavailable or intentionally omitted for privacy.", "일부 근거는 확보하지 못했거나 개인정보 보호를 위해 일부러 생략했습니다."),
  // tenant-report-language.ts: gap and action sentences
  "tenant.gap.legacy": fixed("tenant-report-language", "Evidence gap recorded.", "근거 공백이 기록됐습니다."),
  "tenant.gap.missing_implementation": fixed("tenant-report-language", "Implementation evidence is missing for this requirement.", "이 요구사항의 구현 근거가 없습니다."),
  "tenant.gap.missing_targeted_test": fixed("tenant-report-language", "Targeted test evidence is missing for this requirement.", "이 요구사항의 대상 테스트 근거가 없습니다."),
  "tenant.gap.missing_execution": fixed("tenant-report-language", "Check or runtime execution evidence is missing for this requirement.", "이 요구사항의 검사 또는 런타임 실행 근거가 없습니다."),
  "tenant.gap.failed_execution": fixed("tenant-report-language", "A relevant Check reported failure; review the failed Check evidence.", "관련 검사가 실패를 보고했습니다. 실패한 검사 근거를 검토하세요."),
  "tenant.gap.interaction_proof_missing": fixed("tenant-report-language", "User-facing interaction evidence is missing for this requirement.", "이 요구사항의 사용자 상호작용 근거가 없습니다."),
  "tenant.gap.ambiguous_requirement": fixed("tenant-report-language", "The requirement needs clarification before its evidence can be assessed.", "근거를 평가하기 전에 요구사항을 명확히 해야 합니다."),
  "tenant.gap.self_reported_test_gap": fixed("tenant-report-language", "The PR indicates its targeted test evidence may be incomplete.", "PR에 따르면 대상 테스트 근거가 불완전할 수 있습니다."),
  "tenant.gap.evidence_unavailable": fixed("tenant-report-language", "Required evidence was unavailable during collection.", "수집 중에 필요한 근거를 확보하지 못했습니다."),
  "tenant.gap.forbidden_implementation_present": fixed("tenant-report-language", "Implementation evidence is present even though this requirement forbids implementation changes.", "이 요구사항이 구현 변경을 금지하는데도 구현 근거가 있습니다."),
  "tenant.gap.visual_proof_missing": fixed("tenant-report-language", "Visual or browser evidence is missing for this requirement.", "이 요구사항의 시각 또는 브라우저 근거가 없습니다."),
  "tenant.action.legacy": fixed("tenant-report-language", "Address missing or unclear verification evidence, then rerun the relevant checks.", "빠졌거나 불명확한 검증 근거를 보완한 뒤 관련 검사를 다시 실행하세요."),
  "tenant.action.noGap": fixed("tenant-report-language", "Review the linked evidence.", "연결된 근거를 검토하세요."),
  "tenant.action.missing_implementation": fixed("tenant-report-language", "Add or link implementation evidence for the requirement.", "요구사항의 구현 근거를 추가하거나 연결하세요."),
  "tenant.action.missing_targeted_test": fixed("tenant-report-language", "Add or link a targeted test and its Check result for the requirement.", "요구사항의 대상 테스트와 그 검사 결과를 추가하거나 연결하세요."),
  "tenant.action.missing_execution": fixed("tenant-report-language", "Run or link the relevant Check for the requirement.", "요구사항의 관련 검사를 실행하거나 연결하세요."),
  "tenant.action.failed_execution": fixed("tenant-report-language", "Investigate the failed Check and provide updated execution evidence.", "실패한 검사를 조사하고 갱신된 실행 근거를 제공하세요."),
  "tenant.action.interaction_proof_missing": fixed("tenant-report-language", "Add component or browser evidence for the user-facing interaction.", "사용자 상호작용에 대한 컴포넌트 또는 브라우저 근거를 추가하세요."),
  "tenant.action.ambiguous_requirement": fixed("tenant-report-language", "Clarify the requirement, then link evidence to the agreed interpretation.", "요구사항을 명확히 한 뒤, 합의한 해석에 근거를 연결하세요."),
  "tenant.action.self_reported_test_gap": fixed("tenant-report-language", "Complete or link the targeted test evidence described by the PR.", "PR이 설명한 대상 테스트 근거를 완성하거나 연결하세요."),
  "tenant.action.evidence_unavailable": fixed("tenant-report-language", "Collect the unavailable evidence and run the analysis again.", "확보하지 못한 근거를 수집하고 분석을 다시 실행하세요."),
  "tenant.action.forbidden_implementation_present": fixed("tenant-report-language", "Remove the forbidden implementation change or revise the requirement with reviewer approval.", "금지된 구현 변경을 제거하거나, 검토자 승인을 받아 요구사항을 고치세요."),
  "tenant.action.visual_proof_missing": fixed("tenant-report-language", "Add visual or browser evidence for the requirement.", "요구사항의 시각 또는 브라우저 근거를 추가하세요."),
  "tenant.limitation.someUnverified": fixed("tenant-report-language", "Some evidence remains unverified. Inspect the linked source and code for unresolved requirements.", "일부 근거는 확인되지 않았습니다. 해결되지 않은 요구사항에 대해 연결된 출처와 코드를 확인하세요."),
  // purpose-summary.ts: purpose fit sentences
  "purpose.fit.notInterpreted": fixed("purpose-summary", "Selected source locations; purpose fit was not interpreted.", "선택된 소스 위치입니다. 목적에 맞는지는 해석하지 않았습니다."),
  "purpose.fit.supports": fixed("purpose-summary", "Changed material fits this purpose item.", "변경 내용이 이 목적 항목에 맞습니다."),
  "purpose.fit.contradicts": fixed("purpose-summary", "Changed material conflicts with this purpose item.", "변경 내용이 이 목적 항목과 충돌합니다."),
  "purpose.fit.unknown": fixed("purpose-summary", "Not confirmed from the selected changed source.", "선택된 변경 소스에서 확인되지 않았습니다."),
  // general-pr-assessment-presentation.ts
  "assessment.heading": fixed("general-pr-assessment-presentation", "Ordinary PR evidence assessment", "일반 PR 근거 평가"),
  "assessment.conclusion.evidence_supports_stated_change": fixed("general-pr-assessment-presentation", "Evidence supports the stated change", "근거가 명시된 변경을 뒷받침합니다"),
  "assessment.conclusion.evidence_partial": fixed("general-pr-assessment-presentation", "Some evidence collected; review the remaining goal", "일부 근거를 수집했습니다. 남은 목표를 검토하세요"),
  "assessment.conclusion.attention_required": fixed("general-pr-assessment-presentation", "Evidence needs attention", "근거를 살펴봐야 합니다"),
  "assessment.conclusion.collection_blocked": fixed("general-pr-assessment-presentation", "Evidence collection was incomplete", "근거 수집이 완료되지 않았습니다"),
  "assessment.conclusion.no_assessable_claims": fixed("general-pr-assessment-presentation", "No assessable objective was found", "평가할 수 있는 목표를 찾지 못했습니다"),
  "assessment.conclusion.other": fixed("general-pr-assessment-presentation", "Some evidence connections need review", "일부 근거 연결을 검토해야 합니다"),
  "assessment.source.linked_issue": fixed("general-pr-assessment-presentation", "Linked issue objective", "연결된 이슈의 목표"),
  "assessment.source.pr_author_claim": fixed("general-pr-assessment-presentation", "PR description claim — reviewer confirmation needed", "PR 설명의 주장 — 검토자 확인 필요"),
  "assessment.source.mixed": fixed("general-pr-assessment-presentation", "Mixed linked-issue and PR-description sources", "연결된 이슈와 PR 설명이 섞인 출처"),
  "assessment.source.missing": fixed("general-pr-assessment-presentation", "No objective source was available", "목표 출처를 확보하지 못했습니다"),
  "assessment.source.other": fixed("general-pr-assessment-presentation", "Objective source could not be used safely", "목표 출처를 안전하게 쓸 수 없었습니다"),
  "assessment.count.evidence_supported": fixed("general-pr-assessment-presentation", "Supported", "뒷받침됨"),
  "assessment.count.evidence_partial": fixed("general-pr-assessment-presentation", "Evidence to inspect", "확인할 근거"),
  "assessment.count.not_demonstrated": fixed("general-pr-assessment-presentation", "Not demonstrated", "입증되지 않음"),
  "assessment.count.contradicted": fixed("general-pr-assessment-presentation", "Contradicted", "반박됨"),
  "assessment.count.blocked": fixed("general-pr-assessment-presentation", "Collection blocked", "수집 막힘"),
  "assessment.count.not_assessable": fixed("general-pr-assessment-presentation", "Not assessable", "평가할 수 없음"),
  "assessment.count.none": fixed("general-pr-assessment-presentation", "No assessable objectives", "평가할 수 있는 목표 없음"),
  "assessment.observation.inventoryIncomplete": fixed("general-pr-assessment-presentation", "Changed-file inventory was incomplete; counts are not a complete file inventory.", "변경 파일 목록이 불완전했습니다. 개수는 전체 파일 목록이 아닙니다."),
  "assessment.observation.inventoryUnavailable": fixed("general-pr-assessment-presentation", "Changed-file inventory was unavailable.", "변경 파일 목록을 확보하지 못했습니다."),
  "assessment.observation.noneProposed": fixed("general-pr-assessment-presentation", "No AI relevance proposal was accepted in the selected scope; this does not prove none exist.", "선택한 범위에서 받아들인 AI 관련성 제안이 없습니다. 관련이 없다는 증명은 아닙니다."),
  "assessment.observation.notAttempted": fixed("general-pr-assessment-presentation", "AI relevance linking was not attempted.", "AI 관련성 연결을 시도하지 않았습니다."),
  "assessment.observation.linkUnavailable": fixed("general-pr-assessment-presentation", "AI relevance linking could not be confirmed.", "AI 관련성 연결을 확인할 수 없었습니다."),
  "assessment.observation.sampled": fixed("general-pr-assessment-presentation", "Only selected material was considered.", "선택된 자료만 고려했습니다."),
  "assessment.observation.coverageIncomplete": fixed("general-pr-assessment-presentation", "Collection coverage was incomplete.", "수집 범위가 불완전했습니다."),
  "assessment.observation.globalCi": fixed("general-pr-assessment-presentation", "Global CI results do not establish target-specific test execution.", "전체 CI 결과만으로는 대상별 테스트 실행이 확인되지 않습니다."),
  "assessment.reason.implementation_evidence_observed": fixed("general-pr-assessment-presentation", "Changed implementation evidence was observed.", "변경된 구현 근거가 관찰됐습니다."),
  "assessment.reason.test_artifact_observed": fixed("general-pr-assessment-presentation", "A changed test artifact was observed.", "변경된 테스트 산출물이 관찰됐습니다."),
  "assessment.reason.exact_execution_passed": fixed("general-pr-assessment-presentation", "An exact execution result passed.", "정확히 대응하는 실행 결과가 통과했습니다."),
  "assessment.reason.exact_execution_failed": fixed("general-pr-assessment-presentation", "An exact execution result failed.", "정확히 대응하는 실행 결과가 실패했습니다."),
  "assessment.reason.verified_relation_missing": fixed("general-pr-assessment-presentation", "A requirement-to-evidence relation was not independently verified.", "요구사항과 근거의 관계가 독립적으로 검증되지 않았습니다."),
  "assessment.reason.execution_not_observed": fixed("general-pr-assessment-presentation", "No exact execution result was observed.", "정확히 대응하는 실행 결과가 관찰되지 않았습니다."),
  "assessment.reason.claimed_artifact_not_observed": fixed("general-pr-assessment-presentation", "A stated artifact was not observed at the analyzed head.", "명시된 산출물이 분석한 헤드에서 관찰되지 않았습니다."),
  "assessment.reason.unsupported_claim_type": fixed("general-pr-assessment-presentation", "This claim type is outside the current evidence capability.", "이 유형의 주장은 현재 근거 수집 범위 밖입니다."),
  "assessment.reason.source_missing": fixed("general-pr-assessment-presentation", "No objective source was available.", "목표 출처를 확보하지 못했습니다."),
  "assessment.reason.source_ambiguous": fixed("general-pr-assessment-presentation", "The objective source could not be used safely.", "목표 출처를 안전하게 쓸 수 없었습니다."),
  "assessment.reason.source_unavailable": fixed("general-pr-assessment-presentation", "The objective source was unavailable.", "목표 출처를 확보하지 못했습니다."),
  "assessment.reason.collection_incomplete": fixed("general-pr-assessment-presentation", "Evidence collection was incomplete for the analyzed head.", "분석한 헤드에 대한 근거 수집이 완료되지 않았습니다."),
  "assessment.reason.head_mismatch": fixed("general-pr-assessment-presentation", "Collected evidence could not be matched to the analyzed snapshot.", "수집된 근거를 분석한 스냅숏과 맞출 수 없었습니다."),
  "assessment.reason.evidence_identity_incomplete": fixed("general-pr-assessment-presentation", "Evidence identity was incomplete.", "근거 식별 정보가 불완전했습니다."),
  "assessment.reason.semantic_relation_only": fixed("general-pr-assessment-presentation", "Only a semantic relation was available, not deterministic proof.", "결정적 증명이 아니라 의미 기반 관계만 있었습니다."),
  "assessment.reason.author_claim_requires_confirmation": fixed("general-pr-assessment-presentation", "The PR description is an author claim and needs reviewer confirmation.", "PR 설명은 작성자 주장이라 검토자 확인이 필요합니다."),
  "assessment.reason.deterministic_candidate_missing": fixed("general-pr-assessment-presentation", "No deterministic assessment candidate was identified.", "결정적 평가 후보를 찾지 못했습니다."),
  "assessment.reason.semantic_observer_disabled": fixed("general-pr-assessment-presentation", "Semantic assessment was not enabled for this analysis.", "이 분석에서는 의미 기반 평가가 켜져 있지 않았습니다."),
  "assessment.reason.semantic_observer_ineligible": fixed("general-pr-assessment-presentation", "The objective was not eligible for semantic assessment.", "이 목표는 의미 기반 평가 대상이 아니었습니다."),
  "assessment.reason.semantic_observer_unavailable": fixed("general-pr-assessment-presentation", "Semantic assessment was unavailable.", "의미 기반 평가를 쓸 수 없었습니다."),
  "assessment.reason.semantic_observer_timeout": fixed("general-pr-assessment-presentation", "Semantic assessment did not finish in time.", "의미 기반 평가가 제한 시간 안에 끝나지 않았습니다."),
  "assessment.reason.semantic_proposal_invalid": fixed("general-pr-assessment-presentation", "A semantic proposal could not be used safely.", "의미 기반 제안을 안전하게 쓸 수 없었습니다."),
  "assessment.reason.semantic_candidate_missing": fixed("general-pr-assessment-presentation", "No semantic assessment candidate was identified.", "의미 기반 평가 후보를 찾지 못했습니다."),
  "assessment.reason.semantic_candidate_rejected": fixed("general-pr-assessment-presentation", "A semantic assessment candidate could not be admitted safely.", "의미 기반 평가 후보를 안전하게 받아들일 수 없었습니다."),
  "assessment.reason.target_relation_unresolved": fixed("general-pr-assessment-presentation", "The target-to-evidence relation remains unresolved.", "대상과 근거의 관계가 아직 해결되지 않았습니다."),
  // requirement-presentation-v2.ts (the dashboard view model shares these labels)
  "requirement.outcome.absent": fixed("requirement-presentation-v2", "No approved verification contract", "승인된 검증 계약 없음"),
  "requirement.outcome.invalid": fixed("requirement-presentation-v2", "Verification contract invalid", "검증 계약이 유효하지 않음"),
  "requirement.outcome.authorClaimPartial": fixed("requirement-presentation-v2", "PR claim — reviewer confirmation needed", "PR 주장 — 검토자 확인 필요"),
  "requirement.outcome.supported": fixed("requirement-presentation-v2", "Supported against approved contract", "승인된 계약 기준으로 뒷받침됨"),
  "requirement.outcome.mixed": fixed("requirement-presentation-v2", "Mixed criterion results against approved contract", "승인된 계약 기준으로 기준별 결과가 섞임"),
  "requirement.outcome.notSupported": fixed("requirement-presentation-v2", "Not supported against approved contract", "승인된 계약 기준으로 뒷받침되지 않음"),
  "requirement.outcome.authorClaimNotSupported": fixed("requirement-presentation-v2", "Not supported against PR-description contract", "PR 설명 계약 기준으로 뒷받침되지 않음"),
  "requirement.outcome.authorClaimNoOutcome": fixed("requirement-presentation-v2", "No verified outcome against PR-description contract", "PR 설명 계약 기준으로 검증된 결과 없음"),
  "requirement.outcome.noOutcome": fixed("requirement-presentation-v2", "No verified outcome against approved contract", "승인된 계약 기준으로 검증된 결과 없음"),
  "requirement.basis.absent": fixed("requirement-presentation-v2", "No approved verification contract defined the requirement outcome.", "요구사항 결과를 정한 승인된 검증 계약이 없습니다."),
  "requirement.basis.invalid": fixed("requirement-presentation-v2", "The supplied verification contract could not be validated.", "제공된 검증 계약을 검증할 수 없었습니다."),
  "requirement.basis.authorClaimPartial": fixed("requirement-presentation-v2", "This result uses a PR-description contract and requires reviewer confirmation.", "이 결과는 PR 설명 계약을 쓰므로 검토자 확인이 필요합니다."),
  "requirement.basis.authorClaimMissing": fixed("requirement-presentation-v2", "All required criteria were violated, but the contract source remains an author claim.", "필수 기준이 모두 위반됐지만, 계약 출처는 여전히 작성자 주장입니다."),
  "requirement.basis.authorClaimUndecided": fixed("requirement-presentation-v2", "The PR-description contract could not be decided from the available evidence.", "확보한 근거로는 PR 설명 계약을 판정할 수 없었습니다."),
  "requirement.basis.met": fixed("requirement-presentation-v2", "All required criteria were satisfied by approved evidence.", "필수 기준이 모두 승인된 근거로 충족됐습니다."),
  "requirement.basis.partial": fixed("requirement-presentation-v2", "At least one required criterion was satisfied and at least one was not satisfied.", "필수 기준 중 하나 이상은 충족됐고 하나 이상은 충족되지 않았습니다."),
  "requirement.basis.missing": fixed("requirement-presentation-v2", "All required criteria were violated by the collected approved evidence.", "수집된 승인 근거 기준으로 필수 기준이 모두 위반됐습니다."),
  "requirement.basis.incomplete": fixed("requirement-presentation-v2", "Required criterion evidence was incomplete or unavailable.", "필수 기준의 근거가 불완전하거나 확보되지 않았습니다."),
  "requirement.ordinary.outcomeFulfilled": fixed("requirement-presentation-v2", "Fulfilled — explicit source requirement", "충족됨 — 명시된 출처 요구사항"),
  "requirement.ordinary.outcomeViolated": fixed("requirement-presentation-v2", "Violated — explicit source requirement", "위반됨 — 명시된 출처 요구사항"),
  "requirement.ordinary.outcomeNotVerified": fixed("requirement-presentation-v2", "Source requirement not verified", "출처 요구사항이 검증되지 않음"),
  "requirement.ordinary.basisUninterpreted": fixed("requirement-presentation-v2", "The whole original obligation could not be translated into a supported deterministic criterion.", "원래 요구 전체를 지원되는 결정적 기준으로 옮길 수 없었습니다."),
  "requirement.ordinary.basisUnavailable": fixed("requirement-presentation-v2", "The source criterion is explicit, but its exact-head evidence is unavailable.", "출처 기준은 명시돼 있지만, 정확한 헤드의 근거를 확보하지 못했습니다."),
  "requirement.ordinary.basisChecked": fixed("requirement-presentation-v2", "A deterministic evaluator checked the whole explicit source obligation; this does not establish whole-PR completion.", "결정적 평가기가 명시된 출처 요구 전체를 확인했습니다. PR 전체가 완료됐다는 뜻은 아닙니다."),
  "requirement.visibility.omitted": fixed("requirement-presentation-v2", "Evidence details are omitted from this portable summary.", "이 휴대용 요약에서는 근거 세부 내용을 생략했습니다."),
  "requirement.visibility.available": fixed("requirement-presentation-v2", "Evidence references are available in this report.", "이 보고서에서 근거 참조를 볼 수 있습니다."),
  "requirement.visibility.notRecorded": fixed("requirement-presentation-v2", "No evidence references are listed for this requirement.", "이 요구사항에 나열된 근거 참조가 없습니다."),
  "requirement.observation.met": fixed("requirement-presentation-v2", "Supported", "뒷받침됨"),
  "requirement.observation.partial": fixed("requirement-presentation-v2", "Some evidence linked", "일부 근거 연결됨"),
  "requirement.observation.missing": fixed("requirement-presentation-v2", "Not supported", "뒷받침되지 않음"),
  "requirement.observation.unclear": fixed("requirement-presentation-v2", "No verified evidence conclusion", "검증된 근거 결론 없음"),
  "dashboard.evidenceState.found": fixed("github-dashboard-view-model", "Evidence found", "근거 있음"),
  "dashboard.evidenceState.missing": fixed("github-dashboard-view-model", "Evidence missing", "근거 없음"),
  "dashboard.evidenceState.unavailable": fixed("github-dashboard-view-model", "Unavailable", "확보하지 못함"),
  // pr-evidence-review.ts: sentences derived at display time
  "review.next.reviewCollected": fixed("pr-evidence-review", "Review the collected change and execution evidence.", "수집된 변경과 실행 근거를 검토하세요."),
  "review.next.linkUnconfirmed": fixed("pr-evidence-review", "Link unconfirmed; inspect collected changes separately.", "연결이 확인되지 않았습니다. 수집된 변경을 따로 확인하세요."),
  "review.next.noRankedLocation": fixed("pr-evidence-review", "No ranked first location; inspect collected evidence without a recommendation.", "먼저 볼 위치의 순위가 없습니다. 추천 없이 수집된 근거를 확인하세요."),
  "review.next.noGoal": fixed("pr-evidence-review", "No review goal was identified; inspect the source and collected changes.", "검토 목표를 찾지 못했습니다. 출처와 수집된 변경을 확인하세요."),
  "review.next.goalUnavailable": fixed("pr-evidence-review", "Goal interpretation unavailable; source and unranked collected changes remain available.", "목표 해석을 확보하지 못했습니다. 출처와 순위 없는 수집 변경은 그대로 볼 수 있습니다."),
  "review.execution.suitePassed": fixed("pr-evidence-review", "Repository suite passed; individual test execution is not established.", "저장소 테스트 묶음이 통과했습니다. 개별 테스트 실행은 확인되지 않았습니다."),
  "review.execution.linkedCheckPassed": fixed("pr-evidence-review", "A requirement-linked check passed; individual test execution is not established.", "요구사항에 연결된 검사가 통과했습니다. 개별 테스트 실행은 확인되지 않았습니다."),
  "review.execution.checkFailed": fixed("pr-evidence-review", "A relevant check reported failure; inspect the recorded failure evidence.", "관련 검사가 실패를 보고했습니다. 기록된 실패 근거를 확인하세요."),
  "review.execution.collected": fixed("pr-evidence-review", "Execution evidence was collected; it does not by itself establish individual test execution.", "실행 근거가 수집됐지만, 그것만으로 개별 테스트 실행이 확인되지는 않습니다."),
  "review.summary.recordedReference": fixed("pr-evidence-review", "Recorded evidence reference.", "기록된 근거 참조입니다."),
  "review.authority.issue_source": fixed("pr-evidence-review", "issue source", "이슈 출처"),
  "review.authority.pr_author_claim": fixed("pr-evidence-review", "pr author claim", "PR 작성자 주장"),
  "review.authority.provided_source": fixed("pr-evidence-review", "provided source", "제공된 출처"),
  "review.authority.mixed_sources": fixed("pr-evidence-review", "mixed sources", "여러 출처"),
  "review.source.linkedIssue": fixed("pr-evidence-review", "Linked issue requirement source", "연결된 이슈의 요구사항 출처"),
  "review.source.authorClaim": fixed("pr-evidence-review", "PR author objective / claim", "PR 작성자의 목표 / 주장"),
  "review.source.issueAndAuthor": fixed("pr-evidence-review", "Linked issue and PR author sources", "연결된 이슈와 PR 작성자 출처"),
  "review.source.providedAndAuthor": fixed("pr-evidence-review", "Provided requirement and PR author sources", "제공된 요구사항과 PR 작성자 출처"),
  "review.source.mixed": fixed("pr-evidence-review", "Mixed requirement sources", "여러 요구사항 출처"),
  "review.source.provided": fixed("pr-evidence-review", "Provided requirement source", "제공된 요구사항 출처"),
  "review.basis.semanticRelation": fixed("pr-evidence-review", "Existing semantic relation", "기존 의미 관계"),
  "review.basis.sourcePath": fixed("pr-evidence-review", "Source path match", "소스 경로 일치"),
  "review.basis.sourceIdentifier": fixed("pr-evidence-review", "Source identifier match", "소스 식별자 일치"),
  "review.why.goalWordsOccur": fixed("pr-evidence-review", "Goal words or identifiers occur here; inspect the surrounding code.", "목표의 단어나 식별자가 여기에 나옵니다. 주변 코드를 확인하세요."),
  "review.uncertainty.noGoalTestLine": fixed("pr-evidence-review", "No goal-specific test body line was established; inspect this candidate file at the analyzed commit.", "목표에 해당하는 테스트 본문 줄이 확인되지 않았습니다. 분석한 커밋에서 이 후보 파일을 확인하세요."),
  "review.retrieval.linkedOnly": fixed("pr-evidence-review", "Inspection uses linked evidence at the analyzed commit; whole repository not searched.", "분석한 커밋의 연결된 근거만 봅니다. 저장소 전체는 검색하지 않았습니다."),
  "review.retrieval.freshnessUnavailable": fixed("pr-evidence-review", "Current GitHub PR state was not reconfirmed; code links remain pinned to the analyzed commit.", "현재 GitHub PR 상태는 다시 확인하지 않았습니다. 코드 링크는 분석한 커밋에 고정돼 있습니다.")
} as const satisfies Record<string, FixedCopy>;

type CodeLabels = Record<string, { readonly en: string; readonly ko: string }>;

/** Closed code lists shown as labels: each value is a stored code, never a sentence. */
export const REPORT_CODE_LABELS = {
  evidenceKind: {
    source: "types",
    labels: {
      task: { en: "task", ko: "작업" },
      pr_description: { en: "pr_description", ko: "PR 설명" },
      diff: { en: "diff", ko: "diff" },
      changed_file: { en: "changed_file", ko: "변경 파일" },
      check: { en: "check", ko: "검사" },
      log: { en: "log", ko: "로그" },
      test: { en: "test", ko: "테스트" },
      artifact: { en: "artifact", ko: "산출물" },
      inference: { en: "inference", ko: "추론" }
    }
  },
  gapKind: {
    source: "types",
    labels: {
      missing_implementation: { en: "missing implementation", ko: "구현 근거 없음" },
      missing_targeted_test: { en: "missing targeted test", ko: "대상 테스트 없음" },
      missing_execution: { en: "missing execution", ko: "실행 근거 없음" },
      failed_execution: { en: "failed execution", ko: "실행 실패" },
      interaction_proof_missing: { en: "interaction proof missing", ko: "상호작용 증명 없음" },
      ambiguous_requirement: { en: "ambiguous requirement", ko: "모호한 요구사항" },
      self_reported_test_gap: { en: "self reported test gap", ko: "작성자가 밝힌 테스트 공백" },
      evidence_unavailable: { en: "evidence unavailable", ko: "근거 확보 못함" },
      forbidden_implementation_present: { en: "forbidden implementation present", ko: "금지된 구현 있음" },
      visual_proof_missing: { en: "visual proof missing", ko: "시각 증명 없음" }
    }
  },
  fileStatus: {
    source: "extractors",
    labels: {
      added: { en: "added", ko: "추가됨" },
      modified: { en: "modified", ko: "수정됨" },
      removed: { en: "removed", ko: "삭제됨" },
      renamed: { en: "renamed", ko: "이름 바뀜" },
      copied: { en: "copied", ko: "복사됨" },
      changed: { en: "changed", ko: "변경됨" },
      unchanged: { en: "unchanged", ko: "변경 없음" }
    }
  },
  checkStatus: {
    source: "extractors",
    labels: {
      passed: { en: "passed", ko: "통과" },
      failed: { en: "failed", ko: "실패" },
      pending: { en: "pending", ko: "대기 중" },
      unknown: { en: "unknown", ko: "수집 안 됨" }
    }
  },
  purposeLimitation: {
    source: "purpose-summary",
    labels: {
      patch_hunk_partial: { en: "patch_hunk_partial", ko: "패치 구간 일부만 확보" },
      diff_base_unconfirmed: { en: "diff_base_unconfirmed", ko: "diff 기준 커밋 확인 안 됨" },
      purpose_interpretation_unavailable: { en: "purpose_interpretation_unavailable", ko: "목적 해석 확보 못함" },
      dual_locate_single: { en: "dual_locate_single", ko: "위치 찾기가 한 번만 실행됨" },
      dual_evidence_budget: { en: "dual_evidence_budget", ko: "교차 확인 근거 한도 도달" },
      dual_single_sample: { en: "dual_single_sample", ko: "교차 확인 표본이 하나뿐" },
      dual_sample_refused: { en: "dual_sample_refused", ko: "교차 확인 표본 거부됨" },
      assess_member_incomplete: { en: "assess_member_incomplete", ko: "일부 평가 항목 미완료" },
      assess_fanout_unavailable: { en: "assess_fanout_unavailable", ko: "분할 평가 확보 못함" },
      locate_cache_unavailable: { en: "locate_cache_unavailable", ko: "위치 찾기 캐시 확보 못함" },
      localization_finish_implicit: { en: "localization_finish_implicit", ko: "위치 찾기가 명시적으로 끝나지 않음" },
      localization_selection_partial: { en: "localization_selection_partial", ko: "위치 선택 일부만 완료" },
      localization_partial: { en: "localization_partial", ko: "위치 찾기 일부만 완료" },
      localization_invalid: { en: "localization_invalid", ko: "위치 찾기 결과가 유효하지 않음" },
      localization_no_source_seeded: { en: "localization_no_source_seeded", ko: "위치 찾기 시작 소스 없음" },
      localization_read_budget: { en: "localization_read_budget", ko: "위치 찾기 읽기 한도 도달" },
      localization_source_budget: { en: "localization_source_budget", ko: "위치 찾기 소스 한도 도달" },
      localization_packet_budget: { en: "localization_packet_budget", ko: "위치 찾기 묶음 한도 도달" },
      localization_metadata_budget: { en: "localization_metadata_budget", ko: "위치 찾기 메타데이터 한도 도달" },
      locator_inventory_budget: { en: "locator_inventory_budget", ko: "위치 목록 한도 도달" },
      case_execution_not_verified: { en: "case_execution_not_verified", ko: "테스트 사례 실행 검증 안 됨" },
      normalized_manifest_unavailable: { en: "normalized_manifest_unavailable", ko: "정규화된 변경 목록 확보 못함" },
      patch_unavailable: { en: "patch_unavailable", ko: "패치 확보 못함" },
      patch_index_budget: { en: "patch_index_budget", ko: "패치 색인 한도 도달" },
      raw_patch_index_unavailable: { en: "raw_patch_index_unavailable", ko: "원본 패치 색인 확보 못함" },
      source_unprocessed: { en: "source_unprocessed", ko: "처리하지 못한 출처 있음" },
      source_ambiguous: { en: "source_ambiguous", ko: "출처가 모호함" },
      search_supplied_no_hit: { en: "search_supplied_no_hit", ko: "제공된 검색에서 일치 없음" },
      reassessment_budget: { en: "reassessment_budget", ko: "재평가 한도 도달" },
      additional_evidence_uncollected: { en: "additional_evidence_uncollected", ko: "추가 근거 수집 안 됨" },
      initial_batch_budget: { en: "initial_batch_budget", ko: "첫 묶음 한도 도달" },
      checker_budget: { en: "checker_budget", ko: "확인 단계 한도 도달" },
      checker_dispute: { en: "checker_dispute", ko: "확인 단계 이견 있음" },
      read_rejected: { en: "read_rejected", ko: "읽기 요청 거부됨" },
      source_unavailable: { en: "source_unavailable", ko: "출처 확보 못함" },
      read_budget: { en: "read_budget", ko: "읽기 한도 도달" },
      source_binding_unavailable: { en: "source_binding_unavailable", ko: "출처 연결 확인 못함" },
      source_budget: { en: "source_budget", ko: "출처 한도 도달" },
      interval_unavailable: { en: "interval_unavailable", ko: "줄 범위 확보 못함" },
      artifact_budget: { en: "artifact_budget", ko: "산출물 한도 도달" },
      source_read_failed: { en: "source_read_failed", ko: "출처 읽기 실패" },
      limitation_overflow: { en: "limitation_overflow", ko: "한계 항목이 많아 일부 생략" }
    }
  },
  purposeState: {
    source: "purpose-summary",
    labels: { complete: { en: "complete", ko: "완료" }, limited: { en: "limited", ko: "제한됨" }, unavailable: { en: "unavailable", ko: "확보하지 못함" } }
  },
  purposeImplementation: {
    source: "purpose-summary",
    labels: { supports: { en: "supports", ko: "뒷받침" }, contradicts: { en: "contradicts", ko: "충돌" }, unknown: { en: "unknown", ko: "확인 안 됨" } }
  },
  purposeTestRelation: {
    source: "purpose-summary",
    labels: { relevant: { en: "relevant", ko: "관련 있음" }, inadequate: { en: "inadequate", ko: "불충분" }, unknown: { en: "unknown", ko: "확인 안 됨" }, not_required: { en: "not_required", ko: "필요 없음" } }
  },
  purposeAchievement: {
    source: "purpose-summary",
    labels: { fulfilled: { en: "fulfilled", ko: "충족" }, partial: { en: "partial", ko: "일부 충족" }, unclear: { en: "unclear", ko: "불분명" }, not_fulfilled: { en: "not_fulfilled", ko: "충족 안 됨" } }
  },
  purposeAssurance: {
    source: "purpose-summary",
    labels: { deterministic_checked: { en: "deterministic_checked", ko: "결정적으로 확인됨" }, evidence_assessed: { en: "evidence_assessed", ko: "근거로 평가됨" }, insufficient: { en: "insufficient", ko: "근거 부족" } }
  },
  purposeAuthority: {
    source: "purpose-summary",
    labels: { authoritative: { en: "authoritative", ko: "권위 있는 출처" }, author_claim: { en: "author_claim", ko: "작성자 주장" } }
  },
  purposeExecution: {
    source: "purpose-summary",
    labels: {
      checked_pass: { en: "checked_pass", ko: "확인된 통과" },
      checked_fail: { en: "checked_fail", ko: "확인된 실패" },
      reported_pass: { en: "reported_pass", ko: "보고된 통과" },
      reported_fail: { en: "reported_fail", ko: "보고된 실패" },
      not_observed: { en: "not_observed", ko: "관찰되지 않음" },
      not_required: { en: "not_required", ko: "필요 없음" }
    }
  }
} as const satisfies Record<string, { source: CopySource; labels: CodeLabels }>;

export type ReportCodeGroup = keyof typeof REPORT_CODE_LABELS;

const FILE_STATUS: CodeLabels = REPORT_CODE_LABELS.fileStatus.labels;
const CHECK_STATUS: CodeLabels = REPORT_CODE_LABELS.checkStatus.labels;

/** Source kinds of a scoped documentation or static predicate, as their summaries write them. */
const PREDICATE_SOURCE_KO: Record<string, string> = { "linked issue": "연결된 이슈", "pr body": "PR 본문", "pr title": "PR 제목", "provided requirement": "제공된 요구사항" };
const DOCUMENTATION_STATE_KO: Record<string, string> = {
  "literal present": "리터럴이 있음",
  "literal absent after complete artifact read": "아티팩트를 끝까지 읽었지만 리터럴이 없음",
  "exact-head artifact unavailable": "정확한 헤드의 아티팩트를 확보하지 못함"
};

const template = <A extends string>(copy: TemplateCopy<A>): TemplateCopy<A> => copy;

/** Generated sentences with variable parts; a match counts only when `en` rebuilds the text exactly. */
export const REPORT_TEMPLATE_COPY = {
  "verifier.summary.critical": template({
    source: "verifier",
    args: ["coverage", "risk"],
    pattern: /^Critical evidence gap found\. Coverage (\d+)%\. ([\s\S]+)$/,
    en: a => `Critical evidence gap found. Coverage ${a.coverage}%. ${a.risk}`,
    ko: (a, inner) => [`치명적 근거 공백이 있습니다. 근거 범위 ${a.coverage}%. `, ...inner(a.risk)],
    example: { coverage: "27", risk: "Test/build execution failed, so the PR is not proven ready." }
  }),
  "verifier.summary.high": template({
    source: "verifier",
    args: ["coverage", "risk"],
    pattern: /^High-priority verification needed\. Coverage (\d+)%\. ([\s\S]+)$/,
    en: a => `High-priority verification needed. Coverage ${a.coverage}%. ${a.risk}`,
    ko: (a, inner) => [`우선 검증이 필요합니다. 근거 범위 ${a.coverage}%. `, ...inner(a.risk)],
    example: { coverage: "34", risk: "Requirement-level proof graph found missing targeted proof." }
  }),
  "verifier.summary.weak": template({
    source: "verifier",
    args: ["coverage", "risk"],
    pattern: /^Some evidence is weak\. Coverage (\d+)%\. ([\s\S]+)$/,
    en: a => `Some evidence is weak. Coverage ${a.coverage}%. ${a.risk}`,
    ko: (a, inner) => [`일부 근거가 약합니다. 근거 범위 ${a.coverage}%. `, ...inner(a.risk)],
    example: { coverage: "15", risk: "Some requirements are too vague or weakly evidenced." }
  }),
  "verifier.summary.aligned": template({
    source: "verifier",
    args: ["coverage"],
    pattern: /^Evidence looks mostly aligned\. Coverage (\d+)%\.$/,
    en: a => `Evidence looks mostly aligned. Coverage ${a.coverage}%.`,
    ko: a => [`근거가 대체로 맞물리는 것으로 보입니다. 근거 범위 ${a.coverage}%.`],
    example: { coverage: "80" }
  }),
  "verifier.scope.riskPathNotMapped": template({
    source: "verifier",
    args: ["path"],
    pattern: /^(\S+) is risk-sensitive and does not clearly map to the stated criteria\.$/,
    en: a => `${a.path} is risk-sensitive and does not clearly map to the stated criteria.`,
    ko: a => [v(a.path), "은(는) 위험 민감 파일이며 명시된 기준에 명확히 연결되지 않습니다."],
    example: { path: "src/server/auth/sessionExpiry.ts" }
  }),
  "verifier.priority.humanInterpretationCount": template({
    source: "verifier",
    args: ["count"],
    pattern: /^(\d+) requirement\(s\) need human interpretation before trusting the report\.$/,
    en: a => `${a.count} requirement(s) need human interpretation before trusting the report.`,
    ko: a => [`보고서를 신뢰하기 전에 요구사항 ${a.count}개에 사람의 해석이 필요합니다.`],
    example: { count: "1" }
  }),
  "verifier.priority.proofGap": template({
    source: "verifier",
    args: ["gap"],
    pattern: /^Requirement proof gap: ([\s\S]+)$/,
    en: a => `Requirement proof gap: ${a.gap}`,
    ko: (a, inner) => ["요구사항 증명 공백: ", ...inner(a.gap)],
    example: { gap: "No targeted test-file evidence clearly maps to this requirement." }
  }),
  "verifier.note.reviewTogether": template({
    source: "verifier",
    args: ["note"],
    pattern: /^([\s\S]+) Review implementation, targeted test, and execution proof together before trusting this requirement\.$/,
    en: a => `${a.note} Review implementation, targeted test, and execution proof together before trusting this requirement.`,
    ko: (a, inner) => [...inner(a.note), " 이 요구사항을 신뢰하기 전에 구현, 대상 테스트, 실행 증명을 함께 검토하세요."],
    example: { note: "Test evidence appears connected to this criterion." }
  }),
  "verifier.reprompt.addressRequirement": template({
    source: "verifier",
    args: ["requirement"],
    pattern: /^Address requirement "([\s\S]+)" and provide evidence for the implementation\.$/,
    en: a => `Address requirement "${a.requirement}" and provide evidence for the implementation.`,
    ko: a => ["요구사항 \"", v(a.requirement), "\"을(를) 해결하고 구현 근거를 제공하세요."],
    example: { requirement: "Show an inline error for invalid email" }
  }),
  "extractors.evidence.file": template({
    source: "extractors",
    args: ["status", "path", "stats", "test", "risk", "patch"],
    pattern: /^(?:(added|modified|removed|renamed|copied|changed|unchanged) )?(\S+?)( \(\+\d+\/-\d+\))?\.( Test evidence file\.)?( Risk-sensitive path\.)?(?: Patch excerpt: ([\s\S]*))?$/,
    // A bare "word." is not a file line: a status or the line counts must be there.
    accept: a => Boolean(a.status || a.stats),
    en: a => `${a.status ? `${a.status} ` : ""}${a.path}${a.stats}.${a.test}${a.risk}${a.patch ? ` Patch excerpt: ${a.patch}` : ""}`,
    ko: a => [
      ...(a.status ? [`${FILE_STATUS[a.status]?.ko ?? a.status} `] : []),
      v(a.path), `${a.stats}.`,
      ...(a.test ? [" 테스트 근거 파일."] : []),
      ...(a.risk ? [" 위험 민감 경로."] : []),
      ...(a.patch ? [" 패치 발췌: ", v(a.patch)] : [])
    ],
    example: { status: "modified", path: "src/features/auth/PasswordResetForm.tsx", stats: " (+34/-8)", test: "", risk: " Risk-sensitive path.", patch: "+ if (!isValidEmail(email)) setError('Enter a valid email address')" }
  }),
  "extractors.evidence.log": template({
    source: "extractors",
    args: ["status", "name", "text"],
    pattern: /^Status: (passed|failed|pending|unknown)\. ([^:]+): ([\s\S]+)$/,
    en: a => `Status: ${a.status}. ${a.name}: ${a.text}`,
    ko: a => [`상태: ${CHECK_STATUS[a.status]?.ko ?? a.status}. `, v(a.name), ": ", v(a.text)],
    example: { status: "failed", name: "unit tests", text: "FAIL InviteMemberForm.test.tsx" }
  }),
  "extractors.evidence.check": template({
    source: "extractors",
    args: ["status", "name", "summary"],
    pattern: /^Status: (passed|failed|pending|unknown)\. (.+?)(?: - ([\s\S]+))?$/,
    en: a => `Status: ${a.status}. ${a.name}${a.summary ? ` - ${a.summary}` : ""}`,
    ko: a => [`상태: ${CHECK_STATUS[a.status]?.ko ?? a.status}. `, v(a.name), ...(a.summary ? [" - ", v(a.summary)] : [])],
    example: { status: "passed", name: "unit tests", summary: "Password reset tests passed" }
  }),
  "tenant.requirement.label": template({
    source: "tenant-report-validation",
    args: ["id"],
    pattern: /^Requirement ([A-Za-z0-9-]*[_\d][A-Za-z0-9_-]*)$/,
    en: a => `Requirement ${a.id}`,
    ko: a => ["요구사항 ", v(a.id)],
    example: { id: "req_1" }
  }),
  "tenant.evidence.label": template({
    source: "tenant-report-validation",
    args: ["id"],
    pattern: /^Evidence ([A-Za-z0-9-]*[_\d][A-Za-z0-9_-]*)$/,
    en: a => `Evidence ${a.id}`,
    ko: a => ["근거 ", v(a.id)],
    example: { id: "ev_5" }
  }),
  "assessment.observation.inventory": template({
    source: "general-pr-assessment-presentation",
    args: ["artifacts", "tests"],
    pattern: /^Observed changed artifacts: (\d+); changed-file test path candidates \(including deletions\): (\d+)\.$/,
    en: a => `Observed changed artifacts: ${a.artifacts}; changed-file test path candidates (including deletions): ${a.tests}.`,
    ko: a => [`관찰된 변경 산출물: ${a.artifacts}개. 변경 파일 중 테스트 경로 후보(삭제 포함): ${a.tests}개.`],
    example: { artifacts: "4", tests: "1" }
  }),
  "assessment.observation.proposed": template({
    source: "general-pr-assessment-presentation",
    args: ["objectives", "relations"],
    pattern: /^AI relevance proposals link (\d+) objective\(s\) across (\d+) relation\(s\); they are not verified connections\.$/,
    en: a => `AI relevance proposals link ${a.objectives} objective(s) across ${a.relations} relation(s); they are not verified connections.`,
    ko: a => [`AI 관련성 제안이 목표 ${a.objectives}개를 관계 ${a.relations}개로 연결합니다. 검증된 연결은 아닙니다.`],
    example: { objectives: "2", relations: "3" }
  }),
  "assessment.count.item": template({
    source: "general-pr-assessment-presentation",
    args: ["label", "count"],
    pattern: /^(Supported|Evidence to inspect|Not demonstrated|Contradicted|Collection blocked|Not assessable): (\d+)$/,
    en: a => `${a.label}: ${a.count}`,
    ko: (a, inner) => [...inner(a.label), `: ${a.count}`],
    example: { label: "Supported", count: "2" }
  }),
  "review.next.inspect": template({
    source: "pr-evidence-review",
    args: ["target"],
    pattern: /^Inspect (\S+)\.$/,
    en: a => `Inspect ${a.target}.`,
    ko: a => [v(a.target), "을(를) 확인하세요."],
    example: { target: "src/features/auth/PasswordResetForm.tsx" }
  }),
  "review.next.inspectWithWhy": template({
    source: "pr-evidence-review",
    args: ["target", "why"],
    pattern: /^Inspect (\S+)\. ([\s\S]+)$/,
    en: a => `Inspect ${a.target}. ${a.why}`,
    ko: (a, inner) => [v(a.target), "을(를) 확인하세요. ", ...inner(a.why)],
    example: { target: "src/features/auth/PasswordResetForm.tsx", why: "Goal words or identifiers occur here; inspect the surrounding code." }
  }),
  "review.next.inspectPriority": template({
    source: "pr-evidence-review",
    args: ["path", "reason"],
    pattern: /^Inspect (\S+): ([\s\S]+)$/,
    en: a => `Inspect ${a.path}: ${a.reason}`,
    ko: (a, inner) => [v(a.path), "을(를) 확인하세요: ", ...inner(a.reason)],
    example: { path: "src/server/auth/permissions.ts", reason: "Risk-sensitive path changed; verify manually even if other evidence passes." }
  }),
  "review.retrieval.search": template({
    source: "pr-evidence-review",
    args: ["chunks", "unresolved", "rejected"],
    pattern: /^Search: changed diffs and (\d+) supplied exact-head snapshot chunks\. Whole-repository search, embeddings and symbol resolution unavailable\. Existing semantic links are candidates only\.( Inspect unresolved requirements against the linked source and code\.)?(?: (\d+) stale, unsafe or conflicting snapshots excluded\.)?$/,
    en: a => `Search: changed diffs and ${a.chunks} supplied exact-head snapshot chunks. Whole-repository search, embeddings and symbol resolution unavailable. Existing semantic links are candidates only.${a.unresolved}${a.rejected ? ` ${a.rejected} stale, unsafe or conflicting snapshots excluded.` : ""}`,
    ko: a => [`검색 범위: 변경 diff와 정확한 헤드 스냅숏 조각 ${a.chunks}개. 저장소 전체 검색, 임베딩, 심볼 해석은 쓰지 않았습니다. 기존 의미 연결은 후보일 뿐입니다.${a.unresolved ? " 해결되지 않은 요구사항은 연결된 출처와 코드에서 확인하세요." : ""}${a.rejected ? ` 오래되었거나 안전하지 않거나 충돌하는 스냅숏 ${a.rejected}개는 제외했습니다.` : ""}`],
    example: { chunks: "12", unresolved: "", rejected: "" }
  }),
  "documentation.predicate": template({
    // presentOrdinaryDocumentationSummary writes this English; the presenter stays import-free for scripts.
    source: "general-pr-documentation-presentation",
    args: ["kind", "ordinal", "legacy", "state", "claim"],
    pattern: /^(linked issue|pr body|pr title|provided requirement) source item (\d+)(?: \((req_\d+)\))?: (literal present|literal absent after complete artifact read|exact-head artifact unavailable)\. Literal-presence predicate only; not whole-goal or PR verification(; author claim needs reviewer confirmation)?\.$/,
    // The author-claim clause belongs to PR-written sources only.
    accept: a => Boolean(a.claim) === a.kind.startsWith("pr "),
    en: a => `${a.kind} source item ${a.ordinal}${a.legacy ? ` (${a.legacy})` : ""}: ${a.state}. Literal-presence predicate only; not whole-goal or PR verification${a.claim}.`,
    ko: a => [
      `${PREDICATE_SOURCE_KO[a.kind] ?? a.kind} 출처 항목 ${a.ordinal}`,
      ...(a.legacy ? [" (", v(a.legacy), ")"] : []),
      `: ${DOCUMENTATION_STATE_KO[a.state] ?? a.state}. 리터럴이 있는지만 보는 조건입니다. 목표 전체나 PR 검증이 아닙니다.${a.claim ? " 작성자 주장이므로 검토자 확인이 필요합니다." : ""}`
    ],
    example: { kind: "pr body", ordinal: "1", legacy: "req_1", state: "literal present", claim: "; author claim needs reviewer confirmation" }
  }),
  "static.predicate": template({
    source: "general-pr-static-types-presentation",
    args: ["kind", "ordinal", "present", "absent", "unavailable", "incomplete"],
    pattern: /^(linked issue|pr body|pr title|provided requirement) source item (\d+): direct union membership — artifact checks: (\d+) present, (\d+) absent, (\d+) unavailable; source interpretation needs reviewer confirmation; changed-files-only lookup( \(incomplete\))?; not whole-goal or PR verification\.$/,
    en: a => `${a.kind} source item ${a.ordinal}: direct union membership — artifact checks: ${a.present} present, ${a.absent} absent, ${a.unavailable} unavailable; source interpretation needs reviewer confirmation; changed-files-only lookup${a.incomplete}; not whole-goal or PR verification.`,
    ko: a => [`${PREDICATE_SOURCE_KO[a.kind] ?? a.kind} 출처 항목 ${a.ordinal}: 유니온 직접 포함 여부 — 아티팩트 확인: 있음 ${a.present}, 없음 ${a.absent}, 확보하지 못함 ${a.unavailable}. 출처 해석은 검토자 확인이 필요합니다. 변경 파일만 조회했습니다${a.incomplete ? " (조회 불완전)" : ""}. 목표 전체나 PR 검증이 아닙니다.`],
    example: { kind: "linked issue", ordinal: "2", present: "1", absent: "0", unavailable: "1", incomplete: " (incomplete)" }
  }),
  "review.basis.candidate": template({
    source: "pr-evidence-review",
    args: ["kind", "basis"],
    pattern: /^(Candidate|Available snapshot): (.+)$/,
    en: a => `${a.kind}: ${a.basis}`,
    ko: a => [`${a.kind === "Candidate" ? "후보" : "사용 가능한 스냅숏"}: `, v(a.basis)],
    example: { kind: "Candidate", basis: "path + identifier" }
  })
} satisfies Record<string, TemplateCopy<any>>;

export type ReportFixedCode = keyof typeof REPORT_FIXED_COPY;
export type ReportTemplateCode = keyof typeof REPORT_TEMPLATE_COPY;
export type ReportCopyCode = ReportFixedCode | ReportTemplateCode;

const BY_ENGLISH: ReadonlyMap<string, ReportFixedCode> = (() => {
  const map = new Map<string, ReportFixedCode>();
  for (const [code, entry] of Object.entries(REPORT_FIXED_COPY) as Array<[ReportFixedCode, FixedCopy]>) {
    const previous = map.get(entry.en);
    // One English sentence has one Korean; two different translations would make display ambiguous.
    if (previous && REPORT_FIXED_COPY[previous].ko !== entry.ko) throw new Error(`report copy: ambiguous English for ${previous} and ${code}`);
    if (!previous) map.set(entry.en, code);
  }
  return map;
})();

/** The code whose English is exactly this text, or undefined. Never a nearest match. */
export function reportCopyCode(text: string): { code: ReportCopyCode; args?: Record<string, string> } | undefined {
  const exact = BY_ENGLISH.get(text);
  if (exact) return { code: exact };
  for (const [code, copy] of Object.entries(REPORT_TEMPLATE_COPY) as Array<[ReportTemplateCode, TemplateCopy<string>]>) {
    const match = copy.pattern.exec(text);
    if (!match) continue;
    const args = Object.fromEntries(copy.args.map((name, index) => [name, match[index + 1] ?? ""])) as Record<string, string>;
    if (copy.en(args) === text && (copy.accept?.(args) ?? true)) return { code, args };
  }
  return undefined;
}

/** Fixed copy by code; `en` is the generator's own text. */
export function reportFixedCopy(code: ReportFixedCode, language: ReportLanguage): string {
  return REPORT_FIXED_COPY[code][language];
}

/** Template copy by code as plain text; `en` is the generator's own text. */
export function reportTemplateCopy<C extends ReportTemplateCode>(code: C, args: Parameters<(typeof REPORT_TEMPLATE_COPY)[C]["en"]>[0], language: ReportLanguage): string {
  const copy = REPORT_TEMPLATE_COPY[code] as TemplateCopy<string>;
  return language === "ko" ? copySegmentsText(copy.ko(args, inner => localizeReportText(inner, "ko"))) : copy.en(args);
}

/** A closed code's label; an unknown code is returned as stored. */
export function reportCodeLabel(group: ReportCodeGroup, code: string, language: ReportLanguage): { text: string; known: boolean } {
  const entry = (REPORT_CODE_LABELS[group].labels as CodeLabels)[code];
  return entry ? { text: entry[language], known: true } : { text: code, known: false };
}

/**
 * Localizes generated report text. A report in English gets the text untouched.
 * In Korean: an exact code match is replaced; text made of several generated sentences is matched
 * sentence by sentence; whatever is not in the table stays as its original English.
 */
export function localizeReportText(text: string, language: ReportLanguage): CopySegment[] {
  if (language !== "ko" || !text) return [text];
  const whole = localizeKnown(text);
  if (whole) return whole;
  const sentences = text.split(/(?<=[.;]) (?=[A-Z])/);
  if (sentences.length < 2) return [{ original: text }];
  const out: CopySegment[] = [];
  let anyKnown = false;
  for (let start = 0; start < sentences.length;) {
    let taken = 0;
    for (let end = sentences.length; end > start; end -= 1) {
      const known = localizeKnown(sentences.slice(start, end).join(" "));
      if (known) { out.push(...known); taken = end - start; anyKnown = true; break; }
    }
    if (!taken) { out.push({ original: sentences[start] }); taken = 1; }
    start += taken;
    if (start < sentences.length) out.push(" ");
  }
  return anyKnown ? out : [{ original: text }];
}

function localizeKnown(text: string): CopySegment[] | undefined {
  const found = reportCopyCode(text);
  if (!found) return undefined;
  if (!found.args) return [REPORT_FIXED_COPY[found.code as ReportFixedCode].ko];
  const copy = REPORT_TEMPLATE_COPY[found.code as ReportTemplateCode] as TemplateCopy<string>;
  return copy.ko(found.args, inner => localizeReportText(inner, "ko"));
}

/** Plain text of localized segments (attributes, joined lines). */
export function copySegmentsText(segments: readonly CopySegment[]): string {
  return segments.map(segment => typeof segment === "string" ? segment : "verbatim" in segment ? segment.verbatim : segment.original).join("");
}

/** True when any segment is English the table does not know. */
export function hasOriginalEnglish(segments: readonly CopySegment[]): boolean {
  return segments.some(segment => typeof segment === "object" && "original" in segment);
}
