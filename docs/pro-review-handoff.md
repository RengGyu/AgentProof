# Pro 전달: 다음 설계·검증 우선순위

기준일: 2026-11-13. 요청은 연구·설계 검토이며 구현/유료 실행 승인이 아니다.

## 먼저 읽을 것

1. [최근 결과 요약](latest-results-summary.md)와 [집계 JSON](verification/2026-11-13-pro-handoff/aggregate-evidence.json).
2. 표시 변경 커밋 `a9e680afec765fb1dc38cad92346317eef120de1`의4파일 diff. 분석 평가 baseline `afd9e320795ca15e7ffceecdf37c345eb47b6e97`과 구분한다.
3. 아래 코드 지도에서 제안과 직접 관련된 함수만 확인한다. 전체 과거 실험 이력·평가 사례 목록은 처음부터 읽지 않는다.

저장소: `https://github.com/RengGyu/AgentProof`, 작업 브랜치: `codex/claude-image-design-20261022`. 로컬 커밋과 GitHub 반영 여부는 별개다. 지정 커밋이 열리지 않으면 첨부 묶음의 `MANIFEST.json`과 파일을 기준으로 검토하고, 다른 브랜치 코드를 같은 버전으로 취급하지 않는다.

## 코드 지도

| 질문 | 시작 파일·함수 |
|---|---|
| 운영 연결·분석/작성 권한 | `src/lib/purpose-runtime.ts`의 `createRuntimePurposeOptions`, `src/lib/purpose-assessment.ts`의 `assessPurpose` |
| 수집 범위·마감·보충 읽기 | `src/lib/purpose-localization.ts`의 `localizePurpose` |
| 분석 호출·JSON/usage·마감 | `src/lib/purpose-provider.ts`의 `createPurposeProvider`, `src/lib/purpose-timeout.ts`의 `purposeDeadline` |
| 작성 실패·정보 전달 | `src/lib/purpose-reader-writing.ts`의 `prepareWriter`, `projectRowsWriter`, `createPurposeReaderWriter`; `src/lib/purpose-language.ts`의 `assertPurposeLanguage` |
| 판정·근거 계약 | `src/lib/purpose-contract.ts`의 `normalizePurposeUnitsV2`, `src/lib/purpose-source-assessment.ts`의 `sourceFitImplementation` |
| 상단 표시·복사 | `src/lib/shared-report-copy.ts`의 `purposeTableRows`, `formatPurposeReview`; `src/components/ReportTopSummary.tsx`의 `rowBody`와 표 renderer; `src/components/purpose-table.test.tsx` |
| 재시도를 제안할 때의 비용 경계 | `src/lib/paid-budget.ts`의 `paidProviderCall`과 사용량 미확정 처리 |

기존 [출시 방향 문서](2026-11-10-launch-direction.md)의3.3/3.4는 당시 평가 설계,8절은 그 결과와 후속이다. 제안 기준과 실행 결과를 혼동하지 않는다.

## 복사할 프롬프트

```text
AgentProof의 다음 작업을 설계·검증 관점에서 검토해 줘. 당장 코드를 고치지 말고, 가장 필요한 다음 구현 한 묶음과 이를 검증할 방법을 정해 줘.

목표
AI 생성 PR에서 ‘목적 | 실제 수정 | 수집 소스 기준 부합’을 빠르게 이해하고, 판단 이유와 소스 근거를 확인하는 evidence report다. 결정적 근거를 우선하고, 소스 판단·실제 실행·추정을 구분한다. 일반 AI 코드 리뷰 기능을 넓히는 것이 목표는 아니다.

읽을 자료
- 저장소 RengGyu/AgentProof, 브랜치 codex/claude-image-design-20261022.
- docs/latest-results-summary.md, docs/verification/2026-11-13-pro-handoff/aggregate-evidence.json, docs/pro-review-handoff.md의 코드 지도 순으로 읽어 줘.
- 평가 코드 afd9e320795ca15e7ffceecdf37c345eb47b6e97, 후속 화면 코드 a9e680afec765fb1dc38cad92346317eef120de1을 구분해 줘.
- 지정 커밋에 접근하지 못하면 첨부 ZIP의 MANIFEST.json과 고정 파일을 사용하고 접근 한계를 밝혀 줘. main이나 기억으로 최신 코드를 대신하지 마.

현재 결과
- 공개 PR20개+본문 한 문장 반례6개를2회씩 실행. 재시도 없이52회 중43완성·8실패·과거중단1, 완성률82.7%로95% 기준 미달.
- 실패8건은 작성 거부2·언어 불일치2·스키마 오류1·시간 초과3. 이를 모두 같은 재시도 대상으로 보지 마.
- 완성43개에서 틀린 소스 부합0·핵심 사실 오류0. 핵심 누락은 원 채점 합의1·차이1, 후속 감독자 판단은 총2. 소스 기반 모델 주석이며 독립 인간 gold는 아님.
- 반례11/12회 완성: 불일치4·확인 필요7. 고유6사례의 반복이고 반례의 나머지 문장은 원래 뜻을 남겨, 일반 정확도를 주장할 수 없음.
- 자연 PR 크기별 미완성은 소형0/16·중형5/16·대형3/8회. 대형8회 중 나머지4회는 모든 행이 확인 필요,1회만 부합 행이 있음. 판정 유보를 정답으로 간주하지 마.
- 완성된 자연 PR13쌍 중4쌍의 표시 판정 종류 집합이 달라짐. 사실별 판정 정확도를 직접 잰 수치는 아님.
-180초 내 완성36/52, 완성분P90 약196초. ‘대부분3분’은 수치 합격선이 없었음.
- 최근 변경은 저장 메모의 상단 표시·복사·모바일 여백·중복 제거뿐. 전체4698테스트 통과·타입검사 통과지만 분석/프롬프트/판정은 그대로이고, 완성률·의미 정확도 개선 근거는 아님.
- 전용 메모 없는23행에도 관련 문구가 독자용 설명15·원분석8에 남음. 표시 필드 부재를 곧바로 작성 단계의 유실 원인으로 단정하지 마.
- 사용자는 바뀐 메모4행 미리보기를 봤음. 공식90초 독해 응답·정답률은 아직 없으므로 독해 성공으로 세지 마.

검토 요청
1. 다음 작업 후보를 최대3개 비교하고 하나를 우선 추천해 줘. 완성률, 설명 가능한 판정 유보, 대형 PR 지원 중 무엇을 먼저 풀지 근거와 함께 판단해 줘. 원인 미확정 부분에는 가장 싼 구분 실험을 제안해 줘.
2. 추천한 한 묶음의 입출력·상태 전이·수정 파일/함수·실패 동작·완료 기준을 구체화해 줘. 재시도를 제안하면 의미상 작성 거부와 형식/언어 오류를 구분하고, 전체 마감·최대 추가 비용·취소·usage 미확정을 함께 다뤄 줘. 근거 없이 파일 수 차단값을 정하지 마.
3. 새 PR·새 반례로 변경 전후를 비교하는 최소 평가를 설계해 줘. 표본 단위/반복, 사전 정답·합격선·중단 규칙을 정하고, 실패·유보·틀린 부합·핵심 누락·시간·비용을 따로 봐 줘. 사람의 표시 이해와 소스 정확도도 분리해 줘.

제약과 답변 형식
- 기존 사례명·정답·인용 위치에 맞춘 패치나 규칙을 만들지 마. 원43보고서와 사례별 gold는 제공하지 않으므로 원 사례의 정답을 독립 검증했다고 말하지 마.
- 더 읽기, 분석/작성 분리, 프롬프트·예시 변경, 구조화 facts는 과거 소표본에서 이미 시도했어. 재제안하면 현행 구조와 어떤 메커니즘이 달라지는지 밝혀 줘. 작은 표본의 실패를 영구 금지 근거로 삼지도 마.
- 테스트/스키마 통과, 짧은 문장, 적은 토큰을 의미 정확도나 독해 개선으로 대체하지 마. 추가 유료 실행·모델 교체·학습 도입은 아직 승인되지 않았어.
- 확인한 코드 사실 / 집계가 뒷받침하는 관찰 / 가설을 나눠 줘. 외부 연구가 필요하면 관련성이 높은 공식 문서·원논문만 소수 인용하고 적용 한계를 밝혀 줘.
- 답은 ‘핵심 진단 → 우선순위 표(최대3개) → 추천 구현 한 묶음 → 최소 검증 절차 → 우리가 결정할 사항(최대3개)’ 순서로 간결하게 줘. 포괄적인 재설계나 일반론 목록은 빼 줘.
```
