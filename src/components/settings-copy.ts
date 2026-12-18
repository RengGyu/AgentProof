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
    automaticAnalysis: "Automatic analysis", automaticAnalysisDetail: "Creates a report when a PR is opened or gets new commits. Each report uses the paid analysis allowance.",
    savedReports: "Saved reports",
    summaryComments: "Summary comments", commentsEnabled: "Comments are enabled for this repository.", commentsOff: "Comments are off by default. Enable only with repository-level consent.",
    appSettings: "App settings", reportLanguage: "Language", reportLanguageDetail: "Used for the app and for new reports in every repository. Reports already made keep their language.",
    languageSaveFailed: "The report language could not be saved for every repository. Try again.",
    enhancedConsent: "Private enhanced planning consent", enhancedConsentDetail: "Allow bounded redacted private Issue and PR source spans for enhanced planning.",
    account: "Account", deleteAccount: "Delete account", logOut: "Log out", signingOut: "Signing out…",
    saveFailed: "Repository settings could not be saved.",
    analysisOn: "Analysis on", analysisOff: "Analysis off", commentsOnChip: "Comments on", commentsOffChip: "Comments off", privateChip: "Private",
    // Inbox
    refreshActivity: "Refresh activity", clearInbox: "Clear inbox", clearInboxTitle: "Clear the inbox?", clearInboxBody: "Every notification shown here is removed. Reports and pull requests are not affected. This cannot be undone.", clearInboxConfirm: "Clear", unread: "Unread", inboxClearFailed: "Inbox could not be cleared. Your notifications are unchanged. Try again.",
    cancel: "Cancel",
    // Connecting a public repository turns on paid automatic analysis.
    connectPublicTitle: "Connect this repository?", connectPublicBody: "Connecting turns on automatic analysis: each new pull request, and each new commit to one, is analysed and saved as a report. Every analysis uses the paid analysis allowance. You can turn automatic analysis off in Settings.", connectPublicConfirm: "Connect and turn on analysis",
    // Private repository dialog (consent text unchanged in meaning; consent versions are unchanged)
    privateEyebrow: "Private repository", privateTitle: "Choose private analysis", privateBody: "With analysis ON, DiffEvidence sends bounded private PR goal text and selected changed-code excerpts to the configured model provider to identify important changes and explain how those changes fit the stated purpose. Evidence reports may retain short summaries, file paths, and commit references. With analysis OFF, PR events do not run model analysis and this repository stays out of the active list.",
    approvePrivateConnect: "I approve private PR analysis", approvePrivateConnectDetail: "Required to turn analysis ON for this repository.", enhancedConsentConnectDetail: "Separately allow bounded redacted private Issue and PR source spans for enhanced planning.",
    connectAnalysisOff: "Connect with analysis OFF", connectAnalysisOn: "Connect with analysis ON",
    // Repository picker
    chooseInstallation: "Choose an installation", closeInstallationChoice: "Close installation choice", selectARepository: "Select a repository", reloadList: "Reload list", reloadRepositoryList: "Reload repository list", closeRepositorySelection: "Close repository selection", filterRepositories: "Filter repositories", summaryCommentsHint: "Off by default. Posts a summary-only comment on new PR reports.", connected: "Connected", connect: "Connect", noMatchingRepository: "No matching repository.", repositoryConnectFailed: "Repository could not be connected.",
    // First connection guide
    guideEyebrow: "Set up", guideTitle: "Connect a repository", guideSignedIn: "Signed in with GitHub", guideReauthTitle: "Confirm GitHub access", guideReauthBody: "GitHub needs to confirm your App installation access before adding repositories. You are still signed in.", guideInstallationTitle: "Choose a GitHub installation", guideRepositoryTitle: "Choose the repository to read", guideInstallTitle: "Install the app and choose repositories", guideInstallBody: "GitHub opens the app installation page. Choose all or only selected repositories, then install. For an organization, an owner may need to approve the request. GitHub then returns you here.", guideConfirm: "Confirm with GitHub", guideOpenReport: "Open a pull request report",
    signInUnavailable: "GitHub sign-in is temporarily unavailable.", openingConfiguredAddress: "Opening the configured DiffEvidence address for secure GitHub sign-in.", repositorySetupFailed: "Repository setup could not be opened. Try again.", installationUnverified: "That GitHub App installation could not be verified. Reconnect GitHub and try again.", sessionEndFailed: "Your session could not be ended. Try again.", signedOut: "You are signed out of DiffEvidence.",
    openingWorkspace: "Opening your workspace…", sessionLoadFailed: "We couldn’t load your session.", skipToReports: "Skip to reports", home: "DiffEvidence home", repositoryPrefix: "Repository", chooseRepository: "Select repository", closeRepositoryList: "Close repository list",
    workspaceMenu: "Workspace menu", openInbox: "Open Inbox", showReports: "Show reports", openSettings: "Open settings", refreshAll: "Refresh reports and activity", refreshStatus: "Workspace refresh status",
    someDataFailed: "Some workspace data could not be refreshed:", previousDataKept: "Previously loaded data is unchanged.", readRepositories: "repositories", readReports: "reports", readActivity: "activity", continueWithGitHub: "Continue with GitHub", retryWorkspace: "Retry workspace loading",
    demoBanner: "Preview demo · sample data only · GitHub, database, and comments are disabled.", prList: "Pull request list", reportReader: "Report reader", repositoryReports: "Repository reports", selectedReport: "Selected report",
    connectToReview: "Connect a GitHub repository to review saved evidence reports.", noCurrentReports: "No current saved reports in this list.", noReportSelected: "No report selected.", hideList: "Hide list", changeReport: "Change report", savedAnalysisReports: "Saved analysis reports",
    reportCannotOpen: "This saved report cannot be opened right now. Run the analysis again if the state does not recover.", latestNotFinished: "The latest analysis did not finish. Existing saved reports are unchanged.", reportLabel: "Report:", unavailable: "Unavailable", notSaved: "Not saved", saved: "Saved",
    latestSavedReport: "Latest saved report", newerFailed: "A newer analysis did not finish. This saved report remains available.", newerPreparing: "A newer analysis is still being prepared", showFewerReports: "Show fewer reports", showAllReports: (count: number) => `Show all ${count} reports`,
    previousUnavailable: "Previous unavailable reports", hidePreviousUnavailable: "Hide previous unavailable reports", headPrefix: "head", notRecorded: "not recorded", prNumberMissing: "PR number not recorded", dateMissing: "Date not recorded", repositoryNumber: (id: number) => `Repository #${id}`,
    loadingConnectedRepositories: "Loading connected repositories…", connectedRepositoriesUnavailable: "Connected repositories are unavailable.", loadingSavedReports: "Loading saved reports…", savedReportsUnavailable: "Saved reports are unavailable.", loadingInstallationRepositories: "Loading repositories from your GitHub App installation.",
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
    automaticAnalysis: "자동 분석", automaticAnalysisDetail: "PR을 열거나 새 커밋이 올라오면 보고서를 자동으로 만듭니다. 보고서마다 유료 분석 한도가 사용됩니다.",
    savedReports: "보고서 저장",
    summaryComments: "요약 댓글", commentsEnabled: "이 저장소에서 댓글이 켜져 있습니다.", commentsOff: "댓글은 기본적으로 꺼져 있습니다. 저장소 단위 동의가 있을 때만 켜세요.",
    appSettings: "앱 설정", reportLanguage: "언어", reportLanguageDetail: "앱 화면과 모든 저장소의 새 보고서에 적용됩니다. 이미 만든 보고서는 원래 언어를 유지합니다.",
    languageSaveFailed: "일부 저장소에 보고서 언어를 저장하지 못했습니다. 다시 시도하세요.",
    enhancedConsent: "비공개 확장 계획 동의", enhancedConsentDetail: "확장 계획에 범위가 제한되고 민감정보가 가려진 비공개 Issue·PR 원문 구간 사용을 허용합니다.",
    account: "계정", deleteAccount: "계정 삭제", logOut: "로그아웃", signingOut: "로그아웃 중…",
    saveFailed: "저장소 설정을 저장하지 못했습니다.",
    analysisOn: "분석 켜짐", analysisOff: "분석 꺼짐", commentsOnChip: "댓글 켜짐", commentsOffChip: "댓글 꺼짐", privateChip: "비공개",
    // Inbox
    refreshActivity: "활동 새로고침", clearInbox: "알림함 비우기", clearInboxTitle: "알림함을 비울까요?", clearInboxBody: "지금 보이는 알림이 모두 지워집니다. 보고서와 PR은 그대로입니다. 되돌릴 수 없습니다.", clearInboxConfirm: "비우기", unread: "읽지 않음", inboxClearFailed: "알림함을 비우지 못했습니다. 알림은 그대로입니다. 다시 시도하세요.",
    cancel: "취소",
    connectPublicTitle: "이 저장소를 연결할까요?", connectPublicBody: "연결하면 자동 분석이 켜집니다. 새 PR과 PR의 새 커밋마다 분석해 보고서로 저장하며, 분석할 때마다 유료 분석 한도가 사용됩니다. 설정에서 자동 분석을 끌 수 있습니다.", connectPublicConfirm: "연결하고 자동 분석 켜기",
    privateEyebrow: "비공개 저장소", privateTitle: "비공개 분석 선택", privateBody: "분석을 켜면 DiffEvidence가 범위가 제한된 비공개 PR 목표 텍스트와 선택된 변경 코드 일부를 설정된 모델 제공자에게 보내, 중요한 변경을 찾고 그 변경이 명시된 목적에 어떻게 맞는지 설명합니다. 근거 보고서에는 짧은 요약, 파일 경로, 커밋 참조가 보관될 수 있습니다. 분석을 끄면 PR 이벤트에서 모델 분석을 하지 않으며 이 저장소는 활성 목록에 나오지 않습니다.",
    approvePrivateConnect: "비공개 PR 분석에 동의합니다", approvePrivateConnectDetail: "이 저장소의 분석을 켜려면 필요합니다.", enhancedConsentConnectDetail: "확장 계획에 범위가 제한되고 민감정보가 가려진 비공개 Issue·PR 원문 구간 사용을 별도로 허용합니다.",
    connectAnalysisOff: "분석 끄고 연결", connectAnalysisOn: "분석 켜고 연결",
    chooseInstallation: "설치 선택", closeInstallationChoice: "설치 선택 닫기", selectARepository: "저장소 선택", reloadList: "목록 새로고침", reloadRepositoryList: "저장소 목록 새로고침", closeRepositorySelection: "저장소 선택 닫기", filterRepositories: "저장소 검색", summaryCommentsHint: "기본값은 꺼짐입니다. 새 PR 보고서에 요약만 댓글로 남깁니다.", connected: "연결됨", connect: "연결", noMatchingRepository: "일치하는 저장소가 없습니다.", repositoryConnectFailed: "저장소를 연결하지 못했습니다.",
    guideEyebrow: "설정", guideTitle: "저장소 연결", guideSignedIn: "GitHub로 로그인함", guideReauthTitle: "GitHub 접근 확인", guideReauthBody: "저장소를 추가하기 전에 GitHub에서 앱 설치 접근을 확인해야 합니다. 로그인은 유지됩니다.", guideInstallationTitle: "GitHub 설치 선택", guideRepositoryTitle: "읽을 저장소 선택", guideInstallTitle: "앱을 설치하고 저장소 선택", guideInstallBody: "GitHub 앱 설치 페이지가 열립니다. 모든 저장소 또는 선택한 저장소만 고른 뒤 설치하세요. 조직 저장소는 소유자의 승인이 필요할 수 있습니다. 설치가 끝나면 GitHub가 이 화면으로 돌려보냅니다.", guideConfirm: "GitHub에서 확인", guideOpenReport: "PR 보고서 열기",
    signInUnavailable: "GitHub 로그인을 잠시 사용할 수 없습니다.", openingConfiguredAddress: "안전한 GitHub 로그인을 위해 설정된 DiffEvidence 주소로 이동합니다.", repositorySetupFailed: "저장소 설정을 열지 못했습니다. 다시 시도하세요.", installationUnverified: "해당 GitHub App 설치를 확인하지 못했습니다. GitHub를 다시 연결한 뒤 다시 시도하세요.", sessionEndFailed: "로그아웃하지 못했습니다. 다시 시도하세요.", signedOut: "DiffEvidence에서 로그아웃했습니다.",
    openingWorkspace: "작업 화면을 여는 중…", sessionLoadFailed: "세션을 불러오지 못했습니다.", skipToReports: "보고서로 건너뛰기", home: "DiffEvidence 처음 화면", repositoryPrefix: "저장소", chooseRepository: "저장소 선택", closeRepositoryList: "저장소 목록 닫기",
    workspaceMenu: "작업 메뉴", openInbox: "알림함 열기", showReports: "보고서 보기", openSettings: "설정 열기", refreshAll: "보고서와 활동 새로 고침", refreshStatus: "작업 화면 새로 고침 상태",
    someDataFailed: "일부 데이터를 새로 고치지 못했습니다:", previousDataKept: "이미 불러온 내용은 그대로입니다.", readRepositories: "저장소", readReports: "보고서", readActivity: "활동", continueWithGitHub: "GitHub로 계속하기", retryWorkspace: "작업 화면 다시 불러오기",
    demoBanner: "미리보기 데모 · 예시 데이터만 사용 · GitHub, 데이터베이스, 댓글은 꺼져 있습니다.", prList: "PR 목록", reportReader: "보고서 보기 영역", repositoryReports: "저장소 보고서", selectedReport: "선택한 보고서",
    connectToReview: "저장된 근거 보고서를 보려면 GitHub 저장소를 연결하세요.", noCurrentReports: "이 목록에 저장된 최신 보고서가 없습니다.", noReportSelected: "선택한 보고서가 없습니다.", hideList: "목록 숨기기", changeReport: "보고서 바꾸기", savedAnalysisReports: "저장된 분석 보고서",
    reportCannotOpen: "지금은 이 보고서를 열 수 없습니다. 상태가 돌아오지 않으면 분석을 다시 실행하세요.", latestNotFinished: "최근 분석이 끝나지 않았습니다. 기존 보고서는 그대로입니다.", reportLabel: "보고서:", unavailable: "사용할 수 없음", notSaved: "저장 안 됨", saved: "저장됨",
    latestSavedReport: "최신 저장 보고서", newerFailed: "더 새로운 분석이 끝나지 않았습니다. 이 보고서는 계속 볼 수 있습니다.", newerPreparing: "더 새로운 분석을 준비하고 있습니다", showFewerReports: "보고서 적게 보기", showAllReports: (count: number) => `보고서 ${count}개 모두 보기`,
    previousUnavailable: "열 수 없는 이전 보고서", hidePreviousUnavailable: "열 수 없는 이전 보고서 숨기기", headPrefix: "헤드", notRecorded: "기록 없음", prNumberMissing: "PR 번호 기록 없음", dateMissing: "날짜 기록 없음", repositoryNumber: (id: number) => `저장소 #${id}`,
    loadingConnectedRepositories: "연결된 저장소를 불러오는 중…", connectedRepositoriesUnavailable: "연결된 저장소를 불러올 수 없습니다.", loadingSavedReports: "저장된 보고서를 불러오는 중…", savedReportsUnavailable: "저장된 보고서를 불러올 수 없습니다.", loadingInstallationRepositories: "GitHub App 설치에서 저장소를 불러오는 중입니다.",
  },
} as const;

export type SettingsCopy = (typeof copy)[ReportLanguage];

/** The repository's report language setting; anything else (unset, legacy) reads as English. */
export function settingsCopy(language: unknown): SettingsCopy {
  return language === "ko" ? copy.ko : copy.en;
}
