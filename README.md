# DiffEvidence

> Compares a pull request's description with its actual code using AI, and shows the code locations behind each result. A personal project built with Next.js, TypeScript and Postgres.

**코드 변경 설명과 실제 코드가 서로 맞는지 AI로 비교하고, 근거가 된 코드 위치까지 보여 주는 웹 서비스입니다.**

[사이트](https://agentproof-pearl.vercel.app) · [Build notes in English](https://checkered-popcorn-b04.notion.site/DiffEvidence-build-notes-446394a32aa28131bac8c4f50317322f) · 옛 이름은 AgentProof입니다. 저장소와 코드 곳곳에 옛 이름이 남아 있습니다.

이 저장소의 코드는 대부분 Codex와 Claude가 작성했습니다. 저는 문제를 찾고, 기준을 정하고, 결과를 직접 확인했습니다. 예를 들어 분석은 화면에 머물지 않아도 계속돼야 한다고 정했고, 직접 쓰다가 "완료"인데 결과가 빠진 문제를 찾았습니다.

![요청과 코드가 어긋난 항목을 펼치고, 근거가 된 코드를 옆에 연 화면. 가상 예시 자료입니다.](docs/assets/diffevidence-report-code.png)

## 하는 일

- GitHub PR의 설명을 항목별로 나눠 실제 코드와 비교합니다.
- 항목마다 코드 일치, 핵심 일치, 불일치, 확인 필요 중 하나를 근거 코드 위치와 함께 보여 줍니다.
- 관련 테스트 코드와 GitHub CI 결과를 따로 표시합니다.

병합해도 되는지는 대신 정하지 않습니다. 항목별 판정은 AI의 해석이라 틀릴 수 있습니다.

## 구조

```mermaid
flowchart TB
  A["분석 요청<br/>버튼 또는 PR 알림"] --> B["권한 · 횟수 확인 후<br/>DB에 작업 저장, 접수 응답"]
  B --> C["뒤에서 작업 시작<br/>한 서버만 실행"]
  C --> D["GitHub에서<br/>PR과 코드 읽기"]
  D --> E["Claude로 분석<br/>항목별 판정은 동시에"]
  E --> F["결과 형식과 근거 검사"]
  F --> G["보고서 저장<br/>화면에서 확인"]
```

| 역할 | 기술 |
|---|---|
| 화면과 서버 | Next.js 15, React 19, TypeScript |
| 저장과 대기열 | Supabase(Postgres) |
| AI | Claude API (OpenAI로 전환 가능) |
| 배포 | Vercel |
| 시험 | Vitest |

## 먼저 볼 코드

| 코드 | 볼 것 |
|---|---|
| [`queued-analysis.ts`](https://github.com/RengGyu/AgentProof/blob/036a1ed586a5a06269f81997a7ece50430749a70/src/lib/workspace-server/queued-analysis.ts#L85-L92) | 작업을 저장하고 바로 접수 응답(202)을 보냄 |
| [`analysis-jobs.ts`](https://github.com/RengGyu/AgentProof/blob/036a1ed586a5a06269f81997a7ece50430749a70/src/lib/analysis-jobs.ts#L2482-L2497) | 두 서버가 같은 작업을 함께 실행하지 않게 함 |
| [`purpose-assessment.ts`](https://github.com/RengGyu/AgentProof/blob/036a1ed586a5a06269f81997a7ece50430749a70/src/lib/purpose-assessment.ts#L331-L340) | 항목별 AI 판정을 동시에 보내고 결과를 하나로 합침 |
| [`public-github-auth.ts`](https://github.com/RengGyu/AgentProof/blob/036a1ed586a5a06269f81997a7ece50430749a70/src/lib/public-github-auth.ts#L165-L179) | GitHub 연결의 주인이 맞는지 확인 |
| [`HomeSampleReport.tsx`](https://github.com/RengGyu/AgentProof/blob/036a1ed586a5a06269f81997a7ece50430749a70/src/components/HomeSampleReport.tsx#L81-L93) | 첫 화면의 예시 보고서. 근거를 누르면 코드가 바뀜 |

## 실행

Node.js 22 이상과 pnpm이 필요합니다.

```bash
pnpm install
pnpm dev
```

`http://localhost:3000`에서 첫 화면과 예시 보고서를 볼 수 있습니다. 로그인과 실제 분석에는 GitHub 앱, Supabase, AI 키 설정이 필요합니다. 로컬에서는 저장된 분석 작업이 저절로 시작되지 않습니다. 배포 환경(Vercel)에서만 바로 이어서 실행합니다. 설정 이름은 [`.env.example`](.env.example)에 있습니다.

DB는 빈 Supabase 프로젝트에 [`supabase/base-schema.sql`](supabase/base-schema.sql)을 먼저 적용하고, [`supabase/migrations/`](supabase/migrations)를 이름순으로 적용합니다. 휴대폰 앱 코드는 [`mobile/`](mobile)에 있습니다.

```bash
pnpm typecheck
pnpm test
```

기본 시험은 가짜 응답을 쓰므로 외부 설정 없이 돌아갑니다. SQL을 Postgres 호환 DB(PGlite)로 확인하는 시험은 PGlite를 따로 설치하고 켜야 하며, 기본 실행과 CI에서는 건너뜁니다.

## 알려진 한계

- 개인 프로젝트이며, 실제로 쓰는 사람은 사실상 만든 사람뿐입니다.
- 서버 실행 시간은 최대 300초입니다. GitHub 조직 계정의 연결은 지원하지 않습니다.
- 3,800줄이 넘는 제품 코드 파일이 3개 있고, 브라우저 전체 흐름 시험이 없습니다.
- CI는 PR과 `main`에서만 돕니다. 최신 코드가 있는 브랜치에 직접 올린 변경은 CI를 거치지 않습니다.
- 라이선스를 정하지 않았습니다.
