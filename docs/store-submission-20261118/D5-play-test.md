# D5. Google Play 비공개 테스트

2026-11-18(KST) 현재 2023-11-13 이후 생성한 해당 개인 계정은 12명 이상이 연속 14일 opt-in한 closed test를 완료해야 Production access를 신청할 수 있다. 계정 종류·개설일·대시보드 상태는 **UNCLEAR**다. 테스트 기간 충족 후에도 Google의 신청 심사가 남는다. [Google 새 개인 계정 테스트 요건](https://support.google.com/googleplay/android-developer/answer/14151465) · [비공개 테스트 설정](https://support.google.com/googleplay/android-developer/answer/9845334)

## 모집 문구

### 한국어

> Android에서 GitHub 풀 리퀘스트 근거 보고서 앱 DiffEvidence를 테스트할 분을 모집합니다. 초대에 쓸 Google Play 계정 이메일을 [비공개 답장 채널]로 알려 주세요. 초대 후 Play에서 테스트에 참여하고 앱을 설치해 주세요. 14일 동안 참여 상태를 유지하면서 저장된 예시 보고서, 로그인 후 저장소와 보고서 보기, 선택적 알림 중 안내받은 항목을 써 보고 불편했던 점을 비공개로 알려 주세요. 연결이 필요한 경우 본인에게 권한이 있는 테스트 저장소만 사용해 주세요. 개인정보, 토큰, 회사 저장소 자료가 담긴 화면은 보내지 말아 주세요. 테스트 시작일은 [날짜 및 시간대]입니다.

### English

> We’re recruiting Android testers for DiffEvidence, a GitHub pull request evidence report app. Send the email address of the Google account you use for Play to [private reply channel] so we can invite you. After the invitation, opt in through Google Play and install the app. Stay opted in for 14 days, try the assigned tasks such as opening a sample report, signing in to view a repository and report, or testing optional notifications, and send feedback privately. If you connect a repository, use a test repository you’re authorized to access. Please keep personal information, tokens and company repository content out of screenshots. The test starts on [date and time zone].

## 테스터에게 보내는 시작 안내

**한국어.** 초대받은 Google 계정으로 Android의 [참여 링크]를 열고 **테스터 되기**를 선택한 뒤 [설치 링크]에서 설치하세요. 종료 확인을 받을 때까지 참여 취소나 참여 Google 계정 변경을 피해주세요. 1일차는 앱 켜기·샘플 또는 승인된 보고서 열기, 중간에는 탐색과 오류 복귀, 마지막에는 다시 열기와 피드백을 부탁드립니다. 로그인·알림 경로는 안내받은 계정과 저장소 범위 안에서만 테스트합니다. 문제가 있으면 [비공개 피드백 채널]에 기기/Android 버전, 앱 버전, 발생 날짜, 재현 순서, 예상·실제 결과를 적어 주세요.

**English.** On Android, open [opt-in link] with the invited Google account, select **Become a tester**, then install from [install link]. Keep the same opted-in account until we confirm the test is complete. On day 1, launch the app and open a sample or approved saved report. During the test, try navigating between screens and recovering from common errors. Near the end, reopen the app and share feedback. Test sign-in and notifications only with your assigned account and repository. Report issues via [private feedback channel] with your device, Android version, app version, date, steps, and expected and actual behavior.

예시 보고서 버튼이 해당 빌드에서 꺼져 있으면 테스터 안내에서 샘플 단계를 승인된 저장 보고서 경로로 바꾼다.

## 14일 운영표

| 시점 | 운영자 및 테스터 |
|---|---|
| 시작 전 | 계정 요건과 배포 국가 확인. Closed track과 심사 접근 준비, 승인된 AAB 사용. 15–18명 모집 목표로 여유 확보. 실제 이메일은 동의 후 비공개로 관리하고 Play 초대 링크 및 피드백 경로를 확인한다. 회사나 운영 저장소를 쓰지 않는다. |
| Day 0 | 초대·opt-in·설치 확인. 콘솔의 안정적인 12명 이상 연속 참여 시작 시각을 KST로 기록한다. 초대/등록과 opt-in을 혼동하지 않는다. |
| Day 1–3 | 기기별 설치, 시작, 로그인과 앱 복귀, 저장소·PR·보고서 열기. 샘플 모드는 별도로 확인. |
| Day 4–7 | 요구사항 펼치기, 보고서 다시 열기, 언어·설정, 선택 알림 또는 접근 오류 복구. 주중 비공개 피드백으로 실사용 근거 확보. |
| Day 8–11 | 승인된 수정이 있는 경우 같은 closed track의 새 빌드를 검증하고 참여 상태 확인. 결함별 재현·수정 버전·재검증 결과를 기록한다. |
| Day 12–14+ | 회귀 및 최종 경험 확인. 콘솔에서 같은 12명 이상이 실제로 연속 14일을 충족할 때까지 유지. 일부 탈퇴로 기준 미달이면 조건을 충족하는 12명 기준으로 종료를 다시 잡는다. |
| 조건 충족 후 | Dashboard에 Apply for production이 나타나는지 확인. 모집 방법, 실제 참여, 받은 피드백, 수정 내용, 타겟 사용자와 출시 준비의 관측 근거를 신청서에 사용한다. |

운영 기록 양식은 날짜(KST), 콘솔 참여 수, 버전 코드, 수행 기능, 결함·수정·재검증, 콘솔 판단으로 구성한다. 테스트 횟수와 피드백은 실제 관찰값만 기록한다.
