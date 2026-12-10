# E85 Claude 맞춤 재설계 (2026-12-10)

근거: `~/.codex/artifacts/agentproof-e85-measurement/diagnosis-20261210.md`. 기준 커밋 `e45f5a18`.
사용자 결정(2026-12-10): Claude 경로의 지시문 동결 해제, 저장 사유 값 추가 허용, 환경 변수 추가 허용.
유지하는 것: GPT 경로(지시문·양식·정산)는 그대로, 연습 사례 문장에 맞춘 수정 금지, 봉인 시험지는 승인 뒤 고정 커밋에서 1회.

## 0. 무엇을 고치나

| 원인 | 증거(같은 8건, Claude/GPT) | 고치는 단계 |
|---|---|---|
| 목적을 잘게 쪼갬 | 목적 23/12, 조건 판정 87/35 | S1 |
| 한 호출이 전 행을 판정, 생각이 출력 상한 소진 | 판정 출력 1.4만~3.3만, a-09 시간 초과 | S3 |
| 요청마다 다른 양식, 미지원 제한 | 400 2종, 형식 실패 1종 | S3(판정), S4(작성) |
| 캐시 금지 | 캐시 토큰이 있으면 정산 거부 | S2 |
| 작성이 비용의 44% | 건당 약 43원 | S4 |
| 연결 이슈 비교 누락 | 부합→확인 필요 5건/0건 | S3 |

## 1. 성공 기준 (구현 전에 고정)

측정 대상은 연습 입력(E81 a-묶음)이고 기준선은 E83 GPT 기록과 E85 p85r이다. 기준은 사례 문장이 아니라 집계 수치다.

### S0 측정 도구 (제품 코드 변경 없음)
- 목적 단계만 실행하는 실행기가 있고, 건당 목적 항목 수·조건 수를 낸다.
- 호출 기록에 캐시 읽기·쓰기 토큰, 구간 이름, stop_reason이 남는다.
- compare.py가 구간별 시간·출력 토큰·캐시 적중률·판정 분포를 낸다.

### S1 목적 지시문 (Claude 전용)
- 연습 24건 목적 단계만 실행(약 70원): 목적 항목 수 합계가 GPT의 1.25배 이하(현재 1.9배), 조건·예외 수 합계가 GPT의 1.5배 이하(현재 2.5배).
- (2026-12-10 보정) 비교 대상은 GPT의 최종 행 수다. GPT는 후보를 판정 단계에서 다시 묶으므로 후보 수가 아니라 행 수가 맞는 기준이다. 항목 수 합계가 GPT 행 수의 0.9~1.25배. 첫 실행(`s1-purpose`)은 0.76배(31/41)로 너무 합쳐서, 숫자 유도 문구("fewest", "one to three")를 빼고 1회 조정했다. 이후 추가 조정은 하지 않는다.
- 항목이 0개인 건 0, 형식 실패 0.
- GPT 지시문 해시는 그대로(동결 테스트 유지), Claude 지시문 해시를 새로 고정.

### S2 캐시 정산
- 캐시 토큰이 있는 Claude 사용량이 `입력 + 올림(1.25×쓰기) + 올림(0.1×읽기)`의 입력 환산으로 정산된다(단위 테스트). 1시간 캐시 쓰기(2×) 등 알 수 없는 항목이 있으면 지금처럼 미확인.
- 캐시가 없는 응답의 정산 금액은 변하지 않는다.

### S3 판정을 목적 항목 단위 병렬 호출로
- a-04·a-09(큰 건) 실제 실행: 완성, 판정 구간 60초 이하(현재 87초·초과), 전체 200초 이하, max_tokens 종료 0.
- 항목 호출당 출력 중앙값 8,000토큰 이하, 상한 16,384.
- 뒤따르는 항목 호출의 캐시 읽기 토큰이 그 호출 입력의 50% 이상.
- 보낸 판정 양식이 서로 다른 두 PR에서 바이트 동일(단위 테스트). "compiled grammar is too large" 0.
- 기존 로컬 검사(양식·출처·조건 게이트·이중 판정 합의)는 그대로 통과해야 저장된다.
- 한 항목의 한 표본이 실패해도 보고서는 완성되고 그 행만 확인 필요가 된다(단위 테스트).
- 같은 8건: 연결 이슈 비교 누락으로 낮춰진 판정 1건 이하(현재 5).

### S4 작성
- 작성 거절이 보고서 실패가 아니라 "작성 불가" 제한 상태(`provider_refusal`)로 저장되고 화면·내보내기 문구가 한·영으로 나온다(단위 테스트).
- 작성 양식이 서로 다른 두 PR에서 바이트 동일.
- 같은 분석 4건에 Sonnet high / Sonnet medium / Haiku high로 작성한 결과를 나란히 낸다(약 200원). 기본값은 형식 통과율 100%·자른 횟수 0인 설정 중 가장 싼 것으로 하되, 글 품질은 사용자가 읽고 확정한다.

### S5 통합 (전체 24건 전 관문)
같은 8건(a-01~a-08) + a-09:
- 9건 모두 완성, 최대 200초.
- 평균 시간이 GPT 평균(91초) 이하, 평균 비용이 GPT의 1.5배(50원) 이하.
- 대응되는 9쌍: 오답 0, 정답 7 이상(현재 4).
- 확인 필요 행 비율 35% 이하(현재 60%, GPT 18%).
통과하면 사용자에게 보고하고 전체 24건 예산 승인을 받는다. 미달이면 미달 항목과 원인을 보고하고 멈춘다.

## 2. 설계

### S1 목적 지시문
Claude 경로에서만 목적 지시문의 두 곳을 바꾼다. 나머지 문장(ID·sourceRefs·비교 기준 계약)은 그대로 둔다.

바꾸는 문장 1 — `Use one clause for one intended rule or outcome.` 대신:
> A clause is one row of the final report: one requested change that a reviewer accepts or rejects as a whole. Give each independently requested outcome its own clause: when the author lists several changes that could each be delivered or rejected without the others, write one clause for each. Supporting work that the author mentions only in general terms (that tests, documentation or a changelog entry were added) is context: it gets no clause of its own, unless it is itself the requested change, and is not restated inside a clause. A specific statement about the change (a named file, test, function, option, value or behavior) belongs to the clause of the change it describes and stays in expectedObservable as the author stated it. Record what the description says, not what would make it consistent: never reword, soften or drop a specific statement because it disagrees with the title, with another statement or with what seems likely, and when two statements about the same thing disagree, keep both in that clause. Write each expectedObservable in at most three sentences and under 500 characters. When a change has more specific statements than fit, keep the ones a reviewer could check against the code and find wrong, leave out restatement and explanation, and do not add clauses or write a longer sentence to hold the rest.

바꾸는 문장 2 — `Include explicit requirements that existing behavior remain unchanged in conditions or exceptions.` 뒤에 추가:
> Use a condition or exception only for a qualifier the author states that limits when the requested change applies, or that names behavior of this repository's code which the change must leave as it was. Reasons, premises, behavior of external systems or tools, usage advice and background are context, not conditions or exceptions. Do not turn steps, parts or details of the change itself into conditions.

근거는 집계(항목 1.9배, 대응 행이 없던 Claude 행이 시험·문서·릴리스 노트 행)이며 특정 사례 문장을 넣지 않는다.

### S2 캐시 정산
`readAnthropicUsage`가 캐시 토큰을 입력 환산해 `{input, output}`으로 돌려준다. 정산 구조(PaidUsage)는 바꾸지 않는다. 올림을 써서 실제보다 적게 잡히지 않는다. `cache_creation`의 세부 항목에 5분 쓰기 외의 값이 있으면 미확인으로 둔다.

### S3 판정 항목 단위 병렬 호출 (Claude 경로)
1. 요청 구성: 공통 앞부분(system + sources·spec·evidence·coverage)은 모든 호출에서 바이트 동일. 마지막 블록에 `focus: {clauseId}`만 다르다. 공통 앞부분 끝에 `cache_control: {type: 'ephemeral'}`.
2. 지시문: 기존 판정 지시문에서 묶기 문장 두 개(`Group variants … separate.`, `Assign each candidate exactly once to a unit or context.`)를 아래로 바꾼다. 다른 규칙 문장은 서버 검사와 짝이라 그대로 둔다.
   > This request judges one candidate, focus.clauseId. Return exactly one unit whose candidateClauseIds is [focus.clauseId], or no unit and contextClauseIds [focus.clauseId] when it is only background or process. The other candidates in spec are judged in separate requests: do not judge, group or mention them, and leave them out of units and contextClauseIds. Evidence is shared, so cite any supplied evidence that bears on this candidate. Every specific statement in the candidate (a named file, test, function, option, value or behavior) is part of what is judged, not an implementation detail: when supplied evidence shows the code does something different, the unit is contradicts with that evidence in counterEvidenceRefs, and when no supplied evidence shows it either way, the unit is unknown.
3. 양식: 요청에서 온 ID 목록(enum)을 넣지 않는 고정 양식. ID는 받은 뒤 로컬 전체 양식으로 검사한다. 배열 안의 모르는 ID는 검사 전에 빼고 개수를 `restore`로 기록한다(최소 개수를 깨면 빼지 않는다). 단일 ID 칸이 틀리면 그 호출만 1회 다시 요청한다.
4. 캐시 예열: 표본·항목 호출을 내보내기 전에 같은 앞부분·같은 thinking·effort·양식으로 `max_tokens: 1` 요청을 1회 보낸다. 응답을 받은 뒤 항목 호출을 모두 병렬로 보낸다. 실제 실행에서 캐시 읽기가 0이면 이 방식은 실패로 보고 "첫 항목 호출 완료 후 나머지 병렬"로 바꾼다.
5. 합치기: 표본별로 항목 답을 `{units: […], contextClauseIds: […]}`로 이어 붙여 기존 `validateAssessment`와 이중 판정 합의에 그대로 넣는다. 묶음은 항상 항목 1개다.
6. 실패 격리: 항목 호출이 1회 재요청 뒤에도 실패(양식·max_tokens·거절)하면 그 표본의 그 항목을 `implementation: unknown`인 최소 단위로 채우고 제한 `assess_member_incomplete`를 남긴다. 예산·취소·접근 실패는 지금처럼 전체를 멈춘다.
7. 한도: 항목 호출 `max_tokens` 16,384. 호출 상한은 `12 + 4×항목 수`(예열 포함). 항목 호출 예약액은 상한에 맞춰 재계산(입력 8만·출력 16,384 기준)해 동시 예약 합이 분석 한도를 넘지 않게 한다.
8. 스위치: `AGENTPROOF_CLAUDE_ASSESS_FANOUT=0`이면 이전 한 번 호출 방식.

### S4 작성
- 작성 양식에서 요청 ID 목록을 빼고 고정한다(S3-3과 같은 규칙, 행 결합 검사는 그대로).
- 저장 사유에 `provider_refusal` 추가: 양식(`purpose-summary.ts`), 타입, 화면·내보내기 문구(한·영), 작성 거절 시 `writerFallback='provider_refusal'`.
- 실험용 스위치: `AGENTPROOF_CLAUDE_WRITER_MODEL`(haiku|sonnet), `AGENTPROOF_CLAUDE_WRITER_EFFORT`(medium|high). 기본값은 현재(sonnet, high)이고 비교 결과로 바꾼다.

## 3. 진행 순서와 담당

| 단계 | 구현 | 유료 확인 |
|---|---|---|
| S0 | 하위 에이전트(Sonnet) | — |
| S1 | 하위 에이전트(Sonnet) | 목적만 24건, 약 70원 |
| S2 | 하위 에이전트(Sonnet) | — |
| S3 | 하위 에이전트(Opus) | a-04·a-09, 약 250원 |
| S4 | 하위 에이전트(Sonnet) | 작성 비교 4건, 약 200원 |
| S5 | 감독 세션 | 9건, 약 500원 |

감독 세션이 단계마다 diff 검토·전체 테스트·커밋·PIN 고정을 한다. 유료 합계 약 1,000원(승인 잔액 토큰가 약 1,230원 안). 첫 실패에서 멈춘다.

## 4. 하지 않는 것
- 근거 찾기를 도구 호출 대화로 바꾸는 것, 근거 찾기 캐시: S5에서 비용 기준이 미달일 때만 다음 후보.
- 이중 판정 합의 규칙, 서버 게이트, 저장 형식(사유 값 1개 추가 외) 변경.
- 운영 배포.

## 5. S7 (2026-12-10 추가)
통합 확인에서 남은 확인 필요의 원인을 원문으로 분류했다(유지 조건 확인 필요 7건): 근거가 양쪽 다 있는데 표본이 갈림 2, PR이 건드리지 않은 코드에 대한 진술 2, 전제·외부 동작처럼 코드로 확인할 수 없는 진술 3. 서버 검사가 낮춘 것은 0건이다. 조치: (1) 선택된 head 근거가 걸친 변경 hunk의 base 쪽을 서버가 함께 읽는다(모델 호출 없음, 기존 한도 안). (2) Claude 목적 지시문의 조건 문장을 "요청된 변경이 적용되는 범위를 제한하거나, 이 저장소 코드의 동작 중 그대로 둬야 하는 것"으로 좁히고 이유·전제·외부 시스템 동작·사용 안내·배경은 조건이 아니라고 적었다. 기준(게이트)은 바꾸지 않았다.

## 6. S8 (2026-12-10 추가, 39건 결과에 따른 수정)
39건 채점 대조에서 설명-코드 불일치 17건 중 7건을 놓쳤다(목적 단계가 고쳐 쓰거나 뺌 4, 항목 판정이 구체 주장을 세부로 넘김 2, 한 표본의 불일치 메모가 병합에서 사라짐 1). 조치: (1) Claude 목적 지시문 — 일반적인 보조 작업 언급은 맥락으로 두고 항목 문장에 다시 적지 않는다. 구체적 진술(이름이 있는 파일·테스트·함수·옵션·값·동작)은 작성자가 적은 그대로 남기고, 서로 어긋나는 진술은 맞추지 말고 둘 다 남긴다. (2) Claude 항목 판정 지시문 — 항목 안의 구체적 진술은 판정 대상이며, 근거가 다르게 보이면 불일치, 근거가 없으면 확인 필요. (3) 한 표본이 불일치를 지적하면 병합 결과가 확인 필요여도 그 지적을 화면에 남긴다. (4) 작성기가 행을 빠뜨리면 1회 재요청하고, 다시 실패하면 분석 결과만 보여 주는 제한 보고서로 저장한다. 성공 기준(39건 재실행): 틀린 부합 0, 반례 놓침 3 이하, 완성 38 이상, 평균 시간·비용이 GPT 이하, 확인 필요·조건 남음 행 비율이 이번 실행(52%)보다 10%p 넘게 늘지 않을 것.

## 7. S8 지시문 되돌림 (2026-12-10)
39건 재실행에서 S8의 목적·항목 판정 지시문 수정은 반례 놓침을 7→6으로 줄였지만 과소 판정 17→32, 틀린 부합 1→2, 틀린 불일치 0→1, 행 60→92를 가져왔다. 사용자 결정으로 두 지시문을 `1aec55ae` 상태로 되돌린다(이 문서 2절·6절에 적힌 S8 문장은 더 이상 적용되지 않는다). 유지하는 것: 한 표본의 불일치 지적 표시(sampleConflict), 작성 무효 답 재요청과 `writer_invalid` 제한 보고서, 작성 행을 필수 속성으로 보내는 양식, 양식 설명의 글자 수 제한.
