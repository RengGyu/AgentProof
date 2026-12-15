# LLM·근거 수집·보고서 출력 실험 이력

최종 갱신: 2026-11-14 (실제8입력 E56·종료안내 E58·사용자페이지 E59·소스 정확성 정적 대조 E60; 새 지시문의 실제 효과 미측정). **설계·구현·수정·추가 실험의 방향을 제안하기 전에 감독자가 이 파일을 먼저 읽는다.** 관련 원기록을 확인한 뒤 기존 방식과 무엇이 같은지, 실제로 무엇이 다른지 설명한다. 결과를 새 이름으로 바꿔 재제안하지 않는다.

## 목표와 읽는 법

- 목표: **PR 목적 | 실제 수정 | 수집 소스 기준 부합**을 한눈에 이해하고, 행을 열면 필요한 조건·설명·정확한 근거를 확인. 실행하지 않았다는 이유만으로 소스 부합도를 낮추지 않으며, 정적 테스트를 실행 성공으로 표현하지 않음.
- 짧게 보이도록 조건을 지우거나, UI에서 접거나, schema를 통과한 것만으로 의미 정확성·가독성 개선을 주장하지 않음.
- 아래는 보존된 `docs/work-log.md`, 프로젝트 평가 자료, 로컬 실험 보고서, 이 대화에서 확인된 방법을 **원리별로 묶은 목록**이다. 모든 과거 원문/삭제된 tmp의 복원이 아님. 빠진 기록을 발견하면 같은 파일에 보완한다.
- `W번호` = [작업 로그](work-log.md)의 해당 줄 부근 제목/기록. 줄이 바뀌면 날짜·제목으로 검색. `A/경로` = `/Users/jeonggyuju/.codex/artifacts/경로`; 디렉터리 표기는 기본적으로 `result.md`를 읽고 필요할 때 metrics/diff/실출력을 확인.
- **실험 당시 상태와 현재 활성 코드·배포는 별개.** 미채택 후보가 로컬에 남아 있을 수 있고, 과거 배포 기록이 최신 배포를 뜻하지 않는다. 현행 연결 여부는 코드와 설정을 별도로 확인한다.
- `미채택/철회`는 그 시험에서 채택 근거가 부족했다는 뜻이지 원리가 영구적으로 불가능하다는 뜻이 아님. `부분 확인`은 해당 조건의 효과이며 일반 정확도 보장이 아님. `구현만/연구만`을 실제 효과로 승격하지 않음.

## 먼저 확인할 반복 위험

1. **“제한적으로 필요한 코드/정의/호출부를 더 읽자”는 새 방법이 아니다.** E03–E14에서 구현·비교·철회·범위 축소를 이미 거쳤다. 특히 10/07 browse/search/JS·TS 정의·참조 읽기가 있었고, 10/11 변경 파일 전용 제한은 당시 사용자 지정 범위에 따른 의도적 축소였다. 단순 누락 버그로 취급하지 않는다.
2. **“분석과 작성을 나누자”, “한 번에 만들자” 모두 기존 방식이다.** E15–E17, E47–E49의 입력·목적/판정 수정 권한·인용 경계 차이를 확인한다. 호출 수만 바꾸면 새로운 구조가 되지 않는다.
3. **“더 짧게/핵심 먼저/조건 분리/예시 추가”는 구분이 필요하다.** 문체 지시·필드 분리는 반복 시험했다. 현재 활성 단계의 검증된 완성 입출력 few-shot은 연구 후보이며, 예전 summary의 일반 예시와 같다고도 다르다고도 단정하지 않는다.
4. **원문 제공, 선택→작성, formal facts, 첫 문장 표시도 이미 시도했다.** E33–E43. 새 이름으로 재포장하지 않는다.
5. 최근 E49는 **사람이 빠진 구간을 채운 진단**이다. 자동 수집 개선을 구현한 것도, 새 PR에서 성공한 것도 아니다. 이를 근거로 같은 제한 수집을 새 해결책처럼 권한 이전 설명은 정정한다.

## A. 초기 분류·근거 선택·읽기 구조

| ID / 시기 | 이미 한 방식 | 결과·한계 / 이후 판단 | 근거 |
|---|---|---|---|
| E01 · 09/14–15 | 원문 span의 requirement/non-requirement/ambiguous, intent/implementation/process/reference 역할 분류; A/B/C·V0–V4·공개60PR 비교 | 실제 모델/오프라인 비교와 provisional label 준비. 사람 정답과 모델 라벨을 구분했고, 목적과 구현·과정 경계 오류가 남음. 일반 정확도/독립 gold 아님 | W70–145; `docs/verification/2026-09-14-public-60/`, `2026-09-14-public-60-bc/`, `2026-09-15-role-pilot/` |
| E02 · 09/15 | Issue 요구·PR 작성자 목적·단순 변경 요약 분리, assessment와 독립된 evidence 후보/첫 읽기 위치 표시, source/linked-first 평가 | 구조적으로 표시되도록 고쳤지만 카드/파일 존재는 목적 연결 정확도가 아님. 출처 라벨과 first-inspection 품질은 별도 평가 | W3–69, W147 이후; `docs/verification/2026-09-15-pr-evidence-review/`, `2026-09-16-review-intent-retrieval/` |
| E03 · 10/03 | 목적 희귀어·경로·코드/테스트 우선순위, 파일/디렉터리 interleave, lexical 후보 및 exact-head 원문 읽기 | 관련 파일 도달 개선. compaction·목적별 쿼리·snippet 선택 문제는 남음. live 모델 최종 의미 개선은 미검증 | W1053–1077 |
| E04 · 10/03 | 목적별 모듈·대응 테스트·상대 import 연결, 전체 제한 파일 검색, symbol/comment/큰 함수/guard·test-title 문맥 보존 | 실제 PR120 8읽기·16구간/48KB 안에서 핵심 서비스·테스트·observer 도달. 일부 테스트는 여전히 누락. **bounded 연결 근거 수집을 이미 구현**; provider mock이므로 모델 판단 성공 증거는 아님 | W1078–1091; 당시 tmp 현재 없음 |
| E05 · 10/04 | I=hunk 좌표, A=같은 읽은 파일 재검색, B=조건/예외별 코드·테스트 예약, C=TS guard→return/throw/assertion 문맥, E1=지침 축소; I+B 조합 | 일부 통제된 도달 개선, I+B 35/45 ranges·55/80 core. 문맥184줄 치환 등 손실과 실제 의미 효과 미확인. **10/05 정책 실험 철회**; 계측/byte 계산 등만 유지 | W1092–1123 |
| E06 · 10/05 | 조건/구현/테스트/context 역할별 slot 예약, novelty·query atom 보호, 중복 억제·대체 배분 | 동일16slot/48KB에서 진단점54/60→49/60, 기존 핵심 누락. 프로토타입 미채택. content 일치 overlap 병합·정확 UTF-8 비용 계산만 유지 | W1106–1123 |
| E07 · 10/06 | Jev 후보 추가/교체, 희귀 목적어 gain−잃은 coverage, 독립 보존 질문/0.8 gate A/B/C | 3/6PR 진행 후 core-loss 중단. C 3/3 no-op, B가 유일한 회귀 테스트를 버림. 최종 utilization 이득 없음. B 미추천·C 보류 | W1118–1134 |
| E08 · 10/07 | 이미 읽은 작은 파일의 전체 snapshot 보충(≤80줄/8KB), 기존 구간/ID·byte 한도 유지 | 실제 TS 오프라인 사례1–54→1–62, 빠진 assertion 도달. 의미·실모델·holdout 효과 미검증, 기본 OFF | W1130 부근 `complete small snapshot` |
| E09 · 10/07 | P1 출처/목적 closure→P2 고정/적응 근거→P3 신호 분리→P4 reducer; checker dispute 및 목적 누락 shadow | pilot closure 실패, B/C 확장7유효쌍 최종판정 이득0. 누락 경고의 자연 양성·recall 미확인. checker/경고가 자동 정확도 개선을 보인 것은 아님 | W1135–1158 |
| E10 · 10/07 | exact-SHA/tree/blob cache, bounded browse/inspect/literal search, loaded-relative JS/TS 정의·참조; 이전 구간 누적 보존 | 24PR 실비교: 189 generation/count, AI20 invalid-action fallback+1 text-piece rejection, 유효 AI선택0. witness R0/D50/76, K47/76, AI0/76. planner 이득 미입증. **정의/호출부를 읽는 도구 자체가 없었던 것이 아님**. Python/Go binding 미지원 | W1159–1170; tmp 원보고서 현재 없음 |
| E11 · 10/08–12 | 누적 explore→도구 없는 final1/checker0, 선택 근거 우선 packet, request별 ID enum, EOF clamp, phase/final-answer decoding, slim action/selection 계약 | schema·원문 전달·출처/phase 오류 수정은 확인. 모델 정확도 향상을 뜻하지 않음. parser/한도/무읽기 종료의 실패와 의미 실패를 구분 | W1171–1174, W1206–1215 |
| E12 · 10/10–11 | 단일 ID quote wire, exact interval/전체 unit, partial-blob 재읽기, cache/BOM/merge-base/서버 수집사실 보정 | 출처·blob 손상 오류 수정. 실모델에는 MAX_TOKENS·locate timeout·조건 누락이 남았고 복잡 코드의 matched 개선 미확인 | W1175–1193 |
| E13 · 10/11 | diff-first hunk·전후 좌표·질문 연계 추가 읽기, 변경 디렉터리/root search receipt, final coverage | 코드2실행 실패 뒤 문서1완성. 인용/범위 수정과 의미 개선은 별개. 이 역시 **diff 중심 + 필요한 추가 수집** 시도 | W1181–1193 |
| E14 · 10/11 | 사용자 지정 ‘목적→핵심 diff→소스 부합’으로 축소. downstream/예외경로/소비처 추적 제외, inspect/source·변경 파일만 허용, 하류 미독 자체로 unknown 금지 | 의도된 제품 범위 결정. 5PR×4모델 비교에서도 핵심 hunk 누락·context 과추출·과잉 판정·시간초과 잔존. 현재 변경 파일 전용 guard의 배경. 범위 확대는 기존 제외 사유를 먼저 대조 | W1200–1205 |

## B. 모델 분담·판단·계약·입력량

| ID / 시기 | 이미 한 방식 | 결과·한계 / 이후 판단 | 근거 |
|---|---|---|---|
| E15 · 10/11 이후 | 싼 purpose/locate + 다른 final provider, Sol/Gemini/Haiku/Luna 비교; 이후 Luna 분석·DeepSeek/Luna/Terra 작성 분리 | 역할/모델 분리는 이미 구현·시험. 초기3PR 완료와 동 packet Haiku 비교가 있었지만 독립 holdout 부족. 분리 자체가 선택 누락·의미 전파를 해결하지 않음 | W1187–1205; E21, E33, E48 |
| E16 · 10/24–26 | 목적당 한 규칙·action-level 설명, candidate 묶음 units_v1, member 조건/예외 보존, v2 readerPoints와 mechanism/test evidenceNotes 분리 | refs·member/counter 보존 계약·보고서 연결 구현. 독자 설명과 입증 과정을 필드로 나누는 시도도 이미 있었음. 실문장 가독성 해결 보장 아님 | W1389–1434 |
| E17 · 10/27–28 | 작성기 없는 v3 단일 final, unconfirmed 및 독자 지침 | PR45 같은 packet 77.1→63.6초, 필수 조건 보존. 기술 항목7·목적 밖 unknown3, 다른 사례 JSON/schema 실패. **NO_GO**. 단일 호출 자체를 새 방법으로 재추천하지 않음 | W1460–1468; tmp v3 원보고서 현재 없음 |
| E18 · 10/27–29 | final 중복 입력·evidence note 설명 중복 제거, hash/상수/metadata 전송 생략, freshness 수집1회, 읽은 완전 hunk patch 제거 | 오프라인 byte 감소. 실제2PR 누적 비교 입력155,360→157,661, 출력40,580→41,838로 전체 절감 실패; 추가 탐색이 절감을 상쇄. **동일 요청의 정확한 원인 분리 한계** | W1435, W1484–1491; A/diffevidence-dedup-e2e-sol-20261029 |
| E19 · 10/29 | 전체 patch 상시 주입 대신 inspect 선택 읽기, 작성자 출처 공통 metadata 문서별1회 | 첫 locate 재구성69,238→31,809B(-54.1%). 실제 입력 -27.3%이나 시간258.4→274.2초, 형 변환 예외 오류·writer unknown_pair. **품질 유지 최적화 NO_GO** | W1492; A/diffevidence-selective-input-sol-20261029, diffevidence-selective-e2e-sol-20261029 |
| E20 · 10/29 | provider 대기·입출력/추론별 병목 조사; 마지막 선택 호출 final 통합·상위 ID 서버 계산 후보 | writer 제외196.631→196.611초. PR7096 final 추론3,003→10,525·대기29.3→69.1초. 내부 추론 증가 원인 미확정. 후보 효과 미검증 | A/diffevidence-analysis-output-audit-astra-20261029 |
| E21 · 10/29 | 동일2PR 및 신규3PR의 DeepSeek↔Luna 분석 비교 | 2건 출력 -60.1%지만 EN은 느림. 신규3PR 합 시간 -27.2%·입력 -18.8%·출력 -68.6%; 둘 다 Pyright 제거 누락. 단회로 정확도 우위 입증 불가. 이후 Luna runtime 연결은 별도 구현 | A/diffevidence-luna-e2e-sol-20261029, diffevidence-three-pr-model-compare-sol-20261029, diffevidence-luna-runtime-sol-20261029 |
| E22 · 10/29 | Luna 분석+자유 요약, strict 최상위 anyOf를 object envelope로 운반·해제 | 최초 schema 사전 차단 후 실제2건 완료. Flask는 이미 있는 두 번째 수정 근거를 final이 못 합쳐 summary도 잘못 unknown. **모델/출력 연결 성공 ≠ 의미 성공** | A/diffevidence-luna-summary-e2e-sol-20261029 |
| E23 · 10/29 | final에서 candidate별 clauseIds 힌트 제거·공유 근거 사용, sentence 압박을 조건/분기 원칙으로 교체 | Flask6045·Fastify7137 문제 일부 개선. 새 Werkzeug3298은 purpose_summary_invalid. 전체 통과 아님 | A/diffevidence-shared-evidence-summary-sol-20261029 |
| E24 · 10/29 | 내부 탐색 오류와 저장 limitation enum 분리, 고정 검증 거절 사유 보존 | 계약 충돌 repro 실패→서명 통과, 실제3건 완성. 원 실패의 정확 원인은 미확정, 문서 설명을 동작으로 강화한 의미 오류는 남음 | A/diffevidence-completion-contract-sol-20261029 |
| E25 · 10/29 | 임시 counter를 final이 재분류하되 같은 candidate unit에 원 ID 보존 | 실제3쌍, 부당 counter 감소 입증 못함. Flask uWSGI에 없던 Eventlet 제거 설명, 다른2건 counter 없어 효과 미시험. **NO_GO** | A/diffevidence-counter-role-sol-20261029, diffevidence-counter-role-live-sol-20261029 |
| E26 · 10/29 | 중복 mechanism 해설 생성 제거, 새 v2 notes는 test 또는 빈 배열 | HTTPX/Uvicorn 같은 packet에서 mechanism5→0, 핵심·조건/refs 보존. 속도 일반화 불가, unknown→supports 범위 이동 주의. 중복 감소는 **부분 확인** | A/diffevidence-test-notes-sol-20261029, diffevidence-test-notes-live-sol-20261029 |
| E27 · 10/29 | 자유 요약 vs 주소 선택형 복사·refs 보존 | 3쌍 선택형7초대→3초대, 원문·미확인 보존. 긴 원문도 그대로여서 쉬운 요약 최종안 **NO_GO**. 자유형은 일부 상단 한정 생략 | A/diffevidence-selection-writer-sol-20261029 |
| E28 · 10/29–30 | Luna 자유 report-summary 제품 연결, 실제 기존3출력의 화면/상세/Copy 확인 | 로컬 연결·호환·UI 확인. 운영 PR49 실제로는 유지 동작을 나열하고 fixture 범위까지 상단에 올림. 소수 재생을 일반 출력 품질로 확대 해석하면 안 됨 | A/diffevidence-luna-summary-product-sol-20261029, diffevidence-pr49-report-audit-sol-20261030 |
| E29 · 10/29–30 | 8새PR+2회귀 고정10PR 전체 pipeline, 사실표 분리, 제품 SQL 격리 예산 | 첫 실행8/10완성. Flask 동반 수정 미독·Vitest 읽은 조건 누락·pytest 원문0 종료·Werk freshness 실패. 각각 수집/해석/실행 문제로 구분 | A/diffevidence-ten-pr-e2e-20261029, diffevidence-ten-pr-cause-astra-20261030 |
| E30 · 10/30 | 최초 무읽기 종료 금지(대상 있으면 inspect1–4), typed source 오류 사유/HTTP 보존 | 같은10PR 10/10생성·9소스대조 통과, Flask 환경 복원 잘못 설명 잔존. 입력221,577→310,952·출력58,058→74,903·시간806.9→984.2초. **완성률 개선과 정확도/비용 개선은 별개** | A/diffevidence-first-read-diagnostics-sol-20261030, diffevidence-first-read-e2e-sol-20261030 |

## C. 요약 지침·입력·출력 필드·표시

| ID / 시기 | 이미 한 방식 | 결과·한계 / 이후 판단 | 근거 |
|---|---|---|---|
| E31a · 10/28–30 | 새 동작 먼저, 유지 동작 병합/제외, 보통2–3문장, 목적당 한 문장·조건별 문장 분리, caveat 보존, 저 verbosity | 다수 지침 반복. 10/30 3round·24회에서는 held-out14→13문장이나1,855→1,937자, 주어 병합·의도 사실화·표현 강화. 후보 미채택/시작 지침 복원. “짧게 쓰라” 추가의 성공 근거 아님 | W1477–1483, W1540; A/diffevidence-summary-quality-claude-20261030 |
| E31b · 10/30 r2 | 변경 결과만 핵심, 유지 동작은 오해 방지에 필요한 때만, 새 결과의 분기만 분리; 의도 입력 숨기기는 별도1회 거절 | PR49 저장본4문장, 새 분석의 동일 입력 비교2→1문장. 신규 urllib3·Click 일부 개선. strict mode 의도 혼입·상위 조건 누락 잔존. 각1회·일반화 미확인 | A/diffevidence-summary-quality-claude-20261030/r2 |
| E31c · 10/30 r3 | 주장 출처를 인용 statement로만 한정, intent/title은 증거 아님 | strict mode 제거. 다른 urllib3에서는 주효과 OverflowError 해결이 본문에서 사라짐, 빈 리스트 효과도 누락. **회귀로 철회**, r2로 복원 | A/diffevidence-summary-quality-claude-20261030/r3 |
| E31d · 10/30 r4 | 근거가 지지하는 직접 결과를 쉬운 말로 허용, intent는 중요도 선택에만 사용 | 4회귀 중3통과·1부분, 새Click 정확. 일부 핵심 효과는 암시만 남음·private helper 선두. 해결 완료 아님 | A/diffevidence-summary-quality-claude-20261030/r4 |
| E32 · 10/31 | 변경 설명+소스 기준 부합; 핵심/부가 요구/실행·환경 범위 분리, 3단계 표시 helper | 실제5PR완성, Werk 범위 문제 일부 개선. Click 조건 누락·부작용 미탐, 긍정5PR만으로 반례 판정 미검증. 색/라벨 변경은 의미 보정 아님 | A/diffevidence-source-scope-20261031, diffevidence-report-scope-astra-20261031 |
| E33 · 11/01 | Luna 분석 고정→Terra/high+실제 참조 소스 요약. Click1건 뒤 기존10PR | 10/10형식·9내용통과/Flask 표현 보류. 모델+원문+지침의 묶음 비교라 순수 모델 효과 아님. 상위 상세 오류는 그대로 | A/diffevidence-terra-grounded-writer-20261101, diffevidence-terra-ten-summary-20261101 |
| E34 · 11/02 | purpose당 rows(change+notes), 고정 목적/판정/주소→server refs; 처음엔 소스 없음, 이후 exact ref 원문 제공 | 무소스8형식/7내용, Flask 상위 오류 반복. 소스 제공7/8수락·수락7내용 통과, Flask 거짓 note 제거. 입력9,530→35,489, 작성62.8→96.4초+조회18.1초. **writer 원문 제공은 이미 시행** | A/diffevidence-purpose-rows-claude-20261102 및 같은 묶음의 `source/result.md` |
| E35 · 11/02 | notes를 소스에 직접 있는 필수 한정으로 제한, 외부 library 추론/일반면책 금지; 고정 rejection 사유·주소 중복제거 | 8건 중7수락, notes에 모호/저가치 설명 남음. pydantic secret_pattern 오탐 원인 유형 확인. 입력23,057·출력4,864. 지침만으로 해결 아님 | A/diffevidence-purpose-rows-claude-20261102/fix |
| E36 · 11/02 | 정상 설정을 막는 보안 검출 축소, 실제 형식 중심 검사; 원문 마스킹은 유지 | 실제 Terra2/2수락. 과거 최초 거절 원문 미보존이라 동일 오탐 해결 단정 불가. 후속 audit은 일반 identifier 오탐/과한 masking·짧은 비밀 미탐 등 한계 지적. 보안·의미 품질을 혼동하지 않음 | A/diffevidence-purpose-rows-claude-20261102/secret-fix; diffevidence-issue-audit-claude-20261102 |
| E37 · 11/02 | KO “지정한다→지정”, EN changelog체; 공통 작성 지침·정보 우선순위 정리 | 실제6건8행 중6행 핵심 본문 더 길어짐. 문체는 바뀌었고 장문은 미해결. 문체·총분량·핵심칸 가독성은 다른 지표 | A/diffevidence-row-style-astra-20261102 |
| E38 · 11/02 | 핵심/보충 두 칸의 정보 선택 지침 교체·중복 규칙 축소 | 3회 후보 핵심2/3 증가→미채택·지침 복원. 별도4건 정리에서는 Fastify186→92자, Vitest 본문↓/notes↑. 기존 사례만으로 부분 개선 | A/diffevidence-row-selection-20261102, diffevidence-rows-prompt-cleanup-astra-20261102 |
| E39 · 10/14–11/04 | 목적/수정/판정 표·행별 펼침, readerRow를 UI/Copy에 연결, 짧은 title 우선↔실제 change 우선, 반복 원분석 분리, 모바일3열/compact shell, 첫 문장만 우선 표시 | 연결/넘침/중복 표시 문제를 수정. 첫 문장 표시13행 2,498→1,976자·모바일 높이↓이나 한 문장 장문과 뒤 문장 한정 위험 잔존. **표시 수정은 모델 출력 개선 시험이 아님** | W1230–1255; A의 purpose-table/reader-row-display/purpose-change-display/report-delivery/comparison-ui/mobile-workspace 기록 |
| E40 · 11/03 | 핵심 결과 지침1회 교체, 같은 저장 분석으로 Terra↔Luna↔DeepSeek writer | Terra 부분 개선, Luna 조건 모호·마지막 일치 항목→디렉터리 일반화, DeepSeek PR49 377자로 핵심 간결성 실패. 단순 모델 교체 해법 미확인 | A/diffevidence-rows-core-live-sol-20261103, diffevidence-deepseek-rows-live-sol-20261103 |
| E41 · 11/03 | 정확한 span 선택→Terra 작성 2단계 | 전부 refs/형식 수락. PR49 핵심171→273자,3건 시간15.9/7.1/16.9→35.6/19.7/43.2초. **NO_GO**. 선택 단계를 추가하는 방식도 이미 실패 | A/diffevidence-span-plan-live-sol-20261103 |
| E42 · 11/04 | formal change-facts(operation/target/result/조건/예외)+코드 고정 셀 표시, 전후 근거 결속 | 3건1수락/2거절, PR49행328→421px·경로/함수 선두, 총비교46.9초 증가. **NO_GO·운영 미연결**. 필드 세분화/고정 조립을 새 해법으로 반복하지 않음 | A/diffevidence-formal-change-facts-sol-20261104 |
| E43 · 11/04 | reader_rows_v2의 result/conditions≤2/details≤1, 결과 인용 제한·저장 투영; 제목/미인용소스/빈 의도/revision/excludedClaims 축소·짧은 ref키 | 3/3형식. result858→666자·전체1,228→1,201자이나 pytest 중요 호환성 경고 누락. 입력-7.4%·출력+92%·39.9→68.3초. **NO_GO**. 제외 입력의 범위 안내 손실 우려도 남음 | A/diffevidence-writer-contract-claude-20261104, diffevidence-writer-contract-live-claude-20261104 |
| E44 · 11/04 | writer가 요청 각 부분에 답하도록 지침 교체, 새 aiohttp 분석과 비교 | candidate170자 수락, unknown 이유는 행에서 누락. baseline300초 timeout으로 전후 비교 불가. 생성자·공유 reader 등 근거 미제공 및 한 unit 묶음 문제가 후속 조사됨 | A/diffevidence-writer-answer-claude-20261104; 대화의 Claude 원인 조사 보고 |

## D. 최근 단계별 정리·통합·진단

| ID / 시기 | 이미 한 방식 | 결과·한계 / 이후 판단 | 근거 |
|---|---|---|---|
| E45 · 11/05 | 기존 readOutcomes/collection/diffCoverage/누락 기록을 활성 final에 전달, 메타정보를 구현 증거와 구분 | source 부족의 전달 손실 수정. purpose가 KO 지시에도 키릴 문자로 나와 비교 중단. 내부 언어 원인 미확정·언어 검사 코드 추가하지 않음. 다음 단계 효과 미입증 | W1698; A/diffevidence-coverage-stages-root-20261105 |
| E46 · 11/05 | purpose/locate/final/rows 전체 의미 지침을 역할별로 교체·중복/충돌 축소, 조건 전부 한 문장 압박 제거 | 실제 PR49 writer 각2회: 핵심 평균183.5→171자지만 전체277.5→391자·시간19.35→19.59초. 경로·테스트 선두 재발. **목표 미달·추가 사례 중단** | A/diffevidence-prompt-output-ab-root-20261105 |
| E47 · 11/04–05 | 작성자 요청표→서버 근거팩→판단/작성1회→서버 집계, 필요 시 보충 읽기; raw-source evidence bundle 통합 연구 | **설계/연구만**인 전체 구성과 실제 구현을 구분. 요청표·보존 영수증·자동 보충·서버 집계 전체를 구현/검증했다고 말하면 안 됨. E48은 이 중 다른 opt-in 경계의 부분 시험 | A/diffevidence-pipeline-redesign-claude-20261104; 대화의 Astra 근거/판정/보존 연구 보고 |
| E48 · 11/05 | 원작성자 span+동일 선택 소스→Terra가 목적/판정/readerRow/직접 refs 함께 생성; 기존 분석문·목적/판정에 종속되지 않는 opt-in | 6고정 중5실행, direct5수락·split3완성/2count mismatch. 완성3쌍 뒷단 입력-44.9%·시간-47.2%, Luna 포함 입력-15.7%. 문구901→1,021자·Fastify 근거보다 강한 충돌 판정에서 중단. **NO_GO·기존 runtime 유지**. 대조 final도 Terra라 운영 Luna-final과 순수 비용 비교 아님 | A/diffevidence-direct-report-root-20261105 |
| E49 · 11/05 | 동일 입력 재실행 vs 수동 연결 근거 보충, 고정 분석 writer replay로 수집/해석/재작성 원인 구분 | Terra7생성/8count(Click 기존입력 count timeout). Fastify 원래2회 core충돌/unknown·error-handler모두unknown; 보충2회 해당충돌없음·handler모두supports,500은unknown. writer2회 enumunknown 유지/설명은 확정. 입력9,427→12,906(+36.9%). **진단 성공·자동 수집 구현/가독성 해결 아님** | A/diffevidence-stage-diagnosis-root-20261105 |
| E51 · 11/06 | E48 direct에 Next(report/read)·changed inspect/search·full JS/TS unique relative-import1hop/정의 연결, 초기 읽기·packet 예산 누적; 기본OFF | 국소97/type/build 통과. 고정3PR 실제 A=Luna final+Terra writer/B=고정 direct/C=보충 direct:9arm수락,21generation/count, I132185/O21150. C3건 모두 read0으로 보충 효능 미시험; Hono C입력49843 vs B4199, Click C테스트3개 별도목적. NO_GO(채택근거부족)·기본runtime 유지. Claude blind v1은1/9엄격통과지만 주탈락은 첫3칸에 범위밖 미확인까지 요구한 기준 영향, 일반 정확도 아님. 후속 감독자 source범위 조정 별도. 무손실 metadata grouping133204→75158B(-43.6%),31검사/type통과·새API0, token/의미효과 미검증. 후속 오프라인 메타정규화: 원input/schema/count-body 해시일치, 동일512위치/ID/액션 유지, 요청133204→75158B(-43.6%);31/type 통과, API/count0·새토큰/의미효과 미시험 | A/diffevidence-direct-read-sol-20261106 및 input-contract-20261106/ |
| E52 · 11/06 | fixed Terra direct에 authored synthetic 완성2쌍 KO/EN opt-in, 기존지시·실제packet/schema/model 고정; C OFF | 새 Requests7066/Jinja2275/Vitest11516, 예시·사실표·rubric v2 사전동결. 22gen/count·I216344/O36562·로컬213.803원, 7/9arm수락. B/BP 완성2쌍 목적5→3/3→1행·본문384→242/179→132자; 입력9083→12623·출력4433→3507·시간58.62→50.87s(개별증감혼합). Jinja 누락검사 unknown/contradicts 차이·Vitest linked-issue only해석 판정 쟁점. Vitest A writer후 freshness 대기 마감초과·중단, B미시도; BP큰PR쌍 비교불가. **부분성과/채택보류**. Claude-blind 독립평가 완료:7수락의 핵심동작은 맞음, A Requests 기존함수→추가 오표현1건(고정rubric #2상 사실오류로 보존), Jinja 누락/충돌·Vitest issue-only/PR설계 판정 해석불확실. Jinja는 B3행 첫읽기를 BP1행보다 선호, few-shot 보편우위 없음. 기존37/type/build근거 유지·product/예시/기본runtime불변; 후속 freshness취소 일반계약 수정: 분석→runtime→GitHub HTTP에 기존마감/취소 전달·비협조대기 race; 신규14회귀·관련231통과/기존UI1실패 수정전재현·type/build 통과. API0·실제완성률/당시외부원인 미검증 | A/diffevidence-direct-examples-sol-20261106/live-result.md 및 diffevidence-examples-root-20261106/supervisor-assessment.md |
| E53 · 11/06 | 공통 source-fit 계약·선택파일 completeFiles 입력메타의 구현/동일근거 split 비교 | 새HTTPX3748 KO/p-limit109 EN, baseline purpose/locate 공유→각 final+writer.14gen/count·I59684/O15386(R11705 부분집합)·local38.827KRW·unknown0/6runclosed. baseline2수락/candidate1수락1거절: HTTPX base-test ID누락으로 purpose_final_counter_reference·writer0. p-limit candidate40.844vs28.039s, 명확한 가독성/시간 이득없음. completeFiles 두건0으로 효과미시험. 관련121통과/기존Copy1실패 시작snapshot재현·type/build 통과의 구현 근거와 실출력 보존. **미채택·제품7파일/직접테스트4파일 E53 시작snapshot으로 복원**, candidate/end 및 before/start 해시 검증. freshness 취소수정·E52·타dirty·HEAD/index 불변. 복원 관련113검사 중112통과/기존Copy1실패·typecheck/diffcheck 통과, 근거는 rollback-20261106/result.md; 복원 유료/count/운영/배포0. 독립블라인드채점 미실행, 의미우위/일반 성능개선 주장없음 후속 별도 결정적 수정: E25 재분류가 아닌 수집집합 보존책임만 서버로 이전. 활성v2 raw검증→같은unit 중립refs stable union→기존한도검증; 문장/판정/counter·v1/v3 불변. 보존wire 참조3→4·의미동일의 메타 구간검사만 통과(원문없음·E53 소급합격 아님). 신규20회귀·관련137통과/기존v3기대1실패 시작snapshot재현·typecheck/diffcheck 통과; paid0·의미/가독성효과 미시험. | A/diffevidence-source-fit-contract-sol-20261106/live-result.md 및 rollback-20261106/; 설계=diffevidence-examples-eval-claude-20261106/design-astra.md |
| E50 · 여러 시기 | timeout/출력 한도·예산 예약·count/settle·키/계정·저장/서명·실행 진단 수정, 생성과 저장/재열람·운영 연결 | 실행 안정성/보호 계약과 의미 품질은 별개. final의60초 제한→전체deadline, 출력상한 확대, 50원 서비스 호출 예약, provider 상태/수집 오류 분리 등을 시행. 가격 단가·예약액·실제 사용료를 혼동하지 않음. UI·배포 성공도 모델 정확도 증거가 아님 | W1320–1388, W1526–1539, W1603–1647; 아래 운영/진단 근거묶음 |

## E. 연구했지만 효과를 시험하지 않은 후보

| ID | 연구 방향 | 현재 근거 수준·중복 주의 |
|---|---|---|
| Q01 | 검증한 입출력 few-shot, 예시 최적화/MIPRO, 입력 순서·자료 구획, 전체 길이 예산 | full input→output 예시 좁은 비교는 E52 실행: 완성2쌍 목적묶음 개선·채택보류/큰PR대조미완. MIPRO최적화·입력순서·전체길이 예산은 별도 미시험. 평가 PR 정답을 예시에 재사용하지 않음 |
| Q02 | AST/심볼/호출·정의 그래프 + 의미/코드 임베딩 검색 | 논문/서비스 조사. 제품 임베딩 인덱스나 새 검색 효과 미측정. **기존 E03–E14와 E49의 제한 원문·정의·참조 탐색과의 차이를 먼저 확인** |
| Q03 | SFT/DPO·선호학습·통합 전용 보고 모델, 다른 공급자/오픈 모델 서빙 | 조사만. 검수 정답·지원 모델/계정·비공개 데이터·운영 비용 미해결. 당시 Luna/Terra fine-tuning 불가 보고는 당시 제공 상태이며 미래 상태로 재단정하지 않음. 학습·운영 효과 시험 없음 |
| Q04 | MiniCheck/NLI·독립 checker·다중 agent 검증·CoVe | 논문/서비스 조사만인 후보와 **이미 시험한 E07/E09 checker**를 구분. 한국어 코드 조건·분산 근거에서 자동 판정/저장 차단 효과 미검증, 추가 호출 비용·오탐 우려 |
| Q05 | 원문 구간을 먼저 묶고 생성(Attribute First), claim typing new/preserved/test/scope, formal extraction | 원문 span 묶음 연구는 분석문 복사 E27/E41·formal facts E42와 동일하지 않을 수 있으나 선택 누락 위험은 공통. 이름이 다르다는 이유로 새 방법이라고 단정하지 않음. 일부 typing/분리 구현은 E16/E34/E43에 이미 존재 |
| Q06 | 독자 이해 순서, 결과→조건→예외·논문 기반 정보 설계, 렌더/표·접기 | 연구·예시와 실제 독자 이해도 측정을 구분. E37–E39의 실제 표시·문구 시험과 겹침. 독자 이해도 개선의 사람 평가 결과는 확보되지 않음 |

관련 연구 보고서: 아래 근거 목록의 semantic-accuracy, residual-semantics, reader-comprehension, report-scope, summary-method-research, pipeline-redesign 및 대화의 11/05 Astra/Claude 조사. 논문 수치를 제품 개선율로 적용하지 않는다.

## F. 평가에서 반복된 한계

- 동일 PR·회귀 분석 재사용, 작성자의 자기 채점, 단회·소수 표본. `새 rows 형식에서 처음`과 `처음 보는 PR`을 구분한다.
- API200/JSON/schema/ref/서명/Copy 통과와 의미 정확성·목적 완전성·독자 이해는 별도다. 7/7수락·10/10완성을 정확도100%로 쓰지 않는다.
- 모델 변경+소스 추가+지침 변경을 섞은 비교, 원요청/해시가 없는 과거 baseline 재구성, 탐색 회차 변화, generation/count 전송·예산 경로 차이를 기록한다.
- input/output·reasoning/cached 중복 합산 금지. 공통 Luna 탐색은 실제 비용에서 한 번만 합산. writer-only와 전체 pipeline, provider 구간과 E2E를 구분한다.
- 실패·timeout·count mismatch·유효 출력 없는 사례를 제거/교체하거나 unknown 비용을0으로 만들지 않는다. 새 샘플로 바꾼 뒤 같은 평가라고 말하지 않는다.
- 추가 context는 기존 근거를 밀어내거나 토큰을 늘릴 수 있음(E05–E07/E19/E34/E49). 입력 한도를 유지한 비교인지, 누락 자료를 사람이 채웠는지 확인한다.
- 실험 미채택·종료 후 자동 후속 작업을 시작하지 않는다. 평가 사실표·정답·기존 오류 목록을 제품 모델이나 독립 평가자 입력에 보내지 않는다.

## G. 다음 제안 전 확인·갱신

1. 이 파일을 읽고 관련 E/Q ID를 찾는다. 관련 원보고서/코드의 **당시 실패 조건·실제로 바꾼 경계·미실행 범위**를 확인한다. 원문이 없으면 W의 보고만 확인한 상태라고 표시한다.
2. 내부적으로 `기존과 동일한 원리 / 실제 차이 / 그 차이를 구분할 확인`을 정리한다. 사용자에게는 관련 항목과 달라진 점만 짧게 설명한다. 차이가 명확하지 않으면 새 해결책이라고 추천하지 않는다.
3. 기존 실패 재현·원인 분리용 반복 시험은 가능하지만 **새 해결안 검증과 구분**한다. 새 이름·새 PR·새 모델·지침 한 문장만으로 새로운 원리가 되지 않는다.
4. 승인된 시도 종료 후 기존 ID에 변형/결과를 덧붙인다. 다른 원리이면 다음 E ID를 추가한다. 날짜, 변경 경계, 비교 조건, 실출력 여부, 결과/한계, 보존 경로, runtime/배포 상태를 짧게 남긴다.
5. 기록은 감독자가 읽는다. worker/독립 평가자에게 전체 대화·이력·정답 카탈로그를 넘기지 않는다. 작업에 필요한 관련 ID/근거만 전달하고 평가 누수를 피한다.

## H. 보존 근거 목록

초기 원기록: `docs/work-log.md` 및 위 `docs/verification/` 자료. 10/03–11의 여러 `/private/tmp/agentproof-*` 원보고서는 2026-11-05 조회 시 없었다. 해당 항목은 작업 로그의 당시 보고이며 원자료를 복원·재검증했다고 주장하지 않는다.

아래는 2026-11-05 확인한 **A 하위 diffevidence 근거 디렉터리 전체**다. 목록에 있다는 사실은 실험 실행/성공을 뜻하지 않는다. 사전점검·연구·데이터 선정·운영·진단도 함께 포함하며, 하위 `r2/r3/r4`, `source/fix/secret-fix`, `live`, metrics는 필요할 때 읽는다. 원문 소스·비밀값·숨은 추론을 이 파일에 복사하지 않는다.

```text
diffevidence-analysis-output-audit-astra-20261029
diffevidence-comparison-ui-production-20261103
diffevidence-completion-contract-astra-20261029
diffevidence-completion-contract-sol-20261029
diffevidence-counter-role-live-sol-20261029
diffevidence-counter-role-sol-20261029
diffevidence-coverage-stages-root-20261105
diffevidence-dedup-e2e-sol-20261029
diffevidence-deepseek-rows-live-sol-20261103
diffevidence-direct-report-root-20261105
diffevidence-first-read-diagnostics-sol-20261030
diffevidence-first-read-e2e-sol-20261030
diffevidence-fixture-pr-budget-sol-20261030
diffevidence-formal-change-facts-sol-20261104
diffevidence-input-cause-astra-20261029
diffevidence-issue-audit-claude-20261102
diffevidence-luna-analysis-preflight-sol-20261029
diffevidence-luna-e2e-sol-20261029
diffevidence-luna-errors-astra-20261029
diffevidence-luna-production-sol-20261030
diffevidence-luna-runtime-sol-20261029
diffevidence-luna-summary-e2e-sol-20261029
diffevidence-luna-summary-product-sol-20261029
diffevidence-mechanism-holdout-astra-20261029
diffevidence-mobile-workspace-20261103
diffevidence-natural-holdout-astra-20261029
diffevidence-next-direction-astra-20261030
diffevidence-pipeline-redesign-claude-20261104
diffevidence-pr49-report-audit-sol-20261030
diffevidence-prompt-output-ab-root-20261105
diffevidence-purpose-change-display-sol-20261103
diffevidence-purpose-overview-20261103
diffevidence-purpose-rows-claude-20261102
diffevidence-purpose-rows-runtime-astra-20261102
diffevidence-purpose-table-claude-20261030
diffevidence-purpose-table-new-pr-20261031
diffevidence-reader-comprehension-astra-20261030
diffevidence-reader-row-display-sol-20261102
diffevidence-report-delivery-claude-20261104
diffevidence-report-scope-astra-20261031
diffevidence-residual-semantics-astra-20261029
diffevidence-row-selection-20261102
diffevidence-row-style-astra-20261102
diffevidence-rows-core-live-sol-20261103
diffevidence-rows-prompt-cleanup-astra-20261102
diffevidence-selection-writer-sol-20261029
diffevidence-selective-e2e-sol-20261029
diffevidence-selective-input-sol-20261029
diffevidence-semantic-accuracy-research-astra-20261029
diffevidence-service-reservation-50-20261103
diffevidence-shared-evidence-summary-sol-20261029
diffevidence-source-scope-20261031
diffevidence-span-plan-live-sol-20261103
diffevidence-stage-diagnosis-root-20261105
diffevidence-summary-adoption-audit-astra-20261029
diffevidence-summary-method-research-20261103
diffevidence-summary-quality-claude-20261030
diffevidence-ten-pr-cause-astra-20261030
diffevidence-ten-pr-e2e-20261029
diffevidence-terra-grounded-writer-20261101
diffevidence-terra-reserve-50-20261103
diffevidence-terra-service-production-20261103
diffevidence-terra-ten-summary-20261101
diffevidence-test-notes-live-sol-20261029
diffevidence-test-notes-sol-20261029
diffevidence-three-pr-model-compare-sol-20261029
diffevidence-writer-answer-claude-20261104
diffevidence-writer-contract-claude-20261104
diffevidence-writer-contract-live-claude-20261104
```

확인한 근거 디렉터리: 69개. 새 보존 묶음이 생기면 항목의 근거와 이 목록을 함께 갱신한다.

## I. 2026-11-09 구현 전 준비 — 모델 시험 아님

- 요청: 불필요 파일을 명확히 분류하고 문서·자료·평가 데이터를 준비. 제품 구현은 다른 세션이 담당.
- 기존과의 차이: E29의 고정 사례, E46/E49의 반복, E42의 formal facts, E53의 지침/완전수집 메타 시도를 새 방법으로 주장하지 않음. 이번에는 PR 본문 우선 비교 기준·일부 미확정/실제 충돌 구분·출처 메모 계약을 먼저 고정하고 구현용 일반 예제와 평가용 실제 사실을 분리함.
- 근거: [단일 구현 인계](superpowers/plans/2026-11-09-source-fit-preimplementation.md), `eval/preimplementation-20261109/`의 파일 정리·정책 예제·평가 사실·소스 영수증·빈 채점표.
- 파일: 1,209개 Git 목록의 의존/참조 조사. 26개 제거 권고, 15개 연결 해제 후 제거. 제품 파일 삭제 0.
- 자료: 기존 PR 15개 head/base 일치 확인, 정확한 revision의 소스 39개 구간/파일 직접 열람, 사실 24개 source check. 사람 독립 검수 0, 새 holdout 0. 원문 전체를 저장하지 않고 SHA·해시·줄 범위·짧은 excerpt 보존.
- 정정: E52의 기존 함수 ‘추가’ 오표현은 A Requests sample-2이며 BP가 아님을 최신 요약에 명시.
- 상태/한계: 문서·평가 준비 완료, 제품 구현·모델 생성/count·학습·배포 0. 판정/가독성 개선 효과, 일반화, 반복 안정성은 미시험. 평가 사실표는 구현·탐색 힌트·prompt 예시로 전달하지 않음.


### 2026-11-09 — source-fit A 구현 상태
확정 source-fit-preimplementation 인계서 A만 로컬 구현·오프라인 확인: comparisonBasis는 기존 권한과 분리, optional sourceNotes/서버 authorReferences·legacy/서명/privacy 경계, 3상태 label/tone과 UI/Copy 정합. 지정194검사 중193통과/기존 UI 문구1실패 시작상태 재현, typecheck/diffcheck 통과. B 수집·파일정리·실모델 호출/재평가·채택/배포는 실행하지 않음. 구조·출처 검사 통과를 모델 정확도/독해 개선으로 집계하지 않음. 근거: /Users/jeonggyuju/.codex/artifacts/diffevidence-source-notes-A-sol-20261109/.

### E54 · 2026-11-09 — source-fit A 실제 비교
- 사전 지정 Starlette3724 EN/Vitest11516 KO/p-limit109 EN, 공통 Luna purpose/locate 고정→A전후 final+Terra rows. 6arm 중4수락/2공통guard 미실행.19generation/20count·I238820/O23651(R17668 포함), 로컬103.255원·unknown예약50원 별도 유지; 실제19generation 사용량 미확인0.
- 감독자 exact SHA 재대조16/16 range hash 및 작성자snapshot/양arm packet 일치. 수락4개 명백한 새 핵심 모순/필수조건손실 미발견이나 비블라인드 소수 source-check로 일반정확도 아님. Starlette 본문169→209자, Vitest 본문+reader notes445→533자에 sourceNote91자 추가; 모델문장 합614→833자. Vitestunknown/supports 전후동일·메모는 이름차이만 선택, 핵심전달/정책개선 미입증.
- 한계: Starlette 공통탐색에 새 comparisonBasis 메타 포함, 초기 singleton 오류를 유료재호출없이 복구. p-limit는 실제누적238820+보수적64000예약>300000으로 차단(다음exact count5784); guard변경/자동재시도 없음, 실패전체wall UNKNOWN. 반복·B수집·재튜닝·제품/운영/배포0. 기능구현과 의미성공 구분, 자동확대 안 함. 근거: A-live-sol-20261109/result.md·metrics.json·readableoutputs.md 및 /Users/jeonggyuju/.codex/artifacts/diffevidence-source-notes-A-eval-root-20261109/assessment.md.

### 2026-11-10 — 시드 후보 채택 보류·기본 OFF (새 모델 시험 아님)
- 기존 판단 보고서 `eval/blind-eval-seed-judgment-20261110/report.md` 기준: Black·Vue는 off부터 중요한 사실 누락이 없어 누락 감소 효과 미시험, Uvicorn·Fastify는 입력 동일로 처리 효과 비교 제외. 효용 채택 보류와 장기 무용성은 구분한다. 기존 E03–E14·E49의 추가 읽기 계열이며, 이번 변경은 새 수집 방식이나 재실험이 아니라 후보의 기본 실행 중단이다.
- 사용자 감독·자율 진행 요청과 대상 파일 확인 후 기존 구현솔(gpt-6.1-sol/high)이 `localizePurpose`의 보충 읽기를 기본 OFF로 변경. 내부 `seedUnreadChangedHunks: true`에서만 기존 후보를 실행하며, 모델 읽기·선택·deterministic 최초 읽기·후보 코드·언어 실패 처리·40개 내비게이션·타입 테스트 분류는 보존.
- 직접 확인: 시드 검사 15/15(기존 9·신규 6), 관련 132개 중 128통과·변경 전에도 실패한 4개(coverage 기대 2·UI 문구 1·언어 guard 1), 신규 실패 0. typecheck 통과. 감독자 해시 대조에서 소스·스크립트·설정 719개 중 지정 2파일만 변경, 나머지 717개 및 판단 보고서 불변. 기록은 이 파일과 work-log만 갱신. 검사·시작 snapshot·이번 diff: `/private/tmp/agentproof-seed-default-off-20261110-at9jdoy7/`.
- 경계: 로컬 코드 기본값만 변경. 정확도·가독성·실제 비용 개선 미시험, 제품 모델 생성/count·네트워크 재실험·Astra·커밋·배포 0. 다른 기존 실패 수정과 새 보충 규칙·추가 평가는 이번 범위 밖이다.
- 같은 날 사용자 후속 요청으로 남은 기존 기록 대조 완료: 원 보고서 §7과 `offline-followup-20261110.json`에 근거 22개를 추가했다. Black 759–760행의 넓은 비밀정보 마스킹이 294→278B 및 두 영수증의 hash/ID를 정확히 재현함을 확인했다. 당시 경로는 보존 코드 6개·helper freeze와 일치하는 강한 추정이며, 당시 개별 trace·판정에 미친 인과 영향은 UNKNOWN. Fastify 8쌍의 common 요청 hash는 일치하고 count3708≠provider3843(+135)로 HTTP200/completed 뒤 usage 검증에서 거부됨을 확인했다. 공급자 내부 원인은 UNKNOWN이며 시드 input동일·실패1/의미N/A 유지. confirmed23.369원·provider참고32.681원·lab hold274.691원은 별개다. 감독자 별도 재현 결과 일치, 62/62 검사·원본문 prefix·3,006개 제품/스크립트/원자료 및 공개 봉인 hash5개·Git 상태 보존 확인. 효과·반대근거·독해·운영·청구·표본/판정 인과·시간 분해의 부족 근거도 명시. 이번 후속은 제품/테스트 수정·품질 재실험·모델/count·네트워크·Astra·커밋·배포 0이며 이전 제품 테스트4실패는 그대로다.
- 이후 확인된 정상 Python 소스 가림 오탐을 Sol/high로 수정(보고서§8). E36의 저장문장용 좁은 detector는 그대로 두고, 정확 revision `.py/.pyi` collector3곳에만 전용 마스킹을 사용한다. 일반 문장·비Python은 넓은 보호 유지, 인접·멀티라인·walrus·LF/CRLF 검사. 중간안 보호 회귀는 직접/독립보안검토1회로 발견 후 수정, 최종 감독43/43. 관련132/132(신규77), 합성1344건 보호비교5376회 회귀0·typecheck/diffcheck 통과. 최종전체4623통과/105skip/57실패 중56은 시작snapshot재현·1은 양쪽단독통과한 시간제한 실패로 원인/변경기인여부 미확정(중간전체2회+최종1회). 수정전278B·과거receipt2/2와 수정후294B·7행·원문hash일치를 분리 재현. 근거=`/private/tmp/agentproof-source-redaction-fix-20261110-v7zf02ke/`. 이는 수집 코드의 보존성 수정이며 모델품질/독해/비용 효과의 새 시험이 아니다. 기본OFF·원자료·점수·Git·Fastify검증 보존, Astra/제품모델/count/네트워크/재채점/커밋/배포0. 보충선택의 새 설계와 공급자 원인 자료는 별도로 남는다.

### E55 · 2026-11-11 — 승인된 출시 게이트 평가, 실행 도중 중단

- 이전 소수·기존 PR 시험과 달리 과거 참조 저장소까지 제외한 공개 병합 User계정20PR(소8/중8/대4, KO10/EN10, 저장소≤2)과 본문 한 문장 반례6개를 source gold·7항목 기준과 함께 출력 전에 봉인했다. 같은 운영 기본 Luna→Terra, seed OFF, fresh2회·52회 전체분모, 재시도0·추정상한3000원. 독립 사람 gold나 완전 외부 미노출은 주장하지 않는다.
- 사용자 승인 로컬 baseline커밋=`afd9e320795ca15e7ffceecdf37c345eb47b6e97`; 실행 전 전체4693통과/105skip·타입검사 통과. 제품·프롬프트 튜닝 없이 실제 실행. 작업2개 closed 알림 뒤 프로세스 부재: 보고서7완료/1작성실패/1도중중단/43미실행. 9번째 Terra 작성 요청 사용량 미확정이어서 유료 실행 정지, 재개·재시도 없음. 종료 직접 원인·signal UNKNOWN.
- generation58/count60(preflight2 포함), 사용량 확인분 로컬추정184.296원·미확정1건 최대예약365.760원·보수적 노출550.056원, 실제 청구 UNKNOWN. 중간 metrics/result의 Batch complete 문구와 run09 미실행 표시는 stale이므로 최종 상태로 인용하지 않는다.
- 7개 감독자 점수만 봉인: 틀린부합/핵심사실오류/핵심누락0, 독립 저장점수0. 52회 정확도 통과 근거가 아니다. 부수 테스트 gold5개의 잘못된 포인터 부분만 UNSCORABLE, 핵심게이트 제외0·원gold불변. 중단 확인 중 마지막2개 채점 전 회차연결 일부 노출, 의미로 원조건 추정 가능·감독자 gold작성 등 블라인드 한계 공개. 반례map/독립결과 미열람.
- 실제12장 독해자료는 총7보고서뿐이라 구성불가, 사람응답0·독해 미시험. 남은 일은 미확정 사용량 처리와 실행 재개 정책·닫힌 독립채점 작업 복구·미실행분·12장 자료다. 표본축소/중복대체/출시통과로 처리하지 않는다.
- 근거=`/Users/jeonggyuju/.codex/artifacts/launch-gate-20261111-live-sol/`, `launch-gate-20261111-supervisor/{interruption-reconciliation.json,primary-score-seal-interrupted.json,pre-execution-seal.json}`. 중단후757 runtime파일·HEAD/index·실행기/사전봉인 불변. Astra·추가작업생성·push·배포0, 중단후 제품수정·새모델호출0. 이번 결과는 seed 효과 시험도, 새로운 읽기 설계의 개선 증거도 아니다.
- 재개 전 로컬 복구 대조: SQL이벤트58예약/57정산/1미정산이 runtime58요청/57사용량확인/1미확정과 일치. 52건 known snapshot은 run08 저장본이며 마지막 요청의 정산을 증명하지 않는다. 응답ID·HTTP·usage 영수증 미보존으로 로컬에서 확정 불가, 실제 공급자 완료/청구는 UNKNOWN 유지. 읽기전용 근거=`launch-gate-20261111-supervisor/recovery-read-only.json`; 재시작/새호출/DB변경0.
- 이후 사용자가 평가 중단 의도가 아니었음을 명시해 같은 두 Sol/high 작업에 재개 인계. 원래52계획/정답/코드 그대로 미시작43개만 이어가며, 도중중단run09는 재시도0·unknown최대365.760원 예약유지로분모52에남긴다. 같은3000원 상한·새unknown/접근/할당량 시정지. 재개용driving/회계artifact만별도동결하며원래봉인불변. 새로운읽기/프롬프트개선이나별도표본의재실험이아님.
- 재개결과: run10–16각1회 뒤run16의기존탐색90초마감으로Luna usage미확정추가→전체정지. 최종12완료/3실패/1기존중단/36미실행(52분모).99generation/101count,확인추정328.540원+unknown최대402.336원=노출730.876원/3000,실청구UNKNOWN. run04·15는HTTP200후writer cannot_write, run16은locate/transport timeout90006ms. 원본재실행0·두번째자동재개0·제품/모델/프롬프트변경0.
- 확보12개primary·secondary각봉인 후unblind/대조: 두채점자틀린부합0/핵심사실오류0/같은핵심누락1(C17의unstable-index가용성경계), 범주판정12/12일치·중재필요0. primary평균12.83/14(9–14), 모델독해점수를사람독해로대체안함. 반례완료1은unknown,나머지실패1/미실행10으로반례12회성능미검증. 출처·블라인드노출·원gold포인터5개오류와stage_unknown한계보존. 근거=`launch-gate-20261111-supervisor/{assessment.md,terminal-assessment.json,primary-score-seal-final.json,secondary-scores/SECONDARY-SCORES-SEALED.json,unblinding.json}`.
- 이번회차는계속해도최대48/52완성으로95%기준미달; 결과를통과로바꾸지않음. 현재독해첫회차후보실제9/반례1이라반례3장부족. 실제ReportTopSummary/CSS기능화면·60초가림·HTML10flow검사만완료,정식12장/사람응답미완료. 목표는미실행36과독해자료까지그대로남으며새usage-stop처리가결정되기전유료반복없음. 최종runtime757·원본33/과거ledger116entry/봉인/HEAD/index불변,복구8·최종감사14통과. 문서정리외튜닝/Astra/push/배포0.

- 잔여36회 계속 진행 결정: 원래52회 승인·사용자의 명시 계속 진행 의사 안에서 run17–52만각1회 수행하도록 기존 Sol/high 두 작업에 인계. 이전16상태·12점수/index/봉인불변, known328.540원+unknown최대402.336원 이월·상한3000·재시도0. 사후 실행 규칙 변경은 기존90초 locate/transport 마감만 실패/unknown최대예약으로 다음사례진행, 그외unknown·접근/할당량/예산/무결성/개인정보는정지. 제품/프롬프트/입력/정답/마감변경0, 별도resume2 runner/정책/봉인·phase2 index 사용. 감독자가 앞선봉인후독립결과와일부미실행조건연결을보았으므로후속primary의조건블라인드한계를명시; 독립critical채점에는map/primary미제공. 완료율미달유지·정식12장/사람응답미완료. 근거=launch-gate-20261111-supervisor/continuation36-decision.json.

- 잔여14 계속 진행: resume2는run17–38각1회, 전체30완료/7실패/1과거중단/14미시작. run26은90초예외1회,run38은기존provider_timeout60000 locate/transport(60003ms)로정지. 확인749.758+unknown4최대475.488=노출1225.246원/3000,실청구UNKNOWN. 복구16/16·최종감사17/17,757runtime/72원본/HEAD/index보존. 30primary별도봉인9d040d79…db75e,신규secondary미열람. 원래52승인범위에서run39–52만기존두Sol/high작업에인계;두번째사후규칙확장은동일locate/transport의기존60초provider마감도최대예약/실패보존하에다음미실행진행,다른global-stop유지. 별도resume3/phase3 index,기존30불변;재시도·제품튜닝0. source helper의PR base와diff merge base혼동도공개고정두SHA의GitHub compare증명으로만허용하도록수정(실제인용1+가드8검사·구문통과),제품/원gold/점수불변. 근거=launch-gate-20261111-supervisor/{continuation14-decision.json,citation-helper-merge-base-fix.json}.

- 최종52처리·자료준비 완료(2026-11-12): run39–52각1회, 전체43정상/8실패/1과거중단/0미실행·재시도0.301generation/303count(preflight2포함), 확인1061.662+unknown4최대475.488=노출1537.150원/3000,실청구UNKNOWN. 마지막회귀19/19·최종감사16/16·runtime757/원본180/과거SQL220/HEAD/index보존.43primary봉인2a2f1733…f6ed91·43secondary봉인3cef74ea…f7078d후대조:틀린부합0/핵심사실오류0,핵심누락합의1/판단차이1(사용자판정대기),범주42/43일치;원점수불변.완성률43/52=82.7%로50/52미달.반례11/12수락·불일치4/확인필요7·오부합0.정상36개180초이내·P50 120.666/P90 195.575/최대287.716초.첫회차사전순서실제8+반례4의실제상단표12장/비공개정답봉인,실제HTML10/10흐름검사·Chrome시작화면확인·응답0/독해미시험.남음은사용자독해와판단차이1건이며제품후속작업시작안함.최종근거=launch-gate-20261111-supervisor/{final-assessment.md,final-assessment.json,READER-PACK-SEALED.json};초기중단기록과구분.

- E55 후속 연구 대조(2026-11-12, 새 모델 시험 아님): 원 상태52·보고서43개 재집계와 현재 제품SSR/상세복사14/14검사. 자연PR 크기별 미완성0/16·5/16·3/8, 반복13쌍 중 판정종류 변화4, 대형8회 중 미완성3·전체unknown4·supports행1. 반례11회 중 상단충돌 미표시4회 확인; ‘상세에도 없는1회’는 출처메모/목적/변경 설명에서 재현하지 못했다. 원 집계의 ‘모두 요청 유지’는 원 채점이 누락으로 표시하지 않았다는 범위로 정정. C14는 사전 major 구현사실 기준으로 후속감독자가 누락 채택해2로 판단하되 원 합의1/불일치1·원 점수/gold/봉인은불변. E39의 표시경계와 E54의 sourceNotes가 겹친 문제이며 새 요약 알고리즘의 성과가 아니다. 사용자 요청90초 표보며 작성 조건 유지·사람응답미측정·원60초 통과로 소급안함. runtime721/원평가103/원보고서43/HEAD/index보존, 제품/API/재실험/Astra/커밋/배포0. 제품수정 범위선택·재시도/대형PR정책은 별도 미결정. 근거=`launch-gate-20261111-supervisor/audit-followup-20261112.json`과 정정된 `final-assessment.md`; 정정 전 문서/원 final JSON은 보존.

- E39/E54 표시 경계 후속 수정(2026-11-12, 모델 시험 아님): 사용자 ‘상단 표 판정 이유 표시’ 선택에 따라, 표시 판정이 supports가 아닌 행의 저장 sourceNotes·unconfirmed/미충족 추가요구를 전체 문장 그대로 접힌 표 아래에 노출하고 main Copy/Markdown과 맞췄다. 기존 상세의 작성자/코드 provenance·저장 계약·판정은 보존한다. 요약 지침 재교체나 새 facts 조립이 아닌 기존 기록의 노출 수정이며, 이유가 없는 경우 추론하지 않는다. 합성/관련69/69·typecheck·diffcheck, Chrome390/1280 가로넘침 없음·상세 닫힌 상태의 메모 표시 확인. 기존CSS·12장 표/키/60초 및90초 봉인 보존; 제품3파일만 변경·유료/재채점/재시도/Astra/커밋/배포0. 모델품질·완성률·사람독해 개선은 미측정. 근거=`/Users/jeonggyuju/.codex/artifacts/purpose-verdict-notes-20261112-root/`.

- E39/E54 표시 후속 정리·독해 화면갱신(2026-11-13, 모델 시험 아님): 사용자 승인으로 메모 크기/여백·상세 중복과 전체 복사 중복을 다듬고 표시4파일을 `a9e680af`로 별도 로컬 커밋했다. 상세의 provenance·메모별 상단 링크와 상세만 복사의 원문은 유지한다. 전용 사유필드가 없는23행에도 관련 문구가 독자용 참고11/변경4/원분석8에 남은 것으로 분류했으며, 감독자의 위치 주석·작성 원인 미확정으로 기록했다. 기존43보고서·점수·정답을 바꾸지 않고 같은12장 주행 내용/순서가 byte동일한 새 표보며90초 자료를 별도 봉인했다. 분석baseline `afd9e320`과 화면baseline을 구분하고 이전노출을 기록한다. 최종전체4698통과/0실패/105skip·typecheck/diffcheck, 합성390/1280 UI확인·실제HTML 기능12/12. 원래111평가파일과43원보고서·두독해봉인 보존, 당시CSS bytes는 별도 archive로 보존(liveCSS 변경을 옛 봉인과 동일하다고 주장하지 않음). 사람독해·모델품질·완성률 개선 미측정, 출시미달43/52 유지. 유료/생성/재채점/재시도/Astra/push/배포0. 근거=`/Users/jeonggyuju/.codex/artifacts/reader-refresh-20261113/{reason-location-classification.json,reader-protocol.json,READER-DISPLAY-V2-SEALED.json,final-checks.json}`.

## 2026-11-13 닫힌 진단·파생 부모 참조 경계 검사 (로컬 수정·4회 관찰 완료)
- E11/E24/E50의 계약·진단 계열 후속. 기존 절수/닫힌 enum 테스트와 달리 실제 buildPurposeSources ID, 한 목적·두 절·개별참조32/2 고정에서 합집합32/33만 분리했다. 두 입력의 request/wire/normalize/local 검증은 모두 통과,33만 compiler proposal_shape로 거절됨을 재현. 과거run-42 원인은 확인하지 못했으며 과거 사유 복구로 취급하지 않음.
- 최소 수정: explore 입력을 검증한 뒤 서버가 만든 부모 합집합에 legacy 모델입력의32개 한도를 재적용하지 않음. 절별32·총절32·출처 closure·중복·legacy 한도와 모델/프롬프트/예산/판정 불변. 같은 두 입력 모두 참조보존 컴파일 통과. 실제 POST 실패 로그3종 닫힌 필드와 민감값 비노출 포함 관련218/218·typecheck·diffcheck 통과.
- 커밋586e74c0 뒤 목록·코드880파일·공식가격·64k/32768/최대9생성·Luna분석/Terra작성/high/default·재시도0·보충읽기OFF·전체300초를 사전동결. 자연PR소1·중2·대1 각1회: Click3917 KO(1파일)48.555초완료, Vitest11955 EN(6파일)89.001초완료, Vitest11779 KO(4파일)129.981초완료, Click3920 EN(33파일)49.258초실패. 대형의 닫힌 사유=assess/projection/purpose_summary_invalid, summaryFailure=limitation_enum; language/spec/cannotWrite 세부값은 UNKNOWN. 실패 추가수정/재호출 없음.
- 신규분모4=완료3·실패1·미시작0, 첫시도완료. 총316.795초·생성24/count24+사전2·사용확정기반추정60.526원·신규미확정예약0. 과거확정추정1061.662+미확정4건최대예약475.488을 유지한 합산1597.676/3000원, 잔여1402.324원; 실제청구UNKNOWN. 호출별 실제64000입력/32768출력 최대노출로 보호하며 서비스50원예약을 최대비용으로 쓰지 않음.
- 보호12검사·타임스탬프 조정후취소2·격리SQL7·최종대조15 통과. 과거52회/봉인/원자료/SQL/점수 불변·재호출0, 새원응답/코드/credential 불필요보관0. 원43/52와 새3/4는 별도이며 정확도/95%/출시개선 증거 아님. 구현·로컬실제관찰만 완료, 배포0. 근거=purpose-diagnostic-pilot-20261113-sol/{result.md,final-audit.json,boundary-before.json,boundary-after.json,execution-freeze.json,ledger.json,results/}; 남은패키지작업없음, 새대형실패는 후속근거로만 보존.


### E56 · 2026-11-13–14 — A 계약 수정·B 단계 재요청의 실제 8입력 평가

- E24/E55의 계약·완성 제어 후속. A는 실제 방출 한계 코드의 저장 enum 누락과 파생 부모 참조33개 재검증을 수정했고, B는 정산 증거가 있는 Luna purpose/assess 언어·일부 문자열 길이 오류만 같은 입력으로 단계별 추가1회 허용했다. C 탐색 마감·cannot-write 집계·판정/탐색/프롬프트·모델은 유지했다. 과거 원응답 부재로 당시 실패의 복구 원인을 재현한 시험은 아니다.
- 사용자의 실제 평가 요청으로 기존 자연PR4개의 원 title/body/SHA/언어를 그대로 고정한 회귀군4와 새 자연PR소1·중2·대1을 분리했다. 생성 전에8입력·881런타임파일·가격·모델 주석 체크리스트·하네스27파일을 동결했다. HEAD586e74c0+미커밋A/B이며 같은 Luna/high 분석→Terra/high rows·default·보충읽기OFF·300초·총9회. 분석은 입력별1회, B 내부 재요청 외 수동 재실행0·원52회 재호출0이다.
- 실제 결과: 회귀군4=첫시도3+복구1, 신규군4=첫시도4, 총8/8완료·실패/미시도0. Click3917 assess의 text/cyrillic 언어 거부 뒤 동일 wire·설정의 추가1회로 완료했다. 첫 탈락1.094원과 재요청1.254원은 서로 다른 SQL call ID로 정산됐고 최초 닫힌 오류도 보존됐다. purpose/문자열 길이 재요청은 발생하지 않아 효과 UNKNOWN. 이전 limitation_enum으로 실패한 Click3920은 metadata 누락26개를 명시한 limited 보고서로 반환됐다. 새 대형 Vitest11612도 실제 후보42/노출40/누락2의 한계를 보존했으며 두 행 모두 unknown·전체unclear였다. 형식 완성을 판정 성공으로 세지 않는다.
- 시간/회계: 각46.678–149.067초, pipeline합712.549초·배치713.616초. generation45/count45+무료사전2, 입력273133·출력45445(탈락 시도 포함), 신규 확정사용량 추정137.921원·신규unknown예약0. 기존1597.676원(과거unknown최대475.488원 포함)을 그대로 이월한 누적노출1735.597/3000원·잔여1264.403원, 실청구UNKNOWN. 입력/출력 최대비용과 캐시 가산을 매 호출 전에 검사했으며 제품50원 예약을 최대값으로 쓰지 않았다.
- 검증/한계: 하네스14·격리SQL7·최종불변20 통과. 감독자가 별도 정수 계산으로45비용·합계, SQL45개 정산/8scope종료·중복없는call ID·동일payload와두비용·보고서hash·과거장부·881런타임/27동결파일 보존을 대조했다. 소스는30참조 중15범위를 제한적으로 다시 읽은 모델 주석이며 사람gold/정확도 점수가 아니다. 생성 전 체크리스트의 explicit/generated HEAD 혼동1개를 원본 보존 후 별도 공개했다. 보조GitHub요청4건의HTTP/시간은UNKNOWN이다. 이들을PR신선도 실패로 묶었던 초기감사도 원본을 보존하고,32건의고정PR메타데이터HTTP200검사와구분했다. 일반95%·출시합격·사람독해 개선은 미입증이다.
- 감독자 표시 대조: 저장 보고서4개의 실제Markdown을 확인했다. 신규대형의 두unknown행과 소스 한계가 유지됐다. Click3917은 원문activate에 대응한 상세 intentMembers의‘활성화’와 상단의‘비활성화/catch_exceptions=False’가 함께 남는다. 원문·소스 표현 차이의 표시 적정성은 이번 제한 점검으로 판정하지 않았고 오류0으로 집계하지 않는다.
- 근거=`/Users/jeonggyuju/.codex/artifacts/purpose-contract-retry-pilot-20261113-sol/{result.md,final-audit.json,final-audit-initial.json,ledger.json,quality-checklist.json,quality-findings.json,post-source-checks.json,reports/,results/}`. 실행 중 제품/문서/Git·원자료 변경0, 종료 후 감독자가 이 이력과work-log만 갱신했다. 추가 모델 실행·튜닝·커밋·push·배포 없이 이번8입력 평가를 완료했다.


### E57 · 2026-11-14 — Astra 대형PR unknown 경계 진단 (제품 수정 없음)

- 사용자 요청: 새 대형 보고서의 두unknown 원인을 Astra로 조사하고 일반 결함이 확인되면 최소 수정·검증까지 진행. 기존 Astra/max/priority 작업 재사용, 별도 작업자/리뷰체인 없이 수행했다. E56의 fresh-04 한 건과 exact SHA 자료만 사용했고 평가 gold/체크리스트의 결론은 근거로 쓰지 않았다.
- 확인한 첫 공백: locate가 원문4구간을 확보한 뒤2번째 호출에서 종료했다. purpose1/locate2/assess1/writer1=5호출, selectionSources4개/7196B, raw blob47864B. 설정 mode→enabled 해석의 resolveConfig.ts와 lazy import의 orchestrator.ts는 노출된 변경 파일이지만 unread였다. runner.ts는85–100행만선택돼 같은다운로드blob의117–133행종료처리가evidence밖이었다. metadata40개 제한으로 빠진2개base테스트파일이 해당 미수집의 원인은 아니었다. 24읽기/16evidence/48KB packet/9호출·시간 상한 소진에 의한 종료 증거는 없었다.
- 전달/판단 구분: Astra의 exact-tree·기록된4범위 오프라인 재구성에서 실제 repository→execute→select→purposeProviderInput의 evidence4개 ID/content/hash와collectionFacts가일치했다고 보고했다. 일반 전송 유실 결함은 재현되지 않아 제품/테스트수정0. assess selectionSlots=0 로그는 localization.selectionSources만세는하네스계측으로, 실제q.evidence가빈것이라는증거가아니다. 선택종료stopReason/원요청본문/모델raw응답이 없어 정확한 판단 귀속은UNKNOWN이다.
- 범위/한계: 원문printed timeline을기존UI보존으로강화한경로도미확정이다. 원래출력timeline consumer2파일은base/head같고변경목록밖이므로현재changed-only정책으로읽을수없다. E03–E14/E54의과거추가읽기·기본OFF시도와구분해, 이번에는수집누락진단까지만했다. 두unknown이반드시supports여야한다거나추가읽기정책의효과를입증한것이아니다.
- 검증/상태: Astra보고=기존2파일13PASS·src/lib diffcheckPASS, 제품/테스트·유료생성/count·Git조작0. 감독자는당시5호출/4evidence·핵심파일unread·정상no-action선택의break코드와pilot대비purpose런타임23파일hash일치를직접대조했다. 기존A+B와원자료·점수보존. 종료정책/프롬프트변경또는범위밖consumer읽기는아직미구현이며구체적제품정책선택이남는다. 조사결과를새알고리즘/해결완료로부르지않는다.
- 근거=`/Users/jeonggyuju/.codex/artifacts/astra-large-unknown-20261114/result.md`, E56의`reports/fresh-04.json`·`results/fresh-04.json`·baseline hash. 감독자종료기록외제품/추가평가작업은시작하지않았다.

### E58 · 2026-11-14 — 기존 예산 안의 탐색 종료 지시문 보강 (구현·모의 계약 검사)

- 사용자 승인: Astra 설계→Sol 구현. 기존 Astra/max와 Sol6.1/high 작업을 순서대로 재사용했다. E03–E14의 추가 읽기 구조나 E54의 보충 읽기를 재도입한 것이 아니라, 현재 changed-file-only locate의 기존 선택/읽기 분기에 주는 지시문만 보강했다.
- 구현: `purpose-provider.ts`의 explore_final_v1/locate prefix 한 곳. 판정·근거 설명을 바꿀 중요한 미확인 질문과 구체적인 허용 target/range, 읽기 여유가 남으면 해당 구간을 요청하도록 안내한다. 근거가 충분하면 selected, 읽을 대상이 없으면 unresolved, 구체적 후속 읽기가 알려진 한도에 막히면 budget을 사용한다. 반대 근거도 충분한 근거일 수 있고 특정 판정을 유도하지 않으며, 이미 제공된 구간을 다른 절에 연결하려고 다시 읽지 않는다.
- 경계: Protocol suffix·다른 단계 지시문·기존 A+B 제품 바이트를 시작 dirty 상태와 대조해 보존했다. 서버 루프/JSON/권한/정산/취소/freshness·changed-only 범위·4 locate/총9호출·기존 읽기/시간/비용 상한은 변경하지 않았다. 새 필드·최소 라운드 강제·범위 밖 파일 읽기·판정 변경은 없다. 지시문 길이와 조건부 후속 읽기로 실제 시간·비용이 늘 수 있으며 상한 유지와 실제 사용량 동일은 구분한다.
- 검증 VERIFIED: 실제 mock provider count/generate 각1회의 지시문·입력·schema 일치와 요청 불변, 기존 wire 검증. 일반 공유 소스 fixture에서 조기 선택2호출/후속 읽기 후 선택3호출, 두 경우 blob 다운로드2회·누적 evidence 보존 확인. 감독자 diff 검토로 빠진 기존 두 clauseId의 동일 구간 중복 요청 회귀를 같은 조기 선택 분기에 복원했다. 최종5파일208/208·typecheck·diffcheck 통과 원출력을 대조했고, 보완 직전/직후1288파일 중 해당 테스트만 변경된 해시 검사도 확인했다. 전체 suite는 prompt 한 곳 변경이라 반복하지 않았다.
- 한계/상태: 모의 응답은 기존 경로 호환성을 확인할 뿐 모델의 공백 발견·종료 판단 능력을 입증하지 않는다. 서버가 의미적 충분성을 강제하지 않으며 실제 unknown 감소·정확도·완성률·비용 효과는 UNKNOWN. 새 유료 generation/count·평가 재실행·Git 조작·배포0, 미커밋·남은 구현 blocker 없음. E56의8/8은 이번 지시문 변경 전 결과로 유지한다.
- 근거: 설계=`/Users/jeonggyuju/.codex/artifacts/astra-large-unknown-20261114/termination-design.md`; 구현=`src/lib/purpose-provider.ts:188`, 직접검사=`purpose-provider.test.ts:81`, `purpose-diff-first.test.ts:156`. 실행 원출력은 기존 Sol session `01a1d4cc-8c19-79a1-bf5b-e0492e5ffe63`의 2026-11-14 최종 검사 기록이다. 별도 하네스/보고서 파일은 만들지 않았다.
- 후속 로컬 고정: 사용자 커밋 요청으로 `80a604dc`에 탐색 지시문 prefix·직접 테스트2파일·이번 work-log 항목만 포함했다. 기존 A+B와 다른 미커밋 자료는 제외·보존했고 push/배포는 하지 않았다. 208검사는 A+B가 포함된 활성 worktree 결과이며 이 분리 커밋만 별도 체크아웃해 재검사한 결과는 아니다.

### E59 · 2026-11-14 — 최신 실제8보고서의 사용자 독해 페이지 (응시 전)
- 사용자 요청으로 E56의 저장 보고서8개를 현재 ReportTopSummary의 접힌 상단 표 그대로 다시 렌더했다. E39/E54의 표시·기존 보면서90초 작성 방식을 재사용한 자료 제공이며, 새 모델 실험이나 E58 종료 안내의 실제 품질 검증이 아니다. 시작 화면과 응답 JSON에 E58 적용 전 생성물임을 명시했다.
- 8장9행·읽기/작성 합계90초·표 계속 표시·이전 노출 체크·응답JSON 다운로드. 정답키·사전 품질 주석을 페이지에 넣지 않고 자동 채점하지 않는다. 기존12장·원보고서·원점수는 그대로 보존한다.
- 기능12/12 통과(실제HTML 스크립트, 가상시계/DOM)·native Chrome의 시작 화면 직접 확인. 사용자 타이머 미시작·응답0, 독해/정확도/개선 효과 미측정. 제품 편집·유료 generation/count·Git 조작0. 근거=`/Users/jeonggyuju/.codex/artifacts/reader-latest-8-20261114/{reading-evaluation.html,reader-visible-90s-flow-checks.json}`. 브라우저에 http://127.0.0.1:8768/reading-evaluation.html 을 열어 제공했다.
- E59 모바일 제공 후속: 사용자가 다른 Wi-Fi의 휴대폰 접속을 명시해 기존 HTML만 임시 HTTPS 터널로 제공했다. iPhone UA 외부200·원HTML bytes 동일, gzip·타 경로404 확인. 자료/문항·제품·모델 변경0이며 새 평가 결과로 집계하지 않는다. 연결 근거=`reader-latest-8-20261114/mobile-share-check.json`; 링크는 터널 실행 중에만 유효하다.

### E60 · 2026-11-14 — 최신8보고서의 요청·소스 정확성 대조
- 요청/범위: 사용자가 화면의 내용이 잘 읽힌다는 의견을 주고 정확도를 조사해 표로 요청했다. E56의8보고서9행을 원 요청·고정 head/base 소스와 대조했다. 비정형 가독성 피드백이며 정식90초 응답/독해 점수가 제공된 것은 아니다. E58 적용 후 새 생성/품질 개선 시험과 구분한다.
- 직접 확인: GitHub 현재 PR8개의 title/body/head가 동결 입력과 모두 일치. 인용30범위/27파일을 정확 리비전에서 읽고 범위 유효30/30 확인, 누락 질문에 대응하는 추가7파일 조회. 실제 renderer의 상단6부합/3확인필요와 내부 core7supports/2unknown을 구분했다. 인용 위치의 존재나 확정 판정 비율은 정확도율이 아니다.
- 정적 대조 결과:5보고서의 검토한 핵심 사실 일치. Click3917은 구현 설명의 False가 소스와 맞지만 원문 activate를 최종 목적의 비활성화로 조용히 바꾼 차이를 확인했다. 자동으로 오부합1건으로 집계하지 않고 원문 충실성 위험으로 남긴다. pytest15374는 raw ID 설명이 맞고, 실제 추가된 changelog를 unread라 유보한다. Vitest11612도 mode→enabled 변환과 lazy load 소스가 존재하며 당시 미수집이었다. 원문의 printed timeline을 상세에서 UI 질문으로 다룬 범위 차이도 표시했다. 이 확인이 모든 유보를 supports로 소급 변경하는 근거는 아니다.
- 한계: 이번 검토 문장에 소스와 반대인 구현 설명을 발견하지 못했으나 전체 정확도100% 주장은 하지 않는다. 모델 보조 정적 대조이며 독립 사람gold·반례·새버전 반복 비교·대상 실행/성능 검증이 없다. 원점수/보고서/사용자 페이지·제품 변경0·유료generation/count·테스트 반복·Git 조작0. 새 수정은 시작하지 않았다.
- 근거=`/Users/jeonggyuju/.codex/artifacts/latest-8-source-accuracy-20261114/audit.json`(판정별 이유·고정 소스 URL·인용범위·원보고서hash, 원문 코드 비보관).


### E61 · 2026-11-15 — 삭제 정합·탐색 마감·스토어 준비와 조건부 재측정 STOP
- 사용자 승인 패키지에서 계정 삭제 push device 등록/쓰기 guard를 보완(S1, 3ba1dc05), 탐색 잔여59초 선택 전환·수집 근거 fallback을 구현(S2, bf688452), 정적 리뷰 샘플·개인정보 초안과 unsigned native 산출물을 준비(S4, 47d35c12). 배포/공개 게시/실계정 검증은 하지 않았다. 직접 검사 S1 73, S2 관련310·전체4817/74skip(이후 타입 보정14), S4 웹103·모바일34 통과. 기존 자료·미추적69 보존.
- 최종943파일 freeze 뒤 S3 smoke6→동일52 조건부 실행. smoke01 저장 완료, smoke02 assess/validation purpose_source_closure로 실패하여 STOP; 나머지smoke4·본52 미실행, 재실행/채점0. 생성11/count11, 신규 사용량 추정75.096원·신규unknown0. 누적노출3097.247/10000원에 승계unknown 최대585.216원 유지, 실청구UNKNOWN. 개선 효과는 미측정이다.
- 근거=launch2-20261115-supervisor/REPORT.md 및 launch2-20261115-S1/S2/S3/S4 전용 산출물. 실패 원응답·실제 참조 ID 목록은 보관되지 않아 원인 귀속은 미확정이다.

- 2026-11-16 스토어 차단 후속(별도 `codex/store-blockers-20261116`, 기준 `5fc58dbe`): 앱 계정 삭제 허용/필수 목록에 기존 SQL의 필수 `agentproof_mobile_push_devices`와 `agentproof_mobile_handoff_codes`를 맞췄다. SQL의 선택적 billing/legacy GitHub session 계약은 유지했다. 마이그레이션 최종 함수 목록 대조 회귀4개와 전체 설치 스키마의 tenant 테이블·실제 readiness 인자 정합을 검증했다. 관련62통과(SQL13포함), 전체1회4,859통과/106skip(기준4,855 대비+4), typecheck/diffcheck 통과. 개인정보404는 사용자가 미배포로 결론냈으며 현재 live revision은 사용자의 Vercel 확인 대상이다. 로컬 기준 소스의 production build `/privacy` HTTP200을 확인했지만 배포/앱 링크/페이지/배포설정 변경은 하지 않았다. 정책의 기존 미확정 항목과 이후 승인 배포·정확한 등록URL·링크 확인, 리뷰계정/AAB/iOS서명 준비만 `mobile/README.md`에 기록했다. 평가/유료/count·측정트리 접근·push/배포/merge0. 근거=`/Users/jeonggyuju/.codex/artifacts/store-blockers-20261116-B/`.

### E62 · 2026-11-15 — purpose_source_closure 제품/모델 구분·오프라인 수정
- 사용자 승인: 제품의 ID 전달 누락과 모델 오류를 먼저 구분하고 오프라인 재현·수정·회귀 후 새smoke6, 모두 정상일 때 동일52. 과거 시도와 gold/모델/프롬프트/판정/예산 상한을 유지한다.
- 작성자 원문 재구성의219span ID는 입력·응답schema enum·서버 inventory가 일치하여 전달 누락은 재현되지 않았다. 과거 실제 응답 ID/초기spec 부재로 smoke02가 미발급 ID 생성인지 서버 합집합 실패인지 UNKNOWN. 별도로 각 후보32개 이내 참조를 최종단위로 합칠 때33/64/256 합집합이 거절되는 제품 결함을 합성자료로 재현했다(32통과). E55의 초기 부모 합집합 수정과 같은 경계 문제지만, 이번 위치는 최종단위 compiler이다.
- 서버 파생 최종단위 합집합에 개별후보32 한도를 재적용하지 않도록 수정. 발급inventory membership·개별후보32·총절32·legacy32·미발급 source/code ID 거부·provenance 실패 재요청 금지는 유지. 관련6파일177/177·typecheck·diffcheck 통과. 제품코드1/테스트2파일, 미커밋이며 HEAD/index·기존미추적69 보존. 과거 실패를 복구했다고 주장하지 않는다.
- 근거=/Users/jeonggyuju/.codex/artifacts/source-closure-20261115-supervisor/{offline-result.json,id-inventory-audit.json,offline-before.log,offline-final.log,change.patch}. 새 측정은 별도 source-closure-20261115-measurement 경로에서 동일 누적노출을 승계해 실행 전 동결 후 진행한다. 이 오프라인 결과는 실제 완성률/의미 품질 개선 증거가 아니다.

- E62 실제 재측정 종료: 새smoke6/6 정상 저장 후 동일52로 진행했으나 본run13 locate/validation/localization_selection_reference 실패, run14는 생성/count0·source GET HTTP404와lab_unclassified 기록으로 전체STOP. 본52=완료12·실패2·미실행38, 재개/외부 재실행/의미채점0. HTTP404의 근본 원인과 과거smoke02 귀속은UNKNOWN이다.
- 새 관측에서 assess18회 ID 입력·schema·발급inventory 일치, closure 실패/미발급참조0. smoke05가 발급참조59개의 파생합집합을 보존해 완료됐다. 현재 제품 경계 통과의 실제 사례이며 일반 품질 개선이나 과거 실패 원인 확정이 아니다. 생성117/count117, 신규known추정573.922원+unknown최대50원. 승계unknown585.216원을 유지한 누적노출3721.169/10000원, 실청구UNKNOWN. 감독자가 정수 비용 계산과 ledger를 별도 대조했다.
- 종료 감사6392조건 통과, source/native/config943·HEAD/index·하니스38·과거1537핀 보존. 오프라인177검사 이후 제품코드 추가수정/전체검사 반복0. 근거=source-closure-20261115-supervisor/{terminal-audit.json,terminal-report.md,supervisor-cost-verification.json}, source-closure-20261115-measurement/{results/,ledger.json,STOP.json}. scope외 새 두 오류의 수정·재개는 시작하지 않았다.

- E62 사용자 승인 재개(재개 생성 전 고정): closure 코드·테스트3파일을 17c4a6bb에 로컬 커밋. 실제실행943바이트 그대로이며 HEAD/index metadata 변화만 별도 영수증에 고정했다. 사용자가 upstream삭제를 확인한 cobra2356은 live 웹/API404를 대조해 run14/40 양회차를분모제외, 원FAILED기록은 보존. 새분모50·정상완료≥48/50·허용실패2, run13실패1 유지·재시도없음. run01-13보존·run15부터40제외37회만재개, 종료후새G1/G2블라인드채점. 원gold/rubric/A메모와wrong-source0/critical0 게이트·누적1만원유지. 기존20슬롯관측후의명시적사용자변경이며최초사전등록으로표현하지않는다. 근거=source-closure-20261115-resume-supervisor/{commit-receipt.json,RESUME-PROTOCOL.json,cobra2356-live-http.json}.


### E63 · 2026-11-15 — closure 고정 재개 48/50·G1/G2 봉인 완료, 품질 게이트 FAIL
- 사용자 승인 범위 완료: E62의 closure 커밋 `17c4a6bb`·동일943파일 freeze에서 기존 run01~13을 유지하고 원15~39/41~52의37회만 재개했다. 재개36완료/1실패, 본50합산48완료/2실패/미실행0. smoke6/6은 별도다. cobra2356의14/40은 사용자 확인과 당시웹/API404를 근거로 양회차분모제외;14원실패보존·40호출0. 분모50/최소48/실패허용2는 초기관측후 사용자가 바꿔 재개 전에 고정한 수정이며 최초사전등록이 아니다. 외부재시도0.
- 결과: 완성률48/50 PASS, 잘못된소스부합 G1/G2각0, 언어실패각0. 두새컨텍스트가 같은 run24(mise15588 첫회차, opaque1fb577653fa4bb0923fd2ab2b855)의 핵심누락1건에 동의해 critical0 게이트와 전체품질게이트 FAIL. 암묵적 task daemon시작/문서는 설명했지만 명시적 start의quiet/silent전달·trailing --silent변환·quiet중복방지(F1)를 구현설명에서 누락했다. 두채점자의 같은원인을2건으로부풀리지 않았다. run50은 그동작을설명했지만 수집정책효과나발생단계의원인확정은아니며 stage_unknown유지.
- 실패보존: run13 locate/validation/localization_selection_reference(생성/count4/4), run38 write/parse/purpose_writer_cannot_write·analysis_ambiguous·HTTP200(7/7). 둘의의미점수N/A, 정상unknown또는0점으로채우지않았다. 고정측정을재실행으로대체하지않으며 후속진단대상은13참조검증·38writer모호성·24요청범위축소로구분한다. 새진단/제품수정/유료호출은시작하지않았다.
- 독립채점: fresh codex/gpt-6.1-sol/high/auto 두컨텍스트가동일48packet·고정rubric/A메모로각각7항목채점. G1 session01a1dee8-cff5-72d3-8b86-790787d3cc19, G2 session01a1dee8-e4c5-76c3-8f72-d8f7d8d0c70d. 양쪽봉인확인뒤에만원점수를열고운영대응표를연결했다. 336점수쌍중308동일·28차이(25보고서,모두1점차); 판정정확성10/핵심전달3/단정3/인용4/가독성8. gate판정이견0, 차이별양쪽이유보존·평균통합/재채점0. 단독점수를정답으로승격하지않았다.
- 무결성/한계: 실행종료감사8074/실패0, 감독자봉인·672점수필드·위치/ID·인용metadata·943런타임/HEAD/index감사6790/실패0. G1발급인용metadata78/G2 64, 보고서당최소1구간확인이며 전수소스감사/대상코드실행/사용자독해시험이아니다. 기존공유gold pointer14부수부분은양쪽UNSCORABLE, G1의과거reverse-iteration인용부족1부분추가UNCLEAR. 최초감독자검사기의28기계적표시는gold-only위치/제외pointer빈범위에사전errata를적용해해결했고초기기록·예외를보존했다. 원점수·gold·기준변경0.
- 블라인드제한: 동일모델의별도컨텍스트이지독립사람gold가아니다. 의미로사례추측가능, 초기발신작업명metadata에과거권고노출(G2명시). G1초기중간저장자동승인알림1회에평문초안판단이감독자컨텍스트로들어왔으나분석·공유·채점근거사용/점수피드백0, 이후Base64저장. 완전블라인드라고주장하지않는다. 최종모델입력trace미제공으로원인단계는추정하지않았다.
- 시간/비용: 본50 terminal(실패포함)≤180초44/50, 그안의정상완료42/50;nearest-rankP50 121.568초/P90 182.557초/max211.238초. 사후시간합격선0. 평가대상API누적known4006.404원+unknown최대685.216원=노출4691.620/10000원,잔여5308.380원·실청구UNKNOWN. 재개generation/count224/224, 본50합산304/304. closure입력trace50/출력49에서관측불일치·미발급참조0, 본유효파생합집합>32사례1·별도smoke05참조59보존. 과거smoke02원인UNKNOWN이며일반품질개선을입증한것은아니다.
- 봉인: G1scoresSHA b991a19ca6b111fde99759f3d6cab8d874cfd541572dec885bcd03dff123f72b, G2scoresSHA e3732fe4d3b6dc92a43c84862d3936c5fc3a437d230f9e20ce90e0db6d25d686. 두원점수/중간판단봉인후수정0. 근거=`/Users/jeonggyuju/.codex/artifacts/source-closure-20261115-grading/supervisor/{FINAL-REPORT.md,final-result.json,score-disagreements.json,postseal-slot-results.json,sealed-artifact-audit.json,BOTH-SEALS-OPEN-RECEIPT.json}` 및 G1/G2 seal. 이번최종기록외추가제품변경/커밋/push/배포0;이력은미커밋으로남긴다.


### E64 · 2026-11-15 — S1 미취득 구현 변경의 결정적 상단 표시

- 요청/범위: 취득 원본 소스 구간이 변경 hunk와 하나도 겹치지 않는 구현 파일을 `확인하지 않은 변경`으로 저장하고 접힌 상단에도 노출. 경로·변경 전후 hunk 줄 범위·제공된 헤더 문맥을 표시하며, 첫 5개 이후는 정확한 `외 n개`로 집계한다. 전체 목록은 JSON과 복사본에 남긴다.
- 구현 차이: 보충 읽기나 모델 판단을 늘리는 시도가 아니라, 기존 diff와 실제 취득 구간으로 읽기 공백을 표시하는 서버 투영이다. 기존 구현 파일 분류를 그대로 공유하며 판정·모델 입력·프롬프트·모델·seed OFF·읽기/호출/시간 한도를 바꾸지 않았다.
- 실제 검증: 새 합성 회귀 8/8 통과; 관련 기존 회귀 305개 통과. 전체 `pnpm test` 1회는 323 파일/4,804 테스트 통과, 9 파일/106 테스트 건너뜀. `pnpm typecheck`, `git diff --check` 통과. 테넌트 저장·서명 검증과 접힌 상단의 첫 5개/정확한 잔여 수를 확인했다.
- run-24: 저장 보고서 `1fb577653fa4bb0923fd2ab2b855`와 수집 영수증에 오프라인 재적용하여 `src/cli/daemons.rs`의 before 317–322 / after 317–336, `impl Daemons {`를 노출했고 기존 판정/필드는 동일했다. 보관된 원본 patch가 없어, 허용된 읽기 전용 GitHub compare GET으로 동결 head/diffBase의 메타데이터를 메모리에서 재구성했다. `changedFilesHash`와 hunk ID 5개가 일치한 `RECONSTRUCTED_PINNED_DIFF`이며 원본 입력 전체 재생이라고 주장하지 않는다.
- 결과/한계: 구현 및 오프라인 검증 완료; 모델·count·generation 호출/측정 0회, push/배포 없음. 파일 단위로 한 hunk와의 겹침만 확인하므로 파일 전체/모든 hunk의 읽기나 구현 정확성을 보증하지 않는다. 기존 봉인 보고서·점수·gold는 수정하지 않았다. 증거: `/Users/jeonggyuju/.codex/artifacts/unread-changes-20261115-S1/`의 `offline-result.json`, `diff-review.json`, `full.log`, `typecheck.log`.

### E65 · 2026-11-16 — writer cannot_write의 assess-only 제한 보고서

- 승인/차이: S1 예산 커밋 `dadf54c0` 이후 S2 별도 구현. E17의 작성기 제거·단일 final 실험과 달리 정상 작성 경로는 유지하고, 실제 parser가 schema-valid `cannot_write`로 거절한 경우에만 이미 검증한 assess 투영으로 완료한다. E61의 탐색 시간 제한 fallback과 E64의 미확인 변경 표시는 유지했다. 프롬프트·모델·호출/읽기/시간 한도·seed 정책·예산 코드는 변경하지 않았다.
- 구현: 기존 assess 문장·절별 판정·근거를 보존하며 보고서 상태만 `limited`로 표시한다. 새 reader 문장/재시도 없이 접힌 상단과 text/Markdown 내보내기에 locale별 `작성 단계 제한`을 노출하고, freshness·취소·권한·schema/invalid 실패 경계와 테넌트 서명 검증을 유지한다. 선택적 `purposeReview.completionFallbacks`는 `writer_cannot_write`와 실제 거절 사유, `localization_time_budget`를 각각 기록한다. 후자는 기존 selection reserve 또는 native locate/provider timer로 시간 제한 경로에 들어간 경우이며 둘이 함께 발생하면 두 항목을 보존한다. 기존 보고서의 필드 부재는 과거 발생 원인의 증거가 아니다.
- 오프라인 근거: 필수 run-07/run-38은 `analysis_ambiguous`, run-41은 `insufficient_description` 거절로 모두 적용 대상이다. 동결 코드 21개 해시와 writer 선행 projection 검증 순서를 대조했다. 원 assess 문장/전체 projection은 미보존이므로 정확한 과거 재생과 과거의 최종 freshness·서명 저장 성공은 UNKNOWN이다. 새로운 합성 회귀의 성공을 과거 세 보고서 복구나 실측 완성률/의미 품질 개선으로 승격하지 않는다.
- 검증: 관련 9파일 209검사 통과. 최초 전체 검사에서 예전 `cannot_write` 비저장 기대 1건이 실패해 해당 API 회귀를 제한 보고서 저장·인증 GET·서명·내보내기 검증으로 갱신했다. 갱신 후 최종 전체 1회는 325파일/4,838검사 통과, 9파일/106검사 skip; typecheck 통과. 새 유료 생성/count·측정·push·배포 0. 증거는 `/Users/jeonggyuju/.codex/artifacts/product-reliability-20261116-S2/`의 `phase-a-audit.json`, `phase-b-receipt.json`, `focused-final.log`, `api-focused.log`, `full-initial.log`, `full-final.log`, `typecheck-final.log`, `diffcheck.log`에 보존한다.

### E66 · 2026-11-16 — 무효 위치 찾기 응답의 기존 복구 경로 연결

- 배경/차이: `product-reliability-20261116-measurement`의 run-02(lipgloss #757)가 미노출 `lf_` 읽기 요청으로 `localization_scope_expansion` 중단. E61의 시간 제한·E65의 작성 거부 경로를 확대하는 대신, localizePurpose가 이미 복구하도록 지정한 7개 코드에서 runtime `onInvalid`가 예외를 던져 복구를 막던 연결을 수정했다. 허용 목록·원래 검증·읽기/호출 한도·모델/프롬프트는 유지한다.
- 변경: `onInvalid`는 예외 없이 opt-in `analysisDiagnostic`의 `localizationInvalid`에 reason·원응답 hash·재마스킹한 최대64KiB 원문만 기록한다. 진단 OFF에서는 기록하지 않으며 공유 보고서에는 원문을 넣지 않는다. `localization_invalid`는 기존 저장 enum에 이미 있었고 방출 코드 정합 회귀에 명시적으로 고정했다. 저장 summary의 제한을 접힌 상단·한/영 text/Markdown 안내와 JSON `purposeLimitations`에 보존한다.
- 검증: 새17회귀(7코드 표·0라운드·비복구6종·한/영 표시/내보내기·진단 경계), 관련198검사 및 보정 경로67검사 통과. 7코드 중 clause/tool/base 참조3종은 schema 선행 검사 또는 저장소 경계 상황 때문에 정확한 오류를 경계에 주입했다. 무취득0라운드는 기존 `purpose_no_citable_material`(assess/source)로 실패하며 평가·작성 호출과 저장이 없다. 예산·권한/접근·취소·무결성·분석 timeout은 실패를 유지한다. 최종 전체326파일/4,855검사 통과(기존4,838 대비+17), 9파일/106skip 동일; typecheck·diffcheck 통과. 최초 전체2실패는 과거 onInvalid 예외 기대와 불필요한 JSON 요약 전체 추가였으며, 비예외 계약 및 제한 코드만 내보내기로 고친 뒤 전체를 재검사했다.
- 상태/한계: 제품·회귀 커밋 `b84d9e9e`. 실유료 생성/count·새 측정·push·배포0이며 실제50회 완성률·의미 품질 개선은 미측정이다. 이미 읽은 소스만 쓰므로 `확인 필요`가 늘 수 있다. 기존 원자료 봉인2,119개와 미추적69개 파일은 해시 불변. 근거=`/Users/jeonggyuju/.codex/artifacts/localization-invalid-recovery-20261116/`의 `product.patch`, `related-final.log`, `corrections.log`, `full.log`, `full-final.log`, `typecheck-final.log`.

### E61 스토어 방침 후속 · 2026-11-16 — 한·영 확정본과 Preview 범위

- 사용자 확정값 Renggyu·기존 승인 Gmail·요청 후30일 처리기한을 반영하고 개인정보 Draft/placeholder를 제거했다. OpenAI API 공식 data controls/Services Agreement와 Supabase Free 백업 문서를 조회해 기본 학습·보관의 조건/예외를 직접 연결했다. 실제 코드의 계정/세션/권한/보고서/push/사용량·감사/비용/선택 진단 보관 범위를 대조했고 확인되지 않은 공급자 리전·무보관·운영삭제 성공을 약속하지 않는다.
- 웹의 상대 공개경로와 native 설정 API origin의 /privacy·/account/delete를 맞췄다. 관련 웹·SQL58검사(실제 임시DB SQL14포함), native13검사, 웹·mobile typecheck 및 웹 build/diffcheck 통과. 운영migration 확인용 SELECT SQL을 준비·로컬실행했으며 Production DB는 실행하지 않았다.
- 배포 권한은 codex/store-blockers-20261116의 정상push와 Preview만이며 Production 승격/환경·DB변경은 포함하지 않는다. 실제push·배포ID/URL·HTTP확인과 미검증 범위의 최종 영수증은 `/Users/jeonggyuju/.codex/artifacts/store-privacy-preview-20261116-B/`에 기록한다. 유료모델/count·평가·A트리접근·native build/sign/upload는 하지 않는다.

### E67 · 2026-11-16 — 무효 위치 찾기 응답의 측정 하네스 수집·집계

- 차이/범위: E66 제품 복구를 다시 바꾸지 않고, `b84d9e9e` 이후 HEAD `5fc58dbe`용 새 하네스 복사본을 보강했다. 일반 analysis diagnostics는 OFF로 유지하며 기존 invalid 전용 콜백만 감싸 `results/<run>.json`의 `localizationInvalid[]`에 reason·원응답 hash·재마스킹한 최대64KiB 원문을 저장한다. 원문은 집계·공유 보고서에 넣지 않는다.
- 지표: 서명·저장 보고서의 `purposeAssessmentSummary.limitations`를 run 결과 `reportLimitations`에 보존한다. `metrics.phases.{smoke,main}.localizationInvalid`와 terminal의 `{smoke,main}.localizationInvalid`에 완료 건수, 사유별 이벤트 수/고유 run 수, 해당 run별 및 합산 visible 확인 필요 행 비율을 추가했다. 실패·미실행은 분모 제외, 진단 부재는 별도 표시, 0행 비율은 null이며 기존 시간 제한 `localizationLimited`와 중복 가능하게 별도 집계한다.
- 검증/상태: 오프라인 fixture 최종7/7 통과. 가짜 provider로 정상 읽기 후 무효 lf_ 복구·서명 저장·진단 전용 원문 보존, 7사유 재마스킹/UTF-8 상한, 일반 진단 OFF, 실제 aggregate/postrun 출력 일치를 확인했다. 합성 main: invalid 완료3건·이벤트3건(scope_expansion2/schema1)·고유 run은 각1건·진단 부재1건·확인 필요5/8(62.5%), 시간 제한2건. 초기 fixture 2회는 식별자에 합친 canary의 마스킹 경계와 secret 선행 schema 검증을 혼동한 기대 때문에 실패했고, 원 로그를 보존한 뒤 scope 위반과 비밀 마스킹 fixture를 분리해 수정했다. 외부 네트워크·실유료 생성/count·새 측정0. 기존 봉인2,119개·미추적69개 보존; 제품 소스 변경0. 근거=`/Users/jeonggyuju/.codex/artifacts/product-reliability-20261116-localization-invalid-harness/`의 `result.json`, `harness.patch`, `offline-fixture-final.log`, `offline-fixture/`. 실행 GO·계약·재정산/freeze를 갖춘 측정 준비본은 아니며 기존 회계 상수는 복사 원본 값 그대로다.

### E68 · 2026-11-16 — 소스 미취득 종료의 결정적 변경 hunk 근거 보완

- 배경/차이: E67 재측정의 run-49는 locate round0/invocation2 provider timeout(60초) 뒤 source0으로 `purpose_no_citable_material` 종료했다. 이전 원자료·봉인(`60fccb0b…`)은 그대로 보존한다. 11/10의 일반 보충 seed 기본 OFF는 유지하며, 이번 보완은 정상/복구 가능한 `localizePurpose` 종료 시 실제 취득 source0이고 diff hunk가 있을 때만 기존 `seedUnreadChangedHunks`로 원본 근거를 읽는다. 첫 실패 원인에 한정하지 않으며 모델 호출·프롬프트·모델·한도를 추가/변경하지 않는다.
- 구현: `localization_no_source_seeded`를 실제 근거 취득 시에만 방출하고 저장 enum·서명 저장·접힌 상단 한/영 안내·text/Markdown/JSON export에 전달한다. 원본 읽기 출처와 한계를 남기며 판정을 자동 승격하지 않는다. source≥1이면 기본 seed 미실행, hunk없음 기존 실패, 예산·권한·취소·무결성·전체/탐색 deadline 경계는 유지한다. 제품 커밋=`d14250a3`(13파일); 이 E68은 기존 미커밋 E67을 포함하지 않는 별도 문서 커밋이다.
- 검증: 집중121검사·관련143검사·reader21검사 통과. 0라운드 무효응답/실제 provider timer 뒤 근거 완료, 정상 source0 종료에서 다른 변경 hunk 취득, 취득 source 보존, 무hunk·비복구 경계, 저장·한영 표시/export를 확인했다. 최종 전체326파일/4,867검사 통과, 9파일/106skip; typecheck·diffcheck·자기 diff 검토 통과. 첫 전체8실패는 새 source0 보완 때문에 직접 달라진 무읽기/실패 기대를 수정했고, 후속1실패는 reader fixture 고정100ms가 관측 wallMs보다 작을 수 있어 fixture만 보정했다. 원 실패로그와 최종로그를 보존한다.
- 새 측정/상태: `/Users/jeonggyuju/.codex/artifacts/product-reliability-20261116-zero-source-seed-remeasurement/`에서 기존 고정 smoke4+main50·동일 gold/rubric·중단규칙·outerRetries0을 복사해 새 ID로 준비한다. invalid/time cohort와 별도로 실제 source0 seed 근거 완료 건수·출처·확인필요 분자/분모를 기록한다. 누적 known5,778,648+모든 unknown hold1,200,976=노출6,979,624 milliKRW, 승인cap15,000,000; invoice UNKNOWN. READY 봉인 후 감독관 독립검증·시작 신호를 기다리며 이번 문서 시점 실측·의미 품질 개선은 미확인이다. qualifying terminal에만 새 blind packet을 준비하고 채점은 감독관이 운영한다.

### E69 · 2026-11-18 — 초기 목적 문장과 저장 검토 검증 일치

- 제품 기준 `d14250a3`, 작업 기준 `9b013406`에서 초기 목적 절의 `expectedObservable`, `conditions`, `exceptions`에 저장 검토와 같은 `safePurposeReviewText`를 적용했다. 기존 출처·스냅샷·중복 검증을 마친 뒤 문장 위반을 `purpose_spec_invalid`로 반환한다. legacy·explore·동결 스펙 재검증에 적용된다. 허용된 문장은 원문 그대로 사용한다. 제품 커밋 `502a5372`.
- 로컬 회귀에서 세 필드의 후행 공백·줄바꿈·경계 전각 공백·빈 값·600자/초과·UTF-16 길이·코드 표현을 검증했다. 변경 전 28건 중 13건이 실패했고, 변경 후 집중 5파일 176건과 typecheck를 통과했다. 기존 호출 재시도 검증과 저장 검토의 기본 행·원 목적 구성원 검사도 포함했다.
- 초기 전체 검사 22실패와 과부하 중 단일 worker 검사 24실패의 로그를 보존했다. 최초 실행의 20건은 Vitest 5초 제한, 1건은 assignability 결과 불일치, 1건은 writer fixture 총 100ms보다 긴 350ms writer 관측값 때문에 실패했다. 회복 후 대표 2건과 관련 6파일 133건을 통과했다. 최종 전체 `pnpm test --maxWorkers=1`에서 326파일 4,895건 통과, 9파일 106건 skip을 확인했다. 검사 시간 기준은 그대로 적용했다.
- 과거 실행의 위반 필드와 실제 완성률 변화는 미확인이다. 근거는 `/Users/jeonggyuju/.codex/artifacts/agentproof-e69-20261118-A2/`의 `regression-before.log`, `focused-final.log`, `full-initial.log`, `full-serial-loaded.log`, `recovery-six-files.log`, `full-final.log`, `typecheck-final.log`, `product.patch`에 있다.

### E70 · 2026-11-18 — GitHub 소스 읽기 재시도와 구간 계측

- 기준은 E69 `c978549f`다. 저장소·commit·tree 메타데이터와 blob GET이 전송/본문 timeout, HTTP 408 또는 5xx로 실패하면 기존 단계 기한 안에서 최대 한 번 재시도한다. 최초 전송은 메타데이터 7.5초, blob 4초로 제한하며 두 번째에는 기존 15초/8초 기한의 남은 시간만 사용한다. 재시도는 기존 읽기 횟수와 바이트 예산을 사용한다. 버린 본문은 바이트 예산에 포함하고 본문끼리 합치지 않는다. 재시도 전 비공개 접근 권한과 인증된 공개 저장소의 가시성을 다시 확인하고, 소스 검증을 거친 결과만 근거에 사용한다. 제품 커밋은 `cad1a1a1`이다.
- 일반 런타임과 E70 측정 옵션에서 모델 검증 재호출을 껐다. `agentproof_source_timing`은 성공·실패 시도와 검증의 전송/본문 대기, 로컬 처리, 검사, 미계측 시간을 민감 정보 없이 기록한다. 대기에는 스케줄링 지연이 포함되고 로컬/원격 실행과 겹칠 수 있다. 관측으로 과거 run-02의 `source_manifest_deadline` 원인을 확정할 수 없다.
- 집중 6파일 222건 통과 후 일반 HTTP 422 경계를 추가해 최신 GitHub 경계 44건을 통과했다. 첫 관련 검증에서 확인한 주입 backend 호환 문제는 경과 기한 강제 검사를 GitHub 경계에 한정해 해결했다. 첫 전체 검사에서 기존 assignability 검증 2건이 5초 기한을 넘겼다. 동일 기준으로 두 검사와 최종 전체를 다시 통과했다. 최종 전체는 326파일 4,934건 통과와 9파일 106건 skip이다. typecheck와 diff check를 통과했다.
- 순서대로 smoke 4개와 본 50개를 실행하고, 단계 전환을 넘겨 연속 실패를 세는 사전 규칙은 [E70 측정 프로토콜](e70-source-read-measurement-protocol.md)에 기록했다. 같은 gold·채점 기준을 사용한다. 새 유료 실행은 없으며 실제 종료 결과와 완료율 효과는 미측정이다.
- 근거는 `/Users/jeonggyuju/.codex/artifacts/agentproof-e70-product/`의 `focused-final.log`, `focused-updated-github.log`, `full-initial.log`, `recovery-focused.log`, `full-final.log`, `typecheck-final.log`, `product.patch`에 남겼다.

- 실측 최종 기록은 제품 `cad1a1a1`과 사전 프로토콜 `7bc17081`의 동결본에 해당한다. 앞 문단의 유료 실행 0회는 실측 전 제품 검증 시점의 기록이다. smoke 4/4 완료·0실패, 본 47/50 완료·3실패, 양 단계 미시도 0이다. 최장 연속 실패는 1회였고 조기 중단 없이 54슬롯을 시도했다.
- 본 실패는 `run-05`·`run-07`의 `locate/source` `source_manifest_deadline`과 `run-37`의 `assess/parse` `purpose_language_mismatch`다. 앞 두 건은 `tree_metadata` 최초 GET 도중 기존 15초 단계 기한이 소진됐다. 관측 경과는 각각 15,002ms와 15,620ms였다. `run-37`은 HTTP 200 응답에서 언어 검사를 통과하지 못해 저장 전에 종료했다. 계측된 소스 GET 시도는 smoke 37·본 453회이며 양 단계 소스 재시도와 모델 검증 재호출은 각각 0회였다. 소스 재시도 성공률은 분모가 0이라 미정의다.
- 타이밍 교란은 실측 하네스의 동기 무결성 검사와 비동기 GitHub 대기가 겹친 데서 관측됐다. `run-05`의 선행 대기 7,187ms 중 약 6,906ms, `run-07`의 중단된 tree 대기 7,007ms 중 약 6,886ms가 검사 구간과 겹쳤다. 겹침을 뺀 관측 잔여 시간은 각각 약 281ms와 121ms다. 이 값에도 이벤트 루프 스케줄링과 미계측 작업이 포함되므로 GitHub 순수 전송 지연과 타임아웃의 원인은 미확인이다.
- 생성 297회·count 297회이며 count 비용은 0이다. 신규 사용량 확인분 추정 1,175,866 milliKRW와 신규 미확정 유보 100,000 milliKRW를 반영했다. 누적 추정액 7,658,536과 최대 미확정 유보 1,400,976을 합한 노출액은 9,059,512 milliKRW다. 승인 상한 15,000,000 milliKRW까지 5,940,488 milliKRW가 남았다. 실청구액은 `UNKNOWN`이다.
- 완료 보고서의 `확인 필요` 행은 시간 제한 표본에서 smoke 3/4·본 30/64, 작성 제한 표본에서 smoke 1/2였다. 무효 위치 찾기와 소스 0건 보완 표본은 양 단계에서 0/0, 본 작성 제한 표본도 0/0이라 해당 비율은 미정의다.
- 독립 블라인드 채점에서 G1·G2가 각각 본 완료 47건을 7개 차원으로 평가했다. 329개 점수 비교 중 24개가 달랐다. 잘못된 소스 부합·핵심 사실 오류는 G1 0·0, G2 1·1이다. 두 지표의 G2 판정은 같은 보고서의 같은 부합 주장에 대한 것으로, 서로 다른 오류 두 건으로 합산하지 않는다. G1은 상단 설명을 고려해 경미하다고 봤고 G2는 해당 조건까지 포함된 부합 표시를 중대하게 봤다. 감독 재확인에서 그 조건을 뒷받침하는 소스 근거가 부족했다. 양측은 또 다른 저장 보고서 1건에서 한국어 지정과 일본어 상단 문장의 불일치를 각각 확인했다. 이 저장 건은 `run-37`과 별개다.
- **NO_GO.** 본 완료 47/50은 기준 48/50에 미달했고, 잘못된 소스 부합과 핵심 사실 오류도 두 채점자 모두에서 0건이어야 하는 기준에 미달했다. 결과 근거는 `/Users/jeonggyuju/.codex/artifacts/agentproof-e70-supervisor/`의 `terminal-audit.json`, `slot-audit.json`, `failure-diagnostics.json`, `timing-audit.json`, `transport-audit.json`, `grade-audit.json`, `adjudication.md`, `observer-summary.json`에 있다.

### E71 · 2026-11-18 — 한국어 저장 보고서의 목적·행 문장 검증

- 기준은 E70 결과 기록 `5ace8077`이다. 저장된 한국어 `run-08`에서 표 상단 목적 `purpose`와 `changeSummary.text`, 일부 본문·메모의 일본어는 작성 전 `assessProjection`과 바이트가 일치했다. 상단에 남은 일본어 목적은 assess에서 투영됐고 최종 Terra `readerRow.change.text`는 한국어였다. `run-37`은 HTTP 200 뒤 `assess/parse`에서 `text`/`han`의 `purpose_language_mismatch`로 저장 전에 거절됐다.
- 기존 검사는 입력 어디에든 같은 문자권이 있으면 새 어구에도 그 문자권을 허용했다. 보존된 `run-08` 체크포인트로 작성 전과 저장 후 필드를 대조했고, 같은 문자권만 가진 소스로 그 우회를 재현했다. 해당 회차의 원 assess 요청·응답 전체와 허용에 기여한 정확한 소스 항목은 확인할 수 없다.
- 한국어 생성 문장은 입력의 다른 단어로 kana를 허용하지 않으며, 한글 문맥 없이 독립된 Han 문장이나 Han 위주의 문장은 한국어 요건을 충족하지 못한 것으로 처리한다. Han 문자열의 원 언어는 이 검사로 식별할 수 없다. 한글 문맥의 짧은 한자 주석·이름·한 글자, 입력에 정확히 있는 명시적 인용·코드 리터럴, 별도로 검증되는 원문 인용을 허용한다. 생성 assess 응답, 작성 전 투영과 작성 없는 경우, 최종 `readerRow` 및 메모가 붙은 결과에 적용하며 저장된 과거의 읽기·서명 규약은 유지한다. `b96d74d7` 이후 원문형 문장만 인용부호나 백틱으로 감싼 필드도 한글 문맥을 요구하도록 `a2190567`에서 보완했다. 출처에 정확히 있는 짧은 이름·기술 리터럴과 구조적으로 검증한 원문 인용을 보호한다. 제품 범위는 `5ace8077..a2190567`이다.
- 기존 코드에서 합성 저장 경계 6건이 실제로 서명 경로까지 도달했다. 새 회귀 19건의 변경 전 결과는 16실패·3통과였다. 후속 인용 경계는 보완 전 집중 8건 중 4건이 실패했고, 정확히 인용한 일본어 문장도 서명된 결과를 만들었다. 최종 후보는 한국어·기술 리터럴 대조군과 새 보고서 서명·디코딩 경계를 포함해 집중 7파일 235건과 typecheck를 통과했다. 첫 전체에서 기존 assignability 검증 1건이 5초 기한을 넘겼다. 동일 기준의 해당 검증을 통과한 뒤 전체를 다시 실행했고 326파일 4,959건 통과·9파일 106건 skip을 확인했다. diff check도 통과했다.
- 이 기록은 실측 전 제품 검증이다. 실제 완료율과 언어 개선 효과는 미확인이다. 근거는 `/Users/jeonggyuju/.codex/artifacts/agentproof-e71-product/`의 `historical-language-trace.json`, `regression-before.log`, `marked-prose-before.log`, `focused-final.log`, `full-initial.log`, `recovery-focused.log`, `full-final.log`, `typecheck-final.log`, `product.patch`에 있다.

- E71 실측은 제품 `a2190567`을 동결해 진행했다. 위 기록은 실측 전 검증에 해당한다. smoke 4/4 완료·0실패, 본 38회 시도에서 35/50 완료·3실패·12미시도였다. 최장 연속 실패는 1회였고 `run-39`에서 무결성 규칙으로 중단했다. 고정 분모 50에서 E70은 47/50, E71은 35/50으로 둘 다 완료 기준 48/50에 미달했다. 두 측정의 개별 회차 결과 차이만으로 제품 변경의 인과 효과를 판단할 수 없다. 조기 중단에 따라 독립 블라인드 채점 없이 종료했으며 재실행은 0회다.
- E70 `run-05`·`run-07`의 실제 기한 여유는 각각 −2ms·−620ms였다. 동일한 합성 소스 대기 500/350/400ms와 당시 관측된 메인 스레드 정지를 사용해 각 회차를 오프라인에서 3쌍씩 재현했다. 검사 시점 분리 전후 중앙 기한 여유는 `run-05` −2.34ms→13,739.72ms, `run-07` −522.86ms→13,739.72ms였다. 과거 중단 없이 처리했을 때의 원격 응답 시간은 미확인이다. E71의 유효 구간 42개에서 워커 내부 중량 무결성 검사는 0회였고, 두 실제 회차 모두 메타데이터 GET 재시도 없이 보고서를 저장했다.
- 본 `run-13`은 `purpose/budget`의 `budget_store_unavailable`, `run-17`은 HTTP 200 뒤 `assess/parse`의 `text`/`cyrillic` `purpose_language_mismatch`로 거절됐다. `run-39`는 `write/freshness`에서 연결 이슈 GET이 8,006ms에 중단됐으며 마지막 HTTP 상태는 판독되지 않았다. 앞선 연결 이슈 응답 3건은 HTTP 200이었다. PR 메타데이터 응답 4건의 본문 해시는 동일했고, 생성 6건의 요청·응답 모델 ID가 일치했다. 고정 코드의 오프라인 대조에서 이슈 조회 불가와 내용 변경 모두 `GitHubPullRequestSourceChangedError`로 이어졌다. 중단 사유는 `lab_source_or_model_identity_mismatch`로 기록됐다. 실제 원격 이슈 내용의 변경 여부는 미확인이다.
- 저장된 한국어 본 보고서 20건의 상단 목적·요약·작성 행·메모 104필드에서 kana는 0자였다. 이 수치는 문자 집계이며 언어 품질 점수는 미채점이다. E70의 부합 이견 회차는 작성 전 투영·저장·표시가 모두 `supports`였다. 성공한 assess 원문은 미보존이며, 입력 enum의 모델 기원은 고정 reducer 경로와 재구성한 `supports`·`unknown`·`contradicts` 대조로 판단했다. 부합 경로의 제품 변경은 없었다.
- 생성 248회·count 249회이며 count 비용은 0이다. 신규 사용량 확인분 추정액은 938,322 milliKRW, 신규 최대 미확정 유보는 150,000 milliKRW였다. 누적 추정 8,596,858과 최대 유보 1,550,976을 합한 노출은 10,147,834 milliKRW로, 상한 15,000,000까지 4,852,166 milliKRW가 남았다. 실청구액은 `UNKNOWN`이다.
- 완료 보고서 `확인 필요` 행은 시간 제한 표본에서 smoke 1/1·본 7/26, 작성 제한 표본에서 smoke 1/2였다. 본 작성 제한과 양 단계 무효 위치 찾기·소스 0건 보완은 0/0이라 비율이 미정의다. 계측된 소스 GET은 smoke 35·본 358회였고 소스 및 모델 재시도는 모두 0회였고 소스 재시도 성공률은 분모가 0이라 미정의다.
- 봉인과 결과 근거는 `/Users/jeonggyuju/.codex/artifacts/agentproof-e71-supervisor/`의 `terminal-audit.json`, `slot-audit.json`, `paired-acceptance.json`, `boundary-audit.json`, `stop-diagnosis.json`, `saved-top-observations.json`, `language-acceptance.json`, `fit-provenance.json`에 있다. B-2 작성 거부와 B-1 핵심 조건 누락의 승인 후 검토 순서는 `B-priorities.md`에 기록했다.

### E72 · 2026-11-19 — GitHub freshness, 필수 조건 근거, 작성기 언어 불일치

- PR 메타데이터와 연결 이슈 GET에만 전송·본문 시간 초과, HTTP 408 또는 5xx에서 최대 한 번의 재시도를 허용했다. 최초 4초와 잔여 시간이 기존 8초와 이전 부모 기한을 공유한다. 권한·쿼터 오류와 일반 4xx는 즉시 종료한다. 재조회 불가, 관측된 소스 변경, head·base 변경은 각각 기계 판독 코드로 구분하며 불완전한 현재 PR 원문도 저장을 막는다.
- 활성 최종 평가 한 번에서 원래 각 구성 항목의 조건·예외 ID와 인용 가능 소스를 전달한다. 병합 행의 부합에는 서로 다른 필수 조건·예외 모두에 유효한 판정과 귀속 근거가 필요하다. 현재 head 근거 없이 이전 소스만으로 부합을 확정할 수 없다. 적용 가능한 공유 근거, 무조건 부합, 실제 반례를 보존한다. 인용 발급과 귀속은 서버가 검증하며 의미 부합은 평가와 채점의 범위다.
- 작성 단계만 언어 요건을 위반하면 해당 출력을 폐기하고, 권한과 freshness 확인 후 기존 assess 근거를 남긴 제한 보고서를 서명한다. `writer_cannot_write`의 사유 `language_mismatch`를 기록한다. assess 언어 위반과 기타 작성 오류의 실패 경계는 유지한다.
- 제품 범위 `26be532d..a1cd85d5`. 검증은 집중 8파일 359건, 전체 327파일 5,007건 통과·9파일 106건 skip, typecheck 및 diff check를 통과했다. 첫 전체 실행에서 기존 403 오류 객체 보존 회귀 2건을 확인하고 호환성을 보완했다. 첫 실행은 수정 작업 중 종료하여 완성 결과로 집계하지 않았다. 동일 후보의 고부하 전체 검사에서는 기존 5초 제한 10건과 작성 fixture 100ms 제한 1건을 넘겼다. 같은 시간 기준의 대표 3건이 회복된 뒤 전체를 다시 확인했다. 로그와 서명 합성 회귀의 근거는 `/Users/jeonggyuju/.codex/artifacts/agentproof-e72-product/`에 있다.
- [E72 실측 전 규약](e72-measurement-protocol.md)을 고정했다. 실측·유료 호출·채점은 0회이며 완료율과 의미 품질 효과는 미측정이다. E70·E71의 역사 및 기존 기준을 보존한다.

- 위 항목은 실측 전에 검증하고 고정한 범위다. E72 실측은 제품 `a1cd85d5`와 측정 기준 HEAD `05426cce`를 동결해 진행했다. smoke 4/4 완료, 본 50회 모두 시도해 47/50 완료·3실패·0미시도였다. 중단과 회차 무효화는 없었다. **NO_GO.** 완료 기준 48/50과 핵심 사실 오류·잘못된 소스 부합 각 0건 기준에 미달했다.
- 본 `run-04`는 `locate/usage`에서 공급자 HTTP 400 `invalid_prompt`로 거절됐다. `run-20`은 HTTP 200 이후 `purpose/parse`에서 `expectedObservable`의 `other_known` 문자권 언어 불일치로 거절됐다. `run-24`는 `purpose/validation`에서 조건 문장 끝 공백이 저장 문장 규칙에 걸려 `purpose_spec_invalid`로 종료됐다. 보관된 조건은 공백만 제거한 오프라인 대조에서 해당 규칙을 통과했다.
- 독립 블라인드 채점에서 G1과 G2는 각각 본 완료 47건을 채점했다. 원판정의 핵심 오류는 G1 3건·G2 4건, 잘못된 소스 부합은 G1 2건·G2 1건, 언어 실패는 양쪽 0건이었다. 감독관은 고정 소스로 329개 점수 비교 중 차이 40개와 플래그 차이 7개를 검토하고 원점수를 보존했다. 감독 판정의 중대 오류는 고유 회차 5건이다. `run-09`·`run-21`은 잘못된 부합, `run-39`는 잘못된 불일치, `run-32`는 핵심 사실 누락, `run-34`는 근거 없는 판정 유보다. `run-09`는 두 채점자가 모두 문제로 표시하지 않았으나 감독 재검토에서 추가했다. `run-35`의 조건부 판정 유보는 근거가 있었다.
- 본 완료 중 무효 위치 찾기 복구와 소스 0건 보완은 각각 0건이었다. 시간 제한 16건의 `확인 필요` 행은 14/33, 작성 제한 4건은 6/10이었다. 작성 제한의 사유는 `insufficient_description` 3건과 `language_mismatch` 대체 1건이었다. 한국어 본 완료 27건의 상단 필드 148개에서 kana는 0자였다. 문자 집계와 언어 채점은 각각 별도로 기록했다.
- 본 모델 판정과 저장 결과를 연결한 79행 중 39행에 조건·예외가 있었고, 부합 한 행이 `확인 필요`로 내려갔다. 관측된 조건·예외 근거 누락 상태로 저장된 부합은 0건이었다. 인용 형식과 발급 범위가 맞아도 `run-09`·`run-21`처럼 근거가 주장에 의미상 부합하는지 잘못 판단할 수 있었다. 재시도는 오프라인 회귀에서 확인했다. 실측에서 식별된 PR 메타데이터·연결 이슈 GET 312회에는 적격 일시 오류가 관측되지 않아 실측 재시도 효과는 미확인이다.
- 누적 사용량 확인분 추정액 9,842.678원과 최대 미확정 유보 1,600.976원의 합산 노출액은 11,443.654원이다. 상한 15,000원까지 3,556.346원이 남았으며 실청구액은 `UNKNOWN`이다.
- 후속 검토 제안 순서는 B-2 작성 과잉 거부, B-1 명시적 데몬 시작 조건 누락이다. 근거는 `/Users/jeonggyuju/.codex/artifacts/agentproof-e72-supervisor/`의 `terminal-audit.json`, `failure-diagnostics.json`, `adjudication.json`, `qualifier-live-audit.json`, `freshness-live.json`, `saved-top-observations.json`, `B-priorities.md`에 있다.

### E73 · 2026-11-19 — 생성 문장 정규화와 소스 비교

- E72 결과 `03666d16`을 기준으로 생성 응답의 스키마에 지정된 문장 양끝 공백을 언어·길이 검증과 새 ID·서명 생성 전에 제거한다. 내부 문자는 그대로 두며 원문 인용, 경로·ID·열거값, 입력 원문, 수집 근거와 과거 서명은 기존 방식으로 검증한다.
- 기존 최종 평가 한 번에서 필수 조건·예외의 이전 동작 보존 여부를 분류한다. 해당 주장의 부합에는 그 구성 항목에 귀속된 이전 소스와 현재 head 근거가 모두 필요하다. 둘을 확보해도 같은 동작과 범위를 비교하는 의미 판단은 따로 필요하다. 이전 시점이 없는 신규 바이트 보존과 유효한 반례를 대조했다.
- PR 본문과 연결 이슈가 같은 범위에서 양립할 수 없는 의무를 명시하면 구성 항목의 검증된 양쪽 span과 의미를 충돌 표시로 저장하고 판정을 유보한다. 같은 span과 의미의 반대 표기는 unit 순서와 무관하게 충돌을 유지한다. 같은 넓은 span에 별개 동작이 있는 경우까지 전이시키지 않는다. 서로 다른 표현의 의미적 동일성 판단은 모델과 원문 대조에 의존한다.
- 제품 범위 `03666d16..db945562`에서 정규화 필드 표, 병합·분리 조건 비교, 저장·서명·화면 회귀를 확인했다. 집중 12파일 438건과 최종 보완의 조건 비교 11건, typecheck와 diff check를 통과했다. 전체 검증은 328파일 5,091건 통과·9파일 106건 skip이었다. 이전 전체의 실패 1건은 양끝 공백을 거절하던 작성 회귀의 구기대였다. 응답에서 양끝 공백을 정규화하는 실제 작성 경로와 내부 개행 거절을 확인하고 같은 시간 기준에서 전체를 다시 통과했다. 로그와 변경 범위는 `/Users/jeonggyuju/.codex/artifacts/agentproof-e73-product/`에 있다.
- [E73 실측 전 규약](e73-measurement-protocol.md)에 고정 분모와 기준, 비교 보고와 인과 중단 해제 조건을 기록했다. 이번 제품 검증에서 실측·유료 호출·채점은 0회이며 완료율과 실제 의미 판단 효과는 미측정이다.

- 감독관 비교는 E70과 E72 모두 47/50 완료, 공통 완료 44쌍을 확인했다. E70에서 잘못된 부합은 `run-09`·`run-26`, 별도 과소 판정은 `run-06`이었다. E72에서 잘못된 부합은 `run-09`·`run-21`·`run-26`, 잘못된 불일치는 `run-39`, 별도 핵심 누락은 `run-32`, 별도 과소 판정은 `run-34`였다. 이 비교는 E72 원점수와 봉인을 그대로 두고 별도 결과로 기록했다.
- E72 `run-34`의 보관된 판정과 발급 귀속을 고정해 재생했다. `fe857ef2`에서 유효 인용 2개에 다른 목적의 인용 1개가 섞일 때 부합이 유보됐다. 해당 인용 하나만 제거하면 부합, 필수 조건 인용을 없애면 다시 유보였다. 이 검증으로 다른 회차의 결과 변화 원인까지 확정할 수는 없다.
- E72 `run-04`는 공급자의 정책 판정으로 거절됐고 세부 원인은 확인되지 않았다. `run-20`은 한국어 요청에 대해 실제 생성 문장에 다른 언어가 나온 사례다. 근거는 `/Users/jeonggyuju/.codex/artifacts/agentproof-e73-supervisor/`의 `comparison/adjudication.json`, `comparison/replay-fe857ef2.json`, `diagnostics.json`에 있다.
- **NO_GO.** 사용자가 정한 인과 중단 조건이 충족되어 E73 유료 smoke와 본 실행은 시작 전에 종료했다. 재개 승인 범위는 없다. E73 신규 제품 호출은 0회이며, 이월 최대 노출액은 11,443.654원이고 채점 실청구액은 확인되지 않았다.

- 사용자가 E73 재개를 별도로 승인했다. 위의 최초 E73 유료 실행 0회와 중단 결정은 해당 시점의 결과다. 제품은 조건·예외 판정에서 다른 구성 항목에만 발급된 인용을 제거한 뒤 해당 항목의 유효한 근거로 판정한다. 유효한 현재 근거가 모두 사라지거나 보존 판정의 필요한 이전·현재 근거가 부족하면 판정을 유보한다. 발급되지 않은 ID는 검증에서 거절한다. 정상 화면·공유·복사·내보내기는 판정 표 앞에 근거 링크 확인 안내를 한 번 표시한다.
- E72 `run-34` 보관 입력과 귀속 해시를 고정한 재생에서 `fe857ef2`는 유보, 재개 후보는 유효한 구성 항목 인용으로 부합을 냈다. 다른 항목 인용은 해당 행에 전달되지 않았다. 필요한 조건의 근거가 없는 대조는 계속 유보됐고, 보존 주장의 한쪽 소스가 없는 `run-09`·`run-39` 대조도 유보됐다. 오프라인 재생은 과거 실제 보고서나 원점수를 변경하지 않는다.
- [재개 실측 전 규약](e73-measurement-protocol.md#resumed-authorization)은 고정 smoke 4회와 본 50회, 베타 본 완료 ≥48/50, 전체 완료본의 잘못된 부합+불일치 합계 ≤1건, 독립적 핵심 사실 오류 0건, 모든 긍정 행의 유효한 출처를 요구한다. 정식 목표의 잘못된 부합·불일치 합계는 0건이다. 과소 판정은 두 기준에서 제외한다. 기존 블라인드 채점·중단·예약 규칙과 이월분 포함 20,000원 상한을 유지한다. B-1·B-2는 보류했다.
- 제품 `2cf6c219`의 관련 6파일 222건 통과, 전체 328파일 5,094건 통과·9파일 106건 skip, typecheck와 diff check를 확인했다. 첫 전체에서 기존 assignability 검증 한 건이 5초 제한을 넘겼다. 같은 제한으로 해당 검증을 통과한 뒤 동일 후보 전체를 다시 확인했다. 계측은 기술 ID·해시만 사용하며 실제 정규화 이벤트, 적용 가능한 이전·현재 인용, 확인된 충돌을 저장 행과 대조한다. 이번 오프라인 제품 검증에서 유료 호출·신규 실측·채점은 0회다. 근거는 `/Users/jeonggyuju/.codex/artifacts/agentproof-e73-resume-product/`에 있다.

#### E73 재개 실측 종료 · 2026-11-20

- **NO_GO.** 제품 `2cf6c219`와 첫 호출 전 규약 `cd47fa90`으로 스모크 4/4, 본 8/50을 완료했다. 본 12회 시도 중 4회 실패했고 38회는 미시도다. 04회차는 입력 단계에서 약 330초의 회차 기한이 만료됐으며 이 회차의 모델 호출 장부는 비어 있다. 세부 대기 위치는 미확인이다. 10회차는 목적 추출, 11·12회차는 소스 위치 탐색의 생성 요청에서 각각 공급자 HTTP 503을 받았다. 12회차 직후 연속 3회 실패 규칙으로 종료했다.
- 베타·정식 모두 공통 완료 기준 48/50을 충족하지 못했다. 사전 규약상 본 50회 시도 전 종료되어 블라인드 채점 대상이 성립하지 않았다. 틀린 부합·불일치 수, 핵심 사실 오류 수, 과소 판정 수, 규칙 발동 행의 최종 의미 정오는 미측정이다. 표시된 부합 7행 모두 발급된 인용을 가지며 고정 소스에서 리비전과 줄 범위를 확인했다. 인용의 실질적 타당성에 대한 합격 판정은 보류했다.
- 본 완료본의 표시 11행에서 부합 7, 확인 필요 4였다. 동일 입력의 E72 완료본 8건에서는 확인 필요가 1/9행이었다. E73 보존 규칙은 3개 조건·3행에서 이전과 현재 인용을 모두 확인했다. 03·09는 부합, 07은 이미 확인 필요였으며 이 규칙이 부합을 취소한 행은 없었다. E73 실제 09와 한쪽 근거를 뺀 오프라인 회귀는 입력이 다르다. 출처 충돌 0쌍, 앞뒤 공백이 바뀐 필드 0개였다. 스모크는 별도로 6행 중 확인 필요 1행, 보존 검사 3개 조건·2행, 확인된 충돌과 공백 변경은 각각 0이었다.
- 본 무효 복구 0, 무소스 seed 완료 0, 시간 제한 완료 1건(확인 필요 0/1행), 작성 제한 0건이다. 확인 가능한 사용량의 누적 환산액 10,144.544원에 미확정 최대 예약 1,750.976원을 반영한 노출액은 11,895.520원이다. 이번 증가분은 451.866원, 20,000원 상한 중 잔여는 8,104.480원이다. 실제 청구액은 미확정이다.
- 종료 봉인 SHA-256은 `464d02411c57872c3e060ba3d969b1dc58c3aac50ee8457d75f7ac9203a83d53`이다. 봉인 파일 4,478개의 해시와 기존 실험·측정 작업 트리 보존을 재검산했다. [종료 및 비용 검산](/Users/jeonggyuju/.codex/artifacts/agentproof-e73-resume-supervisor/terminal-audit.json) · [규칙별 관측](/Users/jeonggyuju/.codex/artifacts/agentproof-e73-resume-supervisor/early-observations.json) · [B-2·B-1 제안과 사용자 대기 목록](/Users/jeonggyuju/.codex/artifacts/agentproof-e73-resume-supervisor/decisions-ko.md)

### E74 · 2026-11-20 — 생성 응답 헤더 기반 일시 오류 재시도

- 활성 Luna 분석과 Terra 작성의 생성 POST는 첫 응답의 본문을 읽기 전에 HTTP 502·503·504를 받았을 때만 200ms를 기다리고 같은 요청을 최대 1회 다시 보낸다. count는 논리 요청당 한 번이다. 원래 단계 기한과 권한·예산 검사를 적용한다. 기타 HTTP 상태, 응답 없는 전송 오류, 읽기 시작한 본문과 생성물 검증 오류에서 추가 생성 요청은 없다.
- 호출을 별도 p_call로 예약하고 같은 논리 요청으로 연결한다. 공급자 사용량이 미확정이면 첫 시도의 예약액을 그대로 유보하며, 두 번째 요청도 별도 예약을 받아야 전송된다. 기존 장부에서 판정·응답 상태·실측 대기·중단 여부를 조회할 수 있다. 로컬 SQL 검증에서 응답 손실에 대비한 중복 방지, 대기 취소 기록, 허용 필드만 저장하는 경계와 90일 로그 정리를 확인했다.
- 검증은 집중 8파일 253건 통과, 전체 333파일 5,147건 통과·4파일 74건 skip, typecheck와 diff check 통과이다. 첫 전체 실행은 큐 테스트에서 공유 비과금 fixture가 새 전송 표시 콜백을 전달하지 않아 3건 실패했다. fixture만 보정한 뒤 같은 제한으로 다시 통과했다. 제품 범위는 `bc4db4ca..ec672422`다. 근거는 `/Users/jeonggyuju/.codex/artifacts/agentproof-e74-product/`에 있다.
- [E74 실측 전 규약](e74-measurement-protocol.md)에 기존 4개 스모크와 50개 본 입력, 베타·정식 기준, 11,895.520원 이월분을 포함한 누적 20,000원 상한과 재시작 조건을 고정했다. 연속 3회 실패가 독립적으로 공급자 장애에 귀속되고 동일 API의 정상 회복이 확인된 경우에만, 같은 고정본에서 새 비용 장부로 스모크부터 한 번 재시작할 수 있다. 로컬 제품 검증의 유료 호출·실측·채점·원격 마이그레이션은 0회다.

#### E74 실측 종료 · 2026-11-20

- **베타 NO_GO · 정식 NO_GO.** 제품 `ec672422`, 첫 유료 호출 전 규약 `8096c7f4`로 시작했다. 스모크 4건 중 3건을 시도했고 세 건 모두 실패했다. 스모크 잔여 1건과 본 50건은 미시도다. 세 회차 모두 보고서 파일과 내보내기 파일을 기록한 뒤 측정 워커의 완료 영수증을 쓰지 못해 330초 제한으로 종료됐다. 이 파일들을 완료본으로 집계하지 않았다. 본 완료 0/50으로 두 층의 완료 기준 48/50을 충족하지 못했다. [회차별 근거](/Users/jeonggyuju/.codex/artifacts/agentproof-e74-supervisor/restart-causal-decision.json)
- **VERIFIED · 측정기 결함.** 로컬 비용 예약의 HTTP 요청 식별자와 모델 생성 요청 식별자를 같은 필드에 기록해, 예약 응답 19건(각 7·6·6건)이 자신의 시작 기록과 연결되지 않았다. 봉인 원자료를 읽으면 `lab_budget_outcome_without_start`가 재현된다. 결과 집계 예외 시 로컬 예산 서버가 열린 채 남아 부모가 워커를 종료했다. 별도 오프라인 복사본에서 두 식별자를 분리하고 실패 경로에서도 서버를 닫았다. 정상 대조는 결과 영수증 전송과 자식 종료까지, 강제 오류 대조는 기한 대기 없이 실패 종료까지 확인했다. 실측 원본과 원점수는 그대로다. [원자료 재생](/Users/jeonggyuju/.codex/artifacts/agentproof-e74-supervisor/finalizer-direct-evidence.json) · [수정 전후 검증](/Users/jeonggyuju/.codex/artifacts/agentproof-e74-supervisor/offline-finalizer/reproduction.json) · [오프라인 수정본](/Users/jeonggyuju/.codex/artifacts/agentproof-e74-supervisor/offline-finalizer/correction.patch)
- **생성 재시도와 입력 대기.** 사전 확인에서 공식 Responses 상태는 정상이었고 두 모델 조회는 HTTP 200이었다. 실측 스모크의 생성 19건과 무료 토큰 계산 19건은 모두 HTTP 200이었다. 502·503·504 첫 응답 0건, 재전송 0건, 재시도 성공률은 분모 없음이다. 생성 19건 모두 사용량이 확인됐다. 첫 생성까지 8.859초, 8.712초, 4.966초였고 당시 미종료 입력 대기는 없었다. 측정기 종료 처리 결함으로 공급자 장애에만 허용된 2차 에피소드 재개 조건은 충족되지 않았다. [재시도 장부](/Users/jeonggyuju/.codex/artifacts/agentproof-e74-supervisor/retry-result.json) · [시작 직전 상태](/Users/jeonggyuju/.codex/artifacts/agentproof-e74-supervisor/status-pre-go.json)
- **의미 품질 미측정.** 본 완료본의 표시 행은 0개다. E72의 확인 필요 29/79행(36.7%) 대비 변화, 과소 판정, 틀린 부합·불일치, 핵심 사실 오류, 모든 부합 인용의 타당성, 보존 조건·출처 충돌·공백 정규화 규칙의 실제 발동과 정오는 미측정이다. 본에서 무효 복구·무소스 seed·시간 제한·작성 제한으로 완료한 건은 각각 0건이며 비율은 분모가 없다. [비교 분모](/Users/jeonggyuju/.codex/artifacts/agentproof-e74-supervisor/visible-result.json)
- **비용·무결성.** 이번 사용량 환산액은 78.965원이고 새 미확정 예약은 없다. 누적 사용량 환산 10,223.509원과 기존 미확정 최대 예약 1,750.976원을 합한 노출액은 **11,974.485원**, 20,000원 중 잔여는 **8,025.515원**이다. 실제 청구액은 미확정이다. 종료 봉인 파일 4,603개의 해시, 측정 코드·인덱스와 기존 실험 보존을 확인했다. [종료 검산](/Users/jeonggyuju/.codex/artifacts/agentproof-e74-supervisor/terminal-audit.json) · [원장 대조](/Users/jeonggyuju/.codex/artifacts/agentproof-e74-supervisor/final-ledger-crosscheck.json) · [B-2·B-1 재제안과 대기 목록](/Users/jeonggyuju/.codex/artifacts/agentproof-e74-supervisor/followups-ko.md)

### E75 · 2026-11-21 — E74 제품 재시도의 측정 전 게이트

- **베타 미측정 · 정식 미측정.** 제품 `ec672422`, 최종 [측정 규약](e75-measurement-protocol.md) `e5cb2935`, 측정기 SHA-256 `3ea0d6bf37d94dfcec1af19198cc7298d0d7516be87b0f7c2cd8d431ff0a1c59`. G3 실패로 유료 에피소드를 열기 전에 종료했다. 스모크 완료 0/시도 0(계획 4), 본 완료 0/시도 0(계획 50)이다. E74 결과는 합산하지 않았다. [게이트 판정·근거 해시](/Users/jeonggyuju/.codex/artifacts/agentproof-e75-supervisor/gates.json) · [실측 분모와 비용](/Users/jeonggyuju/.codex/artifacts/agentproof-e75-supervisor/terminal-result.json)
- **G1·G2 VERIFIED.** E74 양쪽 측정기와 런타임의 31,892개 항목에서 지정 패치와 결과 집계 강제 중단만 코드 차이로 확인했다. 최종 드라이버는 첫 슬롯 집계 오류 6개 시나리오에서 실제 오류 코드로 41–62ms 만에 멈춰 다음 슬롯을 시작하지 않았다. 마지막 집계에서 발생한 오류도 중단으로 남겼다. 중단 시험에서 슬롯 승인과 자식 입력은 로컬 fixture였다. [파일별 해시·diff](/Users/jeonggyuju/.codex/artifacts/agentproof-e75-supervisor/g1g2/G1.json) · [중단 영수증](/Users/jeonggyuju/.codex/artifacts/agentproof-e75-supervisor/g1g2/G2.json)
- **G3 FAILED.** 봉인된 드라이버가 요구하는 작업 경로에서 실제 진입은 `lab_operational_GO_absent`로 종료됐다. 합성 부모·소스를 사용한 하위 경로에서 워커, 예산 HTTP, SQL 원장, 결과 집계, 영수증의 해시 일치와 소켓 종료를 확인했다. 모두 200인 경우의 생성은 6건이었다. 503→200과 503→503에서는 각각 최초 홀드와 별도 2차 예약이 있었다. 추가로 실제 60초 기한의 만료를 관측했고, 해당 논리 요청의 대기 79ms에서 `aborted`, 최초 홀드 50원, 2차 예약 0·전송 0이었다. 규약은 ④에도 별도 2차 예약을 요구한다. [진입 및 하위 경로](/Users/jeonggyuju/.codex/artifacts/agentproof-e75-supervisor/g3/result.json) · [실제 기한과 SQL](/Users/jeonggyuju/.codex/artifacts/agentproof-e75-supervisor/g3/natural-deadline.json)
- **G4 VERIFIED · G5 미측정.** 최종본의 기존 검증 81개 명령과 별도 봉인 fixture 2개가 모두 성공했다. 71개 TAP 검사와 의미 fixture 3개가 통과했다. G3 실패로 당일 Responses 상태·모델·가격·조건의 외부 조회는 실행하지 않았다. [기존 명령과 로그](/Users/jeonggyuju/.codex/artifacts/agentproof-e75-supervisor/g4/round2/results.json) · [추가 fixture](/Users/jeonggyuju/.codex/artifacts/agentproof-e75-supervisor/g4/final-supplement/results.json)
- **비용과 품질.** E75 신규 사용량 환산 0원, 신규 미확정 예약 0원이다. 누적 환산 10,223.509원과 미확정 예약 1,750.976원의 합은 **11,974.485원**, 상한 20,000원 중 잔여는 **8,025.515원**이다. 실청구액은 미확정이다. 두 단계 모두 첫 응답 상태별 건수, 502·503·504 트리거, 2차 전송과 결과, 경과·중단 대기는 각각 0/0(분모 없음)이다. 실측 재시도 효과, 과소 판정, 핵심 오류, 긍정 행 인용, 결정적 규칙 및 E72와의 확인 필요 비율 변화는 미측정이며 E73 본 04의 원인은 미확인이다. [이월 검산](/Users/jeonggyuju/.codex/artifacts/agentproof-e75-supervisor/carry-check.json) · [사용자 대기 목록](/Users/jeonggyuju/.codex/artifacts/agentproof-e75-supervisor/queue.md)

### E76 · 2026-11-21 — 서비스 수준 본 측정, 인용 줄 범위, 작성 거절 시 표시

- **베타 NO_GO · 정식 NO_GO.** 제품 `ec672422`: 스모크 3/4, 본 48/50. 잘못된 부합 2건(09, 26), 잘못된 불일치 0건. 독립 핵심 오류·누락 4건: 07은 import 시점 즉시 접근 요청 누락, 12는 옵션 순서 오기술, 32는 `routergroup.go` 24–28행 미수집, 37은 "0 미만" 오기술. 인용까지 유효한 상단 부합은 34/38행, 확인 필요는 38/83행, 과소 판정은 6행. 비용 1,828.601원.
- 수정: `cb4d5eed`는 줄 끝 개행 다음 위치를 실제 줄로 세던 인용 범위 오류를 고쳤다. `4bbf6b44`는 작성기가 거절해도 그 행의 인용된 평가 관측을 변경 칸에 표시한다(B-2). 작성기 지시 실험 `487f5dc2`는 독립 PR에서 효과가 불분명해 `35b36a7d`로 되돌렸다.
- 영향 5슬롯 재측정: 완성 5/5, 파일 밖 인용 5/11→0/10행, 유효 부합 인용 5/6→6/6행. 전체 5,120건 통과. 근거=`/Users/jeonggyuju/.codex/artifacts/agentproof-e76-supervisor/`의 `report.md`, `adjudication.json`.

### E77 · 2026-11-22 — E76 오류 6건의 단계별 원인 판정

- 당시 전송한 생성 요청과 SHA-256이 같은 요청으로 평가 단계만 한 번씩 다시 실행했다. 09·26·12·37은 평가 모델, 32는 소스 수집 누락, 07은 목적 추출과 평가 모델이 원인이다. 같은 입력에서 26의 핵심 부합 오류는 재현됐다.
- 후보 `5f5c7ff3`(복합 평가에서 미해결 조건을 인용 행 옆에 유지, 브랜치 `codex/e77-scoped-condition-evidence`)를 만들었다. 근거=`/Users/jeonggyuju/.codex/artifacts/agentproof-e77-supervisor/diagnosis-ko.md`, `diagnosis.json`.

### E78 · 2026-11-22 — 후보 `5f5c7ff3` 표적 재평가

- **FAILED · 후보 미채택, 본 50회 미실행.** 16사례 × 3회 × 기존 `4bbf6b44`/후보로 평가 96회를 실행했다. 기존에서 목표 오류가 재현된 빈도(09 0/3, 26 0/3, 12 1/3)가 사전 기준 2/3에 못 미쳐 개선을 입증할 수 없었다. 대조군 유지와 확인 필요 감소 조건도 충족하지 못했다.
- 별도 표시 수정 `d6b3337c`: 작성 거절 시 제목 미리보기를 원래 제목 길이로 제한한다. 근거=`/Users/jeonggyuju/.codex/artifacts/agentproof-e78-supervisor/report.md`, `protocol.json`.

### E79 · 2026-11-22 — 평가 응답 계약 복구(오프라인)

- `f2fdbb7c`: 근거를 다른 목적에 연결한 평가 행은 그 연결을 제거하고 확인 필요로 내린다. 평가 모델이 빠뜨린 목적은 서버 발급 제목으로 확인 필요 행을 복원한다. 이전에는 둘 다 `purpose_final_intent_reference`·`purpose_final_clause_reference`로 회차 전체가 실패했다. 추가 모델 호출은 0회다.
- E76 실패 20·50회 원응답 재생에서 저장·표시까지 통과했다. E76 성공 48건과 E78 원응답 48건에서는 결과·행·표시가 바뀌지 않았다. 전체 5,123건 통과. 본 측정 0회. 근거=`/Users/jeonggyuju/.codex/artifacts/agentproof-e79-supervisor/report.md`.

### E80 · 2026-11-22 — `f2fdbb7c` 본 측정

- **베타 NO_GO · 정식 NO_GO.** 스모크 4/4, 본 47/50. 오적합 4건: 09·26·44는 잘못된 부합, 50은 잘못된 불일치. 독립 핵심 오류 2건, 조건 전체를 입증하지 못한 부합 인용 5행. 비용 1,346.228원, 누적 노출 15,774.897원.
- 공통 원인: 평가 단계가 인용 코드가 저자가 정한 상황·경계·시점에서 주장을 입증하는지 확인하지 않았다. 09는 비활성 입력 경로 정리, 26은 참조 해제 시점, 44는 1초 하한, 50은 옵션·설정 양쪽 경로가 빠졌다. 근거=`/Users/jeonggyuju/.codex/artifacts/agentproof-e80-supervisor/report.md`, `/Users/jeonggyuju/.codex/artifacts/agentproof-e81-supervisor/common-cause.md`.

### E81 · 2026-11-22 — 같은 전제 대조 지시와 workflow 본문 읽기 제한

- `923469f5`: 평가 지시에 같은 전제 검사를 넣었다. 저자 원문의 제한까지 포함한 모든 핵심 주장에 대해, 부합은 인용 줄이 전제 아래에서 경계·순서·활성 경로를 거쳐 결과에 닿음을, 불일치는 같은 전제의 도달 가능한 반례를 요구한다. 어느 쪽도 정할 수 없으면 확인 필요로 두고 빠진 부분을 적는다. 예시 테스트는 그 사례만 입증한다. GitHub workflow 헤더·본문 읽기를 2.5초로 제한하고, 멈추면 PR·체크 근거를 유지한다.
- **베타 NO_GO · 정식 NO_GO.** 스모크 4/4, 본 48/50. 실패 2건은 09(평가 응답 문장 661자 > 600자 스키마)와 18(목적 문장에 키릴 문자, `purpose_language_mismatch`)이다. 잘못된 부합 0건, 잘못된 불일치 1건(39.1), 독립 핵심 오류 1건(26.1: 실제 반례가 있는데 다른 구성 항목인 non-daemon으로 설명), 부합 34행 중 인용 충분 30행(13.1·23.2·28.1·31.1 부족), 확인 필요 33/77행, 과소 판정 14행. 베타 기준 중 완성·오판정은 충족했고, 핵심 오류 0과 전 부합 행 인용은 미달이다.
- 비용 1,388.840원. 누적 노출 17,163.737원, 상한 20,000원 중 잔여 2,836.263원(실청구 미확정). 근거=`/Users/jeonggyuju/.codex/artifacts/agentproof-e81-supervisor/`의 `adjudication.json`, `supervisor-overrides.json`, `costs-final.json`, `failed-response-receipts.json`.

### E82 · 2026-12-02 — 이중 판정 합의, 재요청 재활성, 부가 요청 표시(오프라인 구현)

- 설계: 별도 세션 설계서 「E82 설계도」. 지시문은 동결(`c6f51da8` 해시 고정 테스트)하고 모든 입력에 같은 구조 변경만 했다. 이전 시도와의 차이: E07·E09·Q04는 다른 역할의 checker가 이의를 내는 방식이었고, 이번은 같은 판정을 두 번 하고 서버가 결정적으로 합의한다. W3는 E32의 핵심/부가 구분 표시를 되살린 것이다.
- 제품:
  - W2 `b77c379b`: 런타임 검증 재요청 1회를 켜고, 대상을 단위 안의 모든 생성 문장 길이 오류로 넓혔다.
  - W1 `9504bc1a`: 소스 읽기·판정을 각 2회 병렬로 하고, 근거는 합집합(32개/96,000B)으로 묶는다. 두 표본이 모든 구성 항목에서 같은 표시 판정일 때만 부합·불일치를 유지한다. 호출 상한은 18, 끄는 스위치는 `AGENTPROOF_PURPOSE_DUAL_JUDGMENT=0`.
  - W3 `b189c19c`: 핵심 부합 + 미확인 부가 요청은 부합으로 표시하고 "부가 요청 n건 확인되지 않음"을 붙인다. 확인 필요 행은 메모 1줄을 보여 주며, 서버가 저장한 미통과 조건·예외 문장(`checkFocus`)을 우선한다.
  - 통합 후보 `claude/e82-beta-candidate` `69cb15ba`.
- 검증(0원):
  - 통합 후보 전체 5,146건 통과·109건 건너뜀, 타입 검사 통과.
  - E78 보존 응답 합의 사전 기준: 틀린 단정 2→0, 맞는 단정 유지 88%(132/150).
  - E81 저장 보고서 48건 재표시: 라벨이 바뀐 행 3개(모두 규칙 대상이며 E81 과소 판정 행), 확인 필요 33→30행.
  - E81 실패 원응답 2건은 재요청 대상임을 확인했다. 단, 판정 요청이 보존되지 않아 이후 무결성 검사까지의 재생은 하지 못했다.
- 한계: 유료 측정 0회라 완성률·오판정·확인 필요 비율의 실제 변화와 보고서당 비용·시간은 미측정이다. E78 채점에서 틀린 단정은 1행뿐이라 합의 규칙의 오판 제거 효과는 사례 1건으로만 확인됐다. 측정 하네스(표본 태그 집계, 재요청 차단 검사)는 아직 수정하지 않았다.
- 근거: `docs/e82-plan-and-acceptance.md`, `~/.codex/artifacts/agentproof-e82-offline/`(`w1-2-final-result.json`, `w2-2-result.json`, `w3-2-result.json`, `w3-before.json`, `w3-after.json`).

#### E82 연습 실행 · 2026-12-03 (유료, 판정 채점 없음)

- 제품 `0591e80c`, E81 입력 26개를 1회씩(동시 3개), 간이 실행기 `~/.codex/artifacts/agentproof-e82-measurement/run-one.cjs`. 18번째 전후부터 공급자 오류 본문 기록만 추가했다(이전본 보존).
- 완성 21/26. 실패 5: `p-21`·`p-25`는 같은 PR(sharkdp/bat #4100)이 GitHub에서 404라 입력을 못 만들었다(무료 재현). `p-05`·`p-16`은 locate 생성 요청 HTTP 400 뒤 사용량 미확정으로 유료 범위가 멈췄다. `p-12`는 작성 뒤 최신 확인에서 `github_source_unavailable`(무료 입력 수집 재실행은 정상, 원인 미확인).
- HTTP 400 본문은 남지 않아 원인 미확인이다. E82 이전에는 E72 `run-04`의 같은 locate 단계에서 `invalid_prompt` 400이 1회 있었고, 확인한 E73–E81 장부에는 없다. `purpose-provider.ts`·`purpose-localization.ts` 변경은 0줄이다. 이중화가 빈도를 높였는지는 미확인이다.
- 한 표본의 400이 보고서 전체를 실패시킨다. 이중 읽기는 그 노출을 늘린다.
- 완성 21건: 중앙값 111초·최대 294초·180초 초과 3건. 시간 제한 fallback 5건(한쪽 표본만 걸려도 표시), 작성 제한 1건, 언어 재요청 1건 성공. 표시 39행 중 부합 19·확인 필요 17·불일치 3, 메모 2줄 이상 0.
- 비용(시험 2회 포함) 1,209.130원. 사용량 미확정 5건을 최대 예약액으로 센 값이다. 사용자가 승인한 규모 "약 1,000원"을 넘었다.
- 구현 과정의 절차 이탈: 계획 F8은 run-09가 재요청 대상이 아니면 "멈추고 보고"하기로 했으나, 멈추지 않고 대상을 넓혔다.
- 봉인 시험지 해시 3개를 재확인했고 내용은 열지 않았다. 시험지는 미실행이다.

#### E82 거절(HTTP 400) 진단과 처리 · 2026-12-03

- 재현 시도: 연습에서 거절된 입력 2개를 전체 6회, 소스 읽기까지만 22회 다시 실행했다. 400은 0건이다. 거절 당시 응답 본문이 없어 원인은 확정하지 못했다.
- 좁힌 범위: 같은 입력·스키마의 토큰 계산은 직전에 HTTP 200이었고, 오류 코드는 한도·키·모델·미지원 인자·`invalid_request_error`가 아니었다(`closedProviderFailure`가 구별). E72 `run-04`는 같은 양상(locate, 계산 200·생성 400)이었고 본문에 사용 정책 자동 분류 `invalid_prompt`가 남아 있다. 정책 분류기의 간헐적 거절이 가장 유력하나 미확인이다. 같은 입력도 매번 거절되지는 않았다.
- 정정: 보고서 전체를 멈춘 것은 기존 비용 안전장치가 아니라 E82 W1의 `isDualSampleFatal`이 모든 `PaidBudgetError`를 치명 오류로 본 규칙이다. DB 원장은 미확정 호출의 예약액을 유보할 뿐 다음 호출을 막지 않는다.
- 사용자 결정(2026-12-03): 거절된 경우는 한 번의 결과를 판정까지 제공한다. 설계서의 "표본 하나면 단정 판정 없음"을 거절 경우에 한해 대체한다.
- 구현 `claude/e82-refusal-single`: 읽기 한쪽 거절은 다른 쪽 근거로 판정 2회, 판정 한쪽 거절은 재요청 없이 다른 쪽 판정을 그대로 쓴다(`dual_sample_refused`). 예약액 유보는 유지한다. 계정·한도·설정 오류와 정상 응답의 사용량 불명, 양쪽 거절은 그대로 실패한다. 전체 5,154건 통과·109건 건너뜀.
- 비용: 이번 진단 1,067.3원, E82 합계 2,276.421원(연습의 미확정 5건은 최대 예약액).

#### E82 2차 연습과 거절 원인 확인 · 2026-12-03

- 제품 `44c6979d`, E81 입력 24개(사라진 bat #4100 두 건 제외)를 한 건씩 1회. 실행 전 기준 23/24, 결과 **완성 24/24**. 판정 정오는 채점하지 않았다.
- 거절 본문을 2건 확보했다(`q-04`, `q-15`). 둘 다 HTTP 400 `invalid_request_error`/`invalid_prompt`, "flagged as potentially violating our usage policy"다. OpenAI 사용 정책 분류기의 거절임을 확인했다. 두 건 모두 다른 쪽 읽기로 완성됐다(`dual_locate_single` 2). 1차 연습의 2건은 본문이 없어 같은 원인으로 추정만 한다.
- 시간 중앙값 102초·최대 162초·180초 초과 0. 언어 재요청 2건 모두 완성. 표시 40행: 부합 17·확인 필요 17·불일치 6, 메모 2줄 이상 0. 표본 비교: 일치 23, A 확인 필요 12, B 확인 필요 5.
- 비용 1,050.645원(미확정 2건은 최대 예약액). 기준을 통과해 봉인 시험지를 같은 커밋으로 실행했다.

#### E82 봉인 시험지 결과 · 2026-12-03

- **베타 NO_GO.** 제품 `44c6979d`, 15건 1회씩 순차 실행. 완성 13/15(선 14), 틀린 부합 0/9, 틀린 불일치 0/2, 부합 인용 유효 9/9(충분 8/9). 핵심 오류는 누락을 포함하는 E76·E80 선례로 1건, 누락을 빼면 0건이다(E81 정의에는 누락을 뺐다는 기록이 없다).
- 실패 2건은 모두 `localization_metadata_budget`: 저장소 전체 파일 목록이 약 10.8MB·11.5MB 이상으로 8MB 한도를 넘었다. `c6f51da8`의 단일 저장소로도 같은 단계가 막힌다(무료 확인). 이중화로 생긴 실패가 아니다.
- 확인 필요 19/30(63.3%, E81 33/77=43%와 입력이 다름)으로 출시 전 상의 기준 60%를 넘었다. 저장소 전체 기준 과소 판정 18, 보고서가 받은 근거로 정할 수 있었던 행 6(알 수 없음 9), E81 정의 과소 판정 6.
- 원인: 두 표본이 갈림 6, 두 표본 모두 확인 필요 13(통과 못 한 조건·예외 기록 9, 근거 부족 확인 2·추정 2). 조건·예외가 실제 원인인지, 모델이 먼저 유보했는지는 저장값으로 알 수 없다.
- 반례 4건: 불일치 2, 확인 필요 1, 누락 1, 부합 0. 시간 중앙값 158초·최대 231초. 비용 892.083원, 정책 거절 0.
- 절차 한계: G2가 첫 판정 저장 전에 본문이 바뀐 사례를 해시로 확인했고 판정을 일괄 저장한 직후 정답을 열었다. 정답은 모델이 작성했고 사람 검수는 없다. 단정 11행의 오류 0은 낮은 오류율의 증명이 아니다. 봉인 실행기는 E81 하네스의 무결성 봉인·저장 서명 검증을 쓰지 않았다.
- 이 시험지는 사용됐다. 결과를 보고 코드를 고치면 다음 확인에는 새 시험지가 필요하다. 운영 배포하지 않았다. 근거=`~/.codex/artifacts/agentproof-e82-measurement/grading/`(`G1.json`, `G2.json`, `adjudication.json`), `holdout-output-seal.txt`.

### E83 · 2026-12-03 — 변경 경로 목록, 주장 단위 판정 표시, 변경 내역 사실(오프라인 구현)

- 설계 [e83-design.md](e83-design.md), 구현 전 고정한 기준 [e83-acceptance.md](e83-acceptance.md). 기준 제품 `44c6979d`.
- W4 `21757415`: 실제 흐름은 변경 파일의 폴더만 조회한다(동시 16, 최대 160요청, 두 리비전·두 표본 공유). REST를 골랐다: commit→tree→blob SHA 사슬을 기존 검사 그대로 확인할 수 있고, GraphQL은 폴더 tree 단계를 건너뛴다. 다른 흐름은 전체 목록을 유지한다. 실제 39건(연습 24 + E82 시험지 15)에서 기존 전체 목록과 불일치 0, oxc·biome 통과, 요청 중앙값 13·최대 61, 시간 중앙값 약 4초·최대 8.5초, 최대 0.38MB.
- W5 `1fe6d8c2`: `coreImplementation` 칸과 "핵심 부합 · 남은 확인 n건". 설계 표보다 좁힌 점: 설명이 제목만 남은 행, 설명이나 head 인용이 없는 행, 부가 요청이 불일치인 행, 작성자 의도 충돌·불명 행에는 붙이지 않는다. 옛 보고서 61건의 표·내보내기는 바이트 단위로 같다.
- W6 `8675d659`: 파일 전체 diff가 확인된 경우에만 구간을 추가·수정·수정 없음으로 표시한다(hunk 완결, 줄 수가 GitHub 값과 일치, 비교 기준 확인). 인용한 head 구간이 모두 수정 없음일 때만 base 인용을 대신한다.
- W7: 실행기가 `qualifier`·`unit`·`row`·`dual`·`spec` 이벤트를 전부 저장한다. 제품 이벤트에는 새 칸의 원판정(`coreProposed`)과 수정 없음 여부만 더했다.
- 지시문은 두 문장만 추가했다. 동결 테스트는 그 두 문장을 뺀 본문이 `c6f51da8` 해시와 같은지 검사한다.
- 통합 후보 `claude/e83-beta-candidate`: 전체 5,186건 통과·109건 건너뜀, 타입 검사 통과. 기대값을 바꾼 기존 테스트 1건(`purpose-source-seeding.test.ts`: 40개 한도 규칙), 가짜 GitHub 응답 1곳(폴더별 조회 지원).
- 미측정: 유료 실행 0회. 핵심 부합 표시가 틀린 부합을 늘리는지, 새 칸이 기존 판정을 바꾸는지, 확인 필요 비율은 모른다.

#### E83 연습 · 2026-12-03

- 제품 `8ff6d9b0`, 입력 39건(E81 24 + 사용된 E82 시험지 15). 한 건씩 1회. 누계 1,900원을 넘으면 새 건을 시작하지 않는 실행기(`run-practice.sh`)로 돌렸다.
- **실행 38건, 완성 36건.** 실패 2건: `b-05`는 목적 추출 응답 형식 오류(재요청 1회도 실패), `b-14`는 API 잔액 소진(429 `credit_balance_exhausted`). `b-15`는 비용 한도로 실행하지 않았다.
- oxc #30603·biome #13501은 완성(W4 목표). 시간 중앙값 113.9초·최대 278.6초·180초 초과 7건. 두 버전 모두 완성된 34건의 180초 초과는 3 → 7, 판정 호출 시간 중앙값은 29.8 → 38.9초다. 새 칸이 원인인지는 분리하지 않았다.
- 표시 69행: 부합 36, 불일치 6, 확인 필요 27(그중 "핵심 부합 · 조건 남음" 6). 두 버전 모두 완성된 34건의 확인 필요 표시는 31/63 → 27/66. 실행 간 흔들림이 있어 개선으로 단정하지 않는다.
- "핵심 부합 · 조건 남음" 6행(`a-24#1`, `b-02#1`, `b-02#2`, `b-06#1`, `b-08#1`, `b-11#1`)을 PR diff와 대조했다. 핵심이 틀린 행은 찾지 못했다. 구현 세션이 혼자 본 것이고 블라인드 채점이 아니다.
- 주의 `a-24#1`: "둘 다 없으면 변화 없음" 조건을 서버가 확인됨으로 표시했지만, 새 코드는 `task.output` 등 다른 설정으로도 `--quiet`를 붙인다. 작성자의 "두 플래그가 없으면 변화 없음"으로 읽으면 깨진 조건이고 E82는 불일치로 판정했다. 열린 조건 "`daemons start -q`는 이미 숨겼다"는 같은 diff의 주석과 어긋난다.
- 새 불일치 2행(`b-08#3`, `a-13#1`)은 코드와 맞았다. 나머지 판정의 정오는 채점하지 않았다.
- W6: 수정 없음 구간으로 조건을 인정해 표시한 행 0. 이 연습에서 효과를 확인하지 못했다.
- 정책 거절 1(`a-20`, 다른 쪽 판정으로 완성). 비용 1,951.824원(사용량 미확정 5건은 최대 예약액). 봉인 시험지는 미실행.
- 근거=`~/.codex/artifacts/agentproof-e83-measurement/practice/`, `practice-progress.jsonl`.

#### E83 연습 뒤 정리 · 2026-12-03

- 사용자 결정: API 잔액 소진은 사용자에게 통신 오류로만 보인다. `claude/e83-credit-error`: `credit_balance_exhausted`·`insufficient_quota`일 때 응답과 작업 요약의 문구만 바꾸고, 로그에는 정확한 코드를 남긴다. 비용 계산은 그대로다. 전체 5,191건 통과·109건 건너뜀, 타입 검사 통과. 기본 병렬 실행에서는 3건이 실패했다(제한 시간 초과와 100ms 고정값 테스트가 포함되며, 이 변경이 닿지 않는 파일이다). 작업자 3개로 다시 돌려 모두 통과했다. 통합 후보에는 아직 합치지 않았다.
- 시험 실행기: 호출별 시간·토큰 수·응답 상태를 남기고, 실패하거나 재요청한 건은 응답 원문을 비공개(0600)로 남긴다. 가짜 응답으로 두 경우를 확인했다(유료 호출 0). 이전 실행기는 `run-one.v1-before-call-log.cjs`.

#### E83 연습 블라인드 채점 · 2026-12-03

- 완성된 36건 69행을 AI 채점자 두 명이 제품 판정을 보지 않고 고정 SHA 소스로 채점했다. 두 채점자의 전체 판정은 66/69, 핵심 판정은 67/69행에서 같았다. 봉인 해시를 확인한 뒤 제품 판정과 비교했다.
- 제품 부합 36행: 두 채점자 모두 부합(틀린 부합 0). "핵심 부합 · 조건 남음" 6행: 핵심·전체 모두 부합, 깨진 조건 0. 구현 세션이 적은 `a-24#1` 조건 의심은 두 채점자 모두 성립으로 보아 확인되지 않았다.
- 제품 불일치 6행: 4행은 두 채점자도 불일치, **2행(`a-11#2`, `a-18#2`, 같은 chi PR #1217)은 두 채점자 모두 부합으로 틀린 불일치다.** PR이 말한 "대체된 서버 테스트 2개"는 PR 중간 커밋의 테스트다. 제품은 base에도 있던 다른 서버 테스트가 남은 것을 근거로 불일치라고 했다.
- 제품 확인 필요(핵심 부합 제외) 21행: 두 채점자 모두 부합 13, 모두 불일치 5(놓친 결함: `a-12#1`, `a-15#2`, `a-18#1`, `b-03#1`, `b-13#2`), 의견 갈림 3(`a-07#1`, `a-09#1`, `a-23#1`).
- 행에 없는 중요한 주장을 두 채점자가 함께 지적한 건 5건(`a-07`, `a-14`, `a-16`, `a-23`, `b-09`). `a-07`, `a-23`은 보고서 다른 곳에 나온다. 보고서 전문의 누락·오류와 인용은 채점하지 않았다.
- 한계: 사람 검수 없음. 두 채점자 모두 기본 브랜치 코드 검색을 일부 썼다(G1은 위치를 찾는 용도라고 했고, G2는 `g-61922f08` 이유에 검색 결과를 적었지만 고정 diff로 판정했다고 보고했다). 같은 PR이 설명만 바꿔 두 번 나오는 입력이 있어 69행은 서로 독립이 아니다. 합격 시험이 아니며 이 결과로 코드를 고치지 않는다.
- 근거=`~/.codex/artifacts/agentproof-e83-practice-grading/`(`G1/`, `G2/`, `*.sha256`, `comparison.json`).

### E84 · 2026-12-09 — 기준·신고·휴대폰 화면 통합 (모델 시험 아님)

- 모델 시험이 아니다. 지시문·판정 로직·저장 형식은 바꾸지 않았고 유료 호출은 0회다.
- 합친 갈래: `claude/e84-base` `f8d1143a`(E83 후보 + 잔액 안내 + 스토어 커밋 + 제출 원고), `claude/e84-report-feedback` `7920aeed`(틀린 판정 신고), `claude/e84-mobile-report-ui` `08dc6ed1`(휴대폰 보고서 표). 충돌 없음.
- 화면 갈래의 `cadbb580`이 지운 표 위 안내("자동 분석 결과입니다. 근거 링크에서 판정을 확인하세요.")를 되살렸다. 11/19 베타 조건이다. 같이 지워진 행 안 "수집한 소스 기준" 표시도 판정 범위를 밝히는 문장이라 되살렸다.
- 같은 커밋이 바꾼 수정 칸 대체 문구("수정 설명 {n}개 · 근거에서 확인" → "수정 설명 {n}개", "1 change descriptions in details" → "1 change description")는 텍스트·Markdown 내보내기에도 나온다. 사용자 결정 전까지 기존 문구를 유지한다.
- 신고 양식을 저장된 보고서의 펼친 행 끝에 붙였다(작업공간 회원이 연 저장 보고서만). 신고 테이블 마이그레이션 `202612040001`은 운영에 적용하지 않았다.
- 검사: 전체 5,213 통과·9 실패·111 건너뜀. 실패 9건은 모두 실험 도구 테스트의 macOS 전용 경로(`/private/tmp`) 문제다. 타입 검사 통과, mobile 35/35 통과.

### E85 · 2026-12-09 — 분석·작성 공급자를 Claude로 전환 (코드만, 유료 호출 0회)

- 모델: 분석(purpose·locate·assess) `claude-haiku-5-5`, 작성 `claude-sonnet-5-5`, 둘 다 effort high·adaptive thinking·출력 상한 32,768·입력 상한 80,000(Claude 토큰 수가 같은 글에서 약 30% 많아 GPT 64k를 늘림, Haiku 저가 구간 100k 아래). 사용자 결정 A안.
- 기본 경로가 Claude다. `AGENTPROOF_PURPOSE_PROVIDER=openai`이면 이전 Luna/Terra 경로를 그대로 쓴다. 키는 `ANTHROPIC_API_KEY`, 계약 확인 스위치는 `AGENTPROOF_ANTHROPIC_PURPOSE_CONTRACT_CONFIRMED=1`.
- 지시문은 그대로다. developer 문장은 `system`으로, user 문장은 그대로 옮긴다. 동결 테스트 `purpose-instruction-freeze` 통과. 스키마는 Claude가 거부하는 `minimum`·`maximum`·`maxItems`와 0·1이 아닌 `minItems`만 빼서 보내고, 받은 답은 기존 전체 스키마로 다시 검사한다.
- 비용·예약: 사전 토큰 계산(`count_tokens`) → 예약 → 생성 → 실제 사용량 정산. 캐시 읽기·쓰기가 0이 아니거나 모델이 다르면 사용량 미확인으로 예약을 그대로 둔다. 거절(`refusal`)은 청구된 사용량으로 정산하고 `purpose_provider_refusal`로 닫는다. 529 과부하는 기존 게이트웨이 1회 재시도에 넣었다. 서버 측 거절 대체 모델은 켜지 않았다(정확 사용량 정산과 맞지 않음).
- 예산 가격 설정(`anthropic/claude-haiku-5-5`, `anthropic/claude-sonnet-5-5`)은 사용자 지시로 넣지 않았다. 설정 전에는 Claude 호출이 `budget_price_unconfigured`로 닫힌다.
- 개인정보 방침(한·영)과 스토어 원고 D2·D3의 AI 처리자를 Anthropic으로 바꿨다. 보관·학습 문장은 Anthropic 공식 API 데이터 보관 문서에서 확인한 내용만 적었다. 옛 관찰·의미 보강·하이브리드 계획·운영자 검증 경로는 여전히 OpenAI 키가 있고 각 스위치가 켜져 있을 때 OpenAI를 부른다.
- 기존 GPT 경로 테스트 16개 파일은 환경에 `AGENTPROOF_PURPOSE_PROVIDER:'openai'`를 넣어 GPT 회귀로 유지했다. 새 `purpose-runtime-claude.test.ts` 21개는 실제 runtime으로 Haiku 4회·Sonnet 1회와 정산 금액, 거절·잘림·캐시·모델 불일치·529 재시도·오류 매핑을 확인한다.
- 검사: 전체 5,233 통과·9 실패·111 건너뜀(실패 9건은 E84와 같은 macOS 전용 경로 문제). 타입 검사·빌드 통과, mobile 35/35 통과.
- 연습 5건·24건과 봉인 시험지는 아직 실행하지 않았다. API 키와 가격 설정이 필요하다. 건당 비용은 추정치(GPT 약 55원 → Claude A안 약 86원)이며 시간은 측정 전이다.
- 2026-12-09 정리: Claude 분석 경로에서 공급자 거절(예: HTTP 400 invalid_request_error)이 예산 중지 문구 대신 `provider_invalid_request_error` 같은 공급자 실패로 남도록 고쳤다. Anthropic 문서(errors·pricing)에 오류 응답의 과금 여부가 명시돼 있지 않아 정산은 바꾸지 않았다(미확인 유지, 예약 보류). 진단용 effort·profile 해시의 GPT 전용 값 제거, 테스트 입력 공유.
- 2026-12-09 연습 a-01 작성 단계 `purpose_writer_invalid`(schema) 원인 확인·수정: Claude로 보내는 스키마에서 `maxItems`를 뺐기 때문에 Sonnet이 한 행에 details 2개를 냈고, 로컬 Ajv(최대 1)가 거절했다. 실제 API 4회 확인(Sonnet 5.5, 항목 5개 요청, 약 1원 미만): `maxItems:1`·`maxItems:2`·`prefixItems`+`items:false`·`anyOf`(maxItems:0 포함) 모두 HTTP 400(`property 'maxItems' is not supported` / `property 'prefixItems' is not supported`)이라 스키마로 상한을 줄 수 없다. 그래서 Sonnet 작성 결과에 한해 검증 전에 행마다 conditions 2개·details 1개까지만 앞에서부터 남기고, 잘라낸 개수(글 없음)를 작성 결과 `trimmedNotes`에 기록한다. 저장 상한(notes 3)과 로컬 스키마, 지시문, GPT 경로는 그대로다. 단위 시험만 실행했고 실제 a-01 재실행은 아직 하지 않았다. 잘린 항목이 어떤 내용인지(첫 항목이 더 중요하다는 보장)는 미검증이다.
- 2026-12-10 연습 1~5(고정 `add4e883`, 태그 p85): a-01~a-03 완성, a-04(18파일)가 `purpose_timeout`(300초, 작성 단계)으로 중단. 판정 호출 3회가 각각 출력 2.7만·2.8만·2.4만 토큰(보이는 답은 약 8천 자, 나머지는 사고 토큰)·95~115초였다. 세 번째 호출은 두 표본 중 하나가 검증에서 떨어져 그 표본만 다시 받은 것(이중 판정 설계, 사유는 실행기에 기록되지 않음). GPT(E83, 같은 high)는 같은 단계가 약 35초. 완성 3건 평균 87.4초·55.3원(GPT 65.7초·19.4원). 잘린 조건·상세 0개.
- 같은 날 추론 깊이 재배분: 분석(purpose·locate·assess, Haiku 5.5)을 high→medium(Haiku 5.5 기본값), 작성(Sonnet 5.5)은 high 유지. 지시문·스키마·시간 한도는 그대로. 유료 재확인 전.
- 2026-12-10 medium 재확인 a-04(고정 `cb0a56be`, 태그 p85m-a04): 115초(이전 306초)·64원, 판정 호출 2회·출력 1.4만~1.5만 토큰. 작성(Sonnet)에서 HTTP 400 "compiled grammar is too large"로 실패 — 행 5개가 행별 anyOf 선택지로 들어간 작성 스키마(4.7KB). 수정: Claude 작성 요청에 한해 같은 모양의 행 선택지를 하나의 행 객체로 합치고 clauseId·출처 enum은 합집합으로 보낸다(실제 a-04 스키마에 적용 시 anyOf 없음, 4.3KB→1.4KB). 받은 답은 기존 행별 전체 스키마(Ajv)와 행 결합 검사로 그대로 검사한다. 유료 재확인 전.
- 2026-12-10 1~24 첫 실행(고정 `5f233c0c`, 태그 p85w): a-04는 157초·138원으로 완성, a-01이 `purpose_final_wire_schema`로 중단. 두 판정 표본이 각각 빈 linkedIssueSpanId(minLength 1)와 근거 5개 이상(maxItems 4)으로 로컬 형식 검사에서 떨어졌고, 둘 다 실패하면 재요청하지 않는 설계라 실패로 끝났다.
- 같은 날 보완: (1) Claude 양식 제한 복원 3겹 — 보내는 양식에서 빠지는 숫자 범위·최대/최소 개수를 설명 문구로 적고, 받은 답은 검사 전에 최대 개수 초과분을 앞에서부터 자르고 필수 ID가 빈 항목을 뺀 뒤(개수만 `restore` 이벤트로 기록), 기존 로컬 검사를 그대로 한다. 숫자 범위·최소 개수는 고칠 수 없어 로컬 검사에 맡긴다. 저장된 a-01 답 2개는 정리 후 형식 검사를 통과(무료 재검사). (2) Claude 거절(HTTP 200, stop_reason refusal)을 `isProviderRefusal`이 인식 — 이중 판정·탐색에서 다시 보내지 않고 다른 표본을 쓴다. (3) 작성 단계 거절의 "작성 불가" 처리는 저장 사유 enum(analysis_ambiguous·insufficient_description·language_mismatch)에 맞는 값이 없어 보류, 사용자 결정 대기. (4) `.env.example`에 Anthropic 변수 3개.
- 2026-12-10 1~24 재실행(고정 `e45f5a18`, 태그 p85r): a-01~a-08 완성, a-09가 판정 단계 300초 초과(한 표본이 출력 상한 32,768을 소진). 완성 8건 평균 120초·87원(GPT 91초·33원), 행 20/11, 확인 필요 12/2, 대응 9쌍 오답 0·확인 필요 5. 원인 진단과 Claude 맞춤 재설계는 `docs/e85-claude-fit-design.md`(단계별 성공 기준 포함). 사용자 결정: Claude 경로 지시문 동결 해제, 저장 사유 값·환경 변수 추가 허용.
- 같은 날 S1 적용(`docs/e85-claude-fit-design.md`): Claude 경로의 purpose 지시문만 두 곳 수정. (1) `Use one clause for one intended rule or outcome.`를 "절 = 최종 보고서의 한 행(검토자가 통째로 수락·거절하는 요청된 변경 하나), 독립 요청만 분리해 가능한 한 적게(대개 1~3개), 테스트·문서·변경 기록·리팩터링 등 변경 전달의 일부로 제시된 보조 작업은 그 변경의 절에 포함"으로 교체, (2) `Include explicit requirements ...` 문장 바로 뒤에 "조건·예외는 작성자가 적은, 변경의 적용 범위나 유지 대상을 제한하는 한정어에만 쓰고 변경 자체의 단계·부분·세부를 조건으로 만들지 않는다" 추가. `purposeProviderInput(request,{claude})` 선택 인자로 Claude 경로에서만 적용(토큰 수 확인 호출과 생성 호출이 같은 텍스트). GPT 경로 텍스트·기존 해시는 그대로이며 Claude용 해시를 별도로 고정. locate·assess는 양쪽 동일. 유료 검증 아직 안 함.
- 같은 날 S2 적용(`docs/e85-claude-fit-design.md`): Claude 경로 `readAnthropicUsage`가 캐시 토큰을 입력 환산해 정산한다 — `input = input_tokens + ceil(1.25×5분 쓰기) + ceil(0.1×읽기)`, `output = output_tokens`(정수 올림, PaidUsage 모양 그대로). 프롬프트 크기 한도는 실제 크기 `input_tokens+읽기+쓰기`에 적용하고, `cache_creation` 세부가 쓰기 합계와 다르거나 1시간 쓰기가 있으면 미확인(`purpose_cache_usage_unconfirmed`, 예약 유지)으로 둔다. GPT 경로 캐시 처리는 그대로. 아직 어떤 요청도 `cache_control`을 보내지 않는다(S3에서 사용). 무료 검증만.
- 같은 날 S3 적용(`docs/e85-claude-fit-design.md`): Claude 경로 units v2 판정을 목적 항목 단위 병렬 호출로 바꿨다(`AGENTPROOF_CLAUDE_ASSESS_FANOUT=0`이면 이전 한 번 호출, 기본 켜짐). 모든 항목 요청은 system·공유 블록(sources·spec·evidence·coverage, `stage:'assess'` 포함, `cache_control` ephemeral)이 바이트 동일하고 마지막 블록 `{"focus":{"clauseId"}}`만 다르다. 지시문은 판정 지시문에서 묶기 문장 하나를 focus 문단으로 바꾸고 `Assign each candidate exactly once ...`를 뺀 것(해시 고정, GPT 해시 그대로). 보내는 양식은 요청 ID enum·개수가 없는 고정 양식(같은 형식이면 바이트 동일), 받은 답은 ID 양식으로 배열 안의 모르는 ID를 빼고(`restore` 이벤트 `ids`) 기존 로컬 검사를 그대로 한다. 항목 호출 전 `max_tokens:1` 캐시 예열 1회(정확한 사용량 정산, 치명적이지 않은 실패는 캐시 없이 진행), 항목 호출 `max_tokens` 16,384, 호출 상한 `12+4×항목 수`. 항목 답은 표본마다 이어 붙여 기존 검사·이중 판정 합의에 넣고, 항목마다 다른 항목을 맥락으로 둔 전체 검사를 미리 한다. 항목 호출은 치명적이지 않은 실패(형식·ID·max_tokens)에 1회만 다시 보내고(거절은 다시 보내지 않음), 그래도 실패하면 그 항목을 빼서 기존 검사가 최소 unknown 단위로 채우며 제한 `assess_member_incomplete`를 남긴다(저장 사유 값 추가). 설계와 다른 점: (1) 실패 항목의 최소 단위는 기존 누락 항목 처리로 만들어 행 순서상 끝에 온다, (2) 모든 항목이 실패한 표본은 표본 전체를 다시 보내지 않고 실패 표본으로 둔다, (3) 항목 예약액 재계산(설계 7의 마지막 문장)은 하지 않았다 — 예약은 기존 규칙대로 요청의 출력 상한(16,384)으로 정해진다. 무료 단위 테스트만, 유료 검증 아직 안 함.
- 같은 날 S3 실제 확인(고정 `e2c694b0`, a-04): 예열과 모든 항목 요청이 HTTP 400 "The compiled grammar is too large"로 거절됐다(보낸 고정 양식 4,651바이트, `$defs` 없음). 감독 세션의 저비용 분할 확인에서 같은 문자열 목록을 `$defs`로 한 번만 쓰면 통과했다. 고정 양식의 속성·필수 목록은 이전 요청별 양식과 모든 단계에서 같았고(차이는 비교 가능한 항목이 없을 때 intentRelations 최대 0개 같은 개수 제한뿐), 차이는 ID enum이 빠지면서 `$defs`로 묶이던 목록이 본문에 반복된 것이었다. 수정: (1) `anthropicWireSchema`가 두 번 이상 같은 모양으로 나오는 모든 배열을 `$defs`로 한 번만 쓴다(받는 값 그대로, Claude 경로 전체·작성 양식에도 적용). 고정 판정 양식은 4,202바이트·`$defs` 3개. (2) 항목 요청의 HTTP 400 거절은 다시 보내지 않는다. (3) 예열이 HTTP 400이면 항목 요청을 보내지 않고 두 표본 모두 이전 한 번 호출 판정으로 돌아가며 제한 `assess_fanout_unavailable`을 남긴다(저장 사유 값 추가). (4) 고정 양식과 요청별 양식의 단계별 속성·필수 목록이 같음을 테스트로 고정. 무료 테스트만(5,272 통과), 유료 재확인 전.
- 같은 날 S4 구현(`docs/e85-claude-fit-design.md`, 유료 확인 미실행): (1) Claude 작성 거절(`stop_reason: refusal`)은 보고서 실패가 아니라 `completionFallbacks`의 `{origin:"writer_cannot_write",reason:"provider_refusal"}`와 `limited` 상태로 저장된다(청구된 사용량은 그대로 정산, GPT 작성 HTTP 400은 기존대로 실패). 저장 양식·타입에 사유를 추가했고 화면·내보내기에 한·영 문구(AI 제공자가 이 변경의 설명 작성을 거절해 작성된 설명 없이 분석 결과와 근거만 보여준다)를 넣었다. (2) 작성 양식에서 요청 유래 enum(절 ID·주소·출처 ID)을 일반 문자열로 바꾸고 행 수 제한(min/maxItems)도 뺀 고정 양식을 보내며(서로 다른 두 보고서에서 바이트 동일, 단위 테스트), 로컬 검증은 전체 행별 양식과 행 결합 검사 그대로다. 검증 전 행별 유효하지 않은 `from` ID는 마지막 하나를 남기고 빼며 `trimmedNotes.ids`로 센다. (3) 스위치 `AGENTPROOF_CLAUDE_WRITER_MODEL`(sonnet 기본|haiku → `claude-haiku-5-5`)·`AGENTPROOF_CLAUDE_WRITER_EFFORT`(high 기본|medium|low), 알 수 없는 값은 기본값. 선택한 모델로 가격·사용량·모델 검사를 하고 저장 `readerWriting.model`·`effort`에 실제 값을 기록한다(저장 양식의 model에 `claude-haiku-5-5`, effort에 `low`·`medium` 추가). 기본값은 그대로(sonnet/high). 같은 분석 4건 Sonnet high / Sonnet medium / Haiku high 비교(약 200원)는 아직 실행하지 않았다.
- 같은 날 S6 적용(감독 세션 지시, Claude 경로만): S3 실제 확인(`5197f3ec`, a-04 119초·a-09 99초 완성, 항목 호출 전부 캐시 읽기) 뒤 비용의 36%를 차지한 locate(a-04에서 2표본×4회, 호출마다 캐시 없는 입력 2.3만~3.2만 토큰)를 캐시한다. explore-final AI locate 요청의 사용자 JSON을 두 블록으로 나눠 보낸다: 모든 회차·두 표본에서 같은 블록(stage·sources·spec·initial·선택 전 상태의 diff·selectionRule·protocol·limits, `cache_control`)과 회차 블록(results·readOutcomes·sourceReadAttempts·omittedToolResults·selectionSources·omittedCandidates·round·남은 횟수·`hunkUpdates`). 이번 회차의 선택 근거로 덮인 hunk는 diff를 바꾸지 않고 `hunkUpdates`에 그 hunk 전체로 싣는다(두 블록을 합치면 이전 한 블록 요청과 같음을 테스트로 확인). 지시문은 locate 문장 뒤에 "두 JSON 블록·hunkUpdates가 같은 id의 hunk를 대신함" 한 문장만 추가(해시 고정, GPT 해시 그대로). 10파일 합성 사례에서 system+공유 블록은 회차 0/1/2 요청의 99%/64%/48%. 두 표본 시작 전에 첫 회차 요청·양식으로 `max_tokens:1` 예열 1회(표본별 90초 시계 시작 전이라 시간 예산 동작은 그대로, 호출 상한 +1), 치명적이지 않은 실패는 캐시 없이 진행, HTTP 400이면 그 분석 전체를 이전 한 블록 요청으로 돌리고 제한 `locate_cache_unavailable`(저장 사유 값 추가). 회차 블록 두 번째 캐시 지점은 두지 않음 — 이전 선택 근거의 clauseIds가 제자리에서 바뀌고(purpose-evidence.ts:41-42) 도구 결과는 16KB 한도로 다시 고르며 덮인 hunk·남은 횟수가 바뀌어 회차 r 블록이 r+1의 접두가 되지 않는다. locate 양식의 enum(clauseId만 요청별, 파일 ID는 패턴)은 그대로 둔다 — 분석 안에서는 같아 캐시에 지장이 없고, 모르는 clauseId는 지금 locate를 `localization_invalid`로 끝내므로 양식에서 빼면 더 해롭다. 스위치 `AGENTPROOF_CLAUDE_LOCATE_CACHE=0`. 무료 테스트만(5,286 통과), 유료 확인 전.
- 같은 날 S4 실제 확인(측정 태그 s4-writer)과 되돌림: 요청 ID enum을 뺀 고정 작성 양식에서 Sonnet 작성기가 5건 중 3건 로컬 검증 실패(`purpose_writer_invalid`)했다(양식을 바꾸기 전 ID enum이 있을 때는 10건 중 10건 통과). Haiku high는 3건 중 3건 통과했고 글 품질이 비슷하며 비용은 약 1/10이었다. 조치: (1) 작성 양식 고정(S4 작업 2)만 되돌렸다 — 요청 유래 ID enum과 행 min/maxItems 처리를 `5197f3ec` 시점으로 복원하고, 키 정렬·검증 전 `from` ID 제거·`trimmedNotes.ids`를 뺐다(`conditions`/`details` 자르기는 그대로). (2) 기본 Claude 작성기를 Haiku high로 바꿨다: `AGENTPROOF_CLAUDE_WRITER_MODEL` 기본 `haiku`(`sonnet` 선택 가능), `AGENTPROOF_CLAUDE_WRITER_EFFORT` 기본 `high`. 작성 거절 → `provider_refusal` 제한 보고서, 한·영 문구, 모델·effort 스위치, 저장 모델·effort 기록은 유지. 작성 호출 구분은 모델 이름이 아니라 요청 내용(사용자 JSON에 `stage` 없음)으로 하도록 측정 도구를 고쳤다.
- 2026-12-10 S5 통합 9건(고정 `0ca57050`, 태그 s5): 9건 완성, 평균 77초·32원(GPT 95초·35원), 최대 112초. 품질은 미달: 12행 중 부합 3, 연결 이슈가 있는 6건 모두 두 표본에서 `intent.missing`으로 부합→확인 필요(단위 판정 24개 중 12개). 원문 확인(태그 s5-raw-a03): 항목의 비교 기준 문장 4개 중 2개만 intentRelations에 들어왔고 서버 검사는 전부를 요구한다. S1에서 항목을 합친 뒤 항목당 기준 문장이 늘어난 영향. Claude 항목 판정 지시문에 "comparisonSourceRefs의 모든 span ID가 intentRelations에 한 번 이상 나와야 한다"는 문장을 추가(서버 검사 규칙을 그대로 적음, 해시 갱신). 근거 찾기 캐시 적중률은 37%(라운드 종류별 양식이 달라 캐시가 나뉨).
- 같은 날 S7 진단·적용(감독 세션 지시, Claude 경로만): 연결 이슈가 있는 연습 6건(s5b)에서 Claude 행 부합 1/7(GPT 5/6). 판정 미확인 보존 예외 7건의 원인 — 7건 모두 모델이 스스로 unknown을 냈고(결과 `nonpositive`), 서버 관문(`missing_base`·`comparison_uncertain`)이 낮춘 것은 0건. (a) 읽을 수 있던 base를 안 읽음 0건(단 s7 재실행 a-09에서는 수정 hunk 안의 보존 예외 2개가 두 표본 모두 base 없이 unknown — 4판정), (b) base 접근 불가 0건, (c) head·base가 다 있는데 unknown 2건(a-08 A 줄바꿈 유지·a-09 A 기본 플래그 유지 — 다른 표본·GPT는 지지, 표본 간 흔들림), (c′) PR이 건드리지 않은 코드라 근거 자체가 없음 2건(a-06 A·B "Match 계속 사용 가능" — Match 범위를 읽은 근거 없음, GPT 목적에는 이 예외가 없음), (d) 코드 동작이 아닌 문장이 예외로 뽑힘 3건(a-03 A "SHA-1이 HMAC에 안전하다는 전제", a-09 A·B "Kitty 미지원 터미널은 계속 무시" — 외부 터미널 동작). 적용: A안만 — 질문 조건·예외가 있는 목적 항목에 대해, 선택된 head 근거가 걸친 완전한 수정 hunk(삭제 줄이 있는 것)의 base 쪽을 서버가 locate 끝에 읽어 근거 묶음에 넣는다(기존 16개·48KB 한도 안 남는 자리만, 기존 근거를 빼지 않고 자리가 없으면 제한 없이 건너뜀, locate 남은 시간이 한 회차(23초) 이상일 때만, 선택하지 않은 근거는 중립). `localization.pairSelectedHunkBases`, 런타임에서 Claude일 때만 켬, 새 환경 변수 없음. B안(unmodified 근거로 보존 인정)은 미확인 판정 중 unmodified head 근거를 인용한 경우가 0건이라 하지 않았고, C안(보존 판단을 requiresPriorState로)은 서버 관문이 낮춘 판정이 0건이라 효과가 없어 하지 않았다. 움직이지 않을 것: (d) 3건과 (c′) 2건은 목적 추출 단계 문제(Claude가 전제·외부 동작·사용 안내를 예외로 뽑음)로 이번 변경 범위 밖. 무료 테스트만(5,290 통과 — 전체 실행 5,287 + 시간 민감 파일 3개 단독 재실행 통과), 유료 확인 전.
- 2026-12-10 S7 목적 지시문 보정(Claude 전용): 조건·예외를 "요청된 변경의 적용 범위를 제한하는 것, 또는 이 저장소 코드의 동작 중 그대로 둬야 하는 것"으로 좁히고, 이유·전제·외부 시스템 동작·사용 안내·배경은 조건이 아니라고 적었다. 근거는 위 원인표(확인 필요 7건 중 5건이 GPT 목적에는 없던 전제·외부 동작·사용 안내 진술). 해시 갱신, 유료 확인 전.
- 2026-12-10 연습 전체 39건(고정 `1aec55ae`, 태그 s7·s8-a·s8-b, E82 묶음 15건 포함): 38건 완성(GPT E83은 36). 양쪽 완성 35건 평균 96초·37원(GPT 133초·51원), 최대 141초(GPT 279초). 실패 1건 a-24는 작성기가 단위 2개 중 행 1개만 써서 `purpose_writer_invalid`(행 누락). 거절·429·500·529 0. 행 54/67, 부합 26/35, 불일치 6/6.
- 같은 실행의 채점 대조(E83 채점·E82 정답, 60행): 맞음 39, 틀린 부합 1(a-07: 본문은 "즉시 접근"인데 목적을 "지연"으로 적고 부합), 과소 판정 17, 채점자 갈림 2, 대응 불명 1. 설명-코드 불일치 17건: Claude 잡음 5·보류 5·놓침 7(GPT 잡음 4·보류 6·놓침 6·미실행 1). 놓침 7건의 단계: 목적 단계가 고쳐 쓰거나 뺌 4(a-07, a-16, b-13, b-15), 추출됐지만 항목 판정이 핵심 부합으로 봄 2(b-09, b-10), 한 표본의 불일치 메모가 이중 판정 병합에서 사라짐 1(b-03). 그 밖에 근거 없는 보조 작업 문장 5행, 표시는 열림인데 노트는 확인했다고 쓴 행 4행, 조건·예외 수 42/82(실제 조건 5개 누락, 그중 깨진 조건 2개). 수정 전 기록.
- 2026-12-10 S8 지시문 수정(Claude 전용, 해시 갱신): 목적 — 일반적인 보조 작업 언급은 맥락으로 두고 항목에 다시 적지 않음, 구체적 진술은 작성자가 적은 대로 유지, 어긋나는 진술은 맞추지 않고 둘 다 유지. 항목 판정 — 항목 안의 구체적 진술은 판정 대상(근거가 다르면 불일치, 근거 없으면 확인 필요). 근거는 39건 채점 대조의 놓침 단계 분류. 유료 확인 전.
- 같은 날 Claude 작성기 재요청 추가: 39건 실행에서 a-24 한 건이 작성 단계에서 유실됐다(분석은 완성, Haiku 작성기가 2개 단위에 1개 행만 반환해 `row_coverage` 로컬 검증 거절 → `purpose_writer_invalid`로 보고서 전체 실패, 같은 조건의 다른 12회는 정상). 조치(Claude 작성기 경로만, GPT 작성기 동작 그대로): (1) 작성 답이 모델 출력 문제(`schema`·`row_coverage`·`unknown_pair`·`duplicate_from`·`json`·`size`)로 로컬 검증에 실패하면 같은 요청을 한 번 더 보낸다(호출 상한에 합산, 새 예산 예약·정산). 절대 마감 300초 안에서 남은 시간이 첫 작성 호출 소요의 1.5배 이상일 때만 시작하고, 호출 상한이 차거나 시간이 모자라면 시작하지 않는다. 거절(`provider_refusal`)·HTTP 오류·`purpose_writer_cannot_write`·예산·취소·마감은 재요청하지 않는다. (2) 재요청도 실패하거나 시작하지 못하면 보고서를 실패시키지 않고 `completionFallbacks`에 `{origin:"writer_cannot_write",reason:"writer_invalid"}`를 넣어 `limited`로 저장한다(저장 양식·타입에 사유 추가, 문구는 기존 "독자용 문장을 완성하지 못해…" 재사용). Sonnet 선택 시도 같다. (3) 첫·둘째 실패의 거절 사유(사유·keyword만, 본문 없음)를 `attemptFailures`(stage `write`, `writerRejection`)에 남기고 측정 도구는 작성 실패 시 `result.writerRejection`을 기록한다. 유료 호출 없이 단위 테스트로만 확인.
- 같은 날 이중 판정 병합 보완(감독 세션 지시, 경로 무관 — 병합 함수가 GPT·Claude 공통이라 양쪽에 적용): 39건 실행(`1aec55ae`)에서 설명·코드 불일치 17건 중 놓친 7건의 일부가 병합에서 사라짐(b-03: 한 표본이 contradicts로 "tfoot 행 제외가 HEAD에서 충족되지 않음"을 썼으나 다른 표본 unknown이라 행은 unknown·제목만 남음). (1) 병합 판정이 contradicts가 아닌 행에, 한 표본이 반대 근거(counterEvidenceRefs)를 인용한 자기 문장을 썼거나 조건·예외를 contradicts로 판정했으면, 그 문장(또는 반박된 원래 조건 문장)과 근거 ID를 새 저장 필드 `sampleConflict {text?, evidenceRefs}`로 남긴다. 판정 규칙·합의 결과·관문은 그대로(행은 unknown 유지). 구조 신호만 쓰고 글은 검색하지 않는다. 화면 행 아래 첫 줄과 상세·내보내기에 "One of the two checks found that this does not match the code: …" / "두 번의 확인 중 한 번은 코드와 맞지 않는다고 판단: …"로 보이고, 문장이 안전 문자·언어 검사를 못 넘으면 고정 문구 "See the linked lines for where the code differs." / "근거 링크에서 코드가 다른 부분을 확인하세요."와 링크만 남긴다. 저장 검사: contradicts 행에는 금지, 근거 ID는 references 안·중복 없음·1개 이상. 옛 보고서는 필드가 없어 그대로 유효. `dual` 측정 이벤트 행에 `conflictHint: 'a'|'b'`. (2) 작성기 입력 일관성: A가 확인한 조건을 B가 확인하지 못해 병합에서 열린 채(unknown_in_a)인 행은, 열린 조건을 하나도 확인하지 않은 B 표본의 같은 단위 문장을 작성기 재료로 쓴다(양쪽이 서로 다른 조건을 확인한 경우는 일관된 표본이 없어 A 유지 — 남은 한계). 저장된 b-03·b-15·a-23 판정 답을 병합만 다시 돌린 결과: b-03은 표본 순서와 무관하게 위 문장과 근거 2개가 남음, b-15·a-23은 불일치를 글로만 쓰고 contradicts·반대 근거로 표시하지 않아 힌트 없음(구조 신호가 없으면 잡지 못함). 무료 테스트만(5,302 통과), 유료 확인 전.
- 2026-12-10 S8 목적 단계만 확인(고정 `2d6bc5bb`, 태그 s8-purpose·s8-purpose-b): 목적 수 39/GPT 행 37, 조건 34. a-04·a-23이 `purpose_provider_schema`(문장 600자 초과, 재요청도 초과)로 실패 — 구체적 진술을 남기게 한 뒤 문장이 길어졌고 Claude 양식은 글자 수를 강제하지 않는다. 조치: 보내는 양식 설명에 "At most N characters."를 적는다(키워드는 그대로). 반례 문장 유지 여부: b-15 남음, a-07은 여전히 지연으로 고쳐 씀, b-13·a-16의 테스트 파일 진술은 여전히 빠짐(추가 문구 수정은 하지 않음).
- 같은 날 작성 행 강제(E85 S9): 두 번의 39건 실행에서 작성기 호출 78건 중 3건이 단위보다 적은 행을 돌려줘(a-24 2→1, a-09 3→1 두 번, b-11 재요청 2→1) 재요청 뒤에도 `writer_invalid` 제한 보고서가 둘 나왔다. 원인: Claude 문법은 배열 길이를 강제하지 못해(minItems 0·1만 지킴) "단위마다 한 행"이 설명 문구와 지시문에만 있었다. 조치(Claude 작성 경로만, GPT 작성기 바이트 동일): 보내는 양식에서 `rows`를 배열 대신 단위의 `clauseId`마다 필수 속성이 하나씩 있는 객체(`additionalProperties:false`, 속성 값은 `$defs.row` 하나를 공유, 출처 ID enum은 기존대로 행 전체 합집합)로 바꿔 모든 행을 쓰게 하고, 지시문에 "Transport only: result.rows is an object with one entry per supplied clauseId; write every entry." 한 문장을 더했다. 받은 답은 검증 전에 단위 순서의 `[{clauseId,…}]` 배열로 되돌려(이미 배열이면 그대로) 이후 trim·행별 전체 양식·행 결합 검사는 그대로이며, 다른 행의 출처를 인용한 행은 여전히 거절된다. 재요청과 `writer_invalid` 제한 보고서는 안전망으로 유지. 보낸 양식 크기는 행 1/3/8/16개에서 1,578/1,744/2,159/2,823바이트(행당 약 44바이트). 유료 호출 없이 단위 테스트로만 확인했고 실제 문법 수용(`$defs` 참조를 쓰는 객체 속성 16개 등)은 라이브 확인 전이다. 점검 스크립트 `/tmp/e85-check/writer-rows-schema.cjs <N>`.
- 2026-12-10 39건 재실행(고정 `7f16ef62`, 태그 s9-a·s9-b): 39/39 완성, 양쪽 완성 36건 평균 101초·42원(GPT 134초·51원), 최대 205초. 채점 대조(이전 `1aec55ae` → 이번): 틀린 부합 1→2(a-07 유지, a-14 신규), 틀린 불일치 0→1(a-18 한 행), 반례 잡음 5→7·보류 5→4·놓침 7→6, 과소 판정 17→32, 행 60→92, 근거 없는 보조 작업 문장 5→1, 불일치 힌트 5행 중 참 3·거짓 1·모호 1(힌트로 놓침에서 올라온 사례 0). 설계서 6절 기준 중 틀린 부합 0·놓침 3 이하는 미달. 과소 판정 증가는 "근거 없으면 확인 필요"의 넓은 적용과 행 분할(같은 목적 문장이 여러 행에 반복) 때문. 작성기는 단위보다 적은 행을 3회 냈고 2건이 `writer_invalid` 제한 보고서가 됐다. 지시문 수정 유지 여부는 사용자 결정 대기.
- 같은 날 작성 양식 실제 확인: 행을 clauseId별 필수 속성으로 보내는 양식을 Haiku에 보내 3행·8행 모두 전부 작성됨, 16행 양식도 수락됨(시험 호출의 출력 상한에서 끊김).
- 2026-12-10 S8 지시문 되돌림: 목적·항목 판정 지시문을 `1aec55ae` 상태로 복원(해시도 그때 값). sampleConflict·작성 재요청·작성 행 필수 속성 양식·글자 수 제한 설명은 유지. 사유는 위 39건 대조(과소 판정 17→32, 틀린 판정 1→3). 유료 확인 전.
- 2026-12-10 되돌린 뒤 39건(고정 `f1d3b119`, 태그 s10-a·s10-b): 39/39 완성, 양쪽 완성 36건 평균 91초·35원(GPT 134초·51원), 최대 138초, 행 60(부합 27·미룸 26·불일치 7). 채점 대조(38건 기준, `1aec55ae` → `7f16ef62` → 이번): 틀린 부합 1→2→1(a-14; a-07은 확인 필요로 바뀌고 충돌을 노트에 적음), 틀린 불일치 0→1→0, 반례 잡음 5→7→7·보류 5→4→4·놓침 7→6→6, 과소 판정 17→31→16. 불일치 힌트 2행 모두 참. 작성 행 누락 0회. 제한 보고서 1건(b-14, `writer_invalid`): 행 3개를 모두 썼지만 첫 행이 다른 행에만 있는 출처 주소를 인용 — 보내는 양식의 출처 enum이 행 공용 합집합이라 양식은 허용하고 로컬 행별 검사가 거절. 남은 놓침 6건: 목적 단계가 뺌 3(a-16, b-13, b-15), 항목 판정이 부합으로 봄 3(a-14, b-09, b-10).
- 2026-12-11 휴대폰 보고서 읽기 편의(모델 시험 아님, 유료 호출 0회, 브랜치 `claude/e85-mobile-comfort`): s10 저장 보고서 39건을 실제 보고서 화면에 390 px로 띄워(`scripts/dev/report-screen`) 불편 10가지를 순위화했다([e85-mobile-comfort.md](e85-mobile-comfort.md)). 고친 5가지: 닫힌 카드에 저장된 한 줄 표시(0→37행), 핵심 부합의 조건 목록을 펼친 행 맨 위로(판정 아래 중앙 1403→260 px), 분석 시간 안내('보통 1~3분', 실측 53~171초), 신고 5xx 문구 구분, 확인 지점이 없는 행에 그 사실을 밝힘(5행; 내보내기 4건 5줄 변경, 35건은 바이트 동일). 판정·저장 형식·지시문 변경 없음. 저장 보고서 8건의 행별 판정을 `cf9e691d`에서 고정한 테스트가 지킨다. 신고는 마이그레이션 `202612040001` 적용 전까지 여전히 저장되지 않는다. 캡처: `~/.codex/artifacts/agentproof-e85-mobile-comfort/`.
- 2026-12-11 E85 봉인 시험지 고정: 제품 고정 커밋 `337b2f6d01b07c40fb5b17eef48c3abba0cb97f3`(브랜치 `claude/e85-beta-candidate` = 분석 과정 `f1d3b119` + 화면 편의 수정 5건 + 심사용 샘플·스토어 스크린샷 + 운영·방침 문서). 규약과 합격 기준 A는 `docs/e85-holdout-protocol.md`. 고정 시점 검사: 전체 5,331 통과·타입 검사 통과·mobile 35/35·mobile 타입 검사 통과, 분석 과정 파일은 `f1d3b119` 이후 변경 없음.
- 2026-12-11 E85 봉인 시험지 결과(고정 `337b2f6d`, E83 시험지 15건 각 1회, 봉인 해시 일치, 재실행 없음): **기준 A 합격.** 완성 15/15, 틀린 부합 0·틀린 불일치 0, 부합 8행의 인용 42개 모두 유효(파일·리비전·줄 범위). 27행 = 부합 8·핵심 부합+남은 확인 14·확인 필요 4·불일치 1. 세기만 한 것: 과소 판정 16(핵심 부합 14행 전부와 확인 필요 2행이 코드로는 확인되는 내용), 놓친 불일치 2(h-09 r1, h-14 r1 — 둘 다 메모에는 드러남), 누락 요청 2, 핵심 사실 오류 0, 작성 제한 보고서 0, 거절·429·500·529 0, 작성 재요청 1회(성공). 정답 기준 반례 4건: 불일치로 잡음 1·판정 없이 메모로 표시 3·놓침 0. 평균 104초·41원(합계 약 618원). 채점은 서로 보지 않은 채점자 2명과 재판정 1명(모두 하위 에이전트, 정적 읽기), 정답은 모델이 작성하고 사람이 검수하지 않았다. 원자료 `~/.codex/artifacts/agentproof-e85-holdout-run/`(final/adjudication.json). 이 시험지는 이제 소진됐다.

### E86 · 2026-12-11 — 확인 필요 줄이기: 행 표시 규칙, 핵심 재판정, 부수 요청 행

사용자 결정: 확인 필요를 줄이는 것을 우선한다(약간의 신뢰도 손실 허용). 설계와 단계별 기준은 [e86-open-conditions-design.md](e86-open-conditions-design.md), 봉인 규약은 [e86-holdout-protocol.md](e86-holdout-protocol.md). 브랜치 `claude/e86-candidate`(기준점 `04306730`).

- 원인(저장 기록): E83 봉인 27행 중 핵심 부합+열린 조건 14행은 재판정에서 전부 실제 부합. 열린 조건은 거의 전부 모델이 스스로 unknown을 낸 것.
- S1 행 표시 규칙(`purposeDisplayedFit`, 모델 호출 없음): `implementation=unknown`·`claimFit=core_supported`이고 반대 신호(한 번 불일치 메모, 부수 요청 불일치, 반대 근거, 작성자 문서 충돌, 출처 메모)가 없으면 "소스 부합 · 조건 n개 미확인"으로 표시. 저장 값은 그대로. 저장 보고서 재표시: E83 봉인 부합 8→22·확인 필요 18→4, 연습 s10 부합 27→37.
- S2a 안 바뀐 파일 사실: 변경 파일 목록이 완전할 때 목록에 없는 파일의 근거 구간에 `unmodified`.
- S2b(유지 조건 문장 수정)·S2c(열린 조건 추가 읽기)는 연습 측정에서 기준 미달이라 넣지 않음: 둘 다 닫지 못한 조건 18(s10) → 20(s11, S2a+S2b) → 16(s12, +S2c). 추가 읽기는 겨냥한 조건 13개 중 1개만 두 표본 모두 닫음(원문 8건 진단: 근거 부족보다 조건 추출 범위·표본 간 갈림이 원인). S2b는 되돌려 Claude 판정 지시문은 `04306730`과 같고, S2c는 코드만 남기고 기본 끔(`AGENTPROOF_CLAUDE_CONDITION_FOLLOWUP=1`).
- S2d 핵심 재판정(Claude 경로): 두 표본의 핵심이 supports/unknown으로 갈리고 contradicts가 없으면 그 항목만 한 번 더 판정(보고서당 최대 4항목). 세 번째가 supports면 보류한 표본을 대신한다. `AGENTPROOF_CLAUDE_CORE_TIEBREAK=0`으로 끔.
- S2e 부수 요청만 미확인인 행: 두 표본 핵심 supports·조건 전부 통과·contradicts 없음·미확인 부수 요청 있음이면 `claimFit`에 `additional_request` 항목으로 기록(저장 양식에 덧붙임, 이전 보고서는 그대로 통과). 화면은 "추가 요청 n개 미확인".
- 실행마다 흔들림: 같은 커밋·같은 입력 5건을 2회씩 돌리면 불일치 행이 1~3개로 달라진다(수정 전 2·1, 수정 후 3·2).
- 연습 39건 s13(고정 `b82837db`, S2a+S2d+S2e): 완성 36/39(실패는 목적 추출 2·근거 읽기 1로 E86 변경 밖), 행 56 = 부합 26·핵심 부합 16·확인 필요 10·불일치 4, 평균 95초·37원(s10 94초·36원). 핵심 재판정 6회 중 대체 3·유지 3. 새로 부합으로 표시되는 15행 채점(Opus 하위 에이전트, 고정 소스 대조): 맞음 14·틀린 부합 0·숨은 불일치 1(b-15 r1: 본문 순서 주장이 코드와 반대, 출처 메모에는 있었음 → 출처 메모를 반대 신호에 추가). 대체된 3행은 세 번째 판정이 모두 옳았다.
- 고정 시점 검사: 전체 5,402 통과·타입 검사 통과·mobile 35/35·mobile 타입 검사·`next build`·mobile build 통과.
- 새 봉인 시험지 E86(`~/.codex/artifacts/agentproof-e86-holdout/`, 15건, 반례 5건, 6개 언어, 병합일 2026-11-28~12-10, 구현과 무관한 하위 에이전트가 선정·정답·봉인). cases.json sha256 `1daea1a5f2bdab1392bf95ca402e57d13ddd35e4ebe4dc3be66ec446be46ff3c`.
- 2026-12-11 E86 봉인 시험지 고정: 제품 고정 커밋 `f5de787b4ba3ba933848942d2303817a7e485956`(브랜치 `claude/e86-candidate`). 규약과 합격 기준 A는 `docs/e86-holdout-protocol.md`.
- 2026-12-11 E86 봉인 시험지 결과(고정 `f5de787b`, E86 시험지 15건 각 1회, 봉인 해시 일치, 재실행 없음): **기준 A 불합격.** 완성 15/15(통과), 부합으로 표시된 21행의 인용 106개 모두 유효(통과), 틀린 판정 3건(선 1건 이하, 미달) = 틀린 부합 2 + 틀린 불일치 1. 33행 표시: 부합 14·부합+미확인 7·확인 필요 9(27%)·불일치 3. 채점 G1·G2(서로 비공개) 뒤 재판정, 기록 `~/.codex/artifacts/agentproof-e86-holdout-run/final/adjudication.json`(sha256 `9af437d5…`).
  - 틀린 판정 3건은 모두 저장 판정이 두 표본 합의로 supports/contradicts였던 행이라 E86 규칙(행 표시·핵심 재판정)과 무관하다. E85 표시 규칙으로 같은 실행을 다시 그려도 3건이다(그 경우 확인 필요는 17/33 = 52%).
    - angular#72369 r3 틀린 부합·r6 틀린 불일치: 본문을 바꾼 반례인데 목적 추출이 요청 문장을 코드 쪽으로 고쳐 적었다(네임스페이스가 뒤바뀜).
    - traefik#14435 r1 틀린 부합: 바뀐 문장("symlink를 계속 만들 수 있다")이 조건으로 분리되지 않았고, 행의 수정 칸은 EPERM이라고 적으면서 판정은 부합.
  - 세기만 한 것: 승격된 7행(모두 S1)은 핵심이 전부 맞음. 부합 행의 미확인 항목 14개 중 실제 참 12·실제 거짓 2(langchain#42254, supabase#54877 — 둘 다 반례의 바뀐 문장이 "미확인"으로만 표시됨, E85 표시였다면 확인 필요). 반례 5건: 불일치로 잡음 1·미확인 항목으로만 표시 2·틀린 부합 2. 자연 사례의 거짓 문장 1건은 불일치로 잡음. 확인 필요 9행은 전부 실제로는 부합(과소 판정 9, 정당한 보류 0). 핵심 재판정 2회(유지 1·대체 1, 대체된 행은 맞음), 부수 요청 주장 0회, 누락 요청 1+부분 5, 핵심 사실 오류 0, 재요청 2, 429·500·529 0, 중앙 108초·최대 183초, 합계 708원.
  - 해석: 확인 필요를 줄이는 목표(30% 이하)는 달성했고 완화가 틀린 판정을 늘리지는 않았다. 불합격의 원인은 E85부터 있던 약점(본문과 코드가 어긋날 때 목적 추출이 문장을 코드 쪽으로 고쳐 쓰거나 판정이 부합으로 넘김)이며, 반례가 5건인 새 시험지에서 드러났다. E85 봉인 합격(틀린 판정 0)은 한 번의 표본이었다. 규약대로 결과를 보고 코드를 고치지 않았다.

### E87 · 2026-12-11 — 본문 대조 검사

사용자 결정: E86 완화는 유지하고, 함정(본문과 코드가 어긋난 문장)에 속는 약점을 고친다. 방법은 보고서 끝의 글끼리 대조 검사, 오탐 허용 10%, 봉인 15건 × 2회. 설계는 [e87-description-check-design.md](e87-description-check-design.md), 봉인 규약은 [e87-holdout-protocol.md](e87-holdout-protocol.md). 브랜치 `claude/e87-description-check`(기준점 `39b1a9ca`).

- 검사(Claude 경로, `AGENTPROOF_CLAUDE_DESCRIPTION_CHECK=0`으로 끔): 작성 단계와 병렬로 보고서당 1회, 작성자 원문 구간과 부합·핵심 부합 표시 행의 목적·수정 설명·메모를 대조해 행마다 same/differs/unclear. differs면 저장 필드 `descriptionCheck`를 덧붙이고 표시를 "확인 필요 · 본문과 다른 점"으로 내린다. 저장 판정은 그대로, 이전 보고서 211개 표시 바이트 동일.
- 저장 보고서 재생(211개 × 2회, 분석은 다시 돌리지 않음), 첫 버전: 부합 표시 223행 중 내림 35·40, 독립 채점으로 오탐 17·19(7.6%·8.5%, 합집합 9.9%), 정당 19(실제 오류 5·숨은 차이 12·빠진 요청 2), 맞는 불일치를 지운 것 5(불일치 행 6개 중). 2회 일치 93.5%, 0.95원·3.7초.
- 1회 수정(설계 허용분): 불일치 행은 검사 대상에서 뺌, 지시문에 일반 규칙 3문장(다른 행이 다룬 요구는 빠진 것이 아님, 변경 전 동작 설명은 요구가 아님, 같은 결과를 다른 방식으로 낸 것은 차이가 아님). 재측정: 내림 29·27, 이미 채점된 행 기준 오탐 9·8(4.0%·3.6%, 합집합 4.5%, 새로 내린 8행은 별도 채점), 2회 일치 94%, 0.8원·2.9초. E86 봉인의 부합 쪽 문제 4행 중 회차마다 2행을 잡음(traefik symlink 행은 글에 단서가 없어 못 잡음).
- 고정 시점 검사: 전체 5,453 통과·타입 검사·mobile 35/35·mobile 타입 검사·`next build`·mobile build 통과.
- 새 봉인 시험지 E87(`~/.codex/artifacts/agentproof-e87-holdout/`, 15건, 반례 5건, 병합일 2026-11-25~12-10, E86과 같은 방법). cases.json sha256 `6e67d744bc3dde8270eab5aa786f5bd1c65de23a99faf6326cde1a54634bea5f`.
- 2026-12-11 E87 봉인 시험지 고정: 제품 고정 커밋 `16bc8713aabb700f65ed88ac5f402105c72852d6`(브랜치 `claude/e87-description-check`). 규약과 합격 기준 A2는 `docs/e87-holdout-protocol.md`.
- 2026-12-11 정정(고정 뒤 채점 완료분, 코드 변경 없음): 수정 후 재생에서 새로 내린 8행은 독립 채점 결과 전부 오탐(다른 행이 이미 다룬 요구 5, 원문 오독 3)이었다. 수정 후 오탐은 회차별 15·12행(6.7%·5.4%), 합집합 18행(8.1%)으로, 규약 한계 절의 "약 4%"보다 높다. 기준(10% 이하)은 그대로 통과. "다른 행이 다룬 요구는 빠진 것이 아님" 문장을 넣은 뒤에도 같은 유형의 오탐이 남았다.
- 2026-12-11 E87 봉인 결과(고정 `16bc8713`, E87 시험지 15건 × 2회, 봉인 해시 일치, 재실행 없음): **기준 A2 합격.** 완성 30/30, 틀린 판정 0(문장 그대로 엄격하게 읽으면 2: cilium run-1 r1·drizzle run-2 r3, 둘 다 자연 사례의 확인된 예외가 드문 조합에서 어긋남 — 봉인 정답 note와 작성자 정의가 그 경우를 조건 밖으로 둠, 엄격 2건도 선 안), 부합 표시 행 인용 139/139 유효. 채점 G1(틀린 부합 0)·G2(2) 뒤 재판정, 기록 `~/.codex/artifacts/agentproof-e87-holdout-run/final/adjudication.json`(sha256 `af95e1b2…`).
  - 반례 5건 × 2회: 불일치로 잡음 7·미확인으로만 1(hibernate run-1, 분석은 부수 요청 contradicts로 판정했으나 행 표시는 확인 필요)·놓침 2(typeorm 양 회차, 목적 추출이 바뀐 문장을 고쳐 적거나 뺌)·틀린 판정 0.
  - 본문 대조 검사: 부합 표시 36행 검사, differs 3(모두 실제 차이, 오탐 0; nats 2행은 같은 보고서의 불일치 행과 겹침, cilium run-2 1행은 숨은 차이), 평균 3.2초(작성과 병렬). 반례를 잡은 7건은 분석 단계가 잡은 것이고 검사 덕분이 아니다.
  - 확인 필요 비율 41%·30%(합 35.9%, 목표 35%를 조금 넘음). 과소 판정 16·정당한 보류 7. 회차 간 라벨이 같은 사례 3/15, 행 수가 다른 사례 6/15. 합계 1,416원, HTTP 434건 모두 200.
  - 해석: 시험지가 셋 다 달라 E85·E86·E87을 직접 비교할 수 없다. 30회 중 0건이어도 회당 오류율 상한(95%)은 약 10%. 본문 대조 검사는 오탐 없이 실제 차이만 내렸지만 이번 시험지에서 판정 정오를 바꾼 사례는 없다.

### E88 · 2026-12-11 — 추가 요청 불일치 표시 (표시만, 유료 호출 0회)

문제: 분석이 행의 명시적 추가 요청을 `contradicts`로 저장해도 화면은 "확인 필요"였고 그 요청은 "확인되지 않음"으로만 보였다(E87 봉인 run-1 h-13 r1, E85 봉인 h-14 r1 — 둘 다 재판정에서 실제 놓친 불일치). 브랜치 `claude/e88-conflict-display`(기준점 `fa1fff53`).

- 신호 조사(저장 보고서 241개·419행): 저장 필드 중 "코드가 작성자 요청과 어긋남"을 뜻하면서 불일치로 표시되지 않는 것은 `sourceAssessment.additionalRequirements[*].implementation='contradicts'`뿐(2행). `claimFit` 조건 상태는 confirmed/open뿐이고, 조건 판정(qualifier)의 contradicts는 저장 단계에서 unknown과 같은 "미통과"로 합쳐져 남지 않는다(한 표본 것만 `sampleConflict`로 남음, 제외). `coreImplementation`은 저장되지 않는다. `counterEvidenceRefs`는 판정·문장 없는 참조 목록이라 제외(기존 승격 반대 신호로 유지).
- 규칙(`purposeConflictingRequests`·`purposeDisplayedFit`, 화면·mobile·내보내기·개수가 같은 함수): 저장 판정이 contradicts가 아니고 작성자 문서 충돌이 없는 행에 contradicts 추가 요청이 있으면 "불일치 · 추가 요청"/"Conflicts · additional request". 닫힌 카드 메모 "코드와 어긋난 추가 요청: <요청 문장>"(2개까지, 나머지는 "외 n건"), 펼친 행·내보내기 상세에 같은 제목으로 요청과 근거 링크. 저장 값은 그대로.
- 우선순위: 저장 contradicts는 그대로 일반 불일치. 작성자 문서 충돌은 그대로 충돌 표시. 새 표시는 E86 승격·핵심 부합·확인 필요·E87 본문 대조 내림보다 앞선다(본문과 다른 점은 두 번째 메모로 남음). 한 번 불일치 메모는 펼친 행에 그대로.
- 그대로 둔 것: 신고 양식 값(E87과 같은 방식으로 이 표시 전 값 "unknown"/"core_supported"), 본문 대조 검사의 대상 행과 보내는 판정(모델 입력 불변).
- 한계: 저장된 추가 요청 판정은 행으로 남은 표본의 것이라 두 표본 합의가 아닐 수 있다(병합은 이 값을 표시 판정에서 unknown으로 다뤘다). 요청에 딸린 설명 문장 필드는 없어서, 이유 문장은 행의 기존 참고 메모로만 보인다(참조로 추정해 붙이지 않음).
- 저장 보고서 재표시(이 변경 전 같은 코드로 뜬 표시와 비교): 241개 중 239개 바이트 동일, 바뀐 행 2(위 두 행, 확인 필요 → 불일치). 전체 확인 필요 115 → 113, 불일치 39 → 41. 기록 `~/.codex/artifacts/agentproof-e88/`(changed-rows.json, evidence-run.txt, 390px 전후 화면).

### E90 · 2026-12-13 — 보고서 화면 간격·글자 단계 정리 (화면만, 유료 호출 0회)

요청: 보고서 화면의 글·요소마다 padding·margin·크기·위치를 조사하고 시각 요소를 다듬기. 브랜치 `claude/e90-visual-spacing`(기준점 `5e2eab9d`). 지정 스킬(`design-taste-frontend`, `ecc:taste`, `impeccable`, `emil-design-eng`, `ecc:make-interfaces-feel-better`, `mobile-native`, `web-design-guidelines`)은 이 세션 목록에 없어 직접 측정으로 진행했다.

- 측정 방법: 저장 보고서 8건(e85 고정본)과 심사용 샘플(영·한)을 실제 작업 화면 틀(`report-workspace`)로 정적 렌더링하고, 390·1280px에서 닫힘·행 펼침·모든 접힘 펼침·코드 보기 상태의 모든 요소를 `getComputedStyle`·`getBoundingClientRect`로 쟀다. 행 안의 세로 간격은 글자 잉크 기준(줄 상자 아님)으로 쟀다. 코드 보기의 코드 줄은 측정용 가짜 줄이다.
- 찾은 것: 근거 칩이 한 줄에 하나씩 44px 간격으로 쌓임, 칩 위아래 빈 터치 영역 때문에 블록 간 간격이 10~46px로 들쭉날쭉(약 36px 이상 118곳), 보고서 안 글자 크기 11단계(10~21px), 코드 줄 번호 대비 3.3:1, 코드 머리 설명 4.4:1, 4의 배수가 아닌 간격 다수, 긴 경로가 이름 중간에서 끊김(`ReportTopSu|mmary.tsx`, 측정용 문장으로 재현; 고정본 8건에는 해당 문장이 없음), 펼친 목적 제목 최대 7줄. 가로 넘침은 전 상태에서 0.
- 바꾼 것(CSS 2파일 + 표시 함수 1개): 근거 칩을 한 줄에 이어 배치(44px 높이 유지), 행 안 간격 규칙(이름표→내용 4px, 설명 사이 4px, 블록 사이 16px, 접힘 다음 0), 제목 16→15px, 코드 보기 작은 글씨 11·11.5·12.5→12px와 대비 보정, 상태 표시 아이콘·여백 4px 단위, 신고 양식 글자 크기 정리. `ReportTopSummary`의 목적·수정·메모 글에 `/` 뒤 줄바꿈 후보(`<wbr>`) 추가. 문구·저장값·판정·분석은 그대로.
- 결과: 약 36px 이상 간격 118→31곳, 보고서 글자 크기 11→8단계, 한국어 샘플 행 펼침 높이 2,818→2,592px, 모든 펼침 6,850→6,150px, 펼친 제목 줄 합 84→76, 경로 중간 끊김(측정용 문장) 2→0, 대비 미달 2→0, 가로 넘침 0 유지. 저장 보고서 8건 표시 바이트 해시 변화 없음(재고정 안 함).
- 미검증: 실제 휴대폰·Safari, 로컬 dev 서버의 `/review-demo` 화면, 실제 코드 응답이 있는 코드 보기, 사람 독해 효과.

### E96 · 2026-12-13 — 누름 동작 점검과 아이콘 전용 동작 (화면만, 유료 호출 0회)

요청: 점 세 개 메뉴가 바깥을 눌러도 닫히지 않는 것 같은, 사용자가 기대하는 것과 다른 누름 동작을 찾아 고치고, 뜻이 분명한 동작은 아이콘만 쓰기. 브랜치 `claude/e96-click-behavior`(기준점 `fc91723d`). 프롬프트·판정 규칙·모델 설정·저장 형식·API·DB는 그대로다.

- 측정 방법: 로컬 dev 서버에 대시보드 API를 가짜 응답으로 막고(분석 요청 0회) Chromium 390×844 터치 화면에서 각 동작을 기준점과 수정 후에 같은 스크립트로 눌러 봄.
- 기준점에서 확인된 것: 작업 메뉴·저장소 선택이 바깥 누름·포커스 이동에 안 닫힘, 둘이 동시에 열림, 알림함 Escape 없음, 보고서에서 돌아오면 PR 목록 위치가 바뀜(150→52), 같은 head 재생성 확인이 Escape로 안 닫히고 접었다 펴거나 다른 판을 열어도 남음, 행 신고 전송 뒤 포커스가 페이지 처음으로 감, "Sent" 상태가 다른 판으로 넘어감, 로그인 두 번 누르면 시작 요청 2회, 터치에서 눌린 뒤 hover 모양이 남음, Android 뒤로가기가 코드 보기를 건너뛰거나 설정·알림함에서 앱을 나감.
- 바꾼 것: `details[data-menu]` 표시 하나와 문서 수준 닫기 도우미 하나(`details-menu.ts`)로 두 메뉴를 닫음. 나머지는 해당 동작 자리에서만 고침. 작업 메뉴 3개 항목과 보고서 도구줄 3개 동작은 모든 너비에서 아이콘 전용(이름·title 유지, 44px).
- 결과: 위 항목 모두 수정 후 통과. 전체 시험 실패 9 → 9(같은 두 파일, 환경 원인), 통과 5,458 → 5,476, mobile 35 → 36, tsc 통과. 저장 보고서 HTML은 바뀌지 않아 고정 바이트 재기록 없음.
- 남긴 것: 열린 행 안 근거 칩(28px)·접힘 제목(32px)은 E91 밀도 규칙이라 그대로 둠. 나머지 hover 규칙 약 37개, 터치에서 안 보이는 title 안내, 저장소 선택 ✕ 뒤 포커스.
- 미검증: 실제 휴대폰·Safari·Android 기기와 실제 뒤로가기 이벤트, 운영자용 화면(`/tenant`, `/ops` 등)의 브라우저 확인.

### E100 · 2026-12-15 — 보고서 위 판정 개수 나누기와 누르면 펼치는 목록 (화면만, 유료 호출 0회)

요청: 보고서 맨 위에서 확인할 행을 바로 찾게 하되, 처음 화면은 가볍게. 브랜치 `claude/jolly-brown-6xttk3`(기준점 `868e43ab`). 저장 JSON·분석·프롬프트·내보내기는 그대로다.

- 1차(`d56571a`): 핵심만 확인되고 조건·추가 요청이 남은 부합 행(E86 승격)을 "조건 미확인"/"추가 요청 미확인"/"조건·요청 미확인"으로 따로 셈. 개수 아래에 미확정 행 전부를 "확인할 것" 목록으로 항상 표시. `0e80fb7`: 펼친 행에서도 미확인 조건 메모가 보이게 고침.
- 2차(이번): 처음에는 개수만(불일치 · 확인 필요 · 조건 미확인 · 코드 일치 순, 있는 종류만). 개수마다 토글 버튼(`aria-expanded`, 하나의 목록을 `aria-controls`)이고, 누르면 바로 아래에 그 종류의 행만 행 순서로 보임(번호·목적·기존 첫 메모; 코드 일치는 번호·목적만). 다시 누르면 닫히고 다른 개수를 누르면 바뀜. 목록 줄을 누르면 전처럼 그 행을 열고 이동. 행이 하나인 보고서는 개수 없음 그대로.
- 결과: 390px 한국어 샘플에서 개수 아래 항상 보이던 목록(약 500px)이 사라지고 개수 버튼 2줄(44px)만 남음. 가로 넘침 0(닫힘·펼침, 영·한). 저장 보고서 8건 중 행이 여럿인 4건의 화면 HTML 해시만 재기록, Markdown·text·피드백 값 해시는 그대로.
- 미검증: 실제 휴대폰·Safari·스크린 리더 낭독, 사람 독해 효과.
