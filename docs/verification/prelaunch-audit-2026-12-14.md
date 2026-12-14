# 출시 전 보안·준비 점검 (2026-12-14)

대상: 운영 브랜치와 같은 커밋 `7e70384` (`claude/e98-code-pane-compact`).
코드는 고치지 않았습니다. 유료 API 호출, 배포, 운영 DB 쓰기는 하지 않았습니다.
운영 Supabase는 읽기만 했습니다(보안 점검 결과 1회, SELECT 1회).

## 1. 한 줄 결론

핵심 보안 설계(로그인, 세션, 웹훅 서명, 보고서 테넌트 분리, RLS)는 튼튼합니다.
다만 지금 상태로는 출시하면 안 됩니다. 1월 1일에 유료 분석이 모두 멈추고, 방침에 적힌 AI 업체와 실제 운영 설정이 어긋날 수 있으며, 심사용 로그인이 준비되지 않았습니다.

## 2. 문제 목록

| 심각도 | 문제 | 위치 |
|---|---|---|
| 출시 차단 | 예산 단가 설정이 1/1 0시(KST)에 만료 | 운영 DB 예산 설정 |
| 출시 차단 | 방침은 Anthropic만, 운영엔 OpenAI·Google 키 기록 | PrivacyPolicy.tsx:27 |
| 출시 차단 | Play 심사용 GitHub 계정·샘플 PR 미정 | D8-play-closed-test-e85.md |
| 높음 | 사용자별 요청 제한 없음, 한 명이 월 예산 소진 가능 | analyze.ts:269 |
| 높음 | Next.js 15.5.19, 알려진 치명·높음 취약점 | package.json |
| 높음 | 운영 토큰이 Notion 페이지에 평문 | Notion "메모" |
| 중간 | 실험 화면이 모든 로그인 사용자에게 열림 | writer-comparison.ts:31 |
| 중간 | anon이 security definer 함수 실행 가능 | 202607120002:104 |
| 중간 | CSP·프레임 차단 헤더 없음 | next.config.ts:11 |
| 중간 | 오류 화면·모니터링 없음 | src/app (error.tsx 없음) |
| 중간 | 이용약관 페이지 없음 | src/app (/terms 없음) |
| 중간 | 테스트용 생성 시간 표시가 화면에 남음 | RepositoryCommitBrowser.tsx:20 |
| 중간 | 비로그인 댓글 API가 사용자 GitHub 토큰을 받음 | github/comment/route.ts:33 |
| 낮음 | 계정 삭제의 임시 진단 코드 남음 | personal-account-deletion.ts:48 |
| 낮음 | 일부 토큰 비교가 상수 시간이 아님 | llm/verify/route.ts:31 |
| 낮음 | 웹훅 중복 방지 키가 서명 밖 헤더에 의존 | github/webhook/route.ts:530 |
| 낮음 | 보고서 DELETE에 CSRF 검사 없음 | reports/[id]/route.ts:40 |
| 낮음 | 저장소 마이그레이션으로 운영 스키마 재현 불가 | supabase/migrations |
| 낮음 | 테스트 9개가 macOS 경로에 묶임 | v3-final-lab.test.ts:41 |

## 3. 문제별 설명

### [출시 차단] 예산 단가 설정이 1월 1일에 만료

- 쉬운 설명: 유료 AI 분석은 DB에 적힌 "단가표"가 유효할 때만 돕니다. 이 단가표의 유효기간이 2026-12-31 15:00 UTC(한국 1월 1일 0시)에 끝납니다. 그 뒤로는 웹·모바일·웹훅의 모든 분석이 공급자 호출 전에 멈춥니다. Play 비공개 테스트는 최소 14일이 필요해서 정식 출시는 이 날짜 뒤가 됩니다.
- 근거:
  - 운영 DB 읽기 결과: `agentproof_paid_budget_settings.config->>'validUntil'` = `2026-12-31T15:00:00Z`, `paused=false`. Haiku·Sonnet·DeepSeek 단가 키는 모두 있습니다.
  - 만료 시 거절: `paid-budget.ts:88`(`validUntil<=now`이면 `budget_unconfigured`), 마이그레이션 `202609220001_paid_analysis_budget.sql:86`.
- 고치는 방법 제안: 공식 가격표를 다시 확인하고 `validUntil`을 늘립니다. 만료 7일 전 알림을 두면 같은 일을 막을 수 있습니다. (모델 설정과 판정 규칙은 건드리지 않는 운영 데이터 갱신입니다.)

### [출시 차단] 개인정보처리방침과 실제 AI 처리업체가 어긋날 수 있음

- 쉬운 설명: 방침은 "AI 분석·작성은 Anthropic(Claude)"이라고만 씁니다. 그런데 코드에는 OpenAI·Google Gemini로 PR 자료를 보내는 경로가 남아 있고, 키가 있으면 조용히 켜집니다. 운영 환경변수 목록에 그 키들이 있다는 기록이 있습니다. 방침과 실제가 다르면 Play 정책 위반으로 앱이 내려갈 수 있습니다.
- 근거:
  - 방침: `PrivacyPolicy.tsx:27`(Anthropic만 명시).
  - 경로: `workspace-server/analyze.ts:142-144`(OpenAI 키·모델, 탐색 공급자 선택), `gemini-navigation.ts:59`(Gemini 키).
  - 운영 기록: `docs/deployment-smoke.md:229-230`에 `AI_GATEWAY_API_KEY`, `OPENAI_API_KEY`, `OPENAI_MODEL`이 운영 env 이름 목록에 있다고 적혀 있습니다.
  - 같은 결론의 이전 점검: `docs/e85-ops-readiness.md` B절.
  - 이번 점검에서 Vercel 환경변수 조회는 권한 거부로 못 했습니다. 현재 값이 그대로인지는 **추정**입니다.
- 고치는 방법 제안: 운영에서 `GEMINI_API_KEY`, `AI_GATEWAY_API_KEY`, `OPENAI_API_KEY`, `OPENAI_MODEL`, `AGENTPROOF_NAVIGATION_PROVIDER`를 비웁니다. 그리고 `AGENTPROOF_ANALYSIS_JOB_QUEUE_ENABLED=true`로 웹훅을 큐로 보냅니다. 장기적으로는 쓰지 않는 공급자 코드를 빼서 키가 실수로 남아도 전송되지 않게 합니다.

### [출시 차단] Play 심사용 로그인 준비 안 됨

- 쉬운 설명: 앱은 GitHub 로그인이 있어야 쓸 수 있습니다. Play 심사자에게 쓸 수 있는 계정과 볼 수 있는 샘플을 줘야 하는데, 아직 정해지지 않았습니다.
- 근거: `docs/store-submission-20261118/D8-play-closed-test-e85.md` 4절("심사용 GitHub 계정: 존재·2FA·설치 미확인", "공개 샘플 저장소·PR 없음"), `D4-review-access.md:3`.
- 고치는 방법 제안: 심사용 GitHub 계정을 만들고 2FA를 Play 요건에 맞춥니다. 공개 샘플 저장소와 PR 2~3개에 보고서를 미리 저장해 둡니다. App access 항목에 경로를 적습니다.

### [높음] 사용자별 요청 제한 없음

- 쉬운 설명: 로그인한 사람은 공개 PR 주소를 원하는 만큼 분석시킬 수 있습니다. 비용 상한은 서비스 전체의 월 한도(새 분석 30,000원, 절대 50,000원)뿐입니다. GitHub 계정은 공짜로 만들 수 있어서, 한 사람이 그 달 예산을 다 쓰면 모든 사용자의 분석이 멈춥니다.
- 근거:
  - 중복 방지 키가 요청 헤더·본문으로 정해져 쉽게 바뀝니다: `workspace-server/analyze.ts:269-270`.
  - 한도는 전역 하나: `202609220001_paid_analysis_budget.sql:52`(전체 잠금), `:115-121`(30,000원/50,000원).
  - 사용량 한도(`reserveUsageQuota`)는 웹훅에서만 부릅니다: `github/webhook/route.ts:599`. 대시보드·모바일·`/api/analyze`에는 없습니다.
  - Vercel 방화벽 꺼짐 기록: `docs/deployment-smoke.md:215-226`.
- 고치는 방법 제안: 계정(테넌트)별 하루·한 달 분석 횟수 제한을 서버에 둡니다. 같은 PR·같은 head SHA 재분석은 일정 시간 막습니다. Vercel 방화벽에 `/api/*/analyze` 요청 속도 규칙을 추가합니다.

### [높음] Next.js 취약점

- 쉬운 설명: 설치된 Next.js 15.5.19에 알려진 취약점이 여러 개 있습니다. 앱은 `next/image`와 Server Actions를 쓰지 않아 상당수는 해당되지 않을 수 있지만, 캐시 오염·내부 정보 노출 항목은 판단이 어렵습니다. 같은 15.5 줄의 패치 판(15.5.29 이상)으로 올리는 것이 가장 싼 해결입니다.
- 근거: `pnpm audit` 결과 58건(치명 4, 높음 30, 중간 23, 낮음 1). 실행 경로에 들어가는 것은 `next`(15.5.29 미만 대상 다수, 예: GHSA-mcj8-r9mp-w47p, GHSA-955p-x3mx-jcvp, GHSA-2464-fhr4-w9xw), `next>sharp`, `@google/genai>ws`입니다. 나머지(eslint, vitest, vite 경로)는 개발용입니다. `next/image`·`use server` 사용처는 `src`에서 찾지 못했습니다.
- 고치는 방법 제안: `next`와 `eslint-config-next`를 15.5.29 이상으로 올리고 전체 테스트·빌드를 다시 돌립니다. Gemini 경로를 빼면 `@google/genai`와 `ws`도 사라집니다.

### [높음] 운영 토큰이 Notion에 평문

- 쉬운 설명: 연결된 Notion 워크스페이스의 "메모" 페이지에 `AGENTPROOF_OPS_TOKEN` 값과 APNs 관련 값으로 보이는 문자열이 그대로 적혀 있습니다. 이 토큰은 운영자 전용 API(작업 실행, 테넌트 삭제 등)를 엽니다. 값은 이 보고서에 적지 않았습니다.
- 근거: Notion 검색 결과의 "메모" 페이지 미리보기. 운영자 API 보호: `ops-auth.ts:10-33`, 사용처 예: `ops/tenants/deletion/route.ts`.
- 고치는 방법 제안: 토큰을 새로 바꾸고(Vercel env), Notion에서 지웁니다. 비밀값은 비밀번호 관리자에만 둡니다.

### [중간] 실험 화면이 모든 로그인 사용자에게 열림

- 쉬운 설명: `/experiments/writer`는 DeepSeek를 부르는 실험 화면입니다. 개인 계정 사용자는 모두 자기 테넌트의 owner라서 누구나 실행할 수 있습니다. 보내는 자료는 고정된 가상 자료뿐이지만, 운영 DB에 DeepSeek 단가가 있어 실제 비용이 공용 예산에서 나갑니다.
- 근거: 권한 검사 `writer-comparison.ts:31-35` + `tenant-admin-access.ts:58-61`(owner면 통과), 키 `writer-comparison.ts:84`, 호출 `scripts/purpose-writer-comparison.ts:73`, 빌드 산출물에 `/experiments/writer` 포함(`next build` 결과). 운영 DB 단가표에 DeepSeek 키 있음.
- 고치는 방법 제안: 출시 빌드에서 페이지와 API를 빼거나, 운영자 토큰이 있을 때만 열리게 합니다. 운영 env에서 `DEEPSEEK_API_KEY`를 비웁니다.

### [중간] 익명 역할이 security definer 함수를 실행할 수 있음

- 쉬운 설명: 설치 연결 승인 함수 하나가 Supabase 공개 API(`/rest/v1/rpc/...`)로 로그인 없이 불릴 수 있습니다. 실제로 악용하려면 브라우저 토큰 해시를 알아야 해서 당장 위험은 낮습니다. 하지만 한 줄로 막을 수 있습니다.
- 근거: 운영 Supabase 보안 점검 `anon_security_definer_function_executable`, `authenticated_security_definer_function_executable` (함수 `agentproof_activate_github_installation_claim`). 저장소의 권한 회수는 `public`에서만 합니다: `202607120002_github_installation_claims.sql:104`. 다른 함수들은 `anon, authenticated`까지 회수합니다.
- 고치는 방법 제안(DB 스키마 고정이라 제안만): `revoke execute ... from anon, authenticated;`를 새 마이그레이션으로 추가합니다.

### [중간] 보안 헤더 부족

- 쉬운 설명: CSP, 다른 사이트의 iframe 삽입 차단(`frame-ancestors`/`X-Frame-Options`)이 없습니다. 그래서 계정 삭제 화면 같은 곳을 다른 사이트에 몰래 띄워 클릭을 유도하는 공격(클릭재킹)이 가능합니다. React가 기본적으로 HTML을 이스케이프하고 `dangerouslySetInnerHTML` 사용처가 없어서 XSS 위험 자체는 낮습니다.
- 근거: `next.config.ts:11-24`(Referrer-Policy, nosniff만), `middleware.*` 없음, `src`·`mobile/src`에 `dangerouslySetInnerHTML`/`innerHTML` 0건. 코드 보기는 텍스트로만 그립니다(`ReportCodeViewer.tsx:58`, `:72-73`).
- 고치는 방법 제안: 모든 경로에 `Content-Security-Policy: frame-ancestors 'none'`(또는 `X-Frame-Options: DENY`)부터 추가합니다. 이어서 `default-src 'self'` 기반 CSP를 시험 적용(report-only)합니다.

### [중간] 오류 화면·모니터링 없음

- 쉬운 설명: 서버 오류가 나면 Next.js 기본 영어 오류 화면이 뜹니다. 오류를 모아 알려 주는 도구(Sentry 등)나 알림도 없어서, 출시 후 장애를 사용자 신고로만 알게 됩니다.
- 근거: `src/app` 아래 `error.tsx`, `global-error.tsx`, `not-found.tsx` 0개. `instrumentation.ts` 없음. 의존성에 모니터링 SDK 없음(`package.json`). 로그는 `console.info/warn` 구조화 로그뿐입니다.
- 고치는 방법 제안: 한·영 `error.tsx`·`not-found.tsx`를 추가합니다. Vercel 로그 드레인이나 오류 수집 도구를 붙이고, 분석 실패율·예산 정지에 알림을 겁니다.

### [중간] 이용약관 페이지 없음

- 쉬운 설명: 개인정보처리방침(`/privacy`)과 계정 삭제(`/account/delete`)는 있지만 이용약관은 없습니다. Play가 반드시 요구하지는 않지만, 유료 AI 분석과 "판정은 틀릴 수 있음"을 다루는 서비스라 책임 범위를 적어 둘 곳이 필요합니다.
- 근거: `src/app`에 `terms` 경로 없음, `src`·`mobile/src`에서 "terms/약관" 링크 0건.
- 고치는 방법 제안: 짧은 한·영 약관(서비스 범위, 판정 정확도 면책, 계정 해지, 문의처)을 만들고 로그인 화면과 방침에서 연결합니다.

### [중간] 테스트용 생성 시간 표시가 남아 있음

- 쉬운 설명: PR 화면에 "걸린 시간(테스트)" 표시가 사용자에게 보입니다. 주석에도 "출시 전 제거"라고 적혀 있습니다. 브라우저 저장소에 저장소 ID·PR 번호도 남깁니다.
- 근거: `RepositoryCommitBrowser.tsx:20-22`(주석 "Remove before release"), `:34-52`(표시), `:401`(사용처).
- 고치는 방법 제안: 컴포넌트와 `agentproof:generation-timer` 저장 키를 지웁니다.

### [중간] 비로그인 댓글 API가 사용자 GitHub 토큰을 받음

- 쉬운 설명: 보고서 화면의 "PR에 댓글 달기"는 사용자가 GitHub 쓰기 토큰을 붙여 넣게 합니다. API는 로그인·CSRF 검사 없이 그 토큰으로 GitHub에 글을 씁니다. 토큰을 저장하진 않지만, 사용자에게 강한 토큰을 붙여 넣게 하는 것 자체가 위험한 습관을 만듭니다.
- 근거: `github/comment/route.ts:33-45`(인증 없음, 본문의 `githubToken` 사용), `ReportView.tsx:169-175`.
- 고치는 방법 제안: 이미 있는 GitHub App 댓글 기능(`github-app-side-effects.ts`)으로 바꾸고 이 API와 입력칸을 출시 빌드에서 뺍니다.

### [낮음] 계정 삭제의 임시 진단 코드

- 근거: `personal-account-deletion.ts:48`("Temporary diagnostic: remove ... after setup"), `:49-94`.
- 제안: 설정이 끝났으면 진단 함수와 GET 호출을 지웁니다.

### [낮음] 일부 토큰 비교가 상수 시간이 아님

- 근거: `llm/verify/route.ts:31`, `notifications/slack/route.ts:39`(`!==` 비교), `mobile/auth/callback/route.ts:19`의 `state !== saved.state`. 다른 곳은 `timingSafeEqual`을 씁니다(`ops-auth.ts:36-43`).
- 제안: 같은 `timingSafeEqual` 헬퍼로 바꿉니다. 원격 시간차 공격은 현실적으로 어렵습니다(추정).

### [낮음] 웹훅 재전송 방어

- 쉬운 설명: 서명 검증은 올바릅니다(`github-app.ts:203-217`, HMAC·상수 시간). 다만 GitHub 서명에는 시각이 없고, 중복 방지 키에 서명 밖 헤더(`x-github-delivery`)가 들어갑니다. 서명된 본문을 가로챈 사람은 다른 delivery ID로 다시 보낼 수 있습니다. head SHA당 1회 분석 규칙(`202609250001`)과 테넌트 한도가 피해를 줄입니다.
- 근거: `github/webhook/route.ts:530-534`, 저장소 미설정 시 메모리 저장 `github-app.ts:499-515`.
- 제안: 중복 방지 키를 본문 기반(저장소·PR·head SHA·action)으로 만들고, 운영에서 메모리 대체를 금지합니다.

### [낮음] 보고서 DELETE에 CSRF 검사 없음

- 근거: `reports/[id]/route.ts:40-62`. 세션 쿠키가 `SameSite=Lax`(`tenant-auth.ts:869-881`)라 다른 사이트의 DELETE 요청에는 쿠키가 붙지 않습니다.
- 제안: 다른 변경 API처럼 `verifySameOriginMutationRequest`를 추가합니다.

### [낮음] 마이그레이션과 운영 스키마 차이

- 쉬운 설명: 일부 테이블(`agentproof_saved_reports`, `agentproof_github_webhook_deliveries`, billing·concierge 세션 테이블)은 저장소 마이그레이션에서 만들지 않습니다. `agentproof_mobile_handoff_codes`는 저장소에는 RLS 활성화가 없지만 운영에서는 켜져 있습니다. 새 환경을 같은 상태로 다시 만들 수 없습니다.
- 근거: 마이그레이션의 `create table` 목록 대조, `202609290001_mobile_handoff_codes.sql`, 운영 보안 점검의 RLS 목록(공개 테이블 29개 모두 RLS 켜짐, 정책 없음 = service role만 접근).
- 제안(스키마 고정이라 제안만): 운영 스키마를 덤프해 기준 마이그레이션을 만듭니다.

### [낮음] 테스트 9개가 macOS 경로에 묶임

- 근거: `v3-final-lab.test.ts:41`, `purpose-report-summary.test.tsx:127`, `:159`의 `mkdtempSync('/private/tmp/...')`. Linux에서 `ENOENT`로 실패합니다.
- 제안: `os.tmpdir()`를 씁니다.

### 문제 없음으로 확인한 것

| 항목 | 근거 |
|---|---|
| GitHub 로그인 state·PKCE | public-github-auth.ts:84-163 |
| 세션 토큰 해시 저장 | tenant-auth.ts:840-842 |
| GitHub 토큰 AES-GCM 암호화 | tenant-auth.ts:566-583 |
| 모바일 로그인 PKCE·1회 코드 | mobile-auth.ts:33-56 |
| 보고서 테넌트 필터 | server-report-store.ts:1434-1495 |
| 코드 보기 경로 검사 | report-code.ts:53-64 |
| PR URL은 github.com만 | github.ts:236-255 |
| 운영 공개 테이블 RLS | Supabase 보안 점검 |
| 커밋된 실제 비밀값 | 패턴 검색 0건 |
| 로그에 토큰 출력 | 구조화 로그만 |
| Stripe 웹훅 시각 검증 | billing-beta.ts:1008 |
| 계정 삭제 대상 테이블 | 운영 DB에 신고·push 포함 |

## 4. 확인하지 못한 것

- Vercel 운영 환경변수 현재 값과 이름: 조회가 권한 거부됐습니다. 위 "방침 불일치"와 "실험 화면"의 운영 영향은 추정입니다.
- 운영 사이트 실제 응답 헤더와 페이지 상태: 이 세션의 네트워크가 운영 주소를 막았습니다. 헤더 판단은 `next.config.ts` 기준입니다.
- 운영에서 계정 삭제가 지금 동작하는지: `AGENTPROOF_SELF_SERVICE_DELETION_ENABLED=true`와 여러 저장소 설정이 모두 맞아야 열립니다(`personal-deletion-store.ts:5-46`). 2026-10-01 실제 삭제 성공 기록(`docs/work-log.md:828-878`)은 있지만, 이후 `storage_setup_required` 기록(`work-log.md:664`)도 있습니다. 출시 전 실제 계정으로 한 번 더 확인이 필요합니다.
- Play Console의 Data safety 입력, 계정 유형, 테스터 수: 콘솔을 보지 않았습니다. 초안은 `D8-play-closed-test-e85.md`에 있습니다.
- Android 서명 AAB 안의 SDK와 `google-services.json`: 파일이 저장소에 없습니다(`android/app/build.gradle:48-53`). Firebase가 들어가면 자동 수집 항목을 다시 봐야 합니다.
- 모바일 앱 빌드·타입 검사(`mobile/`): 실행하지 않았습니다.
- iOS 요구사항: 이번 범위 밖으로 보았습니다.
- git 전체 이력의 비밀값: 주요 키 형식만 검색했습니다(실제 키 0건). 모든 형식을 본 것은 아닙니다.

## 부록: 실행한 검사

| 검사 | 결과 |
|---|---|
| `pnpm install --frozen-lockfile` | 성공 |
| `npx tsc --noEmit` | 통과 (exit 0) |
| `npx vitest run` | 5534 통과, 9 실패, 113 건너뜀 |
| `npx next build` | 성공 (exit 0) |
| `pnpm audit` | 58건 (치명 4, 높음 30) |
| Supabase 보안 점검 | 경고 2(같은 함수), 정보 29 |

테스트 실패 9개는 모두 `/private/tmp` 경로 문제(macOS 전용)입니다. 제품 코드 결함은 아닙니다.
