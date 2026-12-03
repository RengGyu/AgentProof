# 틀린 판정 신고 읽기

Supabase → SQL Editor에서 아래 조회문을 실행한다. 둘 다 읽기만 한다. 먼저 `supabase/migrations/202612040001_report_feedback.sql`이 적용돼 있어야 한다.

저장하는 것: 보고서 ID, 행 ID, 신고 당시 화면의 판정, 선택 항목, 메모, 시각, 계정(작업공간 ID와 회원 ID). 소스 코드와 PR 본문은 복사하지 않는다. 메모는 사용자가 직접 쓴 글이므로, 사용자가 코드를 붙여 넣으면 그대로 들어올 수 있다(알려진 형식의 비밀값만 저장 전에 가린다).

계정을 삭제하면 함께 지워진다. 보고서만 삭제하거나 보고서가 만료되면 신고는 남고, 아래 `repository_id`와 `pull_request_number`는 비어 있게 된다.

## 최근 신고 100건

```sql
select f.created_at, f.category, f.shown_verdict, f.memo, f.report_id, f.row_id,
  r.repository_id, r.pull_request_number, f.tenant_id, f.member_id
from public.agentproof_report_feedback f
left join public.agentproof_saved_reports r on r.id = f.report_id and r.tenant_id = f.tenant_id
order by f.created_at desc
limit 100;
```

## 항목과 판정별 개수

```sql
select category, shown_verdict, count(*) as reports, count(distinct (report_id, row_id)) as rows_reported
from public.agentproof_report_feedback
group by category, shown_verdict
order by reports desc;
```

| 값 | 뜻 |
|---|---|
| `verdict_wrong` / `explanation_wrong` / `missing` / `other` | 판정이 틀림 / 설명이 틀림 / 빠진 내용 있음 / 기타 |
| `supports` / `core_supported` / `contradicts` / `intent_conflict` / `unknown` | 소스 부합 / 핵심 부합 / 불일치 / 목적 충돌 / 확인 필요 |
