# App Store 등록 자료 (iPhone)

그대로 복사해 App Store Connect에 넣는 글입니다. 글자 수 한도는 괄호에 적었습니다.

## 공통

| 항목 | 값 |
|---|---|
| 번들 ID | `app.agentproof.mobile` |
| SKU | `diffevidence-ios` |
| 기본 언어 | 영어(미국), 한국어 추가 |
| 카테고리 | 개발자 도구 / 보조: 생산성 |
| 가격 | 무료, 앱 내 구입 없음 |
| 개인정보 처리방침 | https://agentproof-pearl.vercel.app/privacy |
| 지원 URL | https://agentproof-pearl.vercel.app/support |
| 스크린샷 (필수) | `6.3/ko-1..4.png`, `6.3/en-1..4.png` (6.3인치, 1206×2622) |
| 스크린샷 (선택) | `ko-1..4.png`, `en-1..4.png` (6.9인치, 1320×2868) |

스크린샷은 앱에 포함된 화면을 샘플 데이터로 브라우저에서 찍은 것입니다. 데모 안내 띠는 숨겼습니다.

## 한국어

이름 (30)
```text
DiffEvidence
```
부제 (30)
```text
PR 목적과 코드 변경을 근거로 확인
```
프로모션 텍스트 (170)
```text
PR이 말한 목적과 실제 코드 변경이 맞는지, 근거가 된 코드 위치와 함께 휴대폰에서 확인하세요. 계정 없이 데모로 먼저 볼 수 있습니다.
```
키워드 (100)
```text
깃허브,풀리퀘스트,코드리뷰,개발자,커밋,저장소,근거,보고서,github,pull request,diff
```
설명 (4000)
```text
DiffEvidence는 GitHub 풀 리퀘스트(PR)가 밝힌 목적과 실제 코드 변경이 맞는지 보여 주는 근거 보고서 앱입니다.

보고서에서 볼 수 있는 것
• PR이 요구한 항목별 결과: 코드 일치, 불일치, 확인 필요
• 판정의 근거가 된 파일과 줄 번호
• 아직 확인하지 못한 조건
• 변경된 코드 보기

이렇게 사용합니다
1. GitHub 계정으로 로그인하고 저장소를 연결합니다.
2. PR을 골라 보고서를 만듭니다.
3. 항목을 열어 근거 코드를 직접 확인합니다.

보고서가 완성되면 알림을 받을 수 있습니다. 알림은 선택 사항입니다.

계정이 없어도 첫 화면의 "데모 둘러보기"에서 샘플 저장소와 보고서를 볼 수 있습니다.

알아두세요
• 보고서는 AI가 자동으로 작성하며 틀리거나 빠진 내용이 있을 수 있습니다. 코드가 안전하거나 올바르다는 보증이 아닙니다.
• 분석을 요청하면 PR 설명과 변경 코드 일부가 외부 AI 처리업체로 전송됩니다. 자세한 내용은 개인정보처리방침에 있습니다.
• 분석 횟수에는 한도가 있습니다.
• DiffEvidence는 GitHub가 만들거나 보증하는 앱이 아닙니다.
```

## English

Name (30)
```text
DiffEvidence
```
Subtitle (30)
```text
Check PR goals against code
```
Promotional text (170)
```text
See whether a pull request's code matches its stated goal, with the exact lines behind each result. Try the demo first, no account needed.
```
Keywords (100)
```text
github,pull request,code review,diff,developer,commit,repository,evidence,report,git
```
Description (4000)
```text
DiffEvidence creates evidence reports that show whether a GitHub pull request's code matches its stated goal.

What a report shows
• A result for each item the PR asks for: source aligned, conflicts, or needs confirmation
• The files and line numbers behind each result
• Conditions that could not be confirmed yet
• The changed code

How it works
1. Sign in with GitHub and connect a repository.
2. Choose a pull request and create a report.
3. Open an item and check the cited code yourself.

You can turn on a notification for finished reports. Notifications are optional.

No account? Tap "Try the demo" on the first screen to explore a sample repository and reports.

Good to know
• Reports are written automatically by AI and can be wrong or incomplete. They do not guarantee that code is safe or correct.
• When you request an analysis, the PR description and parts of the changed code are sent to an external AI provider. See the privacy policy for details.
• The number of analyses is limited.
• DiffEvidence is not made or endorsed by GitHub.
```

## 앱이 수집하는 개인정보 (App Privacy)

추적: 아니요. 아래 항목은 모두 "앱 기능" 목적이며 사용자와 연결됩니다. 앱의 `PrivacyInfo.xcprivacy`와 같은 내용입니다.

| 데이터 유형 | 실제 내용 |
|---|---|
| 사용자 ID | GitHub 식별자, 계정 ID |
| 기기 ID | 알림용 설치 ID와 푸시 토큰 |
| 기타 사용자 콘텐츠 | PR·이슈 글, 코드 일부, 보고서, 신고 메모 |
| 제품 상호작용 | 분석 실행과 사용량 기록 |

## 심사 메모 (App Review Notes)

```text
No sign-in is needed to review the main screens. On the first screen, tap "Try the demo" (below "Continue with GitHub"). It opens the app with a bundled sample repository, pull requests and finished reports. PRs #24 and #23 let you run a simulated analysis that ends in a prepared sample report.

Connecting repositories, notifications and account actions are off in the demo because they need a real GitHub account. We ask you to accept this built-in demo mode in place of a demo account. If you need a signed-in account, please tell us and we will provide one.

Sign-in: DiffEvidence works only on the user's own GitHub repositories and pull requests, so a GitHub account is required for the live features.

Account deletion: Settings > Delete account.

AI: before the first analysis, or before automatic analysis is turned on, the app asks for permission in a dialog. It names the provider (Anthropic, United States), lists what is sent (PR and linked issue text, parts of the changed code, test and check results) and links to the privacy policy. If the user does not agree, the analysis does not start. The demo sends nothing, so this dialog appears only in a signed-in account.

There are no purchases or subscriptions in the app.
```

## 제출 전에 남은 확인

- Apple 지침 2.1(a): 데모 모드로 심사 계정을 대신하려면 Apple의 사전 승인이 필요합니다. 거절되면 심사용 GitHub 계정이 필요합니다.
- Apple 지침 5.1.2(i): 앱은 첫 분석·저장소 연결·자동 분석 켜기 전에 Anthropic을 밝히고 동의를 받습니다. 데모에는 이 화면이 나오지 않으니 제출할 때 동의 화면 스크린샷을 첨부하세요. 웹에서 이미 자동 분석을 켠 저장소에는 다시 묻지 않습니다.
- Apple 지침 4.8: GitHub 로그인만 제공합니다. 심사에서 다른 로그인 수단을 요구할 수 있습니다.
- 이용약관 4조 제목에 "유료 AI 분석"이 남아 있어 앱 내 구입 질문이 나올 수 있습니다.
- 중국 본토에 내려면 보안 평가와 AI 콘텐츠(AIGC) 신고가 필요합니다.
- EU에 내려면 디지털 서비스법 거래자 여부를 신고해야 합니다.
