# D4. 심사 접근과 GitHub 2FA

**UNCLEAR** `renggyu-review`의 계정 존재·용도·소유 권한·2FA·저장소 설치·샘플 상태는 확인되지 않았다. 아래는 권한이 있는 한 사람이 자기 계정으로 작동을 확인하는 절차다. GitHub 약관은 한 로그인을 여러 사람이 공유하는 것을 금지하고, 머신 계정은 머신을 실행하는 데 한정한다. 스토어 심사자 여럿에게 사용할 수 있는 GitHub 전용 데모 자격 증명으로 간주하지 않는다. [GitHub 약관 B.3](https://docs.github.com/en/site-policy/github-terms/github-terms-of-service)

## 런치부터 읽기까지

1. 전체 사용 경로를 검증할 단일 승인 사용자는 GitHub에서 자신의 계정으로만 진행한다. 이 계정이 `renggyu-review`라는 가정은 운영자가 확인한다. 전용 테스트 저장소, 앱 설치 권한, 승인된 샘플 PR과 저장 보고서를 준비하고 저장소 이름·PR 번호·기대 보고서 제목을 기록한다.
2. 제출 대상 네이티브 앱을 신선한 로그인 상태에서 시작해 **Continue with GitHub**를 탭한다. GitHub 공식 화면에서 본인 로그인 및 필요한 GitHub 인증을 완료하고 앱 액세스를 승인한다. OS가 앱 열기를 묻는 경우 DiffEvidence로 돌아간다.
3. Repository 메뉴에서 승인된 샘플 저장소를 고르고 PR을 열어 저장 보고서를 선택한다. 요구사항 행을 펼쳐 관련 파일 참조, 검사 근거와 판단 제한을 확인한다. **Workspace menu → Inbox**에서 최근 활동을, **Settings**에서 보고서 언어를 확인한다.
4. 선택 알림·삭제는 동작과 상태 확인까지 재현한다. 삭제 화면에서는 설명과 입력란을 확인한다. 최종 삭제와 실제 분석 생성은 별도 승인받은 일회용 테스트 계정/PR에서 수행한다. 리뷰 자원은 임시 보고서 만료로 사라지지 않도록 확인한다.

[로그인 표시](../../src/components/WorkspaceSignIn.tsx) · [라우팅/앱 복귀와 삭제](../../mobile/src/MobileApp.tsx) · [저장소·Inbox](../../src/components/PublicGitHubDashboard.tsx)

## GitHub 공식 인증 선택지

| 방법 | 장점 | 제약 |
|---|---|---|
| TOTP 앱 | 인증기에서 오프라인으로 이용하고 SMS 수신 상태에 의존하지 않음. GitHub 권장 기본 옵션. | 기기 또는 정상 백업 필요. QR/초기 설정 키나 코드가 심사 재사용 자격증명이 되지는 않음. |
| 보안키 또는 패스키 | 피싱 저항성. 패스키는 지원 환경에서 비밀번호와 2FA 요구를 함께 충족. | 해당 소유자용 인증 장치/키와 호환 환경 필요. 원격 심사자에게 사용자 개인 인증기를 제공할 수 없음. |
| GitHub Mobile | 개인 승인 기기에서 프롬프트 확인 가능. | 로그인된 승인 기기, 연결 및 사람 응답 필요. 비동기 스토어 심사에서 의존하기 어려움. |
| SMS | 지원 지역·번호에서 등록 가능. | 통신사·로밍·SIM 변경에 의존하고 GitHub는 TOTP·보안키 권장. |
| 복구 코드 | 기기 분실 같은 계정 복구 상황의 보호 수단. | 일회용. GitHub가 공유하지 말라고 안내한다. 스토어 콘솔·문서·메신저에 제공하지 않는다. |

[GitHub 2FA 설정](https://docs.github.com/en/authentication/securing-your-account-with-two-factor-authentication-2fa/configuring-two-factor-authentication) · [패스키](https://docs.github.com/en/authentication/authenticating-with-a-passkey/about-passkeys) · [복구 방법](https://docs.github.com/en/authentication/securing-your-account-with-two-factor-authentication-2fa/configuring-two-factor-authentication-recovery-methods)

## 스토어에 넣을 수 있는 심사 접근의 조건

- **현재 VERIFIED 소스**에는 빌드 플래그 `VITE_AGENTPROOF_STORE_REVIEW_DEMO_ENABLED`를 켰을 때 **View sample report**가 있다. 로그인이나 네트워크 요청 없이 내장 가상 보고서를 열어 요구사항 행을 펼칠 수 있다. 실제 저장소 연결·실행·계정 삭제·푸시는 제공 범위 밖이다. 제출 아카이브에서 플래그 상태는 **UNCLEAR**다. [빌드 플래그](../../mobile/src/main.tsx) · [샘플 화면](../../src/components/StoreReviewDemo.tsx)
- **현재 전체 심사 접근 NO_GO**. Apple은 활성 데모 계정이나 전체 기능 데모와 점검 자원을 요구한다. 보안·법률상 데모 계정을 줄 수 없는 경우 사전 승인된 내장 전체 기능 데모 경로가 있다. Play는 장소나 OTP 등 제약 없이 재사용 가능한 접근과 상세 지시를 요구한다. 정식 제품 내 완전한 심사 환경 또는 두 스토어가 수용한다고 확인한 정식 접근이 필요하다. 출시 대상의 일반 인증을 약화하거나 약관을 어기는 방식은 심사 접근으로 사용하지 않는다. [Apple §2.1](https://developer.apple.com/app-store/review/guidelines/#app-completeness) · [Apple 심사 정보](https://developer.apple.com/help/app-review/before-submitting-for-review/complete-review/) · [Play 로그인 상세 요건](https://support.google.com/googleplay/android-developer/answer/15748846)
- 접근이 확정되면 App Store Connect **App Review Information** 및 Play Console **App content → App access**에 정확한 단계, 저장소/PR/보고서명, 지원 연락처, 제한 사항을 입력한다. 정식 리뷰 자격 증명이 있는 경우 각 수신자가 사용할 권한과 재사용 가능 여부를 확인해 승인된 비공개 필드에만 입력한다. [Play App content](https://support.google.com/googleplay/android-developer/answer/9859455)

## 심사용 읽기 샘플 안내 초안

> Launch DiffEvidence. Tap View sample report on the welcome screen. The sample report lists four purposes of a fictional pull request, each with its verdict (source aligned, core aligned with one condition left to confirm, needs confirmation, conflicts). Tap a purpose to open its change, evidence file references and notes. The sample is read-only, uses fictional data, and appears in Korean when the device language is Korean. For the live workspace, use the separately verified App Access instructions.
