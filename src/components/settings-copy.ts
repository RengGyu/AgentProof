import type { ReportLanguage } from "@/lib/tenant-report-language";

/**
 * Settings screen copy only, chosen by the app-wide report language.
 * Korean consent text translates the same notice; consent versions and grants are unchanged.
 */
const copy = {
  en: {
    addRepositories: "Add repositories", sampleRepository: "Sample repository", noActiveRepositories: "No active repositories.", repositoriesUnavailable: "Repositories unavailable", loadingRepositories: "Loading repositories…", addARepository: "Add a repository", connectToViewPrs: "Connect a repository to view pull requests.",
    inbox: "Inbox", recentActivity: "Recent activity", activityUnavailable: "Activity is unavailable.", loadingActivity: "Loading activity…", noActivity: "No recent activity.", previousResult: "Previous result · newer commit received", noReportInRecent: "No report in recent saved reports", analysisRefreshFailed: "Analysis refresh failed", connectedRepository: "Connected repository",
    openingReport: "Opening report…", reportUnavailable: "Report unavailable", reportUnavailableBody: "This saved report is missing, inaccessible or temporarily unavailable.", tryAgain: "Try again", noSavedReportSelected: "No saved report selected.", earlierVersion: "Earlier version", openLatest: "Open latest",
    privacyPolicy: "Privacy policy", termsOfService: "Terms of service", openedOnGitHub: "Opens on GitHub",
    backToReports: "Back to reports",
    connectedRepositories: "Connected repositories", repositorySettings: "Repository settings", selectRepository: "Select a repository to change its settings.",
    privateNotice: "Turning on private analysis sends bounded private PR goal text and selected changed-code excerpts to the configured model provider to identify important changes and explain how those changes fit the stated purpose. Evidence reports may retain short summaries, file paths, and commit references.",
    approvePrivate: "Allow private PR analysis", privateDetails: "What is sent",
    automaticAnalysis: "Automatic analysis", automaticAnalysisDetail: "Creates a report when a PR is opened or gets new commits.",
    savedReports: "Saved reports",
    summaryComments: "Summary comments", commentsEnabled: "Comments are enabled for this repository.", commentsOff: "Comments are off by default. Enable only with repository-level consent.",
    appSettings: "App settings", reportLanguage: "Language", reportLanguageDetail: "Used for the app and for new reports in every repository. Reports already made keep their language.",
    languageSaveFailed: "The report language could not be saved for every repository. Try again.",
    enhancedConsent: "Private enhanced planning consent", enhancedConsentDetail: "Allow bounded redacted private Issue and PR source spans for enhanced planning.",
    account: "Account", deleteAccount: "Delete account", logOut: "Log out", signingOut: "Signing out…",
    saveFailed: "Repository settings could not be saved.",
    analysisOn: "Analysis on", analysisOff: "Analysis off", commentsOnChip: "Comments on", commentsOffChip: "Comments off", privateChip: "Private",
  },
  ko: {
    addRepositories: "저장소 추가", sampleRepository: "샘플 저장소", noActiveRepositories: "연결된 저장소가 없습니다.", repositoriesUnavailable: "저장소를 불러올 수 없음", loadingRepositories: "저장소 불러오는 중…", addARepository: "저장소 추가하기", connectToViewPrs: "PR을 보려면 저장소를 연결하세요.",
    inbox: "알림함", recentActivity: "최근 활동", activityUnavailable: "활동을 불러올 수 없습니다.", loadingActivity: "활동 불러오는 중…", noActivity: "최근 활동이 없습니다.", previousResult: "이전 결과 · 새 커밋이 올라옴", noReportInRecent: "최근 저장된 보고서에 없음", analysisRefreshFailed: "분석 갱신 실패", connectedRepository: "연결된 저장소",
    openingReport: "보고서 여는 중…", reportUnavailable: "보고서를 열 수 없음", reportUnavailableBody: "저장된 보고서가 없거나, 접근할 수 없거나, 잠시 사용할 수 없습니다.", tryAgain: "다시 시도", noSavedReportSelected: "선택한 보고서가 없습니다.", earlierVersion: "이전 버전", openLatest: "최신 버전 열기",
    privacyPolicy: "개인정보처리방침", termsOfService: "이용약관", openedOnGitHub: "GitHub에서 열림",
    backToReports: "보고서로 돌아가기",
    connectedRepositories: "연결된 저장소", repositorySettings: "저장소 설정", selectRepository: "설정을 바꿀 저장소를 선택하세요.",
    privateNotice: "비공개 분석을 켜면 범위가 제한된 비공개 PR 목표 텍스트와 선택된 변경 코드 일부를 설정된 모델 제공자에게 보내, 중요한 변경을 찾고 그 변경이 명시된 목적에 어떻게 맞는지 설명합니다. 근거 보고서에는 짧은 요약, 파일 경로, 커밋 참조가 보관될 수 있습니다.",
    approvePrivate: "비공개 PR 분석 허용", privateDetails: "전송되는 내용",
    automaticAnalysis: "자동 분석", automaticAnalysisDetail: "PR을 열거나 새 커밋이 올라오면 보고서를 자동으로 만듭니다.",
    savedReports: "보고서 저장",
    summaryComments: "요약 댓글", commentsEnabled: "이 저장소에서 댓글이 켜져 있습니다.", commentsOff: "댓글은 기본적으로 꺼져 있습니다. 저장소 단위 동의가 있을 때만 켜세요.",
    appSettings: "앱 설정", reportLanguage: "언어", reportLanguageDetail: "앱 화면과 모든 저장소의 새 보고서에 적용됩니다. 이미 만든 보고서는 원래 언어를 유지합니다.",
    languageSaveFailed: "일부 저장소에 보고서 언어를 저장하지 못했습니다. 다시 시도하세요.",
    enhancedConsent: "비공개 확장 계획 동의", enhancedConsentDetail: "확장 계획에 범위가 제한되고 민감정보가 가려진 비공개 Issue·PR 원문 구간 사용을 허용합니다.",
    account: "계정", deleteAccount: "계정 삭제", logOut: "로그아웃", signingOut: "로그아웃 중…",
    saveFailed: "저장소 설정을 저장하지 못했습니다.",
    analysisOn: "분석 켜짐", analysisOff: "분석 꺼짐", commentsOnChip: "댓글 켜짐", commentsOffChip: "댓글 꺼짐", privateChip: "비공개",
  },
} as const;

export type SettingsCopy = (typeof copy)[ReportLanguage];

/** The repository's report language setting; anything else (unset, legacy) reads as English. */
export function settingsCopy(language: unknown): SettingsCopy {
  return language === "ko" ? copy.ko : copy.en;
}
