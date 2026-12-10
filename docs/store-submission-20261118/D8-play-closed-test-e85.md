# D8. Google Play 비공개 테스트 준비 점검 (E85 기준)

2026-12-10(KST), 브랜치 `claude/e85-ops-store`의 저장소만 보고 정리했다. 콘솔·배포본·운영 DB는 보지 않았다. AI 처리업체 판단은 [운영 준비 점검 B절](../e85-ops-readiness.md)을 따른다. 여기서 "Anthropic만"은 그 문서의 권장 환경 변수 상태(OpenAI·Gemini 관련 변수 미설정)를 전제로 한다.

## 1. Data safety 입력 초안

수집(Collected)은 앱 또는 앱이 부르는 서버가 기기 밖으로 받는 것, 공유(Shared)는 서비스 제공자 예외 밖의 제3자 전달이다. 서비스 제공자 예외(Vercel·Supabase·Anthropic·FCM)는 계약 확인 전까지 "No 초안"이다. [Google 정의](https://support.google.com/googleplay/android-developer/answer/10787469)

| 데이터 유형 | 수집/공유 | 목적 |
|---|---|---|
| 개인 정보 → 사용자 ID | 수집 Yes(필수) / 공유 No 초안 | 계정 관리, 앱 기능, 보안 |
| 앱 활동 → 기타 사용자 생성 콘텐츠 (PR 본문·연결 이슈·코드 일부) | 수집 Yes(분석 요청 시) / 공유 No 초안 | 앱 기능 |
| 앱 활동 → 기타 사용자 생성 콘텐츠 (보고서 문제 신고) | 수집 Yes(선택) / 공유 No | 앱 기능, 분석 |
| 파일 및 문서 (선택한 소스 구간) | 수집 Yes(분석 요청 시) / 공유 No 초안 | 앱 기능 |
| 앱 활동 → 앱 상호작용·기타 작업 | 수집 Yes(필수) / 공유 No | 앱 기능, 보안 |
| 앱 정보 및 성능 → 진단 | 수집 Yes(필수) / 공유 No | 앱 기능, 보안 |
| 기기 또는 기타 ID (push 토큰·설치 ID) | 수집 Yes(선택) / 공유 No 초안 | 앱 기능 |
| 이메일·이름·위치·금융·사진·연락처 | 앱 코드에 수집 경로 없음 | — |

행별 근거 파일:

- 사용자 ID: GitHub 숫자 ID로 만든 tenant/member ID와 설치 계정 login. `tenant-accounts.ts`, `mobile/auth/callback/route.ts`, `public-github-auth.ts`(`accountLogin`).
- PR·이슈·코드: 목적 분석이 PR 제목·본문·연결 이슈 본문과 diff·선택한 소스 구간을 Anthropic에 보낸다. `purpose-spec.ts`(출처 종류 `pr_body`·`linked_issue`·`pr_title`), `purpose-runtime.ts`, `anthropic-purpose-wire.ts`. 저장 보고서는 요약·경로·참조만 남긴다(`server-report-store.ts`).
- 문제 신고: 보고서 ID·행 ID·표시 판정·항목·메모(선택, 500자)·시각·계정. `202612040001_report_feedback.sql`, `workspace-server/report-feedback.ts`(비밀값 가림 `redactSecrets`).
- 상호작용·진단: 감사·사용량·작업 상태와 오류. `audit-log.ts`, `usage-quota.ts`, `analysis-jobs.ts`.
- 기기 ID: 무작위 설치 ID, 플랫폼, 암호화한 push 토큰. `mobile/src/push.ts`, `202610180001_mobile_push.sql`, `mobile-push.ts`.
- 이메일·이름: 로그인 코드가 GitHub 이메일·이름을 요청하지 않는다(위 세 파일에 email 필드 없음). 사용자가 직접 보낸 문의 메일은 앱 밖 처리다.

기타 답변 초안:

| 질문 | 답 |
|---|---|
| 전송 중 암호화 | Yes 후보. 서버·OAuth는 HTTPS. 최종 AAB SDK 확인 후 확정 |
| 계정 생성 방법 | GitHub OAuth(외부 계정) |
| 계정 삭제 요청 | Yes. 앱 Delete account, 웹 `/account/delete` |
| 계정 유지·데이터만 삭제 | 보고서 단위 삭제 API는 있으나 앱 노출 범위 미확인 |

주의: Android FCM은 `mobile/android/app/google-services.json`이 있어야 적용된다. 저장소에는 이 파일이 없다(`build.gradle` 48–53행). 배포 AAB에 Firebase가 들어가면 FID 등 SDK 자동 수집을 다시 확인한다.

## 2. 스토어 소개문 점검

D1의 짧은 설명·상세 설명에 제품이 뒷받침하지 못하는 주장은 없다. 다만 판정이 자동이며 틀릴 수 있다는 문장이 없어서 D1 상세 설명에 한 문단을 더했다(한·영).

| 점검 | 결과 |
|---|---|
| "AI 코드 리뷰"·"버그를 찾아준다" 류 주장 | 없음 |
| 판정이 자동이고 틀릴 수 있음 | 추가함(D1) |
| 판정마다 근거 링크 | 추가함(D1). 보고서 행의 파일 참조 |
| 잘못된 판정 신고 | 추가함(D1). 웹·모바일 신고 경로 있음 |
| 알림 문장 | Android push는 `google-services.json` 필요 |

## 3. 필요한 스크린샷

이미지는 다른 작업에서 실제 화면으로 찍는다. Play 휴대전화 슬롯 최소 2장, 계획 4~5장(1080 × 1920, 알파 없음). 규격은 [D6](D6-screenshots.md).

| 순서 | 보여줄 것 | 조건 |
|---|---|---|
| 1 | 보고서 요약 표(목적·실제 수정·판정) | 승인된 공개 샘플 PR |
| 2 | 행을 펼친 근거(파일 참조·검사·한계) | 같은 보고서 |
| 3 | 저장소와 PR 목록 | 테스트 저장소만 |
| 4 | "확인 필요" 또는 불일치 판정이 있는 행 | 판정이 틀릴 수 있음을 숨기지 않음 |
| 5 | 문제 신고 화면 또는 설정(선택) | 실제 빌드에 있는 경우만 |

2026-12-11에 1·2·4번과 로그인·개인정보·삭제 화면을 현재 화면으로 다시 찍었다(한·영, [D6 E85 표](D6-screenshots.md#e85-play-휴대전화-스크린샷-2026-12-11), 파일은 `screenshots/ko`, `screenshots/en`). 보고서 화면은 내장 가상 샘플이다. 3번(저장소·PR 목록)과 5번(문제 신고), 분석 진행 중 화면은 로그인과 운영 API가 필요해 D6의 기기 촬영 절차로 찍는다. 11월 18일 촬영본은 E85 이전 화면이라 쓰지 않는다.

## 4. 심사자에게 필요한 것

| 항목 | 저장소 기준 상태 |
|---|---|
| 심사용 GitHub 계정 | D4에 `renggyu-review` 가정만 있음. 존재·2FA·설치 미확인 |
| 공개 샘플 저장소·PR | 이름·PR 번호가 저장소 어디에도 없음 |
| 내장 가상 샘플 | `VITE_AGENTPROOF_STORE_REVIEW_DEMO_ENABLED=true` 빌드에서만. 2026-12-11 현재 보고서 형식(목적별 판정 4종, 기기 언어가 한국어면 한국어)으로 교체 |
| App access 지시문 | D4 초안 있음. 실제 경로 확인 후 입력 |

운영자가 할 일: 심사용 GitHub 계정을 정하고 2FA 방식을 Play 요건(재사용 가능, OTP·장소 제약 없음)에 맞춘다. 공개 샘플 저장소와 PR 2~3개를 만들고 유지형 보고서를 미리 저장한다. 저장소 이름·PR 번호·보고서 제목을 App access에 적는다. D4 본문 기준으로 GitHub 약관상 한 로그인을 여러 사람이 공유하는 문제는 남아 있다.

## 5. 비공개 테스트 절차 (새 개인 개발자 계정)

[D5](D5-play-test.md)의 설명을 따른다. 저장소 안에서 이와 어긋나는 문서는 찾지 못했다. 요건 자체(12명, 연속 14일)는 D5가 2026-11-18에 Google 도움말에서 확인한 내용이며 오늘 다시 확인하지 않았다.

1. 계정 종류·개설일(2023-11-13 이후 개인 계정인지) 확인 — 미확인.
2. 서명한 AAB(`app.agentproof.mobile`, versionCode 1)를 Closed testing 트랙에 올린다.
3. 테스터 15~18명을 이메일 목록으로 초대하고 opt-in·설치를 확인한다.
4. 12명 이상이 연속 14일 opt-in을 유지한다. 시작 시각을 KST로 기록한다.
5. 기간 중 피드백·수정 빌드를 기록한다(D5 운영표).
6. 충족 후 Dashboard의 Apply for production으로 신청한다.

테스터가 실제 분석을 요청하면 유료 Claude 호출이 생긴다. 예산 가격 설정(운영 준비 점검 A절)이 없으면 분석이 `budget_price_unconfigured`로 실패한다.
