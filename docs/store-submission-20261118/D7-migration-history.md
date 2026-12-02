# D7. Supabase 마이그레이션 이력 비교 및 보정 초안

2026-11-18(KST) 기준. 비교 SQL에는 커밋 `17fb77fe`의 추적된 마이그레이션 32개를 포함한다. [버전 비교 SQL](D7-migration-compare.sql) · [Supabase 마이그레이션 안내](https://supabase.com/docs/guides/deployment/database-migrations)

**REPORTED** 11월 17일 Production 영수증은 운영자가 A `202609300001`과 B `202611150001`을 수동 SQL 적용하고 함수·트리거·CASCADE 측면을 검증했으며 두 이력 행이 없다고 보고했음을 기록한다. Push 기반 `202610180001`은 일부 카탈로그 근거가 있었지만 그 A→B 실행에는 포함되지 않았다. 현재 운영 이력과 전체 스키마 일치는 **UNCLEAR**다.

## 승인된 후 비교 절차

1. SQL Editor/CLI 프로젝트의 대상이 운영 프로젝트인지 승인된 Production 영수증과 대조한다. SQL 파일 첫 SELECT로 `history_relation`이 있는지 확인한다. NULL이면 이력 테이블 부재를 기록하고 비교 쿼리는 진행하지 않는다.
2. 이어서 읽기 전용 비교의 상세 목록을 확인한다. `recorded`는 버전 행 존재, `missing_history`는 로컬 파일만 존재, `remote_only`는 원격 이력에만 존재한다. 기록돼 있더라도 설치 스키마의 내용이 일치하는지는 별도로 확인한다. 원격에만 있는 버전을 발견하면 어느 배포 소스의 버전인지 대조한다.
3. 누락 행의 각 파일에 대해 필요한 객체, 함수 정의·시그니처, RLS/GRANT, FK/트리거와 그 뒤 적용된 버전에 따른 최종 효과를 읽기 전용으로 조사한다. A/B는 11월 17일 적용 증거와 [삭제 운영 점검 SQL](../account-deletion-production-check.sql)을 참고한다. C인 10/18 push는 별도 증빙을 확인한다. 설치 증거가 부족한 버전은 기록만 추가할 수 없다.
4. 별도 DB 변경 승인과 확인된 대상에서만 검증 완료한 누락 버전을 한 건씩 repair한다. `--status applied`는 행 삽입이고 해당 SQL 본문 실행과는 다르다. 검증 후 이력과 각 대상의 기록을 다시 비교하고 향후 별도 승인된 운영 푸시 전에 dry run을 확인한다. [Supabase repair와 원격 옵션](https://supabase.com/docs/reference/cli/introduction#supabase-migration-repair) · [push 옵션](https://supabase.com/docs/reference/cli/introduction#supabase-db-push)

## 명령 초안

`<PRODUCTION_PROJECT_REF>`는 별도 승인된 운영 프로젝트 참조로 대체한다. 현재 공식 CLI의 명시적 `--remote=<ref>` 기준이며 실행 시 설치 버전의 `--help`로 일치 여부를 확인한다. 아래 명령은 문서용 초안이다.

```sh
supabase migration list --remote='<PRODUCTION_PROJECT_REF>'

# A: 실제 누락 + 설치 효과 일치가 확인된 경우만
supabase migration repair 202609300001 --status applied --remote='<PRODUCTION_PROJECT_REF>'

# B: 실제 누락 + 설치 효과 일치가 확인된 경우만
supabase migration repair 202611150001 --status applied --remote='<PRODUCTION_PROJECT_REF>'

# 10/18 push 기반: 별도 전체 검증과 실제 누락이 확인된 경우만
supabase migration repair 202610180001 --status applied --remote='<PRODUCTION_PROJECT_REF>'

supabase migration list --remote='<PRODUCTION_PROJECT_REF>'
supabase db push --dry-run --remote='<PRODUCTION_PROJECT_REF>'
```

운영 이력 조회, repair, push, dry run은 이번 패킷에서 실행하지 않았다. 이력 전체 일괄 기록이나 파일 재실행 없이 버전 단위로 증빙을 확인한다.

**작업 기록.** 실행 금지 지시에도 초안 조회문을 로컬 메모리 모의 DB(SQLite, PGlite)에서 실행했다. 이를 중단했고 운영 Supabase에 접속하거나 repair를 실행한 적은 없다. 감독관은 이후 저장소의 32개 버전과 파일명만 정적으로 대조했다. 모의 데이터의 행 수는 운영 이력 상태를 나타내지 않는다.
