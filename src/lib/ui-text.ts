import type { AppLanguage } from "./app-language";
import { AI_CONSENT_DECLINED_MESSAGE, AI_CONSENT_DECLINED_MESSAGE_KO } from "./ai-consent";

/**
 * Korean for English messages that reach the screen from the server or from shared client helpers.
 * Those sources stay English (tests, logs and comparisons rely on the exact text); screens pass them
 * through uiText so the reader sees the app language. Keys are the exact English text.
 */
const KO: Record<string, string> = {
  [AI_CONSENT_DECLINED_MESSAGE]: AI_CONSENT_DECLINED_MESSAGE_KO,
  // Dashboard and onboarding (src/lib/github-onboarding-client.ts, repository-selection-state.ts)
  "Repository selection expired. Reconnect GitHub, then choose the repository again.": "저장소 선택 시간이 지났습니다. GitHub를 다시 연결한 뒤 저장소를 다시 고르세요.",
  "This repository is no longer available to the GitHub App. Update the App repository access, then reconnect.": "GitHub App이 이 저장소에 더 이상 접근할 수 없습니다. App의 저장소 접근 권한을 바꾼 뒤 다시 연결하세요.",
  "DiffEvidence could not load repositories from GitHub. Reconnect GitHub and try again.": "GitHub에서 저장소를 불러오지 못했습니다. GitHub를 다시 연결한 뒤 다시 시도하세요.",
  "Repository connection storage is temporarily unavailable. Try again shortly.": "저장소 연결 정보를 잠시 저장할 수 없습니다. 잠시 후 다시 시도하세요.",
  "Repository selection storage is temporarily unavailable. Reconnect GitHub and try again.": "저장소 선택 정보를 잠시 저장할 수 없습니다. GitHub를 다시 연결한 뒤 다시 시도하세요.",
  "GitHub finished installing the app, but it is not linked to this DiffEvidence account yet. Choose Add repositories to link it.": "GitHub App 설치는 끝났지만 아직 이 DiffEvidence 계정과 연결되지 않았습니다. 저장소 추가를 눌러 연결하세요.",
  "This GitHub account cannot access that app installation. Choose Add repositories to try again with an account that can.": "이 GitHub 계정으로는 해당 App 설치에 접근할 수 없습니다. 저장소 추가를 눌러 접근 권한이 있는 계정으로 다시 시도하세요.",
  "GitHub App setup took too long or was already used. Choose Add repositories to start again.": "GitHub App 설정 시간이 지났거나 이미 사용된 요청입니다. 저장소 추가를 눌러 다시 시작하세요.",
  "GitHub did not return the installation details. Choose Add repositories to start again.": "GitHub가 설치 정보를 보내지 않았습니다. 저장소 추가를 눌러 다시 시작하세요.",
  "GitHub App setup is temporarily unavailable. Please try again in a moment.": "GitHub App 설정을 잠시 사용할 수 없습니다. 잠시 후 다시 시도하세요.",
  "GitHub login could not be completed. Try again.": "GitHub 로그인을 완료하지 못했습니다. 다시 시도하세요.",
  "GitHub installation is temporarily unavailable. Try again later.": "GitHub 설치를 잠시 사용할 수 없습니다. 나중에 다시 시도하세요.",
  "Start again from Add repositories.": "저장소 추가에서 다시 시작하세요.",
  "GitHub App installation could not start.": "GitHub App 설치를 시작하지 못했습니다.",
  "Repository could not be connected.": "저장소를 연결하지 못했습니다.",
  "Your sign-in session has expired. Continue with GitHub again to load connected repositories.": "로그인 세션이 만료되었습니다. 연결된 저장소를 불러오려면 GitHub로 다시 계속하세요.",
  "Workspace access is unavailable. Check repository access in Settings.": "작업 공간에 접근할 수 없습니다. 설정에서 저장소 접근 권한을 확인하세요.",
  "Connected repositories are temporarily unavailable. Try again shortly.": "연결된 저장소를 잠시 불러올 수 없습니다. 잠시 후 다시 시도하세요.",
  "Connected repositories could not be loaded. Try again.": "연결된 저장소를 불러오지 못했습니다. 다시 시도하세요.",
  "Choose a repository. Reports retain no raw diffs, logs, or tokens.": "저장소를 고르세요. 보고서에는 원본 diff, 로그, 토큰이 남지 않습니다.",
  "This GitHub App installation has no accessible repositories. Update the App repository access, then try again.": "이 GitHub App 설치에서 접근할 수 있는 저장소가 없습니다. App의 저장소 접근 권한을 바꾼 뒤 다시 시도하세요.",
  "Repositories could not be loaded. Try again.": "저장소를 불러오지 못했습니다. 다시 시도하세요.",

  // Analysis workspace (src/lib/analyze-response.ts, src/lib/workspace-server/analyze.ts)
  "Analysis response did not include a report.": "분석 응답에 보고서가 없습니다.",
  "Please retry. Your PR URL and pasted context remain in the form.": "다시 시도하세요. 입력한 PR URL과 붙여 넣은 내용은 그대로 남아 있습니다.",
  "Wait a moment before you retry. Your PR URL and pasted context remain in the form.": "잠시 기다린 뒤 다시 시도하세요. 입력한 PR URL과 붙여 넣은 내용은 그대로 남아 있습니다.",
  "Check the input and access permissions, then retry. Your PR URL and pasted context remain in the form.": "입력값과 접근 권한을 확인한 뒤 다시 시도하세요. 입력한 PR URL과 붙여 넣은 내용은 그대로 남아 있습니다.",
  "Too many requests. Please wait before retrying.": "요청이 너무 많습니다. 잠시 기다린 뒤 다시 시도하세요.",
  "Analysis is temporarily unavailable.": "분석을 잠시 사용할 수 없습니다.",
  "Analysis request could not be completed.": "분석 요청을 완료하지 못했습니다.",
  "Analysis failed": "분석에 실패했습니다.",
  "Sign-in verification is temporarily unavailable.": "로그인 확인을 잠시 할 수 없습니다.",
  "Sign-in verification is temporarily unavailable. Please retry.": "로그인 확인을 잠시 할 수 없습니다. 다시 시도하세요.",
  "Sign in again to use this workspace.": "이 작업 공간을 쓰려면 다시 로그인하세요.",
  "Request is too large. Paste shorter logs or use a PR URL.": "요청이 너무 큽니다. 더 짧은 로그를 붙여 넣거나 PR URL을 쓰세요.",
  "Workspace generation requires only a GitHub PR URL.": "작업 공간 보고서에는 GitHub PR URL만 필요합니다.",
  "Provide a PR URL, demo scenario, or pasted PR evidence before generating a verification report.": "보고서를 만들려면 PR URL, 데모 시나리오, 또는 붙여 넣은 PR 근거가 필요합니다.",
  "PR URL must be a GitHub pull request URL, for example https://github.com/org/repo/pull/123.": "PR URL은 GitHub pull request 주소여야 합니다. 예: https://github.com/org/repo/pull/123",
  "Sign in with GitHub to analyze a PR URL.": "PR URL을 분석하려면 GitHub로 로그인하세요.",
  "After signing in, return to analysis and enter your PR URL. Demos and pasted evidence are available without signing in.": "로그인한 뒤 분석 화면으로 돌아와 PR URL을 입력하세요. 데모와 붙여 넣은 근거는 로그인 없이 쓸 수 있습니다.",
  "Connect this repository before generating a saved workspace report.": "저장되는 보고서를 만들려면 먼저 이 저장소를 연결하세요.",
  "Saved reports are temporarily unavailable. Please try again.": "저장된 보고서를 잠시 사용할 수 없습니다. 다시 시도하세요.",
  "Private repository analysis is off until its code-analysis notice is accepted.": "코드 분석 안내에 동의하기 전까지 비공개 저장소 분석은 꺼져 있습니다.",
  "Open Repository settings, select “Allow private PR analysis”, then turn on Automatic analysis.": "저장소 설정에서 비공개 PR 분석을 허용한 뒤 자동 분석을 켜세요.",
  "Generated report failed runtime validation.": "만든 보고서가 검증을 통과하지 못했습니다.",
  "The generated report could not be matched to the requested PR snapshot.": "만든 보고서가 요청한 PR 시점과 맞지 않습니다.",
  "Sign in again before generating a saved report.": "저장되는 보고서를 만들기 전에 다시 로그인하세요.",
  "The repository connection changed before saving. No report was saved.": "저장 전에 저장소 연결이 바뀌었습니다. 보고서를 저장하지 않았습니다.",
  "Use demo mode or paste PR evidence if the live GitHub request is unavailable.": "GitHub에서 바로 가져올 수 없으면 데모를 쓰거나 PR 근거를 붙여 넣으세요.",
  "Check that the PR URL is reachable.": "PR URL에 접근할 수 있는지 확인하세요.",
  "Paste PR description, changed files, checks, or logs if GitHub cannot be reached.": "GitHub에 접근할 수 없으면 PR 설명, 변경 파일, 검사 결과나 로그를 붙여 넣으세요.",
  "Paste PR evidence manually if live GitHub evidence is unavailable.": "GitHub에서 근거를 가져올 수 없으면 PR 근거를 직접 붙여 넣으세요.",
  "Sign in with GitHub again, or reconnect the GitHub App installation.": "GitHub로 다시 로그인하거나 GitHub App 설치를 다시 연결하세요.",
  "Paste PR evidence manually if live access is unavailable.": "바로 접근할 수 없으면 PR 근거를 직접 붙여 넣으세요.",
  "Retry after GitHub access is restored.": "GitHub 접근이 복구된 뒤 다시 시도하세요.",
  "Check the repository's GitHub App connection or your GitHub authorization.": "저장소의 GitHub App 연결이나 GitHub 권한을 확인하세요.",
  "Check that the PR URL is correct and visible to the selected GitHub access.": "PR URL이 맞는지, 선택한 GitHub 권한으로 볼 수 있는지 확인하세요.",
  "Connect your own private repository through the GitHub App.": "본인의 비공개 저장소는 GitHub App으로 연결하세요.",
  "Wait for the GitHub API rate limit to reset, then retry.": "GitHub API 요청 한도가 초기화된 뒤 다시 시도하세요.",
  "Paste PR evidence manually if you need a report immediately.": "바로 보고서가 필요하면 PR 근거를 직접 붙여 넣으세요.",
  "Wait briefly before retrying; GitHub secondary rate limiting is temporary.": "잠시 기다린 뒤 다시 시도하세요. GitHub의 추가 요청 제한은 일시적입니다.",
  "Retry the PR URL after GitHub or network access is available.": "GitHub나 네트워크에 접근할 수 있을 때 PR URL로 다시 시도하세요.",
  "Paste PR evidence manually to generate a report without live GitHub fetches.": "GitHub에서 가져오지 않고 보고서를 만들려면 PR 근거를 직접 붙여 넣으세요.",
  "Core purpose analysis could not be completed. No report was saved.": "핵심 목적 분석을 완료하지 못했습니다. 보고서를 저장하지 않았습니다.",
  "A communication error occurred during analysis. No report was saved. Please try again later.": "분석 중 통신 오류가 발생했습니다. 보고서를 저장하지 않았습니다. 나중에 다시 시도하세요.",
  "Analysis is paused or its budget could not be verified. Existing reports remain available.": "분석이 일시 중지되었거나 한도를 확인하지 못했습니다. 기존 보고서는 그대로 볼 수 있습니다.",

  // Repository access checks (src/lib/github-analysis-access.ts)
  "The pull request URL is invalid.": "pull request URL이 올바르지 않습니다.",
  "Enter a GitHub pull request URL.": "GitHub pull request URL을 입력하세요.",
  "Repository connections are temporarily unavailable.": "저장소 연결 정보를 잠시 불러올 수 없습니다.",
  "Retry after repository connections are available.": "저장소 연결 정보를 불러올 수 있을 때 다시 시도하세요.",
  "Repository connections could not be checked completely.": "저장소 연결을 모두 확인하지 못했습니다.",
  "This repository needs a valid DiffEvidence connection.": "이 저장소에 유효한 DiffEvidence 연결이 필요합니다.",
  "Open the dashboard and connect or enable this repository.": "작업 화면에서 이 저장소를 연결하거나 켜세요.",
  "Saved reports are off for this repository.": "이 저장소는 보고서 저장이 꺼져 있습니다.",
  "Turn on Saved reports in repository settings before generating a saved report.": "저장되는 보고서를 만들려면 저장소 설정에서 보고서 저장을 켜세요.",
  "This GitHub App installation is not active.": "이 GitHub App 설치가 활성 상태가 아닙니다.",
  "Open the dashboard and reconnect this repository.": "작업 화면에서 이 저장소를 다시 연결하세요.",
  "This repository connection needs to be refreshed.": "이 저장소 연결을 새로 고쳐야 합니다.",
  "Repository visibility changed.": "저장소 공개 범위가 바뀌었습니다.",
  "Reconnect this repository from the dashboard.": "작업 화면에서 이 저장소를 다시 연결하세요.",
  "GitHub App access is temporarily unavailable.": "GitHub App에 잠시 접근할 수 없습니다.",
  "Retry after the installation is available.": "설치에 접근할 수 있을 때 다시 시도하세요.",
  "GitHub authorization is temporarily unavailable.": "GitHub 권한 확인을 잠시 할 수 없습니다.",
  "Retry after GitHub sign-in is configured.": "GitHub 로그인이 설정된 뒤 다시 시도하세요.",
  "Retry after GitHub access is available.": "GitHub에 접근할 수 있을 때 다시 시도하세요.",
  "Connect this repository to analyze it in the app.": "앱에서 분석하려면 이 저장소를 연결하세요.",
  "You are still signed in. Set up the GitHub App for this repository in your browser with the same GitHub account, then return here and refresh.": "로그인은 유지되어 있습니다. 같은 GitHub 계정으로 브라우저에서 이 저장소에 GitHub App을 설정한 뒤 돌아와 새로 고치세요.",
  "Reconnect GitHub to analyze this repository.": "이 저장소를 분석하려면 GitHub를 다시 연결하세요.",
  "Your DiffEvidence session is still active; GitHub authorization must be renewed for this request.": "DiffEvidence 세션은 유지되어 있습니다. 이 요청에는 GitHub 권한을 갱신해야 합니다.",
  "GitHub authorization has expired or was revoked.": "GitHub 권한이 만료되었거나 취소되었습니다.",
  "Repository ownership could not be verified.": "저장소 소유자를 확인하지 못했습니다.",
  "Retry when GitHub is available.": "GitHub에 접근할 수 있을 때 다시 시도하세요.",
  "Install DiffEvidence for your repository before analysis.": "분석하려면 먼저 저장소에 DiffEvidence를 설치하세요.",
  "Open the dashboard to install the GitHub App and connect this repository.": "작업 화면에서 GitHub App을 설치하고 이 저장소를 연결하세요.",
  "Organization ownership could not be verified.": "조직 소유 여부를 확인하지 못했습니다.",
  "Retry when GitHub organization access is available.": "GitHub 조직에 접근할 수 있을 때 다시 시도하세요.",
  "Install DiffEvidence for this organization before analysis.": "분석하려면 먼저 이 조직에 DiffEvidence를 설치하세요.",
  "Organization ownership could not be verified completely.": "조직 소유 여부를 모두 확인하지 못했습니다.",
  "Repository ownership could not be classified safely.": "저장소 소유 형태를 안전하게 판단하지 못했습니다.",
  "Retry when GitHub provides account details.": "GitHub가 계정 정보를 제공할 때 다시 시도하세요.",
  "GitHub could not show this repository to DiffEvidence.": "GitHub가 이 저장소를 DiffEvidence에 보여 주지 않았습니다.",
  "Check the URL and your GitHub access. If you administer it, install or reconnect the GitHub App from the dashboard.": "URL과 GitHub 접근 권한을 확인하세요. 관리자라면 작업 화면에서 GitHub App을 설치하거나 다시 연결하세요.",
  "Repository access could not be verified.": "저장소 접근 권한을 확인하지 못했습니다.",
  "Install DiffEvidence for a repository you administer before analysis.": "분석하려면 먼저 관리하는 저장소에 DiffEvidence를 설치하세요.",
  "This private repository is not connected for PR URL analysis.": "이 비공개 저장소는 PR URL 분석용으로 연결되어 있지 않습니다.",
  "Install or connect the GitHub App if you administer it; otherwise use a public PR URL.": "관리자라면 GitHub App을 설치하거나 연결하세요. 아니라면 공개 PR URL을 쓰세요.",
  "Repository visibility could not be verified.": "저장소 공개 범위를 확인하지 못했습니다.",
  "Retry when GitHub provides repository visibility.": "GitHub가 저장소 공개 범위를 알려 줄 때 다시 시도하세요.",
  "GitHub access could not be verified.": "GitHub 접근 권한을 확인하지 못했습니다.",

  // Saved report page (src/lib/server-report-store.ts)
  "Saved reports are summary-only, short-lived, and stored in memory; they may expire or disappear after a serverless instance change.": "저장된 보고서는 요약만 담고, 짧은 기간 메모리에 보관됩니다. 서버 인스턴스가 바뀌면 만료되거나 사라질 수 있습니다.",
  "Durable Supabase storage is configured for sanitized reports; raw evidence, claims, and re-prompt text are omitted. Retention follows each report’s expiry policy.": "정리된 보고서는 영구 저장소에 보관됩니다. 원본 근거, 주장, 재요청 문구는 빠져 있으며 보관 기간은 보고서마다의 만료 정책을 따릅니다.",
  "Supabase saved-report env is incomplete; using short-lived in-memory storage until both URL and service-role key are configured.": "보고서 저장소 설정이 완전하지 않아, 설정이 끝날 때까지 짧은 기간 메모리에 보관합니다.",

  // Referenced code (src/lib/workspace-server/report-code.ts)
  "Sign in again to read referenced code.": "인용된 코드를 보려면 다시 로그인하세요.",
  "Repository access or code-reading consent is unavailable. Check repository settings.": "저장소 접근 권한이나 코드 읽기 동의가 없습니다. 저장소 설정을 확인하세요.",
  "This referenced file cannot be shown as a bounded text excerpt.": "이 파일은 제한된 텍스트 발췌로 보여 줄 수 없습니다.",
  "Referenced code is unavailable. It may be missing or inaccessible at this recorded revision; this is not evidence of missing implementation.": "인용된 코드를 볼 수 없습니다. 기록된 리비전에서 없거나 접근할 수 없는 것일 수 있으며, 구현이 없다는 근거는 아닙니다."
};

/** GitHub fetch failures carry a variable reason; the frame and the known reasons are translated. */
const GITHUB_REASON_KO: Record<string, string> = {
  "the selected GitHub access was rejected.": "선택한 GitHub 권한이 거부되었습니다.",
  "GitHub authentication is required for this PR.": "이 PR에는 GitHub 인증이 필요합니다.",
  "the selected GitHub access may lack permission to read this repository or PR.": "선택한 GitHub 권한으로 이 저장소나 PR을 읽지 못할 수 있습니다.",
  "GitHub denied access to this repository or PR.": "GitHub가 이 저장소나 PR에 대한 접근을 거부했습니다.",
  "the repository or PR was not found or is not visible to the selected GitHub access.": "저장소나 PR이 없거나 선택한 GitHub 권한으로 보이지 않습니다.",
  "the repository or PR was not found or is not visible without authentication.": "저장소나 PR이 없거나 인증 없이 보이지 않습니다.",
  "GitHub metadata request timed out or network failed.": "GitHub 정보 요청 시간이 초과되었거나 네트워크 오류가 났습니다.",
  "GitHub final pull request metadata request timed out or network failed.": "GitHub PR 정보 요청 시간이 초과되었거나 네트워크 오류가 났습니다."
};

function githubFetchFailureKo(text: string): string | undefined {
  const match = /^GitHub PR fetch failed: (.+?)(?: \(HTTP (\d{3})\)\.)?$/.exec(text);
  if (!match) return undefined;
  const reason = match[1];
  const status = match[2] ? ` (HTTP ${match[2]})` : "";
  const known = GITHUB_REASON_KO[reason]
    ?? (/^GitHub API rate limit was reached/.test(reason) ? "GitHub API 요청 한도에 도달했습니다." : undefined)
    ?? (/^GitHub API secondary rate limit/.test(reason) ? "GitHub의 추가 요청 제한에 걸렸습니다. 잠시 후 다시 시도하세요." : undefined)
    ?? (/^GitHub returned HTTP \d{3}\.$/.test(reason) ? "GitHub가 오류를 반환했습니다." : undefined);
  return known ? `GitHub에서 PR을 가져오지 못했습니다: ${known}${status}` : undefined;
}

const HANGUL = /[가-힣]/;

/** The text in the app language when a translation is known; otherwise the text as given. */
export function uiText(text: string, language: AppLanguage | undefined): string {
  if (language !== "ko" || !text) return text;
  return KO[text] ?? githubFetchFailureKo(text) ?? text;
}

/**
 * Like uiText for text the server wrote. An English message with no known translation is replaced by
 * the given Korean fallback, so a Korean screen never shows unexplained English.
 */
export function uiServerText(text: string, language: AppLanguage | undefined, koreanFallback: string): string {
  if (language !== "ko" || !text) return text;
  const known = uiText(text, language);
  if (known !== text || HANGUL.test(text)) return known;
  return koreanFallback;
}

/** Every English message with a Korean translation, for tests. */
export const UI_TEXT_KEYS: readonly string[] = Object.keys(KO);
