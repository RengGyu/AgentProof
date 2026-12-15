# D2. Apple App Privacy와 Google Play Data safety

2026-11-18(KST) 기준 입력 초안이다. 앱 소스 `17fb77fe`, 공급자 공식 설명, 11월 17일 Production 영수증, 공개 [개인정보처리방침](https://agentproof-pearl.vercel.app/privacy) 및 [삭제 페이지](https://agentproof-pearl.vercel.app/account/delete)를 대조했다. 공개 URL 두 개는 11월 18일에 익명 HTTPS 요청으로 HTTP 200을 확인했다. 계정 삭제 완료, 최종 서명 배포본과 운영자 설정은 별도 확인 항목이다.

## 소스와 운영 근거

| 범위 | 관찰 |
|---|---|
| 모바일 공통 | 앱이 GitHub 브라우저 인증을 시작하고 PKCE 검증 후 일회용 코드로 백엔드 세션을 교환한다. 앱의 bearer(사용 시 갱신되는 90일 비활동 만료, 로그인 후 최대 1년)와 서버 주소는 로그인 유지를 위해 기기 보안 저장소(Android Keystore AES-GCM, iOS 키체인)에 저장되고 로그아웃·계정 삭제·만료 확인 시 지워진다. 기기 밖으로 전송되는 새 데이터는 없다. 앱에서 이메일·이름을 별도 입력받는 흐름은 확인되지 않았다. 모바일 GitHub 콜백은 GitHub 응답의 숫자 ID를 사용한다. [인증 UI](../../mobile/src/MobileApp.tsx) · [모바일 콜백](../../src/app/api/mobile/auth/callback/route.ts) · [세션](../../src/lib/mobile-auth.ts) |
| iOS SDK | 의존성에 Capacitor App/Browser/Push, React가 있고 네이티브 푸시는 APNs다. 소스 Pod 잠금과 프로젝트에서 iOS Firebase/광고 SDK는 확인되지 않았다. 최종 아카이브의 합산 privacy manifest, Required Reason API, 연결 프레임워크 및 앱 내 웹 표면을 대조한다. [패키지](../../mobile/package.json) · [Pod 잠금](../../mobile/ios/App/Podfile.lock) · [APNs 권한](../../mobile/ios/App/App/App.entitlements) · [Apple Privacy Manifest](https://developer.apple.com/documentation/bundleresources/privacy-manifest-files) |
| Android SDK | Android 코드에는 알림·인터넷 권한과 FCM 경로가 있다. Google Services 플러그인은 배포 루트의 설정 파일이 있을 때 적용된다. SDK 자동 수집 여부는 앱 알림 토글과 별개로 최종 AAB의 merged manifest, dependencies, Firebase auto-init 및 데이터 수집 설정으로 확인한다. [Android manifest](../../mobile/android/app/src/main/AndroidManifest.xml) · [Gradle](../../mobile/android/app/build.gradle) · [Firebase 데이터 가이드](https://firebase.google.com/docs/android/play-data-disclosure) |
| 백엔드 | Vercel은 HTTPS 호스팅, Supabase는 계정·보고서·운영 기록 저장, GitHub는 인증·저장소 연결·PR 근거, Anthropic(Claude API)은 제한된 PR·코드·검사 자료 분석·작성을 담당한다(2026-12 E85에서 OpenAI에서 변경). APNs/FCM에는 푸시 대상 토큰, 일반 안내와 불투명한 ID를 사용한다. 사용자가 켠 GitHub 댓글·Slack 요약도 외부 전송에 해당할 수 있다. [정책 원문](../../src/components/PrivacyPolicy.tsx) · [Claude 요청 경로](../../src/lib/anthropic-purpose-wire.ts) · [GitHub 근거](../../src/lib/github.ts) · [Slack](../../src/lib/slack.ts) · [서버 푸시](../../src/lib/mobile-push.ts) |
| 다른 AI 공급자 (2026-12-10 점검) | 코드에는 Google Gemini(리뷰 탐색)·OpenAI(옛 의미 보강·하이브리드 계획·운영자 검증·GPT 목적 경로)·DeepSeek(실험 라우트, 가상 자료만) 호출 경로가 남아 있다. 각각 해당 키와 스위치가 있을 때만 돈다. 특히 큐가 꺼진 GitHub webhook 동기 경로는 `GEMINI_API_KEY`·`AI_GATEWAY_API_KEY`(또는 `OPENAI_API_KEY`+`OPENAI_MODEL`)만 있으면 PR 자료를 Google/OpenAI로 보낸다. 정책은 Anthropic만 적으므로 운영 환경에서 이 키들을 지워야 정책과 맞는다. [운영 준비 점검 B절](../e85-ops-readiness.md) |
| 보고서 문제 신고 (2026-12-04 추가) | 사용자가 보낸 신고는 계정 삭제 때 함께 삭제한다. 보고서만 삭제하거나 만료되면 신고는 남는다. 메모는 자유 입력이라 사용자가 개인정보나 코드를 적을 가능성이 있다. 화면에 적지 말라는 안내가 있고 알려진 형식의 비밀값을 저장 전에 가린다. [신고 읽기](../report-feedback.md) · [정책 원문](../../src/components/PrivacyPolicy.tsx) |
| 보관과 삭제 | 정책상 저장 보고서는 보고서·계정 삭제까지, 기존 만료형 보고서는 지정 만료일, 임시 보고서는 기본 24시간, 삭제 확인 해시는 24시간이다. 일부 보관 기간은 예약·기회적 정리의 기준이다. Anthropic 문서상 사용 모델의 대화 내용은 기본 비보관이지만, 정책 위반 표시 시 최대 2년 보관과 구조화 출력 스키마 24시간 캐시가 있어 공급자 무보관으로 처리하지 않는다. [권한·삭제 저장소](../../src/lib/personal-deletion-store.ts) · [공개 정책](https://agentproof-pearl.vercel.app/privacy) · [Anthropic API 데이터 보관](https://platform.claude.com/docs/en/manage-claude/api-and-data-retention) |

## Apple App Privacy

첫 질문인 앱과 파트너의 데이터 수집 여부는 **Yes** 초안. 활성 계정에 연계하거나 보관 가능한 전송이 있으므로, 아래 확인된 행은 Linked to User = **Yes**, Purpose = **App Functionality**를 기본으로 둔다. 각 행의 Tracking은 **No 초안**이며, 타 서비스 이용 데이터와의 광고용 결합이나 데이터 브로커 제공이 실제로 없는지 운영자가 확인한다. 기술 장애 대응·쿼터 관리만으로 Analytics를 자동 선택하지 않는다. 효과 측정이나 행태 분석이 실제로 있다면 관련 행의 용도에 Analytics도 추가한다. [Apple 유형·연계·추적 정의](https://developer.apple.com/app-store/app-privacy-details/) · [App Privacy 입력](https://developer.apple.com/help/app-store-connect/manage-app-information/manage-app-privacy)

| 신고 질문·타입 | 체크 초안 | 근거 |
|---|---|---|
| Identifiers → User ID | Yes | GitHub 숫자 ID에 연계한 tenant/member ID와 세션. [계정 저장소](../../src/lib/tenant-accounts.ts) · [모바일 콜백](../../src/app/api/mobile/auth/callback/route.ts) |
| Identifiers → Device ID | Yes, 알림 제공 빌드 | 로컬 무작위 설치 ID와 서버의 암호화된 APNs 토큰/세션 연결. [기기 등록](../../mobile/src/push.ts) · [푸시 저장소](../../supabase/migrations/202610180001_mobile_push.sql) |
| User Content → Other User Content | Yes | 승인된 PR 목적, 선택된 작성 코드, 문서·검사 텍스트, 저장 보고서의 선택 요약·파일 참조. [분석 엔드포인트](../../src/app/api/mobile/dashboard-analyze/route.ts) · [GitHub 근거](../../src/lib/github.ts) |
| User Content → Other User Content (보고서 문제 신고, 2026-12-04 추가) | Yes, 신고 기능 포함 빌드 | 보고서 ID, 행 ID, 표시 판정, 선택 항목, 메모(선택, 500자), 시각을 계정에 연결해 저장한다. 소스 코드·PR 본문은 복사하지 않는다. Linked = Yes, Tracking = No 초안. 오류 확인과 개선에 쓰므로 용도는 App Functionality에 더해 Analytics도 선택하는 초안이다. Customer Support 타입으로 볼지는 운영자가 확정한다. [저장 구조](../../supabase/migrations/202612040001_report_feedback.sql) · [API](../../src/lib/workspace-server/report-feedback.ts) |
| Usage Data → Product Interaction / Other Usage Data | Yes 초안, 질문 분류별 | 연결·보고서 실행·내부 감사·쿼터 및 설정 변경 등 기록된다. 상호작용 이벤트는 Product Interaction, 별도 사용량 지표를 처리한다면 Other Usage Data도 선택. [감사](../../src/lib/audit-log.ts) · [쿼터](../../src/lib/usage-quota.ts) · [설정 API](../../src/app/api/mobile/repository-settings/route.ts) |
| Diagnostics → Other Diagnostic Data | Yes | 작업 오류, 서비스 요청·오류 로그, 알림 전달 상태. [공개 정책](https://agentproof-pearl.vercel.app/privacy) · [푸시 저장소](../../supabase/migrations/202610180001_mobile_push.sql) |
| Diagnostics → Crash Data / Performance Data | **UNCLEAR** | 최종 SDK, Vercel 호스팅 기록·모니터링 설정 확인. 서버 오류 로그만으로 네이티브 crash 또는 체감 성능 측정을 확정할 수 없다. |
| User Content → Customer Support / Contact Info → Email Address, Name | **조건부** | 이메일로 직접 보낸 지원·삭제 메시지는 처리한다. 앱이 메일 작성 또는 구조화된 지원 채널을 제공하고 수집하는 경우 실제 범위와 Apple 선택적 신고 예외의 모든 요건을 확인한다. 이메일 주소·서명이 들어가는 경우 별도 타입 확인. 로그인 코드에는 이메일/이름 수집 근거 없음. [공개 정책](https://agentproof-pearl.vercel.app/privacy) |
| Other Data Types | **UNCLEAR** | 접속 IP, UA, 구독 상태, repository/permission 메타데이터 및 기타 속성 중 위 유형으로 분류되지 않는 실제 보관 데이터를 조사. IP가 위치 추정에 사용된다면 해당 Location 타입도 확인. |
| Purchases / Payment Info / Other Financial Info | **UNCLEAR** | 계정의 결제·플랜 관련 소스가 있으므로 실제 운영·모바일 접근·제공 업체에 따라 선택. 소스의 서버 비용 회계는 결제 카드 정보의 증거가 아니다. [구독 로직](../../src/lib/billing-beta.ts) |
| Photos/Videos/Audio, Contacts, Location, Sensitive Info, Health/Fitness, Browsing/Search History, Advertising Data, 환경·신체 데이터 | 확인된 앱 수집 경로 없음. | 최종 SDK·로그·연동과 제출된 제품 범위를 확인해 각 미사용 유형을 미선택한다. 승인 저장소의 자유 텍스트 자체에 개인 정보가 들어갈 가능성은 별도 확인. |

**Apple 5.1.2(i) 확인 필요.** Apple은 개인 데이터의 제3자 전송에 제3자 AI가 포함될 경우 전송 전에 접근 가능한 공개 설명과 명시적 허락을 요구한다. 정책은 Anthropic을 명시하며 비공개 저장소 연결 UI는 모델 제공자로의 제한 자료 전송 안내와 별도 체크를 제공한다. 공개 PR 요청 및 자동 분석의 허락 흐름, UI에서 수신자 확인 가능 여부, PR 작성자 등 제3자의 개인 데이터가 실제 모델 요청에 포함되는지와 허용 근거는 **UNCLEAR**다. 영수증과 정책 링크만으로 충족 판정할 수 없다. [분석 동의 UI](../../src/components/PublicGitHubDashboard.tsx) · [Apple §5.1.2](https://developer.apple.com/app-store/review/guidelines/#privacy) · [Apple 계정 삭제](https://developer.apple.com/support/offering-account-deletion-in-your-app/)

## Google Play Data safety

| 콘솔 질문 | 입력 초안 |
|---|---|
| 앱이 신고 대상 데이터를 수집 또는 공유하는가? | **Yes**. 인증·저장소·보고서·운영·기기 식별 정보를 처리한다. 앱에서 제어하는 웹뷰와 SDK 수집, 앱 사용에 연결되는 서버의 제3자 전송도 범위 확인. |
| 전송 중 모든 사용자 데이터를 암호화하는가? | **Yes 후보, UNCLEAR 최종**. 앱의 API·OAuth 경로는 HTTPS이며 공개 엔드포인트도 HTTPS다. 최종 AAB의 모든 SDK, 외부 링크·전송, 구성 및 cleartext 사용 여부를 확인한 뒤 Yes를 확정한다. |
| 사용 가능한 계정 생성 방법은 무엇인가? | OAuth 또는 제공업체 계정에 해당하는 옵션 선택. 최초 GitHub 로그인으로 앱 계정/워크스페이스를 생성하는 흐름이 존재. [계정 생성](../../src/lib/tenant-accounts.ts) |
| 앱 안·밖에서 계정과 관련 데이터 삭제 요청이 가능한가? | **Yes 초안**. 앱에서 Delete account, 웹에서 `https://agentproof-pearl.vercel.app/account/delete`. 같은 GitHub 계정으로 로그인 후 DELETE를 입력하며 정책상 30일 내 처리. 공유 작업공간은 공개 정책의 이메일로 개인 정보 삭제 요청. 재현 가능한 실계정 완료와 운영 요청 처리 절차는 **UNCLEAR**. [앱 삭제](../../mobile/src/MobileApp.tsx) · [서버 삭제](../../src/app/api/mobile/account/deletion/route.ts) · [Google 삭제 요건](https://support.google.com/googleplay/android-developer/answer/13327111) |
| 계정은 유지한 채 일부 또는 전체 데이터만 삭제할 수 있는가? | 일반 보고서 API에는 DELETE가 있으나 모바일에서 실제 사용자에게 제공되는 범위 및 이메일 부분 삭제 처리 약속은 **UNCLEAR**. [보고서 DELETE 핸들러](../../src/app/api/reports/%5Bid%5D/route.ts) 계정 삭제 기능의 존재와 별개로 판단 후 근거 있는 답을 입력. |
| 보안/외부 검증 또는 특수 인증 표시? | **UNCLEAR**. 실제 독립 검증이나 자격 확인 후에만 표시. |

아래 수집 행의 Ephemeral processing은 모두 **No 초안**이다. 수집이 일시적이라고 하려면 요청 처리 중 메모리에만 보유됨을 모든 관련 전송에서 입증해야 한다. Required/Optional은 모든 사용자·지역·배포본에서 수집을 완전히 피할 수 있는지 기준으로 판단한다. [Google Data safety 질문·정의·예외](https://support.google.com/googleplay/android-developer/answer/10787469)

| 선택 타입 | Collected · Required/Optional 초안 | Purpose 초안 |
|---|---|---|
| Personal info → User IDs | Yes · Required, 라이브 워크스페이스 | Account management, App functionality, Fraud prevention/security/compliance |
| App activity → Other user-generated content | Yes · 분석만 묻는 경우 선택적. 연결 후 표시·처리까지 포함한 실빌드에서 확인 | App functionality |
| App activity → Other user-generated content (보고서 문제 신고, 2026-12-04 추가) | Yes · Optional. 사용자가 신고를 보낼 때만 수집하며 메모는 선택 | App functionality, Analytics 초안(오류 확인과 개선). 저장은 Supabase이며 공유 여부는 아래 행별 판단을 따른다. |
| Files and docs | 선택한 소스·문서 일부의 수집이 적용되면 Yes · 저장소 이용에서 수집을 피할 수 있는지 확인 | App functionality |
| App activity → App interactions / Other actions | Yes · 필수 워크스페이스 동작의 기록은 Required | Account management, App functionality, Fraud prevention/security/compliance. 행태 평가를 실제 하는 경우 Analytics 추가. |
| App info and performance → Diagnostics | Yes · 정상 기능에 동반되는 오류/요청 기록은 Required 초안 | App functionality, Fraud prevention/security/compliance(보안 로그). 서비스 성능 분석에 사용하는 범위에서 Analytics 추가. |
| App info and performance → Crash logs / Other app performance data | **UNCLEAR**. Firebase 전달 지표, Crashlytics, 최종 SDK 및 실제 서버 성능 텔레메트리 확인 | 실제 목적 기준 |
| Device or other IDs | Yes · 앱의 push 토큰 등록은 선택적. FCM/Firebase Installations의 FID가 opt-in 전·알림 미허용 상태에도 전송되면 Required | App functionality |
| Personal info → Email address / Name 또는 Messages → Emails | **조건부**. 자발적 이메일 문의, GitHub OAuth와 결제/지원 경로에서 실제로 앱 범위에서 얻는 항목을 조사. 앱의 GitHub 숫자 ID 조회만으로 포함시키지 않는다. | Developer communications 또는 Account management/App functionality 중 실제 용도 |
| Financial info → Purchase history / User payment info / Other financial info | **UNCLEAR**. 실제 결제 기능과 사업자 데이터 흐름 확인 | 실제 목적 기준 |
| 위치, 건강, 개인정보의 다른 항목, 사진·동영상·오디오, 연락처, 웹 탐색, 광고 등 | 확인된 수집 경로 없음. SDK, 로그 및 배포 판단에 따라 확정. | 해당 개별 타입 기준 |

**Shared 판단을 행별로 확정한다.** Vercel·Supabase·Anthropic·푸시 전송이 운영자 지시에 따라 처리하는 서비스 제공자 예외에 해당하려면 실제 계약과 구성, 독자적 이용 여부를 확인한다. Anthropic의 학습 제외 설명은 서비스 제공자 예외 전체의 증거가 아니다. GitHub 인증은 사용자가 직접 수행하는 OAuth인 반면, 앱이 GitHub로 게시하는 댓글 및 Slack 요약은 별도 전송이다. 사용자의 구체적 실행과 합리적으로 예상 가능한 전송 예외가 해당하는지 각각 확인하고, 예외가 증명되지 않으면 실제 전달된 타입에 Shared를 선택한다. 아래 후보를 실제 수신자별로 확인한다. [Google 공유·서비스 제공자 정의](https://support.google.com/googleplay/android-developer/answer/10787469) · [실제 처리업체 공시](https://agentproof-pearl.vercel.app/privacy)

| 타입 | Shared 질문의 입력 조건 |
|---|---|
| User IDs | GitHub·가동 중인 외부 서비스에 실제로 전달되는 앱 사용자 식별자가 있는지 확인. 자체 DB 저장에만 또는 입증된 서비스 제공자에만 보내면 No. 그 외 공유가 있으면 Yes. |
| Other user-generated content / Files and docs | Anthropic과 GitHub 댓글, Slack의 실제 전송 데이터 및 각 예외를 검토. 해당 타입이 예외 밖으로 전송되면 Yes, 나머지는 No. |
| App interactions / Other actions / Diagnostics | 요청 로그와 통합 모니터링이 운영자용 처리 범위에 머물면 No, 제3자의 별도 목적 이용 등 예외 밖 전송이 있으면 Yes. |
| Device or other IDs | FCM/Firebase SDK와 push 대상 ID 전달의 실제 용도·약관을 확인. 서비스 제공자 예외에만 해당하면 No, 예외 밖 사용이 있으면 Yes. |
| 수집을 확정하지 않은 지원/결제/기타 타입 | 해당 타입 사용을 확인한 뒤 위와 같은 수신자·예외 기준으로 각각 입력. |

## 운영자 확정 입력

- AAB/아카이브의 정확한 SDK 목록, iOS 통합 manifest 및 SDK 서명, Android Firebase FID/auto-init/BigQuery/Analytics/Crashlytics, 네트워크 전송 구성.
- Vercel 로그 필드와 보존, IP로 위치를 추정하는지, Analytics·광고·데이터 판매·브로커/타사 결합 여부, 진단 플래그 및 실제 모니터링.
- 처리자별 계약·지역·보관·재사용과 Slack/GitHub 전송 의도 표시, Anthropic 요청에 포함되는 개인 정보와 전송 전 명시적 허락, 구독·문의 처리 범위.
- 제출 계정과 같은 경로의 삭제 요청·완료 및 공유 작업공간의 이메일 처리, 부분 삭제 가능 범위. 정책의 30일 약속과 공급자 사본 조건을 일치시킨다.
