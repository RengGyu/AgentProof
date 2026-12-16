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
    changeFiles: (n:number)=>n===1?"1 file":`${n} files`, moreFiles: (n:number)=>`+${n}`, moreFilesLabel: (n:number)=>`${n} more cited files`, changedLines: "Changed lines", changeExplanation: "Change in full", newFile: "New file", showFullExcerpt: "Show full excerpt", showChangedLines: "Show changed lines", diffAgainst: (base:string)=>`compared with base ${base}`,
    closeCode: "Close code", retryCode: "Retry", loadingCode: "Loading referenced code…", sourcesAndScope: "Sources & search scope", codeAction: (open:boolean,label:string)=>`${open?"Close":"Read"} code for ${label}`, evidenceAndCode: "Evidence & code", hideEvidence: "Hide evidence", copyReport: "Copy report", copySelected: "Copy selected report", copied: "Copied", reportCopied: "Report copied.", copyFailed: "Copy failed. Select the report text manually.", exportReport: "Export report", copyJson: "Copy JSON", reportStatus: "Report status", backToPrList: "Back to PR list", download: "Download", copyPrComment: "Copy PR Comment", copiedClipboard: "Copied to clipboard.", downloadStarted: "Download started.", downloadFailed: "Download failed in this browser. Use Copy Report instead.", copyDownloadFailed: "Copy failed in this browser. Use Download or select the text manually.", exportActions: "Report export actions", handoff: "Human handoff", handoffNote: "Copy or download only when you intend to move this report outside DiffEvidence.", summary: "Report summary", checks: "Checks",
    // Screen-only labels for the purpose table; text and Markdown exports never read them.
    verdictCounts: "Verdict counts", allRows: "All", stateName: {fit: "Source aligned", core: "Core aligned", conflict: "Conflicts", check: "Needs confirmation"}, openStateName: {conditions: "Conditions open", requests: "Additional requests open", mixed: "Conditions/requests open"}, rowNoteLeft: "Left to confirm", rowNoteConflict: "Why it conflicts", conditionOpenShort: "Left to confirm", conditionUnconfirmed: "Not confirmed", rowChanges: "Changes", moreConditionsShow: "Show {n} more",
    verdictEvidenceNotice:"These judgments are automated. Check the evidence links to verify them.",sourceScope:"Compared with collected source", outsideScope:"Outside source assessment",
    fit: { supports: "Source aligned", contradicts: "Conflicts", unknown: "Needs confirmation", located: "Selected changes" },
    conditions: "Conditions", exceptions: "Exceptions",
    beforeChange: "before change",
    checkState: { passed: "passed", failed: "failed", pending: "pending" }, otherChecks: "Other checks not recorded", noChecks: "Checks not recorded",
    collectedChanges: "Collected changes", changes: "Changes",
    // Three-level report layout: overview -> claims with their own evidence -> details.
    changeSummary: "Change summary", fitLabel: "Model interpretation", summaryEvidence: "Summary evidence",
    executionRecords: "Execution records",
    intentConflict:"PR body and linked issue conflict",sourceNotes:"Source notes",sourceKind:{provided_requirement:"Provided task",pr_body:"PR body",linked_issue:"Linked issue",pr_title:"PR title"}, analysisDetails:"Original analysis", rowNotes:"Notes", moreInRow:"+{n} more",moreInRowLabel:"{n} more conditions or details in this row", writingTime:"Analysis and writing {total}s · Writing {writer}s", details: "Details", scopeLabel: "Scope", relatedTests: "Static tests", pointEvidence: "Code and test evidence", sameEvidenceAs: "Same code and test evidence as change {n}", noteKind: {mechanism: "Code", test: "Test"},
    selectedLocations: "Selected locations", counterEvidence: "Counterevidence", unconfirmed: "Not confirmed", checkFocus: "To check", coreSupported: "Core aligned · {n} left to confirm", fitOneConditionOpen: "Source aligned · {n} condition not confirmed", fitConditionsOpen: "Source aligned · {n} conditions not confirmed", fitOneRequestOpen: "Source aligned · {n} additional request not confirmed", fitRequestsOpen: "Source aligned · {n} additional requests not confirmed", fitMixedOpen: "Source aligned · {n} not confirmed", openAdditionalRequests: "Additional requests not confirmed", openConditions: "Left to confirm", moreConditions: "and {n} more", conditionStates: "Conditions and exceptions", unmodifiedLines: "Not modified in this PR", conditionState: {confirmed: "Confirmed", open: "Left to confirm"}, checkFocusDefault: "The stored analysis names no specific part to check. Compare the cited code with the purpose.", intentConflictFocus: "The PR body and the linked issue describe this purpose differently. Open the row to compare them.", sampleConflict: "One of the two checks found that this does not match the code", sampleConflictDefault: "See the linked lines for where the code differs.", descriptionDiffers: "Needs confirmation · differs from the description", descriptionCheck: "Differs from the description", requestConflictVerdict: "Conflicts · additional request", requestConflict: "Additional request the code conflicts with", ancillaryRequests: "Additional requests", ancillaryUnconfirmed: "{n} not confirmed",
    purposeTable: "PR purposes vs. actual changes", purposeColumn: "Purpose", changeColumn: "Change", verdictColumn: "Source fit", rowShow: "Details", rowHide: "Close", purposeRow: "Purpose {n}", combinedPurposes: "{n} author purposes combined", changesInDetails: "{n} change descriptions in details", noInterpretedChange: "No interpreted change", statedPurpose: "What the PR asks for", reportSummary: "Report-level summary (spans the purposes above)",
    lines: "lines", afterChange: "after change", openOnGitHub: "open on GitHub",
    citedCode: "Cited code", allCitedCode: "All cited code", showAllCitedCode: (n:number)=>`Show all ${n} cited code locations`, closeList: "Close", readCode: "Read code", codeOnGitHubOnly: "This location can't be read here. Open it on GitHub.", noCitedCode: "No cited code locations in this report.",
  },
  ko: {
    localizationNoSourceSeeded: "바뀐 부분만 읽고 판단", localizationNoSourceSeededNote: "코드를 읽기 전에 위치 찾기가 끝나, 바뀐 부분만 읽고 판단했습니다. 주변 맥락이 부족할 수 있습니다.",
    localizationInvalid: "위치 찾기 일부 실패", localizationInvalidNote: "위치 찾기 결과 일부를 쓸 수 없어, 실제로 읽은 코드로만 판단했습니다.",
    writerLimited: "설명 작성 실패", writerLimitedNote: "설명 문장을 완성하지 못해 분석 결과와 근거만 보여 줍니다.", writerRefusedNote: "AI가 이 변경의 설명 작성을 거절해, 분석 결과와 근거만 보여 줍니다.",
    unreadChanges: "읽지 않은 변경", unreadFiles: "읽지 않은 파일 {n}개", moreDetails: "자세히", unreadChangesNote: "바뀌었지만 분석이 읽지 않은 구현 파일입니다.", unreadRangesUnavailable: "바뀐 줄 정보 없음", unreadMore: "외 {n}개",
    viewCode: "근거 코드", backToReport: "설명으로", materials: "자료·내보내기", selectedDescription: "선택한 설명",
    changeFiles: (n:number)=>`파일 ${n}개`, moreFiles: (n:number)=>`+${n}`, moreFilesLabel: (n:number)=>`인용 파일 ${n}개 더`, changedLines: "바뀐 줄", changeExplanation: "수정 설명", newFile: "새 파일", showFullExcerpt: "전체 코드 보기", showChangedLines: "바뀐 줄만 보기", diffAgainst: (base:string)=>`기준 ${base}와 비교`,
    closeCode: "코드 닫기", retryCode: "다시 읽기", loadingCode: "코드를 불러오는 중…", sourcesAndScope: "출처와 읽은 범위", codeAction: (open:boolean,label:string)=>`${label} 코드 ${open?"닫기":"보기"}`, evidenceAndCode: "근거 코드", hideEvidence: "근거 닫기", copyReport: "보고서 복사", copySelected: "선택한 보고서 복사", copied: "복사됨", reportCopied: "보고서를 복사했습니다.", copyFailed: "복사하지 못했습니다. 보고서 텍스트를 직접 선택해 주세요.", exportReport: "보고서 내보내기", copyJson: "JSON 복사", reportStatus: "보고서 상태", backToPrList: "PR 목록으로", download: "다운로드", copyPrComment: "PR 댓글 복사", copiedClipboard: "클립보드에 복사했습니다.", downloadStarted: "다운로드를 시작했습니다.", downloadFailed: "다운로드하지 못했습니다. 보고서 복사를 이용해 주세요.", copyDownloadFailed: "복사하지 못했습니다. 다운로드하거나 텍스트를 직접 선택해 주세요.", exportActions: "보고서 내보내기", handoff: "보고서 전달", handoffNote: "DiffEvidence 밖으로 전달할 때만 복사하거나 다운로드하세요.", summary: "보고서 요약", checks: "검사 기록",
    // Screen-only labels for the purpose table; text and Markdown exports never read them.
    verdictCounts: "판정 요약", allRows: "전체", stateName: {fit: "코드 일치", core: "핵심 일치", conflict: "불일치", check: "확인 필요"}, openStateName: {conditions: "조건 미확인", requests: "추가 요청 미확인", mixed: "조건·요청 미확인"}, rowNoteLeft: "남은 확인", rowNoteConflict: "불일치 이유", conditionOpenShort: "남은 확인", conditionUnconfirmed: "미확인", rowChanges: "수정 근거", moreConditionsShow: "{n}개 더 보기",
    verdictEvidenceNotice:"자동 분석 결과입니다. 근거 링크에서 판정을 확인하세요.",sourceScope:"읽은 코드 기준", outsideScope:"코드로 알 수 없음",
    fit: { supports: "코드 일치", contradicts: "불일치", unknown: "확인 필요", located: "관련 코드 위치" },
    conditions: "조건", exceptions: "예외",
    beforeChange: "변경 전",
    checkState: { passed: "통과", failed: "실패", pending: "대기 중" }, otherChecks: "다른 검사 기록 없음", noChecks: "검사 기록 없음",
    collectedChanges: "읽은 변경", changes: "변경",
    changeSummary: "변경 요약", fitLabel: "AI 해석", summaryEvidence: "근거 코드",
    executionRecords: "실행 기록",
    intentConflict:"PR 본문과 연결 이슈 충돌",sourceNotes:"출처 메모",sourceKind:{provided_requirement:"입력한 요청",pr_body:"PR 본문",linked_issue:"연결 이슈",pr_title:"PR 제목"}, analysisDetails:"원래 분석", rowNotes:"참고", moreInRow:"설명 +{n}",moreInRowLabel:"이 행의 조건·설명 {n}건 더", writingTime:"분석·작성 {total}초 · 작성 {writer}초", details: "상세", scopeLabel: "범위", relatedTests: "테스트 코드", pointEvidence: "코드·테스트 근거", sameEvidenceAs: "변경 {n}번 항목과 같은 코드·테스트 근거", noteKind: {mechanism: "코드", test: "테스트"},
    selectedLocations: "관련 코드 위치", counterEvidence: "반대 근거", unconfirmed: "확인되지 않음", checkFocus: "확인할 부분", coreSupported: "핵심 일치 · 남은 확인 {n}건", fitOneConditionOpen: "코드 일치 · 조건 {n}개 미확인", fitConditionsOpen: "코드 일치 · 조건 {n}개 미확인", fitOneRequestOpen: "코드 일치 · 추가 요청 {n}개 미확인", fitRequestsOpen: "코드 일치 · 추가 요청 {n}개 미확인", fitMixedOpen: "코드 일치 · 미확인 {n}개", openAdditionalRequests: "미확인 추가 요청", openConditions: "남은 확인", moreConditions: "외 {n}건", conditionStates: "조건과 예외", unmodifiedLines: "이 PR에서 안 바뀐 부분", conditionState: {confirmed: "확인됨", open: "남음"}, checkFocusDefault: "따로 확인할 부분이 적혀 있지 않습니다. 근거 코드를 목적과 직접 비교하세요.", intentConflictFocus: "PR 본문과 연결 이슈가 이 목적을 다르게 적었습니다. 펼쳐서 두 문장을 비교하세요.", sampleConflict: "두 번의 확인 중 한 번은 코드와 맞지 않는다고 판단", sampleConflictDefault: "근거 링크에서 코드가 다른 부분을 확인하세요.", descriptionDiffers: "확인 필요 · 본문과 다른 점", descriptionCheck: "본문과 다른 점", requestConflictVerdict: "불일치 · 추가 요청", requestConflict: "코드와 어긋난 추가 요청", ancillaryRequests: "부가 요청", ancillaryUnconfirmed: "{n}건 확인되지 않음",
    purposeTable: "PR 목적과 실제 수정 비교", purposeColumn: "목적", changeColumn: "수정", verdictColumn: "코드 일치", rowShow: "펼치기", rowHide: "접기", purposeRow: "목적 {n}", combinedPurposes: "작성자 목적 {n}개 통합", changesInDetails: "수정 설명 {n}개 · 근거에서 확인", noInterpretedChange: "설명된 수정 없음", statedPurpose: "PR에 적힌 목적과 조건", reportSummary: "보고서 전체 요약 (위 목적들에 걸친 보조 설명)",
    lines: "줄", afterChange: "변경 후", openOnGitHub: "GitHub에서 열기",
    citedCode: "근거 코드", allCitedCode: "근거 코드 전체", showAllCitedCode: (n:number)=>`근거 코드 ${n}개 모두 보기`, closeList: "닫기", readCode: "코드 보기", codeOnGitHubOnly: "이 위치는 여기서 읽을 수 없습니다. GitHub에서 여세요.", noCitedCode: "이 보고서에는 근거 코드 위치가 없습니다.",
  },
} as const;

export type ReportCopy = (typeof copy)[ReportLanguage];

/** Stored locale only; a missing or unknown value (legacy reports) reads as English. */
export function reportCopy(locale: unknown): ReportCopy {
  return locale === "ko" ? copy.ko : copy.en;
}
