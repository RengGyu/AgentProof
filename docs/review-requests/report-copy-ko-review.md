# 보고서 문구 한국어 검수표

보고서 언어가 한국어일 때 화면에 나오는 문구입니다. 저장된 보고서의 영어는 그대로 두고, 화면에서만 코드로 찾아 바꿉니다.

- 원본: `src/lib/report-copy-codes.ts` (이 표는 그 파일에서 만들었습니다).
- 영어 문장 → 코드는 정확히 같을 때만 찾습니다. 표에 없는 문장은 영어 원문 그대로 보이고, 한국어 보고서 맨 아래에 한 줄("일부 문장은 원문(영어)으로 표시돼요.")만 붙습니다.
- PR 인용·경로·id·검사 이름은 번역하지 않습니다(표의 `«…»`).

검수 방법: 한국어 열에서 고칠 문구에 표시하고, 근거 강도가 바뀐 곳(예: "확인되지 않음"이 "없음"으로)을 특히 봐 주세요.

## 용어집

| 영어 | 한국어 | 메모 |
|---|---|---|
| evidence | 근거 |  |
| requirement | 요구사항 |  |
| criterion / acceptance criteria | 기준 / 인수 기준 |  |
| objective / goal | 목표 / 검토 목표 |  |
| implementation | 구현 |  |
| targeted test | 대상 테스트 | 그 요구사항을 겨냥한 테스트 |
| execution | 실행 | 테스트·빌드·검사를 실제로 돌린 결과 |
| check | 검사 | CI / GitHub Check |
| proof / not proven | 증명 / 증명되지 않음 | 반증(실패)으로 바꾸지 않음 |
| verified / not verified | 검증됨 / 검증되지 않음 |  |
| established / not established | 확인됨 / 확인되지 않음 | 없음·실패로 강화하지 않음 |
| observed / not observed | 관찰됨 / 관찰되지 않음 | 없다는 증거가 아님 |
| collected | 수집됨 |  |
| unavailable | 확보하지 못함 | 없음과 구분 |
| missing / absent | 없음 / 빠짐 | 영어가 missing·absent일 때만 |
| appears / may | ~로 보입니다 / ~일 수 있습니다 | 추정 표현 유지 |
| clearly maps | 명확히 연결되는 | "clearly" 유지 |
| inconclusive | 판단할 수 없음 |  |
| author claim | 작성자 주장 |  |
| reviewer | 검토자 |  |
| risk-sensitive | 위험 민감 |  |
| scope creep | 범위 이탈 |  |
| snapshot / analyzed head | 스냅숏 / 분석한 헤드 |  |
| receipt | 확인 기록 |  |
| semantic / deterministic | 의미 기반 / 결정적 |  |
| candidate | 후보 |  |
| verification contract | 검증 계약 |  |
| coverage | 근거 범위 | 기존 화면 용어 |
| limitation / budget | 한계 / 한도 |  |

## 고정 문장 (229개)

### verifier.ts (75개)

| 코드 | 영어 | 한국어 |
|---|---|---|
| `verifier.note.authorIntentNotAuthoritative` | PR author intent is not an authoritative linked requirement. | PR 작성자의 의도는 권위 있는 연결 요구사항이 아닙니다. |
| `verifier.note.reviewAuthorIntentConsistency` | Review consistency between the PR intent, changed files, tests, and checks; do not treat author intent as requirement satisfaction. | PR 의도, 변경 파일, 테스트, 검사 사이의 일관성을 검토하세요. 작성자의 의도를 요구사항 충족으로 보지 마세요. |
| `verifier.note.linkedIssueAmbiguous` | The linked issue source is ambiguous or unavailable, so the PR body alone is not enough to verify this requirement. | 연결된 이슈 출처가 모호하거나 확보되지 않아, PR 본문만으로는 이 요구사항을 검증하기에 부족합니다. |
| `verifier.note.fetchOriginalIssue` | Fetch or paste the original issue/task before treating this requirement as satisfied. | 이 요구사항을 충족된 것으로 보기 전에 원래 이슈/작업을 가져오거나 붙여 넣으세요. |
| `verifier.note.taskTooVague` | The task is too vague to map to concrete PR evidence. | 작업이 너무 모호해 구체적인 PR 근거에 연결할 수 없습니다. |
| `verifier.note.askAcceptanceCriteria` | Ask for explicit acceptance criteria before trusting this result. | 이 결과를 신뢰하기 전에 명시적인 인수 기준을 요청하세요. |
| `verifier.note.testFilesWithoutExecution` | Test files changed, but no passing test check or log proves those tests executed. | 테스트 파일이 바뀌었지만, 그 테스트가 실행됐음을 증명하는 통과 테스트 검사나 로그가 없습니다. |
| `verifier.note.artifactWithoutExecution` | The required artifact changed, but no passing execution evidence was collected. | 요구된 산출물이 바뀌었지만, 통과한 실행 근거는 수집되지 않았습니다. |
| `verifier.note.requestPassingCheckForObjective` | Request a passing check or log tied to this explicit objective. | 이 명시적 목표에 연결된 통과 검사나 로그를 요청하세요. |
| `verifier.note.artifactObjectiveMatched` | The explicit artifact objective has matching deterministic evidence. | 명시적 산출물 목표에 맞는 결정적 근거가 있습니다. |
| `verifier.note.documentationObjectiveMatched` | The explicit documentation artifact has matching deterministic evidence; no execution proof is required by this objective. | 명시적 문서 산출물에 맞는 결정적 근거가 있습니다. 이 목표는 실행 증명을 요구하지 않습니다. |
| `verifier.note.testEvidenceConnected` | Test evidence appears connected to this criterion. | 테스트 근거가 이 기준에 연결된 것으로 보입니다. |
| `verifier.note.requestExactPassingTest` | Request the exact passing test command or CI check tied to this criterion. | 이 기준에 연결된 정확한 통과 테스트 명령이나 CI 검사를 요청하세요. |
| `verifier.note.testsRequestedNotFound` | The requirement asks for tests, but no matching test evidence was found. | 요구사항이 테스트를 요구하지만, 맞는 테스트 근거를 찾지 못했습니다. |
| `verifier.note.requestTestEvidence` | Request test evidence tied to this criterion. | 이 기준에 연결된 테스트 근거를 요청하세요. |
| `verifier.note.uxWithoutVisualProof` | Implementation evidence exists, but no browser, screenshot, or visual QA artifact verifies this UX criterion. | 구현 근거는 있지만, 이 UX 기준을 검증하는 브라우저·스크린숏·시각 QA 산출물은 없습니다. |
| `verifier.note.ciIsNotVisualProof` | Treat CI/build evidence as execution proof, not visual proof for this requirement. | CI/빌드 근거는 실행 증명으로 보고, 이 요구사항의 시각적 증명으로 보지 마세요. |
| `verifier.note.visualEvidenceConnected` | Implementation evidence and visual QA evidence both appear connected to this criterion. | 구현 근거와 시각 QA 근거가 모두 이 기준에 연결된 것으로 보입니다. |
| `verifier.note.testArtifactWithoutProof` | A matching test artifact changed, but no passing test check or implementation diff proves this criterion. | 맞는 테스트 산출물이 바뀌었지만, 이 기준을 증명하는 통과 테스트 검사나 구현 diff는 없습니다. |
| `verifier.note.testChangesAreLeads` | Treat test-file changes as reviewer leads until execution and implementation evidence are connected. | 실행 근거와 구현 근거가 연결될 때까지 테스트 파일 변경은 검토 단서로만 보세요. |
| `verifier.note.implementationWithoutTest` | Implementation evidence exists, but no matching test, log, or check evidence verifies this criterion. | 구현 근거는 있지만, 이 기준을 검증하는 맞는 테스트·로그·검사 근거는 없습니다. |
| `verifier.note.diffIsNotBehaviorProof` | Treat diff evidence as implementation evidence, not proof that behavior is verified. | diff 근거는 구현 근거로 보고, 동작이 검증됐다는 증명으로 보지 마세요. |
| `verifier.note.evidenceConnected` | Evidence appears connected to this criterion. | 근거가 이 기준에 연결된 것으로 보입니다. |
| `verifier.note.relatedFileWithoutProof` | A related file changed, but no diff, test, or log evidence proves this criterion. | 관련 파일이 바뀌었지만, 이 기준을 증명하는 diff·테스트·로그 근거는 없습니다. |
| `verifier.note.leadNotProof` | Treat this as a lead for human review, not proof of satisfaction. | 이것은 사람이 검토할 단서로 보고, 충족의 증명으로 보지 마세요. |
| `verifier.note.noChangedFileMapsCriterion` | No changed-file evidence clearly maps to this criterion. | 이 기준에 명확히 연결되는 변경 파일 근거가 없습니다. |
| `verifier.note.askAgentToConnect` | Ask the coding agent to connect implementation changes to this requirement. | 코딩 에이전트에게 구현 변경을 이 요구사항에 연결해 달라고 요청하세요. |
| `verifier.gap.patchUnavailableInconclusive` | Changed-file metadata matched this requirement, but its patch text was unavailable; implementation proof is inconclusive rather than absent. | 변경 파일 메타데이터는 이 요구사항과 맞았지만 패치 내용을 확보하지 못했습니다. 구현 증명은 없는 것이 아니라 판단할 수 없는 상태입니다. |
| `verifier.gap.changedFilesUncollected` | Changed-file evidence could not be collected, so missing required artifact proof is inconclusive rather than proven absent. | 변경 파일 근거를 수집하지 못해, 요구 산출물 증명이 빠졌는지는 없다고 증명된 것이 아니라 판단할 수 없는 상태입니다. |
| `verifier.gap.noTargetedTestMaps` | No targeted test-file evidence clearly maps to this requirement. | 이 요구사항에 명확히 연결되는 대상 테스트 파일 근거가 없습니다. |
| `verifier.gap.noDocumentationMaps` | No documentation artifact evidence clearly maps to this requirement. | 이 요구사항에 명확히 연결되는 문서 산출물 근거가 없습니다. |
| `verifier.gap.noCiWorkflowMaps` | No CI workflow artifact evidence clearly maps to this requirement. | 이 요구사항에 명확히 연결되는 CI 워크플로 산출물 근거가 없습니다. |
| `verifier.gap.noImplementationMaps` | No implementation artifact evidence clearly maps to this requirement. | 이 요구사항에 명확히 연결되는 구현 산출물 근거가 없습니다. |
| `verifier.gap.testCasesNotEstablished` | A related test file was found, but two distinct direct assertion cases and an exact-head suite execution were not established. | 관련 테스트 파일은 찾았지만, 서로 다른 직접 단언 사례 두 개와 정확한 헤드의 테스트 묶음 실행은 확인되지 않았습니다. |
| `verifier.gap.targetedTestWithoutReceipt` | Targeted-test evidence was collected, but no validated requirement-local test-relation receipt authorizes promotion. | 대상 테스트 근거는 수집됐지만, 승격을 허용하는 검증된 요구사항 단위 테스트 관계 확인 기록이 없습니다. |
| `verifier.gap.executionWithoutReceipt` | Execution evidence was collected, but no validated requirement-local test-relation receipt authorizes promotion. | 실행 근거는 수집됐지만, 승격을 허용하는 검증된 요구사항 단위 테스트 관계 확인 기록이 없습니다. |
| `verifier.gap.forbiddenImplementationChanged` | Implementation files changed even though this requirement forbids implementation changes. | 이 요구사항이 구현 변경을 금지하는데도 구현 파일이 바뀌었습니다. |
| `verifier.gap.inventoryIncomplete` | The changed-file inventory was incomplete, so implementation absence could not be proven. | 변경 파일 목록이 불완전해, 구현이 없다는 것을 증명할 수 없었습니다. |
| `verifier.gap.needsHumanInterpretation` | Requirement needs human interpretation before trusting the report. | 보고서를 신뢰하기 전에 요구사항에 사람의 해석이 필요합니다. |
| `verifier.gap.patchUnavailableForMappedFile` | Changed-file metadata was collected, but patch evidence was unavailable for at least one mapped file. | 변경 파일 메타데이터는 수집됐지만, 연결된 파일 중 하나 이상은 패치 근거를 확보하지 못했습니다. |
| `verifier.gap.executionFailedNotReady` | A relevant test/build execution signal failed, so this requirement is not proven ready. | 관련 테스트/빌드 실행 신호가 실패해, 이 요구사항이 준비됐다고 증명되지 않았습니다. |
| `verifier.gap.interactionNeedsComponentEvidence` | User-facing interaction needs component or browser evidence beyond logic and suite execution. | 사용자 상호작용은 로직과 테스트 묶음 실행 외에 컴포넌트나 브라우저 근거가 필요합니다. |
| `verifier.gap.selfReportedTestGap` | The PR text indicates targeted tests may be absent or incomplete. | PR 본문에 따르면 대상 테스트가 없거나 불완전할 수 있습니다. |
| `verifier.gap.visualNeedsProof` | Visual or browser-facing behavior needs proof beyond test/build status. | 시각적이거나 브라우저에 보이는 동작은 테스트/빌드 상태 외의 증명이 필요합니다. |
| `verifier.gap.noExecutionEvidence` | No deterministic test/build execution evidence was collected for this requirement. | 이 요구사항에 대한 결정적 테스트/빌드 실행 근거가 수집되지 않았습니다. |
| `verifier.test.relatedTestPassing` | Related test evidence and passing execution exist; verify the test actually covers this file. | 관련 테스트 근거와 통과한 실행이 있습니다. 그 테스트가 실제로 이 파일을 다루는지 확인하세요. |
| `verifier.test.relatedTestNoPassingRun` | A related test file changed, but no passing test check or log was provided. | 관련 테스트 파일이 바뀌었지만, 통과한 테스트 검사나 로그는 제공되지 않았습니다. |
| `verifier.test.passingWithoutTargeted` | Passing test evidence exists, but no targeted test evidence clearly maps to this file. | 통과한 테스트 근거는 있지만, 이 파일에 명확히 연결되는 대상 테스트 근거는 없습니다. |
| `verifier.test.changedTestNotMapped` | Test evidence changed, but none clearly maps to this implementation file. | 테스트 근거가 바뀌었지만, 이 구현 파일에 명확히 연결되는 것은 없습니다. |
| `verifier.test.behaviorWithoutTestFile` | Behavior-affecting file changed without matching test-file evidence. | 동작에 영향을 주는 파일이 맞는 테스트 파일 근거 없이 바뀌었습니다. |
| `verifier.priority.executionCheckFailed` | At least one test, build, or CI execution check failed; requirement satisfaction is not proven. | 테스트·빌드·CI 실행 검사가 하나 이상 실패했습니다. 요구사항 충족은 증명되지 않았습니다. |
| `verifier.priority.nonTestCheckFailed` | A non-test/build check failed; review merge policy separately from requirement and execution proof. | 테스트/빌드가 아닌 검사가 실패했습니다. 병합 정책은 요구사항·실행 증명과 따로 검토하세요. |
| `verifier.scope.riskFileOutsideRequirement` | Risk-sensitive file appears outside the stated requirement. | 위험 민감 파일이 명시된 요구사항 밖에 있는 것으로 보입니다. |
| `verifier.scope.fileNotMapped` | Changed file does not clearly map to acceptance criteria. | 변경 파일이 인수 기준에 명확히 연결되지 않습니다. |
| `verifier.priority.riskPathChanged` | Risk-sensitive path changed; verify manually even if other evidence passes. | 위험 민감 경로가 바뀌었습니다. 다른 근거가 통과해도 직접 확인하세요. |
| `verifier.priority.noBlocker` | No blocker found from deterministic evidence; spot-check requirement mapping. | 결정적 근거에서 막는 문제는 찾지 못했습니다. 요구사항 연결을 표본으로 확인하세요. |
| `verifier.risk.executionFailed` | Test/build execution failed, so the PR is not proven ready. | 테스트/빌드 실행이 실패해, PR이 준비됐다고 증명되지 않았습니다. |
| `verifier.risk.staticChecksFailed` | Static or merge-gate checks failed outside test/build proof. | 테스트/빌드 증명과 별개로 정적 검사나 병합 게이트 검사가 실패했습니다. |
| `verifier.risk.implementationProofUnavailable` | Some implementation proof is unavailable because file or patch evidence could not be collected. | 파일이나 패치 근거를 수집하지 못해 일부 구현 증명을 확보하지 못했습니다. |
| `verifier.risk.missingTargetedProof` | Requirement-level proof graph found missing targeted proof. | 요구사항 단위 증명 그래프에서 빠진 대상 증명을 찾았습니다. |
| `verifier.risk.noImplementationEvidence` | One or more requirements have no matching implementation evidence. | 맞는 구현 근거가 없는 요구사항이 하나 이상 있습니다. |
| `verifier.risk.vagueRequirements` | Some requirements are too vague or weakly evidenced. | 일부 요구사항은 너무 모호하거나 근거가 약합니다. |
| `verifier.risk.goalsNeedEvidence` | Some review goals need additional evidence. | 일부 검토 목표에 추가 근거가 필요합니다. |
| `verifier.risk.broadTestsOnly` | Some changed files have broad test evidence, but no targeted test mapping. | 일부 변경 파일은 넓은 범위의 테스트 근거만 있고 대상 테스트 연결은 없습니다. |
| `verifier.risk.behaviorWithoutTests` | Behavior changed without strong test evidence. | 강한 테스트 근거 없이 동작이 바뀌었습니다. |
| `verifier.risk.scopeCreep` | Potential scope creep in changed files. | 변경 파일에 범위 이탈 가능성이 있습니다. |
| `verifier.risk.noMajorGap` | No major evidence gap found from available evidence. | 확보한 근거에서 큰 근거 공백은 찾지 못했습니다. |
| `verifier.limit.authorContextOnly` | No original task text was provided and no single valid linked issue was available; the PR description is retained only as unverified author context. | 원래 작업 내용이 제공되지 않았고 유효한 연결 이슈도 하나로 정해지지 않아, PR 설명은 검증되지 않은 작성자 맥락으로만 남겼습니다. |
| `verifier.limit.statusWithoutExecution` | Check/status metadata was available, but no test/build execution evidence was found. | 검사/상태 메타데이터는 있었지만, 테스트/빌드 실행 근거는 찾지 못했습니다. |
| `verifier.limit.noCiData` | No test/build workflow run, check, or raw CI log was available. | 테스트/빌드 워크플로 실행, 검사, 원본 CI 로그를 확보하지 못했습니다. |
| `verifier.limit.confidenceWithoutExecution` | Confidence is based only on issue, diff, and test-artifact evidence because no test/build execution evidence was found. | 테스트/빌드 실행 근거를 찾지 못해, 신뢰도는 이슈·diff·테스트 산출물 근거만으로 정했습니다. |
| `verifier.risk.humanInterpretation` | At least one requirement needs human interpretation. | 사람의 해석이 필요한 요구사항이 하나 이상 있습니다. |
| `verifier.reprompt.revising` | You are revising an AI-generated PR for AgentProof verification. | AgentProof 검증을 위해 AI가 만든 PR을 고치는 중입니다. |
| `verifier.reprompt.fixFailingCheck` | Fix the failing test/build check and summarize the exact log line that proves it now passes. | 실패한 테스트/빌드 검사를 고치고, 이제 통과함을 증명하는 정확한 로그 줄을 요약하세요. |
| `verifier.reprompt.summarizeMapping` | Summarize how each acceptance criterion maps to the changed files and test evidence. | 각 인수 기준이 변경 파일과 테스트 근거에 어떻게 연결되는지 요약하세요. |

### extractors.ts (4개)

| 코드 | 영어 | 한국어 |
|---|---|---|
| `extractors.requirement.tooVague` | Original requirement is too vague to verify automatically. | 원래 요구사항이 너무 모호해 자동으로 검증할 수 없습니다. |
| `extractors.evidenceLabel.linkedIssue` | Linked issue | 연결된 이슈 |
| `extractors.evidenceLabel.originalTask` | Original task | 원래 작업 |
| `extractors.evidenceLabel.prDescription` | PR description | PR 설명 |

### tenant-report-validation.ts (9개)

| 코드 | 영어 | 한국어 |
|---|---|---|
| `tenant.fixed.sourceTitle` | GitHub pull request evidence report | GitHub 풀 리퀘스트 근거 보고서 |
| `tenant.fixed.summary` | Grounded verification result; review structured evidence. | 근거에 기반한 검증 결과입니다. 구조화된 근거를 검토하세요. |
| `tenant.fixed.topRisk` | Verification evidence requires reviewer attention. | 검증 근거를 검토자가 살펴봐야 합니다. |
| `tenant.fixed.reviewerNote` | Review the linked evidence and safe locations. | 연결된 근거와 안전한 위치를 검토하세요. |
| `tenant.fixed.scopeReason` | Scope evidence requires reviewer confirmation. | 범위 근거는 검토자의 확인이 필요합니다. |
| `tenant.fixed.missingTestReason` | Targeted test evidence is missing. | 대상 테스트 근거가 없습니다. |
| `tenant.fixed.priorityReason` | Review priority based on grounded evidence. | 근거에 기반한 검토 우선순위입니다. |
| `tenant.fixed.evidenceSummary` | Bounded evidence metadata. | 범위가 제한된 근거 메타데이터입니다. |
| `tenant.fixed.limitation` | Some evidence was unavailable or intentionally omitted for privacy. | 일부 근거는 확보하지 못했거나 개인정보 보호를 위해 일부러 생략했습니다. |

### tenant-report-language.ts (24개)

| 코드 | 영어 | 한국어 |
|---|---|---|
| `tenant.gap.legacy` | Evidence gap recorded. | 근거 공백이 기록됐습니다. |
| `tenant.gap.missing_implementation` | Implementation evidence is missing for this requirement. | 이 요구사항의 구현 근거가 없습니다. |
| `tenant.gap.missing_targeted_test` | Targeted test evidence is missing for this requirement. | 이 요구사항의 대상 테스트 근거가 없습니다. |
| `tenant.gap.missing_execution` | Check or runtime execution evidence is missing for this requirement. | 이 요구사항의 검사 또는 런타임 실행 근거가 없습니다. |
| `tenant.gap.failed_execution` | A relevant Check reported failure; review the failed Check evidence. | 관련 검사가 실패를 보고했습니다. 실패한 검사 근거를 검토하세요. |
| `tenant.gap.interaction_proof_missing` | User-facing interaction evidence is missing for this requirement. | 이 요구사항의 사용자 상호작용 근거가 없습니다. |
| `tenant.gap.ambiguous_requirement` | The requirement needs clarification before its evidence can be assessed. | 근거를 평가하기 전에 요구사항을 명확히 해야 합니다. |
| `tenant.gap.self_reported_test_gap` | The PR indicates its targeted test evidence may be incomplete. | PR에 따르면 대상 테스트 근거가 불완전할 수 있습니다. |
| `tenant.gap.evidence_unavailable` | Required evidence was unavailable during collection. | 수집 중에 필요한 근거를 확보하지 못했습니다. |
| `tenant.gap.forbidden_implementation_present` | Implementation evidence is present even though this requirement forbids implementation changes. | 이 요구사항이 구현 변경을 금지하는데도 구현 근거가 있습니다. |
| `tenant.gap.visual_proof_missing` | Visual or browser evidence is missing for this requirement. | 이 요구사항의 시각 또는 브라우저 근거가 없습니다. |
| `tenant.action.legacy` | Address missing or unclear verification evidence, then rerun the relevant checks. | 빠졌거나 불명확한 검증 근거를 보완한 뒤 관련 검사를 다시 실행하세요. |
| `tenant.action.noGap` | Review the linked evidence. | 연결된 근거를 검토하세요. |
| `tenant.action.missing_implementation` | Add or link implementation evidence for the requirement. | 요구사항의 구현 근거를 추가하거나 연결하세요. |
| `tenant.action.missing_targeted_test` | Add or link a targeted test and its Check result for the requirement. | 요구사항의 대상 테스트와 그 검사 결과를 추가하거나 연결하세요. |
| `tenant.action.missing_execution` | Run or link the relevant Check for the requirement. | 요구사항의 관련 검사를 실행하거나 연결하세요. |
| `tenant.action.failed_execution` | Investigate the failed Check and provide updated execution evidence. | 실패한 검사를 조사하고 갱신된 실행 근거를 제공하세요. |
| `tenant.action.interaction_proof_missing` | Add component or browser evidence for the user-facing interaction. | 사용자 상호작용에 대한 컴포넌트 또는 브라우저 근거를 추가하세요. |
| `tenant.action.ambiguous_requirement` | Clarify the requirement, then link evidence to the agreed interpretation. | 요구사항을 명확히 한 뒤, 합의한 해석에 근거를 연결하세요. |
| `tenant.action.self_reported_test_gap` | Complete or link the targeted test evidence described by the PR. | PR이 설명한 대상 테스트 근거를 완성하거나 연결하세요. |
| `tenant.action.evidence_unavailable` | Collect the unavailable evidence and run the analysis again. | 확보하지 못한 근거를 수집하고 분석을 다시 실행하세요. |
| `tenant.action.forbidden_implementation_present` | Remove the forbidden implementation change or revise the requirement with reviewer approval. | 금지된 구현 변경을 제거하거나, 검토자 승인을 받아 요구사항을 고치세요. |
| `tenant.action.visual_proof_missing` | Add visual or browser evidence for the requirement. | 요구사항의 시각 또는 브라우저 근거를 추가하세요. |
| `tenant.limitation.someUnverified` | Some evidence remains unverified. Inspect the linked source and code for unresolved requirements. | 일부 근거는 확인되지 않았습니다. 해결되지 않은 요구사항에 대해 연결된 출처와 코드를 확인하세요. |

### purpose-summary.ts (4개)

| 코드 | 영어 | 한국어 |
|---|---|---|
| `purpose.fit.notInterpreted` | Selected source locations; purpose fit was not interpreted. | 선택된 소스 위치입니다. 목적에 맞는지는 해석하지 않았습니다. |
| `purpose.fit.supports` | Changed material fits this purpose item. | 변경 내용이 이 목적 항목에 맞습니다. |
| `purpose.fit.contradicts` | Changed material conflicts with this purpose item. | 변경 내용이 이 목적 항목과 충돌합니다. |
| `purpose.fit.unknown` | Not confirmed from the selected changed source. | 선택된 변경 소스에서 확인되지 않았습니다. |

### general-pr-assessment-presentation.ts (52개)

| 코드 | 영어 | 한국어 |
|---|---|---|
| `assessment.heading` | Ordinary PR evidence assessment | 일반 PR 근거 평가 |
| `assessment.conclusion.evidence_supports_stated_change` | Evidence supports the stated change | 근거가 명시된 변경을 뒷받침합니다 |
| `assessment.conclusion.evidence_partial` | Some evidence collected; review the remaining goal | 일부 근거를 수집했습니다. 남은 목표를 검토하세요 |
| `assessment.conclusion.attention_required` | Evidence needs attention | 근거를 살펴봐야 합니다 |
| `assessment.conclusion.collection_blocked` | Evidence collection was incomplete | 근거 수집이 완료되지 않았습니다 |
| `assessment.conclusion.no_assessable_claims` | No assessable objective was found | 평가할 수 있는 목표를 찾지 못했습니다 |
| `assessment.conclusion.other` | Some evidence connections need review | 일부 근거 연결을 검토해야 합니다 |
| `assessment.source.linked_issue` | Linked issue objective | 연결된 이슈의 목표 |
| `assessment.source.pr_author_claim` | PR description claim — reviewer confirmation needed | PR 설명의 주장 — 검토자 확인 필요 |
| `assessment.source.mixed` | Mixed linked-issue and PR-description sources | 연결된 이슈와 PR 설명이 섞인 출처 |
| `assessment.source.missing` | No objective source was available | 목표 출처를 확보하지 못했습니다 |
| `assessment.source.other` | Objective source could not be used safely | 목표 출처를 안전하게 쓸 수 없었습니다 |
| `assessment.count.evidence_supported` | Supported | 뒷받침됨 |
| `assessment.count.evidence_partial` | Evidence to inspect | 확인할 근거 |
| `assessment.count.not_demonstrated` | Not demonstrated | 입증되지 않음 |
| `assessment.count.contradicted` | Contradicted | 반박됨 |
| `assessment.count.blocked` | Collection blocked | 수집 막힘 |
| `assessment.count.not_assessable` | Not assessable | 평가할 수 없음 |
| `assessment.count.none` | No assessable objectives | 평가할 수 있는 목표 없음 |
| `assessment.observation.inventoryIncomplete` | Changed-file inventory was incomplete; counts are not a complete file inventory. | 변경 파일 목록이 불완전했습니다. 개수는 전체 파일 목록이 아닙니다. |
| `assessment.observation.inventoryUnavailable` | Changed-file inventory was unavailable. | 변경 파일 목록을 확보하지 못했습니다. |
| `assessment.observation.noneProposed` | No AI relevance proposal was accepted in the selected scope; this does not prove none exist. | 선택한 범위에서 받아들인 AI 관련성 제안이 없습니다. 관련이 없다는 증명은 아닙니다. |
| `assessment.observation.notAttempted` | AI relevance linking was not attempted. | AI 관련성 연결을 시도하지 않았습니다. |
| `assessment.observation.linkUnavailable` | AI relevance linking could not be confirmed. | AI 관련성 연결을 확인할 수 없었습니다. |
| `assessment.observation.sampled` | Only selected material was considered. | 선택된 자료만 고려했습니다. |
| `assessment.observation.coverageIncomplete` | Collection coverage was incomplete. | 수집 범위가 불완전했습니다. |
| `assessment.observation.globalCi` | Global CI results do not establish target-specific test execution. | 전체 CI 결과만으로는 대상별 테스트 실행이 확인되지 않습니다. |
| `assessment.reason.implementation_evidence_observed` | Changed implementation evidence was observed. | 변경된 구현 근거가 관찰됐습니다. |
| `assessment.reason.test_artifact_observed` | A changed test artifact was observed. | 변경된 테스트 산출물이 관찰됐습니다. |
| `assessment.reason.exact_execution_passed` | An exact execution result passed. | 정확히 대응하는 실행 결과가 통과했습니다. |
| `assessment.reason.exact_execution_failed` | An exact execution result failed. | 정확히 대응하는 실행 결과가 실패했습니다. |
| `assessment.reason.verified_relation_missing` | A requirement-to-evidence relation was not independently verified. | 요구사항과 근거의 관계가 독립적으로 검증되지 않았습니다. |
| `assessment.reason.execution_not_observed` | No exact execution result was observed. | 정확히 대응하는 실행 결과가 관찰되지 않았습니다. |
| `assessment.reason.claimed_artifact_not_observed` | A stated artifact was not observed at the analyzed head. | 명시된 산출물이 분석한 헤드에서 관찰되지 않았습니다. |
| `assessment.reason.unsupported_claim_type` | This claim type is outside the current evidence capability. | 이 유형의 주장은 현재 근거 수집 범위 밖입니다. |
| `assessment.reason.source_missing` | No objective source was available. | 목표 출처를 확보하지 못했습니다. |
| `assessment.reason.source_ambiguous` | The objective source could not be used safely. | 목표 출처를 안전하게 쓸 수 없었습니다. |
| `assessment.reason.source_unavailable` | The objective source was unavailable. | 목표 출처를 확보하지 못했습니다. |
| `assessment.reason.collection_incomplete` | Evidence collection was incomplete for the analyzed head. | 분석한 헤드에 대한 근거 수집이 완료되지 않았습니다. |
| `assessment.reason.head_mismatch` | Collected evidence could not be matched to the analyzed snapshot. | 수집된 근거를 분석한 스냅숏과 맞출 수 없었습니다. |
| `assessment.reason.evidence_identity_incomplete` | Evidence identity was incomplete. | 근거 식별 정보가 불완전했습니다. |
| `assessment.reason.semantic_relation_only` | Only a semantic relation was available, not deterministic proof. | 결정적 증명이 아니라 의미 기반 관계만 있었습니다. |
| `assessment.reason.author_claim_requires_confirmation` | The PR description is an author claim and needs reviewer confirmation. | PR 설명은 작성자 주장이라 검토자 확인이 필요합니다. |
| `assessment.reason.deterministic_candidate_missing` | No deterministic assessment candidate was identified. | 결정적 평가 후보를 찾지 못했습니다. |
| `assessment.reason.semantic_observer_disabled` | Semantic assessment was not enabled for this analysis. | 이 분석에서는 의미 기반 평가가 켜져 있지 않았습니다. |
| `assessment.reason.semantic_observer_ineligible` | The objective was not eligible for semantic assessment. | 이 목표는 의미 기반 평가 대상이 아니었습니다. |
| `assessment.reason.semantic_observer_unavailable` | Semantic assessment was unavailable. | 의미 기반 평가를 쓸 수 없었습니다. |
| `assessment.reason.semantic_observer_timeout` | Semantic assessment did not finish in time. | 의미 기반 평가가 제한 시간 안에 끝나지 않았습니다. |
| `assessment.reason.semantic_proposal_invalid` | A semantic proposal could not be used safely. | 의미 기반 제안을 안전하게 쓸 수 없었습니다. |
| `assessment.reason.semantic_candidate_missing` | No semantic assessment candidate was identified. | 의미 기반 평가 후보를 찾지 못했습니다. |
| `assessment.reason.semantic_candidate_rejected` | A semantic assessment candidate could not be admitted safely. | 의미 기반 평가 후보를 안전하게 받아들일 수 없었습니다. |
| `assessment.reason.target_relation_unresolved` | The target-to-evidence relation remains unresolved. | 대상과 근거의 관계가 아직 해결되지 않았습니다. |

### requirement-presentation-v2.ts (31개)

| 코드 | 영어 | 한국어 |
|---|---|---|
| `requirement.outcome.absent` | No approved verification contract | 승인된 검증 계약 없음 |
| `requirement.outcome.invalid` | Verification contract invalid | 검증 계약이 유효하지 않음 |
| `requirement.outcome.authorClaimPartial` | PR claim — reviewer confirmation needed | PR 주장 — 검토자 확인 필요 |
| `requirement.outcome.supported` | Supported against approved contract | 승인된 계약 기준으로 뒷받침됨 |
| `requirement.outcome.mixed` | Mixed criterion results against approved contract | 승인된 계약 기준으로 기준별 결과가 섞임 |
| `requirement.outcome.notSupported` | Not supported against approved contract | 승인된 계약 기준으로 뒷받침되지 않음 |
| `requirement.outcome.authorClaimNotSupported` | Not supported against PR-description contract | PR 설명 계약 기준으로 뒷받침되지 않음 |
| `requirement.outcome.authorClaimNoOutcome` | No verified outcome against PR-description contract | PR 설명 계약 기준으로 검증된 결과 없음 |
| `requirement.outcome.noOutcome` | No verified outcome against approved contract | 승인된 계약 기준으로 검증된 결과 없음 |
| `requirement.basis.absent` | No approved verification contract defined the requirement outcome. | 요구사항 결과를 정한 승인된 검증 계약이 없습니다. |
| `requirement.basis.invalid` | The supplied verification contract could not be validated. | 제공된 검증 계약을 검증할 수 없었습니다. |
| `requirement.basis.authorClaimPartial` | This result uses a PR-description contract and requires reviewer confirmation. | 이 결과는 PR 설명 계약을 쓰므로 검토자 확인이 필요합니다. |
| `requirement.basis.authorClaimMissing` | All required criteria were violated, but the contract source remains an author claim. | 필수 기준이 모두 위반됐지만, 계약 출처는 여전히 작성자 주장입니다. |
| `requirement.basis.authorClaimUndecided` | The PR-description contract could not be decided from the available evidence. | 확보한 근거로는 PR 설명 계약을 판정할 수 없었습니다. |
| `requirement.basis.met` | All required criteria were satisfied by approved evidence. | 필수 기준이 모두 승인된 근거로 충족됐습니다. |
| `requirement.basis.partial` | At least one required criterion was satisfied and at least one was not satisfied. | 필수 기준 중 하나 이상은 충족됐고 하나 이상은 충족되지 않았습니다. |
| `requirement.basis.missing` | All required criteria were violated by the collected approved evidence. | 수집된 승인 근거 기준으로 필수 기준이 모두 위반됐습니다. |
| `requirement.basis.incomplete` | Required criterion evidence was incomplete or unavailable. | 필수 기준의 근거가 불완전하거나 확보되지 않았습니다. |
| `requirement.ordinary.outcomeFulfilled` | Fulfilled — explicit source requirement | 충족됨 — 명시된 출처 요구사항 |
| `requirement.ordinary.outcomeViolated` | Violated — explicit source requirement | 위반됨 — 명시된 출처 요구사항 |
| `requirement.ordinary.outcomeNotVerified` | Source requirement not verified | 출처 요구사항이 검증되지 않음 |
| `requirement.ordinary.basisUninterpreted` | The whole original obligation could not be translated into a supported deterministic criterion. | 원래 요구 전체를 지원되는 결정적 기준으로 옮길 수 없었습니다. |
| `requirement.ordinary.basisUnavailable` | The source criterion is explicit, but its exact-head evidence is unavailable. | 출처 기준은 명시돼 있지만, 정확한 헤드의 근거를 확보하지 못했습니다. |
| `requirement.ordinary.basisChecked` | A deterministic evaluator checked the whole explicit source obligation; this does not establish whole-PR completion. | 결정적 평가기가 명시된 출처 요구 전체를 확인했습니다. PR 전체가 완료됐다는 뜻은 아닙니다. |
| `requirement.visibility.omitted` | Evidence details are omitted from this portable summary. | 이 휴대용 요약에서는 근거 세부 내용을 생략했습니다. |
| `requirement.visibility.available` | Evidence references are available in this report. | 이 보고서에서 근거 참조를 볼 수 있습니다. |
| `requirement.visibility.notRecorded` | No evidence references are listed for this requirement. | 이 요구사항에 나열된 근거 참조가 없습니다. |
| `requirement.observation.met` | Supported | 뒷받침됨 |
| `requirement.observation.partial` | Some evidence linked | 일부 근거 연결됨 |
| `requirement.observation.missing` | Not supported | 뒷받침되지 않음 |
| `requirement.observation.unclear` | No verified evidence conclusion | 검증된 근거 결론 없음 |

### github-dashboard-view-model.ts (3개)

| 코드 | 영어 | 한국어 |
|---|---|---|
| `dashboard.evidenceState.found` | Evidence found | 근거 있음 |
| `dashboard.evidenceState.missing` | Evidence missing | 근거 없음 |
| `dashboard.evidenceState.unavailable` | Unavailable | 확보하지 못함 |

### pr-evidence-review.ts (27개)

| 코드 | 영어 | 한국어 |
|---|---|---|
| `review.next.reviewCollected` | Review the collected change and execution evidence. | 수집된 변경과 실행 근거를 검토하세요. |
| `review.next.linkUnconfirmed` | Link unconfirmed; inspect collected changes separately. | 연결이 확인되지 않았습니다. 수집된 변경을 따로 확인하세요. |
| `review.next.noRankedLocation` | No ranked first location; inspect collected evidence without a recommendation. | 먼저 볼 위치의 순위가 없습니다. 추천 없이 수집된 근거를 확인하세요. |
| `review.next.noGoal` | No review goal was identified; inspect the source and collected changes. | 검토 목표를 찾지 못했습니다. 출처와 수집된 변경을 확인하세요. |
| `review.next.goalUnavailable` | Goal interpretation unavailable; source and unranked collected changes remain available. | 목표 해석을 확보하지 못했습니다. 출처와 순위 없는 수집 변경은 그대로 볼 수 있습니다. |
| `review.execution.suitePassed` | Repository suite passed; individual test execution is not established. | 저장소 테스트 묶음이 통과했습니다. 개별 테스트 실행은 확인되지 않았습니다. |
| `review.execution.linkedCheckPassed` | A requirement-linked check passed; individual test execution is not established. | 요구사항에 연결된 검사가 통과했습니다. 개별 테스트 실행은 확인되지 않았습니다. |
| `review.execution.checkFailed` | A relevant check reported failure; inspect the recorded failure evidence. | 관련 검사가 실패를 보고했습니다. 기록된 실패 근거를 확인하세요. |
| `review.execution.collected` | Execution evidence was collected; it does not by itself establish individual test execution. | 실행 근거가 수집됐지만, 그것만으로 개별 테스트 실행이 확인되지는 않습니다. |
| `review.summary.recordedReference` | Recorded evidence reference. | 기록된 근거 참조입니다. |
| `review.authority.issue_source` | issue source | 이슈 출처 |
| `review.authority.pr_author_claim` | pr author claim | PR 작성자 주장 |
| `review.authority.provided_source` | provided source | 제공된 출처 |
| `review.authority.mixed_sources` | mixed sources | 여러 출처 |
| `review.source.linkedIssue` | Linked issue requirement source | 연결된 이슈의 요구사항 출처 |
| `review.source.authorClaim` | PR author objective / claim | PR 작성자의 목표 / 주장 |
| `review.source.issueAndAuthor` | Linked issue and PR author sources | 연결된 이슈와 PR 작성자 출처 |
| `review.source.providedAndAuthor` | Provided requirement and PR author sources | 제공된 요구사항과 PR 작성자 출처 |
| `review.source.mixed` | Mixed requirement sources | 여러 요구사항 출처 |
| `review.source.provided` | Provided requirement source | 제공된 요구사항 출처 |
| `review.basis.semanticRelation` | Existing semantic relation | 기존 의미 관계 |
| `review.basis.sourcePath` | Source path match | 소스 경로 일치 |
| `review.basis.sourceIdentifier` | Source identifier match | 소스 식별자 일치 |
| `review.why.goalWordsOccur` | Goal words or identifiers occur here; inspect the surrounding code. | 목표의 단어나 식별자가 여기에 나옵니다. 주변 코드를 확인하세요. |
| `review.uncertainty.noGoalTestLine` | No goal-specific test body line was established; inspect this candidate file at the analyzed commit. | 목표에 해당하는 테스트 본문 줄이 확인되지 않았습니다. 분석한 커밋에서 이 후보 파일을 확인하세요. |
| `review.retrieval.linkedOnly` | Inspection uses linked evidence at the analyzed commit; whole repository not searched. | 분석한 커밋의 연결된 근거만 봅니다. 저장소 전체는 검색하지 않았습니다. |
| `review.retrieval.freshnessUnavailable` | Current GitHub PR state was not reconfirmed; code links remain pinned to the analyzed commit. | 현재 GitHub PR 상태는 다시 확인하지 않았습니다. 코드 링크는 분석한 커밋에 고정돼 있습니다. |

## 변수가 있는 문장 (22개)

예시 값으로 채운 모습입니다.

| 코드 | 영어 | 한국어 |
|---|---|---|
| `verifier.summary.critical` | Critical evidence gap found. Coverage 27%. Test/build execution failed, so the PR is not proven ready. | 치명적 근거 공백이 있습니다. 근거 범위 27%. 테스트/빌드 실행이 실패해, PR이 준비됐다고 증명되지 않았습니다. |
| `verifier.summary.high` | High-priority verification needed. Coverage 34%. Requirement-level proof graph found missing targeted proof. | 우선 검증이 필요합니다. 근거 범위 34%. 요구사항 단위 증명 그래프에서 빠진 대상 증명을 찾았습니다. |
| `verifier.summary.weak` | Some evidence is weak. Coverage 15%. Some requirements are too vague or weakly evidenced. | 일부 근거가 약합니다. 근거 범위 15%. 일부 요구사항은 너무 모호하거나 근거가 약합니다. |
| `verifier.summary.aligned` | Evidence looks mostly aligned. Coverage 80%. | 근거가 대체로 맞물리는 것으로 보입니다. 근거 범위 80%. |
| `verifier.scope.riskPathNotMapped` | src/server/auth/sessionExpiry.ts is risk-sensitive and does not clearly map to the stated criteria. | «src/server/auth/sessionExpiry.ts»은(는) 위험 민감 파일이며 명시된 기준에 명확히 연결되지 않습니다. |
| `verifier.priority.humanInterpretationCount` | 1 requirement(s) need human interpretation before trusting the report. | 보고서를 신뢰하기 전에 요구사항 1개에 사람의 해석이 필요합니다. |
| `verifier.priority.proofGap` | Requirement proof gap: No targeted test-file evidence clearly maps to this requirement. | 요구사항 증명 공백: 이 요구사항에 명확히 연결되는 대상 테스트 파일 근거가 없습니다. |
| `verifier.note.reviewTogether` | Test evidence appears connected to this criterion. Review implementation, targeted test, and execution proof together before trusting this requirement. | 테스트 근거가 이 기준에 연결된 것으로 보입니다. 이 요구사항을 신뢰하기 전에 구현, 대상 테스트, 실행 증명을 함께 검토하세요. |
| `verifier.reprompt.addressRequirement` | Address requirement "Show an inline error for invalid email" and provide evidence for the implementation. | 요구사항 "«Show an inline error for invalid email»"을(를) 해결하고 구현 근거를 제공하세요. |
| `extractors.evidence.file` | modified src/features/auth/PasswordResetForm.tsx (+34/-8). Risk-sensitive path. Patch excerpt: + if (!isValidEmail(email)) setError('Enter a valid email address') | 수정됨 «src/features/auth/PasswordResetForm.tsx» (+34/-8). 위험 민감 경로. 패치 발췌: «+ if (!isValidEmail(email)) setError('Enter a valid email address')» |
| `extractors.evidence.log` | Status: failed. unit tests: FAIL InviteMemberForm.test.tsx | 상태: 실패. «unit tests»: «FAIL InviteMemberForm.test.tsx» |
| `extractors.evidence.check` | Status: passed. unit tests - Password reset tests passed | 상태: 통과. «unit tests» - «Password reset tests passed» |
| `tenant.requirement.label` | Requirement req_1 | 요구사항 «req_1» |
| `tenant.evidence.label` | Evidence ev_5 | 근거 «ev_5» |
| `assessment.observation.inventory` | Observed changed artifacts: 4; changed-file test path candidates (including deletions): 1. | 관찰된 변경 산출물: 4개. 변경 파일 중 테스트 경로 후보(삭제 포함): 1개. |
| `assessment.observation.proposed` | AI relevance proposals link 2 objective(s) across 3 relation(s); they are not verified connections. | AI 관련성 제안이 목표 2개를 관계 3개로 연결합니다. 검증된 연결은 아닙니다. |
| `assessment.count.item` | Supported: 2 | 뒷받침됨: 2 |
| `review.next.inspect` | Inspect src/features/auth/PasswordResetForm.tsx. | «src/features/auth/PasswordResetForm.tsx»을(를) 확인하세요. |
| `review.next.inspectWithWhy` | Inspect src/features/auth/PasswordResetForm.tsx. Goal words or identifiers occur here; inspect the surrounding code. | «src/features/auth/PasswordResetForm.tsx»을(를) 확인하세요. 목표의 단어나 식별자가 여기에 나옵니다. 주변 코드를 확인하세요. |
| `review.next.inspectPriority` | Inspect src/server/auth/permissions.ts: Risk-sensitive path changed; verify manually even if other evidence passes. | «src/server/auth/permissions.ts»을(를) 확인하세요: 위험 민감 경로가 바뀌었습니다. 다른 근거가 통과해도 직접 확인하세요. |
| `review.retrieval.search` | Search: changed diffs and 12 supplied exact-head snapshot chunks. Whole-repository search, embeddings and symbol resolution unavailable. Existing semantic links are candidates only. | 검색 범위: 변경 diff와 정확한 헤드 스냅숏 조각 12개. 저장소 전체 검색, 임베딩, 심볼 해석은 쓰지 않았습니다. 기존 의미 연결은 후보일 뿐입니다. |
| `review.basis.candidate` | Candidate: path + identifier | 후보: «path + identifier» |

## 코드 라벨 (97개)

저장된 값이 코드(예: `missing_targeted_test`)인 항목입니다.

### evidenceKind (types)

| 코드 | 영어 | 한국어 |
|---|---|---|
| `task` | task | 작업 |
| `pr_description` | pr_description | PR 설명 |
| `diff` | diff | diff |
| `changed_file` | changed_file | 변경 파일 |
| `check` | check | 검사 |
| `log` | log | 로그 |
| `test` | test | 테스트 |
| `artifact` | artifact | 산출물 |
| `inference` | inference | 추론 |

### gapKind (types)

| 코드 | 영어 | 한국어 |
|---|---|---|
| `missing_implementation` | missing implementation | 구현 근거 없음 |
| `missing_targeted_test` | missing targeted test | 대상 테스트 없음 |
| `missing_execution` | missing execution | 실행 근거 없음 |
| `failed_execution` | failed execution | 실행 실패 |
| `interaction_proof_missing` | interaction proof missing | 상호작용 증명 없음 |
| `ambiguous_requirement` | ambiguous requirement | 모호한 요구사항 |
| `self_reported_test_gap` | self reported test gap | 작성자가 밝힌 테스트 공백 |
| `evidence_unavailable` | evidence unavailable | 근거 확보 못함 |
| `forbidden_implementation_present` | forbidden implementation present | 금지된 구현 있음 |
| `visual_proof_missing` | visual proof missing | 시각 증명 없음 |

### fileStatus (extractors)

| 코드 | 영어 | 한국어 |
|---|---|---|
| `added` | added | 추가됨 |
| `modified` | modified | 수정됨 |
| `removed` | removed | 삭제됨 |
| `renamed` | renamed | 이름 바뀜 |
| `copied` | copied | 복사됨 |
| `changed` | changed | 변경됨 |
| `unchanged` | unchanged | 변경 없음 |

### checkStatus (extractors)

| 코드 | 영어 | 한국어 |
|---|---|---|
| `passed` | passed | 통과 |
| `failed` | failed | 실패 |
| `pending` | pending | 대기 중 |
| `unknown` | unknown | 수집 안 됨 |

### purposeLimitation (purpose-summary)

| 코드 | 영어 | 한국어 |
|---|---|---|
| `patch_hunk_partial` | patch_hunk_partial | 패치 구간 일부만 확보 |
| `diff_base_unconfirmed` | diff_base_unconfirmed | diff 기준 커밋 확인 안 됨 |
| `purpose_interpretation_unavailable` | purpose_interpretation_unavailable | 목적 해석 확보 못함 |
| `dual_locate_single` | dual_locate_single | 위치 찾기가 한 번만 실행됨 |
| `dual_evidence_budget` | dual_evidence_budget | 교차 확인 근거 한도 도달 |
| `dual_single_sample` | dual_single_sample | 교차 확인 표본이 하나뿐 |
| `dual_sample_refused` | dual_sample_refused | 교차 확인 표본 거부됨 |
| `assess_member_incomplete` | assess_member_incomplete | 일부 평가 항목 미완료 |
| `assess_fanout_unavailable` | assess_fanout_unavailable | 분할 평가 확보 못함 |
| `locate_cache_unavailable` | locate_cache_unavailable | 위치 찾기 캐시 확보 못함 |
| `localization_finish_implicit` | localization_finish_implicit | 위치 찾기가 명시적으로 끝나지 않음 |
| `localization_selection_partial` | localization_selection_partial | 위치 선택 일부만 완료 |
| `localization_partial` | localization_partial | 위치 찾기 일부만 완료 |
| `localization_invalid` | localization_invalid | 위치 찾기 결과가 유효하지 않음 |
| `localization_no_source_seeded` | localization_no_source_seeded | 위치 찾기 시작 소스 없음 |
| `localization_read_budget` | localization_read_budget | 위치 찾기 읽기 한도 도달 |
| `localization_source_budget` | localization_source_budget | 위치 찾기 소스 한도 도달 |
| `localization_packet_budget` | localization_packet_budget | 위치 찾기 묶음 한도 도달 |
| `localization_metadata_budget` | localization_metadata_budget | 위치 찾기 메타데이터 한도 도달 |
| `locator_inventory_budget` | locator_inventory_budget | 위치 목록 한도 도달 |
| `case_execution_not_verified` | case_execution_not_verified | 테스트 사례 실행 검증 안 됨 |
| `normalized_manifest_unavailable` | normalized_manifest_unavailable | 정규화된 변경 목록 확보 못함 |
| `patch_unavailable` | patch_unavailable | 패치 확보 못함 |
| `patch_index_budget` | patch_index_budget | 패치 색인 한도 도달 |
| `raw_patch_index_unavailable` | raw_patch_index_unavailable | 원본 패치 색인 확보 못함 |
| `source_unprocessed` | source_unprocessed | 처리하지 못한 출처 있음 |
| `source_ambiguous` | source_ambiguous | 출처가 모호함 |
| `search_supplied_no_hit` | search_supplied_no_hit | 제공된 검색에서 일치 없음 |
| `reassessment_budget` | reassessment_budget | 재평가 한도 도달 |
| `additional_evidence_uncollected` | additional_evidence_uncollected | 추가 근거 수집 안 됨 |
| `initial_batch_budget` | initial_batch_budget | 첫 묶음 한도 도달 |
| `checker_budget` | checker_budget | 확인 단계 한도 도달 |
| `checker_dispute` | checker_dispute | 확인 단계 이견 있음 |
| `read_rejected` | read_rejected | 읽기 요청 거부됨 |
| `source_unavailable` | source_unavailable | 출처 확보 못함 |
| `read_budget` | read_budget | 읽기 한도 도달 |
| `source_binding_unavailable` | source_binding_unavailable | 출처 연결 확인 못함 |
| `source_budget` | source_budget | 출처 한도 도달 |
| `interval_unavailable` | interval_unavailable | 줄 범위 확보 못함 |
| `artifact_budget` | artifact_budget | 산출물 한도 도달 |
| `source_read_failed` | source_read_failed | 출처 읽기 실패 |
| `limitation_overflow` | limitation_overflow | 한계 항목이 많아 일부 생략 |

### purposeState (purpose-summary)

| 코드 | 영어 | 한국어 |
|---|---|---|
| `complete` | complete | 완료 |
| `limited` | limited | 제한됨 |
| `unavailable` | unavailable | 확보하지 못함 |

### purposeImplementation (purpose-summary)

| 코드 | 영어 | 한국어 |
|---|---|---|
| `supports` | supports | 뒷받침 |
| `contradicts` | contradicts | 충돌 |
| `unknown` | unknown | 확인 안 됨 |

### purposeTestRelation (purpose-summary)

| 코드 | 영어 | 한국어 |
|---|---|---|
| `relevant` | relevant | 관련 있음 |
| `inadequate` | inadequate | 불충분 |
| `unknown` | unknown | 확인 안 됨 |
| `not_required` | not_required | 필요 없음 |

### purposeAchievement (purpose-summary)

| 코드 | 영어 | 한국어 |
|---|---|---|
| `fulfilled` | fulfilled | 충족 |
| `partial` | partial | 일부 충족 |
| `unclear` | unclear | 불분명 |
| `not_fulfilled` | not_fulfilled | 충족 안 됨 |

### purposeAssurance (purpose-summary)

| 코드 | 영어 | 한국어 |
|---|---|---|
| `deterministic_checked` | deterministic_checked | 결정적으로 확인됨 |
| `evidence_assessed` | evidence_assessed | 근거로 평가됨 |
| `insufficient` | insufficient | 근거 부족 |

### purposeAuthority (purpose-summary)

| 코드 | 영어 | 한국어 |
|---|---|---|
| `authoritative` | authoritative | 권위 있는 출처 |
| `author_claim` | author_claim | 작성자 주장 |

### purposeExecution (purpose-summary)

| 코드 | 영어 | 한국어 |
|---|---|---|
| `checked_pass` | checked_pass | 확인된 통과 |
| `checked_fail` | checked_fail | 확인된 실패 |
| `reported_pass` | reported_pass | 보고된 통과 |
| `reported_fail` | reported_fail | 보고된 실패 |
| `not_observed` | not_observed | 관찰되지 않음 |
| `not_required` | not_required | 필요 없음 |
## 표 밖에 남는 영어 (의도된 것)

| 항목 | 이유 |
|---|---|
| 에이전트 재요청 프롬프트 본문 | 코딩 에이전트에 그대로 복사되는 글이라 원문 유지 (첫 줄 요약만 번역) |
| PR 제목·본문 인용, 패치·로그 발췌, 경로, id, 검사 이름 | 인용·식별자라 번역하지 않음 (`translate="no"`, `lang="en"`) |
| 문서·정적 검사 요약(general-pr-documentation/static) | 추가분에서 코드표로 옮김 (아래 "추가분") |
| 예전 형식 요구사항 카드 문구(dashboard-requirement-view-model) | 예전 보고서는 영어로 판정돼 한국어 화면에 오지 않음. 오더라도 원문 + 맨 아래 한 줄 |
| JSON 내보내기 | 구조화 데이터라 그대로 보존 (영어 키·값 유지) |
| GitHub PR 자동 댓글 | 이번 대상 밖 — 영어 그대로 |

누락 검출 테스트(`report-copy-leaks.test.tsx`): 한국어 저장 보고서 3개 × 데모 시나리오 전부를 렌더링해 영어 문장을 셉니다. 변경 전 185개(`report-copy-leaks-baseline.txt`) → 변경 후 0개.

## 추가분 (2026-12-20)

위 표의 한국어는 확정본이라 바꾸지 않았고, 아래 문구만 새로 넣었습니다. 용어집과 근거 강도 규칙을 그대로 적용했습니다.

### 문서·정적 검사 요약 (변수가 있는 문장 2개)

원본: `src/lib/report-copy-codes.ts`. 표시 함수(`presentOrdinaryDocumentationSummary`, `presentOrdinaryStaticSummary`)는 스크립트가 직접 불러오는 파일이라 그대로 두고, 그 영어 문장을 화면·내보내기에서 정확히 같을 때만 이 코드로 찾습니다. 영어 출력은 예전과 바이트 동일합니다. 예시 값으로 채운 모습입니다.

| 코드 | 영어 | 한국어 |
|---|---|---|
| `documentation.predicate` | pr body source item 1 (req_1): literal present. Literal-presence predicate only; not whole-goal or PR verification; author claim needs reviewer confirmation. | PR 본문 출처 항목 1 (req_1): 리터럴이 있음. 리터럴이 있는지만 보는 조건입니다. 목표 전체나 PR 검증이 아닙니다. 작성자 주장이므로 검토자 확인이 필요합니다. |
| `static.predicate` | linked issue source item 2: direct union membership — artifact checks: 1 present, 0 absent, 1 unavailable; source interpretation needs reviewer confirmation; changed-files-only lookup (incomplete); not whole-goal or PR verification. | 연결된 이슈 출처 항목 2: 유니온 직접 포함 여부 — 아티팩트 확인: 있음 1, 없음 0, 확보하지 못함 1. 출처 해석은 검토자 확인이 필요합니다. 변경 파일만 조회했습니다 (조회 불완전). 목표 전체나 PR 검증이 아닙니다. |

### 내보내기 문구 (161개)

원본: `src/lib/report-export-copy.ts`. Markdown 복사·다운로드, 선택한 보고서 복사, Slack 메시지의 제목·라벨·빈 상태 문구입니다. 코드로만 찾고 영어로 역매핑하지 않습니다. 보고서 문장(요약, 공백, 위험 등)은 위 코드표에서 가져옵니다.

- 영어 보고서의 출력은 예전과 바이트 동일합니다(`report-export-en-hashes.json`의 해시 160개로 검사).
- 에이전트 재요청 프롬프트 본문은 원문 그대로 둡니다.
- 한국어 출력에 표에 없는 영어가 남으면 맨 끝에 "일부 문장은 원문(영어)으로 표시돼요." 한 줄이 붙습니다.

| 코드 | 영어 | 한국어 |
|---|---|---|
| `title.report` | DiffEvidence Evidence Report | DiffEvidence 근거 보고서 |
| `title.reportLower` | DiffEvidence evidence report | DiffEvidence 근거 보고서 |
| `title.repositoryReports` | DiffEvidence repository evidence reports | DiffEvidence 저장소 근거 보고서 |
| `heading.summary` | Summary | 요약 |
| `heading.ordinaryAssessment` | Ordinary PR Evidence Assessment | 일반 PR 근거 평가 |
| `heading.documentationPredicate` | Documentation predicate evidence | 문서 조건 근거 |
| `heading.staticPredicate` | Static predicate evidence | 정적 조건 근거 |
| `heading.requirementCoverage` | Requirement Coverage | 요구사항 근거 범위 |
| `heading.requirements` | Requirements | 요구사항 |
| `heading.proofGraph` | Requirement Proof Graph | 요구사항 증명 그래프 |
| `heading.topRisks` | Top Risks | 주요 위험 |
| `heading.scope` | Scope | 범위 |
| `heading.testing` | Testing | 테스트 |
| `heading.executionEvidence` | Execution Evidence | 실행 근거 |
| `heading.verificationPriority` | Verification Priority | 검증 우선순위 |
| `heading.reprompt` | Re-prompt | 재요청 프롬프트 |
| `heading.evidenceIndex` | Evidence Index | 근거 목록 |
| `heading.limitations` | Limitations | 한계 |
| `heading.evidenceLimits` | Evidence Limits | 근거 한계 |
| `heading.prReview` | PR-to-Evidence Review | PR 근거 검토 |
| `heading.collectedChangesTitle` | Collected Changes | 수집된 변경 |
| `heading.collectedChanges` | Collected changes | 수집된 변경 |
| `heading.otherChanges` | Other collected changes | 그 밖의 수집된 변경 |
| `heading.checks` | Checks | 검사 |
| `heading.inspectFirst` | Inspect first | 먼저 확인 |
| `heading.moreContext` | More context (possible links) | 추가 맥락 (연결 가능성) |
| `heading.tests` | Tests | 테스트 |
| `heading.execution` | Execution | 실행 |
| `heading.evidenceDetails` | Evidence details | 근거 세부 내용 |
| `field.priority` | Priority | 우선순위 |
| `field.evidenceCoverage` | Evidence coverage | 근거 범위 |
| `field.confidence` | Confidence | 신뢰도 |
| `field.policy` | Policy | 정책 |
| `field.outcomePolicy` | Outcome policy | 결과 정책 |
| `field.contractGuidance` | Contract guidance | 계약 안내 |
| `field.observedEvidence` | Observed evidence | 관찰된 근거 |
| `field.result` | Result | 결과 |
| `field.source` | Source | 출처 |
| `field.outcomeBasis` | Outcome basis | 결과 근거 |
| `field.evidenceNote` | Evidence note | 근거 메모 |
| `field.gaps` | Gaps | 공백 |
| `field.evidence` | Evidence | 근거 |
| `field.provenance` | Provenance | 출처 기록 |
| `field.firstFiles` | First files | 먼저 볼 파일 |
| `field.gapSignals` | Gap signals | 공백 신호 |
| `field.failureLocations` | Failure locations | 실패 위치 |
| `field.testBuild` | Test/Build | 테스트/빌드 |
| `field.testBuildLower` | Test/build | 테스트/빌드 |
| `field.sourceOffsets` | Source offsets | 출처 위치 |
| `field.nextToInspect` | Next to inspect | 다음에 볼 곳 |
| `field.repository` | Repository | 저장소 |
| `field.headSha` | Head SHA | 헤드 SHA |
| `field.head` | Head | 헤드 |
| `field.analyzed` | Analyzed | 분석 |
| `field.evidenceCaptured` | Evidence captured | 근거 수집 |
| `field.state` | State | 상태 |
| `field.analysisContext` | Analysis context | 분석 맥락 |
| `field.reports` | Reports | 보고서 |
| `field.scope` | Scope | 범위 |
| `field.evidenceVisibility` | Evidence visibility | 근거 표시 |
| `field.evidenceIds` | Evidence IDs | 근거 ID |
| `field.requirementId` | Requirement ID | 요구사항 ID |
| `field.locations` | Locations | 위치 |
| `field.requirementOutcome` | Requirement outcome | 요구사항 결과 |
| `field.requirementSource` | Requirement source | 요구사항 출처 |
| `field.sourceAuthority` | Source authority | 출처 권위 |
| `field.evidenceShows` | What the evidence shows | 근거가 보여 주는 것 |
| `field.keyGap` | Key gap | 핵심 공백 |
| `field.next` | Next | 다음 |
| `field.code` | Code | 코드 |
| `field.tests` | Tests | 테스트 |
| `field.execution` | Execution | 실행 |
| `field.coverage` | Coverage | 근거 범위 |
| `field.missingTests` | Missing tests | 테스트 근거 없는 파일 |
| `field.requirementOutcomes` | Requirement outcomes | 요구사항 결과 |
| `field.topRisks` | Top risks | 주요 위험 |
| `field.reviewPriority` | Review priority | 검토 우선순위 |
| `field.evidenceCoverageHeading` | Evidence coverage | 근거 범위 |
| `key.source` | source | 출처 |
| `key.locator` | locator | 위치 |
| `key.confidence` | confidence | 신뢰도 |
| `key.text` | text | 내용 |
| `policy.enhancedPlanning` | Enhanced planning policy | 강화된 계획 정책 |
| `policy.sourceDerived` | Source-derived requirement criteria | 출처에서 도출한 요구사항 기준 |
| `policy.strictContract` | Strict verification contract | 엄격한 검증 계약 |
| `outcome.ordinary` | Each result covers only its original explicit requirement. Unsupported obligations remain unavailable; no whole-PR completion is inferred. | 각 결과는 원래 명시된 요구사항만 다룹니다. 뒷받침되지 않은 의무는 확보하지 못한 상태로 남고, PR 전체의 완료는 추론하지 않습니다. |
| `outcome.absent` | No approved verification contract; observed evidence does not establish the requirement outcome. | 승인된 검증 계약이 없습니다. 관찰된 근거로는 요구사항 결과가 확인되지 않습니다. |
| `outcome.invalid` | The supplied verification contract was invalid; observed evidence does not establish the requirement outcome. | 제공된 검증 계약이 유효하지 않았습니다. 관찰된 근거로는 요구사항 결과가 확인되지 않습니다. |
| `outcome.authorClaim` | PR-description contract; reviewer confirmation is required for the requirement outcome. | PR 설명에 적힌 계약입니다. 요구사항 결과에는 검토자 확인이 필요합니다. |
| `outcome.authoritative` | Requirement outcomes are evaluated against an approved verification contract. | 요구사항 결과는 승인된 검증 계약에 비추어 평가합니다. |
| `guidance.contractMissing` | Approved verification contract is missing. | 승인된 검증 계약이 없습니다. |
| `guidance.contractInvalid` | Verification contract could not be validated. | 검증 계약을 검증할 수 없었습니다. |
| `contract.observedListed` | implementation, targeted tests, and execution are listed below. | 구현, 대상 테스트, 실행 근거는 아래에 있습니다. |
| `empty.noScopeCluster` | No out-of-scope file cluster found from available evidence. | 확보한 근거에서는 범위를 벗어난 파일 묶음을 찾지 못했습니다. |
| `empty.noChecks` | No check results collected. | 수집된 검사 결과가 없습니다. |
| `empty.noExecution` | No test/build check or log evidence was available. | 테스트/빌드 검사나 로그 근거를 확보하지 못했습니다. |
| `empty.noLimitations` | No major data limitations detected. | 주요 데이터 한계가 감지되지 않았습니다. |
| `empty.noPriority` | No priority files detected. | 우선순위 파일이 감지되지 않았습니다. |
| `empty.noChanges` | No changed-file, test, or execution evidence was collected. | 변경 파일, 테스트, 실행 근거가 수집되지 않았습니다. |
| `empty.noRequirement` | No explicit requirement or PR objective was found. | 명시된 요구사항이나 PR 목표를 찾지 못했습니다. |
| `empty.noRisks` | No major risks detected. | 주요 위험이 감지되지 않았습니다. |
| `empty.noTestBuildResult` | No result collected | 수집된 결과 없음 |
| `empty.missingEvidenceItem` | missing evidence item | 근거 항목 없음 |
| `empty.locationNotRecorded` | location not recorded | 위치 기록 없음 |
| `value.unavailable` | Unavailable | 확보하지 못함 |
| `value.omitted` | Omitted from portable summary | 이동용 요약에서 뺌 |
| `value.currentSavedReports` | Current saved reports | 현재 저장된 보고서 |
| `value.redactedSource` | redacted source | 원문 가림 |
| `value.more` | +{n} more | 외 {n}개 |
| `line.savedSummaryOnly` | Only the saved summary is available. Detailed observations and source quotations were not retained. | 저장된 요약만 있습니다. 자세한 관찰과 원문 인용은 보관되지 않았습니다. |
| `line.evidenceOnly` | Evidence only · human review required. | 근거만 제공 · 사람의 검토가 필요합니다. |
| `line.portableVisibility` | Evidence details are omitted from this portable summary. | 이 이동용 요약에서는 근거 세부 내용을 뺐습니다. |
| `line.slackSummaryOnly` | Summary-only notification. Raw evidence, logs, claims, and re-prompt text are omitted. | 요약만 보내는 알림입니다. 원본 근거, 로그, 주장, 재요청 프롬프트는 뺐습니다. |
| `line.evidenceCheck` | evidence check | 근거 점검 |
| `link.openEvidence` | Open evidence | 근거 열기 |
| `link.openSummaryReport` | Open summary report | 요약 보고서 열기 |
| `link.open` | Open {label} | {label} 열기 |
| `graph.withImplementation` | Requirements with implementation evidence | 구현 근거가 있는 요구사항 |
| `graph.withTargetedTests` | Requirements with targeted test evidence | 대상 테스트 근거가 있는 요구사항 |
| `graph.withExecution` | Requirements with execution evidence | 실행 근거가 있는 요구사항 |
| `graph.gaps` | Requirement proof gaps | 요구사항 증명 공백 |
| `graph.classes` | Evidence classes | 근거 종류 |
| `graph.implementation` | implementation | 구현 |
| `graph.targetedTests` | targeted tests | 대상 테스트 |
| `graph.execution` | execution | 실행 |
| `testing.missingFor` | Missing test evidence for | 테스트 근거 없는 파일 |
| `word.requirement` | Requirement | 요구사항 |
| `word.line` | Line | 줄 |
| `relation.candidate` | Candidate link | 후보 연결 |
| `relation.verified` | Verified relation | 검증된 관계 |
| `relation.observed` | Observed evidence | 관찰된 근거 |
| `relation.collected` | Collected change | 수집된 변경 |
| `itemKind.code` | CODE | 코드 |
| `itemKind.test` | TEST | 테스트 |
| `itemKind.execution` | EXECUTION | 실행 |
| `facet.condition` | condition | 조건 |
| `facet.exception` | exception | 예외 |
| `facet.reproduction` | reproduction | 재현 |
| `facet.acceptance` | acceptance | 인수 기준 |
| `facet.artifact_hint` | artifact_hint | 아티팩트 힌트 |
| `analysis.linked_issue` | Linked Issue | 연결된 이슈 |
| `analysis.unlinked_pr` | PR objectives | PR 목표 |
| `analysis.provided_requirement` | Provided requirement | 제공된 요구사항 |
| `freshness.CURRENT` | CURRENT | 현재 |
| `freshness.REFRESHING` | REFRESHING | 새로 고치는 중 |
| `freshness.REFRESH FAILED` | REFRESH FAILED | 새로 고침 실패 |
| `freshness.SUPERSEDED` | SUPERSEDED | 새 보고서로 대체됨 |
| `freshness.STALE` | STALE | 오래됨 |
| `freshness.SAVED` | SAVED | 저장됨 |
| `priority.blocker` | BLOCKER | 치명적 근거 공백 |
| `priority.high` | HIGH | 높음 |
| `priority.medium` | MEDIUM | 보통 |
| `priority.low` | LOW | 낮음 |
| `severity.blocker` | blocker | 치명적 |
| `severity.high` | high | 높음 |
| `severity.medium` | medium | 보통 |
| `severity.low` | low | 낮음 |
| `status.PASSED` | PASSED | 통과 |
| `status.FAILED` | FAILED | 실패 |
| `status.PENDING` | PENDING | 대기 중 |
| `status.UNKNOWN` | UNKNOWN | 수집 안 됨 |
