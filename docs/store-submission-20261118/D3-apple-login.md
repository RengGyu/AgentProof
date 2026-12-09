# D3. Apple 4.8 GitHub 로그인 예외 근거

2026-11-18(KST) 기준 **예외 적용 요청 초안**이다. Apple 4.8은 제3자 로그인이 앱 기본 계정을 만들거나 인증하는 경우 동등한 로그인 선택지에 세 가지 조건을 요구한다. 수집하는 로그인 정보는 이름과 이메일로 제한하고, 이메일 비공개를 선택할 수 있으며, 동의 없이 앱 내 활동을 광고 목적으로 수집하지 않아야 한다. 전용 제3자 서비스 클라이언트가 그 서비스의 사용자 콘텐츠를 열기 위해 직접 로그인해야 하는 경우는 예외로 열거한다. [App Review Guidelines §4.8](https://developer.apple.com/app-store/review/guidelines/#login-services)

| 근거 | 관찰 |
|---|---|
| GitHub 의존성 | 앱은 GitHub 저장소를 연결해 PR 및 저장 보고서를 읽고 요청한다. GitHub 로그인으로 얻은 사용자 ID를 앱의 계정/작업공간 접근에 사용한다. 워크스페이스 접근은 저장소 설치와 권한을 별도로 확인한다. [모바일 인증 콜백](../../src/app/api/mobile/auth/callback/route.ts) · [저장소 API](../../src/app/api/mobile/repositories/route.ts) · [PR API](../../src/app/api/mobile/pull-requests/route.ts) |
| 예외 논리 | 일반 사용자 인증만 하는 OAuth와 달리 실제 GitHub 콘텐츠, 설치 권한 및 리포지토리 목록이 핵심 기능의 입력이다. GitHub 별도 권한 없이 다른 공급자 계정만으로 해당 자료에 접근할 수 없다. |
| 남은 불확실성 | 이 GitHub 연결이 DiffEvidence의 기본 계정 인증도 담당하며, AI 분석·저장 보고서·푸시는 앱 자체 서비스다. Apple이 이 제품을 예외의 전용 클라이언트로 판단할지는 **UNCLEAR**다. 일반 GitHub 계정에는 기업 계정이 아닌 계정도 포함될 수 있어 교육·기업 예외를 근거로 쓰지 않는다. 거절 시 제시된 요건에 맞춘 동등한 로그인과 후속 GitHub 콘텐츠 연결을 별도 제품 결정으로 다룬다. |
| 심사 접근 | 4.8의 예외 판정과 2.1 심사 접근은 각각 필요하다. 현 샘플의 범위와 정책을 지키는 전체 리뷰 경로는 [D4](D4-review-access.md) 참조. |

## App Review Notes 영문 초안

> DiffEvidence is a developer tool for GitHub pull requests. We request consideration under the specific third-party service client exception in Guideline 4.8. The live workspace requires GitHub authorization to connect the user’s repositories, verify repository access, read pull requests and their checks, and open or request evidence reports for those pull requests. A login with an unrelated account alone cannot grant access to this GitHub content. The app uses the GitHub sign-in in the browser and returns to the app after authorization.
>
> DiffEvidence uses GitHub for repository data and authentication, Vercel for hosting, Supabase for storage, Anthropic for bounded evidence analysis, and Apple Push Notification service for optional iOS notifications. The privacy policy is at https://agentproof-pearl.vercel.app/privacy. Users can start account deletion from the app or at https://agentproof-pearl.vercel.app/account/delete.

업로드하는 심사용 빌드에서 샘플 진입을 확인했다면 아래 문장을 추가한다.

> On the welcome screen, tap View sample report and expand its evidence row. This is a bundled fictional, read-only report. It illustrates the report reader without accessing a GitHub account. For the authenticated workflow, follow the separate review access instructions.

심사 접근 지침은 실제로 재현·확인한 경로가 있을 때만 붙인다. 샘플만으로 App Review 전체 기능 접근이 입증되지는 않는다. [Apple 심사에 제공할 접근 정보](https://developer.apple.com/help/app-review/before-submitting-for-review/complete-review/) · [현재 샘플 구현](../../src/components/StoreReviewDemo.tsx)
