import { reportCodeLabel, copySegmentsText, hasOriginalEnglish, localizeReportText, type ReportCodeGroup } from "./report-copy-codes";
import type { ReportLanguage } from "./tenant-report-language";

/**
 * Code-keyed copy for text exports (Markdown copy and download, the selected-report copy, Slack).
 * `en` is byte-identical to what the exports wrote before (report-export-leaks.test.ts checks the bytes);
 * `ko` follows the glossary in report-copy-codes.ts. Lookup is by code only, never by English.
 * JSON export and GitHub PR comments do not use this table.
 */
export interface ExportCopy { readonly en: string; readonly ko: string }
const c = (en: string, ko: string): ExportCopy => ({ en, ko });

export const REPORT_EXPORT_COPY = {
  // Titles and headings
  "title.report": c("DiffEvidence Evidence Report", "DiffEvidence 근거 보고서"),
  "title.reportLower": c("DiffEvidence evidence report", "DiffEvidence 근거 보고서"),
  "title.repositoryReports": c("DiffEvidence repository evidence reports", "DiffEvidence 저장소 근거 보고서"),
  "heading.summary": c("Summary", "요약"),
  "heading.ordinaryAssessment": c("Ordinary PR Evidence Assessment", "일반 PR 근거 평가"),
  "heading.documentationPredicate": c("Documentation predicate evidence", "문서 조건 근거"),
  "heading.staticPredicate": c("Static predicate evidence", "정적 조건 근거"),
  "heading.requirementCoverage": c("Requirement Coverage", "요구사항 근거 범위"),
  "heading.requirements": c("Requirements", "요구사항"),
  "heading.proofGraph": c("Requirement Proof Graph", "요구사항 증명 그래프"),
  "heading.topRisks": c("Top Risks", "주요 위험"),
  "heading.scope": c("Scope", "범위"),
  "heading.testing": c("Testing", "테스트"),
  "heading.executionEvidence": c("Execution Evidence", "실행 근거"),
  "heading.verificationPriority": c("Verification Priority", "검증 우선순위"),
  "heading.reprompt": c("Re-prompt", "재요청 프롬프트"),
  "heading.evidenceIndex": c("Evidence Index", "근거 목록"),
  "heading.limitations": c("Limitations", "한계"),
  "heading.evidenceLimits": c("Evidence Limits", "근거 한계"),
  "heading.prReview": c("PR-to-Evidence Review", "PR 근거 검토"),
  "heading.collectedChangesTitle": c("Collected Changes", "수집된 변경"),
  "heading.collectedChanges": c("Collected changes", "수집된 변경"),
  "heading.otherChanges": c("Other collected changes", "그 밖의 수집된 변경"),
  "heading.checks": c("Checks", "검사"),
  "heading.inspectFirst": c("Inspect first", "먼저 확인"),
  "heading.moreContext": c("More context (possible links)", "추가 맥락 (연결 가능성)"),
  "heading.tests": c("Tests", "테스트"),
  "heading.execution": c("Execution", "실행"),
  "heading.evidenceDetails": c("Evidence details", "근거 세부 내용"),
  // Field labels (each followed by ": " or a value)
  "field.priority": c("Priority", "우선순위"),
  "field.evidenceCoverage": c("Evidence coverage", "근거 범위"),
  "field.confidence": c("Confidence", "신뢰도"),
  "field.policy": c("Policy", "정책"),
  "field.outcomePolicy": c("Outcome policy", "결과 정책"),
  "field.contractGuidance": c("Contract guidance", "계약 안내"),
  "field.observedEvidence": c("Observed evidence", "관찰된 근거"),
  "field.result": c("Result", "결과"),
  "field.source": c("Source", "출처"),
  "field.outcomeBasis": c("Outcome basis", "결과 근거"),
  "field.evidenceNote": c("Evidence note", "근거 메모"),
  "field.gaps": c("Gaps", "공백"),
  "field.evidence": c("Evidence", "근거"),
  "field.provenance": c("Provenance", "출처 기록"),
  "field.firstFiles": c("First files", "먼저 볼 파일"),
  "field.gapSignals": c("Gap signals", "공백 신호"),
  "field.failureLocations": c("Failure locations", "실패 위치"),
  "field.testBuild": c("Test/Build", "테스트/빌드"),
  "field.testBuildLower": c("Test/build", "테스트/빌드"),
  "field.sourceOffsets": c("Source offsets", "출처 위치"),
  "field.nextToInspect": c("Next to inspect", "다음에 볼 곳"),
  "field.repository": c("Repository", "저장소"),
  "field.headSha": c("Head SHA", "헤드 SHA"),
  "field.head": c("Head", "헤드"),
  "field.analyzed": c("Analyzed", "분석"),
  "field.evidenceCaptured": c("Evidence captured", "근거 수집"),
  "field.state": c("State", "상태"),
  "field.analysisContext": c("Analysis context", "분석 맥락"),
  "field.reports": c("Reports", "보고서"),
  "field.scope": c("Scope", "범위"),
  "field.evidenceVisibility": c("Evidence visibility", "근거 표시"),
  "field.evidenceIds": c("Evidence IDs", "근거 ID"),
  "field.requirementId": c("Requirement ID", "요구사항 ID"),
  "field.locations": c("Locations", "위치"),
  "field.requirementOutcome": c("Requirement outcome", "요구사항 결과"),
  "field.requirementSource": c("Requirement source", "요구사항 출처"),
  "field.sourceAuthority": c("Source authority", "출처 권위"),
  "field.evidenceShows": c("What the evidence shows", "근거가 보여 주는 것"),
  "field.keyGap": c("Key gap", "핵심 공백"),
  "field.next": c("Next", "다음"),
  "field.code": c("Code", "코드"),
  "field.tests": c("Tests", "테스트"),
  "field.execution": c("Execution", "실행"),
  "field.coverage": c("Coverage", "근거 범위"),
  "field.missingTests": c("Missing tests", "테스트 근거 없는 파일"),
  "field.requirementOutcomes": c("Requirement outcomes", "요구사항 결과"),
  "field.topRisks": c("Top risks", "주요 위험"),
  "field.reviewPriority": c("Review priority", "검토 우선순위"),
  "field.evidenceCoverageHeading": c("Evidence coverage", "근거 범위"),
  // Evidence-line keys (full form: `source=…; locator=…; confidence=…; text=…`)
  "key.source": c("source", "출처"),
  "key.locator": c("locator", "위치"),
  "key.confidence": c("confidence", "신뢰도"),
  "key.text": c("text", "내용"),
  // Policy names
  "policy.enhancedPlanning": c("Enhanced planning policy", "강화된 계획 정책"),
  "policy.sourceDerived": c("Source-derived requirement criteria", "출처에서 도출한 요구사항 기준"),
  "policy.strictContract": c("Strict verification contract", "엄격한 검증 계약"),
  // Outcome policy and contract guidance sentences
  "outcome.ordinary": c("Each result covers only its original explicit requirement. Unsupported obligations remain unavailable; no whole-PR completion is inferred.", "각 결과는 원래 명시된 요구사항만 다룹니다. 뒷받침되지 않은 의무는 확보하지 못한 상태로 남고, PR 전체의 완료는 추론하지 않습니다."),
  "outcome.absent": c("No approved verification contract; observed evidence does not establish the requirement outcome.", "승인된 검증 계약이 없습니다. 관찰된 근거로는 요구사항 결과가 확인되지 않습니다."),
  "outcome.invalid": c("The supplied verification contract was invalid; observed evidence does not establish the requirement outcome.", "제공된 검증 계약이 유효하지 않았습니다. 관찰된 근거로는 요구사항 결과가 확인되지 않습니다."),
  "outcome.authorClaim": c("PR-description contract; reviewer confirmation is required for the requirement outcome.", "PR 설명에 적힌 계약입니다. 요구사항 결과에는 검토자 확인이 필요합니다."),
  "outcome.authoritative": c("Requirement outcomes are evaluated against an approved verification contract.", "요구사항 결과는 승인된 검증 계약에 비추어 평가합니다."),
  "guidance.contractMissing": c("Approved verification contract is missing.", "승인된 검증 계약이 없습니다."),
  "guidance.contractInvalid": c("Verification contract could not be validated.", "검증 계약을 검증할 수 없었습니다."),
  "contract.observedListed": c("implementation, targeted tests, and execution are listed below.", "구현, 대상 테스트, 실행 근거는 아래에 있습니다."),
  // Empty states and fixed lines
  "empty.noScopeCluster": c("No out-of-scope file cluster found from available evidence.", "확보한 근거에서는 범위를 벗어난 파일 묶음을 찾지 못했습니다."),
  "empty.noChecks": c("No check results collected.", "수집된 검사 결과가 없습니다."),
  "empty.noExecution": c("No test/build check or log evidence was available.", "테스트/빌드 검사나 로그 근거를 확보하지 못했습니다."),
  "empty.noLimitations": c("No major data limitations detected.", "주요 데이터 한계가 감지되지 않았습니다."),
  "empty.noPriority": c("No priority files detected.", "우선순위 파일이 감지되지 않았습니다."),
  "empty.noChanges": c("No changed-file, test, or execution evidence was collected.", "변경 파일, 테스트, 실행 근거가 수집되지 않았습니다."),
  "empty.noRequirement": c("No explicit requirement or PR objective was found.", "명시된 요구사항이나 PR 목표를 찾지 못했습니다."),
  "empty.noRisks": c("No major risks detected.", "주요 위험이 감지되지 않았습니다."),
  "empty.noTestBuildResult": c("No result collected", "수집된 결과 없음"),
  "empty.missingEvidenceItem": c("missing evidence item", "근거 항목 없음"),
  "empty.locationNotRecorded": c("location not recorded", "위치 기록 없음"),
  "value.unavailable": c("Unavailable", "확보하지 못함"),
  "value.omitted": c("Omitted from portable summary", "이동용 요약에서 뺌"),
  "value.currentSavedReports": c("Current saved reports", "현재 저장된 보고서"),
  "value.redactedSource": c("redacted source", "원문 가림"),
  "value.more": c("+{n} more", "외 {n}개"),
  "line.savedSummaryOnly": c("Only the saved summary is available. Detailed observations and source quotations were not retained.", "저장된 요약만 있습니다. 자세한 관찰과 원문 인용은 보관되지 않았습니다."),
  "line.evidenceOnly": c("Evidence only · human review required.", "근거만 제공 · 사람의 검토가 필요합니다."),
  "line.portableVisibility": c("Evidence details are omitted from this portable summary.", "이 이동용 요약에서는 근거 세부 내용을 뺐습니다."),
  "line.slackSummaryOnly": c("Summary-only notification. Raw evidence, logs, claims, and re-prompt text are omitted.", "요약만 보내는 알림입니다. 원본 근거, 로그, 주장, 재요청 프롬프트는 뺐습니다."),
  "line.evidenceCheck": c("evidence check", "근거 점검"),
  "link.openEvidence": c("Open evidence", "근거 열기"),
  "link.openSummaryReport": c("Open summary report", "요약 보고서 열기"),
  "link.open": c("Open {label}", "{label} 열기"),
  // Proof graph counts
  "graph.withImplementation": c("Requirements with implementation evidence", "구현 근거가 있는 요구사항"),
  "graph.withTargetedTests": c("Requirements with targeted test evidence", "대상 테스트 근거가 있는 요구사항"),
  "graph.withExecution": c("Requirements with execution evidence", "실행 근거가 있는 요구사항"),
  "graph.gaps": c("Requirement proof gaps", "요구사항 증명 공백"),
  "graph.classes": c("Evidence classes", "근거 종류"),
  "graph.implementation": c("implementation", "구현"),
  "graph.targetedTests": c("targeted tests", "대상 테스트"),
  "graph.execution": c("execution", "실행"),
  "testing.missingFor": c("Missing test evidence for", "테스트 근거 없는 파일"),
  // Requirement and review item words
  "word.requirement": c("Requirement", "요구사항"),
  "word.line": c("Line", "줄"),
  "relation.candidate": c("Candidate link", "후보 연결"),
  "relation.verified": c("Verified relation", "검증된 관계"),
  "relation.observed": c("Observed evidence", "관찰된 근거"),
  "relation.collected": c("Collected change", "수집된 변경"),
  "itemKind.code": c("CODE", "코드"),
  "itemKind.test": c("TEST", "테스트"),
  "itemKind.execution": c("EXECUTION", "실행"),
  "facet.condition": c("condition", "조건"),
  "facet.exception": c("exception", "예외"),
  "facet.reproduction": c("reproduction", "재현"),
  "facet.acceptance": c("acceptance", "인수 기준"),
  "facet.artifact_hint": c("artifact_hint", "아티팩트 힌트"),
  "analysis.linked_issue": c("Linked Issue", "연결된 이슈"),
  "analysis.unlinked_pr": c("PR objectives", "PR 목표"),
  "analysis.provided_requirement": c("Provided requirement", "제공된 요구사항"),
  "freshness.CURRENT": c("CURRENT", "현재"),
  "freshness.REFRESHING": c("REFRESHING", "새로 고치는 중"),
  "freshness.REFRESH FAILED": c("REFRESH FAILED", "새로 고침 실패"),
  "freshness.SUPERSEDED": c("SUPERSEDED", "새 보고서로 대체됨"),
  "freshness.STALE": c("STALE", "오래됨"),
  "freshness.SAVED": c("SAVED", "저장됨"),
  "priority.blocker": c("BLOCKER", "치명적 근거 공백"),
  "priority.high": c("HIGH", "높음"),
  "priority.medium": c("MEDIUM", "보통"),
  "priority.low": c("LOW", "낮음"),
  "severity.blocker": c("blocker", "치명적"),
  "severity.high": c("high", "높음"),
  "severity.medium": c("medium", "보통"),
  "severity.low": c("low", "낮음"),
  "status.PASSED": c("PASSED", "통과"),
  "status.FAILED": c("FAILED", "실패"),
  "status.PENDING": c("PENDING", "대기 중"),
  "status.UNKNOWN": c("UNKNOWN", "수집 안 됨")
} as const satisfies Record<string, ExportCopy>;

export type ReportExportCode = keyof typeof REPORT_EXPORT_COPY;

/** The line closing a Korean export that shows some English as written. */
export const ORIGINAL_TEXT_NOTE = "일부 문장은 원문(영어)으로 표시돼요.";

/**
 * Copy for one export in one report language. English returns every input untouched.
 * Korean replaces fixed copy, looks generated text up in the code-keyed table (exact match only) and
 * remembers when any English stayed as written, so the export can close with ORIGINAL_TEXT_NOTE.
 */
export interface ExportText {
  readonly language: ReportLanguage;
  /** Export copy by code. */
  copy(code: ReportExportCode): string;
  /** Export copy for a closed value (`priority.high`); an unknown value stays as given. */
  value(prefix: "priority" | "severity" | "status" | "freshness" | "analysis" | "itemKind" | "relation" | "facet", key: string, fallback: string): string;
  /** Generated report text: Korean from the table, unknown English kept and noted. */
  text(value: string): string;
  /**
   * Source material or a generated label (evidence summaries, check output): known copy is localized;
   * text the table does not know is shown as written without counting as untranslated English.
   */
  quoted(value: string): string;
  /** A stored code shown as its label (unknown codes stay as stored). */
  code(group: ReportCodeGroup, value: string): string;
  /** A stored check status (`passed`) as shown in this language. */
  status(value: string): string;
  /** True when any English was kept as written. */
  readonly keptOriginal: boolean;
  /** Lines of the export, with the closing note in Korean when English was kept. */
  close(lines: string[]): string[];
}

const HANGUL = /[가-힣]/;

export function exportText(language: ReportLanguage): ExportText {
  let kept = false;
  const ko = language === "ko";
  return {
    language,
    copy: code => REPORT_EXPORT_COPY[code][language],
    value: (prefix, key, fallback) => {
      if (!ko) return fallback;
      const entry = (REPORT_EXPORT_COPY as Record<string, ExportCopy>)[`${prefix}.${key}`];
      return entry ? entry.ko : fallback;
    },
    text: value => {
      if (!ko || !value) return value;
      // Text already written in Korean (model or reviewer prose) is shown as written and is not English.
      if (HANGUL.test(value)) return value;
      const segments = localizeReportText(value, "ko");
      if (hasOriginalEnglish(segments)) kept = true;
      return copySegmentsText(segments);
    },
    quoted: value => {
      if (!ko || !value || HANGUL.test(value)) return value;
      const segments = localizeReportText(value, "ko");
      if (segments.length === 1 && typeof segments[0] === "object" && "original" in segments[0]) return value;
      if (hasOriginalEnglish(segments)) kept = true;
      return copySegmentsText(segments);
    },
    code: (group, value) => ko ? reportCodeLabel(group, value, "ko").text : value,
    status: value => ko ? reportCodeLabel("checkStatus", value, "ko").text : value,
    get keptOriginal() { return kept; },
    close: lines => ko && kept ? [...lines, "", ORIGINAL_TEXT_NOTE] : lines
  };
}
