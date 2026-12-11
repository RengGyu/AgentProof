# E85 운영 준비 점검 (Google Play 비공개 테스트 전)

2026-12-10, 브랜치 `claude/e85-ops-store`(기준 `cf9e691`). 저장소만 읽었다. 운영 DB·Vercel·콘솔은 보지 않았고 유료 호출은 0회다. "확인 필요"는 저장소로 판단할 수 없는 것이다.

핵심 세 가지:

1. 예산 가격(`anthropic/claude-haiku-5-5`)이 운영 DB에 없으면 모든 Claude 분석이 `budget_price_unconfigured`로 실패한다(A-3).
2. `202611200001_paid_generation_retry.sql`이 운영에 적용된 기록이 없다. 없으면 새 보고서 생성이 전부 503이다(C).
3. 운영 env 목록에 `AI_GATEWAY_API_KEY`·`OPENAI_API_KEY`·`OPENAI_MODEL`이 있다고 기록돼 있다(`deployment-smoke.md` 229–230행, 값은 미확인). 그대로면 큐가 꺼진 webhook이 PR 자료를 Google로 보낸다. 정책은 Anthropic만 적는다(B).

## A. 환경 변수

`process.env`·`env.` 사용을 `src/`·`mobile/`·`scripts/`·설정 파일에서 모았다. ★는 E85에서 생기거나 바뀐 변수다. `.env.example`은 이번에 ★ 전부와 빠져 있던 운영 변수를 채웠다.

### A-1. 운영 웹 앱에 필요한 것

| 변수 | 역할 | 없으면 |
|---|---|---|
| ★`ANTHROPIC_API_KEY` | Claude 분석·작성 키 | `purpose_key_missing`, 분석 실패 |
| ★`AGENTPROOF_ANTHROPIC_PURPOSE_CONTRACT_CONFIRMED` | `1`이면 Claude 호출 허용 | `purpose_account_contract_unconfirmed` |
| `AGENTPROOF_GENERAL_PR_OBSERVATION_MODE` | `advisory`면 목적 분석 실행 | 기본 disabled, 목적 분석 없음 |
| `GITHUB_APP_ID`·`GITHUB_PRIVATE_KEY` | GitHub App 인증 | PR 읽기·webhook 처리 불가 |
| `GITHUB_WEBHOOK_SECRET` | webhook 서명 검증 | webhook 거절 |
| `AGENTPROOF_GITHUB_APP_SLUG` | 설치 링크 | 온보딩 불가 |
| `AGENTPROOF_GITHUB_APP_CLIENT_ID`·`_SECRET` | GitHub 로그인 | 로그인 불가 |
| `AGENTPROOF_GITHUB_APP_OAUTH_CALLBACK_URL` | 로그인 콜백 | 로그인 불가 |
| `AGENTPROOF_PUBLIC_AUTH_SECRET` | 세션·자격 암호화(32자 이상) | 로그인·push 불가 |
| `AGENTPROOF_TENANT_SESSION_SECRET` | tenant 세션 | `/tenant` 세션 불가 |
| `AGENTPROOF_ONBOARDING_STATE_SECRET` | 온보딩 상태 서명 | 온보딩 불가 |
| `AGENTPROOF_CONTROL_PLANE_SUPABASE_URL`·`_KEY` | 계정·예산·삭제 저장소 | `SUPABASE_URL`·`_SERVICE_ROLE_KEY`로 대체, 둘 다 없으면 예산 `budget_store_unconfigured` |
| `AGENTPROOF_TENANT_CONTROL_PLANE_ENABLED` | 저장소 권한 DB 사용 | 메모리/정적 권한만 |
| `AGENTPROOF_REPORTS_SUPABASE_URL`·`_KEY` | 보고서 저장 | 메모리 저장(재시작 시 소실) |
| `AGENTPROOF_REPORT_SIGNING_SECRET` | 보고서 서명 | 자동 분석 보고서 저장 불가 |
| `AGENTPROOF_SELF_SERVICE_DELETION_ENABLED` | 정확히 `true`면 계정 삭제 | 삭제 API 503 `storage_setup_required`. 켜면 신규 계정 생성도 삭제 저장소 검사를 거친다 |
| `AGENTPROOF_ANALYSIS_JOB_QUEUE_ENABLED`·`_JOBS_SUPABASE_*` | 분석 큐 | webhook이 동기 경로로 분석(B 참조) |
| `CRON_SECRET` | 크론 라우트 보호 | 크론 401 |

### A-2. 모바일 빌드 (Vite, 빌드 시점)

| 변수 | 역할 | 없으면 |
|---|---|---|
| `VITE_AGENTPROOF_API_URL` | 서버 HTTPS 주소 | 앱이 서버를 못 찾음 |
| `VITE_AGENTPROOF_STORE_REVIEW_DEMO_ENABLED` | `true`면 가상 샘플 보고서 | 샘플 버튼 없음 |

Android FCM은 env가 아니라 `mobile/android/app/google-services.json` 파일이 필요하다. 저장소에 없다(`build.gradle` 48–53행).

### A-3. 선택·기능 스위치

| 변수 | 역할 | 기본 |
|---|---|---|
| ★`AGENTPROOF_PURPOSE_PROVIDER` | `openai`면 GPT 경로 | 미설정=Claude |
| ★`AGENTPROOF_CLAUDE_ASSESS_FANOUT` | `0`이면 항목 판정 한 번에 | 항목별 병렬·캐시 |
| ★`AGENTPROOF_CLAUDE_LOCATE_CACHE` | `0`이면 locate 캐시 끔 | 캐시 켬 |
| ★`AGENTPROOF_CLAUDE_WRITER_MODEL` | `sonnet`이면 Sonnet 작성 | Haiku |
| ★`AGENTPROOF_CLAUDE_WRITER_EFFORT` | `medium`·`low` | high |
| `AGENTPROOF_PURPOSE_DUAL_JUDGMENT` | `0`이면 판정 표본 1개 | 2개 |
| ★`AGENTPROOF_CLAUDE_CORE_TIEBREAK` | `0`이면 갈린 핵심 재판정 끔(E86) | 켬 |
| ★`AGENTPROOF_CLAUDE_CONDITION_FOLLOWUP` | `1`이면 열린 조건 추가 읽기(E86, 효과 없어 끔) | 끔 |
| ★`AGENTPROOF_CLAUDE_DESCRIPTION_CHECK` | `0`이면 본문 대조 검사 끔(E87) | 켬 |
| `AGENTPROOF_OPENAI_PURPOSE_CONTRACT_CONFIRMED` | GPT 경로 허용 | 꺼짐 |
| `AGENTPROOF_FCM_*`(3개) | Android push | 미발송 |
| `AGENTPROOF_APNS_*`(4개) | iOS push. `ENVIRONMENT=sandbox` | 미발송, 기본 production |
| `AGENTPROOF_GITHUB_APP_AUTOMATION_ENABLED`·`_ALLOWED_REPOS` | 자동 분석 | 꺼짐 |
| `AGENTPROOF_GITHUB_APP_SAVE_REPORTS`·`_COMMENT_ENABLED` | 보고서 저장·PR 댓글 | 꺼짐 |
| `AGENTPROOF_USAGE_QUOTA_ENFORCEMENT_ENABLED`·`_USAGE_*` | tenant 사용량 한도 | 한도 없음 |
| `AGENTPROOF_BILLING_*` | 구독 베타 | 꺼짐 |
| `AGENTPROOF_AUDIT_*`·`_GITHUB_WEBHOOK_SUPABASE_*` | 별도 저장소 | 공용 Supabase 사용 |
| `AGENTPROOF_REQUIRE_DURABLE_AUDIT_FOR_SIDE_EFFECTS` | 감사 저장 먼저 | 꺼짐 |
| `AGENTPROOF_OPS_TOKEN`·`_CRON_TOKEN` | 운영 라우트 보호 | 해당 라우트 401 |
| `AGENTPROOF_ANALYSIS_DIAGNOSTICS` | `1`이면 진단 로그 | 꺼짐 |
| `SLACK_WEBHOOK_URL`·`AGENTPROOF_NOTIFY_TOKEN` | Slack 요약 | 꺼짐 |
| 테이블 이름 변수(`*_TABLE`) | 기본 테이블명 변경 | 기본 이름 |
| `*_ALLOW_MEMORY` | 로컬 전용 메모리 저장 | false, 운영에서 켜지 말 것 |

### A-4. 다른 공급자·레거시 (운영에서 비울 것, B 참조)

| 변수 | 쓰는 곳 | 비고 |
|---|---|---|
| `GEMINI_API_KEY`·`AI_GATEWAY_API_KEY` | Gemini 리뷰 탐색 | 둘 다 Google API 직접 호출 |
| `AGENTPROOF_LLM_MODEL` | Gemini 모델 | 기본 `gemini-3.8-flash` |
| `AGENTPROOF_NAVIGATION_PROVIDER` | `openai`면 OpenAI 탐색 | |
| `OPENAI_API_KEY`·`OPENAI_MODEL` | OpenAI 경로 전부 | |
| `AGENTPROOF_LLM_SEMANTIC_ENABLED` | 옛 의미 보강 | `true`일 때만 |
| `AGENTPROOF_HYBRID_PROOF_PILOT_*` | 하이브리드 계획 | `true`+허용 목록 |
| `AGENTPROOF_LLM_TOKEN` | `/api/llm/verify` | 없으면 501 |
| `OPENAI_WEBHOOK_SECRET` | OpenAI background 수신 | |
| `DEEPSEEK_API_KEY` | `/api/experiments/writer` | 없으면 503 |
| `AGENTPROOF_BETA_INVITE_TOKEN`·`_ALLOW_LEGACY_PRIVILEGED_BOOTSTRAP` | 옛 초대 | 운영 비권장 |

스크립트·평가 전용(`LAB_*`·`V3_LAB_*`·`READER_SUMMARY_*`·`AGENTPROOF_RELEASE_EVAL_*`·`*_SMOKE_*` 등)은 배포 코드가 읽지 않는다. `OPENAI_TIMEOUT_MS`·`OPENAI_RESPONSES_URL`·`OPENAI_BACKGROUND_*`는 env가 아니라 상수다.

### A-5. 예산 가격 설정 (분석 전 필수)

- 읽는 곳: Supabase `public.agentproof_paid_budget_settings.config`(singleton 행). `paid-budget.ts`가 RPC `agentproof_paid_budget`의 `config`로 읽는다. 연결은 control-plane Supabase.
- 모양: `timeZone`(IANA), `krwPerUsd`(문자열), `validUntil`(미래 ISO 시각), `prices`. 자세한 규칙은 `deployment-smoke.md` 372–390행.
- 필요한 키: `anthropic/claude-haiku-5-5`(분석·기본 작성). Sonnet 작성기를 쓰면 `anthropic/claude-sonnet-5-5`도.
- 각 키: `inputUsdPerMillion`·`outputUsdPerMillion`(양수 문자열), `callReserveKrw`(양수), `source`(`https://`로 시작).
- 없거나 잘못되면: 키 없음·`source` 비 HTTPS → `budget_price_unconfigured`. 단가 0 → `budget_price_invalid`. config 없음·만료 → `budget_unconfigured`. 모두 공급자 호출 전에 멈춘다.
- 실제 단가는 저장소에 없다. 테스트의 값은 가짜다. Anthropic 공식 가격표에서 확인 필요.
- 월 상한: 정산 합계 50,000원에서 그 달 정지(마이그레이션 `202609220001`).

## B. Anthropic 밖 모델 호출 경로

Claude 목적 경로는 실패해도 OpenAI로 자동 전환하지 않는다(`anthropic-purpose-wire.ts` 30–31행, `purpose-runtime.ts` 37–39행). 아래는 그 밖의 경로다.

| 경로·진입점 | 실행 조건 | 보내는 자료 |
|---|---|---|
| ① 리뷰 탐색: webhook 동기 경로(`github/webhook/route.ts` 889–899행) | advisory + 큐 꺼짐 + 검증 계약 없음 + (공개 저장소 또는 비공개 동의). Gemini 키 또는 OpenAI 키+모델 | 이슈·PR 구간, 읽은 파일, 변경 경로 |
| ② 리뷰 탐색: worker·`/api/analyze` | 위와 같으나 목적 분석이 켜지면 빠짐 | 같음 |
| ③ GPT 목적·작성 | `PURPOSE_PROVIDER=openai`+`OPENAI_API_KEY`+`OPENAI_..._CONFIRMED=1` | PR 제목·본문, 연결 이슈, diff, 소스 |
| ④ 일반 PR 의미 관찰(OpenAI) | 모드 `shadow`(advisory에서는 목적이 있으면 빠짐)+키+모델 | PR·이슈 문장, 변경 설명 |
| ⑤ 옛 의미 보강(OpenAI) | `LLM_SEMANTIC_ENABLED=true`+키+enhanced | 요구사항, 코드 발췌 |
| ⑥ 하이브리드 계획(OpenAI) | 파일럿 스위치+허용 tenant+비공개+동의+키 | 가린 비공개 구간 |
| ⑦ `/api/llm/verify` | `AGENTPROOF_LLM_TOKEN`+키+운영자 헤더 | 호출자가 보낸 입력 |
| ⑧ `/api/experiments/writer`(DeepSeek) | `DEEPSEEK_API_KEY`+특권 tenant | 가상 고정 자료만 |

- `/api/openai/webhook`은 수신 전용이다. 이미 맡은 작업을 다시 돌려 ⑤·⑥ 조회를 부를 수 있다.
- `purpose-omission.ts`·`llm-proof-planner.ts`는 불러오는 곳이 없다.
- 큐가 꺼져 있으면 webhook 동기 경로는 Claude 목적 분석을 하지 않는다. 키가 있으면 ①만 돈다.
- 이 표는 하위 작업의 코드 추적을 바탕으로 하고, ①·조건은 직접 다시 확인했다. ④의 전송 내용과 목적 실패 후 ⑤ 도달 여부는 확인 필요.

권장(운영에서 Anthropic만 사용자 자료를 처리하게 하려면):

| 비울 변수 | 설정하면 조용히 바뀌는 것 |
|---|---|
| `GEMINI_API_KEY`·`AI_GATEWAY_API_KEY` | ①②: PR 자료가 Google로 감 |
| `OPENAI_API_KEY`·`OPENAI_MODEL` | ①②④⑤⑥⑦이 OpenAI로 갈 수 있음 |
| `AGENTPROOF_PURPOSE_PROVIDER`·`_OPENAI_PURPOSE_CONTRACT_CONFIRMED` | ③: 목적·작성 전체가 OpenAI로 |
| `AGENTPROOF_NAVIGATION_PROVIDER` | ①②가 OpenAI로 |
| `AGENTPROOF_LLM_SEMANTIC_ENABLED`·`_HYBRID_PROOF_PILOT_*` | ⑤⑥ 켜짐 |
| `AGENTPROOF_LLM_TOKEN` | ⑦ 라우트 열림 |
| `DEEPSEEK_API_KEY` | ⑧ 열림(가상 자료만) |

추가로 `AGENTPROOF_ANALYSIS_JOB_QUEUE_ENABLED=true`를 권장한다. 그러면 webhook이 worker로 가고, 목적 분석이 탐색·관찰을 대신한다.

## C. DB 마이그레이션

적용 방법: SQL Editor 수동 적용이며 마이그레이션 도구가 아니다(`work-log.md` 612–613행). `supabase db push` 기록은 없고, 이력 테이블에 없는 적용분이 있어 push하면 재실행 위험이 있다(`D7-migration-history.md`). `supabase/config.toml`은 없다.

| 파일 | 내용·필요 기능 | 운영 적용 |
|---|---|---|
| 202607120001 | GitHub 설치 테이블 | 기록 없음 |
| 202607120002 | 설치 claim·온보딩 상태 | 기록 없음 |
| 202607140001 | tenant·회원·세션·권한 | 기록 없음 |
| 202607160001 | tenant 삭제 상태 | 기록 없음 |
| 202608030001 | GitHub 로그인 식별자 | 기록 없음 |
| 202608040000 | 보고서 tenant 접근 | 기록 없음 |
| 202608040001 | 보고서 stale·저장 RPC | 기록 없음 |
| 202608040002 | 세션 INSERT 권한 | 기록 없음 |
| 202608040003 | 개인 설치 claim | 기록 없음 |
| 202608040004 | 삭제 상태 SELECT 권한 | 기록 없음 |
| 202608050001 | webhook 전달 인덱스 | 기록 없음 |
| 202608060001 | 감사 로그 | 기록 없음 |
| 202608070001 | 권한별 LLM 모드 | 기록 없음 |
| 202608090001 | 같은 head 보고서 upsert | 기록 없음 |
| 202608090002 | 분석 작업 큐 | 기록 없음 |
| 202608100001 | OpenAI webhook 컬럼 | 기록 없음 |
| 202608100002 | 의미 보강 재시도 | 기록 없음 |
| 202608110001 | 큐 복구 RPC·스케줄러 | 기록 없음 |
| 202608120001 | 하이브리드 계획 | 기록 없음 |
| 202609220001 | 유료 예산 장부 | 적용 |
| 202609240001 | 세션 GitHub 자격 암호화 | 적용 |
| 202609240002 | 비공개 분석 동의 | 적용 |
| 202609250001 | head당 자동 분석 1회 | 적용 |
| 202609290001 | 모바일 로그인 코드 | 기록 없음 |
| 202609290002 | 세션 출처 mobile | 기록 없음 |
| 202609300001 | 셀프 계정 삭제 | 적용(이력 행 없음) |
| 202610010001 | PR별 보고서 보존 | 적용 |
| 202610020001 | 받은편지함 비우기 | 적용(사용자 보고) |
| 202610150001 | 보고서 언어 | 불명확 |
| 202610180001 | 모바일 push | 불명확 |
| 202610210001 | 대시보드 수동 분석 큐 | 10/21 미적용, 이후 불명 |
| 202611150001 | 삭제 목록에 push 포함 | 적용(이력 행 없음) |
| 202611200001 | 생성 1회 재시도 장부 | 기록 없음 |
| 202612040001 | 보고서 문제 신고 | 미적용 명시 |

"기록 없음"인 2026-07~08 파일은 운영이 그 객체로 동작한 간접 흔적만 있다. 근거 위치: 적용은 `work-log.md` 331·418·436·598·616–619·995·1010행, `D7-migration-history.md` 5행. 미적용은 `llm-experiment-history.md` 620행(1204), `work-log.md` 1344행(1021). 1120은 "원격 마이그레이션 0회"(`llm-experiment-history.md` 472행)뿐이다.

없을 때 실패 방식:

- **202611200001**: 현재 기본 경로(Claude·GPT strict 모드)는 예약·정산을 RPC `agentproof_paid_generation_budget`로 보낸다(`paid-budget.ts` 116행). 함수가 없으면 `budget_store_unavailable`로 공급자 호출 전에 멈춘다. 웹·모바일 분석은 HTTP 503, 큐 작업은 재시도 없는 실패다. 과금은 없지만 새 보고서가 전혀 안 만들어진다.
- **202612040001**: 신고 저장 RPC가 없어 신고 API가 503, 화면은 "Not sent"를 보인다. 보고서 열람은 영향 없다. 계정 삭제는 막히지 않는 것으로 보이나 실행 확인은 안 했다.
- **202610210001**: 대시보드 수동 분석 큐 등록이 404로 실패한다.
- **202610150001**: 권한 조회가 `report_language`를 읽어 컬럼이 없으면 권한 읽기 전체가 실패한다.

순서 주의: 1115 → 1204 순서로 적용한다. 두 파일 모두 삭제 대상 목록 함수를 통째로 바꾼다. 1204 뒤에 1115를 다시 돌리면 신고 테이블이 목록에서 빠지고 계정 삭제가 503으로 막힌다. 1120·1204는 `if not exists`가 없어 두 번 실행하면 오류가 난다. 1120은 트랜잭션으로 감싸져 있지 않다.

운영자 확인 순서(SQL Editor, 읽기 전용):

1. 1120 적용 여부: `select to_regclass('public.agentproof_paid_generation_attempts'), to_regprocedure('public.agentproof_paid_generation_budget(text,text,uuid,uuid,bigint,bigint,jsonb,jsonb)');` 둘 다 null이 아니어야 한다.
2. 1115·1204 적용 여부: `select public.agentproof_personal_deletion_tables();` 결과에 `agentproof_mobile_push_devices`(1115)와 `agentproof_report_feedback`(1204)이 있어야 한다.
3. 1204 RPC: `select to_regprocedure('public.agentproof_record_report_feedback(text,text,text,text,text,text,text)');`
4. 1021: `select to_regprocedure('public.agentproof_enqueue_workspace_analysis_job(jsonb)');`
5. 1015: `select 1 from information_schema.columns where table_name='agentproof_tenant_repository_grants' and column_name='report_language';`
6. 1018: `select to_regclass('public.agentproof_mobile_push_devices');`
7. 예산 config: `select config->'prices' ? 'anthropic/claude-haiku-5-5', config->>'validUntil' from public.agentproof_paid_budget_settings;`
8. 나머지는 `docs/account-deletion-production-check.sql`(신고 테이블 포함)로 본다. `D7-migration-compare.sql`은 이력 테이블만 보고 1120·1204가 빠져 있다.

빠진 것을 적용할 때는 1120, 1204(1115 확인 후) 순서로 각 파일을 한 번만 실행한다.

## D. 배포

| 항목 | 저장소 기준 |
|---|---|
| 배포 방식 | Vercel CLI 수동 배포·승격(`work-log.md` 1063·1529·1619행). Git 연동 자동 배포 근거 없음, `.vercel/` 없음 |
| GitHub Actions | `ci.yml`은 테스트·타입·빌드만. 배포 안 함 |
| 함수 시간 | 분석 라우트 `maxDuration=300`. 프로젝트 기본 300초(fluid, `work-log.md` 1074행) |
| 크론 | `/api/cron/analysis-jobs/run` 05:00, `/reports/cleanup` 09:00, `/github-sessions/cleanup` 09:15(UTC, 하루 1회) |
| `vercel.json` env | `AGENTPROOF_GENERAL_PR_OBSERVATION_MODE=advisory` |

첫 배포에서 깨질 수 있는 것:

- 목적 분석 마감 300초는 목적 단계 시작부터 센다(`purpose-assessment.ts` 80행). GitHub 수집 시간이 더해지면 함수 300초 한도가 먼저 와서 실패가 저장되지 않고 끊길 수 있다. 확인 필요. E85 연습 최대는 205초였다.
- 예산 가격 미설정, 1120 미적용, Anthropic 키·확인 스위치 미설정은 모두 분석 실패로 나타난다.
- `/api/experiments/writer`(DeepSeek 실험)가 운영에도 배포된다. 키가 없으면 503이다.
- 큐가 꺼져 있고 Gemini 키가 남아 있으면 자동 분석이 Claude가 아닌 Gemini 탐색을 쓴다.
- 운영의 실제 env 값은 Vercel API가 비밀값을 비워서 보여줘 확인할 수 없다(`deployment-smoke.md` 2026-09-23 절).

## E. 정책·스토어 문서 변경

| 파일 | 전 → 후 |
|---|---|
| PrivacyPolicy.tsx(한) | "PR 목적, 선택한 코드 구간" → "PR 제목·설명, 연결된 이슈 본문, 변경 diff와 선택한 코드 구간" |
| PrivacyPolicy.tsx(한) | (없음) → "판정은 AI가 자동으로 작성하며 틀릴 수 있습니다" |
| PrivacyPolicy.tsx(한) | "PR·코드·검사 자료" → "PR·이슈·코드·검사 자료" |
| PrivacyPolicy.tsx(영) | 위 세 줄과 같은 변경 |
| D1(한·영) | (없음) → 판정 자동·오류 가능·근거 확인·신고 문단 |
| D2 | (없음) → 다른 AI 공급자 조건 행 |
| D8 | 새 문서: Data safety·소개문·스크린샷·심사·비공개 테스트 |
| README(스토어) | D8 링크 |
| mobile/README.md | OpenAI 정책 설명이 과거 기록임을 표시 |
| .env.example | ★변수 설명 보완, 누락 운영 변수 추가 |

대조했지만 바꾸지 않은 것:

- 운영자 Renggyu와 연락처, 30일 삭제 처리는 코드·문서와 맞다. 30일 이행 자체는 운영 약속이라 코드로 확인할 수 없다.
- 신고 저장 항목(500자, 비밀값 가림, 계정 삭제 시 삭제)은 마이그레이션·코드와 일치한다.
- push(APNs·FCM, 7일 정리)는 `mobile-push.ts`와 일치한다.
- 삭제 화면의 "daily cleanup"은 `github-sessions/cleanup` 크론이 `agentproof_continue_personal_deletions`를 부르는 것과 일치한다.
- Anthropic 보관·학습 문장은 기존 공식 문서 링크의 내용만 두었다. 다시 열어 보지는 않았다(확인 필요).
- 확인 필요: 정책의 처리업체 목록은 B의 권장 상태(Google·OpenAI 키 제거)를 전제로 맞다. 키가 남아 있으면 정책이 실제와 다르다.

## 내가 할 일

**환경 변수**
1. Vercel 운영에서 `GEMINI_API_KEY`·`AI_GATEWAY_API_KEY`·`OPENAI_API_KEY`·`OPENAI_MODEL`·`AGENTPROOF_LLM_TOKEN`을 지운다.
2. `ANTHROPIC_API_KEY`를 넣고 계약 확인 후 `AGENTPROOF_ANTHROPIC_PURPOSE_CONTRACT_CONFIRMED=1`.
3. `AGENTPROOF_SELF_SERVICE_DELETION_ENABLED=true`, `AGENTPROOF_ANALYSIS_JOB_QUEUE_ENABLED=true`를 확인한다.
4. push를 쓰면 `AGENTPROOF_FCM_*`를 넣고 `google-services.json`을 빌드에 넣는다.

**DB**
5. C절 확인 쿼리 1~7을 실행한다.
6. 1120이 없으면 적용, 이어서 1115 확인 후 1204를 적용한다.
7. Anthropic 공식 단가로 `anthropic/claude-haiku-5-5` 가격과 `callReserveKrw`, `validUntil`을 config에 넣는다.

**스토어**
8. 심사용 GitHub 계정·공개 샘플 저장소·PR을 만들고 보고서를 저장한다.
9. 실제 화면으로 스크린샷을 다시 찍는다(D8 3절).
10. Data safety를 D8 표로 입력하고 처리업체 계약을 확인한다.
11. 서명 AAB를 Closed testing에 올린다.

**테스터**
12. 15~18명을 초대하고 12명 이상 연속 14일 유지를 기록한다.
13. 충족 후 Production 접근을 신청한다.

## 2026-12-11 운영 반영 기록

소유자 승인(환경 변수·운영 DB 마이그레이션·새 스위치)에 따라 이 컴퓨터에서 반영했다. 코드 배포는 하지 않았다. 기록: `~/.codex/artifacts/agentproof-ops/2026-12-11-*.json`.

| 항목 | 결과 |
|---|---|
| Vercel Production에서 `AI_GATEWAY_API_KEY`·`OPENAI_API_KEY`·`OPENAI_MODEL`·`AGENTPROOF_LLM_TOKEN` 제거 | 완료(Preview는 그대로) |
| `ANTHROPIC_API_KEY`·계약 확인·삭제·큐 스위치 | 이미 있음, 값은 확인 못 함 |
| 새 스위치 3개 | 설정하지 않음(코드 기본값) |
| 마이그레이션 1120·1204, 예산 단가 | 못 함: 운영 DB 로그인 실패. SQL은 `~/.codex/artifacts/agentproof-ops/2026-12-11-owner-sql.md` |

주의: 지금 운영 중인 11/17 배포를 다시 배포하면 지운 키 때문에 분석이 깨질 수 있다. 다음 배포는 Claude 경로 코드여야 하고, 그 전에 1120·1204·예산 단가가 먼저 들어가야 한다.
