import type { ReportLanguage } from "@/lib/tenant-report-language";

/**
 * Fixed labels for the report reading area only, chosen by the report's stored locale.
 * Model-written purposes and descriptions are shown as generated, never translated here.
 */
const copy = {
  en: {
    localizationNoSourceSeeded: "Changed hunk source fallback", localizationNoSourceSeededNote: "Source location ended before any source was read. Judgments use deterministically read changed hunks; wider context may be missing.",
    localizationInvalid: "Source location response limited", localizationInvalidNote: "Some source location responses were invalid. Judgments use only source actually read.",
    writerLimited: "Writing stage limited", writerLimitedNote: "Showing the existing assessment and evidence; reader wording could not be completed.", writerRefusedNote: "The AI provider declined to write the explanation for this change, so this report shows the analysis results and evidence without the written explanation.",
    unreadChanges: "Unread changes", unreadFiles: "{n} changed files not read", moreDetails: "More details", unreadChangesNote: "No acquired source overlaps a changed hunk in these implementation files.", unreadRangesUnavailable: "Changed ranges unavailable", unreadMore: "{n} more files",
    viewCode: "View code", backToReport: "Back to report", materials: "Collected material & export", selectedDescription: "Selected description",
    closeCode: "Close code", retryCode: "Retry", loadingCode: "Loading referenced code…", sourcesAndScope: "Sources & search scope", codeAction: (open:boolean,label:string)=>`${open?"Close":"Read"} code for ${label}`, evidenceAndCode: "Evidence & code", hideEvidence: "Hide evidence", copyReport: "Copy report", copySelected: "Copy selected report", copied: "Copied", reportCopied: "Report copied.", copyFailed: "Copy failed. Select the report text manually.", exportReport: "Export report", copyJson: "Copy JSON", reportStatus: "Report status", backToPrList: "Back to PR list", download: "Download", copyPrComment: "Copy PR Comment", copiedClipboard: "Copied to clipboard.", downloadStarted: "Download started.", downloadFailed: "Download failed in this browser. Use Copy Report instead.", copyDownloadFailed: "Copy failed in this browser. Use Download or select the text manually.", exportActions: "Report export actions", handoff: "Human handoff", handoffNote: "Copy or download only when you intend to move this report outside DiffEvidence.", summary: "Report summary", conclusion: "Conclusion", why: "Why", evidence: "Evidence", checks: "Checks",
    sourceFit: {supported:"Source aligned",coreSupported:"Needs confirmation",needsAttention:"Needs confirmation"},
    // Screen-only labels for the purpose table; text and Markdown exports never read them.
    verdictCounts: "Verdict counts", stateName: {fit: "Source aligned", core: "Core aligned", conflict: "Conflicts", check: "Needs confirmation"}, rowNoteLeft: "Left to confirm", rowNoteConflict: "Why it conflicts", conditionOpenShort: "Left to confirm", rowChanges: "Changes", moreConditionsShow: "Show {n} more",
    verdictEvidenceNotice:"These judgments are automated. Check the evidence links to verify them.",sourceScope:"Compared with collected source", statusMeaning:"Status key", additionalRequirements:"Additional requirements", outsideScope:"Outside source assessment",
    fit: { supports: "Source aligned", contradicts: "Conflicts", unknown: "Needs confirmation", located: "Selected changes" },
    fitSentence: { supports: "Changed material fits this purpose item.", contradicts: "Changed material conflicts with this purpose item.", unknown: "Not confirmed from the selected changed source.", located: "Selected source locations; purpose fit was not interpreted." },
    note: "Fit labels and explanations are model interpretations, not verified behavior or test execution.",
    boundaryMore: "About this boundary",
    boundary: "These interpretations cover cited changed source. Source reading and static tests do not verify behavior or test execution; source quotations were not retained.",
    testMeaning: "Test meaning", testMeaningPrefix: "Test meaning: ",
    conditions: "Conditions", exceptions: "Exceptions", moreInterpretations: "More interpretations", source: "Source",
    authorClaim: "Author claim", requirementSource: "Selected requirement source",
    morePurposes: (n: number) => `Show ${n} more ${n === 1 ? "purpose" : "purposes"}`,
    revisions: "Show full revisions", head: "Head (after change)", base: "Base (before change)", beforeChange: "before change",
    openLines: "open referenced lines on GitHub", cites: "Cites",
    checkState: { passed: "passed", failed: "failed", pending: "pending" }, otherChecks: "Other checks not recorded", noChecks: "Checks not recorded",
    checksNote: "Recorded by the server; does not show which tests ran.",
    purposeEvidence: "Purpose evidence", collectedChanges: "Collected changes", changes: "Changes", modelInterpretation: "Model interpretation: ", referencedSource: "Referenced source",
    // Three-level report layout: overview -> claims with their own evidence -> details.
    changeSummary: "Change summary", fromIntent: "From the stated intent", fitLabel: "Model interpretation", summaryEvidence: "Summary evidence",
    executionRecords: "Execution records", receiptNotRetained: "Individual test execution lists are not retained in this saved report.",
    intentConflict:"PR body and linked issue conflict",sourceNotes:"Source notes",sourceKind:{provided_requirement:"Provided task",pr_body:"PR body",linked_issue:"Linked issue",pr_title:"PR title"}, analysisDetails:"Original analysis", rowNotes:"Notes", moreInRow:"+{n} more",moreInRowLabel:"{n} more conditions or details in this row", writingTime:"Analysis and writing {total}s · Writing {writer}s", details: "Details", scopeLabel: "Scope", whatChanged: "What changed", relatedTests: "Static tests", pointEvidence: "Code and test evidence", sameEvidenceAs: "Same code and test evidence as change {n}", noteKind: {mechanism: "Code", test: "Test"},
    intentConditions: "Conditions in the stated intent", intentExceptions: "Exceptions in the stated intent",
    locatedOnly: "Selected change locations", selectedLocations: "Selected locations", counterEvidence: "Counterevidence", unconfirmed: "Not confirmed", checkFocus: "To check", coreSupported: "Core aligned · {n} left to confirm", fitOneConditionOpen: "Source aligned · {n} condition not confirmed", fitConditionsOpen: "Source aligned · {n} conditions not confirmed", fitOneRequestOpen: "Source aligned · {n} additional request not confirmed", fitRequestsOpen: "Source aligned · {n} additional requests not confirmed", fitMixedOpen: "Source aligned · {n} not confirmed", openAdditionalRequests: "Additional requests not confirmed", openConditions: "Left to confirm", moreConditions: "and {n} more", conditionStates: "Conditions and exceptions", unmodifiedLines: "Not modified in this PR", conditionState: {confirmed: "Confirmed", open: "Left to confirm"}, checkFocusDefault: "The stored analysis names no specific part to check. Compare the cited code with the purpose.", intentConflictFocus: "The PR body and the linked issue describe this purpose differently. Open the row to compare them.", sampleConflict: "One of the two checks found that this does not match the code", sampleConflictDefault: "See the linked lines for where the code differs.", descriptionDiffers: "Needs confirmation · differs from the description", descriptionCheck: "Differs from the description", requestConflictVerdict: "Conflicts · additional request", requestConflict: "Additional request the code conflicts with", ancillaryRequests: "Additional requests", ancillaryUnconfirmed: "{n} not confirmed",
    purposeTable: "PR purposes vs. actual changes", purposeColumn: "Purpose", changeColumn: "Change", verdictColumn: "Source fit", rowShow: "Details", rowHide: "Close", purposeRow: "Purpose {n}", combinedPurposes: "{n} author purposes combined", changesInDetails: "{n} change descriptions in details", noInterpretedChange: "No interpreted change", statedPurpose: "What the PR asks for", reportSummary: "Report-level summary (spans the purposes above)",
    intentDetails: "Stated intent details", pathsAndRevisions: "Full paths and revisions", lines: "lines", afterChange: "after change", openOnGitHub: "open on GitHub",
    citedCode: "Cited code", readCode: "Read code", codeOnGitHubOnly: "This location can't be read here. Open it on GitHub.", noCitedCode: "No cited code locations in this report.",
    freshnessHelp: "What this status means", freshnessExplained: "Freshness of this saved report, based on its analysis job state. It is not a fresh GitHub check, a latest-revision guarantee or a correctness guarantee.",
  },
  ko: {
    localizationNoSourceSeeded: "변경 hunk 근거 보완", localizationNoSourceSeededNote: "소스를 읽기 전에 위치 찾기가 종료되어 변경 hunk를 결정적으로 읽은 근거로 판단했습니다. 주변 맥락이 부족할 수 있습니다.",
    localizationInvalid: "위치 찾기 응답 제한", localizationInvalidNote: "위치 찾기 응답 일부가 무효여서 실제로 읽은 소스로만 판단했습니다.",
    writerLimited: "작성 단계 제한", writerLimitedNote: "독자용 문장을 완성하지 못해 기존 분석과 근거를 표시합니다.", writerRefusedNote: "AI 제공자가 이 변경에 대한 설명 작성을 거절해, 이 보고서는 작성된 설명 없이 분석 결과와 근거만 보여줍니다.",
    unreadChanges: "확인하지 않은 변경", unreadFiles: "확인하지 않은 파일 {n}개", moreDetails: "자세히", unreadChangesNote: "취득한 원본 소스가 변경 hunk와 겹치지 않는 구현 파일입니다.", unreadRangesUnavailable: "변경 줄 범위 없음", unreadMore: "외 {n}개",
    viewCode: "근거 코드", backToReport: "설명으로", materials: "수집된 자료·내보내기", selectedDescription: "선택한 설명",
    closeCode: "코드 닫기", retryCode: "다시 읽기", loadingCode: "참조 코드를 읽는 중…", sourcesAndScope: "출처와 탐색 범위", codeAction: (open:boolean,label:string)=>`${label} 코드 ${open?"닫기":"보기"}`, evidenceAndCode: "근거 코드", hideEvidence: "근거 닫기", copyReport: "보고서 복사", copySelected: "선택한 보고서 복사", copied: "복사됨", reportCopied: "보고서를 복사했습니다.", copyFailed: "복사하지 못했습니다. 보고서 텍스트를 직접 선택해 주세요.", exportReport: "보고서 내보내기", copyJson: "JSON 복사", reportStatus: "보고서 상태", backToPrList: "PR 목록으로", download: "다운로드", copyPrComment: "PR 댓글 복사", copiedClipboard: "클립보드에 복사했습니다.", downloadStarted: "다운로드를 시작했습니다.", downloadFailed: "다운로드하지 못했습니다. 보고서 복사를 이용해 주세요.", copyDownloadFailed: "복사하지 못했습니다. 다운로드하거나 텍스트를 직접 선택해 주세요.", exportActions: "보고서 내보내기", handoff: "보고서 전달", handoffNote: "DiffEvidence 밖으로 전달할 때만 복사하거나 다운로드하세요.", summary: "보고서 요약", conclusion: "결론", why: "이유", evidence: "근거", checks: "검사 기록",
    sourceFit: {supported:"소스 부합",coreSupported:"확인 필요",needsAttention:"확인 필요"},
    // Screen-only labels for the purpose table; text and Markdown exports never read them.
    verdictCounts: "판정 요약", stateName: {fit: "소스 부합", core: "핵심 부합", conflict: "불일치", check: "확인 필요"}, rowNoteLeft: "남은 확인", rowNoteConflict: "불일치 이유", conditionOpenShort: "남은 확인", rowChanges: "수정 근거", moreConditionsShow: "{n}개 더 보기",
    verdictEvidenceNotice:"자동 분석 결과입니다. 근거 링크에서 판정을 확인하세요.",sourceScope:"수집한 소스 기준", statusMeaning:"상태 안내", additionalRequirements:"추가 요구사항", outsideScope:"소스 판단 범위 밖",
    fit: { supports: "소스 부합", contradicts: "불일치", unknown: "확인 필요", located: "선택한 변경 위치" },
    fitSentence: { supports: "변경 내용이 이 목적과 맞는 것으로 해석했습니다.", contradicts: "변경 내용이 이 목적과 어긋나는 것으로 해석했습니다.", unknown: "선택한 변경 소스만으로는 판단하지 못했습니다.", located: "선택한 소스 위치이며, 목적에 맞는지는 해석하지 않았습니다." },
    note: "판정과 설명은 모델 해석이며 실행이나 동작을 검증한 결과가 아닙니다.",
    boundaryMore: "이 해석의 범위",
    boundary: "이 해석은 인용된 변경 소스만 다룹니다. 소스 읽기와 정적 테스트는 동작이나 테스트 실행을 검증하지 않으며, 소스 인용문은 보관하지 않았습니다.",
    testMeaning: "테스트 의미", testMeaningPrefix: "테스트 의미: ",
    conditions: "조건", exceptions: "예외", moreInterpretations: "추가 해석", source: "출처",
    authorClaim: "작성자 주장", requirementSource: "선택된 요구사항 출처",
    morePurposes: (n: number) => `목적 ${n}개 더 보기`,
    revisions: "전체 리비전 보기", head: "head(변경 후)", base: "base(변경 전)", beforeChange: "변경 전",
    openLines: "GitHub에서 참조 줄 열기", cites: "인용",
    checkState: { passed: "통과", failed: "실패", pending: "대기 중" }, otherChecks: "다른 검사 기록 없음", noChecks: "검사 기록 없음",
    checksNote: "서버에 기록된 결과이며, 어떤 테스트가 실행됐는지는 보여 주지 않습니다.",
    purposeEvidence: "목적 근거", collectedChanges: "수집된 변경", changes: "변경", modelInterpretation: "모델 해석: ", referencedSource: "참조한 소스",
    changeSummary: "변경 요약", fromIntent: "작성자 의도 기준", fitLabel: "모델 해석", summaryEvidence: "요약 근거",
    executionRecords: "실행 기록", receiptNotRetained: "개별 테스트 실행 목록은 이 저장 보고서에 보관되지 않습니다.",
    intentConflict:"PR 본문과 연결 이슈 충돌",sourceNotes:"출처 메모",sourceKind:{provided_requirement:"입력한 요청",pr_body:"PR 본문",linked_issue:"연결 이슈",pr_title:"PR 제목"}, analysisDetails:"원래 분석", rowNotes:"참고", moreInRow:"설명 +{n}",moreInRowLabel:"이 행의 조건·설명 {n}건 더", writingTime:"분석·작성 {total}초 · 작성 {writer}초", details: "상세", scopeLabel: "범위", whatChanged: "무엇이 바뀌었나", relatedTests: "정적 테스트", pointEvidence: "코드·테스트 근거", sameEvidenceAs: "변경 {n}번 항목과 같은 코드·테스트 근거", noteKind: {mechanism: "코드", test: "테스트"},
    intentConditions: "의도의 조건", intentExceptions: "의도의 예외",
    locatedOnly: "선택한 변경 위치", selectedLocations: "선택한 위치", counterEvidence: "반대 근거", unconfirmed: "확인되지 않음", checkFocus: "확인할 부분", coreSupported: "핵심 부합 · 남은 확인 {n}건", fitOneConditionOpen: "소스 부합 · 조건 {n}개 미확인", fitConditionsOpen: "소스 부합 · 조건 {n}개 미확인", fitOneRequestOpen: "소스 부합 · 추가 요청 {n}개 미확인", fitRequestsOpen: "소스 부합 · 추가 요청 {n}개 미확인", fitMixedOpen: "소스 부합 · 미확인 {n}개", openAdditionalRequests: "미확인 추가 요청", openConditions: "남은 확인", moreConditions: "외 {n}건", conditionStates: "조건과 예외", unmodifiedLines: "이 PR에서 수정되지 않음", conditionState: {confirmed: "확인됨", open: "남음"}, checkFocusDefault: "저장된 분석에 따로 확인할 부분이 적혀 있지 않습니다. 인용된 코드를 목적과 직접 비교하세요.", intentConflictFocus: "PR 본문과 연결 이슈가 이 목적을 다르게 적었습니다. 펼쳐서 두 문장을 비교하세요.", sampleConflict: "두 번의 확인 중 한 번은 코드와 맞지 않는다고 판단", sampleConflictDefault: "근거 링크에서 코드가 다른 부분을 확인하세요.", descriptionDiffers: "확인 필요 · 본문과 다른 점", descriptionCheck: "본문과 다른 점", requestConflictVerdict: "불일치 · 추가 요청", requestConflict: "코드와 어긋난 추가 요청", ancillaryRequests: "부가 요청", ancillaryUnconfirmed: "{n}건 확인되지 않음",
    purposeTable: "PR 목적과 실제 수정 비교", purposeColumn: "목적", changeColumn: "수정", verdictColumn: "소스 부합", rowShow: "펼치기", rowHide: "접기", purposeRow: "목적 {n}", combinedPurposes: "작성자 목적 {n}개 통합", changesInDetails: "수정 설명 {n}개 · 근거에서 확인", noInterpretedChange: "해석된 수정 없음", statedPurpose: "PR에 적힌 목적과 조건", reportSummary: "보고서 전체 요약 (위 목적들에 걸친 보조 설명)",
    intentDetails: "작성자 의도 상세", pathsAndRevisions: "전체 경로·리비전", lines: "줄", afterChange: "변경 후", openOnGitHub: "GitHub에서 열기",
    citedCode: "인용된 코드", readCode: "코드 보기", codeOnGitHubOnly: "이 위치는 여기서 읽을 수 없습니다. GitHub에서 여세요.", noCitedCode: "이 보고서에는 인용된 코드 위치가 없습니다.",
    freshnessHelp: "이 상태의 의미", freshnessExplained: "저장된 보고서의 분석 작업 상태를 기준으로 한 표시입니다. GitHub를 새로 확인한 결과, 최신 리비전 보장이나 정확성 보증이 아닙니다.",
  },
} as const;

export type ReportCopy = (typeof copy)[ReportLanguage];

/** Stored locale only; a missing or unknown value (legacy reports) reads as English. */
export function reportCopy(locale: unknown): ReportCopy {
  return locale === "ko" ? copy.ko : copy.en;
}
