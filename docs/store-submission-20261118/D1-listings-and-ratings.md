# D1. 스토어 소개·분류·연령

정책과 입력 한도 확인일은 2026-11-18(KST)이다. 두 언어 원고를 Apple과 Google의 각 로캘에 넣는다. 제목은 30자, Apple 부제는 30자, 홍보 문구는 170자, Apple 키워드는 UTF-8 100바이트, Google 짧은 설명은 80자, 두 스토어의 상세 설명은 각각 4,000자 이하다. Google 검색어는 자연 문장에 녹인다. Apple 키워드에는 앱 이름·다른 회사 이름을 넣지 않는다. [Apple 앱 정보](https://developer.apple.com/help/app-store-connect/reference/app-information/app-information) · [Apple 버전 정보](https://developer.apple.com/help/app-store-connect/reference/app-information/platform-version-information) · [Google Play 등록정보](https://support.google.com/googleplay/android-developer/answer/9859152)

| 필드 | ko-KR | en-US |
|---|---|---|
| 양쪽 앱 이름 | DiffEvidence | DiffEvidence |
| Apple 부제 | 풀 리퀘스트 근거 보고서 | Pull request evidence |
| Apple 홍보 문구 | 변경 파일과 검사를 풀 리퀘스트의 요구사항과 대조하고, 저장된 근거 보고서를 휴대폰에서 확인하세요. | Compare changes and checks with pull request requirements, then open saved evidence reports on your phone. |
| Apple 키워드 | 변경사항,검사결과,테스트,요구사항,저장소,코드검증,코드변경 | repository,checks,tests,requirements,verification,coding,development,CI results |
| Google 짧은 설명 | 풀 리퀘스트의 변경과 검사 근거를 확인하고, 저장된 보고서를 열어보세요. | Review pull request changes and checks, and open saved evidence reports. |

## 한국어 상세 설명

DiffEvidence는 GitHub 풀 리퀘스트의 요구사항이 코드 변경과 검사 결과에서 어떻게 확인되는지 보여주는 개발자용 근거 보고서 앱입니다. AI로 작성된 변경 사항을 검토할 때, 확인된 근거와 판단이 필요한 항목을 구분해 볼 수 있습니다.

GitHub 계정으로 로그인하고 저장소를 연결하세요. 풀 리퀘스트를 선택하면 저장된 보고서를 열어 요구사항별 요약, 관련 파일, 테스트·검사 근거와 확인이 어려운 항목을 읽을 수 있습니다. 저장소 권한과 설정이 허용하면 새 보고서 생성을 요청할 수 있습니다.

보고서의 판정은 AI 모델이 자동으로 작성하며 틀릴 수 있습니다. 각 판정 옆의 파일·검사 근거를 직접 확인하고, 잘못된 판정은 보고서에서 신고할 수 있습니다.

워크스페이스 받은편지함에서 최근 보고서 활동을 확인할 수 있습니다. 알림은 선택 사항입니다. 저장소 설정에서 한국어 또는 영어 보고서를 선택할 수 있습니다. 비공개 저장소 분석에는 접근 권한과 별도 동의가 필요합니다.

## English full description

DiffEvidence is an evidence report app for GitHub pull requests. See how code changes and checks relate to a pull request's requirements, and distinguish observed evidence from findings that need further judgment when reviewing AI-generated changes.

Sign in with GitHub and connect a repository. Select a pull request to open a saved report and read requirement summaries, related files, test and check evidence, and items where the evidence is unclear. If your repository permissions and settings allow it, you can request a new report.

Verdicts are written automatically by an AI model and can be wrong. Check the file and check evidence next to each verdict, and report a wrong verdict from the report.

See recent report activity in the workspace inbox. Notifications are optional. Choose English or Korean for reports in repository settings. Private repository analysis requires repository access and separate consent.

2026-12-10 E85 점검: 판정 자동·오류 가능 문단 추가. 근거는 [보고서 문제 신고](../report-feedback.md)와 [모바일 신고 경로](../../src/app/api/mobile/report-feedback/route.ts). 기능 근거는 [워크스페이스](../../src/components/PublicGitHubDashboard.tsx), [모바일 분석 경로](../../src/app/api/mobile/dashboard-analyze/route.ts), [모바일 앱 푸시와 접근 범위](../../mobile/README.md)다. 설명의 한국어·영어는 보고서 설정을 가리킨다. 앱 전체 UI 번역을 뜻하지 않는다. 최종 빌드에서 푸시 제공이 확인되는 경우에 위 알림 문장을 사용한다.

## 분류와 연락처

| 스토어 | 입력 초안 |
|---|---|
| Apple | 기본 Developer Tools, 보조 Productivity(선택). Kids Category 미선택. |
| Google | App → Productivity. 콘솔에 별도 키워드 입력란 없이 소개에 관련 용어 사용. |
| 양쪽 | 공개 개인정보처리방침은 https://agentproof-pearl.vercel.app/privacy, Google 삭제 링크는 https://agentproof-pearl.vercel.app/account/delete. |
| 지원 | Google 지원 이메일 초안 `wjdrb3434@gmail.com`은 공개 정책에 명시된 계정이다. Apple Support URL은 별도로 승인된 사용자 지원 페이지 주소가 **UNCLEAR**다. 홈페이지나 정책 링크를 지원 URL로 제출하기 전에 실제 지원 연락처 표시 및 정책 요건을 확인한다. |

[Apple 카테고리](https://developer.apple.com/app-store/categories/) · [Apple 지원 URL 요건](https://developer.apple.com/help/app-store-connect/reference/app-information/platform-version-information) · [Google 카테고리와 태그](https://support.google.com/googleplay/android-developer/answer/9859673)

## Apple 연령 설문 초안

| 질문 | 입력 초안과 근거 |
|---|---|
| Parental Controls, Age Assurance | 각각 No. 앱 로그인은 GitHub 계정 인증이며 앱 자체 나이 검증이나 보호자 조절 기능이 소스에 확인되지 않는다. |
| Unrestricted Web Access | 잠정 No. 앱은 URL로 웹을 자유 탐색하는 기능을 제공하지 않으며, OAuth·연결된 콘텐츠 링크는 Capacitor Browser로 연다. 최종 빌드에서 앱 안에서 임의 사이트 탐색이 되는지 실기기로 확인한다. |
| User-Generated Content | 잠정 No. 선택된 저장소의 PR 자료와 결과를 권한 있는 워크스페이스에 표시하고, 공개 피드에서 광범위하게 배포하지 않는다. 외부 GitHub 댓글 및 Slack 요약은 선택적 기능이다. 최종 노출 범위가 달라지면 재판정한다. |
| Social Media, Messaging and Chat, Advertising | 각각 No 초안. 앱 내 피드·이용자 간 채팅·광고 표면이 소스에서 확인되지 않는다. Firebase SDK와 서버 광고 운영 여부는 D2에서 별도 확인한다. |
| Profanity or Crude Humor, Horror or Fear, Alcohol/Tobacco/Drugs, Mature/Suggestive, Sexual Content/Nudity, Graphic Sexual Content | 항목별 None 초안. 제출 빌드 자체에는 이 주제의 설계 콘텐츠가 없고 승인된 저장소 PR 텍스트는 사용자별로 달라진다. |
| Medical/Treatment Information, Health/Wellness Topics | 설계 콘텐츠 없음. 해당 화면의 None/No 선택. |
| Cartoon/Fantasy Violence, Realistic Violence, Prolonged/Graphic/Sadistic Violence, Guns/Other Weapons | 항목별 None 초안. |
| Gambling, Simulated Gambling, Contests, Loot Boxes | 항목별 None/No 초안. |
| Override, Korea-specific override | 운영자가 정한 연령 제한이나 등급기관 통지 **UNCLEAR**. 해당 근거가 없으면 계산된 지역별 결과 사용. Kids Age Band 및 소셜 미디어 하위 나이 질문은 해당 기능 답변에 따라 미적용. |

최종 등급은 App Store Connect에서 계산된다. [연령 정의와 한국 지역별 등급](https://developer.apple.com/help/app-store-connect/reference/app-information/age-ratings-values-and-definitions) · [연령 등급 입력](https://developer.apple.com/help/app-store-connect/manage-app-information/set-an-app-age-rating/) · [네이티브 링크 처리](../../mobile/src/MobileApp.tsx)

## Google IARC 및 타겟층 초안

| 질문군 | 입력 초안 |
|---|---|
| 설문 유형 | All other app types(비게임·비소셜 개발자 도구). 연락용 이메일은 운영자가 확인. |
| 폭력·성·노출·언어·약물·공포·차별 | 앱에 내장된 콘텐츠에는 각 항목 No 초안. 사용자가 접근 권한을 가진 GitHub PR 원문 일부가 표시될 수 있다. |
| 도박·베팅·모의 도박 | 각 No 초안. |
| 사용자 상호작용, 콘텐츠 공유/교환 | **UNCLEAR, 질문 문구별 판단.** 앱 안의 메시징·공개 피드는 No 초안. 외부 사용자 작성 콘텐츠 표시, 복사·공유 또는 GitHub·Slack으로 전송에 관한 질문에는 실제 승인된 저장소와 연동 범위를 검토해서 답한다. 질문이 제3자 자료 표시까지 포함하면 No로 일괄 입력하지 않는다. |
| 온라인 콘텐츠·사용자 작성 자료에 접근 | Yes 초안, 질문이 온라인 PR·저장 보고서 접근을 포함하는 경우. 임의 웹 탐색 또는 앱 내 공개 공유만 묻는 경우 앞 행의 구분을 따른다. |
| 정확한 위치를 다른 사용자와 공유 | No 초안. Android 소스 매니페스트에 위치 권한 없음. 배포본 확인. |
| 디지털 구매·현금성 보상·무작위 구매 | 현 모바일 화면의 내장 구매와 무작위 보상은 소스상 확인되지 않는다. 실제 판매·외부 구매 연결과 제출 대상 요금제는 **UNCLEAR**. |
| 타겟 연령/어린이 대상 | 운영자 확정 필요. 개발자 업무 도구의 제안 타겟은 18+이며 IARC 결과는 별개다. 운영자가 선택한 타겟군·마케팅을 확인 후 입력. |

[IARC 설문](https://support.google.com/googleplay/android-developer/answer/9859655) · [타겟층 및 콘텐츠](https://support.google.com/googleplay/android-developer/answer/9285070) · [Android 매니페스트](../../mobile/android/app/src/main/AndroidManifest.xml)
