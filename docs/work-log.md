# Work log

## 2026-09-15 — displayed-source fix and first-inspection evaluation

- Scope: fix PR-to-Evidence source presentation and extend the existing offline evaluator. Allowed product change was limited to `pr-evidence-review` projection and dashboard parity; classifiers, prompts, authority/status contracts, card visibility, input text and prior `evaluation.json` remained frozen. No provider/network/paid call, comment, dependency, commit, push or deployment.
- Root cause/fix: card source previously came from the advisory assessment's separately selected source, so a PR-title selection could relabel displayed canonical Issue requirements as PR-author claims. Source now derives from each displayed requirement's `sourceAuthority` plus report `analysisContext`; mixed labels distinguish linked-Issue+PR, provided+PR and unknown mixed provenance without authority promotion. Full and signed saved-dashboard paths share the rule.
- Source checks: the prior synthetic Issue source mismatch is fixed; runner status and product expectations are now independently 3/3 and 18/18. Issue, PR-author, provided, missing, three mixed contexts and tenant save/hydrate are covered. Product classification and card exposure are unchanged.
- Reference/scorer: added a supervisor AI-reviewed provisional 10-case reference fixed before ranked output inspection. It is not human gold/holdout. The strict scorer separates hit@1, precision when presented, coverage and missing output; rejects unknown/duplicate/oracle-bearing inputs; ignores hidden global recommendations in objective mode; and verifies generation is invariant to changed oracle/expected metadata.
- Result: baseline first-changed-file, current as-is and current source-adapted each scored hit@1 9/10, precision 9/10 and coverage 10/10. Pylint was the sole miss. Source-label coverage remained 0/10 in both profiles, so accuracy when presented is null (0 denominator), not 0%; all cases remained change summaries with 0 cards/targets despite 26 strict requirements. File coverage is not objective accuracy.
- Evidence: `docs/verification/2026-09-15-pr-evidence-review/evaluation-source-and-first-inspection.json` (SHA-256 `d9b54333593ab3537d77adc8db2cb92e2674db7294e1ff543dc8ad5a84a5bdef`) and `source-and-first-inspection-summary.md`; reference SHA-256 `33f9671de044f467ed41ad0d38a4ccc06983ef5f44f35359d24e267b24089fb2`. Rejecting fetch guard observed 0 external calls.

## 2026-09-15 — PR-to-Evidence Review offline evaluation

- Authorized: add and run a bounded offline evaluation for the existing PR-to-Evidence Review. Evaluation/test files, synthetic fixtures, result artifacts, and this log only; product code frozen. No provider, network, paid call, real comment, dependency, commit, push, or deployment.
- Profiles: the committed 10-case diverse fixture was evaluated byte-for-byte as-is, then separately with only `taskSource: "issue"` added based on the recorded source. No issue text, patch, URL, revision, CI evidence, or per-case content was rewritten. The SWE-bench oracle was not provided to report generation or scoring and is not relevance gold.
- Path: every case used the actual advisory no-provider pipeline, generated-private-full validation, PR-to-Evidence projection, and full ReportView SSR. Synthetic cases additionally verified Issue/PR-author/missing-objective behavior, exact head/base/rename links, signed tenant save/hydrate, failed CI/collection limits, portable-summary privacy, and source/link expectations.
- Result: both 10-case profiles completed and displayed all 33 input changed files, with no unbacked execution items or passing-execution language without passing evidence. Both generated 26 strict report requirements but 0 observation-bundle objectives, 0 assessment targets, 0 objective cards and 0 direct code links. As-is selected change summary from ambiguous source plus `no_assessable_claims`; source adaptation made the source linked-Issue but still selected change summary from `no_assessable_claims`. Structural file coverage is not objective linking or semantic correctness.
- Synthetic result: the runner passed; separately, 3/3 product scenarios completed and 17/18 product expectations matched. The one recorded product failure is a modal-free Issue fixture projecting the PR-title author claim instead of linked-Issue authority. Six exact projection links survived storage/hydration; missing-objective UI kept failed CI and the real collection limit without a purpose-only warning.
- Performance: Apple M1/Node v22.22.0, one warm-up plus 30 measured samples/profile. Pipeline+validation p50/p95 was 40.82/103.00 ms as-is and 42.45/108.24 ms source-adapted; projection+SSR was 19.28/26.92 ms and 20.20/28.97 ms. Zero measured failures; invalid samples are tested as excluded/countable rather than 0 ms.
- Evidence: `docs/verification/2026-09-15-pr-evidence-review/evaluation.json` and `summary.md`; fixture hash matched its manifest; rejecting fetch guard observed 0 external calls. Semantic relevance, human review time, and real link arrival remain `not_evaluated`/null.

## 2026-09-15 — PR-to-Evidence Review implementation

- Authorized: user approved PR-first review flow and active Astra supervision of existing Sol/high in this worktree. Issue requirements and PR-author objectives remain distinct. Missing description needs only a change summary, not an unknown-purpose badge or missing-description warning. No automatic satisfaction claim.
- Implementation plan: (1) reuse existing report/evidence inputs for a client-safe review projection; (2) integrate direct ReportView and authenticated saved-PR dashboard with code/test/execution/next-inspection sections; (3) open code through GitHub exact-commit links, with no new raw-code storage/proxy; (4) verify actual report producers, summary privacy, source/path/revision validation, and the three input modes. Preserve strict report semantics and prior experiments.
- Allowed area: report review presentation/view-models, relevant safe source-location plumbing only if required, adjacent tests, this log. No classifier experimentation, new dependencies/services, model API calls, commit/push/deployment, or permission changes. All code edits by Sol; supervisor performs read-only review and avoids duplicate checks.
- Completion evidence: issue/PR-author/change-summary flows rendered; related evidence opens only safe revision-bound code locations; test presence and check success never imply exact test execution; summary-only exposure unchanged. Sol runs focused Vitest, typecheck, build if UI integration warrants, and diff check. Live GitHub/user-time benefit remains unmeasured unless separately demonstrated.
- Projection checkpoint: RED first failed because `pr-evidence-review` did not exist; GREEN passed 7 projection cases after correcting two supervision findings: a linked issue is a source, not maintainer approval, and collected/matching evidence is observed rather than a verified relation. Only bounded deterministic receipts can mark an individual link verified.
- Status: implementation complete in the approved worktree. Ordinary full reports and authenticated saved-PR details now use PR-to-Evidence Review (source, code, tests, execution, next inspection); strict typed-contract companion and summary/share presentation remain unchanged. No assessable objective produces a neutral collected-change view without the task/description warning, re-prompt, or automatic coverage panel; actual failed CI remains visible.
- Code navigation: new reports derive a bounded `codeLocation` only from canonical changed-file status/source revisions, preserve it through signed tenant projection/hydration, and exclude it from portable summaries. Added/modified/renamed files use exact head; removed files use exact base; the first valid patch hunk yields a clearly labelled first-changed-line link. Missing, unsafe, mismatched, cross-repository, credentialed, or non-exact inputs never produce a link.
- Verification: focused production/projection/persistence/render checks passed (226 tests); `/api/analyze` passed 31 tests after rejecting non-exact fixture revisions instead of storing them; dashboard/auth/export/privacy regressions passed 52 tests. `pnpm typecheck`, final `pnpm build` (56 pages), and `git diff --check` exited 0. No model/API call, dependency, raw-code persistence, commit, push, or deployment occurred.
- Final UI review: the empty-objective flow keeps the existing GitHub Post Comment panel and now uses one shared `reportToGitHubComment` change-summary branch for both preview and server-side posting. That branch shows collected changes, review priorities, execution failures and actual collection limits while omitting purpose/contract absence, synthetic requirement coverage/proof-gap messaging and the purpose-dependent re-prompt; it does not mutate the report or expose new raw/code-location fields. Formatter, mocked outbound-route and full-render regressions passed 35 tests; final typecheck and diff-check remained clean. No comment was posted.

## 2026-09-15 — objective/claim separation: first offline implementation package

- Authorized outcome: implement the first research milestone through existing 구현솔: a runnable, shadow-only objective/claim comparison with a versioned, annotation-ready evaluation contract. This package prepares honest evaluation; it does not supply human judgments or establish semantic performance. Reuse the existing recovery worktree and TypeScript/Vitest tooling.
- Allowed files: new `scripts/requirement-role-experiment-objectives*.ts` and `scripts/run-requirement-role-experiment-objectives.mjs`; minimal reusable-helper exports in `scripts/requirement-role-experiment.ts` and test registration in `scripts/requirement-role-experiment-vitest.config.ts`; new sanitized offline artifacts under `docs/verification/2026-09-15-objective-contract/`; this entry. Existing production source, V0–V4 definitions/outputs, live transport, old labels/corpora/results and research report stay unchanged. Do not duplicate the parser, redactor or batch planner.
- [x] Contract first: version/hash the input, rubric, fixed source-unit boundaries, label provenance and denominator/matching policy. Separate objective presence (`yes`/`no`/`unresolved`) from the existing semantic role; a current-PR explicit target can coexist with an implementation claim. Target presence does not imply an executable criterion or proof. Keep source ID/hash/ranges and authority immutable; reject unknown, duplicate, missing, stale or cross-source decisions. No source-authority decisions in model output.
- [x] Annotation round-trip: export/import a source-bound review template with two independent annotator slots, disagreement/unresolved state, optional human-specified subspans and PR-local goal identity links. Export empty judgments; do not seed them from existing AI labels/results or claim the slots verify human identity. Validate references and conditional-context links. No automatic semantic segmentation, paraphrase generation, deduplication or human adjudication in this milestone; do not treat every implementation claim as a target.
- [x] Runnable comparison: add a separately named experiment/CLI using the V0 source selection, structural units, batching, model profile and no-extra-context input policy for both arms. The new prompt/schema/validator permits the independent target axis; schema/semantic differences are recorded. Reuse injected-provider/offline patterns; no network adapter, credentials, live flag, additional context or retry. Default execution makes zero model calls. Preserve per-unit decided/abstained/unreviewed/invalid accounting and privacy limits. New outputs must be no-clobber and contain safe references/metadata, not raw provider text.
- [x] Honest scoring: use the same explicit unit labels and denominators for both arms; legacy `objective_candidate` is its candidate output, not a retrospective reconstruction of missing target judgments. Require compatible, explicitly supplied adjudicated labels to calculate semantic metrics; otherwise return `not_evaluated`/null with counts and reasons, never zero or 100% accuracy. Compute fixed-unit target confusion/counts and per-PR summaries, separating unresolved and unreviewed cases. Goal-level semantic recall, subspan fidelity, 11-role F1 and generalization remain unavailable unless their required labels/matches actually exist; character overlap is not semantic correctness. Keep duplicate source occurrences distinct from declared goal identities without double-credit claims.
- Acceptance: RED→GREEN tests on independent synthetic fixtures exercise goal+claim coexistence, target absence/unresolved, unchanged authority, source-binding rejection, annotation export/import/hash mismatch, missing-label no-score behavior, empty denominators, pending/ambiguous/unreviewed accounting, and actual CLI no-clobber/offline behavior. Fixture-provider tests validate plumbing/contracts, not the prompt's linguistic accuracy. Verify baseline V0–V4 outputs remain equivalent on controlled inputs; preserve existing evidence hashes. Run the dedicated role-experiment Vitest config (including new tests), `pnpm typecheck`, and `git diff --check`; no duplicate full product suite or build.
- Stop/escalate: if reusable preparation cannot be exposed without changing baseline behavior, if genuine human interpretation is needed, or if scope needs production code, new dependency, semantic matching policy or paid execution. No commits, push, deployment, new tasks/subagents or permission changes. Defer automatic proposition splitting, broader selection/context, heldout collection and live comparison until the relevant evidence/authority exists.
- Status: first offline package complete. Added the independent target/role contract, strict source-bound review import/export, injected-provider comparison runner, offline no-clobber CLI and sanitized artifacts under `docs/verification/2026-09-15-objective-contract/`; no production caller, network adapter, key access, paid call, dependency, commit or deployment.
- RED/GREEN evidence: tests first failed on the absent objective module and CLI, then on label-hash omissions; the implementation made all new contract/runner/CLI cases pass. The final dedicated config passed 161 tests with two intentional skips; `pnpm typecheck` and `git diff --check` exited 0.
- Offline evidence: four fixed cases produced 34 registry units and the same 23 V0-selected units as the frozen live result. Both arms planned four calls, actual calls/retries were 0/0, all exported judgments remain empty, and scoring is explicitly `not_evaluated` (`adjudicated_labels_not_supplied`, denominator 0). No source text or raw provider output is persisted.
- Integrity: contract `4a35ffcd44a49aae0566ec882e2af5ca43d5854244da0bdbb95be686404ffac7`; review-template contract hash `fad05aacc6849ecace2163cce79f65869ef8999c7d74a509e2ea997a77eb8e30`; offline result/review file SHA-256 `0cd4db569c768c1f00e3a7917efb7c373f062f5843d80f1b7c8dc47389e8ff2d` / `145f2ab0b6e85b333bafa9c845c2601077c15008ced2991e2e4c05b1e6bfd072`. The four previously frozen pilot artifacts still match their recorded hashes. Human labels and semantic performance remain deliberately unavailable.

## 2026-09-14 — research on product-aligned remedies without case overfitting

- Request/scope: research remedies for the diagnosed causes; no product, prompt, label, scorer, frozen-result or runtime-model change, new PR collection, paid model call or implementation dispatch.
- Clarification superseding the older pending question: an explicit author-intended PR outcome remains a candidate even in implementation-shaped prose; author authority and implementation proof remain separate. This does not promote every implementation report into a target or resolve every semantic label.
- Result: `docs/verification/2026-09-14-role-pilot/research-solutions.md` covers ten causes, thirteen primary research/official sources, representation/annotation/identity/coverage/scope/sampling/variation/evidence/utility remedies, behavior tests, a minimal staged comparison and adoption/stop conditions. Research findings, local observations and unimplemented design proposals are separated; no generalization or improvement claim.
- Verification: all five local evidence-link targets exist; six inspected input/result/code hashes match before and after writing the research artifact. Existing machine-label scores and product behavior are preserved. Research is complete; no implementation or further evaluation has started.

## 2026-09-14 — evaluation-criteria diagnosis; human decision pending

- Authorized: inspect the existing four-PR comparison and clarify evaluation criteria before more code/model tuning. No production, prompt, source-label or frozen-result changes; no paid calls or new PR collection. Supervisor reviewed all four original title/body inputs, 27 machine labels and 34 registry units against the five output ledgers. This is post-result AI review, not blind human adjudication or a new gold set.
- Deterministic finding: the original pilot has only four positive label spans (138 non-whitespace UTF-16 characters). FastAPI #16205 repeats the same positive text in title and body, so these are three distinct positive texts across three PRs, not four independent requirements. Neither the 100% preservation figure nor one pilot run establishes generalization.
- Label-version conflict: Django #21900 title `label-1` is ambiguous in `public-60/corpus.json`, but requirement in the already-existing `public-60-bc/reviewed-corpus.json`. Every live arm called it `implementation_claim`. Independently recomputing only preservation with that prior reviewed corpus gives 138/193 = 71.50% for every arm, rather than 138/138 = 100%. Original scores remain unchanged; this is diagnostic sensitivity to a previously available AI-reviewed label version, not human accuracy or a new preferred score.
- Granularity mismatch: Flask #5917 body `gpsp_2_1` covers offsets [0,207), joining original ambiguous `label-2` [0,73) with historical non-requirement `label-3` [74,207). The one-role-per-paragraph output cannot simultaneously reproduce both original sentence labels. Diagnose unit boundary and role ambiguity separately from model error; do not improve the score by silently merging labels or splitting only known failures.
- Scope-confusion examples for human review: Django #21900 `gpsp_2_15` (target branch), `_16` (commit-message format), `_17` (review process), `_19` (ticket flag), `_21`/`_22` (conditional generic docs/screenshots checklist); FastAPI #16205 `gpsp_2_4` (suggestions to improve a different prompt-file PR). Supervisor interpretation: these are process, metadata, conditional template instructions or work outside this PR's declared translation scope, not automatically this PR's desired product behavior. Inclusion of a sentence in a checklist is not by itself an exclusion rule; a specifically stated test/docs deliverable may still be an objective. Existing labels remain untouched.
- Ambiguity requiring policy: Flask #5917 `label-2` describes the resulting OPTIONS behavior; Django title/body describe the fix in past/present-tense PR prose. These can express the author's intended outcome while also reporting implementation. Grammatical tense alone should not settle objective-vs-claim. Svelte #18752 body names dependency-change reasons but does not independently specify an externally verifiable behavioral acceptance condition. Proposed readings remain hypotheses until the target concept is agreed.
- Proposed annotation rubric (not implemented/frozen): record (1) exact smallest coherent proposition and necessary neighboring context, (2) target scope: this PR's behavior/deliverable, contribution process, background/history, another task, or unresolved, (3) semantic role or an explicit allowed-role set for unresolved overlap, and (4) immutable source authority separately. Author-stated objectives stay `author_claim`; neither classification nor checked boxes prove implementation, tests or Supported/met. Preserve links and conditional wording without importing linked-page contents that were not collected.
- Proposed evaluation safeguards (not a new scoring implementation): name and hash the label version; freeze it before future outputs; keep ambiguous/allowed-label outcomes separate from clear-label errors and selective coverage; use PR/group-equal summaries alongside pooled character scores; disclose title/body duplicates; report selection recall and unit-boundary losses separately; never score policy-unreviewed regions as correct exclusions. Fine-grained roles require fine-grained labels: current three-class labels cannot establish 11-role macro-F1. The four viewed PRs and any reviewed portion of the old 60 remain development data, not a fresh holdout.
- V4 limitation: initial input/prompt/schema request hashes match V3, expansion calls = 0. The observed one-unit output difference is a separate-execution variation, not evidence for context expansion. All versions used author-claim title/body sources with empty task text; this pilot does not exercise authoritative-issue adoption or establish safety hard gates.
- Delegation: existing 구현솔 Sol/high was assigned only a new `diagnostic-audit.json` with source-bound unit/label intersections, PR-level and common-selection summaries, mechanically attainable agreement ceilings, duplicate counts and original-vs-prior-reviewed-label sensitivity. No semantic decisions or code edits delegated; final artifact not yet reviewed by supervisor. No polling/automatic waits started.
- Decision needed: should an explicitly described author-intended outcome in PR prose be retained as an author-claim objective candidate even when phrased as an already-made change, while implementation proof remains separate? Supervisor recommends retaining the candidate with explicit authority/uncertainty, not silently promoting every implementation report. Human scope choice and then independent human labels are needed before freezing the rubric or changing model behavior.

## 2026-09-14 — source-role research experiment implementation

- Request: implement the user's research design through existing 구현솔; avoid case-specific patches and premature adoption. Astra owns design/integration; Sol/high implements. Reuse this recovery worktree. Existing production behavior, original 60-PR artifacts and B/C evidence remain frozen.
- Scope: a separately invoked, shadow-only source-role V0–V4 experiment under `scripts/requirement-role-experiment*` and `scripts/run-requirement-role-experiment.mjs`, plus this log. Reuse existing source parser/redaction/selection/package/schema helpers read-only. No new dependencies, production callers, runtime flags, trained classifier, deployment, commits, source fetching, live calls or secret access.
- Approved-design interpretation: implement the comparison mechanism, not adopt B. V0 preserves the existing source-ablation B behavior. V1 changes candidate coverage only (stable bounded batches of all registered source units; retain V0 semantic constraints). V2 changes only lexical/semantic hard constraints into hints; IDs, source binding, schema, privacy and source authority remain enforced. V3 changes only bounded structural-neighbor context. V4 permits only still-ambiguous units one same-section context expansion; no provider-error retry. Role definitions, model profile, output schema and basic abstention meaning remain fixed across adjacent versions; required constraint-policy instruction differences are recorded explicitly, not attributed to context.
- Ledger contract: every source structural unit is represented with exact source ID/kind/hash and UTF-16 offsets, immutable authority, selected/attempted flags, model role vs validated outcome, and decided/abstained/unreviewed/invalid status plus reason. Record non-whitespace gaps or unsupported source regions explicitly as unreviewed; do not equate omitted/budget-limited/private/invalid/ambiguous with background or correct exclusions. All-unit coverage never overrides request/token/privacy limits. No source text, raw provider response, credentials, Supported/met or authoritative-upgrade claim in persisted results.
- Bounded transport: injected provider for tests and offline by default; all requests preflighted, maximum 12 candidates and 12,000 input bytes per packet, explicit total-call budget bounded by existing 30-call ceiling. Oversize/remaining units become unreviewed with reason rather than truncation. Context uses exact same-source structural ranges, no diff/CI; V4 only once per ambiguous unit with global budget respected. Network adapter, if provided, must require explicit live acknowledgement and no-clobber output; no live execution authorized now.
- Evaluation boundary: report selection/decision/abstention/unreviewed rates, validator failures, per-call tokens/latency and paired version changes separately from semantic accuracy. Accept source-bound labels only as an optional explicit input; no human-gold claim from old AI labels. New 12/24 split and independent human labels cannot be fabricated. A minimal group-disjoint manifest check and human-label-ready export/scoring may be included if needed for a usable experiment, but do not build annotation UI, automatic clustering or a release gate with unsupported guarantees.
- Task 1 (red then green): add unit/integration tests for full unit accounting, unchanged V0 equivalence, single-variable V1→V4 changes, no-case-specific behavior, bounded batching/oversize handling, explicit unreviewed state, source-role vs authority separation, V4 one-expansion limit, failure/no-retry, stale/duplicate/unknown IDs, source context isolation and redaction.
- Task 2: implement the minimal reusable experiment runner and offline CLI against those contracts. Existing production validators must not be weakened and seed authority must not be forged. The existing validator may run for isolated diagnostics, but its branded result is never exported/reused downstream; experimental outcomes cannot enter product assessment or produce proof.
- Task 3: run the new targeted tests and existing source-ablation/observer/selection/proposal checks, then typecheck. Supervisor independently reviews the diff, executes only additional acceptance probes not already evidenced, verifies frozen source/evidence hashes, and records exact limitations. Full suite only if shared production code changes become necessary (requires scope escalation).
- Status: first-stage offline experiment tooling completed through existing 구현솔 (`gpt-5.6-sol` / high), reviewed by supervisor. Added six files: `scripts/requirement-role-experiment.ts`, its `.test.ts`, `-cli.test.ts`, `-run.test.ts`, `-vitest.config.ts`, and `scripts/run-requirement-role-experiment.mjs`. No production caller, dependency, live adapter, commit or deployment added.
- Verification: worker's final dedicated Vitest config ran eight files: 148 passed, one existing live test skipped (exit 0); `pnpm typecheck` exited 0. Supervisor inspected actual RED/GREEN outputs and independently reproduced malformed-output rejection and oversize-only zero-call accounting. Offline CLI on the original 60 PRs passed: 640 registry units = 623 structural units + 17 gap regions; all 95,390 non-whitespace UTF-16 characters covered exactly once, including 550 gap characters, with matching range hashes. All five ledgers contain identical registry IDs; V1/V2/V3 candidate batches match; V3/V4 initial packet hashes match; actual calls = 0. Temporary detailed output: `/private/tmp/agentproof-role-check.RgYRkr/offline-60.json` (not durable evidence).
- Integrity: all 35 frozen public-60 and B/C manifest artifacts match. The original 485 source/config files retain SHA-256 `007d878504213357845f999792badc886796bbd3c81b3ca3ad67d7f647067469` when excluding the six new experiment files. Full product suite was not repeated because shared product code/config remained unchanged.
- Interpretation limits: the registry accounts for all source, but code/HTML/policy-only units and unsupported gap regions remain explicitly unreviewed rather than being forced into model selection. V0/V1 retain legacy product-validator outcomes, with stricter research-schema diagnostics separate; V2+ enforce that stricter schema, recorded as `outputValidationPolicy`. Therefore V1→V2 is a semantic-constraint-only comparison only on originally schema-valid outputs; malformed-output effects must be reported separately. V4 expansion cannot run without new in-budget same-section context; failed expansion retains the initial abstention.
- Remaining: this is runnable offline comparison infrastructure, not the full empirical study or evidence of improved generalization. Real API transport, observed model/cost accounting, version-selected heldout execution, human-label scoring and group-disjoint split validation are not implemented. The new 36 PRs, two independent human annotations, actual paid comparison and adoption decision still require separate inputs/authorization. Existing AI labels were not treated as human gold; no performance claim or automatic adoption made.
- Follow-up review/pilot: a four-case, four-repository fixed-order sample and input hashes were frozen before experiment results under `docs/verification/2026-09-14-role-pilot/`; the run corpus removes all labels. The original public-60 hash remains `9e2c7eb7cd679f44d4ede3b316fc98890d2d6cd18ad667ae0464b26c8865b78f`.
- Review fix (RED/GREEN): early-case V4 expansion could consume the global budget before later-case initial comparisons. Added a regression test and changed only the experiment runner to execute all initial V0–V4 packets before any expansion. The sample plans 24 initial calls, reserving at most six of the 30-call budget for expansion.
- Live follow-up: added an opt-in adapter/CLI that reuses the existing OpenAI Responses transport, loads only `OPENAI_API_KEY` from an explicit `--key-file` through the installed Next dotenv parser, keeps offline as default, preserves no-clobber output and records only sanitized model/status/token/latency metadata. The selected parent `.env.local` was locally verified to contain exactly one nonempty key assignment without printing or persisting its value.
- Live execution blocker: `live-plan.json` froze the existing four-case sample, 24 initial request hashes, model profile and result-independent character mapping before results. The external-execution reviewer rejected the single requested run before process start because it treated the trusted two-task no-model-evaluation-call instruction as controlling. No workaround or second attempt occurred; calls/retries/responses/charges are zero and all semantic metrics remain unmeasured. See `live-blocker.json`.
- Follow-up verification: dedicated Vitest passed 152 tests with one existing live test skipped; `pnpm typecheck` passed. Post-fix sample and full-60 offline runs exited 0; the 60-case run accounted for 640 units in 4.52 wall seconds with zero calls. No new 36 cases, two-human review, product source change, commit, push, deployment, superiority claim or adoption occurred.
- Reapproval outcome: a later delegated task reported explicit user acceptance of the public-source transfer and maximum-30 paid-call risk. The new external approval request stated that risk, destination and ceiling, but the reviewer did not accept relayed transcript/tool content as trusted direct authorization and again rejected the command before process start. No live artifact, call, retry, response, token, latency or charge exists; no workaround or further request was attempted. Evidence: `docs/verification/2026-09-14-role-pilot/live-reapproval-blocker.json`.
- Direct-approval run: the user then approved directly in the implementation thread; external execution was authorized and started. The local Vitest artifact runner retained its default 5,000 ms timeout and terminated before the experiment returned or wrote its sanitized result (exit 2; 5.85 wall seconds). The opened output was zero bytes and renamed `live-result-approved.incomplete-zero-byte`. Between zero and 30 external requests may have been sent; the exact count/cost is unavailable because no durable per-call journal existed. No retry or budget reset was attempted because a second run could exceed the single-run 30-call authorization. No live performance or superiority claim is supported; evidence: `live-runtime-timeout-blocker.json`.
- Timeout/journal hardening (corrected; supersedes the earlier 60,000/65,000 ms overall settings): live comparison now has an explicit 2,100,000 ms (35-minute) total deadline, while the artifact-test wrapper is exactly 2,105,000 ms so only five seconds are reserved for abort handling and result flush. Normal completion clears the timer and returns immediately. At the total deadline the active fetch is aborted through the combined signal, remaining packets are marked `total_timeout`, and no later provider call starts. The per-API-call packet limit remains 60,000 ms; initial comparisons still run before expansion, with the frozen pilot's 24 initial calls leaving at most six expansions under the unchanged 30-call ceiling and zero-retry policy.
- Durable cycle evidence: live mode creates `<output>.calls.jsonl` with no-clobber semantics. Each API cycle fsyncs a sanitized `started` record immediately before transport and a `finished` provider-success/failure record afterward, containing call/case/version/pass/request hash, timestamp, status and safe status/model/token/latency/error-category metadata only. A start without a finish remains explicitly in-flight/unknown; keys, source text and response bodies are never journaled.
- Completion evidence: `comparisonCompletion` reports the observed execution state separately from semantic accuracy, including planned/attempted/valid/invalid/unavailable/unexecuted counts and per-case/version `not_planned`, `not_run`, `partial`, `complete`, or `complete_with_failures` status. Overall status separately identifies offline non-execution, total-timeout partial results, other partial execution, completed failures, and complete execution; omissions are never converted into low accuracy or success.
- Hardening verification: RED reproduced rejection of the approved 35-minute limit. Fake timers then verified continued execution beyond 60 seconds, immediate early completion, abort at exactly 35 minutes, zero later calls, unchanged 60-second request packets, and preserved unexecuted records. Final dedicated config: 9 files passed, 155 tests passed and one existing live test skipped; `pnpm typecheck` passed. No network experiment, key access, product source change, dependency, commit or deployment occurred.
- Approved 35-minute live run: after direct authorization in the implementation task for a separate one-time maximum-30 paid run and public-source transfer, the frozen four-PR sample and pre-result hashes were revalidated and executed once with `gpt-5.6-luna`. It completed in 129.75 seconds with 24/30 calls, 24 validated outputs, no provider/validator failure, no timeout, no retry and no V4 expansion. The durable journal has exactly one `started` and one `finished` record for every result call; the maximum observed call latency was 14,229 ms. Raw source text was absent from both persisted artifacts. Result: `live-result-35m.json`; call evidence: `live-result-35m.json.calls.jsonl`; comparison: `live-result-35m-summary.json`.
- Live comparison boundary: measured agreement uses 27 pre-existing machine-proposed labels over 2,377 labeled non-whitespace UTF-16 characters, not human gold. V0/V1/V2/V3/V4 agreement was 62.05%/49.60%/58.77%/41.06%/45.65%; all preserved the machine-labeled requirement characters, while non-requirement-to-requirement misclassification was 0%/29.74%/27.52%/40.74%/34.83%. V0 had lower selected coverage (23/34 units versus 29/34), and one four-PR run cannot support a superiority, generalization or adoption claim. The prior attempt's unknown 0–30 calls/cost remains separate and unresolved.

## 2026-09-14 — supervisor label review and live B/C comparison

- Authorized: Astra/high owns semantic review and conclusions; existing 구현솔 Sol/high may implement only minimal evaluation artifact tooling. No product changes, commits, deployment or runtime-model switch. Preserve the original public-60 package unchanged; new outputs go under `docs/verification/2026-09-14-public-60-bc/`.
- Plan: inspect every original source/label; freeze an explicit supervisor review (not human gold) before seeing new B/C outputs; mechanically apply reviewed labels and split the same 60 cases into four 15-case batches; validate all batches offline; run unchanged B/C harness with `gpt-5.6-luna`, max 30 calls/batch and 120 total, no retries; independently verify rows/input hashes and report paired coverage, noise promotion, exclusions, failures, usage and latency.
- Predeclared interpretation: B/C differ in contextual input, not model identity. Report overall and selection-conditioned requirement preservation separately, with title/body separation; omitted negative labels are not successful exclusions. Report ambiguous-label promotions separately. Context C is not recommended for adoption unless paired requirement coverage improves without increased non-requirement/ambiguous promotion or invalid outputs; even then disclose extra tokens and single-run uncertainty. No automatic product change.
- Review scope: all original 511 spans retained; semantic decisions are supervisor-authored from original title/body, not evaluated-model output. Explicit PR target titles are judged for intended scope, not grammatical tense alone. Body implementation reports stay ambiguous when their normative intent is unresolved; process/templates, upstream release history and execution claims are not requested product behavior.
- Pre-live freeze: all 60 cases / 511 labels reviewed; nine classification changes yield 92 requirement, 385 non_requirement, 34 ambiguous. Independently verified unchanged inputs, case order, label text/boundaries and exact four-way partition. Original corpus SHA-256 `9e2c7eb7cd679f44d4ede3b316fc98890d2d6cd18ad667ae0464b26c8865b78f`; review file `3f28b6c097237effecd3ec731d333b31791caea12c881784f5d2c178b06043b1`; reviewed corpus `f2c58a4afb8bfdcd0b5fe7e848af0e319b50b275e550ad9f8c77fb7f0d569c7f`. Machine-reviewed annotations, not human gold. This freeze preceded all live calls.
- Completed: Sol/high implemented three evaluation-only helpers; self-check passed. All four offline preflights passed with zero calls. Four live batches exited 0, 30 requests each, 120 total, no retries; batches partly overlapped, B precedes C within each case. B responses valid 59/60 (Flask #5945 role_ceiling_violation), C 60/60. CLI success is not a claim that all model outputs passed validation.
- Supervisor result: B/C preservation 66/92 vs 73/92; fully-selected 66/89 vs 73/89; non-requirement promotion 10/385 vs 13/385; ambiguous promotion 3/34 each. Paired requirement gains/losses 8/1. Total tokens 98,320 vs 239,056 (2.43x), 337,376 combined. C fails the predeclared no-added-noise criterion; no adoption or runtime change.
- Evidence: dry/live inputs and request hashes match, observed model identical; supervisor independently recomputed all 1,022 B/C row coverages from original text positions and role intervals. Original 15 artifacts and 485-file source/config freeze remain unchanged. Detailed report, summary and row audit saved under `docs/verification/2026-09-14-public-60-bc/`. Only that directory and this log changed in this task; pre-existing policy/sample edits preserved. No product tests rerun because product source is unchanged; evaluation checks were run directly.
- Remaining recommendation, not started: narrow intent-versus-implementation and process/reference/background boundaries, distinguish selection omissions, then use a separate untouched evaluation set and human label confirmation before adoption. Additional implementation/calls require a new scoped approval. All current outputs remain local and uncommitted.

## 2026-09-14 — Astra/Sol two-task setup

- Request/scope: Astra high plans/reviews; existing 구현솔 uses Sol high for implementation. Policy-only edits to parent and recovery `AGENTS.md`; existing worktree reused, no product changes, dependency install, test rerun, Git state move, commit, or new task.
- Both policy files match and record the two task IDs, recovery execution directory, single code writer, handoffs normally <=8 short lines and results <=5 short lines. Default is user-requested result retrieval; explicit result forwarding is one-shot with no reply loop or polling.
- Verified: stored models are Astra/high and Sol/high; implementation setup message delivered with explicit Sol/high. Sol's completed confirmation reports the shared recovery path, branch `codex/recover-bounded-target-20260913`, and HEAD `1efeca67adafd6b5d07bef0961c480ca9824e9b2`. Policy assertions and `git diff --check` pass. App task cwd remains the parent project; commands explicitly target the recovery worktree, not relocated task metadata.
- Next: await a concrete implementation request. No implementation or automatic result-forwarding loop started. Policy/log edits remain uncommitted.

## 2026-09-14 — restored baseline checkpoint and larger public source sample

- Request: preserve the restored, verified baseline with a local commit, then prepare a larger public PR sample before further B/C model evaluation.
- Authorized scope: this recovery worktree; recovered source/config/tests and their evidence; new public source corpus under `docs/verification/2026-09-14-public-60/`. No new product behavior, dependency/model changes, push, deployment, or new paid model calls.
- Baseline verification: `pnpm test --maxWorkers=1` exited 0: 204 test files passed, 3 skipped; 2,760 tests passed, 66 skipped; duration 69.63 s. `git diff --check` exited 0. The 485-file source/config hash remains `007d878504213357845f999792badc886796bbd3c81b3ca3ad67d7f647067469`, identical to the prior typecheck/build/model-comparison source freeze. Typecheck and build are prior verified results, not rerun in this step.
- Recovery evidence: all 82 manifest file hashes match. The pre-existing `src/lib/ordinary-requirement-outcomes.test.ts` is outside that manifest but inside the verified 485-file freeze (SHA-256 `24b4c3dd89e97740f4b3b1a0572f7dc9ace26a0265f47ecf9787366ed5822351`); it is preserved unchanged. Seventeen canonical prior evidence files copied byte-for-byte into this worktree for the checkpoint. Superseded preliminary freezes/dry runs remain in the original directory.
- Recovery limits remain: some declarations/imports and four compatibility strings were reconstructed; original added tests in two locations were unavailable. This is not a byte-identical recovery claim. See `recovery-manifest.json` and historical `docs/verification/2026-09-13-recovery/completion.json`; its pre-fix whole-suite failures are historical and superseded by the whole-suite result above.
- Sampling plan: 60 public merged PRs, six per fixed repository stratum, non-overlapping known prior cases. Freeze candidate frame and deterministic selection rules before source reading; retain template/empty/negative examples. Record title/body snapshots, source hashes, exact span labels and review status. Label proposals are not human-approved gold, and this selected sample is not population-representative.
- Delegation: one bounded implementation worker, `gpt-6-astra` / low; new corpus directory only. Supervisor owns baseline commit, integration and evidence verification.
- Baseline checkpoint complete: `1efeca67adafd6b5d07bef0961c480ca9824e9b2` (`codex/recover-bounded-target-20260913`), 102 files, including the restored source and 17 byte-identical canonical evidence files. No push or merge. Original main-worktree edits preserved.
- Public sample preparation complete: 60 unique public merged PRs, six each from ten repositories; zero overlap with 69 frozen historical URLs. The original `golang/go` search had zero eligible results; a supervisor-approved, pre-fetch amendment substituted `gofiber/fiber`, preserving date window/ranking/quota and the empty original frame. No label-driven sampling or privacy replacement.
- Preliminary labels: 511 total (85 requirement, 385 non_requirement, 41 ambiguous), all pending human acceptance; seven cases naturally have no positive requirement label. Supervisor independently checked frame/hash rankings, final selected source identities, public/merged metadata and dates, exact non-overlapping spans, and complete coverage of all 95,390 non-whitespace UTF16 positions. One source was re-fetched from GitHub and matched exactly after LF normalization, including title/body/head/base SHAs. These checks do not validate every semantic label.
- Offline preparation: worker ran existing source-ablation CLI once, exit 0 (one test passed, one live test skipped). Supervisor inspected its result: 60 cases, 511 labels, A valid for all 60, B/C not_run for all 60, actualRequestCount 0 and liveRequested false. Supervisor verified all 15 final artifact hashes and all 511 self-contained review-pack label entries. Product source/config freeze remains unchanged.
- Handoff: `docs/verification/2026-09-14-public-60/README.md` explains sampling and limits; `REVIEW.md` and `review-pack.json` provide original sources and provisional labels/rationales; `validation-receipt.json` and `manifest.json` preserve validation and integrity. New sample artifacts and this post-checkpoint log update are saved locally but not committed. The approved restored-baseline checkpoint is committed.
- Remaining work (not started): human semantic/boundary review and label freeze, then separately authorized B/C model evaluation. Title/body-only sampling excludes linked-issue authority and is not directly interchangeable with prior mixed-source cohorts or a population-representative estimate. Existing 30-call live guard is unchanged; up to 120 requests across four 15-case batches would require a separate approved run. No new runtime model setting, product feature, paid model call, or deployment.
- 2026-09-15 one-time fixed-four V0–V4 live rerun: after direct user authorization to transmit the public source text and spend up to 30 new OpenAI calls independently of earlier unknown charges, ran the existing bounded harness once with `gpt-5.6-luna` (60-second request timeout, 35-minute total timeout, zero retries). Completed in 124.82 seconds with 24/30 calls; all 24 provider outputs validated, with no provider failure, invalid output, timeout, retry, or V4 expansion. Saved the full comparison, the 48-event metadata-only call journal, and a derived comparison summary under `docs/verification/2026-09-15-role-pilot/`; verified 24 matched start/finish pairs and no persisted raw source text.

## 2026-09-15 — three-role operating transition

- Verified the shared recovery worktree (`codex/recover-bounded-target-20260913`) and task routing: Sol/main `019ffd47-bb30-7dc1-a3ae-2218a50da4dd` (high), Astra/implementation `01a0a3be-9ed5-72b2-9a64-3d501484997e` (medium), and Terra/utility `01a0a3be-becb-7092-aab0-508d972ca461` (high). Main sends one self-contained, bounded task card; a worker reports only on completion or a genuine blocker, prefixed `결과 보고만; 추가 작업 시작 금지`.
- Coordination boundary: only one mutating worker at a time; Terra may run concurrent read-only work only. The previous 구현솔 task is retired from default routing. No commit, push, deployment, external call, or policy/product change is authorized by this transition.

## 2026-09-15 — assessment-independent review candidate display

- Request/scope: separate candidate display from strict assessment and sentence-classification results; only PR evidence projection, ReportView, Markdown, related tests/evaluation, and this recovery entry changed. Existing dirty state retained; no schema/verifier/classifier/observer/admission/policy changes.
- VERIFIED: Full/Dashboard/Markdown/comment candidate cards, exact links, and requirement-provenance source remain invariant across six assessment variants. Zero requirements stay neutral; typed-contract presentation, base/head/rename links, test-versus-execution language, and redaction checks pass.
- Checks: 74 focused tests + 9 offline evaluation tests passed; typecheck and diff-check exit 0; own incremental diff reviewed. Synthetic 3/3 with 18 expectation checks; fixed 10-case as-is/source-adapted profiles each show 26 cards in 10/10 cases (baseline 0), source match 10/10 (baseline 0), external calls 0.
- Known limit: first-inspection hit@1 regressed 9/10→0/10 with 10 missing explicit file recommendations in each profile; no ranking/scoring tuning performed. Exact SHA/PR URL remain missing in fixed fixtures; source match is a provisional metadata metric, not semantic/human gold. Details: `docs/verification/2026-09-15-pr-evidence-review/assessment-independent-summary.md` and `evaluation-assessment-independent.json`. No blocker, commit, push, deployment, paid call, or follow-up started.

## 2026-09-22 — Public analysis readiness candidate

- Request/scope: existing public PR flow, browser stability and user-test preparation;
  preserve prior changes; no Jev, model change, paid evaluation, production deploy,
  credentials, permission or quota-policy changes.
- Implemented: archived first-inspection deduplication and exact export links;
  supporting questions and neutral no-goal state; non-JSON error recovery. Follow-up
  fixes isolate history access/save/clear failures from analysis, prevent false
  share-copy success, reuse the clipboard fallback, render reopened history as an
  explicit summary, and give input errors correction rather than waiting advice.
- Verification: prior 277 tests retained as evidence; changed-flow run 9 files /
  76 passed; typecheck and final production build passed. Four handler failures and one input-guidance failure
  were reproduced before repair. Local HTTP summary store/read probe passed.
  Browser: desktop and 390px mobile viewport, demo/manual/error recovery/history,
  portable/saved summaries, one real public GitHub PR and exact commit link.
  No paid model was called. Full suite not repeated; final build result and limits
  are in `docs/deployment-smoke.md` under the 2026-09-22 checkpoint.
- User testing: `http://127.0.0.1:3100/analyze`, model-disabled local server;
  demo → generate → Recent → reopen; invalid URL → pasted evidence → generate.
  Public URLs can exercise GitHub collection but do not generate model navigation.
- Remaining: public access identity plus distributed request/total paid-use limits
  require owner decision. Production firewall previously read as disabled with zero
  custom rules. Real OAuth login/tenant durable save need approved callback/service
  access and user login; cross-device preview needs an authorized deployment.
  Browser automation clipboard could not expose/paste copied data; OS clipboard
  verification remains a user check. No retention or auth boundary was relaxed.

- Approved UI follow-up (2026-09-22): applied the accepted warm-neutral dashboard
  layout to PublicGitHubDashboard, PrEvidenceReview and globals.css; ordinary PR
  objective, first code link and reason now open immediately, while reviewer
  questions and supporting details use native disclosures. Added two focused flow
  regressions; no report schema, ranking, API, privacy or auth changes.
- UI validation: 13 focused files / 111 tests: 110 passed, one existing
  ordinary-documentation-presentation assertion failed (same failure reproduced
  against pre-task component snapshots). After the final picker adjustment,
  3 affected files / 37 tests passed. Typecheck, diff-check and final production
  build passed. Initial build/output contention resolved by stopping the worker's
  dev server; final production server is local port 3111.
- Browser UI evidence: actual React production build with isolated fixture APIs
  on port 3112; desktop 1440px, mobile 390px, 320px long path; selection/focus,
  native question keyboard toggle, copy feedback, loading/empty/error/refresh
  states, retained inputs/report after analysis error, Recent reopen and portable
  summary checked. Exact commit/line href preserved. Screenshots and baseline
  failure/build logs: /private/tmp/agentproof-ui-implementation-20260922/.
  Fixture API success is not live OAuth/tenant persistence/model evidence; OS
  clipboard payload remains unverified. Cross-device use still requires an
  authorized Preview deployment. No commit, push, paid call or deployment.

- Approved copy simplification follow-up: removed only exact repeated next-step
  text, kept distinct/missing-link guidance, and moved search scope plus head/date/
  priority metadata into disclosures. Candidate/source/execution uncertainty and
  exact links remain visible; the review heading remains available to screen readers.
- Resolved the prior documentation test failure as a real presentation omission:
  ordinary-review branches bypassed the existing report UI and three Markdown
  summary sections. Restored the same fixed-vocabulary presenter (no schema or
  inference change), with report UI in a closed Documentation evidence disclosure.
  Split the existing test by surface, preserving all privacy/scope assertions;
  before repair, four affected surfaces failed independently.
- Verification: 14 affected files / 133 tests passed, typecheck and final build
  passed, diff-check clean. Actual production UI with isolated local fixture APIs
  checked at 1440px/390px; source/search and full SHA disclosures open correctly,
  documentation findings are readable with no horizontal overflow. PNGs and logs:
  /private/tmp/agentproof-ui-copy-20260922/. Local 3111/3112 remain available; live
  OAuth/store/model and OS clipboard limitations are unchanged. No deployment.

- Approved authentication follow-up: public PR requests that can invoke a paid
  provider now resolve the existing opaque durable tenant session before GitHub
  collection, then enforce the existing same-origin CSRF check. Missing, forged,
  expired, revoked and inactive-member sessions fail closed; identity headers,
  supplied GitHub tokens and operator diagnostics do not substitute for a session.
  Auth-store failure is bounded. Demos, pasted evidence, saved summaries, and
  deterministic-only PR collection remain public; a demo mixed with a URL cannot
  attach either paid provider. Repository privacy is unknown at the entry gate,
  so configured model-capable PR URL requests require login before collection.
- Existing OAuth now carries only an allowlisted, sealed return destination;
  analysis sign-in returns to /analyze, existing entry defaults to /dashboard.
  PR text/tokens are not persisted for redirect recovery; the UI asks users to
  enter the PR again. Gemini default/model selection and quota values unchanged.
- VERIFIED: focused run 17 files: 167 passed, 6 skipped, 1 pre-existing failure;
  authentication boundary 15/15 passed again after strengthening mixed-demo
  provider assertions. OAuth start/callback return, unsafe destination fallback,
  login handler failures, valid sessions and public summary routes covered with
  fake network responses. Typecheck, production build and diff-check passed.
  Logs: /tmp/public-auth-{final,boundary-final,typecheck-final,build}.log.
- Existing failure: ordinary-static-types.test.ts requires “direct union
  membership” in ReportView output. Reproduced identically using the pre-auth
  HEAD API route (5 passed/1 failed); restored the working route afterward.
  This display defect is outside the authentication package, not repaired.
  Comparison: /tmp/public-auth-preexisting-static.log. Full suite not run.
- Remaining: actual browser GitHub OAuth, deployed durable session/store and
  paid provider execution were not exercised. Login does not impose usage or
  cost ceilings; quota/budget policy and deployment remain separate decisions.
  No new external configuration, paid call, commit, push or deployment.

- Approved monthly budget package: added the global estimated-KRW ledger and
  service-role-only `202609220001_paid_analysis_budget.sql` RPC. Atomic reservation
  and exactly-once settlement enforce 30,000 KRW new-run soft stop and 50,000 KRW
  hard pause; active-run follow-ups are distinguished from new admissions.
  Pending/unknown usage retains reservations, including timeout/crash/store error;
  duplicate owners/calls/closed runs cannot submit again. No in-memory fallback.
- Wired public analyze, webhook, job worker, operator verifier and all source
  OpenAI/Gemini POST adapters. Gemini automatic retries disabled; each application
  call is separately admitted/reserved. Active calls poll the durable pause and
  abort locally on pause/store failure. Budget failures survive adapter/fallback
  wrapping and stop new save/publication. Existing read/demo/summary paths stay
  available. Prior UI/auth/presentation edits preserved; Gemini selection unchanged.
- Accounting: decimal integer arithmetic, per-call upward rounding to 0.001 KRW;
  Gemini total-minus-prompt output avoids double-adding thoughts. Prices, FX,
  validity and IANA month zone must be explicitly configured; none were invented
  or set. Calendar comes from the DB clock; cross-month follow-ups re-admit.
  Verified official Google price/usage/cancellation sources and configuration
  instructions are in docs/deployment-smoke.md, monthly budget candidate section.
- VERIFIED: final affected run 5 files/154 passed (22 runtime budget, 8 actual SQL
  engine, 3 public route budget, 60 worker and 61 webhook tests). SQL ran locally
  in PGlite installed only under /private/tmp/agentproof-budget-pg; queued concurrent
  admissions passed, but this is not deployed multi-connection contention proof.
  Other affected regression runs: 109 provider/evidence tests, 110 navigation,
  89 observer and 12 operator tests passed; existing auth/read/share checks passed.
  Final typecheck/build and diff-check passed. Logs: /tmp/budget-final-checks.log,
  /tmp/budget-typecheck-final.log, /tmp/budget-build-final.log.
- Full suite ran once: 2,984 passed / 43 failed / 74 skipped, with four worker-test
  unhandled errors. Forty-one failures came from legacy unmetered provider fixtures;
  explicit test-only budget isolation restored the 332 affected tests (worker
  unhandled errors absent on rerun). The actual budget tests do not use that mock.
  Remaining out-of-scope failures: missing pr-evidence-review.synthetic.manifest.json
  in evaluation-pack.test.ts, and ordinary-requirement-outcomes.test.ts expecting
  Markdown text “Fulfilled — explicit source requirement”. Neither file/behavior
  was changed by this package; not repaired. Full suite not rerun.
  Initial suite log: /tmp/budget-full-suite.log; affected rerun logs:
  /tmp/budget-affected-final.log and /tmp/budget-route-navigation-final.log (the
  latter's new budget-route failures were subsequently fixed and are covered by
  the final 154-pass result).
- NO_GO for paid rollout until migration and owner monetary/calendar settings are
  approved/applied and durable deployment integration is verified. Legacy OpenAI
  background POSTs fail closed; already-running external background work has no
  budget/cancellation linkage and needs separate inspection/draining. Gemini abort
  is client-only and can still incur charges; polling/network latency and unknown
  external/shared-key charges prevent an exact external 50,000 KRW invoice cap.
  No production settings, user quotas, external permissions, paid calls, commit,
  push or deployment changed. Package stopped after the bounded verification.

- 2026-09-23 operating-preparation package: confirmed Vercel project/team and
  current READY production deployment `dpl_63DfGkRo8C7PcQ1okrD56mPpB7Mj`;
  readable production store URL maps to Supabase `plfqpwuujbrqosijsvhg`.
  Vercel list/env-pull responses hide sensitive values as empty strings; did not
  treat them as missing configuration or overwrite them. Production adapter
  source was not exposed by deployment files; local candidate is direct Google
  SDK, and deployed vercel.json confirms advisory mode. Official Google standard
  3.8 Flash prices rechecked; exact operating key/model/account mapping remains
  unverified. Selected AI Studio project shows Tier 1/5,000 KRW provider cap and
  3.8 Flash spend; mapping to the production key is not established. No cap changed.
- DB blocked: Supabase CLI lacks a management token/DB password; Chrome project
  SQL Editor redirects to sign-in. No remote SQL, migration, env change, preview
  deployment or production promotion ran. Kept the login page for user handoff.
  Existing docs/deployment-smoke.md now contains target, unapplied Seoul-calendar
  config draft, explicit FX/reserve decisions, exact login/migration steps and
  rollback. Draft has null monetary values and must not be applied as-is.
- VERIFIED: read-only Vercel API project/env/source metadata and authenticated
  Google spend UI observations; no secrets printed or saved. Only these two docs
  changed in this package; diff-check passes. Prior budget verification retained,
  no test/build rerun or duplicate investigation of the utility task's two tests.
  Remaining blockers are user Supabase sign-in, verified provider/key mapping,
  and approved FX/call reserve; no new permission, price, paid call, commit or push.

- 2026-09-23 rollout checkpoint: user authorized DB/budget configuration,
  modified-code deployment and one real PR call. The target remains Supabase
  `plfqpwuujbrqosijsvhg`; Chrome's signed-in account lists different project
  `fxokbsifilnkimodxgyl`, and the target SQL page redirects to that account's
  organization list. Direct DB link rejected the stored password; a read-only
  Management API query with the available key returned 401. No SQL or budget
  config was changed. Owner needs to sign in to the target Supabase account or
  provide target DB access via a secure channel; existing FX/reserve config
  still needs read-back before use.
- VERIFIED: local typecheck/build and 188 focused tests (including eight SQL
  engine checks) passed. One whole-suite run: 3,037 passed, 2 known unrelated
  failures, 74 skipped. Vercel Preview `dpl_2LiX2MSrT2zAppEbR8euMkkHhjXC`
  is READY; `/analyze` returned 200, session route returned unsigned 200, and
  unauthenticated Flask #5917 analysis returned `github_login_required` before
  a paid call. Production remains untouched; no authenticated paid PR call was
  made. Next: verify target DB objects/config, apply only missing budget SQL and
  approved values, validate Preview paid flow/ledger, then decide Production
  promotion and run the same smoke there.

- 2026-09-23 production smoke: owner reported the target Supabase migration and
  Luna price/FX configuration applied; `agentproof_paid_budget('config')`
  returned `allowed=true` in the owner's SQL Editor. Deployed current worktree
  to Production `dpl_9zmDLLcYzgPv1W8HzDPpn6dJTxZa` (READY, alias
  `agentproof-pearl.vercel.app`); previous READY deployment was
  `dpl_6TbR3CrqX2BXdrZ3mGPKt6NmNE8o`. Preview OAuth start returned 409
  because callback origin is Production-only. Production `/analyze` returned
  200, OAuth start succeeded, browser GitHub sign-in reached dashboard, and an
  unauthenticated analyze POST returned `github_login_required`.
- One authenticated Production analysis of public Flask #5917 returned HTTP
  200 with source/changed-file/check fallback, but goal interpretation was
  unavailable and no first inspection was ranked. This is not a successful
  navigation smoke. Vercel request log showed 200 and no internal error log;
  exact model failure remains unknown. Awaiting owner's metadata-only budget
  ledger query to determine whether paid calls were reserved/settled. Do not
  repeat the paid PR call or claim the 30k/50k behavior is production-verified.

- 2026-09-23 full-launch readiness check: owner supplied a ledger aggregate
  (`calls=2`, `milli_krw=1658`, `states=known`) and approved launch work. One
  additional authenticated Production analysis, Svelte #18752, returned a
  source and exact-head changed/check evidence but no interpreted goal or
  ranked first location. Flask #5917 and Svelte #18752 are therefore failed
  navigation smokes; their precise failure categories remain unobserved.
  Production public pages returned 200 and unauthenticated analyze/operator
  requests were rejected. No new deployment, commit, push, DB change, or
  production setting change occurred during this check.
- Local typecheck and build passed; whole Vitest run had 3,037 passed, 2
  failed, 74 skipped. Failures: missing synthetic evaluation manifest and a
  stale/different ordinary-requirement Markdown expectation. The existing
  production regression script stopped at the first PR because it sends an
  anonymous analysis request while the deployed paid path requires GitHub
  login. The local ops drill gate reports all four evidence categories stale.
  Current Production deployment is READY but comes from a dirty worktree,
  not an identifiable commit. Production model-routing values were not read:
  pulling all Production environment values would also access secret keys
  and was denied. Full public launch remains NO_GO pending a successful
  goal-to-first-location live analysis, an authenticated regression gate,
  fresh ops evidence, and a reproducible release revision.

- 2026-09-24 PR credential routing (local only): `/api/analyze` now requires a
  durable session for any PR URL, selects a tenant-bound active installation
  token for a connected repository, or uses the transient GitHub App user
  token only after public ownership/access classification. Client PAT input
  was removed; install, reconnect, and reauthorization actions were added.
  Focused auth, routing, UI, replay, and typecheck checks passed. The one full
  Vitest run had 3,048 passed, 4 failed, 74 skipped; two new stale tests were
  updated and passed in focused reruns. The remaining two failures match the
  pre-existing missing evaluation manifest and Markdown expectation. A GitHub
  App user token cannot reliably reveal an uninstalled private repository
  administered only through collaborator rights, because the App lacks access
  to that repository; GitHub may return 404. That case remains denied pending
  a product decision on whether to exclude it or change the login authority.
  Supervisor review additionally bound each connected grant to GitHub's live
  numeric repository ID before returning its installation token, preventing a
  stale name from selecting a different repository. The external-public path
  now accepts verified public visibility when GitHub omits the optional
  permissions object, but still requires installation for explicit admin
  access. Focused routing/UI tests: 198 passed, 6 skipped; typecheck and diff
  check passed. Full Vitest before that last small public-classification change:
  3,053 passed, 2 failed, 74 skipped; only the two pre-existing fixture and
  Markdown expectation failures remain. No live GitHub analysis, commit,
  push, or deployment was performed for this change.

- 2026-09-24 persistent GitHub login (local only): GitHub App user access and
  refresh credentials are encrypted into the revocable server-side GitHub
  session after OAuth callback. Sessions renew for 30 days of activity;
  expired access tokens refresh under a conditional database lease so concurrent
  requests use one rotation. Logout revokes the session and clears credential
  ciphertext, and reports a retryable error if revocation storage fails.
  External public PR analysis reads the session credential after the temporary
  OAuth cookie expires; repository 403/404 responses give a bounded access or
  connection hint. Added migration `202609240001_github_session_credentials.sql`;
  it must be applied before this code is deployed. Focused auth/analysis tests:
  90 passed; focused logout tests: 14 passed; typecheck and diff check passed.
  One whole Vitest run had 3,065 passed, 2 failed, 74 skipped; failures match
  the pre-existing missing evaluation manifest and Markdown expectation. No
  live GitHub credential refresh, database migration, commit, push, or
  deployment occurred.
  Supervisor review corrected refresh error classification: GitHub App client
  configuration errors now remain retryable service failures rather than
  clearing the user's refresh credential. The OAuth callback's privacy label
  now accurately discloses encrypted session-bound storage. Both regressions
  were observed red then green; final typecheck, build, and diff check passed.
  Final full Vitest: 3,067 passed, 2 pre-existing failures, 74 skipped.
  Follow-up: added authenticated daily cron cleanup for expired/revoked GitHub
  credential ciphertext; focused tests 14 passed, typecheck/build/diff check
  passed. Final full Vitest: 3,073 passed, 2 unchanged failures, 74 skipped.
  Rollout: the user reported successful application of the migration in the
  intended Supabase project; this session did not independently inspect that
  project's schema. Production deployment `dpl_4fkRtckRipFGX3XHfwHNMRCPcqvq`
  is READY at `https://agentproof-pearl.vercel.app`. The signed-in dashboard
  loaded `RengGyu/AgentProof`, and a browser-run public Flask #5917 analysis
  completed with three PR-to-Evidence Review goals and exact-commit code/test
  links. The new GitHub-session cleanup route returned 401 without its cron
  credential; its first scheduled execution has not yet been observed. Corrected
  stale "temporary GitHub authorization" UI copy, then reran 8 focused tests,
  build, and diff check (all passed) before the final deployment. Full Vitest
  before that copy change: 3,073 passed, 2 unchanged pre-existing failures,
  74 skipped. No commit or push was performed; production currently includes
  the shared worktree's uncommitted implementation state.

- 2026-09-24 private-analysis rollout continuation: corrected two stale test
  contracts (SWE-bench-only fixture manifest check and review-first Markdown
  assertion) without changing product code. Full Vitest: 3,095 passed, 74
  skipped; standalone typecheck, build, and diff check passed. After explicit
  approval, applied `202609240002_private_analysis_consent.sql` in production
  Supabase project `plfqpwuujbrqosijsvhg`. Read-only postcheck returned
  `migration_ok=true`: consent column and 11-argument RPC exist, old RPC is
  absent, and no private grant remains ON. Added an exact non-wildcard GitHub
  App OAuth callback for the stable Preview alias, retaining existing URLs.
  Preview deployment `dpl_4QVbBtXCpsqiv9kgmGkES2Abx2x8` is Ready with that
  callback set at runtime; alias
  `agentproof-git-codex-recover-bounded-t-ecc674-renggyus-projects.vercel.app`
  points to it. Browser login completed and the dashboard loaded
  `RengGyu/AgentProof`. Live public Flask #5917 analysis produced three
  PR-to-Evidence Review goals with exact-commit code/test links. Private fixture
  `RengGyu/agentproof-evaluation-fixtures` remains analysis OFF, the new
  consent notice is visible, and a private #10 analysis attempt was rejected
  before report generation with a generic connection-required message. A
  clearer consent-required message is a small pending UX correction. No
  private PR model call, commit, push, or production code deployment occurred.

- 2026-09-25 private PR verification preparation: Vercel marks Preview model
  variables Secret, so their prior values could not be independently read.
  Deployed Preview `dpl_6gvCtEgdzcR3ToUDq2fGGg2KPxLf` with explicit runtime
  overrides `AGENTPROOF_NAVIGATION_PROVIDER=openai`,
  `OPENAI_MODEL=gpt-6-luna`, and the stable GitHub callback; build was Ready.
  Repointed the stable Preview alias to this deployment. Browser-run public
  Flask #5917 analysis completed, showing three goals and exact-commit code
  and test links. The private fixture remains analysis OFF; its consent notice
  explicitly describes bounded private goal/code transmission and retained
  summaries/paths/commit references. Await action-time user confirmation of
  private-data transmission and whether the repository should return to OFF
  after the single test. No private model request or production code deploy.

- 2026-09-25 private PR #10 live test: owner confirmed that private analysis
  should remain ON. Preview Settings PATCH failed with HTTP 401 because its
  request omitted `tenantId`, while the settings route requires it for session
  verification; no product code was changed to bypass this. Using the owner's
  authorized Supabase SQL editor, called the existing exact-target grant RPC
  for `RengGyu/agentproof-evaluation-fixtures` only. It returned
  `analysis_enabled=true`, consent `2026-09-24.v1`, saved reports true, comments
  false; refreshed Preview dashboard displayed Analysis on. A signed-in
  browser request for private PR #10 returned HTTP 200 and rendered three
  review cards. The main code and test files were found, and the code link at
  exact head `529990be3b158e16afbdca0fcc44f9579216aea3` opened. However,
  the introductory PR text became a spurious `Review goal at source offset 34`
  card with README as first inspection; the explicit `unknown/repository`
  fallback was not visible in the main goal heading (only condition offsets);
  code/test links start at line 1 rather than the relevant changed lines.
  The report separates generic suite success from individual-test execution,
  but describes private check metadata as `Public`. Manual analysis appeared
  in local Recent, while the dashboard showed no saved event report, so event
  persistence was not verified. Private analysis remains ON as requested.
  No PR comment, new commit, push, production code deployment, or product-code
  change was made. Remaining work: fix the settings PATCH session mismatch and
  investigate the goal presentation/first-location quality without tuning to
  this one fixture.

- 2026-09-25 private PR live-defect package (local only): Settings PATCH now
  resolves an omitted tenant id from the opaque durable session; explicit tenant
  binding, owner/admin role, same-origin checks and action-time private consent
  remain enforced. Introductory graph spans without a bound requirement no
  longer create offset-only goal cards; grouped requirement text retains the
  conditions/fallback in canonical order. Diff navigation tracks actual side
  line coordinates and picks a goal-term/identifier candidate line, including
  inside added files; evidence grades remain unchanged. The optional edge line
  is metadata only, validated against chunk bounds and the generated graph;
  signed persistence and dashboard projection retain the location. Existing
  graph shapes remain accepted. First-change links now skip leading context.
  GitHub/verifier collection wording is visibility-neutral; related test fixture
  copy was updated without changing expected evidence outcomes.
  VERIFIED: initial focused regressions 5 failed/104 passed, plus added-file
  location regression red; final full suite 3,101 passed/74 skipped (225 files
  passed/4 skipped), typecheck, build and diff check passed. Tests cover consent,
  member denial/cross-tenant rejection, goal conditions, code/test line anchors,
  signed roundtrip, raw-source exclusion and forged location rejection.
  Manual Analyze stores sanitized browser Recent history; dashboard reads
  server saved reports/jobs from the event flow. No broken persistence contract
  found, so no new manual persistence was added. Candidate locations remain
  lexical navigation hints; usefulness on the actual private PR needs Preview
  retesting. Remaining live checks: deploy authorized Preview candidate, save
  settings through the owner UI, and rerun/review the private report. This task
  performed no consent change, private content collection, paid API call,
  commit, push or deployment. Logs: /private/tmp/private-pr-full-final.log and
  /private/tmp/private-pr-build.log. Earlier full run found 16 stale wording
  assertions, corrected before the final full run.

- 2026-09-25 Preview navigation follow-up (local only): test-writing goals
  prefer an available test as Inspect first; implementation goals retain code
  first. Equal goal-word/identifier matches prefer body lines over import or
  comment lines, while stronger import-specific matches retain their priority.
  Default first-change anchors skip added/deleted blank lines. First inspections
  are excluded from duplicate test/other-change lists. Existing exact-commit,
  line-boundary and evidence-grade rules remain in place. Analyze guidance now
  accepts GitHub PR URLs and explains connected private repositories, Analysis
  ON and consent. Card count is grouped goals; the priority count is individual
  unclear requirements, so 2 cards versus 3 requirements is not a counting error.
  VERIFIED: first-selection/import-tie and blank-anchor/duplicate regressions
  observed red then green; 10 focused files/162 tests passed, typecheck and diff
  check passed. Coverage includes implementation-first non-regression, a lone
  test goal, signed dashboard roundtrip, exact revision/line validation, and
  Markdown exports. Log: /private/tmp/private-pr-goal-final.log. Full suite/build
  not repeated for this bounded follow-up. Remaining: Preview validation of the
  new first link and copy; no external call, deploy, commit or push performed.

- 2026-09-25 test-goal line acceptance rework (local only): previous regression
  used an explicit function identifier shared by import and assertion, covering
  only a tied lexical score. It missed import-only matches and the projection's
  fallback to the evidence item's first-change line when no goal-specific line
  existed. Live routing between those paths was not inspected in this local-only
  package. A synthetic import-only match now reproduces the wrong precise link.
  Test-focused goals retain a line only with a goal-word/identifier match in a
  recognized test declaration/call/assertion. Optional text-free lineBasis
  metadata records that navigation basis; generated-boundary validation rejects
  forged basis/line pairs. Without it, test-goal items open the analyzed commit's
  file without a fragment and explicitly state that no goal-specific test body
  line was established. Old graph shapes remain readable but lack that basis,
  so they also avoid a precise test-goal line. Evidence grades are unchanged.
  VERIFIED: import-only regression red then green; focused 9 files/105 tests,
  typecheck and diff check passed. Checks include real body matching, first
  implementation goal, exact revision/line, signed dashboard roundtrip,
  old-shape handling, forged metadata rejection and no raw source in the graph.
  Log: /private/tmp/private-pr-line-final.log. Remaining: Preview acceptance
  check; no external calls, private collection, deployment, commit or push.

- 2026-09-25 Preview private-PR acceptance: deployed the local candidate to
  Preview `dpl_8djka9uZg81TMQicvNCqtgucXfCa` (READY) and repointed only the
  stable Preview alias; Production was unchanged. In the signed-in owner UI,
  fixture Settings saved an OFF→ON roundtrip for Saved reports without the
  previous 401, and a reload confirmed Saved reports and Automatic analysis ON,
  comments OFF. Manual private PR #10 analysis completed and remained in local
  Recent after reload. The report had two bounded PR-author goal cards, no
  introductory offset-only goal, the `unknown/repository` fallback, a first
  implementation link at exact head L5, and its fallback test link at L19.
  The test-writing goal now opens the exact-commit test file without a misleading
  L4 import anchor and says that no goal-specific test-body line was established.
  Private check metadata uses visibility-neutral wording and distinguishes
  suite success from individual-test execution. Dashboard event reports stayed
  empty: manual Recent and automatic event persistence are separate flows, and
  no new Preview-targeted PR event occurred, so live automatic persistence is
  **unverified**. No PR comment, commit, push, Production deploy, or webhook
  reconfiguration was performed.

- 2026-09-25 automatic-analysis timing (local only): queued PR and completed-
  check events now coalesce by PR head; an in-progress/completed head is not
  re-enqueued by another event. The worker waits at least 45 seconds for CI
  registration, keeps known pending checks queued, and permits no-CI analysis
  after the initial wait. New heads remain separate; existing exact-head and
  consent boundaries remain. VERIFIED: focused webhook/queue/worker tests
  218/218, full suite 3,111 passed/74 skipped, typecheck, build, and diff
  check passed. New durable queue migration
  `202609250001_automatic_analysis_once_per_head.sql` is local and unapplied.
  The GitHub App webhook currently points to Production, not Preview; the
  worker cron is daily, so prompt automatic report availability is not yet
  established. No commit, push, deployment, DB change, paid call, or live
  automatic PR event test was performed.

- 2026-09-25 event-driven automatic wake (local only): accepted signed PR and
  completed-check webhooks now schedule a post-response wake for their exact
  queued head after the 45-second CI discovery window; a processing/check
  race also schedules a wake. Atomic claim and once-per-head state prevent
  duplicate paid analysis. The daily cron is recovery, not the normal trigger.
  VERIFIED: webhook/queue/worker tests 223/223, typecheck, production build,
  and diff check passed. Deployment, unapplied queue migration, and a live
  GitHub event remain to verify; no commit, push, DB change, or paid call.

- 2026-09-25 Production automatic-analysis acceptance: applied the exact
  `202609250001_automatic_analysis_once_per_head.sql` SQL in the linked
  Supabase project (service-role-only enqueue verified). Full suite: 3,116
  passed/74 skipped; typecheck, build, and diff check passed. Preview
  `dpl_26TeqMd22heuXmW8Kwm5kg4CUz3J` and Production
  `dpl_ioX2LL68PbBB3jtZjAemJMnJnJMg` reached READY; Production alias is
  `agentproof-pearl.vercel.app`, matching the GitHub App webhook. Private
  fixture PR #37 (`ac29458d`) produced signed PR/check deliveries, an
  event-woken queue job that completed once at 00:45:53 UTC, and one saved
  report visible in the signed-in dashboard with an exact-commit code link.
  Re-running CI on the same head succeeded (attempt 2) without creating a
  second analysis job or incrementing its one worker attempt. The dashboard
  header said `Checks: Unknown` while expanded CI evidence said `CI passed`;
  display consistency remains unverified. The test PR remains open/draft.
  No AgentProof commit or push was performed. The SQL was applied through
  Supabase SQL Editor, not migration-history tooling.

- 2026-09-25 Production migration-history and report-display recovery:
  confirmed the four September migration objects already existed in the
  linked Supabase database, then recorded versions `202609220001`,
  `202609240001`, `202609240002`, and `202609250001` in
  `supabase_migrations.schema_migrations` in one guarded transaction; a
  follow-up query returned all four. Preserved internal JSON status enums,
  but replaced user-visible Unknown/Partial verdict copy with observed check
  results or specific missing-evidence explanations across dashboard,
  Markdown, Slack, and saved-summary presentation. Full suite 3,119 passed/
  74 skipped; typecheck, build, and diff check passed. Production deployment
  `dpl_ASqa3zZVqXcDbHXRbHBRg9mtM6H3` reached READY and aliased to
  `agentproof-pearl.vercel.app`. Signed-in fixture PR #37 at exact head
  `ac29458d` displayed `Checks: CI passed` and only `CI passed` in expanded
  checks, with no misleading Verification/Unknown/Partial badge. This reused
  the saved report and made no paid analysis call. Source changes remain in
  the shared worktree; no AgentProof commit or push was performed.

- 2026-09-25 Recovery source checkpoint: selected the Production source,
  tests, config example, and four applied September SQL migration files for
  public Git; excluded local Supabase CLI temp files and two operational logs
  (`docs/deployment-smoke.md`, this work log) because they contain internal
  deployment/project details. Added `supabase/.temp/` to `.gitignore`.
  Fresh verification before commit: 3,119 tests passed/74 skipped, typecheck,
  production build, and staged diff check passed. Committed as `8542df4`
  and verified remote branch `codex/recover-bounded-target-20260913` points
  to full SHA `8542df46d1184de5e15ab4aeb42b7a5c576bf833`. Production
  remained on the previously READY deployment. A signed-in owner reopened
  private fixture PR #37, saw `Checks: CI passed` with no unknown lint/type
  verdict, and followed its exact-head code link to GitHub successfully.
  This reused a saved report; no new paid analysis or fresh webhook event was
  run. Only the two excluded operational logs remain modified locally.

- 2026-09-30 Local PR summary marker and account-deletion rollout check:
  recent PR choices now mark a same-head browser-local summary; the selected
  PR and the Analyze Recent list show its local save time; the PR also links
  to Analyze Recent. This is not a
  tenant saved report, and older heads or evicted local history are not marked.
  Focused account/PR tests: 44 passed/11 skipped; latest focused UI tests:
  24 passed. Final full suite: 3,244 passed/85 skipped;
  typecheck, build, diff check passed. The account-deletion SQL integration
  suite was skipped because PGlite is absent. The new SQL migration's remote
  application is unverified; Supabase CLI has no access token or linked
  project, and the available in-app browser requires owner sign-in. Production cron returns 401
  without its secret, confirming the protected route only, not a successful
  deletion continuation. No migration, env change, cron execution, deployment,
  commit, push, or paid analysis occurred.

- 2026-09-30 Account-deletion cause recheck (local diagnostic prepared):
  user authorized re-investigation before changing the two Production claim
  store overrides. Production status GET still reports storage_setup_required.
  The primary Supabase project is Healthy; its installation-claim and deletion
  state tables exist, with the claim table showing an estimated 0 rows. This
  does not establish the separate configured store's data or HTTP 404 cause.
  Prepared a temporary owner-validated GET diagnostic in personal-account-
  deletion.ts and its test: existing status-only SQL verifies the owner without
  session renewal or data DML; a bounded claim GET records only HTTP status and
  fixed error classification, never URL/key/token/rows/raw error text. VERIFIED:
  focused 33 tests, typecheck, production build, diff check. Automatic approval
  review rejected secret-URL dialog access and Production log inspection;
  Vercel Secret values are also non-readable after creation. User subsequently
  explicitly approved the two-file commit/push and diagnostic deployment.
  VERIFIED: commit 2adda6d7 pushed to main; Vercel deployment
  EMKpAWbYfawnGjXibURg7hZ5qtB5 is Ready/Production and has the current
  agentproof-pearl.vercel.app domain. Live status GET still reports
  storage_setup_required. No diagnostic event matched the bounded deployment
  search. The web session is signed out; normal GitHub re-login selected
  RenggyuSub but returned github_oauth_callback_failed. This blocks the
  owner-authenticated diagnostic; neither the legacy 404 cause nor the
  requested setting correction is established. Remaining: authorize bounded
  investigation of the newly encountered OAuth failure, restore the existing
  owner session, classify the live 404, and then decide the setting correction.
  No environment change, account deletion, or paid analysis in this recheck;
  unrelated local changes were excluded from the commit/deployment.
  Follow-up VERIFIED: a bounded current deployment log search returned
  github_oauth_callback_failed with stage=tenant and
  error=TenantAccountStoreError. Local regression reproduced the all-store
  deletion configuration gate blocking an existing identity before lookup.
  Existing-owner login now checks its identity first; the full deletion-store
  gate remains for new provisioning and deletion. The self-service identity
  lookup now uses the existing boolean-only deletion-state RPC instead of a
  direct HEAD against the marker table. Supervisor source review found that
  migration 202608040004 grants service-role SELECT after the earlier revoke;
  a direct-read permission failure is therefore not an established live cause.
  Corrected the explanatory comment without changing runtime behavior. Changed only
  tenant-accounts.ts and its test, plus this entry. VERIFIED: 5 focused files,
  74 tests, typecheck, and one production build passed. Self diff review done.
  UNCLEAR: the safe stage/error event does not distinguish normal login from
  deletion-status login; no raw callback/session data was inspected. Live
  recovery after this local fix and the legacy claim-store 404 classification
  still required an authorized deployment and existing-owner sign-in at the
  local handoff. After explicit user approval, only tenant-accounts.ts and its
  test were committed as 3b315343 and pushed to main. VERIFIED: Vercel
  6eAxmjgAdEDgPniHEtHzvzT6usf4 is Ready/Production on the operating domain.
  GitHub selected RenggyuSub; the callback reached /dashboard and its authenticated
  Account menu exposes Log out and Delete account. The prior login failure is
  resolved in this live smoke. Deletion status still reports unavailable. The
  owner-authenticated diagnostic for this deployment returned HTTP 404 with
  classification=unknown. This establishes the legacy endpoint response, not
  an empty database or a table/schema-cache cause. No environment/DB change,
  account deletion, paid API call, or new follow-up work was performed.

- 2026-10-01 Shared mobile workspace (Production deployed; physical-phone
  install blocked): the Capacitor app now uses
  the existing dashboard, PR/commit browser, analysis workspace, saved-report
  quick/detail views, repository settings, activity, logout, and account-
  deletion screens through a native bearer-only transport and per-session
  memory storage. Web and native routes share server handlers while preserving
  source-specific auth, CSRF, tenant, consent, freshness, and copy boundaries.
  TDD red evidence included the new native runtime consumer tests failing
  before the shared runtime was supplied (1 PR-browser failure and 2 dashboard/
  analysis failures); the completed focused runs passed 58 tests. VERIFIED:
  root/mobile typechecks, full suite 3,279 passed/86 skipped, root production
  build, production-origin mobile build, and iOS/Android Capacitor sync passed.
  Both native asset trees byte-match `mobile/dist` and contain the mobile
  repository/activity/PR/analyze endpoints. At 390x844 the production-bundled
  sign-in, current report, and expanded detailed evidence had no horizontal
  overflow or new console error. At the initial sandbox check, native
  compilation was unverified because JDK/CoreDevice access was blocked; the
  subsequent checks below used the already-installed JDK, Xcode iOS SDK, and
  CocoaPods dependencies. The mobile build also reports existing Vite
  deprecation, Node-crypto externalization, and >500 kB chunk warnings;
  production rendering was directly checked despite those warnings.
  Release recovery continuation (2026-10-01): existing Vercel CLI 59.23.1
  authentication was confirmed as `renggyu`. The current immutable production
  rollback target is deployment `dpl_5EU2JeJx7pviGPoufnBccUD9EWQ5`,
  `https://agentproof-3unzh6yss-renggyus-projects.vercel.app`, READY on commit
  `3b3153433674b81d8a6e23730ad79ed72846728f`, with
  `agentproof-pearl.vercel.app` as an alias. Read-only checks against that
  deployment returned 200 for `/` and `/integrations`, 200 for webhook status,
  401 for operator status and unauthenticated mobile session/repository/report
  routes, 405 for `GET /api/analyze`, and 401 for unauthenticated
  `POST /api/analyze`. New mobile activity, pull-request, and analyze routes
  returned 404, so they are not in current production.
  The initial read-only `agentproof_paid_budget('config')` gate returned
  `allowed=false, reason=invalid_config`; the denied response did not include
  the config, so model-price mapping was unknown at that stage. Production
  promotion was NO_GO pending the correction recorded below.
  Packaging follow-up: the first CLI request was rejected at 26,781 files; a
  compressed retry was stopped after 144.2 MB of a 576.9 MB archive uploaded.
  No partial Preview record was found in the subsequent read-only Preview list;
  Vercel-side temporary upload cleanup was not independently verified.
  After explicit `.vercelignore` exclusions for Gradle caches, node_modules,
  native build/Pods outputs and signing artifacts, the dry-run manifest was
  400 files / 6,332,255 bytes (270 ignored); it retained mobile UI, shared
  handlers and new mobile API routes while excluding `.env` paths and APKs.
  The Preview upload was 2.5 MB and created READY candidate
  `dpl_DZoVorW6Hby2A9FTSDV6d52y6jgf` at
  `https://agentproof-5e0wbfqvj-renggyus-projects.vercel.app`.
  On Preview, `/` and `/integrations` returned 200, `GET /api/analyze` 405,
  existing mobile session/repositories/reports returned 401, and new activity,
  pull-request and analyze routes returned JSON 401 for anonymous and
  syntactically shaped nonexistent mobile sessions; repository-settings
  returned JSON 401 for the shaped invalid session. The native
  analysis handler resolves mobile auth before `withPaidAnalysis`; no paid
  request was sent. During that initial Preview step, Production remained on
  the recorded rollback target; no production promotion or DB change occurred.
  VERIFIED: Android `assembleDebug` succeeded with the existing Android Studio
  JDK/debug signing setup. Artifact:
  `mobile/android/app/build/outputs/apk/debug/app-debug.apk` (4,346,465 bytes,
  SHA-256 `1c54a7708f94f53207abbbfc33a7051cab1d46e784b03a8a20738047878c0396`).
  The APK includes `https://agentproof-pearl.vercel.app` as its production
  server origin.
  Xcode generic-device build succeeded from `App.xcworkspace` with
  `CODE_SIGNING_ALLOWED=NO`; unsigned output is
  `/private/tmp/agentproof-ios-derived-20261001/Build/Products/Debug-iphoneos/App.app`
  (`app.agentproof.mobile`). `xcrun devicectl` lists the registered iPhones as
  unavailable and `adb devices -l` found no attached Android device, so no
  signing-to-device, install, launch, or real-phone usability is verified.
  The existing local Vercel login was used only for read-only identity and
  deployment metadata; no secret values were read or exposed. No account
  mutation, store submission, or physical-device install occurred.
  Direct owner-requested continuation: a signed-in, read-only Supabase query
  established the exact failure: `validUntil=2026-09-30T15:00:00Z` had expired;
  the `Asia/Seoul` zone and recorded ledger zones were valid. Official Luna
  standard prices were rechecked at
  `https://developers.openai.com/api/docs/models/gpt-6-luna` ($0.10 input/$0.50
  output per million tokens). A guarded singleton update changed only
  `validUntil` to `2026-10-31T15:00:00Z` (November 1, 00:00 KST); the pinned
  accounting FX `1500`, per-call reservation `100`, prices, zone, pause state,
  ledger records, and existing 30,000/50,000 KRW policy were preserved. Fresh
  postcheck returned `budget_config_ready=true`, `not_expired=true` and the
  unchanged monetary fields. This is not a provider invoice or live FX claim.
  A new production-environment candidate was built without aliasing, then
  passed 10 anonymous/nonexistent-session boundary checks before promotion.
  Production alias `agentproof-pearl.vercel.app` now resolves to READY
  `dpl_JC6hnmmNgVyjeHDA4N7C4Vi6yXeX`,
  `https://agentproof-9capu47ul-renggyus-projects.vercel.app`; the prior
  `dpl_5EU2JeJx7pviGPoufnBccUD9EWQ5` remains the rollback target. After
  promotion, 12 page/auth-boundary checks passed with no failures. No paid
  analysis validation request, environment-variable change, schema migration,
  commit, push, or store submission was made.
  Existing certificate/profile signing succeeded without provisioning updates:
  `/private/tmp/agentproof-ios-signed-20261001.9Yqwy8/Build/Products/Debug-iphoneos/App.app`.
  `codesign --verify --deep --strict` passed, team `4KPZHMGHB2` and bundle ID
  `app.agentproof.mobile` match; bundled index SHA-256 matches `mobile/dist`.
  Remaining blocker: fresh CoreDevice checks still report both registered
  iPhones unavailable, and Xcode Devices explicitly shows Disconnected with
  no physical run destination. Phone install/launch and authenticated paid
  mobile analysis remain unverified; connect the intended phone to proceed.
- Owner-requested phone installation at `2026-10-01 21:27 KST`: the connected
  physical iPhone 16e was already paired with Developer Mode enabled. Reused
  the signed bundle above; fresh strict signature verification passed and its
  bundled index SHA-256 matched `mobile/dist/index.html`. CoreDevice installed
  `app.agentproof.mobile` successfully, then launched it in the foreground at
  `21:27:48 KST`. The app process was still running at `21:28:35 KST`.
  An Xcode device screenshot at `21:28:55 KST` visibly showed the AgentProof
  initial screen and `Continue with GitHub` button, not a blank screen.
  Evidence: `/Users/jeonggyuju/Desktop/Screenshot 2026-10-01 at 9.28.55 PM.png`.
  Installation/launch/initial rendering on this iPhone are now verified; login,
  repository selection and paid mobile analysis were not attempted. No product
  source, device security settings, provisioning, backend data, or deployment
  was changed in this continuation.

### 2026-10-01 — Populated personal-account live validation (purge/re-login verified)

- Request/scope: pause mobile work; directly validate populated-account deletion,
  account isolation, and scheduled cleanup using a new private RenggyuSub repo/PR.
  Fixture: `RenggyuSub/agentproof-account-verification-20261001`, PR #1,
  repository ID `1398990483`; analysis/comments remain disabled. No paid calls,
  product-code edits, deployment, schema changes, or other-account writes.
- VERIFIED: normal OAuth and repository connection; saved-report setting persisted
  across reload and was restored; real PR metadata/head read; unauthorized auth
  attempt rejected and one failure audit event persisted/read; foreign-tenant
  repository read denied. Five focused API/cron test files passed: 64 tests.
- VERIFIED: offline summary-boundary validation passed for explicitly synthetic
  `imported_unverified` report JSON (all checks unknown). A guarded INSERT created
  two session-only rows in test tenant `acct_e8119be8ab514fdd99e7a58023416c85`:
  `account-db-fixture-20261001-v1` and an expired, stale counterpart
  `account-db-expired-fixture-20261001-v1`. Owner report API returned the active
  fixture. This is lifecycle evidence, not evidence of a completed PR analysis.
- Owner-approved execution: source inspection established that reading an expired
  report performs immediate scoped deletion. A guarded INSERT recreated only the
  expired synthetic row; it was not read through the report API before cron.
  Manual Vercel report cleanup logged GET 200 at `2026-10-01T04:23:25.130Z`.
  Fresh DB postcheck showed zero expired reports, one active synthetic report,
  and one connection: the expired fixture was removed, the active one preserved.
- Manual session cleanup logged GET 200 at `2026-10-01T04:27:57.306Z`.
  Preflight had zero pending self-service deletions, expired receipts, cost rows
  older than 90 days, or expired/revoked sessions with retained credentials.
  This proves a successful manual invocation, not removal of a nonzero session
  target or execution by the daily scheduler. No analysis-job cron was run.
- Final confirmation: the initial click was blocked by automatic safety review;
  after the owner explicitly reaffirmed immediate deletion, the same UI action
  succeeded without a workaround. The page confirmed deletion. A read-only
  assertion checked all 18 public AgentProof tables containing `tenant_id`:
  zero rows for the old account in every table. Explicit account/report/session/
  connection counts were `0/0/0/0`; all three old stored sessions were removed.
  Reference tenant connections remained four. Old report lookup and old-tenant
  repository access were denied.
- Normal OAuth explicitly selected RenggyuSub again. Fresh owner-session API
  returned `signedIn=true`; repository/report APIs returned empty arrays. Old
  tenant and reference-tenant repository reads were denied from the fresh login.
  Repeating the read-only DB assertion after OAuth still returned 18 empty old-
  tenant tables and four reference connections: no old data resurrection.
  GitHub PR #1 remains Open. Coverage limits: an independent browser retaining
  an old cookie, live foreign-account deletion denial, removal of a nonzero
  expired-session target, and the automatic daily scheduler were not exercised.
- GitHub repo/PR stay intact. Clipboard timing inserted
  a non-secret prior Korean utterance in the first private fixture commit; a second
  commit corrected the README before PR creation. Original private history remains.

### 2026-10-01 — Retained-cookie revocation and scheduled cleanup preparation

- Request/scope: directly revoke all AgentProof sessions for the disposable
  RenggyuSub account, leave cleanup targets, and verify scheduled (not manual)
  report/session cleanup. Mobile work remains paused; other accounts, schema,
  permissions, paid analysis, and analysis-job cron are outside this package.
- Verified identity: public GitHub login `RenggyuSub`, numeric ID `247369096`,
  now owns `acct_5649f2cc2d384a6d80fc737f7343aa6a` after the earlier deletion.
  Initial DB state: one owner, one active session, zero repository connections.
- The existing browser returned `signedIn=true` before a guarded, account-only
  DB update set `revoked_at` on every unrevoked session. Result: total/active/
  revoked sessions `1/0/1`. No browser logout, cookie clearing, credential
  copying, or fabricated authentication was used. Reloading that browser
  returned `signedIn=false`; its protected report API returned 401, confirmed
  by Vercel request log `jmmkh-1790835938571-352939c48d5b` (previously 200).
  This exercises a retained cookie after server-side revocation, not a distinct
  browser's end-to-end account-deletion replay. No new product code was needed.
- One revoked session's existing encrypted credential fields were deliberately
  retained as the session-cleanup target; only counts were read, never values.
  A guarded INSERT added two already-validated, `imported_unverified` synthetic
  reports to this test tenant: `session-cron-active-fixture-20261001-v1` and
  `session-cron-expired-fixture-20261001-v1`. Both have no share token. These
  are DB lifecycle fixtures, not newly generated analysis or a normal report
  creation-path test. The expired report was not read through the report API.
- Read-only baseline at `2026-10-01T06:30:54.03704Z`: active control 1, expired
  fixture 1, active sessions 0, credential target 1; other-account expired
  reports/credential targets both 0; reference-account connections remain 4.
- Follow-up authorization: align local/deployed source, update the two cleanup
  schedules, and verify everything. The subsequently authorized archive read
  compared production source in memory only: 1,553 non-binary files matched
  local hashes. Three native APK/AAB artifacts were found in the old archive.
  Fixing five directory-ignore patterns in `.vercelignore` removed recursive
  native build/cache inclusion; no local artifacts were deleted.
- Candidate `dpl_9Ph4MYYG49VfEDg3bxXFeVaxAW7o` is build `READY`. Its actual
  uploaded archive has 390 regular files, all matching local SHA-256, three
  empty directories, and no forbidden credential/native-artifact paths.
  `vercel.json` sets reports to `0 9 * * *` and sessions to `15 9 * * *`
  (18:00/18:15 KST daily, subject to Hobby scheduling jitter). Analysis-job
  cron remains `0 5 * * *`; no environment or permission changes were made.
  Focused cleanup/auth tests passed 16/16 before deployment. Candidate smoke
  checks passed for session status, two public pages, nine unauthenticated
  protected routes, and two fake-native-token mutation requests. An initial
  settings smoke payload returned 422; correcting only the test payload to
  the existing schema verified its 401 authentication gate.
- The original real credential target was already cleared by 07:48 UTC; its
  execution provenance is unknown. A guarded account-only update at
  `2026-10-01T08:07:39.485858Z` put a clearly non-secret, non-token synthetic
  cleanup marker in the already-revoked session, without enabling login.
  Read-only baseline at `08:12:59.593128Z`: active control 1, expired fixture
  1, active sessions 0, credential target 1, reference connections 4; all
  other-account cleanup targets, pending self-service deletions, expired
  receipts, and budget records older than 90 days were zero. The operator
  editor now contains only a read-only aggregate query for later comparison.
- Initial promotion was rejected by automatic safety review and was not
  bypassed. The owner then explicitly approved the specified production/cron
  activation. Promotion succeeded at approximately `08:29:34Z`; both the
  production alias and project production/active-cron deployment IDs now point
  to `dpl_9Ph4MYYG49VfEDg3bxXFeVaxAW7o`. The actual active cron definitions
  confirm reports `0 9 * * *`, sessions `15 9 * * *`, analysis unchanged.
  Production smoke: session status/public dashboard/analyze 200, protected
  reports 401. Read-only baseline at `08:31:24.066452Z` still has active
  control/expired report/credential target `1/1/1`, active sessions 0, all
  other cleanup targets 0, and reference connections 4.
- Pending: actual scheduled-run proof. Before the new scheduled hour, the
  candidate's cleanup request logs contain only the two anonymous 401 smoke
  requests at approximately `08:11Z`, not successful cleanup executions.
  Automatic safety review initially rejected a bounded, current-chat,
  15-minute read-only follow-up. The owner subsequently explicitly authorized
  that monitoring and asked for autonomous completion within this scope.
  Heartbeat `agentproof` ("AgentProof 예약 정리 실행 확인") was created and
  verified ACTIVE at `08:54:37Z`, returning to this chat every 15 minutes for
  up to eight runs. It reads only the two cleanup logs and fixture aggregates,
  stays quiet without actionable changes, and stops on completion or a genuine
  verification failure by `10:30Z`. No new chat or subagent was created.
  Fresh logs at `08:55Z` still show only the two prior 401 smoke requests.
  No authenticated cron/manual Run, paid analysis, commit, or push occurred.
- First heartbeat (`09:09Z`): report cleanup logged GET 200 on this deployment
  at `09:03:28.230Z`, request `lrwkk-1790845408230-c54ecb2d4329`.
  Repeated log rows share that ID and represent one request, not multiple runs.
  Read-only DB check at `09:10:22.679723Z`: expired fixture `1 -> 0`, active
  control 1, credential target 1, active sessions 0, reference connections 4;
  other cleanup targets remain 0. No manual cleanup was sent. The CLI exposes
  neither cron-schedule headers nor user-agent, so scheduler provenance is
  inferred from the active schedule/timing, not directly verified by a header.
  Session cleanup and full completion remain pending. An initial log query
  timed out; a bounded retry and exact-request lookup succeeded.
- Owner-requested residual inspection at `09:41:55.604338Z`: the fixture
  account has one session row, revoked sessions 1, active sessions 0, exact
  synthetic marker matches 1, unexpected access-ciphertext rows 0, refresh
  credential rows 0, and cleanup targets 1. No credential values were read.
  This remaining target is the deliberately inserted non-token test marker,
  not a live OAuth credential. The cleanup implementation clears credential
  fields/refresh leases on expired or revoked GitHub sessions; it does not
  delete the session row. The marker should be zero after successful cleanup,
  while the revoked metadata row may remain under the existing lifecycle.
  The same operator editor now contains an expanded, read-only 17-metric
  query retaining all original monitoring counts plus these identity checks.
- Completion inspection at `09:58Z`: session cleanup logged GET 200 on
  `dpl_9Ph4MYYG49VfEDg3bxXFeVaxAW7o` at `09:52:54.108Z`, request
  `28pgq-1790848374108-e66fe6db1c63`; duplicate log rows were deduplicated.
  Read-only DB assertion at `09:58:36.257543Z`: credential targets and exact
  synthetic marker matches both `1 -> 0`, expired fixture 0, active control 1,
  active sessions 0, reference connections 4, unexpected access/refresh
  credential rows 0, and all other monitored cleanup targets 0. Total/revoked
  session rows remain `1/1` by design: this job clears credential fields and
  refresh leases, not session metadata rows. No authenticated manual request,
  Vercel Run, or new DB write was performed. Both cleanup paths now have
  successful request evidence and matching DB effects. Scheduler origin is
  still inferred from active production schedules and timing, not a directly
  exposed request header. The session run falls within the Hobby scheduled
  hour documented by Vercel; the earlier pending state was not evidence of a
  cleanup failure. The previously authorized temporary observer was paused
  after meeting its completion criteria; production cron schedules stay intact.

## 2026-10-01 — Web PR workspace and retained report versions

- Request/scope: in-place automatic PR URL analysis, one repository selection, readable PR rows and real report status/history; existing tenant signed/sanitized storage only. Preserve shared native runtime behavior and all pre-existing dirty recovery work. No commit, deployment, live provider/GitHub call or production migration.
- Implementation: web-only dashboard generation endpoint reuses authentication/CSRF/budget and report validation; persistence acknowledgements control Saved status. New nullable-expiry migration retains each durable PR generation without extending old rows. Repository history reads are paginated and previous versions remain available. Existing account deletion/TTL cleanup boundaries remain in use.
- Status: implementation and final diff review complete. Complete report shape/snapshot matching and late-response isolation are covered. Local SQL tests include same-head history, expiry, rollback and account deletion. Typecheck (also the project's lint command), production build and whitespace check passed. The single final full-suite run recorded 3,334 passed, 66 skipped and one obsolete TTL-query expectation failure; after updating that expectation to include retained rows, its full 7-test route file passed. No second full-suite run. Logs: `/private/tmp/agentproof-pr-final-suite.log`, `/private/tmp/agentproof-pr-query-regression.log`, `/private/tmp/agentproof-pr-typecheck.log`, `/private/tmp/agentproof-pr-build.log`.
- Production rollout (user approved 2026-10-02): applied only `202610010001_retained_pr_report_versions.sql` to Supabase `plfqpwuujbrqosijsvhg` in a guarded transaction and registered that migration. Nullable expiry and the validated identity constraint are present; the RPC body matches the reviewed source after whitespace normalization. Existing report count stayed 1 and the complete-row fingerprint stayed `8a0292908894beb2c436993f1242947f` (no content, expiry or stale-state rewrite). RLS, personal deletion/write guard and prior-version trigger remain present. Existing direct function EXECUTE grants to anon/authenticated were observed; neither role has table INSERT access, no report policies allow access, and the function remains SECURITY INVOKER. These grants were not broadened; PUBLIC EXECUTE is absent and service_role EXECUTE remains available.
- Web release: built production candidate `dpl_DxEy62CBxP5ZJx4Bm16mKAbqhGVK` without domain promotion, then promoted after DB and candidate checks. `https://agentproof-pearl.vercel.app` now resolves to that READY deployment (`https://agentproof-fsrci9dso-renggyus-projects.vercel.app`). All 392 regular uploaded source files match local SHA-1 content hashes, including the new PR workspace, retention paths and web routes. Advisory mode and all three production cron schedules are unchanged. Prior production `dpl_9Ph4MYYG49VfEDg3bxXFeVaxAW7o` is the web rollback target; the additive migration should remain if rolling back the web.
- Release checks: production home HTTP 200; unauthenticated PR list, report history and valid-URL generation requests return 401, malformed generation input returns 400. Existing GitHub account login succeeded; the actual 20-PR list, single repository selector and in-place PR selection were verified in Chrome and a screenshot. Live read-only GitHub collection occurred through the dashboard. No paid analysis, new production report fixture, regeneration, account deletion, commit or push was performed. Production end-to-end generation/save/history remains unexecuted; its behavior has local automated evidence, not a live paid-analysis result.

## 2026-10-02 — Report reading and account inbox dismissal

- Request/scope: remove web PR commit-list clutter; add concise report summary, on-demand referenced code, mobile web polish, durable account/member inbox dismissal and report focus/loading states. Local implementation and verification only; preserve native compatibility and pre-existing recovery changes.
- Implemented: `ReportTopSummary` shows recorded changes, gaps/checks and next action for ordinary and contract reports. Default review UI hides source labels/goal offsets while stored provenance and exports remain intact. `ReportCodeViewer` requests only a saved report reference; shared web/mobile server resolves its immutable location, checks tenant/trust/current grant/private consent/installation and live repository identity, redacts bounded text and rechecks authorization before returning it. No raw code persistence or full-repository browsing.
- Inbox: new migration `202610020001_account_inbox_dismissal.sql` adds a nullable cutoff to the existing member row plus service-only RPC. Clear acknowledges durable storage before hiding prior activity; reports/jobs are retained and later events remain visible. Opening a report closes the inbox, focuses loading/result/unavailable state, and discards late responses after account access expires. Native changes are limited to route/client compatibility; no native build or installation.
- Verification: final typecheck, production build and `git diff --check` passed. One full suite: 3,383 passed, 66 skipped, 8 obsolete UI expectation failures across two files; after retaining internal/export assertions and updating the hidden-provenance/code-button expectations, those two complete files passed 128/128. No second full suite. Native client focused tests passed 6/6. Local PGlite migration/RPC tests ran in the full suite. Logs: `/private/tmp/agentproof-reading-final-suite.log`, `/private/tmp/agentproof-reading-surface-regressions.log`, `/private/tmp/agentproof-reading-final-typecheck.log`, `/private/tmp/agentproof-reading-final-build.log`, `/private/tmp/agentproof-reading-native-green.log`.
- Browser evidence: production-build UI with synthetic API fixtures only; widths 320/390/1440 have no page overflow, long code scrolls inside its own panel, code reads change 0→1 only after opening, inbox selection focuses the report, clear removes prior notifications and a future event returns while the report stays open. Logs `/private/tmp/agentproof-reading-browser-checks.log` and `/private/tmp/agentproof-reading-browser-inbox.log`; screenshots `/private/tmp/agentproof-reading-{320,390,1440,inbox}.png`. Preview remains at `http://127.0.0.1:3101/dashboard` (synthetic local data; app port 3100).
- Release prerequisite: apply the additive inbox migration before serving the new activity routes; otherwise durable activity reads fail closed. Migration, web deployment and the requested RengGyu production inbox clear are not performed by this package. No paid/model calls, live authenticated GitHub reads, production writes, commit or push. Live GitHub code retrieval and native runtime remain unverified beyond local mocked boundary/adapter tests.
- Rollout attempt (user approved 2026-10-02): uploaded production candidate `dpl_BhAqzpjHFvY6ievVPqkPWiVXX1bZ` using the existing Vercel project with `--skip-domain`; fresh inspection confirms READY at `https://agentproof-563x7iqj3-renggyus-projects.vercel.app`. It is not promoted. Stable `https://agentproof-pearl.vercel.app` was freshly confirmed to remain on `dpl_DxEy62CBxP5ZJx4Bm16mKAbqhGVK`. Production migration and inbox clear remain pending: logged-in Chrome SQL editor input is not controllable, alternate in-app browser reaches Supabase sign-in, and Supabase CLI has no management login. No SQL Run was clicked, no migration applied, and no report/job/inbox rows changed. Await user Supabase login in the in-app browser, then obtain fresh DB baseline, apply/register the migration, promote the candidate and verify/clear the requested account inbox. No commit/push or paid analysis.
- Login retry: owner explicitly authorized agent login. Chrome still shows the correct authenticated production project. Native edit-menu Select All works, but native clipboard input times out or leaves truncated/unmodified text; direct typing has no effect and Chrome tab control times out. No SQL was executed. The alternate browser's normal Supabase GitHub sign-in requires an existing password not supplied to the agent; no new permissions/credentials were created. No project-local configured DB login environment file or exported DB credential variable was found (values were not printed). Release remains unpromoted pending restored Chrome control or completed existing-account sign-in.
- Mobile operator handoff: owner supplied read-only SQL results: reports 2 / whole-row MD5 `1903c5b05af78f0aa56e647def3c338e`; jobs 369 / MD5 `5ef85cd4db3616acf98b59b8da66a9d7`; inbox column/function/registered migration each 0. Registry columns reported `version:text, statements:ARRAY, name:text`. Prepared exact additive migration plus registry insertion inside one transaction, guarded by unchanged report/job fingerprints and service-only SECURITY INVOKER checks. These are user-reported DB observations, not a direct operator verification. Migration application and production promotion remain pending the user's execution result.
- Production release: owner returned guarded transaction result `status=applied`, reports 2, jobs 369, registry version count 1. Based on that user-reported migration result, promoted READY candidate `dpl_BhAqzpjHFvY6ievVPqkPWiVXX1bZ`. Fresh CLI inspection of `https://agentproof-pearl.vercel.app` and project API both confirm that exact active production deployment. All 400 regular uploaded source files match current local SHA-1 hashes. Initial source comparison used the wrong root prefix; correcting the API's outer source wrapper yielded 400/400, with no product edit. Existing advisory configuration matches the uploaded source; live project cron definitions remain enabled on the new deployment with the same three paths/schedules.
- Release verification: external home/dashboard HTTP 200; unauthenticated activity GET, activity POST with valid same-origin empty input, and referenced-code GET each return application JSON 401 (5/5 expected checks). The independent in-app browser renders the production GitHub sign-in screen. No paid generation, native installation, commit or push. Actual signed-in code reading/report interaction remains unverified live. Requested RengGyu inbox clear is still pending: the existing Chrome session cannot expose a usable loaded workspace after refresh; its screenshot is gray. The existing control-plane runtime credential is marked sensitive and the authorized Vercel retrieval response omits its value; no protection or permission was changed and no DB request/clear was sent. Owner can perform the remaining clear through the new signed-in inbox UI.

## 2026-10-02 — Compact report summary and web reader navigation

- Request/scope: web presentation only. Reduce the top summary to recorded checks and one priority inspection; use the exact PR guide “최근 PR 20개”; separate the PR list from the report and disclose detail deliberately. Preserve report JSON, stored provenance, exports, generation/history behavior, errors and consent. No backend, DB, inbox or native package changes.
- Changed product paths: `src/components/ReportTopSummary.tsx`, `PublicGitHubDashboard.tsx`, `RepositoryCommitBrowser.tsx`, `PrEvidenceReview.tsx`, and `src/app/globals.css`. The summary distinguishes failed/pending/unrecorded/CI-only checks and incomplete collection without a global correctness or merge verdict. Web list and report switch with a Back to PR list action; the PR component stays mounted to retain selection/versions. Evidence/code, other objectives, supporting checks, report status and export controls use disclosures. Closing evidence restores keyboard focus to its toggle. Internal planner wording and repeated front-panel explanations are removed.
- Tests: new `ReportTopSummary.test.tsx`; updated `report-reading.test.tsx`, `RepositoryPullRequestWorkspace.test.tsx`, `PublicGitHubDashboard.behavior.test.tsx`, `PublicGitHubDashboard.test.ts`, `PrEvidenceReview.test.tsx`, and `pr-evidence-review-flow.test.tsx`. Initial new-behavior run failed 11 as expected; disclosure tests also failed before implementation; observed keyboard-focus loss had a failing regression before repair. Related 14-file run: 250 passed and 5 obsolete presentation expectations failed; those two files passed 34/34 after their expectations were updated. Final focus/disclosure files passed 26/26. Internal evidence/export assertions remain. No full-suite run for this UI-only package.
- Final checks: `pnpm typecheck`, `pnpm build` and `git diff --check` exit 0; own scoped diff reviewed. Logs: `/private/tmp/agentproof-compact-ui-red.log`, `agentproof-compact-disclosures-red.log`, `agentproof-compact-related.log`, `agentproof-compact-copy-regressions.log`, `agentproof-compact-focus-{red,green}.log`, `agentproof-compact-final-typecheck.log`, `agentproof-compact-build.log` (all under `/private/tmp`).
- Browser verification used only cua_repl against the production build with a local synthetic fixture (20 PRs, two saved versions, long code lines). At 320/390/1440px page width equals viewport width; summary height is 150/150/83px and report-card height 423/402/365px. Confirmed list→report→list, previous-version access, initial closed evidence, code-only horizontal scrolling, keyboard focus on code/close/back and inbox→report focus. Measurements: `/private/tmp/agentproof-compact-browser-evidence.json`; screenshots `/private/tmp/agentproof-compact-{320,390,1440}-{summary,code}.jpg`, `agentproof-compact-390-list.jpg`, `agentproof-compact-390-previous-version.jpg`. Temporary viewport was reset and verification tab closed.
- Status: local implementation complete; no remaining local blocker. Preview stays at `http://127.0.0.1:3101/dashboard` (fixture data only; app 3100). Regeneration/save behavior has focused automated evidence, not a live paid run. No production deployment/writes, live GitHub/model calls, migrations, native build/install, commit or push.
- Production release (owner approved after session routing update): created READY production candidate `dpl_A32rwjYJudhZm3MTNMsvoLkxPUUQ` / `https://agentproof-kykknoa4a-renggyus-projects.vercel.app` with domain promotion withheld, then promoted it to `https://agentproof-pearl.vercel.app`. Current alias inspection and project `targets.production` independently confirm that exact READY deployment. Previous production `dpl_BhAqzpjHFvY6ievVPqkPWiVXX1bZ` / `https://agentproof-563x7iqj3-renggyus-projects.vercel.app` is the rollback target.
- Source/config gate: previous production comparison found only the five scoped UI product files changed; other differences are related tests/generated typecheck metadata and a prior release screenshot. All 402 regular candidate source files match local SHA-1 hashes. Candidate build passed on Vercel. Advisory mode is unchanged; project API confirms the same three cron schedules remain enabled and attached to the new production deployment. No DB migration or runtime model/credential/permission change.
- Release checks: candidate home/dashboard 200 and unauthenticated activity JSON 401 (3/3). Stable production has 12/12 expected no-secret HTTP checks, including unauthenticated analyze/activity/code/report/PR protection; in-app browser reload renders the GitHub sign-in screen. The initial observer incorrectly required JSON content type for the framework's empty GET `/api/analyze` 405; the POST-only source and deployment checklist confirmed that condition was wrong. Only this GET was rechecked, returning the expected 405; app code was not changed. Original and validated records: `/private/tmp/agentproof-compact-production-smoke{,-validated}.json`. Authenticated report interactions retain local fixture/test evidence, not a live paid-analysis run. No commit, push, native install, production DB write, paid analysis, or Astra call.

## 2026-10-02 — User-approved session routing; Astra prohibited

- Scope: existing session settings and `AGENTS.md` only; no product implementation or review started. Preserve the main supervisor and shared recovery worktree.
- Settings: 잡무루나 `01a0a3be-becb-7092-aab0-508d972ca461` = `gpt-6-luna` / `xhigh` (utility/simple implementation); 구현솔 `01a09cf5-028b-78c3-8ff4-0126ba8192b3` = `gpt-6.1-sol` / `high` (complex implementation); renamed 검토아스트라 to 검토솔 `01a0a3be-9ed5-72b2-9a64-3d501484997e` = `gpt-6.1-sol` / `xhigh` (bundled read-only review).
- Verified: fresh configuration-only turn contexts directly record all three exact model/effort pairs. Turn IDs: Luna `01a0fb01-7313-7f90-af6d-f8b547cf2f80`, implementation Sol `01a0fb01-7682-7222-ac4b-822b4a1b52d4`, review Sol `01a0fb01-7025-7761-8e0d-4129538fbeb5`. Thread reads confirm the existing names and renamed review session; instruction whitespace check passed.
- Routing: Astra is prohibited, including fallback and historical labeler calls. Reuse existing implementations; request the user's help only when necessary high-performance implementation has a genuinely complex design decision. No speculative/unnecessary architecture, automatic model escalation, new sessions/subagents, product/runtime model changes, commit, push, or deployment.

## 2026-10-02 — Report history layout (design draft 07) — Claude Code

- Request/scope: user asked to apply artifact design draft "07 보고서 이력" to the web PR workspace and deploy. Web presentation only: `RepositoryCommitBrowser.tsx` (PR list + per-PR version shelf), `PublicGitHubDashboard.tsx` (split layout ≥1180px, version banner), `globals.css`, and two related test files. No API, DB, report JSON, native or generation-logic change.
- Behavior: ≥1180px shows PR list | saved-version shelf (v1…vN, Latest/Viewing, regenerate as new version) | report side by side; earlier versions show "Viewing an earlier saved version · Open latest vN". 761–1179px keeps list/shelf side by side and the existing list↔report switch. ≤760px drills list → report → shelf. Selecting a PR opens its latest available version.
- Verification: component tests 18 files 178 passed (2 obsolete row-action expectations updated, 2 new tests); typecheck and production build passed; `git diff --check` clean on touched files. Local production build with the synthetic fixture proxy checked at 375/900/1440px: no page overflow, banner/latest switching, mobile back navigation.
- Release (user requested): candidate `dpl_2Xm9mi5WJqiSCkNLkt313uKV3c7d` / `https://agentproof-8w4zc723a-renggyus-projects.vercel.app` built with `--skip-domain`, checked (home/dashboard 200, unauthenticated activity/PR/history 401, new CSS present), then promoted; stable `https://agentproof-pearl.vercel.app` confirmed on it. Only the five scoped files changed since prior production `dpl_A32rwjYJudhZm3MTNMsvoLkxPUUQ` (rollback target). Signed-in live interaction not verified. No commit, push, DB write or paid analysis.

## 2026-10-02 — Status colors, trimmed copy, cached workspace views — Claude Code

- Scope (user requested, web presentation only): status palette with shape markers; check chips and urgency on the next step; removed repeated copy and duplicated report sections in ordinary PR mode (Checks & CI, Priority files, Suggested next step, Report/Check state rows, export GitHub link, objective files repeated under "Other collected changes"; stored report and exports unchanged). PR list/history cached per repository and kept mounted across Settings (quiet refresh, no loading flash); reopened reports show from an in-page cache and are rechecked quietly (unavailable replaces it); validated code excerpts cached in memory (40, cleared on sign-out/401). Repository picker: close buttons, Cancel on private dialog, stays open to connect several, cached list with reload button, filter over 6 repos. Files: `RepositoryCommitBrowser.tsx`, `PublicGitHubDashboard.tsx`, `ReportTopSummary.tsx`, `ReportCodeViewer.tsx`, `PrEvidenceReview.tsx`, `globals.css` + related tests.
- Verification: component tests 18 files 183 passed; dependent analyze/lib tests 182 passed 6 skipped; mobile tests 14 passed and mobile typecheck; typecheck and production build passed; fixture browser checks at 1440/375 (no overflow, 0 PR requests after Settings round trip, 0 code requests on reopen, 1 repository list request across two connects).
- Release (user requested): candidate `dpl_6HLaZoiRxS3s65oLNq9X5nLaQM5X` / `https://agentproof-l7hgyd6lu-renggyus-projects.vercel.app` checked (home/dashboard 200; unauthenticated activity/PR/report/code 401; new CSS present) and promoted; stable domain confirmed. Rollback target `dpl_2Xm9mi5WJqiSCkNLkt313uKV3c7d`. Signed-in live interaction not verified. No commit, push, DB write or paid analysis.

## 2026-10-02 — Scroll panes, label scale, PR #120 evidence check — Claude Code

- Scope (user requested, web presentation only, not deployed yet): ≥761px PR list and version shelf scroll inside panels of one standard height (`--pane-height`), ≥1180px the report reader also scrolls in its own panel; visible scrollbars; mobile keeps page scroll. One label scale for repository lists (name 14/600, chips 12) via shared `RepositoryMeta` in repository strip, Settings and picker; fixed at source in `reading-workspace.css` (`.repository-tab span` 15px rule hit chips) and toggle rows 14/12. Report actions kept under the summary (reading-workspace order rule had moved them below opened evidence, producing two adjacent "Hide evidence" buttons).
- Verification: typecheck, build, component tests 183 passed, mobile tests 14 passed; fixture browser at 1440: PR list scrolled 500px with page at 0, reader scrolls independently; computed label sizes uniform; 375px no overflow.
- PR #120 (RengGyu/AgentProof) read-only GitHub API check: 135 changed files exceed `GITHUB_MAX_CHANGED_FILES` 120; GitHub returned no patch for 9 files; 108 patches exceed the 1000-char compaction; no linked issue; one CI check. Saved production report itself was not inspected.
- Release (user requested): candidate `dpl_BhM7NLRZpS3QxgdrJNBhcutQfmQu` / `https://agentproof-ngr9d9xkp-renggyus-projects.vercel.app` checked (home/dashboard 200; unauthenticated activity/PR/report/code 401; new CSS present) and promoted to `https://agentproof-pearl.vercel.app`. Rollback target `dpl_6HLaZoiRxS3s65oLNq9X5nLaQM5X`. Signed-in live interaction not verified. No commit, push, DB write or paid analysis.


### 2026-10-03 PR120 bounded evidence collection implementation
- Authorized scope: metadata pagination, requirement-linked exact-revision code/test context, truthful partial reports and UI inspection guidance; no paid/model API, production writes, commit/push/deploy or additional agents.
- Branch: safely switched the existing dirty worktree to `codex/fix-pr120-analysis-20261003`; HEAD remains `3b3153433674b81d8a6e23730ad79ed72846728f`. Original 44 tracked/43 untracked/staged0 retained; current 52/43/0. Baseline hashes confirm no out-of-scope edits or deleted dirty files.
- Implementation: metadata-only collection uses at most three 100-file pages, reconciles known counts and retains partial inventory on malformed/API/timeout responses. Missing patches no longer invalidate a complete filename inventory. Existing patch summaries and eight-file exact-head read/payload budgets remain bounded; source-linked implementation/tests are prioritized and snapshot context slots reserved. Unresolved requirements remain unclear; verified exact-head items survive unrelated gaps. UI presents human inspection without volume-limit explanations or generic collection retries; original JSON/diagnostics/exports remain intact.
- Owned paths: `src/lib/github.ts`, `src/lib/github.test.ts`, `src/lib/review-intent.ts`, `src/lib/review-navigation.test.ts`, `src/lib/ordinary-requirement-outcomes.test.ts`, `src/lib/tenant-report-language.ts`, `src/lib/pr-evidence-review.ts`, `src/components/ReportTopSummary.tsx`, `src/components/ReportTopSummary.test.tsx`, `src/components/report-reading.test.tsx`, `src/components/ReportView.tsx`, `src/components/TenantSetupPanel.tsx`, `src/app/api/analyze/route.test.ts`, `src/app/api/tenants/repositories/health/route.test.ts`, this recovery entry. Prior edits in these paths were preserved.
- VERIFIED red: four primary regressions failed before fixes (135-file inventory, late code/test recovery, blocked summary, UI diagnostics); expanded UI diagnostic regression also failed before its fix. Logs: `/private/tmp/agentproof-pr120-red.log`, `/private/tmp/agentproof-pr120-ui-red.log`.
- VERIFIED focused checks: 450 distinct tests passed across 14 files. Initial 10-file run: 305 pass/4 fail; four health-fixture expectations still used the previous metadata budget, corrected and all 23 health tests passed. Remaining boundary run: 141/141 pass. Typecheck `node node_modules/typescript/bin/tsc --noEmit --incremental false` passed; scoped diff reviewed and `git diff --check` passed. Logs: `/private/tmp/agentproof-pr120-focused-final.log`, `/private/tmp/agentproof-pr120-health-final.log`, `/private/tmp/agentproof-pr120-boundaries-final.log`, `/private/tmp/agentproof-pr120-typecheck-final.log`.
- Focused commands: `node node_modules/vitest/vitest.mjs run src/lib/github.test.ts src/lib/review-navigation.test.ts src/lib/ordinary-requirement-outcomes.test.ts src/components/ReportTopSummary.test.tsx src/components/report-reading.test.tsx src/app/api/analyze/route.test.ts src/components/TenantSetupPanel.test.ts src/app/api/tenants/repositories/health/route.test.ts src/lib/tenant-report-language.test.ts src/lib/pr-evidence-review.test.ts --reporter=verbose`; then corrected health fixtures verified with `node node_modules/vitest/vitest.mjs run src/app/api/tenants/repositories/health/route.test.ts --reporter=verbose`; boundaries: `node node_modules/vitest/vitest.mjs run src/lib/general-pr-observation-source.test.ts src/lib/general-pr-assessment.test.ts src/lib/review-snippets.test.ts src/lib/report-validation.test.ts --reporter=verbose`.
- VERIFIED real public PR120 read-only diagnostic: 1/1 pass, head `946bf17b1b200017e6763ec7ba3cbc8615958399`, 135 files, 9 absent/108 compacted patches, 3 checks, complete metadata inventory, no failed GitHub reads. Deterministic/advisory runtime boundaries valid; no-provider advisory conclusion `no_assessable_claims`, not `collection_blocked`. Local mock ranking plus actual exact-head reads: 8 reads, 3 snapshot artifacts, 12 code/4 test artifacts, all revisions pinned, ranking ready/coverage partial. Model/API calls and report saves: zero. Command: `node node_modules/vitest/vitest.mjs run --config /private/tmp/agentproof-pr120-diagnostic-20261003.config.mjs --reporter=verbose --silent=false`; log `/private/tmp/agentproof-pr120-real-final.log`. Sandbox blocked credentials/network; approved read-only execution succeeded using existing access without new login.
- Handling: fixed collection/read gaps keep unknown items and direct source/code inspection; transient GitHub/API/network/timeouts keep safe partial evidence or unavailable status, with retry only after the external problem clears. Provider failures retain safe deterministic evidence and mark interpretation unavailable. Production provider behavior, newly generated/saved paid reports, and live UI remain unverified; no deployment performed. Package complete; no follow-up started.
- 2026-10-03 user-authorized production release: deployed existing worktree via Vercel CLI and promoted READY `dpl_FuLvxyerrw6xW2guk3ugB2t8FVfW` (`https://agentproof-j0mfm77k6-renggyus-projects.vercel.app`) to `https://agentproof-pearl.vercel.app`. Production build/types passed; alias API confirms exact READY deployment. Candidate HTTP checks 3/3; production home/dashboard 200 and activity/reports/report-code/valid-parameter PR-list unauthenticated 401. Initial PR-list check omitted required repositoryId and correctly returned 400; corrected check passed, no code change. Previous READY `dpl_BhM7NLRZpS3QxgdrJNBhcutQfmQu` retained as rollback target. Existing uncommitted source retained; no commit/push, DB migration or manual paid generation/save. Authenticated report interactions and regeneration remain unverified.

### 2026-10-03 Dashboard polling and cached-report revalidation
- Scope/status: complete; only `PublicGitHubDashboard.tsx`, its behavior test, and this entry changed from the task baseline. Existing recovery worktree safely switched to `codex/fix-dashboard-refresh-20261003`; HEAD `3b3153433674b81d8a6e23730ad79ed72846728f`, index and all 83 existing dirty entries preserved. Baseline manifest: `/private/tmp/agentproof-dashboard-refresh-baseline.json`; task-only diff: `/private/tmp/agentproof-dashboard-refresh-task.diff`.
- Fix: selected-repository report metadata, sorted by ID, provides a stable refresh key; unchanged polling, list reorder and other-repository changes do not trigger PR/full-history requests. New versions/status changes and explicit PR refresh still reload. Changed cached-detail revalidation updates the reader without resetting evidence expansion or requesting focus/scroll; unchanged detail stays on screen and existing request guards ignore late responses.
- VERIFIED: five primary regression cases failed before the fix (polling + four freshness/copy states); six new cases pass after the fix, including copy-button state, two-page history/new-version shelf, expansion/focus preservation and late-response handling. Related component tests: 4 files, 78/78 passed; `node node_modules/typescript/bin/tsc --noEmit --incremental false` and scoped `git diff --check` passed. Focused command: `node node_modules/vitest/vitest.mjs run src/components/PublicGitHubDashboard.behavior.test.tsx src/components/PublicGitHubDashboard.test.ts src/components/RepositoryPullRequestWorkspace.test.tsx src/components/RepositoryCommitBrowser.test.tsx --reporter=verbose`. Logs: `/private/tmp/agentproof-dashboard-refresh-red.log`, `/private/tmp/agentproof-dashboard-refresh-focused.log`, `/private/tmp/agentproof-dashboard-refresh-types.log`.
- Remaining: no blocker; live authenticated browser behavior/build/full suite not run. No commit, push, deployment, paid analysis or production writes; no follow-up started.

### 2026-10-03 Evidence links, PR lookup and same-head regeneration (Claude)
- Scope: branch `codex/fix-evidence-links-20261003` from the existing dirty worktree (HEAD `3b315343`, index empty); 95-entry baseline status/hashes in `/private/tmp/agentproof-evidence-links-20261003/baseline-*.txt`. No commit/push/deploy/DB/paid call. 구현솔2's stable refreshKey and cached-detail revalidation in `PublicGitHubDashboard.tsx` untouched.
- Fixed: (1) evidence index bounded at 200 dropped risk-sensitive file evidence that reviewPriority still named, making large-PR reports invalid; when the index must drop items it now keeps risk file evidence first (`extractors.ts`), and any changed file still named without evidence gets an explicit unavailable/inspect note (`verifier.ts`). (2) Intent graph built chunks alphabetically up to 128; files now ranked by source relevance and code→tests→fixtures/generated→docs (`rankReviewFiles`, `review-intent.ts`), path terms sharing rare goal terms count as lexical candidates, behavior goals reserve up to 8 of 12 edges for code/tests, rows keep that order (`review-candidates.ts`); exact-read ordering shares the ranking with per-directory interleave and lock files as generated. (3) PR number/URL lookup outside the recent 20 via the existing single-PR endpoint (`pullRequest` field added, same access checks), stale/late lookup ignored. (4) Same-head regenerate opens the saved report; paid generation starts only from explicit "Regenerate anyway" (paid run keys stay per-click because closed keys are permanently rejected as duplicate in `202609220001_paid_analysis_budget.sql`).
- Not a defect: Vercel project `fluid: true`, default function timeout 300s (`vercel api /v9/projects/agentproof`); no duration change.
- VERIFIED: red→green for each item; typecheck exit 0; full suite 3411 passed/93 skipped exit 0 (one earlier failure from reordering under the bound was fixed by limiting reorder to truncation); `next build` exit 0; external20 no-model rerun (isolated copy) 23/23, runtime-valid 20/20 (was 19), 0 network/provider calls; scoped `git diff --check` clean. Logs under `/private/tmp/agentproof-evidence-links-20261003/`.
- UNCLEAR/remaining: no gold labels or live LLM; candidate swaps in 4 external cases unproven better/worse; TS#64372 checker.go and PR120 req1 service/test still not deterministic candidates (content beyond 1000-char compaction); PR120 offline check is a mechanism diagnostic with synthetic checks/fingerprint and no exact-revision reads (only observer.ts entered read order top 8). Same-head confirmation is per page, not cross-tab server idempotency. Git reproducibility of production still needs an authorized commit.

### 2026-10-03 PR120 exact-read evidence continuation (구현솔)
- Authorized continuation completed on `codex/fix-evidence-links-20261003`. Cancellation left only two regression files changed; no product mutation had run. Baseline `/private/tmp/agentproof-evidence-links-20261003/sol-continuation/baseline.json` hashes 1071 files; task changes are only `review-intent.ts`, `review-snippets.ts`, their navigation/snippet regression tests, and this appended entry. Existing Claude/UI/구현솔2 changes, all other hashes and empty index preserved; no branch switch, new agent, paid call, production write, commit/push/deploy.
- VERIFIED causes/fix: aggregate verification wording mixed concern-specific read ordering; clipped import anchors outweighed actual behavior; first 256 matching lines excluded later camelCase checks; alphabetical packet filling discarded selected ranges; statement/callback dedup lost test-title hints and a matching leading comment returned only the function signature. Retrieval now interleaves each concern's module, paired test and changed relative-import hints; shared source spans stay provenance rather than every goal's query. Specific whole-file matches, bounded symbol/comment and oversized-function context, test-title hints and transient per-goal scores preserve relevant excerpts through the packet. No PR/path/line special cases or JSON field changes. Existing eight-file, 256KB/file, 16-snippet/48KB packet and redaction/grant/revision guards remain.
- VERIFIED red→green: seven general regressions failed before their fixes. `node node_modules/vitest/vitest.mjs run src/lib/review-navigation.test.ts src/lib/review-snippets.test.ts src/lib/review-snippets.regression.test.ts --reporter=verbose`: 135/135. Full suite once after the changes (`node node_modules/vitest/vitest.mjs run --reporter=dot`): 3418 passed, 93 skipped, 247 files passed/7 skipped. `node node_modules/typescript/bin/tsc --noEmit --incremental false`: exit 0; scoped `git diff --check` clean. Build not repeated: source retrieval changes, no UI/toolchain changes.
- VERIFIED actual read-only diagnostic: `node node_modules/vitest/vitest.mjs run real-path.test.ts --config /private/tmp/agentproof-evidence-links-20261003/sol-continuation/vitest.config.mjs --reporter=verbose` passed 1/1. Real collector and exact-head GitHub GETs: 18 requests, 0 failures; head `946bf17b1b200017e6763ec7ba3cbc8615958399`, 135 files/9 missing/108 compacted patches. Eight reads include service, service test and observer; ranking packet 16 artifacts/44601 bytes includes service 119–192 (generation/validation/disabled guard), service test 156–162 (shadow preserves exact report), observer 349–400 (before/after provider source refresh). All snapshots pinned and runtime schema valid; partial/unknown limitations retained. Disabled-mode test 147–154 remains omitted; the selected shadow test provides direct report-identity evidence. Provider is mocked: this proves delivery, not live model ranking, behavior correctness or newly saved report quality.
- External20 no-provider fixture/schema/reference diagnostic: `node node_modules/vitest/vitest.mjs run --config /private/tmp/agentproof-evidence-links-20261003/external20-rerun/vitest.config.mjs --reporter=verbose` ran 25: main diagnostic 23 passed (20/20 runtime-valid, no network/provider); two historical `overflow-investigation.test.ts` assertions failed because they expected the already-fixed invalid report to remain invalid. Those investigation expectations and unrelated product files were left unchanged. Temporary artifact secret-pattern check passed 1/1; one fixture field redacted, no recognized secret pattern remains. Evidence/logs and bounded metadata/excerpts only under `.../sol-continuation/`; no full source or credentials retained. UNCLEAR: live LLM candidate decisions and production regeneration; no follow-up started.

### 2026-10-03 Minimal timing and evidence-delivery measurements (구현솔)
- Complete, local A1 only. Changed: `review-navigation-diagnostics.ts`, `review-intent.ts`, `review-snippets.ts`, `gemini-navigation.ts`, `openai-semantic.ts`, `paid-budget.ts`, `pr-evidence-review.ts`, `server-report-store.ts`, `workspace-server/analyze.ts`; tests `review-measurements.test.ts` (new), `paid-budget.test.ts`, `workspace-server/retained-analysis.test.ts`, plus this entry. Baseline HEAD `c57f00c7607a48c710faffd62af3bd2b345b07ab`, branch `codex/fix-evidence-links-20261003`, clean status; 1071-file manifest, HEAD/branch/index unchanged and no outside-scope changes: `/private/tmp/agentproof-minimal-instrumentation-20261003/baseline.json`, `baseline-check.json`.
- Existing timing headers/report fields unchanged. Request-relative monotonic inclusive intervals carry parent IDs: initial collection, report orchestration, model adapter, additional artifact/source/visibility reads, snippet extraction, packet packing, local/runtime validation, session recheck, response/shared navigation projection and storage. Model children distinguish config/price/admission reservation, guarded provider invocation (OpenAI includes response body; Gemini includes SDK await), settlement; run close is a report child. Storage children distinguish repeated validation when required, projection, HTTP/body decoding/write acknowledgement. Parent/overlapping durations must not be summed; successful span completion does not establish semantic acceptance.
- Stable existing artifact IDs and hashed file IDs connect read candidates/snippets, merge lineage, packet hash, model call span, selection, local acceptance/refusal and shared display projection. Transient WeakMap/request context only; 256 spans, 1024 events/220KB event budget, capped metadata/closed reasons and explicit dropped counters. No raw paths/code/prompts/provider text/credentials in the new trace; existing operator transport metadata stays bounded. Existing opt-in + ops authentication + public-repository restriction gates detailed response diagnostics; both dashboard save success and failure recover them before request completion. No trace fields enter packets, report schema or stored rows; private and ordinary dashboard responses stay excluded.
- VERIFIED red: seven new failures/32 existing passes before implementation (`red.log`). Final focused: 9 files/285 tests passed, including result/order identity, overlapping clocks, OpenAI body boundary, reservation denial, failed reads, budget exclusions, merge IDs, local/projection refusal, saved/failed recovery, unauthorized/private exclusion and stored privacy (`focused-final.log`). Full suite once: 248 files passed/7 skipped, 3434 tests passed/93 skipped, exit 0 (`full-final.log`). Typecheck `node node_modules/typescript/bin/tsc --noEmit --incremental false` exit 0 (`typecheck-final.log`); `git diff --check` exit 0. Sixteen new tests total. Logs and condensed fixture example: `/private/tmp/agentproof-minimal-instrumentation-20261003/`.
- UNCLEAR/unmeasured: no production or paid execution; traces cannot establish relevance/correctness or omitted-evidence causes by themselves. Detailed trace starts after ops authentication and ends before response encoding/network/browser paint; provider server processing/TTFT, pause-poll work overlapping transport, alternate/background flows and remaining report orchestration are not individually decomposed. Truncation counters require treating omitted diagnostic events as unknown. No blocker, model/settings change, new agent, commit/push/deploy, migration or operational write; no follow-up started.

### 2026-10-04 First five independent offline interventions (구현솔)
- A1 local implementation/comparison complete; no model/settings change, agents, paid/live runs, operational generation, commit/push/deploy. B0 is the existing uncommitted measurement package: HEAD `c57f00c7607a48c710faffd62af3bd2b345b07ab`, branch `codex/fix-evidence-links-20261003`, patch SHA256 `4bb303ae2c18e58ec627535f6ed4aa6b6523630fbac5e90dd36276eb52ac5f14`. Fixed manifests, per-variant source fingerprints, harness/gold/results: `/private/tmp/agentproof-comparison-20261004/`. 1072 baseline-file hashes, original dirty changes, branch/index and outside-scope files preserved; task edits reverse exactly to B0; this entry only appends.
- Changed only `github.ts`, `types.ts`, `review-intent.ts`, `review-snippets.ts`, `openai-semantic.ts`, `review-navigation-diagnostics.ts`, new `review-interventions.test.ts`, and this entry. I retains at most 128 original hunk coordinates/completeness as immutable non-enumerable request hints (no extra raw patch/serialized field). A re-searches bounded exact-head blobs already read in the same request using validated questions; authorization, 8 unique reads, existing candidate retention and 2 ranking rounds remain. B reserves code/test snippets per locally validated source-bound condition/exception/acceptance/constraint facet; no new condition/model call/schema. C uses the existing TS parser for bounded guard-to-return/throw/assertion prefixes with explicit partial-context limitation. E1 shortens instructions while keeping schema, source authority, uncertainty, privacy and provider limits.
- Offline inputs: four controlled regressions, three other natural patch-only PRs for development, three known natural PRs for regression only; no independent holdout. Complete changed-hunk/core reachability labels were frozen before variant output, not semantic correctness labels. B0/I/A/B/C/E1 packet ranges: 27/34/28/28/27/27 of 45; core lines 48/54/49/49/48/48 of 80. Controlled condition/context omissions 4/3/3/3/3/4 of 4; C gains guard/consequence co-location despite unchanged individually present core count. I+B is the only measured combination: 35/45 ranges,55/80 cores,2/4 omissions. All variants read 11 files/402447 bytes; every request stays at 16 snippets/48000 packet bytes. Baseline gold losses 0; unlabeled baseline context displacement I174/B10/I+B184 lines is a tradeoff with UNKNOWN semantic impact. Development structural ranges stay 6/6; natural semantic condition coverage UNKNOWN. Natural mock emits no condition facets/readPaths, so A/B natural model effects are unmeasured; natural full blobs are Python/Go, outside C’s TS parser intervention. A adds one mocked ranking call, not a proven latency saving. E1 instruction bytes 2555→1983; actual provider effect UNKNOWN.
- VERIFIED: seven regressions observed red→green (six initial + serialized-input compatibility). Final focused14 files:368 passed/1 skipped, exit0; mock benchmark7 variants with stable outcomes across3 retained samples, exit0; typecheck `tsc --noEmit --incremental false`, exit0; diffcheck exit0. Full suite ran once:3444 passed/1 failed/93 skipped, exit1. Failure was the strict evaluation input contract rejecting enumerated coordinates; fixed by non-serialization without expanding corpus schema. Failed runner plus new privacy regression:44 passed, exit0; final focused suite includes both. Full suite was not repeated after correction.
- Recommendation: A/C are local adoption candidates for their controlled gains without observed baseline context loss; I is promising for regression delivery but conditional on its context displacement; B/I+B held for broader condition labels/context tradeoffs. E1 only contract/conciseness validated. No semantic precision, real model selection, provider latency, end-to-end/p95 or production measurement; local timing samples are noisy. Operational final adoption/paid pilot need separate approval. No blocker; no follow-up started.


### 2026-10-04 Claude findings + isolated real-evaluation recovery
- Authorized scope: six navigation/diagnostic fixes, related offline checks, one final full suite, existing budgeted provider evaluation only; existing dirty/staged contents/branch preserved (raw index byte hash changed without staging operations; possible stat refresh), no commit/deploy/saved report.
- Independently reproduced seven initial regression failures; fixed facet comparator precomputation, generic hunk discovery, selected branch-prefix coverage, closed12-limit overflow+count, shared provider failure reasons/stage, per-packet/lazy capped hashes in review-intent/review-snippets/review-navigation-diagnostics; regression tests in review-fixes.test.ts. Focused113 and final14 passed; typecheck passed. Same16-goal×12-facet×8-file input three CPU samples3.42–3.60s→78–114ms with identical selection fingerprints.
- Evaluation: existing Vercel CLI login/pull/env run investigated; production47 secrets withheld, required model/provider/control-plane values unavailable. Further official API read command execution approval rejected. No paid/provider/report run or budget mutation; actual quality/tokens/cost/latency UNKNOWN. Secret temporary files deleted. Frozen B0 and corrected standalone snapshots/input manifest under /private/tmp/agentproof-fixes-real-eval-20261004. Final full suite3460 passed/93 skipped/exit0 (once), typecheck/diff-check exit0; baseline-preservation proof recorded in tmp; blocker is readable existing runtime authentication+active budget config or existing isolated authenticated runner, not withdrawn30/$5 caps.


### 2026-10-05 Deterministic allocation offline comparison
- Authorized bounded snippet/packet changes; task-start dirty/index/HEAD/branch frozen in `/private/tmp/agentproof-allocation-20261005/baseline.json`. Product retains only content-agreeing covering overlap and exact UTF-8 array/comma/incremental merge costs; prior selection policy restored. No paid/model/deploy/operational calls.
- Held prototype (tmp only): source-bound condition/implementation/test/context reservations, bounded equal-source union, duplicate suppression and protected replacement query atoms. Six frozen natural/development PRs, same16 slots/48000 bytes,5 alternating local samples: diagnostic packet points baseline54/60,prototype49/60,retained product54/60. Pytest definition+1 coexists with identity/traceback; FastAPI forwarding-1 and new pytest implementation-5 lost (4 at snippet selection,1 at packet). Roles/query atoms cannot establish independent implementation coverage; do not adopt. Independent holdout/semantic final selection/real model speed and cost UNKNOWN.
- VERIFIED: two retained regressions red→green; focused4 files40 passed, prototype10 passed, natural/cap/source-hash comparison1 and high-facet CPU comparison1 passed; typecheck and diffcheck exit0. Final full suite once3466 passed/93 skipped/exit0. Fixed16 goals×12 facets×8 files CPU medians baseline434ms,prototype934ms,retained415ms (5 samples, no performance generalization). Results/losses/fingerprints/preservation in tmp; no follow-up.


### 2026-10-05 Adopted GitHub research baseline
- Final adopted scope: bounded request-local operator measurements and stable evidence IDs, closed12-limit overflow/count and shared failure reasons/stages, per-packet/lazy capped hashes, content-agreeing same-revision overlap union and exact UTF-8 array/incremental byte costs. Existing source ranking, code/test reservations, whole bounded file search, SHA/privacy/schema/budget controls retained. I/A/B/C/E1/D novelty/condition-role policies are removed; B comparator, I coordinate contamination and C false-prefix trigger paths disappear with those experiments. Historical experiment entries above are recovery records, not current defaults; tmp evaluation artifacts retained.
- Final checks: retirement regressions4 red→green; focused10 files122 passed; typecheck/diffcheck exit0; final full suite once3457 passed/93 skipped,exit0. Self diff review confirms no coordinate collector/field, same-file re-search, facet/novelty reservation, branch-prefix generator or short-instruction policy; original long instructions restored.
- Authorized commit/normal push target `RengGyu/AgentProof`, `codex/fix-evidence-links-20261003` for the adopted research baseline only. No deployment/model/paid run/new research agent. Branch commit/readback evidence and exclusions under `/private/tmp/agentproof-adopted-research-20261005`; private/raw evaluation inputs and tmp artifacts are not published.


### 2026-10-06 Opt-in Jev connection preparation
- Authorized public-only selector preparation and one protected Preview contract pilot; product defaults and final runtime model unchanged. Added bounded pre-budget candidate collection, maximum one add/replacement with protected references and goal/kind presence checks, source/revision/hash/redaction and16slots/48000 UTF-8 checks. TypeSafe transport uses paidProviderCall, pinned jev-1.13.0 input-only pricing,64k conservative reservation, cancellation and no automatic retry. Schema regression red→green routes supplementary artifacts through the existing factory; no raw source in navigation metadata.
- Checks: focused73 passed/8 skipped; final schema/reference change37 passed; new contracts11 passed, tmp public-input/auth4 passed, typecheck/diffcheck0; no full suite. Official metadata and isolated Preview confirmed server key presence/unauth401, but active prices lack typesafe/jev-1.13.0: paid calls0, usage/settlement/real quality UNKNOWN. FX1500 implies minimum4.032KRW reservation at published0.042USD/M input/output-free rate; registry/settings untouched.
- Preview controller path error briefly deployed the previous protected runner; no model call, deleted. Current protected pilot deployment also deleted; both token files absent, current user production ID/32 aliases unchanged. Older creation/status tmp metadata explicitly marked recovery/UNKNOWN; result/provenance data retained. Evidence and30-call repeated comparison proposal (not executed; supervisor cost review required) in /private/tmp/agentproof-jev-preparation-20261006. No commit/push/Production change or follow-up.


### 2026-10-06 Opt-in A/B/C evidence selection comparison
- Authorized bounded local experiment and protected Preview evaluation; added jev-evidence-experiment.ts/test.ts and exported the existing textTerms tokenizer. A unchanged; B rare-goal-term gain minus deleted coverage with exact bytes/stable-ID ties; C same proposals with independent gain/preservation questions and fixed0.8 gates. Maximum4 proposals/8 questions/40000 empirical JSON bytes; existing source/privacy/revision/protected/one-edit/16slots48000 bytes and paidProviderCall controls retained; no default wiring.
- Frozen metadata-only seed selected6 previously unused public PRs. Completed3/6 (9 cells,5 unique final responses): intent3/Jev3/final5=11 new calls, all model/usage/reserve/settle/close confirmed, retries0. C no-op3/3; B swaps2/3. Frozen representative packet delivery4/9 and final utilization3/9 units are unchanged; direct source review found B discards the unique TypeScript LengthDown/Foo circular-diagnostic regression while adding partial base/head cache-key context. Core-loss stop applied before cases4–6; no holdout replacement/tuning. Semantic efficacy/global speed unproven; B not recommended, C held.
- Related tests22 pass, typecheck exit0, scoped diffcheck and baseline preservation recorded in /private/tmp/agentproof-abc-20261006. Source audit260 artifacts and9 sent packets matches frozen revisions/hashes and exact bytes. New usage-priced costUSD0.010700088; ledger16.054KRW, no new unknown usage. Previous10 attempts/4 UNKNOWN reservations remain separate. Evaluation deployment deleted/readback404/endpoint404; token removed; current user production ID/URL/32 aliases and pre-existing dirty/index/HEAD/branch preserved. No full suite, commit/push, Production/shared-setting changes or additional work.


### 2026-10-07 Default-off complete small snapshot
- Authorized recommendation2 only: `completeSmallSnapshot` defaults off, excludes other selection experiments, and expands at most one B0 snapshot before first ranking from an already-read exact-head complete file (<=80 lines, masked UTF-8<=8000 bytes). Same-source registered missing interval required; all B0 content/provenance/goal links, registry64/96 and conservative/actual16slots48000-byte budgets retained. Atomic ID/alias registration and parent hash lineage; only actual sent IDs returned. Masked cache<=8x8000 bytes cleared after first attempt/finish; ordinary refinement, privacy/freshness guards and product defaults unchanged.
- Regression red2 failures -> green13 new checks; related4 files144 passed, typecheck/diffcheck exit0. One fixed TypeScript/actual-goal offline two-arm comparison: 1-54 -> full1-62, assertions59-60 delivered,16 slots unchanged,21040 ->21374 JSON bytes, B0 interval/content/provenance/goal loss0. No holdout, semantic utilization/real-model quality/latency UNKNOWN; no network/paid/deploy/commit/push/full-suite. Existing dirty/index/HEAD/branch preserved; evidence and bounded Claude review diff in /private/tmp/agentproof-small-file-20261007.


### 2026-10-07 Default-off purpose assessment P1–P4 preparation
- Authorized local P1 source closure/authority, P2 bounded exact-revision source windows/import locators, P3 static/CI/normalized reported signals separated from checked source-owned criteria, P4 reducer/validation/signed summary/purpose presentation and counted uncached budget adapter. Explicit fixed/adaptive options only; no production flag or runtime model substitution. Semantic support remains partial/unclear without required checked execution; whole-source deterministic aliases only.
- New path34 checks; final10 files148 passed; type/diff exit0. Full suite once3525 passed93 skipped, exit0 before the final new-path count-scope guard/original-source checker input changes; these final bounded changes have focused/type verification, no unchanged full-suite repeat. HEAD/branch/index and unrelated prior dirty preserved; paid-budget adds only optional counted-input/output reservation admission. Evidence/review diff and frozen24 public PR/8-repository proposed manifest: /private/tmp/agentproof-purpose-implementation-20261007.
- No paid/deploy/commit/push/registry change. Before comparison: one supervisor-managed Claude review, separate source-backed gold/blob manifests, authenticated Sol/count billing/uncached usage and active registry/reserve confirmation, then isolated Preview contract pilot. Normalized artifact downloader and general checked execution are intentionally not added; existing narrow execution authority only.


### 2026-10-07 Purpose checker dispute and authoritative paid gate
- Single Claude blocker reproduced: unresolved semantic checker dispute now downgrades partial to unclear, suppresses positive semantic assurance, and reaches the closed persisted summary/UI limitations; no-dispute B equivalence and source-owned deterministic authority preserved. Wire schemas retain duplicate/string-length checks locally, omit undocumented keywords in count/generate, and reject unknown wire keywords.
- Focused3 files36 passed; type/diff exit0, no full-suite repeat. Protected read-only Preview: unauth401, authenticated Sol model GET200; authoritative registry has only Luna/Jev, missing openai/gpt-6.1-sol. No count/generation/reserve/settle calls; requested24-case A/B/C comparison NOT RUN. Pilot source hashes/static labels frozen before model answers; remaining23 labels incomplete. Minimum proposed uncached Sol item at FX1500: input2/output10 USD/M,282KRW reserve for64k+6k; shared mutation NOT authorized/applied.
- Evaluation Preview deleted/API404/endpoint404, token absent, current user production ID/URL/32 aliases and prior unrelated dirty/HEAD/branch/index preserved. Review diff, tests, price evidence and exact blocker: /private/tmp/agentproof-purpose-live-20261007. No model substitution, registry/Production changes, commit/push or additional agent.

### 2026-10-07 Luna purpose pilot and source-contract stop
- User-selected product Luna only; explicit purpose adapter model type/mock coverage added (default off). Fixed24 public PR source hashes and independent representative labels frozen before answers (38/45 known clauses,17/24 known overall). Provider8 checks/type exit0; tmp auth/privacy/cache-field checks only, no full-suite repeat.
- Actual7 generations+4 count requests, all Luna usage/reserve/settle/close confirmed. Case1 A navigation/B fixed/C adaptive complete; B=C unclear, evidence gain/loss0, checker0. Case2 P1 rejected `purpose_source_closure`; no B/C or cases3–24 calls and no retry. Actual usage-pricedUSD0.009889375 vs ledger14.2KRW: legacy A cache-write premium omitted by existing ledger; tmp cache-off compatibility correction offline verified but no subsequent A runtime validation. Count billing/account invoice UNKNOWN; no new unknown held usage released.
- All4 evaluation Previews deleted/readback404, tokens absent; current user production ID/URL/32 aliases and unrelated dirty/HEAD/branch/index preserved. Source-backed judgments, bounded diff, frozen manifests and failures: /private/tmp/agentproof-purpose-luna-20261007. Comparison24-case acceptance incomplete; C quality/time improvement unproven. No shared registry/Production changes, commit/push, additional agent or production activation.


### 2026-10-07 — B/C 확장·목적 누락 shadow 실평가
- 승인 범위: 기존 dirty 보존, Luna B/C 공개 PR 비교 및 기본 비활성/public-only 누락 경고; 임시 Preview·정식 budget만.
- 결과: B/C 10시도/7유효쌍, 내용 거절3; 최종판정 이득0. 누락 비교 dev29구간+natural42구간(12PR 중8유효), Jev 양성1/5·Luna2/5; 임계값 경고는 양성0/5여서 기본 채택 보류. 신규2파일 및 이 항목만 변경.
- 검증: 집중10 tests/type/diff exit0, full suite0. 총 generation81/count62, ledger68.176KRW; invoice/count 청구 UNKNOWN. 4 평가배포/토큰 삭제, 운영ID·32alias·HEAD/index/branch 보존.
- 근거/한계: /private/tmp/agentproof-purpose-extended-20261007/result.md, /private/tmp/agentproof-purpose-omission-20261007/result.md. natural 누락 양성0·예외 삭제 양성0으로 recall 미측정; 수정/최종 성능 개선 주장 없음. 후속 작업 없음.


### 2026-10-07 — Default-off bounded purpose localization, review handoff
- Authorized public-only local implementation: exact-SHA/tree/blob request-local store; bounded browse/inspect/literal search and loaded-relative JS/TS definitions/references; independent AI source IDs bypass lexical admission. Hunk/lexical/structural controls share the store; roles remain hypotheses, execution/source-owned reducer authority unchanged. Python/Go binding unsupported; parser deadline cooperative only. No production flag, source persistence or semantic index.
- New26 regression/contract checks; final focused5 files63 passed, type exit0. Full suite exactly once before final requested-range preservation fix:3563 passed93 skipped1 existing omission size-check timeout, exit1; that unchanged test individually passed(exit0), no timeout change or full-suite repetition. Final range fix has focused/type checks; strict packet bytes/role refs and whole-small-file/multi-unit context red→green evidence retained.
- Prior HEAD/index/branch and unrelated dirty preserved. Review diff, frozen sampling/budget protocol and private bounded failure-capture mock in /private/tmp/agentproof-localization-implementation-20261007. No paid/network-source evaluation/deploy/commit/push/registry changes. Supervisor sends one Claude review before new-path calls; fresh24PR source hashes/independent gold and account/price/count pilot gates still pending, real accuracy/time/cost UNKNOWN.


### 2026-10-07 — Localization retained-source fix and matched live comparison
- Claude context-loss blocker: stateless selection requests retain whole earlier code fragments within16slots/48k JSON bytes; omitted IDs explicit/unselectable. Red2→green, focused3files59 passed/type exit0; no full-suite/reviewer repeat. Default off, deterministic/source authority unchanged.
- Frozen24 public PR/8repos:189 Luna generations+189 count, ledger307.390KRW, all usage/reserve/settle/close known; invoice/count billing UNKNOWN. P1closure3fail, AI20 invalid-action fallback+1 provider text-piece rejection, valid AI selection0; no planner gain proven. Corrected witness recall R0/D50/76,K47/76,AI0/76; one preexisting-occurrence gold witness excluded without replacing frozen gold. Source assertions never executed.
- All evaluation Previews/tokens removed, current user production ID/URL/32aliases and HEAD/index/branch/unrelated dirty preserved. tmp-only nonUTF8 backend correction resumes only unexecuted cells; failed cells not retried. Source-backed labels, individual timing/cost/failures, bounded raw diagnostics and minimal diff: /private/tmp/agentproof-localization-live-20261007/result.md. Sol same-evidence arm unavailable: existing authoritative price absent; no registry/Production/commit/push or follow-up work.


- 2026-10-08 explore_final_v1 (local/default off): exploration retains bounded cumulative source/results and existing SHA cache; one strict final interpretation without tools/refinement/checker. Private facts distinguish quotations/model interpretation and execution authority; storage/share retain summary only. Focused source/privacy/off/cancellation/packet/schema/UI regressions and typecheck; no live calls/deployment. Evidence: /private/tmp/agentproof-explore-final-implementation-20261008/result.md.

- 2026-10-08 restrictions P0/P1/P2 (local only): final request-specific evidence/clause ID wire enums with unchanged local closure; complete-blob EOF clamp after80-line validation + lineCount; explore_final-only selected-first acquired-source fill inside existing16/48000 budget, explicit omissions. Focused54 tests/type/diff pass; no paid/deploy/runtime change. Live effect and selection quality unmeasured; unacquired chi base cannot be recovered. Evidence: /private/tmp/agentproof-restrictions-fix-20261008/result.md.

### 2026-10-10 — purpose final contract / exact source recovery
- Authorized purpose fixes: single-ID wire quotes with unchanged internal refs, exact ranges/EOF/explicit occurrence unit, partial-blob reread, server collection facts. Follow-up separates browser-safe Jev selection/summary validation from paid/source modules; transient source-bound authority unchanged. Default off; no model/cap/registry change, commit or push.
- Regression red6→green67 in original package; follow-up focused125/type/build/diff pass, final whole suite3598 passed93 skipped(exit0). Previous size-test timeout reproduced at3.53s; unbroken15k token costs430ms per redaction vs same-byte spaced text0.14ms. Only size-test fixture changed, no timeout increase/redaction-policy change.
- Actual frozen3 Gemini3.8Flash HIGH: express7442 final MAX_TOKENS(98.95s), express7425 report complete(93.27s; core implementation/assertion grounded, Content-Type preservation assertion omitted from narrative), chi1166 localization90s timeout(98.02s; final not called).12 generation/count, retry/checker0, usage-known estimate$0.2293005/$1; direct/unledgered, invoice UNKNOWN, target tests not run. Previous loose-cap3/3 run is not matched performance evidence.
- App Preview READY: https://agentproof-jasyvbnqz-renggyus-projects.vercel.app (dpl_Et1QhYyY3iMtB4HkzioqinzZrzPy);6 endpoint/demo-report smoke checks pass, purpose default off. Evaluation relay/token removed and404 verified; production/32aliases and prior dirty/HEAD/index preserved. Full actual reports/failures, hashes, minimal diff and checks: /private/tmp/agentproof-purpose-deploy-live-20261010/. Production promotion not performed; model-quality improvement not established.

### 2026-10-11 — diff-first bounded purpose evidence
- Authorized: diff-first source binding and question-linked additional reads, minimum new numeric limits; fresh Gemini HIGH live evaluation aggregate $1, isolated relay cleanup. Existing purpose extraction/source authority and strict final/checker0/retry0 preserved; no production/commit/push/model change.
- Implemented original opt-in patch/hunk input, verified merge-base coordinates, full hunk locator tail, changed-directory scopes, read question/known-ID/report-impact linkage, root-search prior-scope receipt, additive final coverage. Recent quote/cache/exact-source fixes retained.
- Full suite3607 passed93 skipped; subsequent integration/merge-base tests and focused77 pass; type and final build pass. Live1 source-parent closure failure(146.96s), live2 streamed BOM byte loss→blob hash failure(164.80s). BOM regression red→green; all3 original source actions replay correctly with model calls0. Existing parent-clause sourceRefs rule made explicit in purpose prompt.
- Final live record:2 failures retained +1 new README report complete(111.05s,$0.10251975). Bound source36lines/4416B,4 intervals, root search0, quotes8/8; no target execution. Total7 generations+7 count,$0.365409/$1, all settled; failed cases not retried. Both relays removed/404; production/32aliases unchanged. No matched quality/speed gain claim; complex code-case final remains unmeasured. Result/actual reports/minimal diff: /private/tmp/agentproof-diff-first-20261011/result.md.

### 2026-10-11 단계별 purpose provider 분담
- 요청/범위: 목적·diff 탐색은 저비용 모델, 최종 해석은 명시적 provider로 분리하고 오동작 수정·실평가. 기존 product/dirty state 및 보호 유지.
- 변경: purpose-provider/assessment에 opt-in stageProviders 및 공통 schema; purpose/context·전후 근거·unknown 지침 보완. provider/diff-first 테스트2파일. 운영 기본 provider·feature flag·가격설정은 그대로.
- 검증: 전체3613 pass93skip1회; 보완 후 관련68 pass; 최종 type/build/diff 통과. 공개3PR 전체완료, 같은 코드 packet Haiku final비교와 README 전체 보완검증.
- 비용/정리: 추가$0.261498(23생성), 이전포함$0.626907/$1,30예약 모두정산. Preview3개 삭제·404,production/32aliases불변. 원문·정확한 한계: /private/tmp/agentproof-staged-20261011/result.md.
- 한계: 코드2건은 마지막지침 최종만 검증; 운영 Haiku/Gemini adapter/가격설정 rollout과 새PR holdout은 미실행.

### 2026-10-11 purpose 과해석·불필요 unknown·핵심근거 누락 보정
- 관찰(VERIFIED, 최신 staged 산출물): 작성자의 과거 검증/negative-control과 release 시점이 요구 clause/condition으로 추출됨; head에서 요청 문구가 보이는 현재상태 clause가 base 미읽음·heading 미확인으로 unknown; 핵심 동작 실행/갱신 지점이 미읽음인 채 탐색이 1 action round 후 종료.
- 원인 해석(INFERRED, 가설): 기존 지침의 전후 transition 규칙 과적용과 diff-first 종료 문구가 이 결과에 기여했을 가능성. 저장 출력은 누락만 입증하며 특정 문장의 인과는 입증하지 않음.
- 변경: purpose-provider.ts 공통 지침(목적=snapshot에서 확인 가능한 요구, 작성자 과정·시점은 context이며 condition 아님; final=현재상태 지지와 미확인 transition 분리; diff-first locate=clause가 의존하는 도달 가능 source만 추가 읽기). purpose-provider.test.ts 계약 테스트1개(지침 전달만 고정, 의미 개선 증거 아님). 숫자 한도·모델·thinking·checker/retry/fallback 불변.
- 검증: 관련3파일43 pass, typecheck pass, 신규 테스트는 이전 지침에서 실패(red). 유료 재평가 미승인·미실행 — 의미 정확도 개선 미확인. 증분 diff: /private/tmp/agentproof-purpose-correction-claude-20261011/incremental.diff.

### 2026-10-11 purpose 보고 범위 단순화 (목적→핵심 diff→적합 판단)
- 사용자 정정 목표: 명시 목적 추출, 핵심 diff hunk 선택·원문 확인(관련 변경 테스트 포함), 변경 내용의 목적 적합 판단만. 하류 호출부/예외경로/소비처 추적과 미확인 목록 표시는 제외.
- 변경: purpose-provider.ts 지침(최종=변경 내용 목적 적합 정의, remainingQuestions 빈 배열, 하류 미독으로 unknown 금지; diff-first=변경 파일 source 읽기만; legacy 지침의 caller/definition 추적 문구 제거). purpose-localization.ts diff-first 전송 스키마를 inspect/source/lf_로 축소하고 서버에서 변경 파일 외 대상 거절, 문서 span·clause ID를 knownRefs 근거로 허용; 도달 불가가 된 검색 가드 제거. PrEvidenceReview.tsx Remaining questions/Collection limits 표시 제거, clause별 적합 문구와 범위 한 줄 추가. 인용/ID/SHA/권한/실행 미추정 계약 유지.
- 검증: Claude 관련7파일123 pass·type/build pass. 실평가 중 merge-base reader 허용 revision 보완; 마지막 source-only 0행 wire 모순을 minimum1/지시로 수정. 후속 관련3파일44 pass·reader 테스트·type pass. 최신0행 수정 후 Claude 재검토는 세션 한도로 미실행.
- 실평가: 동일5PR×Sol/Gemini/Haiku/Luna, 수정 평가 포함 형식 완료5/3/5/3. 핵심 hunk 누락·context 과추출·과잉 판정과 Gemini 시간제한 실패가 남음; 형식 완료를 정확도로 주장하지 않음. usage 확인 추정$1.414390+미확인 timeout/count 비용. Preview3개 삭제404·production/32aliases 불변. 결과 /private/tmp/agentproof-core-4model-20261011/result.md.

### 2026-10-12 — common explore_final_v1 simplification (local only)
- Authorized slim purpose/action/selection/final wire: server derives parent source union and unused spans, changed-file source-only reads reuse existing SHA/blob/evidence cache, no model read-question/search-state bookkeeping or test-sufficiency/remaining-question output. Strict IDs/quotes/phase/source authority and legacy stored/internal fields remain; facts UI shows only supplied tests and server-owned execution receipts.
- New regressions red5→green5; related7files123pass, final type/build/diff exit0. Cross-contract risk justified whole suite once:3622pass93skip(exit0). Default-off, final1/checker0 mock flow, privacy/provenance/cancellation/counterevidence and old report compatibility verified. No product repository/cache change, model/limits change, paid/deploy/commit/push.
- Existing dirty/HEAD/branch/index preserved. Incremental diff, check logs and preservation evidence: /private/tmp/agentproof-purpose-simplification-20261012/. Actual model accuracy/time/cost effects not measured; omitted purpose remains unprocessed/unclear, never fulfilled.

### 2026-10-12 — minimal purpose finish (local only)
- Explicitly authorized phase decoding and short common purpose/final instructions only: one completed final_answer, commentary never returned as a proposal, unphased compatibility, ambiguous/refused/incomplete/invalid responses rejected. Preserve stated changes and essential conditions without inventing universal guarantees; retain actual counterevidence and scoped explanations.
- Red:9 parser regressions +1 instruction-delivery check failed before the fix. Green:8 related files143 passed;2 retained failed-response replays rejected by the original adapter and decoded by a new tmp adapter copy; typecheck/build exit0. No full-suite repeat or paid semantic evaluation; these checks do not establish model accuracy improvement.
- Original dirty state and342 prior evaluation artifacts preserved; runtime model/effort/limits/prices, schema/source/quote/authority/ledger/storage/UI unchanged. Snapshot, incremental diff and results: /private/tmp/agentproof-minimum-finish-implementation-20261012/. No deploy/commit/push/new worker; no follow-up implementation started.

### 2026-10-13 — Luna purpose analysis / tenant persistence recovery
- Authorized: existing advisory web/mobile/worker connection to pinned Luna (purpose medium; locate/final high), reviewer-safe purposeReview persistence/API and PrEvidenceReview; no deploy/commit/push.
- Done: capture original PR diff index at entry; final1/checker0; reject unavailable/invalid/empty purpose before save and stop unknown-usage worker retry; HMAC-bound tenant-only model explanations + exact source refs survive reopen, raw quotations/collection traces remain transient and portable shares omit reviewer prose. Existing off/shadow and older summaries stay compatible; public-only purpose backend rejects private completion.
- Validation: 379 distinct related tests in 12 files pass by latest per-file observations (failed legacy hash fixture corrected and retested); typecheck/build/diff pass. Shared validation lock owned/released; other UI files, HEAD/branch/index and unrelated dirty hashes preserved. Real paid integration not run: local OpenAI credential absent. Evidence/diff: /private/tmp/agentproof-purpose-live-link-20261013/.

### 2026-10-13 로그인·홈·저장소 추가·알림 UI 정리
- 변경: 대시보드 브랜드→/dashboard, `/`는 로그인 상태면 /dashboard로 이동. 로그인 화면을 공유 WorkspaceSignIn 하나로 통일하고 비로그인 PR 분석 링크 제거, /analyze는 비로그인 시 `/`로(로그인 상태 저장소 launch 흐름 유지). 설치 권한 cookie(15분) 만료 401을 앱 로그아웃처럼 처리하지 않고 세션 유지 + "Confirm with GitHub" 안내(기존 OAuth, auth route 무변경). 알림은 패널 열기로 읽음 처리하지 않고 개별 알림 열기 시 해당 id만 읽음·badge 감소, 브라우저 localStorage에 유지, unread/read 스타일. 중복 Connect 문구 정리. ReportTopSummary는 purposeReview가 있으면 목적별 적합 상태와 첫 인용 범위를 먼저 표시.
- 검증: 관련 UI 5파일 68 pass(신규 동작 테스트 6, 갱신 2), typecheck·build pass. 로컬 headless Chrome으로 desktop/mobile 데모 화면에서 브랜드·badge 유지/감소/새로고침 유지·가로 넘침 없음 확인. demo 모드의 기존 날짜 locale hydration 경고는 별개 기존 이슈.

### 2026-10-14 — purpose common contract A/B/C (local only)
- A: preserve safe change/test interpretations and exact selected/counter locations; quote/location-only results stay unknown, no raw quotations stored. Optional source/condition fields retain old signed DTO compatibility. Empty purpose/evidence and purpose-free runtime fallback fail before saving.
- B/C: shared partial-diff reasons, source-kind metadata, static-source freshness independent of CI-only changes, closed numeric projection diagnostics; same safe purpose reaches signed tenant API/UI/text/JSON export with exact-SHA encoded links. No extra model output requirements, authority/model/budget/read caps changes or private/share expansion.
- Validation: 111 distinct related tests/7 files pass by latest per-file observations; final type/build/diff pass. Full suite ran once: 3659 pass/30 fail/93 skip; two compact-final fixture expectations corrected and passed, other 28 failures reproduced with task-start product snapshots (8 files). No full-suite repeat, paid/deploy/commit/push. Original HEAD/branch/index and unrelated dirty preserved; incremental evidence: /private/tmp/agentproof-purpose-contract-fix-20261014/. Real model quality and PR122-specific historical cause remain unmeasured/unknown.

### 2026-10-14 홈 전환·보고서 첫 화면·색상 역할·390px
- 변경: 대시보드 브랜드 일반 클릭은 페이지 로드 없이 홈 상태(패널/선택 보고서 닫고 PR 목록)로 전환, 수식키/새 탭은 기존 href 유지. ReportTopSummary는 purposeReview 목적마다 핵심 변경/테스트 설명 한 줄과 인용 위치를 직접 표시(기존 visible/interpretation 규칙과 "Selected changes" 유지). 적합 판정은 모델 해석이므로 성공색 대신 중립 강조(Fits), 충돌만 경고색(Conflicts); 안 읽은 알림은 브랜드색 대신 중립 표시. 390px 브랜드 터치 영역 44px.
- 참고 지침(읽기만): Impeccable@2f98774f distill/clarify/adapt/polish/colorize, Anthropic frontend-design@8d392c81 SKILL.md.
- 검증: 관련 5파일 114 pass, typecheck·build pass. 로컬 데모 1280/390에서 브랜드 클릭 후 페이지 유지·inbox 닫힘·넘침/작은 터치영역 0, purposeReview 화면은 fixture 렌더로만 확인(실제 인증 운영 데이터 미확인). 대비 Fits 12.9/Conflicts 6.0/Selected 7.2/설명 5.1:1.

### 2026-10-14 보고서 읽기 중복 정리(모바일 스크린샷 기준, 미배포)
- 변경: 요약은 목적(보통 굵기)·대표 해석 1줄·클릭 가능한 path:range 1회만, 목적 위치와 같은 "Inspect first" 행은 생략, 상세에 남은 조건/추가 해석/추가 참조 개수 안내. 대시보드 상세(`leadInSummary`)는 요약에 보인 목적·대표 해석·첫 참조를 반복하지 않고 Fit/Source/Conditions/Exceptions/추가 해석·Test meaning/기타 참조만 표시. 긴 경계 문구는 한 줄+"About this boundary", full SHA는 "Full revisions"로 이동(짧은 SHA는 참조 옆). 버튼은 primary(Evidence & code)→Copy→GitHub(중립 버튼), 390px에서 2열·44px. 테스트 기반 대표 해석은 "Test meaning:" 표시. 단독 렌더(ReportView/share)는 전체 내용 유지.
- 검증: 직접 테스트 33 중 신규/갱신 포함 31 pass, 실패 2는 시작 스냅샷 코드에서도 동일(report-reading in-app reader 순서), reading-workspace 로그인 경계 문구 1건도 이번 변경 무관 기존 실패. typecheck·build pass. PR122 안전 fixture 390/360/1280: 목적 2→1, 해석 2→1, README 범위 4→1, 첫 화면 full SHA 2→0, 모바일 44px 미만 0, 가로 넘침 0. 실제 인증 운영 데이터 미확인.


### 2026-10-14 — model prose contract (local only)
- Explicitly authorized removal of code-looking/source-line echo and execution-claim prose classifiers. Preserve model purpose/change/test wording without normalization; no new raw-source fields. Text length/control/secret/DTO/ref/SHA/quote, signed tenant/share, admission and server-owned execution protections remain. Supports/contradicts stays model interpretation; deterministic source-owned criteria unchanged.
- New regressions red10→green10; related8files236pass, final author-source regression1pass, type/build/diff exit0 (initial test-helper type error corrected). Mock POST→compiler→signed store→authenticated GET→UI preserves prose without execution promotion; legacy signed DTO compatibility retained. No full-suite repeat, paid/deploy/commit/push. Vite rejected sentence unavailable; actual model effect unmeasured.
- Original HEAD/branch/index and unrelated dirty preserved. Incremental diff/check/preservation evidence: /private/tmp/agentproof-purpose-prose-contract-20261014/.

- 2026-10-14 private purpose 연결(로컬): 기존 서버 private grant v1/설치·repo 결속과 현재 권한 재검사를 purpose 읽기·count/generate·final·저장에 연결. 미공급 retention boolean 제거, legacy observer private 차단 유지. 최초 동의/설정 OFF→ON은 기존 persist 흐름 재사용하며 목적 적합 설명 전송 용도 문구 명시. tenant 요약 DTO/HMAC·원문 비저장·public share 제외 유지. 회귀 red→green 및 관련/type/build 검증 기록: /private/tmp/agentproof-private-purpose-implementation-20261014/ (최종 결과 참조). 이번 배포/유료 호출 없음; 운영 PR44의 실제 성공·사용량은 미확인.

- 2026-10-15 — 보고서 언어 backend: 기존 repository grant/settings GET·PATCH에 `reportLanguage: en|ko`와 atomic RPC/기존 테이블 `report_language` migration을 연결. web/mobile/queued/private 목적→최종 요청은 시작 시 언어를 고정하고 reviewer-safe `purposeReview.locale`에 저장(legacy 없음=en, 원문 인용·기존 보고서·공유 보호 유지). 관련 301개 통과, type/build/diff 검사; UI·paid·배포·원격 migration 실행 0. UI handoff/ko mock fixture·증분 diff: `/private/tmp/agentproof-report-language-20261015/`; 배포 전 migration 적용 필요.

### 2026-10-15 보고서 채택안 A + 보고서 언어(en/ko) UI (미배포)
- 변경: ReportTopSummary를 목적마다 결론(목적+중립 판정)→이유→근거(모든 인용 범위 1회, 디렉터리는 흐리게)로 재구성. 조건·예외·추가 해석·테스트 의미(공통이 아닐 때 출처)는 목적별 펼침 하나, 4번째 이후 목적은 "N개 더 보기", 보호 문구·범위·전체 리비전은 목록 아래 1회, CI는 서버 기록 줄로 분리. 판정 라벨 en "Consistent with stated intent / Differs from stated intent / Not enough evidence to judge / Selected changes", ko "변경 의도와 맞음 / 의도와 다른 변경 / 판단 근거 부족 / 선택한 변경 위치". 라벨은 저장된 `purposeReview.locale`(없으면 en)로만 고르고 모델 문장은 그대로 표시(`components/report-copy.ts`). 대시보드 상세(`leadInSummary`)는 목적 근거를 반복하지 않음, 단독 PurposeFacts는 locale 라벨. 설정에 "Report language" English/한국어(44px, "Applies to newly generated reports.")를 기존 settings PATCH `reportLanguage`로 연결.
- 검증: 관련 11파일 328 pass / 3 fail(시작 코드에서도 같은 기존 실패: in-app reader 순서 2, 로그인 경계 문구 1). typecheck·build pass. 로컬 fixture 390/360/1280 en/ko·legacy·위치만·테스트만·4개 목적: 가로 넘침 0, 44px 미만 0, 키보드 펼침 정상. 운영 migration 미적용이라 실제 언어 생성은 확인하지 않음.

- 2026-10-15 — en/ko+A UI+PR별 분석 배포 준비: 언어 migration의 동일 signature 재실행 실패를 PostgreSQL 호환 회귀로 확인하여 `CREATE OR REPLACE`로 수정, 구버전 11인자 호출/consent/RLS/service-only 보호 검증. UI의 저장 locale 고정 라벨을 copy/Markdown에도 재사용하고 signed auth GET→A UI/export 통합 검사 보강. 독립 요약 복사와 근거 export를 구분해 기존 reader 순서 검사 2개를 범위 맞게 유지; 로그인 경계문구 기존 1실패는 무관하여 미수정. 관련227/type/build/diff 통과, full/paid/deploy0. 운영 DB는 공식 CLI 인증 미제공·정상 SQL Editor sign-in 필요로 적용 BLOCKED(사용자 설정 변경0); guarded 단일 migration SQL/근거 `/private/tmp/agentproof-enko-release-readiness-20261015/`. 기존 dirty/HEAD/index/branch 보존.


### 2026-10-15 — 개발 전용 analysis 단계 진단 (기본 OFF)
- 승인 범위: 기존 manual analysis/provider/source/compiler/projection/store와 로컬 client 수신 단계에 allowlisted hash/count/closed 상태만 연결. request correlation 재사용, 보고서/언어/UI/권한/예산 의미 불변; 원문·예외 메시지·비밀 미기록.
- 서버 `AGENTPROOF_ANALYSIS_DIAGNOSTICS=1`, client 개발 빌드 `NEXT_PUBLIC_AGENTPROOF_ANALYSIS_DIAGNOSTICS=1`만 opt-in. 새 endpoint/DB/영구 원문/서비스 UI 없음. 서버 response return은 client 수신 증명이 아님.
- 증분/검사/2실행 비교 안내: `/private/tmp/agentproof-analysis-diagnostics-20261015/`. 로컬 관련 회귀·type/build 검증 기록 포함. 이번 paid/배포 없음; PR48 과거 원인 및 의미 정확도는 미확정.

### 2026-10-15 — PR별 미수신 오류와 새 저장본 대조
- 승인 범위: RepositoryCommitBrowser의 기존 PR별 요청/이력 상태만 수정. 요청 ID·시작시각·head·기존 report IDs를 고정하고 새 이력의 저장본과 대조해 이전 transport 오류만 정리; 새 요청/권한·HTTP 실패/기존 보고서/동시 미수신 출처 모호성은 유지. 저장본 확인은 GET만 사용하며 분석 재호출 없음.
- 검증: 직접 회귀 red→green, 관련3파일91pass(신규19), type/diff pass. 전체 suite/build/배포/paid 재실행 없음. 기존 dirty/HEAD/index/branch 보존.
- 근거/회복: `/private/tmp/agentproof-stale-network-fix-20261015/`에 증분diff·검사·PR46 단계 시간표. 기존 실제 진단 기준 server166.162s/provider37.378s, 원 최초 client Load failed 원인은 미확정. 운영에는 아직 미반영.

### 2026-10-15 — PR46 두 실행 차이와 모바일 수신 진단 보완(미배포)
- 새 실행 안전 이벤트 68개를 기한 내 회수. 같은 source bundle/목적 요청 hash·설정인데 P1부터 조건1/예외3→조건2/예외1로 달라짐; 양쪽 같은 원문5개 전달, before 인용 추가는 획득 증가 아님. 각 저장→후속 GET의 report/DTO hash 일치. 원 최초 client Load failed 원인은 기록 부재로 미확정.
- 기존 default-OFF 진단에 정상 tenant auth/CSRF·닫힌 enum/시간/수량만 받는 bounded POST, client 수신/본문/abort/visibility/offline 관측, 서버 소유 tenant hash와 응답 직렬화 bytes를 연결. 진단 실패는 분석/응답 결과를 바꾸지 않으며 raw본문/URL/예외/비밀 미전송. 기존 stale 오류 복구 패치 보존; 이번 paid/배포/commit/push 없음.
- 직접 회귀 red→green, 관련6파일164pass/type/build 통과. 증분diff·두 실행 비교·수집/한계 안내: `/private/tmp/agentproof-pr46-rerun-diagnostics-20261015/`. 실제 모바일 수신 원인 분류는 향후 배포 후 수집 필요; 과거 원인·모델 의미 정확도 개선으로 주장하지 않음.

### 2026-10-16 — Saved reports OFF 수동 저장 경계(미배포)
- Dashboard retained 요청만 기존 credential/grant 검사에 requireSave를 전달해 public/private 저장 OFF를 count/model 전에409로 거절. 저장 직전에도 기존 session/private 동의 검사 후 같은 uncached credential/grant·설치/repo 결속을 재확인. 비저장 분석과 analysisEnabled 의미는 유지.
- 신규8회귀 중4개 기존결함 red 확인 후 모두 pass, 핵심2파일74pass. 추가 auth/budget20개는14pass/6fail이며 변경 전 코드 overlay에서도 같은6실패(기존 GitHub collector mock 경계) 확인·미수정. type/diff pass; 서버 경계만의 작은 변경으로 build/fullsuite 반복 생략. 기존 dirty/HEAD/index/branch 보존, paid/운영설정/배포/commit/push0.
- 증분diff·검사·baseline 실패 대조: `/private/tmp/agentproof-saved-reports-off-fix-20261016/`. 실제 운영/모델 검증은 미실행.

### 2026-10-16 대시보드·보고서 시각 정리(4개 UI 스킬 참고, 미배포)
- 변경: `reading-workspace.css` 끝에 "quiet document workspace" 블록 추가(보고서만 테두리 표면, 저장소 줄·보고서 목록·inbox·설정 저장소 행은 구분선 목록, 선택 상태는 중립 배경+얇은 초록 선, 행 높이/모바일 간격 축소, 버튼 hover/active/reduced-motion, text-wrap, tabular-nums, Delete account 44px). ReportTopSummary 인용 범위를 디렉터리(모바일 별도 흐린 줄)/파일명/줄 범위(줄바꿈 금지)로 분리, 경로·SHA에 `translate="no"`. 로딩 문구 "…". 모델 문장·locale 계약·기능 변경 없음.
- 검증: 관련 11파일 262 pass / 1 fail(기존 로그인 경계 문구). typecheck·build pass. 로컬 demo(360/390/1280) 넘침 0, 44px 미만 0(전: Delete account 24px), fixture en/ko·긴 경로·목적 4개·위치만·테스트만 넘침 0·대비 5.16 이상·키보드 펼침 정상. 실제 로그인 화면은 확인하지 않음.

### 2026-10-16 색상 역할 정리(Impeccable colorize·Taste palette, 미배포)
- 변경: 초록 틴트 중립색(배경·본문·보조·구분선)을 중립 graphite/warm paper로 교체, 브랜드 초록은 로고·주 버튼·focus·선택 선·이동 링크에만 유지. CURRENT/Analysis ready를 중립(아이콘+문구 유지), hover를 초록 글자→중립 sunken 배경, 컨트롤 경계 3:1(`--workspace-control`), 체크박스 경계 2.87→3.48:1, inspect-first·목록 아이콘 녹색 틴트 제거, 상태색(ok/wait/fail/none) 미세 조정. 선언 위치(`reading-workspace.css` 토큰·하드코딩, `globals.css` st 토큰·status-token)에서 수정, 배치·문구·동작 변경 없음.
- 검증: 관련 8파일 158 pass / 1 fail(기존 로그인 경계 문구). typecheck·build pass. demo 390/1280 본문 저대비 0, 컨트롤 경계 ≥3.21, focus ring 7.85, fixture en/ko·긴 경로 넘침 0·44px 유지·최소 대비 5.16→5.72.

### 2026-10-16 — Dashboard read/error presentation recovery
- Authorized local fix only: distinguish failed/loading reads from successful empty data, retain prior data except access denial, retry all three reads with latest-request guards, and keep action/read errors separate. Project job failures through fixed user messages without exposing internal codes/arbitrary summaries; private job diagnostics unchanged. Related 185 tests (8 files), typecheck and build passed. No deploy/paid/regen/commit/push. Original mobile transport/parsing failure remains UNKNOWN. Recovery: `/private/tmp/agentproof-dashboard-error-fix-20261016/result.md`.

### 2026-10-16 팔레트 재설계(쿨 뉴트럴 + ink 주 버튼, 미배포)
- 변경: warm cream 배경·포레스트 그린 주 버튼·갈색 대기 문구 조합을 쿨 그레이 canvas(#f3f4f6)+흰 표면, 거의 검정 본문(#111418)·보조(#555c67), ink 주 버튼, 더 맑은 브랜드 초록(#17614c, 로고·focus·선택·링크만)으로 재설계. CI 통과·대기 칩은 중립 바탕+색 아이콘(문구 유지), 실패만 붉은 채움 유지, Inspect first 대기 문장은 ink+앰버 막대. 선언 위치(`reading-workspace.css` 토큰·주 버튼, `globals.css` st 토큰·tone 규칙)에서 수정, 배치·문구·동작 변경 없음.
- 검증: 관련 4파일 71 pass / 1 fail(기존 로그인 경계 문구), build pass. demo 390/1280 AA 미달 0·컨트롤 경계 ≥3.34·focus 7.37, fixture en/ko·긴 경로 넘침 0·44px 유지·최소 대비 5.71.

### 2026-10-16 — AgentProof source-focus mark and approved release
- Authorized one native SVG mark shared by home/dashboard/sign-in; home behavior/name retained. Logo-focused7 tests, type/build passed; local24/32/44 monochrome and390/1280 header/focus/contrast checked. Release includes previously validated read/error messaging + cool-neutral palette only. No paid/regen/DB/permission/commit/push. Snapshot/deployment evidence: `/private/tmp/agentproof-logo-release-20261016/result.md`.

### 2026-10-16 DiffEvidence 리브랜딩(사용자 제공 로고, 미배포)
- 변경: 사용자 표시 제품명을 DiffEvidence로(대시보드·로그인/entry 헤더, 페이지 title, 보고서 copy/export 머리말, 공유/상세 보고서·계정 삭제·legacy analyze 헤더, ReportView export 안내). 제공 PNG(투명 배경 확인)를 모양·색 그대로 crop·resize해 `public/brand/diffevidence-mark.png`(253x192)와 `src/app/icon.png`(256 favicon)로 사용, 공유 `DiffEvidenceMark` 컴포넌트로 교체. 초록 브랜드 제거: 주 버튼·focus·링크·체크는 graphite(#1d1c1a), 선택 행 가장자리만 로고 taupe(#7b7168), 중립 canvas #f4f4f3. GitHub App명·설정 주소 안내·버전 동의문·marker comment·내부 ID·저장 데이터는 유지.
- 검증: 관련 12파일 159 pass / 1 fail(기존 로그인 경계 문구), typecheck·build pass. demo/sign-in 360/390/1280 넘침 0·44px 미만 0·AA 미달 0·컨트롤 경계 ≥3.53·focus 17:1, fixture en/ko·긴 경로 정상.

- 2026-10-16: DiffEvidence report hierarchy backend/output: added optional cited per-clause changeSummary/scopeNotes, preserved legacy signed reads and source/authority guards, and shared tenant Copy/Markdown formatting with independent claim refs. Local source/store/authGET/export regressions and type/build verification recorded in /private/tmp/diffevidence-report-hierarchy-backend-20261016/. UI handoff only; no deployment or paid evaluation.

- 2026-10-16: Took over Claude's report hierarchy UI; preserved its en/ko labels and before fixtures, completed one shared overview/claim-evidence/details renderer for dashboard and ReportView, retained receipt/source/freshness boundaries. Local regression/browser/type/build evidence: /private/tmp/diffevidence-report-hierarchy-ui-sol-20261016/. No deployment or paid calls.

- 2026-10-16: DiffEvidence concise report/nav/settings UI (Claude, not deployed). Removed developer-facing report text from the screen (freshness help, intent-origin label, receipt sentence, model note/boundary, intent details, author-claim source, revisions disclosure, full head SHA, evidence-only footer); short verdicts (Fits/적합 · Conflicts/불일치 · Insufficient evidence/근거 부족), single model-interpretation label, CI records kept. Icon-only brand/settings/report nav with aria-label/title/44px, settings back button, settings copy en/ko from repository reportLanguage (same-meaning consent translation; version/grant unchanged). Copy/Markdown export unchanged (still contains disclaimers). Related tests 201/202 (1 pre-existing sign-in boundary failure), tsc/build pass. Evidence: /private/tmp/diffevidence-concise-ui-claude-20261016/.

- 2026-10-17: Core review-information selection + common output guidance (Claude, not deployed). Compared fixture PRs 46/47/48 (config / docs-text / behavior) at head: importance = what changes the purpose-fit judgment (behavior/value/config, qualifiers, stated constraints, conflicts); accompanying provenance/notice/location items stay brief and after the lead change but are core when they are the PR's subject or a requirement; PR-wide scope stated once. Applied to purpose-provider.ts common purpose sentence and final editing tail only (en/ko identical; no schema/renderer/store/limit change). Tests: 7 related files pass after fixing one stale UI heading assertion; tsc/build pass. No real model call, so generation effect is unverified. Evidence: /private/tmp/diffevidence-core-selection-claude-20261017/.

## 2026-10-18 mobile return recovery
- Authorized local-only fix: unconfirmed analysis transport/body delivery checks existing saved history once, defers while hidden, and rechecks on the dashboard visibility-return signal. Matching new PR/head/version only confirms saved availability; known HTTP/auth failures and unrelated/newer attempts remain separate. No paid POST retry, polling engine, server/diagnostic flag changes or deployment. Focused 138 cases and typecheck pass; browser event simulation recorded separately; real iOS background transport cause remains unconfirmed. Recovery artifacts: `/private/tmp/diffevidence-mobile-return-fix-20261018/`.

## 2026-10-18 native report and remote push connection
- Authorized local-only sequential package after mobile-return recovery: reuse current dashboard/report/enko settings and retained native PR routes; refresh on native resume; DiffEvidence native assets/name; explicit OS push opt-in, encrypted session/member-bound registry, tenant-authorized report taps, after-save/terminal-job delivery via APNs/FCM with durable dedup and bounded retry. Existing private consent, source/quote/SHA and budget contracts unchanged. Source migration/API added, no operating SQL/deploy/paid/device install. Mobile type/build + both Capacitor sync and Android debug/iOS unsigned compilation recorded. Final checks/remaining provider setup: `/private/tmp/diffevidence-native-push-20261018/result.md`; first package evidence remains separate.

- 2026-10-18: Authorized production release of verified mobile-return fix + native retained/push support: `dpl_G9Hoc7AxntiwqBJ6xXphU1zwVD2P`, canonical READY; snapshot `73da1f0e…a2356`, uploaded hashes/auth/login/diagnostic-OFF/guest390 smoke passed. Provider keys absent (names-only metadata); optional push leaves saved ACK intact. Operating migration success REPORTED by user, independent schema read unavailable; no SQL rerun/paid/device install. Existing Android debug APK/iOS unsigned artifacts preserved; APNs/FCM/provisioning/device verification remain. Evidence: `/private/tmp/diffevidence-native-server-production-20261018/result.md`.

- 2026-10-18: Desktop/mobile UI interaction check (Claude, not deployed). Reproduced in a local split-mode fixture harness: with evidence open, a text-selection drag scrolled the whole page 246–346px because the visually hidden report heading (absolute) escaped the split report pane; fixed with `position: relative` on the pane. Aligned split panes (reading-workspace override left a 4/16px offset). Mobile PR lookup to 44px and baseline-aligned wrapped PR numbers. Icon off-centre not reproduced (≤1px). Related tests 300/300, build pass. Evidence: /private/tmp/diffevidence-ui-interaction-claude-20261018/.

- 2026-10-19: "Evidence & code" now opens a cited-code reader (Claude, not deployed). Cause: purpose reports hid PurposeFacts under leadInSummary, leaving a closed collected-changes list; claim refs only linked to GitHub. New PurposeCodeEvidence lists cited locations once, opens the first readable one through the existing authenticated report-code reader with the cited range marked, and offers summary "Read code" buttons; base/non-collected locations stay GitHub-only (server unchanged). Fixture harness 1280/390/360 checks, related tests pass, tsc/build pass. Evidence: /private/tmp/diffevidence-evidence-code-claude-20261019/.

- 2026-10-19: Sol took over cancelled concise-output task (backup bytes match; completed cited-code reader preserved). Common en/ko purpose/final instructions now favor plain behavior/effect with material qualifiers retained; shared human copy/Markdown matches the existing short UI verdict/claim refs without generated stock repetition or revision dumps. Stored/model prose and JSON/schema/signature contracts unchanged. Local related161/11files, type/build and10 synthetic browser cases360/390/1280 pass; six manual editorial examples are not model-quality evidence. No deploy/paid. Recovery: `/private/tmp/diffevidence-concise-output-sol-20261019/result.md`.

### 2026-10-20 — purpose timeout cancellation and closed provenance
- Authorized: fix dropped localization/source cancellation, retain original timer reasons in private failure logs; unchanged limits/profile/privacy/budget. Added tenant-bound repository hash + PR anchor; diagnostics flags remain OFF.
- Validation: signal regression red→green; related235 pass/13 independently reproduced pre-existing failures, typecheck/build pass; no paid analysis. Production deployment and safe smoke recorded in /private/tmp/diffevidence-timeout-fix-20261020/. Historical PR48 timeout origin remains unknown.

### 2026-10-20 — core changes first in report reading
- Authorized local prompt/UI/export adjustment: primary cited behavior and explicit conflicts before separate execution receipts; scope/intent background, extra purposes and supplementary tests remain in Details. No schema/storage rewrite or semantic filtering; exact refs/code reader and timeout package preserved.
- Validation:4 red regressions→131 related pass/type/build;10 synthetic browser fixtures390/1280, same-input before/after samples, code reader/clipboard/JSON preserved. No deployment/paid generation; real model ordering remains unmeasured. Evidence /private/tmp/diffevidence-core-first-20261020/.

- 2026-10-20 core-first 표시 감사 후속: 정상 인증 PR48(05:28:49Z) DTO/운영 DOM으로 기존 동작우선·scope 상세가 이미 정상임을 확인. 모든 선택 목적/불일치 정적테스트 본문 보존, Copy 판정 후순서, 저장 locale 보고서 버튼/native back 표식, 공통 평이한 지침 수정. 관련191+mobile6/type/build 및 실저장형태 포함10화면 검증. 유료0; production 배포/실모델 표현 효과는 별도 확인 기록.

- 2026-10-20: Reading-workspace design pass (Claude, not deployed, CSS only). Lists narrower (25–30rem) and flat (version rows, neutral selection edge, neutral "Latest"), report on one white surface (grey overview box removed, PR number as meta, 23/16/14/12 type, 70ch prose), quiet topbar icons, mobile full-width report sheet with primary + shared secondary action rows, Sentry-style code header+lines, settings/inbox rows, 160ms reveal (reduced-motion off). Fixed settings first-section styling lost after the back button. Fixture harness 360/390/1280/1440 before/after, content/links identical, desktop lock kept; tests 373/375 (2 pre-existing source-text failures from another worker's label change), typecheck/build pass. Evidence: /private/tmp/diffevidence-ui-design-claude-20261020/.

- 2026-10-21: Front door and first-connection presentation (Claude, not deployed, no Figma). Home explains the report with a labelled sample and the 3 GitHub steps (sign in → install app/choose repositories, owner approval → PR report) with one sign-in action; signed-in redirect/OAuth start unchanged; no anonymous analysis. Signed-in users without repositories get a "Connect a repository" guide whose current step carries the real action (install, confirm access while still signed in, choose installation/repository); private consent dialog takes focus; wording/consent versions unchanged. Product-name copy → DiffEvidence (GitHub App name kept). Mock-harness checks 1440/1280/390/360, tests (2 pre-existing literal failures), mobile 6/6, typecheck/build pass. Evidence: /private/tmp/diffevidence-frontdoor-claude-20261021/.

- 2026-10-21: Concise copy and neutral colors (Claude, not deployed). Removed legacy Priority/Evidence from report status and list, sign-in boilerplate, home CTA extras, report-language helper; private setting now "Allow private PR analysis"/"비공개 PR 분석 허용" with the unchanged notice in one disclosure open only while consent is needed (version/grant unchanged); automatic analysis copy matches real triggers (opened or new commits). Blue accent → soft charcoal, cream surfaces → cool gray; computed-color scan shows no blue/warm surfaces (semantic STALE amber kept). Tests 212/214 (2 pre-existing literal failures), mobile 6/6, typecheck/build pass. Evidence: /private/tmp/diffevidence-concise-neutral-claude-20261021/.

- 2026-10-21: Home visual design (Claude, not deployed; Figma unavailable in session, code-native). Astra EN copy; value + CTA → one fictional sample window (report claims with refs beside a neutral dark code pane, ref buttons switch the sample excerpt) → three start steps; removed long steps and Shows/Does not. Neutral cool gray/white, soft charcoal, no blue/green/cream (computed scan clean); motion only on sample switch, reduced-motion off. Harness 1440/1280/390/360 overflow 0/44px/focus; tests 87/89 (2 pre-existing literal), mobile 6/6, typecheck/build pass. Evidence: /private/tmp/diffevidence-home-visual-claude-20261021/.

- 2026-10-21: Regenerate now confirms inline below its button without changing the selected version/list; explicit confirmation alone starts analysis. Unknown-delivery history GET shows en/ko checking status/spinner and synchronously locks same-PR generation/duplicate checks; settle/repo cleanup preserves other PRs and request identity. 64 focused regressions/type/build, real dashboard mock 360/390 position/44px/GET-state checks; PR45 production read found 2 saved versions and a recent PR45 assess/validation/purpose_final_quote HTTP503 (exact tenant/repo anchor attribution not independently matched). No paid analysis or deployment. Evidence /private/tmp/diffevidence-regenerate-inline-20261021/.


### 2026-10-21 — 수동 저장 분석의 기존 durable queue 연결
- 승인 범위: Dashboard/native 접수·상태 조회와 기존 worker/서명 저장 연결. 202는 접수만 뜻하며 client 종료/조회 취소는 서버 job을 취소하지 않는다. 같은 head 활성 job/동일 요청은 재사용하고 종료 후 명시적 새 요청만 새 revision으로 접수한다.
- 기존 inline Regenerate/확인 spinner·PR별 선택 보호, source/quote·동의·tenant/설치·저장 ON·예산/정산 경계를 유지했다. `/analyze` 일시 분석은 변경하지 않았다.
- 로컬 mock 통합/직접 UI·웹/모바일 검증 기록: `/private/tmp/diffevidence-manual-analysis-queue-20261021/result.md`. 운영 RPC migration `202610210001_workspace_analysis_queue.sql`은 소스만 준비, 미적용/미배포/실모델·실 worker dispatch 0. 기존 UI 문구 기대 5건과 모바일 기존 테스트 타입 오류는 별도 기록한다.

- 2026-10-21: 큐 저장 결과 재조회 연결 수정(미배포). 상세 GET의 누락된 opaque report ID를 반환하고, 원문 provenance 없는 서명 tenant DTO는 purposeReview의 정확한 head로도 결속 검증(존재하는 모든 SHA 일치 필요). 실제 route→worker→signed store→GET→UI 모의 통합 및 ID/repo/PR/head/revision/권한/서명 음성 사례 포함 121 pass, type/build 확인. 사용자 PR45 22:38:27 KST 저장은 REPORTED; 운영 POST202/GET200은 확보했으나 실행 귀속/사용자 JS 버전은 미확정. paid/배포0. /private/tmp/diffevidence-pr45-result-match-fix-20261021/.

- 2026-10-21: DeepSeek 테스트 오프라인 준비. 공식 현행 모델/Responses JSON Schema 문서를 확인하고 공통 prompt/schema/final parser 재사용 어댑터와 mock 63 pass/type를 준비했다. 운영 Luna/예산/동의 설정 불변; 정확 사전 count 및 DeepSeek 가격·정산 연결은 미확인/미구현으로 live admission BLOCKED. 키 읽기·실모델·배포0. /private/tmp/diffevidence-deepseek-test-prep-20261021/.

- 2026-10-21: DeepSeek Flash1017/high 합성 단회 smoke 코드 준비(미배포). 실제 provider 이름과 공식1M 문맥의 보수적 상한·peak cache-miss 가격을 기존 budget reserve/settle에 연결, 2048 output/기존60s/자동retry0. 107 mock/type pass. production dpl_Ds6Q7BwAueykjuN3WF7PNmC54SUt 키 존재는 metadata 확인했으나 현 process 키 없음/기존 원격 실행 경로 없음으로 실제호출0; 운영 DeepSeek 가격설정 미확인, DB/키이동/배포0. /private/tmp/diffevidence-deepseek-1017-smoke-20261021/.

- 2026-10-21: 서비스 공통 purpose를 DeepSeek Flash1017/high로 로컬 연결. 목적/전체탐색/final은 동일 provider, 기존 private권한·원문비저장·quote/SHA·정산/timeout 보호 및 PR45 ID/SHAfix 보존. 실제entry→durableworker→signedstore→authGET/UI 모의 회귀 포함405pass/기존5문구fail, 최종직접48pass(중복)/type/build pass. 운영가격·예약설정 미확인으로 전환배포 보류, 읽기/최소가격추가 SQL은 tmp에만 준비; DB/paid0. /private/tmp/diffevidence-deepseek-runtime-20261021/.


### 2026-10-22 — Locate deadline timing diagnostics (local only)
- Authorized closed private round timings: request/job+PR/hash anchor, grant/visibility, source, reservation/settlement, provider headers/body/parsing; one summary or abort snapshot, no content logging or behavior/timeout/profile change.
- Complete locally:139 related pass (including14 new cases), final type/build pass; fake-clock pending90s, source8s, nested/parallel accounting and privacy checked. Evidence `/private/tmp/diffevidence-locate-timings-20261022/`. No deploy/paid/worker trigger; actual production90s bottleneck remains unmeasured.


### 2026-10-22 — DeepSeek incomplete-response closed diagnostics
- Authorized: existing private failure log gains allowlisted completion status/reason and safe input/output/cache/reasoning token counts; no response text or success/limit/profile change.
- Local86 related pass/type/build pass; actual provider mock→wrapped private logger red→green, malformed canaries rejected. Release artifacts `/private/tmp/diffevidence-incomplete-diagnostic-production-20261022/`; paid/regen/DB/worker triggers0; actual cause awaits a future user run.

### 2026-10-22 DeepSeek output allowance (local only)
- Approved32768 combined reasoning/output for all common purpose stages; request/usage/admission use the same ceiling. Preserved model/high, timeouts, privacy, quote validation and budget caps.
- Regression122pass (red9→green), type/buildpass; manual reserve-only SQL prepared at /private/tmp/diffevidence-deepseek-output-limit-20261022/update-deepseek-reserve.sql (FX1500:796.263KRW with50% headroom). DB not applied, no paid calls/deployment; actual completion remains unverified.

- 2026-10-22: Code-surface UI pass (Claude, not deployed, CSS only, base f0ee9d81). Identifiers (repository, PR number, version/time, check/fit states, section captions) in monospace; claims as diff-gutter rows; file:line references as chips inside the unchanged 44px controls; cited-code reader on the home sample's dark surface with a numbered gutter and cited-range rule. Palette unchanged (neutral gray, charcoal accent; no blue/green/cream). Mock-API harness 1440/390 for list/report/details/code; typecheck pass; components 300/304 with the same 4 failures on the untouched base.

### 2026-10-22 Private authorization read parallelism (local only)
- Read-only Cloud handoff comparison: remote f0ee9d81 matches all289 deployed source files; main differs on13 keyUI paths. Cloud selected commit remains unknown; no remote edits.
- Kept every private source/provider/final-store and revoke/saveOFF boundary; only independent current-grant and installation reads within isPrivateAnalysisGrantCurrent run concurrently. No cache or guard removal. Mock33-check runtime timing34650→21450ms, lookup counts unchanged; related110pass/type/buildpass. No deploy/commit/push/DB/provider call; production latency/success unverified. Evidence /private/tmp/diffevidence-private-auth-parallel-20261022/.

### 2026-10-22 Private authorization adjacent duplicate removal (local only)
- Matching GitHub backend now owns fresh source/manifest before-and-after guards; generic/wrapped backend, different authorizer/subject, cached content and null reads retain repository checks. Removed synchronous setup duplicates; frozen-spec authorization retained. No permission-result cache, revoked/private/saveOFF weakening or timer/provider change.
- Actual-function fake-clock scenario:33→23 checks,165→115 external lookups,21450→14950ms after prior parallelism; production improvement unverified. Evidence /private/tmp/diffevidence-private-auth-dedupe-20261022/. No deploy/paid/DB/commit/push.

### 2026-10-22 PR45 third failure attribution: final assess 60s provider timeout (no product change)
- dpl_3oTHeVU274LmeP6zp2ygBjkyTr4s request sq5pg-1792665123569 / job 12de46cf: locate success 30.7s (10:34:25Z), then assess/validation purpose_timeout provider_timeout 60000, HTTP null (10:35:27Z). Localization is no longer the bottleneck; final call breakdown and pre-localization split are unmeasured.
- Fake-clock repro on actual assessPurpose: final >60s reproduces the same closed failure with 118s analysis budget left; <60s completes. Final is bound by three 60s timers (purpose-assessment invoke, DeepSeek provider, paid-budget CALL_TIMEOUT_MS) inside 180s analysis/300s route. Timer change held for approval; evidence /private/tmp/diffevidence-pr45-failure-claude-20261022/. No deploy/paid/DB/commit/push.
- 2026-10-23 approved option A (local only): explore_final_v1 assess alone now runs within the existing absolute 180s analysis deadline (invoke, DeepSeek adapter and optional paidProviderCall deadlineSignal replace their fixed 60s); purpose/locate/other providers keep 60s; 180s/300s, model/output/price/reserve and auth unchanged. Fake-clock red6→green, related 497 pass (6 retained-analysis failures identical on baseline), type/build pass. Evidence /private/tmp/diffevidence-final-deadline-claude-20261023/. Paid success unverified.
- 2026-10-23 production: latest pre-fix failure 17:15:54Z (cron worker, job 12de46cf, PR45) was the same assess provider_timeout 60000 (HTTP 200, transport) after locate 58.8s. Frozen 289-file snapshot 1162d03e… (only these 3 files differ) → dpl_CzSdgcYcGwKNadMeDDTR8FxGQZ65 READY on agentproof-pearl; 288/288 uploaded hashes, smoke/401/diagnostic-OFF probes pass, other 27 aliases unchanged; rollback dpl_3oTHeVU274LmeP6zp2ygBjkyTr4s. Evidence /private/tmp/diffevidence-final-deadline-production-claude-20261023/. No paid/worker trigger; real final completion unverified.

### 2026-10-23 Report generation waste removal (local only)
- Per DeepSeek call, runtime provider drops the two checks adjacent to the assessment invoke's own pre/post checks (only synchronous prepare/decode between); the reservation-to-transport check stays (5→3 per call). Runtime authorization starts the metadata-only visibility read alongside the first grant read (denied grant still wins; post-visibility grant recheck kept). Repository preparation (input-only) now overlaps the purpose call; purpose errors win, a repository error is still reported at locate/source, cleanup aborts/disposes it.
- New regressions red7→green127; related 530 pass (same 6 baseline retained-analysis failures), type/build pass. Timing-pin mocks updated 21450→19800, 14950→13800, 100→70ms. Est. ~20-25s off the critical path per PR45-like run (not measured in production). Model/high/output/timers/budget/auth semantics unchanged; queue 45s CI wait left as proposal. Evidence /private/tmp/diffevidence-reduce-waste-claude-20261023/. No deploy/paid/DB/commit/push.
- 2026-10-23 DeepSeek beta budget simplification (user-accepted risk): adapter no longer calls paidProviderCall (0 config/reserve/check/settle/close RPCs per DeepSeek run; prepaid provider balance is the control); fetch/body bounded by the existing deadline with an abort race; usage/model/status/schema checks kept; adapter checks adjacent to invoke removed (2 authorizations per call). Other providers' budget path unchanged. Tests whose revocation/save-off triggers were budget RPC events moved to first-model-request/after-final points. related 572 pass (same 6 baseline), type/build pass. Analysis 300s NOT applied: Vercel Hobby max function duration 300s leaves no prep/save room; 180s kept. Deployed with waste package: dpl_3ENcN1LiFedhMNFjwJqbazXGFV1p (snapshot c749eac1…, 288/288 hashes, smoke pass), rollback dpl_CzSdgcYcGwKNadMeDDTR8FxGQZ65. Evidence /private/tmp/diffevidence-deepseek-budget-simplify-claude-20261023/. Then, on explicit user re-approval, analysis deadline 180000→300000ms (purpose/locate 60s, locate 90s unchanged; final uses remaining): red3→green81, related 358 pass (same 6 baseline), type/build pass; dpl_2XBWdSYdkLbJRBvZf5YJmB1on9n3 (snapshot 337a6c0c…, only purpose-assessment.ts changed), 288/288 hashes, smoke pass. Limit: Hobby function max is also 300s, so prep/save outside analysis can be cut off by the platform.

### 2026-10-24 Core output: one rule per purpose, action-level explanations, final change inventory (local only)
- Replaced the shared explore purpose and final instructions (EN, ko via existing language line) per Astra PR45 design: one clause per intended rule with its input variants/preserved behavior, independent purposes split; final items are reader-visible actions with qualifiers/refs, tests as case → expected assertion. Final request coverage now carries request-local changeInventory (paths/status/rename origin, head/base SHA; complete only for exact-head reconciled, unredacted, ≤300 list); never citable, not stored. Schema/projection/storage/UI unchanged.
- New tests red10→green; related 471 pass (same 6 baseline retained-analysis failures), type/build pass. Real-model effect unverified. Evidence /private/tmp/diffevidence-core-output-claude-20261024/. Deployed on user approval: dpl_EM8zHowisjhqmFoBzSHgF4dQC1kg (snapshot ed4f0da1…, only these 2 files changed), 288/288 hashes, smoke pass; rollback dpl_2XBWdSYdkLbJRBvZf5YJmB1on9n3. 2026-10-24 follow-up after production purpose/parse/purpose_provider_schema (cause unconfirmed; raw output not logged): purpose instruction no longer asks to 'preserve source authority' (not a schema field; now server-owned), final asks scopeNotes with own evidenceRefs (schema minItems 1). DeepSeek schema failures now log a closed reason (empty/json/schema/output_bound/size) and allowlisted keyword only. DeepSeek docs list no json_schema strict field: not added. Failed-job UI after a lost 202 needs the history API to return non-active jobs: not changed. red7→green; related 449 pass (same 6 baseline), type/build pass. Evidence /private/tmp/diffevidence-purpose-schema-fix-claude-20261024/. Deployed on user approval: dpl_E4wU3unKzYCMHEnxjYu9BiFthzWr (snapshot 429ac01e…, only these 3 files changed), 288/288 hashes, smoke pass; rollback dpl_EM8zHowisjhqmFoBzSHgF4dQC1kg.

### 2026-10-25 Structural core output (Sol handover)
- Claude stopped after reading design (no package model run); explicit final purpose_units_v1 permits candidate grouping/context with exact partition/refs/quote/counter closure. Server derives unit IDs/source authority and stores member-specific qualifiers; legacy signed reports remain unchanged. Metadata inventory/internal limitation enums omitted from new final. Shared UI/exports show member details once; no extra model stage.
- New direct21pass; related464pass/6 preserved baseline failures, type/buildpass; Mac mock390/1280 no overflow. Production dpl_DXXqzDWCyMXyTccvJD8myp8RoDU8 READY/canonical with288/288upload hashes; PR45 actual run not started because no normal authenticated browser/API surface (no cookie/token extraction). Evidence /private/tmp/diffevidence-core-units-sol-20261025/.

### 2026-10-25 PR45 failure after purpose_units_v1 deploy (local only)
- dpl_DXXqzDWCyMXyTccvJD8myp8RoDU8 cron worker 7vhk4-1792926960149 (11:16:00Z), job 12de46cf: purpose/transport purpose_timeout provider_timeout 60000, HTTP 200 (body pending) at 11:17:08Z. Purpose request unchanged by units package except one wording tweak; earlier purpose calls were ~45-55s (estimated). Fix needs a purpose timer or effort decision (not authorized in this card); not changed. Added purpose_final_counter_reference to closed failure codes (was logged as unknown): red1→green, related 174 pass (same 6 baseline), type pass. Evidence /private/tmp/diffevidence-units-failure-claude-20261025/. Then (supervisor-approved fix A): purpose, like final assess, uses the remaining absolute 300s analysis deadline in invoke and DeepSeek adapter; locate keeps 60/90s. red4→green, related 441 pass (same 6 baseline), type/build pass. Deployed with the closed-code fix: dpl_7HmAoYAAA93fNrQKyFfhfeyt8y3F (snapshot 91786eb0…, 3 files changed), 288/288, smoke pass; rollback dpl_DXXqzDWCyMXyTccvJD8myp8RoDU8. No paid run (no auth surface).

### 2026-10-26 Purpose extra-field normalization
- Explicitly approved purpose-only allowlist drops unused top/goal/clause keys before adapter validation; required content/types/enums/length/source refs/privacy and server-derived IDs/authority stay enforced. Final/locate/shared validators remain strict. Purpose prompt now names the wire keys. No new model call, timer/budget/UI/schema change.
- Focused 19 new cases plus related provider/compiler/store/auth compatibility checks; type/build and deployment evidence: /private/tmp/diffevidence-purpose-extra-sol-20261026/ and /private/tmp/diffevidence-purpose-extra-production-20261026/. Actual PR45 single-run authorization is unused unless a normal signed-in app surface is available; no credential extraction or provider bypass.
- Deployment: dpl_4rhQWws8n2GygW6hUCUEeCQpwSyR READY/canonical, 288/288 uploaded hashes; 21 safe HTTP/OAuth/auth/diagnostic/asset probes pass, other 26 aliases unchanged; rollback dpl_7HmAoYAAA93fNrQKyFfhfeyt8y3F. PR45 actual generation BLOCKED: no available signed-in browser and normal session signedIn=false; targetPOST/paid runs0, no report body substituted.

### 2026-10-26 Final reader-facing expression (local only)
- Replaced the existing finalScopeInstructions and final-only language sentence per approved expression design; behavior/condition/result, error detection/reporting vs operation control, case→assertion tests, and background once. Both explore-final clause/unit formats share the rule; purpose/locate and unit assignment/source/counter/quote guards unchanged. Schema/store/UI/export/model/high/output/deadlines/budget untouched.
- Direct provider tests 107 pass (new en/ko real-adapter regression: red2→green, both final formats, one final request each, exact evidence packet/quote retained); typecheck/build pass. Evidence /private/tmp/diffevidence-expression-sol-20261026/. No deployment/paid call; manual examples are not model results. Earlier intentMembers detail duplication and actual model quality remain unmeasured.

### 2026-10-26 Claude Cloud code handoff — WIP UI audit, no further implementation
- User requested commit/push of all current work and cancelled the remaining local UI implementation. Base HEAD/remote: e355463551b73bfa7fbc297d18776d6474053a9e on codex/claude-image-design-20261022. Production is dpl_FZ8GfcoswWscmaM4ndJiLQmgYs6Y; this handoff itself is NOT a deployment.
- Included accumulated product/tests: current-grant read parallelism/deduplication; DeepSeek Flash/high32768, overall300 deadline and existing prepaid-provider budget simplification; grouped purpose_units_v1 with exact candidate/counter/ref/quote validation and legacy signed-read compatibility; purpose-only unused-key dropping; latest EN/KO final action/condition/result prose rules. Do not undo these protections or silently change model, output limits, deadline, consent/private boundaries or general diagnostic flags (OFF).
- Claude stopped on session quota; status idle/no active turn was read. Only new product change since the latest deployed snapshot is src/app/reading-workspace.css: wide (>=1180px), non-code split list column 19rem; consecutive purpose spacing 28px→20px. Keep these partial edits; no final completion report exists. ReportTopSummary.tsx changes are the earlier grouped-purpose renderer, not a new scroll-audit edit.
- Observed Claude logs: related component/export tests101 pass, completed Next build log (type validation included; separate exit-code receipt not preserved). Synthetic harness before24/after28 samples at360/390/1280/1440 show document overflow0/browser-error entries0. This is not real authenticated report, Safari or a completed keyboard/scroll/code-focus audit. No final screenshot review/acceptance report was saved. Local /private/tmp artifacts are NOT present in Cloud.
- Remaining UI scope: audit long KO/EN prose, long paths/refs, stacked CTAs, spacing and unnecessary wraps at360/390/1280/1440. Preserve readable body text and44px controls; never cut report content. Preserve desktop fixed panes, selection/drag behavior, code-close focus restoration, selected PR/version, reduced motion and exact-SHA code links. No prompt/schema/backend expansion is requested for this UI follow-up.
- Recreate synthetic reports from existing tests: src/components/ReportTopSummary.test.tsx, src/components/PrEvidenceReview.test.tsx, src/lib/shared-report-copy.test.ts, src/lib/purpose-units.test.ts and src/lib/test-support/purpose-runtime-fixture.ts. Do not require private report/code fixtures or local sessions. Test actual components with both locales, legacy, multi-purpose, test-only, location-only and counterevidence shapes.
- Suggested checks after edits: pnpm exec vitest run src/components/ReportTopSummary.test.tsx src/components/PrEvidenceReview.test.tsx src/components/RepositoryCommitBrowser.test.tsx src/lib/shared-report-copy.test.ts; pnpm typecheck; pnpm build. Run focused checks only after relevant changes; do not repeat the full suite. Latest expression-only package107/type/build passed; six retained-analysis baseline failures previously remain (obsolete copy/locale/trace expectations), not silently fixed or a full-suite pass. Actual final-expression improvement is unmeasured; no paid analysis/regen was performed for this handoff.
- Shared local validation lock was observed with stopped Claude owner/PID32525 (no live PID or validation process names); left untouched since no validation was run here. Cloud has its own environment: check its actual running validation/lock before taking ownership, never delete another live owner's lock. Do not deploy, run paid providers, change DB/permissions, or trigger workers without separate user approval.

### 2026-10-26 Scroll density follow-up (Claude Cloud, not deployed, CSS only, base 4b17c934)
- Kept and measured the two WIP edits (wide split list 19rem; purpose spacing 20px). Added: reference chip + GitHub + full-path toggle on one grid row (long label wraps inside its chip; opened full path spans below); purpose heading→first section 4px; mobile toolbar shares one row when it fits; cited-code side label and mobile repository chevron no longer wrap.
- Synthetic Chromium harness (EN/KO multi-purpose with intentMembers, counterevidence, test-only, location-only, legacy; long monorepo paths): mobile report height 390 EN 2669→2264, KO 2642→2237; 360 EN 2748→2375; Details open 390 EN 3501→3008; desktop reader 1668→1632. All 12 viewport/scenario runs: horizontal overflow 0, page errors 0, controls <44px 0, body 16px, code-close focus returns to the reference.
- Focused tests 53/53 (ReportTopSummary, PrEvidenceReview, RepositoryCommitBrowser, shared-report-copy, reading-workspace), typecheck and build pass. Not covered: real authenticated reports, Safari/macOS fonts, keyboard-only walkthrough beyond close-focus.

### 2026-10-26 Reader points vs code/test evidence notes (purpose_units_v2)
- Runtime now requests purpose_units_v2: the same final call returns readerPoints (main body: what changes, under which condition, with what result; memberRefs to candidate purpose/condition/exception) and evidenceNotes (mechanism/test, linked by explainsPointIndexes). Reader points occupy the existing changeDescriptions slot; notes are a new optional stored evidenceNotes field shown folded beside their point ("코드·테스트 근거") and after the point in Copy/Markdown. Server rejects notes for missing points and member links to non-members/missing qualifiers (new closed codes). v1/old final parsing and stored reports without notes stay valid; no stored report rewritten.
- New direct tests 6 (red with start files), related 604 pass (same 6 retained-analysis baseline failures), type/build pass; harness 360/390/1280 no overflow, note code-view focus return fixed (one-way open). Deployed dpl_5w4LUvLYRtQZLxw6cpVbRhSRSohs (snapshot e181f450…, 13 files), rollback dpl_2j5294ZYfN2pmzZtS7bEfYx3SwqU. Actual PR45 run not executed: no signed-in session available to this agent. Evidence /private/tmp/diffevidence-reader-points-claude-20261026/.


### 2026-10-26 Purpose JSON output reliability (Sol, local validation then approved deploy)
- The actual DeepSeek Responses request already matches documented json_schema/name/schema; no unsupported strict flag or proven extraction bug. Keep reasoning exclusion, completed-final selection, legacy complete-fragment joining and strict JSON.parse/schema/ref validation. Purpose instructions now explicitly require one complete JSON object without Markdown/commentary/prefix/suffix; no parsing repair/retry/model call added.
- Closed JSON-failure metadata only: fixed kind, optional UTF-16 position, UTF-8 bytes, message/text-part counts plus existing allowlisted status/usage. No output text/parser message/key names/stack retained. Unknown engine formats remain unknown/syntax without changing acceptance. All other v2/auth/quote/model/high32768/300deadline/budget/UI contracts unchanged.
- New checks red9→green; focused141/typecheck/build/diff pass. Evidence /private/tmp/diffevidence-purpose-json-reliability-sol-20261026/. Actual prior malformed response is unavailable; prompt hardening is not a demonstrated fix for that response or a guarantee of model reliability. No paid run authorized/performed.
- Approved deploy: dpl_G24U7naXBVDi1sFzLuVTuht9Cjky READY/canonical; uploaded288/288 hashes match, safe smoke21/21, runtime/build advisory and diagnostics0. Rollback dpl_5w4LUvLYRtQZLxw6cpVbRhSRSohs. No paid run; original syntax/cause and live recurrence remain unverified.

### 2026-10-27 v2 final input de-duplication and shared evidence notes shown once (local only)
- v2 final user JSON now sends spec candidates as IDs + sourceRefs (goal id/sourceRefs/authority and spec hashes/ambiguities kept); the first model's restated purpose/conditions/exceptions/obligation/evidenceNeed stay server-side for validation, authority and intentMembers. Sources, evidence, coverage and counter links unchanged; purpose/locate/v1 requests unchanged. Mock input 2344→1820 bytes (spec 1074→550). New v2 requests no longer ask readerPoint memberRefs (extra key is outside the request schema); an older response's memberRefs is still read and validated. v2 selection wording replaced in place (no added sentences).
- Display: a note object explaining several points, or byte-identical notes (kind, text, ref set) in one clause, shows once under its first point; later points get a 44px link that opens and focuses it; Copy/Markdown print it once plus a reference line. Storage/signature unchanged; distinct kind/text/refs stay separate. Tests red8→green10; related 580 pass (same 6 baseline), type/build pass; harness 360/390/1280. Real-model effect unverified. Evidence /private/tmp/diffevidence-final-input-notes-claude-20261027/. Deployed on user approval: dpl_B6jK7T44nLLnU6QiWA7CgnHsi1tq (snapshot da4e8769…, 6 files), 288/288, smoke pass; rollback dpl_G24U7naXBVDi1sFzLuVTuht9Cjky.


### 2026-10-27 Writer comparison experiment (Sol, local only)
- Approved design /private/tmp/diffevidence-writer-comparison-astra-20261027/result.md. CLI-only scripts compare B formatted final (same E, analysis regenerated) with C writer (same F, original analysis/refs/verdict preserved). Presentation is a checked sidecar; runtime, stored schema, UI and existing report text are unchanged. Addresses are provenance only, not semantic verification.
- Synthetic behavior/config/docs x ko/en pairs; authored A baseline, no natural-PR quality claim. Max12 attempt slots/immutable ledger, no retry, current DeepSeek Flash/high32768, caller absolute deadline/cancel, active analysis scope, optional current-authorization boundary and safe usage/timing only. No new endpoint/dependency/provider.
- New24 and related78 pass (one opt-in live batch skipped); typecheck pass. Twelve mock attempts successful; controlled clock30ms=authorization10+transport/body20, not real provider latency. Production code/import graph unchanged, so build/fullsuite not repeated. Existing dirty/HEAD/index preserved.
- Actual paid comparison BLOCKED before network: current server process has no DEEPSEEK_API_KEY; existing app has no authorized comparison execution route and no deploy is approved. No secret/env download, session extraction or new test endpoint. Actual calls0; real readability/semantic fidelity/provider latency/full300s feasibility UNKNOWN, no adoption/default switch. Evidence/guide: /private/tmp/diffevidence-writer-comparison-sol-20261027/.

### 2026-10-27 Authenticated writer comparison entry (Sol, approved deploy)
- Connect the completed harness only at /experiments/writer and /api/experiments/writer. Existing durable workspace auth/CSRF, owner/admin and current billing/plan gates; fixed synthetic behavior/config/docs x ko/en, explicit B+C(max2) or B/C(max1). No arbitrary prompt/report/tenant/private selector, no private source read or report mutation. Existing normal analysis/native path unchanged.
- B/C independent calls share one300s deadline and run concurrently. No retry. Per-instance bounded15min replay/busy/results cache is not durable/cross-instance exactly-once or background completion; network uncertainty uses read-only last-result action. Results/prose/usage/packet hash shown with authored baseline and meaning-preservation limits.
- New server17/UI3 + related checks113pass/1 explicit-live skip; type/build pass. Mac Chrome local MOCK390/1280 overflow0,44px, pending lock/POST1 and read-only check without extraPOST. Harness usage fields required a type-only narrowing correction for UI. .vercelignore allows only the two required comparison modules; CLI batch/tests stay excluded.
- Agent actual paid/provider calls0, no DB/commit/push. Approved deploy dpl_4seULP3pzyy2GTxZE63F2qAZmphy READY/canonical, upload294/294; safe smoke24/24; normal-auth Chrome catalog ready with checkbox unchecked/paid0. Rollback dpl_B6jK7T44nLLnU6QiWA7CgnHsi1tq. Result/guide /private/tmp/diffevidence-writer-comparison-release-sol-20261027/. Existing dirty/HEAD/index and ordinary model/high32768/300deadline/advisory/diagnostics0 preserved. Actual model comparison quality is unverified; user explicitly runs it after deployment.


### 2026-10-27 — Ordinary PR reader writer (Sol)
Authorized correction: connect C writer once after real final assessment, within the existing 300s signal; preserve original analysis/verdict/qualifiers/refs and store optional readerPresentation + numeric readerWriting before signing. Main UI/Copy/Markdown use writer prose, original analysis stays in details; old reports unchanged. Focused actual-entry/store/auth/UI/worker and cancellation/privacy mock checks completed, type/build pass; no paid calls. Production READY dpl_5YDybhQnGtVRSj2sEKsg29hdDYgp; snapshot and user PR45 retry instructions: /private/tmp/diffevidence-production-writer-20261027/. Real-model readability/latency/remaining-window success await the user's normal Regenerate.

### 2026-10-27 Isolated PR45 writer lab (not production)
- User-approved isolated runs with the supplied DeepSeek key (read in-process only): analysis run 1 failed from my repositoryPrivate=false harness override (purpose call only); override removed, run 2 kept the private repo with a scoped local approval that re-reads GitHub visibility by repository id: 209.4s total (final 65.5s, production writer 65.0s). Writer calls 12/12 (1 production + 11 lab), 18 DeepSeek HTTP sends total, upper bound ~$0.11.
- Best lab config v6 (packet without notes/tests text, selection-first instructions, `from` limited to sent addresses, effort high): PR45 7→4 blocks, ~18–26s writer, core 415/attachValidation/missing-type/plain-body kept; holdouts config-ko/docs-en/behavior-en ok. Production writer and runtime unchanged; not deployed. Evidence /private/tmp/diffevidence-writer-pr45-claude-20261027/.

### 2026-10-27 Single-final v3 format and comparison lab (Claude, isolated, not production)
- `purpose_units_v3` final: title/points/unconfirmed/verdict/counter refs only, no writer. Stored as existing purpose/changeSummary (title + point-ref union)/changeDescriptions plus new optional `unconfirmed` (label 확인되지 않음/Not confirmed, main body after points); signing unchanged; legacy v2/readerPresentation reports validate and render as before. Runtime selector unchanged (v2 + writer).
- Lab `scripts/v3-final-lab.ts`: real purpose+locate stops at the final request (packet 0600 under /private/tmp, deleted by cleanup), then v2 baseline and v3 finals on that same request; caps 3 collections/9 finals, fact sheet first, review before a second v3, stops on 2 validator failures or 2 wrong v3 for one case. Key from process env only.
- No-network: new 9 + 7 tests pass (4 paid entries skipped); related 43 files 797 pass with 2 pre-existing `purpose-diff-first` failures (v1 coverage `changeInventory`); typecheck/build pass. Paid calls 0; v3 efficacy unverified. Handoff /private/tmp/diffevidence-v3-final-claude-20261027/handoff.md (Sol runs S0–S2).


### 2026-10-28 — Isolated v3 live evaluation (Sol)
Authorized source-first PR45 +2 public PR experiment, no production switch. S0 facts/code frozen before calls.3 collections/3 finals=13 DeepSeek provider calls; writer/retry0. PR45 v2 77.146s/v3 63.575s on identical packet: v3 preserves the missing option condition but still has7 technical points+3 out-of-purpose unknowns. Public cache collection JSON failure and config v2 final schema/type failure caused operator stop at2 observed validation failures; config v3/second v3 attempts not run. NO_GO; full3-case accuracy/time acceptance remains unfulfilled. Only lab observer allowlist/count privacy fix +regression;8 mock pass/type/diff pass, previous product checks not repeated. Raw packets/source copies cleaned, key scan false, HEAD/index/unrelated dirty and v2+writer runtime preserved. Full outputs/facts/measurements/stop evidence: /private/tmp/diffevidence-v3-evaluation-sol-20261028/.

### 2026-10-28 — Summary integration (Sol, local only)
- Existing v2+writer input now preserves explicit evidence-note point links as transient `explains` addresses, once per note. Replaced ko/en writer editing rules with outcome-based summaries that keep material conditions/exceptions beside the behavior; no inferred merge, new model stage, stored schema or UI change. Original frozen analysis/hash/ref tables and full details remain unchanged; isolated v3 preserved.
- New source-facts-authored PR45 regressions plus behavior/config/docs enko and legacy cases; 79 focused +7 signed-entry/store/auth/export checks pass, typecheck/build/diff pass. No full-suite claim; scoped entry run skips55 unrelated cases. Paid0/deploy0. Actual prose/semantic improvement remains unverified without a separately authorized model run. Evidence: /private/tmp/diffevidence-summary-integration-sol-20261028/.

### 2026-10-28 Report-level reader summary (Claude, isolated, not production)
- Writer `format:'summary'`: same input/model/high/32768/deadline/one call; output `summary:[{text,from:[{clauseId,address}]}]` may combine units or omit background; short prompt keeps independent outcomes, conditions/exceptions/counterevidence and per-purpose verdicts (no overall verdict). Stored optional `readerSummary={version:1,blocks}` with server-derived refs re-checked on read; clauses/verdicts/SHAs/references unchanged; signing unchanged. UI/Copy/Markdown top = summary, details = each purpose's original analysis and verdict; legacy reports unchanged. Runtime still per-unit writer.
- Lab `scripts/reader-summary-lab.ts` (cap 4, key from env, files 0600) + gated entry. No-network: new 8 pass; related 46 files 817 pass with the 2 pre-existing `purpose-diff-first` failures; typecheck/build pass. Paid calls 0; effect unverified. Handoff /private/tmp/diffevidence-reader-summary-claude-20261028/handoff.md.

### 2026-10-28 Report summary prompt fix after the real 4-call run (Claude, isolated)
- Cause in the exact summary prompt: it reused the per-unit "explain the supplied analysis; purposes and verdicts fixed" frame and the "change/test are candidate changes to summarize" tail, with no task or length target, so outputs restated each purpose verdict and listed mechanisms/tests. Summary format now has its own short task (top-of-report change sentences, usually 2–3, more only for independent changes; no purpose/verdict/analysis/test/metadata introduction; important unknown/contradiction/exception as its own sentence; proof in from) plus one different-topic example checked against the real validator. Per-unit prompt byte-identical; input/schema/API/model/high/32768/validation/storage/runtime unchanged; no length gate or cut.
- Harness-only closed rejection reason (json/size/schema+keyword/field/secret_pattern/unsafe_text/duplicate_from/unknown_pair/cannot_write + counts); public error codes unchanged; no output text kept. Over-600 text is a schema maxLength failure. Earlier I1 cause remains unknown. New/updated 10 + related 186 tests pass; type/build pass. Paid calls 0; effect unverified. Handoff /private/tmp/diffevidence-summary-fix-claude-20261028/handoff.md.

### 2026-10-28 Summary prompt finishing edit (Claude, isolated)
- After the v2 real run (shorter outputs; one wrong merge of two documented facts under one negation; repeated general review limits): summary-only text now targets newly changed results and important independent changes, allows one precise sentence for preserved behavior without restating unchanged branches, forbids joining facts with different conditions/negations under one qualifier, and keeps only limits that change a summarized change or requested outcome. Example/input/schema/validation/per-unit prompt/API/model/runtime unchanged; no PR-specific wording. Related 55 tests pass, typecheck pass; paid calls 0, effect unverified. Handoff /private/tmp/diffevidence-summary-fix3-claude-20261028/handoff.md.

### 2026-10-28 Model input view reduction and single freshness re-collection (Claude, local)
- `purposeProviderInput` now sends a transmitted copy (server request objects untouched): author spans without `textHash`/`canonicalAliases` (purpose compile re-reads aliases server-side); evidence without `repositoryHash`/`rawHash`/`contentHash` and the constant `completeness`/`collection`; diff-first locate tool results without the generic `capabilities` block and with evidence already in `selectionSources` sent as `{id}`. Kept: span id/kind/sourceUnitId/authority/text/offsets, evidence id/path/side/revision/lines/code/clauseIds, read outcomes/failures, spec, limits, protocol. Fixed synthetic input (purpose + 2 locate + v2 final) user payload 59,225 → 48,277 bytes; system prompts unchanged; tokens/latency not measured.
- With a writer, the current-input re-collection runs once after the writer (stale/head-moved/missing input and revoked private grant still block); without a writer (incl. v3 and shadow) the existing pre-return check stays. New 5 tests + updated reader-points expectation; related suites pass except pre-existing `purpose-diff-first` (2) and workspace-server queued/retained (8, same on the start snapshot); typecheck/build pass.

### 2026-10-28 Diff-first minimal reading and duplicate patch omission (Claude, local)
- Locate (diff-first) instruction now starts from core changed hunk ranges and extends with inspect only for a needed condition/exception/definition/test setup. Transmitted locate view omits a hunk patch only when the hunk is complete and every needed side (head for after, base for before) is fully covered by same-request selectionSources with the same path/side/revision and an exact whole-line interval; the hunk keeps coordinates, targets, coveredBy and removedLines/addedLines. Incomplete/one-sided/other revision-side-path/partial/truncated/budget-omitted/unverified-before/legacy/final keep the patch; server diff and evidence objects unchanged.
- New 4 tests (conditions, each fallback, original unchanged, actual locate rounds); related suites pass except the known 2 + 8 preexisting failures; typecheck/build pass. Fixed synthetic input: locate round-2 user payload 16,459 → 15,868 bytes, locate system prompt +309 bytes per call; tokens/latency/quality unverified. Handoff /private/tmp/diffevidence-diff-dedup-claude-20261028/handoff.md.

### 2026-10-29 Selective diff input and document provenance (Sol, local)
- Model-facing diff-first locate keeps all changed-file/hunk navigation, exact revision targets and before/after coordinates; patch bodies are selected through existing inspect only when all needed targets are exposed and before coordinates verified. Unavailable targets keep the original patch; already acquired complete source keeps the coveredBy marker. Server diff/source objects and validation remain unchanged. Author spans now inherit kind/authority/sourceUnitId once per document; exact span IDs/text/offsets retained, hashes/aliases stay server-side. Updated existing instructions, no model/API/output/deadline/store/UI changes.
- 180 focused tests pass (incl. actual inspect on both revisions, authority/ref linkage, fallbacks and immutability), typecheck/build pass; no full-suite claim. Same-SHA PR7096 reconstructed fixed input: first locate user bytes69,238→31,809; later twelve-interval case80,918→53,210. Original spec/actions unavailable, so not an exact historical replay; tiny-input HTTP body can increase. API latency/quality/token effect unmeasured; paid0/deploy0. Recovery artifacts, incremental diff and next authorized live-test guide: /Users/jeonggyuju/.codex/artifacts/diffevidence-selective-input-sol-20261029/.

### 2026-10-29 Luna analysis runtime (Sol, local only)
- Purpose/every locate/final now use the verified OpenAI gpt-6-luna/high/32768 profile; count/generation share input/schema/settings. Preserved 64k counted-input cap, current grant/refs/SHA/parser/signed-store boundaries, exact uncached usage, reserve/settle/close and unknown-usage reservation. Purpose/final reuse remaining overall300s; locate60/90s unchanged. No fallback. Existing separate DeepSeek writer/high/32768 and its key remain unchanged; no expression/prompt/schema tuning. Explicit server AGENTPROOF_OPENAI_PURPOSE_CONTRACT_CONFIRMED=1 is required, as are the real OpenAI price/reserve/ledger settings (not verified/applied here).
- 284 focused +5 worker +57 retained-entry tests pass;5 pre-existing UI/export literal assertions reproduced with pre-task runtime/provider/test sources. Typecheck/build pass; paid calls/deploy/DB/Git changes0. Prior dirty/index/HEAD preserved. Evidence and exact settings/limits: /Users/jeonggyuju/.codex/artifacts/diffevidence-luna-runtime-sol-20261029/result.md.

### 2026-10-29 Shared final evidence and summary branches (Sol, local + isolated live test)
- Final transmitted view alone omits evidence.clauseIds; source/IDs/revision/coordinates, server originals, locate and known-counter links remain. Replaced active v2 shared-evidence instruction and report-summary KO/EN sentence-pressure rules; legacy per-unit writer/schema/from/refs/model/deadlines unchanged. 113 focused tests, typecheck/build pass.
- Authorized Luna/high/32768 analysis+report-summary pipelines attempted once each, no retry: Flask6045 EN52.696s completed (both accessor corrections supported; prior false unknown absent); Fastify7137 KO87.266s completed (length-header and consumed-body conditions separated; long error identifier remains); Werkzeug3298 EN99.747s failed at assess/projection purpose_summary_invalid after completed final, before writer.18 generation +18 count calls; no deployment/DB/Git mutation. Third-case final prose was not retained before rejection; exact summary-validator rejection detail remains unknown. Product runtime remains Luna analysis + DeepSeek per-unit writer; lab used Luna summary envelope/metadata sidecar only. Full outputs/metrics/diff/recovery: /Users/jeonggyuju/.codex/artifacts/diffevidence-shared-evidence-summary-sol-20261029/. No further execution authorized by completion.

### 2026-10-29 Completion-contract metadata and closed reasons (Sol, local + isolated live)
- Removed only localization catch's persisted internal reason; localization_invalid and existing onInvalid detail/fatal runtime policy remain. Added value-free summaryFailure enum (limitation_enum/shape/duplicate_goal/overall_mismatch/assurance_ceiling), retaining public purpose_summary_invalid and the old boolean accepted set. Network-free retained-source repro rejected before/accepted after with signed roundtrip; fatal path still stops before final.594old/new validator cases equivalent;182focused pass/2known unchanged coverage-key baseline failures;typecheck/build/diff-check pass.
- Lab now uses production-equivalent fatal onInvalid. One Luna/high/32768 analysis+summary pipeline each: exact-SHA Werkzeug3298 EN120.222s, new Windows behavior Werkzeug3309 KO58.998s, docs Fastify7159 EN64.705s;all completed,18generation+18count,total243.925s,retry0. Source/Copy review found a residual documentation-attribution loss in3298summary; no writer/prompt change or universal-stability claim. Original actual failure branch still unknown. Product runtime remains Luna analysis + existing DeepSeek writer; no deployment/DB/Git/price/model-setting change. Protected evidence/result/full outputs/metrics/incremental diff: /Users/jeonggyuju/.codex/artifacts/diffevidence-completion-contract-sol-20261029/. Stop after report.

### 2026-10-29 Provisional counter role, retained candidate source (Sol, local/offline)
- Active v2 final now distinguishes locate hypotheses, before-state comparison and actual counterexamples. Unit validation retains every counter-candidate source ID in its own candidate unit's final reference union (general/counter/claim/test/note/summary/scope/unconfirmed), without forcing counter labels. Unknown IDs, dropped source IDs, wrong-unit/context hiding and partition/quote/note guards still reject; localization/assessment packet contents, stored schema/legacy/HMAC/UI/authority unchanged. Synthetic base reclassification red3→green;genuine counters and independent unknowns preserved.210focused tests/typecheck/build/diff pass.
- Protected baseline prompt/parser snapshots + pinned same-packet A/B helper prepared;offline identical request/user/schema/profile check and mocked one-count/one-generation/no-retry guard pass. Temporary0600packets consumed/deleted on success/error. Actual model/API calls0,credentials read0,no deployment/DB/Git mutation. Meaning improvement unverified;actual future packets require newly authorized normal collection,not projected historical reports. Artifacts/result/diff/handoff: /Users/jeonggyuju/.codex/artifacts/diffevidence-counter-role-sol-20261029/. Stop after report;paid comparison is a later task.

### 2026-10-29 V2 final test-only notes (Sol, local/offline)
- New v2 final requests allow evidenceNotes.kind=test or notes=[]; replaced the existing mechanism/before-after note-writing task with sourced main-body conditions and distinct supplied-test assertions. Legacy mechanism/test parser, stored DTO/signature/UI/Copy, original input/refs/counter/other formats/writer remain unchanged. Runtime test fixture now returns empty notes normally while retaining its invalid-index negative case.
- 134 related tests pass;1 v3 counter expectation also fails on the pre-task provider/contract snapshots and is left unchanged. Typecheck/build/diff pass. Pinned baseline/candidate prompt/schema/parser and same-packet final helper: input/profile/parser equal, only intended test-kind request enum differs; offline/mock one-count/one-generation/no-repeat and packet cleanup pass. Paid/model/credential reads/deploy/DB/Git mutation0. Meaning improvement unverified; erroneous explanation moving into body/test notes remains a failure criterion. Evidence/handoff: /Users/jeonggyuju/.codex/artifacts/diffevidence-test-notes-sol-20261029/. Stop after report.


### 2026-10-29 Luna free report-summary product connection (Sol, local/offline)
- Normal runtime now pins both analysis and one report-level free writer to gpt-6-luna/high/32768. Existing KO/EN summary instructions unchanged; Luna-only strict result-envelope unwrap reuses exact-pair/schema/ref validation. Writer uses exact count + existing paid admission/settlement and remaining analysis deadline/private rechecks; no fallback or DeepSeek-key requirement. Honest Luna model/usage metadata is stored alongside untouched original analysis; legacy DeepSeek/per-unit/mechanism reports remain readable.
- 69 focused checks pass; affected worker/queued/native/retained entry checks174 pass (172 +2 language rechecks),3 existing retained-content assertions also reproduce against pre-task source snapshots and remain unchanged. Typecheck/build pass; existing real free outputs3 replayed unchanged through ReportTopSummary and Copy/Markdown on Mac Chrome390/1280 (6 captures, overflow0/exact refs/details preserved); authenticated code-body API not fetched. New model calls/credential reads/DB/env/price/deploy/Git mutation0; production configuration/price/account-contract readiness is a separate next step. Evidence/incremental diff/UI events/replay: /Users/jeonggyuju/.codex/artifacts/diffevidence-luna-summary-product-sol-20261029/. Stop after report.

### 2026-10-30 First source-read contract and closed freshness reasons (Sol, local/offline)
- Fresh diff-first requests require1–4 inspect actions/zero clauses/continue only when no source or read attempt exists and an exposed exact-revision hunk range is available. Provider schema and server validation share the condition; repository attempt count is metadata only. Legitimate no-target/failed-read/acquired-source/final/legacy exits, no-citable rejection and all read/authority guards remain. No automatic read/repair/retry, patch restoration, prompt/model/profile/deadline change.
- Existing failure diagnostics now retain allowlisted typed GitHub fetch reason/status and head/base/source-change reasons through causes, separate from providerHTTPStatus; original errors and freshness refusal remain unchanged.21 new failing regressions→pass;158 related pass/2 pre-existing coverage-key assertions reproduced before edits and left unchanged. Typecheck/build/diff-check pass; payload/prompt/profile preservation and canary checks pass. Paid/credential reads/deploy/DB/env/Git mutation0; real completion/semantic improvement untested. Evidence/diff/checks: /Users/jeonggyuju/.codex/artifacts/diffevidence-first-read-diagnostics-sol-20261030/. Stop after report.


### 2026-10-30 — Luna production connection and saved-report consent gate

- Scope: owner approved existing tested Luna/high/32768 analysis + free report-summary production connection/deploy and one public saved-report attempt. No extra tuning, commit/push, install/grant changes or paid retry. Known Flask meaning error remains.
- Deployed validated local web snapshot: 300/300 uploaded SHA-1 matches; READY `dpl_AWw1tRMkLyM4b8Em3npYDHS9B96K` at `https://agentproof-pearl.vercel.app`. Production target/cron deployment agree; other aliases preserved. Prior rollback `dpl_5YDybhQnGtVRSj2sEKsg29hdDYgp`. CLI Git-author gate rejected its default Git-tagged upload; normal authenticated non-Git files API used without author impersonation or access change. Two task-created unpromoted candidates were removed with safe alias protection after a packaging oversight included old recovery tooling/capture; final package excludes these, tests, native sources and caches.
- Normal root OpenAI key model GET200, secret supplied by CLI stdin only; production key updated and contract flag1/diagnostics runtime+build0/advisory explicit. No secret dump or credential/session extraction. Existing operating Luna prices0.10/0.50 USD per1M, FX1500, reserve100KRW (ceiling34.176), pausefalse, expiry2026-10-31T15:00Z read; budget/RPC/limits/FX/price/expiry not changed.
- Canonical safe HTTP/auth/logo/CSS checks9/9; prior hash-linked tests/type/build reused, deployment cloud build passed. Actual authenticated public PR122 same-head confirmation submitted once: POST409 github_save_reports_disabled before queue; Saved reports OFF verified in repository settings. New target jobs0, new budget calls0, global accounted3821.914KRW unchanged. Model generation/count0; no new report/store/settlement success claimed.
- Existing PR122 v2 read/details/ref/code body verified in actual app (README.md head533b43ad994ced329b6691d33c549e9c17b102de,109–116; authenticated code API200); Copy toast observed. This is legacy compatibility, not a new Luna output. Remaining blocker: repository-level Saved reports consent must be enabled before a future authorized generation; left OFF and no PR replacement/retry. Evidence/rollback/provenance: `/Users/jeonggyuju/.codex/artifacts/diffevidence-luna-production-sol-20261030/`.

### 2026-10-30 — Fixture PR candidate audit and finite budget renewal

- Final authorized state: main lifted its extra duplicate-PR restriction. Reposted exact PR45 fixture as https://github.com/RengGyu/agentproof-evaluation-fixtures/pull/49 on codex/replay-body-content-types-20261030; same head7709125b5f2fe51f376e3d52701d12607e3f4a5b /base main fb488c776e92e9c28ba141e143f8f3ff2734e623. Six existing fixture/source/license/test files only,106additions, newcommit0; originalPR45/branches/main unchanged. Exact fixture Node tests5pass; temporary rawfiles removed. Product tree/HEAD/index/dirty and private visibility/consent preserved.
- Existing auto-analysis/save/private consent already ON. PR49 job28c5662b was queued at05:16:17.615Z, first attempt failed_retryable analysis_worker_failed at05:17:05.269Z; new reports0/new budgetcalls0 at observation. Direct cause beyond generic fixed code unknown. No manual paid/worker/retry; existing automatic backoff unchanged (runAfter05:19:05.269Z). No new diagnosis/product work started.
- Budget validUntil renewed once via normal conditional transaction to2026-11-29T05:12:02.854844Z (KST14:12:02.854844),30days from renewal; RPC allowed/readback verified. Other config fingerprint,pausedfalse,FX1500,Luna0.10/0.50/reserve100 and run387/call832 rows unchanged; no second renewal/env/deploy/merge. Initial readback SELECT parsing error corrected without another UPDATE. Evidence: /Users/jeonggyuju/.codex/artifacts/diffevidence-fixture-pr-budget-sol-20261030/result.md.

### 2026-10-30 Summary quality writer-only iteration (Claude, not adopted)
- 24 actual gpt-6-luna/high writer calls (count+generation, local production-SQL budget, no retry) on frozen real analyses; tuning/held-out split fixed before reading outputs. Three prompt rounds (new-behavior-first/merge, claimed-effect caveats, one sentence per item + intent is author request). r3 helped some tuning cases but held-out did not improve (14→13 sentences, 1,855→1,937 chars) and added minor writer errors (cross-unit subject merge, stronger wording, restated review limit). Product prompt restored to start hash; no product change. Main remaining cause is upstream: preserved behavior/caveats/code vocabulary inside final change:* statements. Evidence /Users/jeonggyuju/.codex/artifacts/diffevidence-summary-quality-claude-20261030/result.md.

### 2026-10-30 Summary quality r2: preserved-behavior enumeration fix (Claude, local, not deployed)
- Cause from actual outputs: the summary prompt's "separate sentences for branches / do not omit conditions" applied to preserved behavior too, so preserved branches were enumerated (PR49 stored 4 blocks). A view-only hypothesis (drop purpose/intentQualifiers) was falsified on PR49 and reverted. Candidate: three replaced sentences in the summary prompt (write what is new; unchanged behavior is not a change; split only new outcomes by condition, keeping the conditions that make a sentence true). View/schema/refs/model unchanged.
- 21/24 actual Luna generations (+21 counts): fresh PR49 pipeline (stored-report access unavailable), urllib3#5330 and click#3884 pipelines plus start-prompt writer calls, 2 exploratory. PR49 2→1 sentence, urllib3 2→1, click 2→2 (unchanged items dropped); source-checked, no new writer error; pre-existing: author "strict mode" wording (urllib3), upstream missing show_envvar condition (click). typecheck/build pass; focused tests pass except 2 pre-existing writer-comparison failures. Evidence /Users/jeonggyuju/.codex/artifacts/diffevidence-summary-quality-claude-20261030/r2/result.md.

### 2026-10-30 Summary quality r3: claim-source boundary candidate, regression, not kept (Claude, local)
- Prepared summary request sends purpose/intentQualifiers unlabeled (urllib3#5330 "strict mode" lives only in intent). Candidate sentence "claims only from cited statements; intent/title are not evidence" removed strict mode on the #5330 regression, but on unseen urllib3#5305 it hid the primary effect (no OverflowError) because the analysis states the mechanism, not the effect; pydantic-settings#1093 also dropped the empty-list consequence. Worktree restored to the r2 brevity candidate (tests/typecheck pass). 14/16 actual Luna generations (+14 counts). Upstream observation: Armenian intent text in a ko pydantic analysis. Next hypothesis: allow a requested effect only when a cited change statement shows the change that produces it. Evidence /Users/jeonggyuju/.codex/artifacts/diffevidence-summary-quality-claude-20261030/r3/result.md.

### 2026-10-30 Summary quality r4: balanced claim-source sentence (Claude, local, not deployed)
- Replaced r2's "use only the supplied statements" with: claims must be supported by cited statements, direct consequences may be paraphrased plainly; purpose/intent/title only guide which supported effect matters, never evidence alone. r2 brevity kept. Regressions: #5330 no "strict mode" (pass), pydantic#1093 empty-list consequence kept (pass), PR49 one sentence (pass), urllib3#5305 accurate but main effect only implied (partial). New click#3865 via normal pipeline: accurate, no inventory or unsupported condition, slightly terser than r2. 11/12 actual Luna generations (+11 counts); focused tests 33/33, typecheck pass. Evidence /Users/jeonggyuju/.codex/artifacts/diffevidence-summary-quality-claude-20261030/r4/result.md.

### 2026-10-30 — Purpose/result/verdict table with row-scoped evidence (local, not deployed)
- User requested all assessed purposes as a table and per-row conditions/explanations/refs. Claude implemented the presentation package; root resumed after Claude session limit, completed tests and fixed active-code row focus retention plus mobile caption layout. Source4files: ReportTopSummary/shared-report-copy/report-copy/reading-workspace.css; existing unit verdicts, original analysis, refs, reportSummary and legacy readers preserved. No generation/runtime/schema changes.
- Related127/127 pass; typecheck/build/diff pass. Wider v3 expectation failure reproduced against start-snapshot modules, unrelated. Native Chrome checked saved PR49 KO and two-purpose Click KO/EN at1200/390, disclosure/keyboard/ref binding/return-focus/Markdown. No authenticated source API in preview. Model calls/deploy/DB/commit/push0; HEAD/index/other dirty preserved. Evidence: /Users/jeonggyuju/.codex/artifacts/diffevidence-purpose-table-claude-20261030/result.md.

### 2026-10-31 — New natural PR verification; UI owned by user
- User requested continuation of non-UI testing. Two exact-snapshot public PRs (HTTPX3747 KO, Werkzeug3331 EN), source facts fixed first, normal Luna/high product pipeline each once with isolated production-SQL budget. Both complete; SSR/table/own refs/qualifiers/Copy/Markdown2/2. No model or UI edits, retry0, generation13/count13.
- Times115.0/96.1s, input58,841/output13,256 (reasoning10,135 included), processing sum211.2s. HTTPX sourced condition/result correct; Werkzeug core removal supported but author old-Windows workaround elevated into broad purpose, so unknown retained. Purpose-boundary calibration is unresolved, not an observed source-false claim or a reason to auto-change verdict. Both outputs1unit, so no new multi-purpose coverage. No deploy/live store/upstream test execution. Product source hashes unchanged. Evidence: /Users/jeonggyuju/.codex/artifacts/diffevidence-purpose-table-new-pr-20261031/result.md.

### 2026-10-31 Purpose table readability pass (Claude, local, not deployed)
- Report top is a "PR purpose | Actual change | Verdict" table over stored units (no data/verdict change). Readability pass from rendered saved reports (pytest-15153, uvicorn-3221, werkzeug-3298, pydantic-1093) at 1280px/390px: one visible title ("PR 목적과 실제 수정 비교 · 모델 해석", caption kept for screen readers), regular-weight purpose text, a real 44px "근거 보기/접기" button with a rotating chevron, verdict and button on one line on mobile, and each opened row as one sunken panel under its row with the PR's stated purpose/conditions first, then changes and evidence (duplicate verdict chip removed). Related tests updated to the table contract; only 7 pre-existing failures remain; typecheck/build pass. Detector findings are all in older styles (side stripes, Inter), not changed here. Screenshots /Users/jeonggyuju/.codex/artifacts/diffevidence-purpose-table-claude-20261030/screenshots/.


### 2026-10-31 — Source-only purpose status and mixed real-PR check
- Request/scope: assess only collected source; separate core fit, ancillary requirements and excluded execution/environment claims. UI/CSS owned by user and untouched.
- Local implementation: compatible signed sourceAssessment metadata; supported/core_supported/needs_attention status helpers; existing execution assurance and protections preserved. API/model settings unchanged.
- Checks: new 5-test scope suite including tenant storage/signature; related wire fixtures updated and focused29 passed; types/build passed. Real5 PR pipelines completed, generation29/count29, no retry. Source scope regression resolved in Werk3331, but Click3782 width condition and Click3334 unreported positional hazard prevent a general accuracy pass. Live teal/red cases not established; deterministic branches pass.
- No deploy/commit/push/production DB or settings change. UI handoff, exact results and metrics: /Users/jeonggyuju/.codex/artifacts/diffevidence-source-scope-20261031/result.md .

### 2026-11-02 Per-purpose structured rows writer format (Claude, local, not deployed)
- Optional writer format `rows`: exactly one row per existing interpreted purpose (change sentence + 0–3 notes), addresses limited to the unit's own statements, refs derived server-side; stored as optional per-clause `readerRow` (complete table, interpreted clauses only, not beside readerPresentation); old reports/signing unchanged; runtime/UI unchanged. Short common prompt rules: concrete target/action/condition, no generic caution without a named case, change/notes consistent, unknown not strengthened. Terra/high on 8 frozen Luna analyses (4 ko/4 en, 12 rows): all valid; 7 pass, 1 fail (flask repeats the analysis's false "does not restore" claim; inherited, not writer-invented). 8+8 calls, no retries; input 9,530 / output 3,824 tokens; 62.8 s. New tests 5/5; related suites only 7 preexisting failures; typecheck/build pass. Evidence /Users/jeonggyuju/.codex/artifacts/diffevidence-purpose-rows-claude-20261102/result.md.

### 2026-11-02 Source-grounded per-purpose rows (Claude, local, not deployed)
- `rows` preparation accepts optional `sources` (exact selected reference lines only: id/path/side/revision/range/line count; anything else refused), sends them with each statement's ref ids and a short source-first rule; default request/schema/storage/runtime/UI unchanged. Same 8 cases, Terra/high, once each, sources re-read in memory and hash-checked (not stored): structure 7/8 (pydantic projection rejection, reason not recorded), content 7/7 accepted pass; flask false note fixed, generic caveats reduced. Input 35,489 vs 9,530 tokens, writer 96.4 s vs 62.8 s (+18.1 s source). Writer suites 49/49, typecheck pass. Evidence /Users/jeonggyuju/.codex/artifacts/diffevidence-purpose-rows-claude-20261102/source/result.md.

### 2026-11-02 Rows rejection reasons and unsupported-note rule (Claude, local, not deployed)
- Rows projection now records fixed rejection reasons (schema+keyword/field, unsafe_text, secret_pattern, row_coverage, unknown_pair; counts only) and collapses repeated addresses losslessly; prompt adds the transport-dropped contract (single line ≤600 chars, address once) and replaces the notes rule (only cited-material conditions/exceptions/negations/limits; no library/environment-dependent consequences or general disclaimers). Terra grounded rows on 8 frozen analyses (2 regressions + 6 not yet run as rows): 7/8 accepted, content 7/7 (5 remarks); flask no longer assumes library behavior; pydantic rejected with recorded `secret_pattern`, deterministically reproduced as the existing guard matching identifier=value text (guard not relaxed). 8+8 calls; input 23,057 / output 4,864; writer 72.9 s + source 12.5 s. Writer suites 61/61, typecheck pass. Evidence /Users/jeonggyuju/.codex/artifacts/diffevidence-purpose-rows-claude-20261102/fix/result.md.


## 2026-11-02 — 보안 검출 오탐 축소
- 요청/범위: 정상 설정 표기를 허용하도록 보고서 비밀값 검출만 좁히고 원문 마스킹 유지. UI/배포/운영 설정 제외.
- 상태: Claude 구현 후 세션 한도로 중단, 감독 세션이 검증 마무리. redact.ts + redact-detection.test.ts. 관련 58개 통과, 타입/빌드 성공 로그 확인. 전체 suite는 기존 실패와 실행 간 불일치가 남아 clean 주장 안 함.
- 실제 시험: Terra/high grounded rows 2/2 수락(count2/generation2, 재시도0), 입력4,223/출력672, 요약12.123초+조회3.305초. 이전과 요청 해시 동일. 과거 응답 내용은 미보존이라 특정 문자열 원인은 미확정.
- 한계/근거: 임의 비밀값 완전 검출 보장 없음. 미배포. /Users/jeonggyuju/.codex/artifacts/diffevidence-purpose-rows-claude-20261102/secret-fix/result.md


## 2026-11-02 — 목적별 두 칸 정보 선택 최소 실험 (미채택)
- 요청/범위: rows KO/EN 편집 지침만 교체해 핵심 수정/필수 보충 선택을 개선하고 실제 출력으로 판단. UI·모델·schema·입력·저장 계약 제외.
- 결과: 고정 회귀 3건(Fastify 기능/타입, Flask 테스트, Vitest 문서) Terra 각1회, 3/3 구조 수락이나 불필요한 테스트·사용법·종료 후 상태 설명이 남아 목표 미달. 핵심칸 2/3 더 길어짐. 후보 미채택, 제품 지침 시작 바이트로 복원.
- 검증: 관련47개·typecheck 통과, 요청9개 비교에서 rows system 이외 불변. generation3/count3·재시도0·신규Luna0. 입력10,635/출력2,666(추론2,146 포함), 작성40.034초+원문조회7.328초. 표본 단회·기존 회귀뿐이라 일반 정확도/속도 주장 없음.
- 미배포·운영DB/설정·Git상태 변경 없음(작업 로그만 추가). 근거: /Users/jeonggyuju/.codex/artifacts/diffevidence-row-selection-20261102/result.md


## 2026-11-02 — readerRow 표/복사 연결 및 rows 지침 정리
- 요청/범위: 구현솔 high가 readerRow.change/notes를 기존 목적별 표·Copy/Markdown·정확 refs에 연결(제품4/테스트2), 아스트라 Max가 KO/EN rows 및 source 지침 중복 정리(제품1/테스트1). 원분석·조건·판정·counter·legacy 보존, 모델/API/schema/운영 설정 유지.
- 확인: Sol 관련50개+실저장출력6개 재생, MacChrome390/1280 확인. Astra 관련82개·타입 통과, 새 Terra출력4건/5행 SSR/Copy/Markdown/서명 왕복. 감독 diff 검토·git diff --check·통합 pnpm build1회 통과.
- 실제 출력: Fastify 핵심186→92자, 테스트 절차 제외·타입/필수조건 유지. Vitest 핵심382→306자이나 notes124→169자로 부가설명 문제 남음. HTTPX 테스트 변경·Uvicorn 설정/unknown 보존. 모두 기존 보존 평가 PR이므로 자연 holdout/일반 정확도 검증 아님.
- 호출: Terra/high generation4/count4·재시도0·신규Luna0. 입력11,159/출력2,036(추론1,391 포함), 작성6.6–11.0초/건. 연결은 로컬 확인, 문구 개선은 부분적. 배포/commit/push/운영DB 변경 없음.
- 근거: /Users/jeonggyuju/.codex/artifacts/diffevidence-reader-row-display-sol-20261102/result.md 및 /Users/jeonggyuju/.codex/artifacts/diffevidence-rows-prompt-cleanup-astra-20261102/result.md .


## 2026-11-03 — 운영 Terra 호출 예약액 50원 등록
- 사용자 재명시 요청대로 production budget의 openai/gpt-6.1-terra.callReserveKrw=50 등록. 운영에는 이전 Terra 항목이 없었고 Luna는100원(실험설정50원과 구별). 공식 Terra 모델 페이지의 입력$1/출력$5 per1M 단가를 사용.
- 정상 로그인 Supabase SQL Editor에서 transaction/advisory lock 및 원설정 보존 대조로 update1/테라50/루나100/나머지설정동일true 확인. 다른 가격·한도·환율·만료·pause·정산 기록 유지. 키 노출/저장·모델호출·제품코드 변경·배포0.
- 남은 충돌: 기존 max-output32768 기반 admission 검사를 유지했으므로 Terra50원 예약은 현재 generation 전 budget_reserve_invalid로 차단됨. 예산 설정 변경 성공과 분석 정상 실행을 구분. 근거 /Users/jeonggyuju/.codex/artifacts/diffevidence-terra-reserve-50-20261103/result.json .

- 추가 사용자 요청으로 Luna도50원으로 변경: 동일 정상SQL transaction 결과 update1/테라50/루나50/그 외 설정동일true 확인. 단가·모델·코드·출력상한·운영배포 변경 없음. 기존 Terra admission 충돌은 그대로 남음. 근거 동일 폴더 both-50-confirmed.json .


## 2026-11-03 — 서비스 50원 예약과 생성 코드 충돌 해소
- 사용자 지적 후 설정만 반영한 불완전 처리를 바로잡음. 운영 DB Luna/Terra 호출당50원 확인값을 사용하며 paid-budget.ts의 두 모델 예약을 서비스 설정 추정액으로 처리. output32768 최대비용보다 작다는 이유만으로 generation을 막던 비교 제외. 모델/API 출력설정 변경 없음.
- 실제 사용량은 예약액보다 커도 그대로 정산. 50원은 과금 하드상한 아님. 다른 공급자 strict admission, 월정지/만료/중복/권한/알수없는사용량 보존. 코드1파일/직접테스트3파일만 수정, 기존 dirty/HEAD/index 보존.
- 검증: 수정 전 Terra2회귀 실패 재현; 관련106개+로컬실제SQL8개=114통과. 타입·build·diff 검사 통과. 모의 Terra count/50원예약/generation/정산/종료 및 Luna50원 예약 확인. 실제 모델호출0·미배포. 이제 이전 차단 상태 기록은 로컬에서 해소됐고 운영 적용은 배포 때 반영.
- 근거 /Users/jeonggyuju/.codex/artifacts/diffevidence-service-reservation-50-20261103/result.md .


## 2026-11-03 — 50원 서비스 예약 수정 및 rows 운영 배포 완료
- 사용자 배포 승인에 따라 검증본 `0782b593a471`을 production `dpl_3FsXNZnheSk7FjHddT16ebuKkCp7` READY로 배포. https://agentproof-pearl.vercel.app 및 프로젝트 production/cron target 모두 같은ID로 확인.
- Luna/Terra 서비스50원 선예약+실사용정산, Terra rows 표/참고/refs/Copy 연결 및 지침정리 포함. 설정·권한·원분석·판정·모델/output상한 유지. DB 예산각50원 유지, 이번 배포에서 DB수정0.
- 근거: 최종297/297 업로드 해시 일치, 비로그인 기본/인증경계9/9. 로컬114개·타입·빌드 통과 검증본 재사용, cloud빌드성공. 모델generation/count0, 새보고서 실제 생성·저장 성공은 미검증.
- Vercel staged 승격409로 project/cron이 구버전에 남은 문제는 동일소스 자동승격 운영 재배포로 해결 후 재확인. 이전 안정배포 `dpl_AWw1tRMkLyM4b8Em3npYDHS9B96K` 보존. HEAD/index/기존 dirty보존, commit/push0.
- 결과 /Users/jeonggyuju/.codex/artifacts/diffevidence-terra-service-production-20261103/result.md .


## 2026-11-03 — 목적별 핵심 비교와 근거 펼치기 마무리
- 요청/범위: 사용자 PR49 모바일 화면을 기준으로 목적→실제수정→상태를 먼저 표시. readerRow 참고·정확 refs는 해당 행 상세로 이동하고, 원 분석은 별도 펼치기. 생성 문구를 잘라내거나 다시 쓰지 않음. 제품4/직접테스트2파일, 기존 dirty/HEAD/index 보존.
- 기존 sourceAssessment/purposeSourceStatus를 UI·Copy에 연결: 초록 요청반영, 청록 핵심반영+추가확인, 빨강 확인필요. 실행/외부환경 주장은 상세에 판단범위밖으로 보존하며 legacy 보고서 판정은 재평가하지 않음. 모바일 행 상단 상태/버튼, 데스크톱3열, 접근성·키보드·코드출처·복귀포커스 유지.
- 검증: 관련108개+실저장출력6개 재생, 타입·로컬빌드·최종cloud빌드·diff 통과. MacChrome390/1280 가로넘침0, 접힌 근거목록0, 행별펼치기/참고origin/복사 확인. 실제 운영 PR49 v2 저장본 열기→after.js 근거 본문 로딩→복귀포커스→복사성공 확인. 물리iPhone/Safari·새 의미정확도 검증은 아님.
- 배포: dpl_5QADPnJWXriNA8xz1YmnUUeQktSb READY. canonical/production/cron 일치, source297/297해시 일치, 비로그인 smoke9/9. 최종 표시 보완 배포1회 포함. 모델generation/count0·DB/예산/프롬프트/모델/저장본변경0·commit/push0. 장문 생성/기존 원분석 의미 오류를 해결했다고 주장하지 않음.
- 근거: /Users/jeonggyuju/.codex/artifacts/diffevidence-purpose-overview-20261103/result.md .


## 2026-11-03 — 모바일 3열 비교와 짧은 변경 제목 운영 완료
- 사용자 재지정 범위: 목적 | 수정 | 적합 여부를 모바일에서도 3열 유지. 기존 짧은 changeSummary를 우선하고 목적·제목을 자르지 않음. 전체 readerRow·notes·조건·refs는 해당 행 펼침과 Copy/Markdown에 보존. 판정/저장 문구 불변. Codex frontend-skill 적용, Astra 구현·감독 실제 화면 검증.
- 변경 제품5파일: ReportTopSummary/PublicGitHubDashboard/report-copy/shared-report-copy/reading-workspace.css, 직접테스트3파일. 관련84개·실저장6개 재생·타입·최종빌드 통과. MacChrome360/390/1440 가로넘침0, 독립펼침·키보드·정확origin·복귀포커스 확인. 실제 운영 PR49 기존v3에서 펼침→인증된after.js본문→복귀→Copy성공 확인.
- 배포 dpl_DEvn3ozDsRrcovhajxmGKoKLHom3 READY, canonical/production/cron 일치, 소스297/297, smoke9/9. 모델generation/count·재생성·DB/예산/프롬프트/모델설정변경·commit/push0. HEAD/index보존. 물리iPhone/Safari와 새 의미정확도 검증은 아님. 긴 목적은 행 높이가 늘 수 있음.
- 근거 /Users/jeonggyuju/.codex/artifacts/diffevidence-comparison-ui-production-20261103/result.md .


## 2026-11-03 — 모바일 탐색·비교표 및 중복 안내 정리 운영 완료
- 사용자 화면 지적 범위: 상단56px 한 줄(뒤로/저장소/메뉴), 별도 뒤로가기 행과 반복 안내 삭제. 모바일 목적·수정 열 확대, 판정+펼침48×44px 아이콘, 보조 액션 아이콘화. 상세에 원문·판정·정확 refs/조건 보존. 날짜·시간은 기존 상세로 이동. 저장소 메뉴 겹침을 단일 패널로 수정. 연결/설정/수동입력의 중복 안내 삭제, 동의·개인정보 경고·오류는 유지.
- 제품7파일/직접테스트9파일. 관련15파일205개·타입·최종로컬/cloud빌드·diff통과. 실제Chrome320/390/1440 넘침0, 여러목적·한영·메뉴·설정·복귀 확인. 운영 PR49 기존v4 모바일390×844에서 상세→실제after.js→복귀포커스→Copy→목록복귀/재열람 확인. 물리iPhone/Safari와 의미정확도 검증은 아님.
- 배포 dpl_8XBCmQ9jYNQdbTcRsWuQ1LNrV7L4 READY, canonical/production/cron 동일·297/297소스·smoke9/9. 이전 dpl_DEvn3ozDsRrcovhajxmGKoKLHom3 보존. generation/count·재생성·DB/예산/모델/프롬프트변경·commit/push0. 기존dirty/HEAD/index보존.
- 결과/운영모바일PNG/데스크톱시안: /Users/jeonggyuju/.codex/artifacts/diffevidence-mobile-workspace-20261103/result.md .


## 2026-11-03 — 목적별 실제 수정문 표시·Copy 중복 최소 정리
- 승인 범위: readerRow.change 원문을 목적표 수정 열에 사용, 펼친 행은 정확 refs/notes만 표시. 기존 제목·원분석은 명시적 원래 분석 펼치기에 보존. readerRow Copy/Markdown은 원분석을 자동 재직렬화하지 않고 조건·예외·범위·미확인·반대근거·추가요구는 유지. legacy fallback·모델/저장 계약 불변.
- 실제 운영 PR49 CURRENT v4(2026-11-03T04:20:13.696Z, head7709125b)를 정상 UI JSON 복사로 확보. 다른 보존 실출력3개와 재생: KO/EN·복수목적·unknown·빈 notes. 관련81검사+실출력4재생, 타입·최종빌드1회·diff통과. MacChrome CSS viewport390/1280 넘침0·터치최소44px, refs origin·원분석펼침·Copy 확인. 새 코드API/닫기복귀는 이번 로컬 브라우저에서 미실행; 기존 경로 불변과 직접 회귀로 확인.
- 한계: 장문을 자르지 않아 390px PR49 행328px/Flask행513px, 좁은3열 가독성은 남음. 반대근거는 합성회귀이며 실출력4개에는 없음. 물리모바일/Safari·새 의미정확도 검증 아님. paid/deploy/commit/push0.
- 근거: /Users/jeonggyuju/.codex/artifacts/diffevidence-purpose-change-display-sol-20261103/result.md


## 2026-11-03 — rows 핵심결과 지침1회 교체·유한 writer 비교
- 승인범위: purpose-reader-writing.ts의 KO/EN rows 지침 일부 교체만. 목적별 독자 결과 우선, 보조 증명/절차 목록 제외, 자체가 목적일 때 테스트·문서·타입 유지. 조건/예외·원분석·판정·정확 refs·schema·모델/API/마감과 직전 표시/Copy 패치 보존.
- PR49/Pydantic/pytest 기존분석을 사전고정. PR49 Terra baseline/candidate 각1회 후 후보가 일부 처리 설명을 본문에 남겨 prompt동결; 승인조건대로 같은 candidate/input/schema를 Terra/Luna로 PR49와Pydantic 비교. 총generation5/count5·retry0·전체분석0, adapter수락5/거절0. EN pytest는 조건분기상未실행. 동일SQL 격리local budget 실제예약/정산/close 사용, 운영DB/env변경0.
- 관련39검사/type통과, 실제출력5개 SSR/Copy 검사통과. 문구만변경하여 기존표시빌드재사용·새build미실행. Chrome390/1280 넘침0·최소44px, PR49 후보Terra328px/Luna190px. Terra는 테스트목록제거했으나 PR49 처리설명 남음. Pydantic Terra는 핵심/빈리스트조건분리; Luna는 마지막일치→마지막디렉터리 일반화오류. 짧음/수락을 의미성공으로 보지 않음. 모델전환효과 일반화 불가, selector불변.
- 근거 /Users/jeonggyuju/.codex/artifacts/diffevidence-rows-core-live-sol-20261103/result.md . 추가튜닝/유료반복/배포/commit/push0, 기존dirty/HEAD/index보존.


## 2026-11-03 — Isolated exact-span selection → Terra rows evaluation
- Scope: optional lab-only clause-span selector + existing Terra/high rows; no product selector/prompt/model or runtime change. Frozen PR49 v4, Uvicorn3200 KO and pytest15153 EN saved analyses; original source/ref/condition/verdict preserved.
- Result: NO_GO for adoption. PR49 same-body prior baseline reused; new generation8/count8, retry0. Selection+writer 35.6/19.7/43.2s vs baseline15.9/7.1/16.9s; main-cell inventory/background not consistently improved. All accepted; acceptance is not semantic quality proof.
- Checks: span/view15 + existing Terra/rows18 passed; helper strict TS + pnpm typecheck; actual6 SSR/Copy/Markdown; native390 PR49 overflow0/target44px but row513px. Desktop/native clipboard unconfirmed. No build/runtime modification, deployment or production writes.
- Recovery/evidence: /Users/jeonggyuju/.codex/artifacts/diffevidence-span-plan-live-sol-20261103/{result.md,readableoutputs.md,metrics.json}; helper/harness optional only. No follow-up started.


## 2026-11-04 — Optional formal change-facts contract and fixed rows
- Authorized: local opt-in formal facts at existing Terra writer boundary; actual diff/source changed-line provenance, fixed operation/target/result/conditions/exceptions and supporting details. Default Luna analysis/Terra rows runtime, persistent schema, guards and prior display remain unchanged.
- Checks:63 focused tests/4files, typecheck, final build1 passed;4 actual accepted SSR/Copy/Markdown replays. Native390 PR49: overflow0/44px, Copy/ref origin/original analysis work; primary row328→421px.
- Live: frozen saved PR49/Uvicorn3200/pytest15153 analyses;3 exact-body baseline reuses, Terra generation3/count3, no Luna rerun/planner/retry. Product projection1 accepted/2 rejected; inputs24554/output6191(reasoning3320 subset), writer86.754s vs baseline39.852s. NO_GO: path/mechanism-first primary persists; before/ref binding conflict and over-granular repeated facts exceed existing cell contract. No post-output tuning.
- Recovery: /Users/jeonggyuju/.codex/artifacts/diffevidence-formal-change-facts-sol-20261104/{result.md,readableoutputs.md,metrics.json,incremental.diff}. Optional/unconnected; no deploy/production/Git writes. No follow-up started.

## 2026-11-04 — 목적표 수정 칸 첫 문장 표시 (표시 계층만)
- 저장 `readerRow.change`를 첫 문장 경계에서 나눠 표 칸에는 첫 문장, 나머지는 원문 그대로 해당 행 펼침 첫 위치와 Copy/Markdown 상세에 1회 표시. 모호한 경계(코드·인용·약어·소문자 연속)는 나누지 않음. 나머지·notes가 있으면 닫힌 칸에 `설명 +N`/`+N more`.
- 모델·프롬프트·schema·저장·서명·판정·refs·legacy 경로 불변. 유료 호출/배포/commit/push 0.
- 저장 실출력 9묶음 13행 재생과 실제 컴포넌트 Chrome 360/390/1280 확인, 타입·빌드 통과. 관련 실패 11개는 시작 파일로도 동일. 첫 문장 품질은 모델 출력에 의존하고 한 문장 장문은 그대로. 새 출력·독자 효과 미검증.
- 근거: /Users/jeonggyuju/.codex/artifacts/diffevidence-report-delivery-claude-20261104/result.md

## 2026-11-04 — rows 작성 계약: 핵심 결과·조건·보충 분리와 입력 축소
- 모델 출력을 `result`(핵심 결과 한 문장, change/test만 인용), `conditions`(최대 2), `details`(최대 1)로 분리(`reader_rows_v2`). 서버가 저장 형식 `change`와 `notes`(조건→보충 순)로 투영해 저장·서명·표시·Copy 계약은 불변. 저장본에 조건/보충 구분은 남지 않음.
- 입력에서 제목 statement, excludedClaims, 빈 의도 조건, revision, 미인용 source를 빼고 ref id를 짧은 키로 대체. 지침을 세 필드 역할 기준으로 재작성. 모델·API·예산·재시도 불변, 사례별 규칙 없음.
- 저장 분석 5건 입력 재생과 관련 테스트 통과. 실모델 미검증이라 출력 품질·토큰 감소는 미확인. 큰 PR 입력은 source 줄이 지배해 절감이 작음.
- 근거: /Users/jeonggyuju/.codex/artifacts/diffevidence-writer-contract-claude-20261104/

## 2026-11-04 — reader_rows_v2 실모델 비교 (미채택 판단)
- PR49·uvicorn3200·pytest15153 저장 분석으로 Terra generation3/count3, 재시도0, 제품 동결. 형식 3/3 수락.
- result 합계 858→666자, 전체 1228→1201자. pytest 첫 목적에서 getini int 호환성 경고가 행에서 누락. 입력 -7.4%, 출력 +92%(pytest 추론 849→2887), 시간 39.9→68.3초. 1회 표본.
- 근거: /Users/jeonggyuju/.codex/artifacts/diffevidence-writer-contract-live-claude-20261104/result.md

## 2026-11-04 — writer 지침 "요청에 답하는 결과"와 새 PR 비교 (미완료)
- `rowsInstructions`만 변경: purpose를 작성자 요청으로 두고 result가 각 부분에 답하게 함, conditions에 의도 예외·기존 사용자 영향·미확인 부분 추가. wire·입력·저장 불변.
- aiohttp#14176(head 560621c2) 신규 분석 Luna 6회 + Terra 2회. 후보 수락(result 170자), 사실 오류 미발견, 그러나 unknown 판정 이유가 행에서 누락. baseline v2 generation은 300초 시간초과로 출력 없음, 재시도 0이라 전후 비교 불가.
- 근거: /Users/jeonggyuju/.codex/artifacts/diffevidence-writer-answer-claude-20261104/result.md


## 2026-11-05 — 단계별 개선 1단계: 수집 상태 final 전달 (모델 품질 문제로 중단)
- 승인: 수집 상태 전달→미확인/충돌 집계→판단·작성 통합 순차 진행. 환경·실행기 오류는 해결하며 진행하고, 모델 성능/출력 문제 시 중단. 1단계만 수정: 기존 readOutcomes/omittedToolResults/collection/diffCoverage를 final에 전달, 메타데이터는 구현·동작 보존 증거가 아님을 명시. API/모델/UI/저장 계약 불변.
- 오프라인: 직접 관련5파일159검사/typecheck/diff check 통과. 최초 local PGlite 상위 폴더 ENOENT는 실행기에서 수정 후 재개.
- 실제: aiohttp14176 고정SHA의 공통 purpose+locate와 같은 근거 final A/B 시도. 한국어 설정에도 목적·조건이 비한국어 키릴문자로 생성되어 품질 중단. 목적 단계는 이번 패치와 무관한 기존 경로. baseline final은 응답했고 진행 중 candidate 요청은 중단했으므로 개선/회귀 판단 불가.
- generation/count7/7 시도, 완료6건 입력54,421/출력11,748(추론9,805 포함), 중단1건 사용량·과금 미확인. Terra0. 격리SQL 원장은 완료6건 known, 중단1건 unknown으로 정리하고 run close; 미확인 비용을0으로 처리하지 않음. 원문소스/추론/키 저장0.
- 2단계·통합 미착수. build/배포/commit/push/운영DB 변경0. 실행 중 제품해시 동결 확인, 기존 타인 변경 보존. 근거: /Users/jeonggyuju/.codex/artifacts/diffevidence-coverage-stages-root-20261105/{checkpoint.json,incremental.diff,stage1-tests.log,stage1-types.log,live/purpose-output.json,live/quality-stop.json,live/budget-cleanup.json}.


### 2026-11-05 — 활성 LLM 프롬프트 역할·중복 정리 (로컬 완료)
- 요청/범위: 연구 제안에 따라 활성 purpose·diff-first locate·v2 final·Terra rows의 중복/충돌 지침 교체. 목적 추출에서 구현 판정 지침을 분리하고, final은 소스 부합 판단·관측 사실, rows는 핵심 결과 우선·필수 조건·필요한 보충으로 역할을 정리. 한 문장에 모든 부분을 몰아넣는 요구 제거; 소스와 고정 목적/판정을 동시에 지킬 수 없으면 기존 cannot_write 사용. 언어 검사·새 필드·모델/입력/저장/UI 변경 없음.
- 변경: src/lib/purpose-provider.ts, src/lib/purpose-reader-writing.ts 및 기존 문구/계약 검사 3파일. 현재 dirty·HEAD/index 보존.
- 검증: 관련 16파일 276통과/4실패. 실패는 수정 전 확인한 동일 4개(purpose-diff-first 2, reader-writing Copy 1, runtime-luna reserve 1). 타입·빌드·diff 검사 통과. 합성 6사례에서 provider user 입력18건·schema30건 동일, 구 provider prompt30건·구 writer12건 동일, writer count/generation24건은 지침 외 동일.
- 지침 글자수(ko/en): purpose 2542/2543→1855/1856, locate 2466/2467→2410/2411, final 6691/6692→5073/5074, rows+source rule 1335/2279→1144/1997. 토큰·속도·의미 개선 수치가 아님. 유료/실모델 호출·배포·운영/DB/Git 변경0. 실출력 품질 미검증; 프롬프트 외 AI 기술은 사용자 지정 연구아스트라가 읽기 전용 조사 중.
- 복구/검사 로그: /Users/jeonggyuju/.codex/artifacts/diffevidence-coverage-stages-root-20261105/prompt-cleanup/ .

- 후속 승인 실시험(같은 날): PR49 저장 분석·동일 소스로 직전/수정 rows 지침 각2회 비교. Terra generation4/count4, 재시도·Luna0; 형식4/4 수락. 핵심칸 평균183.5→171자이나 전체 설명277.5→391자, 한 후보는 경로·예시·테스트 선두로 회귀해 목표 미달. 다른3사례/추가12호출 중단, 추가 튜닝·제품소스 수정·배포0. 평균 작성19.35→19.59초; 입력6398→6228/출력2400→2689(각2회 합). 실제 문구·측정: /Users/jeonggyuju/.codex/artifacts/diffevidence-prompt-output-ab-root-20261105/ .


### 2026-11-05 — 원문 근거 통합 판단·작성 비교 (품질 NO_GO, 미채택)
- 승인/범위: 작성자 원문+동일 선택 소스로 목적·소스 부합·독자 결과를 한 번에 만드는 opt-in 경로 구현·실시험. `purpose-direct-report.ts`/테스트 신규, provider·DeepSeek 거절 경계·모델 진단만 연결. 기존 런타임 선택기·UI·writer·저장 형식·다른 dirty/HEAD/index 보존.
- 직접125검사 통과, 넓힌 관련297통과/동일 기존4실패, 타입·빌드·diff 검사 통과. Terra split-final+writer와 Terra direct를 비교해 모델을 통제하고 Luna 목적/탐색을 공유. 동결 후 추가 튜닝·재시도0. 원문/키/추론 저장0, 인용·해시·권한·제품SQL 격리 예산 검증 유지.
- 새 고정6PR 중5실행: direct5수락, split3완성/2 usage count 불일치로 거절(동일 input/schema hash, 각각 실제+267토큰). 검증 우회 없이 실패 격리; 두 실패 원인은 미확정. Fastify7132의 내부 분기를 실제 경로 충돌로 강화한 통합 판정 위험에서 품질 중단, Flask6176 미실행. 분리형도 미확인 error-handler 보존 확정 표현이 있어 정답으로 간주하지 않음.
- 완성3쌍 판단·작성 입력27755→15302(-44.9%), 출력8738→4837(-44.6%), 시간126.0→66.6초. 공통 Luna 포함 입력79433→66980(-15.7%). 부가 요구까지 포함한 독자문구901→1021자로 장문 목표 미달. 일반 정확도/큰 PR 안정성 미증명.
- 실제 generation30/count30(재시도0), Luna 입력73307/출력13103, Terra67184/20688; 추론은 출력에 포함. 로컬 SQL30call·11run 모두 close, known28건228.755원/unknown2건 예약100원 유지. 운영DB·commit/push/배포0. 근거: /Users/jeonggyuju/.codex/artifacts/diffevidence-direct-report-root-20261105/{result.md,metrics.json,readableoutputs.md,incremental.diff,execution-note.json}.


### 2026-11-05 — 수집/판단/작성 단계 원인 분리 (추가 진단 완료, 제품 미변경)
- 승인: 추가 시험으로 근거 누락·해석·작성 중 과장을 확인. 기존 문제 PR2건에서 원래 입력·연결 근거 보충·저장 분석 writer replay를 비교. 기준/8회 순서 동결, 기존 input/wire schema 및12제품파일 해시 일치. 진단용 보충 원문은 메모리만, 정답/평가문 모델 입력0, 출력 후 튜닝0.
- 실제 Terra generation7/count8, 재시도/Luna0. 수락7은 형식 검증이며 정확도 점수 아님. 마지막 Click 원래 입력은 count단계 purpose_timeout, generation 미전송. 입력60024/출력14762(추론12354 포함). 제품SQL 격리 예산7call/7run known·close, 로컬 정산200.753원·unknown0, 실 credential 값 매칭0.
- Fastify 원래 입력2회: core 충돌/미확인으로 변동, error-handler는 모두 미확인. 연결 원문 보충2회: 해당 충돌없음·error-handler 모두부합, 500 연결은 여전히미확인. 변경 파일 전용 run guard가 미변경 ContentType/error-handler 읽기를 차단하는 구조 확인. 같은 변경 파일 내 Click helper 선택 누락도 확인; 보충1회에서 번역 근거 표현 회복(현행 replay timeout이므로 이전 저장 baseline과만 비교).
- 동일 저장 분석 writer2회 모두 판정 unknown은 유지하지만, 원분석이 미확인한 error-handler fallback을 독자 설명에서는 확정. 실제 동작 거짓의 실행 증명과 구분. Fastify 보충 입력9427→12906(+36.9%), count+generation 평균44.8→42.0초(2회씩, 일반 속도개선 아님); 장문/전체정확도 미해결.
- 방향: 필요한 직접 정의·호출부·기본값을 제한적으로 자동 수집하는 효과를 같은 입력예산·새 PR에서 검증할 근거가 생김. 사람이 채운 이번 근거를 제품 검색 개선으로 주장하지 않음. 제품코드/프롬프트/UI/운영DB/설정/배포/commit/push 변경0; 제품 tests/build 반복0. 근거: /Users/jeonggyuju/.codex/artifacts/diffevidence-stage-diagnosis-root-20261105/{result.md,diagnosis.md,metrics.json,actual-outputs.md,verification.json}.


### 2026-11-05 — LLM 실험 이력 단일 파일·설계 전 필수 읽기
- 사용자 요청: 예전 시도를 모두 정리해 반복 제안을 막고, 설계/구현 방향 설명 전 항상 읽기. docs/llm-experiment-history.md 신규: 보존된09/14–11/05 시도를 E01–E50(31은4변형)·연구후보Q01–Q06으로 정리, 실제 결과/실패/철회·미검증·runtime/배포 구분, 전체 diffevidence 근거 디렉터리 목록. AGENTS.md에 감독자 필수 읽기·기존과 차이 확인·동일 파일 갱신 연결.
- 정정: 제한 원문/호출부 수집은10/03, browse/search·JS/TS 정의/참조는10/07 이미 구현·시험. 10/11 변경 파일 전용 제한은 당시 사용자 지정 범위에 따른 의도적 축소.11/05 수동 근거 보충 진단을 새 자동 수집 해법처럼 권한 이전 설명을 이력에서 명시 정정.
- 확인: 작업 로그/보존 결과 대조, 옛 tmp 원자료 일부 소실을 표시. 제품코드·모델·설정·유료/API·배포·Git상태 변경0. 문서 참조/목록/ID·필수읽기 연결 및diff 검사만 수행, tests/build 반복0.


### 2026-11-06 — 목표 출력 개선 재개 (진행 중)
- 사용자 승인: 연구 아스트라(gpt-6-astra/max) 설계, 구현솔(gpt-6.1-sol/high) 구현, Claude Opus5.5/high 실제 결과 검토로 목표 달성까지 진행. 목표는 목적·구체적 수정·소스 부합을 즉시 이해하는 모델 출력, 중요한 조건/예외/미확인/반대 근거 보존. 결과 확인 전 배포 없음.
- 시작: 실험 이력 필수 읽기 완료. 아스트라 읽기 전용 설계, Claude 평가 기준 검토, 구현솔 실행기 사전 준비를 기존 세션에 인계. 제품 편집·유료 호출은 아직 없음. 단일 구현 소유권은 설계 검토 후 부여.
- 목표 도구: 기존 DeepSeek 목표가 blocked인 미완료 상태여서 새 목표 등록 거절. 완료로 위장하지 않고 실제 작업을 진행하며 도구 상태와 구분.
- 준비 결과: Claude 평가 기준 v1 고정(`/Users/jeonggyuju/.codex/artifacts/diffevidence-output-eval-rubric-claude-20261106/rubric.md`), 구현솔 기존 실행기/동결/예산 경로 사전 점검 완료(`diffevidence-eval-preflight-sol-20261106/result.md`). 현행 모델 호출 재확인·과거 count 불일치 원인 규명은 아직 없음.
- 감독자가 새 공개 PR 후보3개와 평가 전용 사실표를 출력 전에 동결: `/Users/jeonggyuju/.codex/artifacts/diffevidence-goal-output-root-20261106/cases.json` 및 facts-v1.md. 사실표·정답은 설계/구현/모델/첫 평가자에게 전달하지 않음. 실제 충돌 판별 일반 성능을 증명하는 corpus라고 주장하지 않음.
- 설계 수신/대조: E48 통합 보고기 자체의 추가 읽기(최대2회)로 E47 미시험 부분을 격리 검증. 기존 제한 수집의 확장임을 명시. 설계 artifact=diffevidence-output-design-astra-20261106/result.md. 구현솔에 단일 변경/실제3PR A(정상 Luna-final+Terra-writer)/B(Terra-direct)/C(보충 direct) 패키지 승인 인계. 최대33generation/33count·입력합300000·격리예산5000KRW·재시도0, 기존 runtime/서비스예약/가격/UI/운영 불변. 사실표 비공개, 심각한 회귀 시 남은 유료 실행 중단 후 원인 분리.
- 1차 실제 결과 확인: 관련97·type/build 통과,21generation/count·입력132185/출력21150·local218.654KRW·9arm수락이나 C모두read0. 원문보충 효과 미시험·채택 안함. 모델별 Luna51127/10257,Terra81058/10893.
- Claude 블라인드 v1:9출력에서 큰사실오류 미발견,엄격1/9은 주로 첫세칸에 범위밖 미확인까지 요구한 지표영향. 템플릿 요구 승격/테스트 목적분리도 관찰. methods 대응 후 C의 우위 근거없음. 추가source조정은 Claude session한도로 미실행(07:20 KST reset 보고); 감독자가 Hono exacthead 공개runtime string분기를 확인, 함수범위를 전체SSR로 넓힌 문구 문제를 별도 adjudication 기록(diffevidence-goal-output-root-20261106/supervisor-adjudication-v1.md). 원v1평가 불변, 정확도100% 주장 안함.
- 구현솔 offline최소수정 검토: 원래B/C 요청/schemahash 재구성,512occurrence 반복metadata+enum이 주입량 원인. 위치/ID/권한/스키마를 보존한 grouping으로133204→75158B(-43.6%),31검사/type/diff 통과. 새count/gen0·token/모델이해 효과 미검증. artifact=diffevidence-direct-read-sol-20261106/input-contract-20261106.
- 후속설계 수신: Q01 미시험범위를 좁혀 B fixed-direct에 평가와무관한 완성합성예시2쌍만 추가하는 B+ 비교. 기존지시/실제source/schema/model 고정, C OFF. 설계=diffevidence-direct-read-next-astra-20261106/result.md. 구현솔에 opt-in구현/합성schema검수/해시동결만 인계, 유료/새PR선정0. 예시동결 후 감독자가 새3PR/정답을 별도고정하여 A/B/B+ 비교예정. Claude quota는보고된07:20KST까지 제약, 독립재검증을 대체완료로 주장하지 않음.
- E52 구현/동결 완료(실시험 전): fixed direct에 synthetic_v1 opt-in만 연결, authored synthetic 2개 원문→완성wire의 KO/EN 출력 고정. OFF 시작input/schema hash·ON developer/실제packet/schema 동일; 현재 refs/counter/unknown/SHA/paid/private검증 유지, C와동시사용 거절. 관련37통과·type/최종build 통과(초기 재귀반환타입오류 수정). 새generation/count·PR선정0. A=Luna-final+Terra-rows/B=fixed/B+=examples 실행기·교차순서/동일잔여deadline·회계/블라인드export 준비; 새cases/승인 없이는credential/network 전 차단. 동결: /Users/jeonggyuju/.codex/artifacts/diffevidence-direct-examples-sol-20261106/prepared-freeze.json 및 frozen-examples.md.
- E52 실행 인계: 동결 후 새3PR(Requests7066/Jinja2275/Vitest11516)·KO/EN·중형26파일 포함, root가 출력 전 사실표/사례/rubric v2 hash 고정. 구현솔2에 A/B/BP 정상 최대27gen+27count·I300000·로컬정산5000KRW·재시도0의 격리 비교 인계. 사실표 모델/worker 비공개. 실출력 개선·독립채점·채택 미확정. 준비/사실표 경로: /Users/jeonggyuju/.codex/artifacts/diffevidence-examples-root-20261106/. Claude quota reset07:20KST 전 재호출하지 않음.
- E52 freshness 취소 계약 복구(2026-11-06): writer 유무 양쪽 freshness가 분석 신호를 callback에 전달하고 비협조 대기도 abort/기존300초에서 종료. 실제 workspace/worker→runtime→GitHub 수집기의 모든 중첩 HTTP에 같은 부모취소+기존 개별timeout 전달; 정상/null/stale/typed오류·private grant 전후검증 유지. 신규14회귀 통과, 관련232개 중231통과/1개 기존UI문구 실패는 수정전 snapshot에서도 재현, type/최종build 통과. generation/count0·E52재시도/DB마감/배포0. 당시 pending HTTP의 외부 원인은 UNKNOWN. 근거: /Users/jeonggyuju/.codex/artifacts/diffevidence-freshness-cancellation-sol-20261106/.
- E53 공통 소스부합 계약·선택파일 완전성(2026-11-06): 구현·오프라인 동결 후 새HTTPX3748 KO/p-limit109 EN을 공통purpose/locate→baseline/candidate split으로 비교. 14generation/count·I59684/O15386(R11705 부분집합)·local38.827원, baseline2수락/candidate1수락1거절(HTTPX base-test ID누락→purpose_final_counter_reference·writer미시도). p-limit candidate40.844vsbaseline28.039s·명확한 가독성/시간 이득없음; completeFiles 두건0으로 효과미시험. **미채택: 제품7파일·직접테스트4파일을 E53 시작snapshot으로 복원**, 복원전 candidate/end 해시와 복원후 before/start 해시 일치 확인. freshness 취소수정/E52·다른dirty·HEAD/index 및 실출력/동결/SQL증거 보존. 복원 관련113검사 중112통과/기존Copy1실패·typecheck/diffcheck 통과; 이번 복원 paid/count/운영/배포0. 근거=/Users/jeonggyuju/.codex/artifacts/diffevidence-source-fit-contract-sol-20261106/ (live-result.md·live-readableoutputs.md·live-metrics.json·rollback-20261106/). 후속 별도 A1 수집참조 보존(유료0): 활성final v2에서 raw검증 후 같은candidate unit 일반evidenceRefs만 stable union·기존한도 재검증, 판정/문장별인용/실제counter 불변; v1/v3 및 직접저장wire 검증 유지. 보존E53 wire/ID메타 구간은 기존거절→중립refs3→4·의미필드동일 확인(원문없어 전체재현/소급합격 아님). 신규20회귀·관련138중137통과/기존v3 기대값1실패 시작snapshot재현, typecheck/diffcheck 통과; 서명/Copy/상세 중립ref·counter 구분 및 writer count/generation입력동일 확인. 근거=동artifact retained-refs-20261106/; 의미/장문/완성률 효과 미시험·배포0.
- 현황/남음: E52 실제3PR 7/9arm수락(22gen/count·I216344/O36562·로컬213.803원), 완성2쌍 목적묶음은 개선됐으나 Jinja/Vitest 판정 해석·큰PR대조·Claude독립채점 완료(아래 결과), 큰PR대조·판정 해석 미완으로 채택보류. freshness 취소 계약은 오프라인 수정·검증 완료, 추가 모델/API 재실행 없음. UI/운영모델·가격·서비스예약/운영DB/배포/HEAD/index 유지. 사용자지시로 목표모드 사용 없이 동일 성과목표로 계속 진행. 11/06 10:51KST quota reset후 실제 Claude-opus-5-5/high 세션에 E52 블라인드 독립평가 인계(제품호출0·정답/arm키/감독결론 비공개). Vitest 탐색4회 실제입력116027토큰을 ledger에서 분리확인, 고유입력량/정확 byte구성 원인은 미측정. 판정 검증 전 새 튜닝/유료반복 없이 보존출력부터 대조.
- E52 Claude 독립평가 완료: 첫읽기hash00a9fe44… 고정, 수락7개와 정확SHA 소스 대조. 기존A Requests 함수추가 오표현1건, Jinja/Vitest 판정 해석차이; Jinja는 B3행 선호라 예시의 일반 가독성우위 미입증. 고정rubric #2의 사실오류를 경미하다는 이유로 삭제하지 않음. 평가근거=diffevidence-examples-eval-claude-20261106/evaluation.md. 연구아스트라 기존세션에 원인/판정 계약 최소일반설계 인계(읽기전용·API0), 제품 채택/튜닝 전. 목표모드 사용 없음.
- E53 실제비교 인계(종료): 새HTTPX3748 KO/p-limit109 EN의 사전고정 사례/기준으로 실행완료, 실제결과 및 미채택 복원은 위 E53 항목 참조. root 사실표는 구현자/모델 비공개 유지; root근거=/Users/jeonggyuju/.codex/artifacts/diffevidence-source-fit-contract-root-20261106/.

### 2026-11-06 — Opt-in direct reporter source supplementation (recovery)
- Authorized protocol-only implementation: same-source-store issued file inspect/literal search, static same-file definitions and unique direct JS/TS relative import one hop; report/read branches, at most two supplemental turns plus final, append-only initial evidence/counters and cumulative 24 reads/4MB/16 slots/48KB. Operational Luna→Terra rows selector, stored wire and prior reports unchanged.
- Focused 97 pass, type/build pass; related diff-first 2 existing coverage-key expectations reproduced against before snapshot. Fixed3 A=Luna final+Terra writer/B=fixed Terra direct/C=direct+tools completed: 9 accepted arms,21 generation/count each,132185 input/21150 output, localSQL 218.654KRW allknown/closed. C requested no supplemental reads in all3; Hono tool/schema input4199→49843, Click C splits tests into extra purposes. No efficacy/adoption claim; default selector unchanged; no retry/deploy. Evidence: /Users/jeonggyuju/.codex/artifacts/diffevidence-direct-read-sol-20261106/.
- Offline input-contract follow-up (E18/E19 optimization family): exact original Hono B/C input/schema/count-body hashes reconstructed. All25 files/512 occurrences/32 links and original IDs/actions retained; occurrence columns plus consecutive file-owner groups reduce C count-body UTF8 bytes133204→75158 (-43.6%), schema21298B unchanged. Focused31/typecheck pass; generation/count0, no repeated build, token/semantic effect untested. Evidence: /Users/jeonggyuju/.codex/artifacts/diffevidence-direct-read-sol-20261106/input-contract-20261106/.

## 2026-11-09 소스 부합·메모 구현 전 준비 완료

- 요청/범위: 불필요 파일을 명확히 찾고 설계·정책·평가 자료를 직접 작성. 구현은 다른 세션. 활성 recovery worktree의 docs/eval만 수정.
- 결과: `docs/superpowers/plans/2026-11-09-source-fit-preimplementation.md`에 구현 계약·활성 파일·관련 검사·짧은 작업 카드 작성. `eval/preimplementation-20261109/`에 제거 권고 26개/연결 해제 후 제거 15개, 일반 정책 14개, 기존 PR 15개/소스 확인 사실 24개, 정확 revision 소스 39건/원문 출처 2건, 미실행 채점표 30행 보존.
- 정정: latest-results-summary의 E52 오류는 기존 경로 A Requests sample-2임을 명시. 이전 broad review handoff는 역사 자료로 표시하고 이번 인계로 연결. 실험 이력에 준비와 효과 미시험을 구분해 기록.
- 검증: JSON 4개·case/출처 연결·39개 revision/범위·41개 정리 파일 hash·인계 경로/링크 검사 통과. 제품/스크립트/관련 설정 717개 시작/종료 hash 일치. 상세는 `eval/preimplementation-20261109/verification.json`.
- 경계/남은 일: 제품 수정·삭제, 제품 test/typecheck/build, 새 모델 생성/count, 학습·배포 0. 15개 모두 노출된 기존 사례이며 사람 독립 gold/새 holdout 0. 구현 세션은 인계서·일반 정책만 받고 평가 정답은 받지 않는다. 남은 일은 A 구현과 직접 관련 검증이며 정리·재실험을 선행 조건으로 늘리지 않는다.

### 2026-11-09 — 소스 부합·출처 메모 A 구현
- 확정 인계서 A만 구현: 비교 task→PR본문→issue→title 우선순위는 기존 authority와 분리해 purpose/locate/final로 전달. v2 sourceNotes(3개·발급 sourceRefs1–8개), 서버 redacted authorReferences≤160자·기존 identity 링크, optional 저장/서명·legacy 호환. UI/Copy 세 label/tone 분리, 추가요구 상태 배지는 제거하고 미확인 내용/조건·counter·중립refs 보존.
- 지정10파일194검사 중 최종193통과/기존 Model interpretation UI 기대1실패 시작snapshot 재현. 마지막 변경 경계3파일50통과, typecheck/diffcheck 통과. B 수집보강/정리·전체suite/build·유료/count·운영/Git/배포0; route/빌드의존성 변경없어 인계 조건상 build 생략. 형식·privacy 검사이며 실모델 의미/가독성 개선 미검증. 근거=/Users/jeonggyuju/.codex/artifacts/diffevidence-source-notes-A-sol-20261109/.

### 2026-11-09 — A 실제 출력·품질 비교 종료
- 사용자 1–2번 승인: 지정3PR의 동일 공통근거로 A전후 비교, 6arm중4수락/2탐색예약guard 미실행. 19gen/20count·Luna I218836/O20287·Terra I19984/O3364·로컬103.255원, unknown예약50원은 청구액과 별도. root source hash16/16·작성자/paired packet 일치 확인. 명백한 새 핵심모순/조건손실 미발견이나 Starlette 장문화·Vitest 판정동일/저가치메모·중복으로 핵심전달 개선 미입증. 모델문장합614→833자. Starlette 준비metadata 차이·실행기복구·p-limit 미완료/전체wall미기록 한계 보존. 반복/B/튜닝/배포 없음. 평가정답 모델비공개·원문미보관. 근거: /Users/jeonggyuju/.codex/artifacts/diffevidence-source-notes-A-eval-root-20261109/assessment.md, rater-sheet.csv 및 diffevidence-source-notes-A-live-sol-20261109/.

### 2026-11-10 — 시드 판단 보고서 후속: 기본 OFF·기존 기록 대조
- 요청/범위: 지정 판단 보고서에 따라 자율 로컬 진행. 먼저 기본 OFF·코드 유지 2파일을 기존 구현솔(gpt-6.1-sol/high)에게 배정했고, 사용자 ‘남은 작업 모두’ 후속 요청으로 Black 변형·Fastify 사용량 실패의 기존 기록 대조와 같은 보고서/구조화 근거 보완까지 완료. Astra·유료 재실험·stage·커밋·푸시·배포 권한 없음.
- 완료: 보충 옵션 생략/false는 추가 읽기0, true만 후보 실행. 다른 수정3개 보존. 후속 §7에는 Black 759–760 마스킹의 두 receipt 재현, Fastify 동일 common hash의3708≠3843(+135) usage 거부 경계·실패 분모·비용 구분과 남은 UNKNOWN 근거를 추가했다. 이 후속에서 제품/테스트는 수정하지 않았다.
- 검증: 앞선 코드 변경은 시드15/15·관련132중128통과/기존4실패·typecheck/diffcheck 통과. 이번 기록 대조는 근거22개·62/62 검사, 감독자 별도 재현 일치·Vue packet4개 확인. 시작/종료 제품/스크립트719개와 원자료2287개(합계3006), 기존 보고서 prefix, 공개 봉인 hash5개·HEAD/브랜치/index 보존. 제품 suite/typecheck/build는 반복하지 않았다.
- 근거: `eval/blind-eval-seed-judgment-20261110/{report.md,offline-followup-20261110.json}`; 기존 코드검사=`/private/tmp/agentproof-seed-default-off-20261110-at9jdoy7/`; 원인 감사=`/private/tmp/agentproof-offline-followup-20261110-0f2fh31x/`; 감독자 재현=`/var/folders/z1/tvwxg8zj4q74myx__52b1_440000gn/T/agentproof-seed-followup-supervisor-ec08jaki/verification.json`.
- 한계/남음: 확인 가능한 기존 기록 대조·보고서 보완 완료. 역사적 변형 trace·모델 판정 인과·공급자 내부 mismatch 원인과 효과/독해/운영/실청구는 기존 자료로 확정 불가이며 필요한 입력을 보고서에 명시했다. 기존 테스트4실패와 제품 수정은 이번 후속에서 다루지 않았고 유료 실험·추가 계측·새 수집 규칙·커밋·배포도 시작하지 않음.
- 후속 구현 완료: 사용자 ‘더 구현 가능한지/설계가 필요한지’ 질문에 기존 남은 작업 권한으로 Black 정상 소스 가림 오탐을 Sol/high에게 배정. `redact.ts`·직접 collector3개·신규 합성 테스트만 변경. `.py/.pyi` 정확 revision 소스의 보수적 제어문 예외를 일반 PR문장·비Python 마스킹과 분리하고 인접/멀티라인/walrus 보호·LF/CRLF를 검증했다. 중간안의 실제 가림 회귀를 직접 검사와 보안상 필요한 독립 Sol/high 검토1회에서 발견해 수정했고, 감독자가 최종43/43을 대조했다.
- 최종 검증: 관련132/132(신규77), 합성1344건·보호비교5376회 회귀0, typecheck/diffcheck 통과. 전체4623통과/105skip/57실패:56은 시작snapshot에서도 재현,1은 시간제한 실패이나 시작/현재 단독통과로 원인·변경기인여부 미확정. 중간2회·최종1회 전체실행 기록. Black은 수정전278B·과거receipt2/2일치→수정후294B/7행·원문hash일치. 근거=`/private/tmp/agentproof-source-redaction-fix-20261110-v7zf02ke/`, 감독자=`/var/folders/z1/tvwxg8zj4q74myx__52b1_440000gn/T/agentproof-redaction-fix-supervisor-7ot63uby/supervisor-verification.json`; 보고서§8에 구현/버전/한계 추가. 원자료·기존점수·기본OFF·Fastify검증·Git상태 보존, Astra/제품모델/count/네트워크/재채점/커밋/배포0. 코드 오탐 수정은 완료, 보충선택설계·Fastify공급자근거·품질효과는 남음.

### 2026-11-11 — 평가 전 정리: 비밀값 가림·토큰 수 수락·테스트 57건·평가 절차
- 요청/범위: 사용자 지시로 비밀값 노출 차단, 토큰 수 불일치 수락, 실패 테스트 정리 후 정확도·사람 독해 평가 준비. Claude Code 세션. 모델/API 호출·커밋·배포 0.
- 제품 변경: `redact.ts`(타입이 낀 대입의 값 가림, 이름 탐색을 식별자 연속당 1회로 줄여 긴 한 줄의 제곱 시간 제거), `purpose-provider.ts`·`purpose-reader-writing.ts`(공급자 보고 입력 토큰을 수락하고 그 값으로 정산, 입력 상한 유지), `workspace-server/report-code.ts`(코드 보기에 근거와 같은 소스 가림 규칙).
- 테스트: 전체 실패 57→0, 통과 4693·skip 105, typecheck 통과. 56건은 바뀐 계약에 맞춰 기대값·fixture·mock 경계를 갱신(표/라벨/언어 21, 분석 경로 25, 스키마·반대 근거·예약 10). 1건(`purpose-direct-read` 시간 초과)은 가림 정규식의 제곱 시간이 원인이었고 제품에서 수정. `/api/analyze` 하위 테스트 6파일은 핵심 목적 분석을 mock으로 분리했다(실경로는 retained-analysis·purpose-runtime-luna가 검증).
- 검증: 가림 결과는 기존 fixture 107개 blob·108,005줄과 합성 28,600건에서 수정 전과 동일, 47KB 한 줄 3.5초→1ms 미만. 독립 코드 리뷰 1회 수행, 지적 중 긴 줄 성능과 코드 보기 불일치를 반영.
- 문서: `docs/2026-11-10-launch-direction.md`에 3.3 정확도 실행 절차(실제 20 + 반례 6, 52회), 3.4 독해 실행 절차, 7절 정리 결과 추가.
- 남음: 사용자 결정(유료 실행 승인·상한, 코드 고정 방식, 독자). 미수정 잔여: `containsSecretPattern`의 타입 대입·일부 값 형태 미탐지, diff 조각의 넓은 가림, Luna 개별 60초 제한의 호출자 마감 의존, `.py` 제어문 예외의 긴 줄 비용.

### 2026-11-11 — 승인 baseline 동결·52회 출시 평가 실행 도중 중단
- 승인/범위: 현재 코드의 로컬 baseline 커밋, 운영 기본 Luna 분석→Terra rows·보충 읽기 OFF의 26 opaque 입력×fresh 2회. 누적 로컬 추정 상한 3,000원, 재시도·공통 prefix 재생·push·배포 없음. 유료 시작은 봉인 입력과 `RUN-AUTHORIZED.json` 검증 후다.
- 현재 검증: 기존 green 기록에 당시 runtime hash가 없어 현 상태를 hash로 먼저 고정하고 전체4693통과/105skip·typecheck 통과를 새로 확인했다. 제품 코드는 변경하지 않았다. 정답·채점 가능성이 있는 과거 평가/서술 자료는 읽지 않고 커밋에서 제외해 원위치 보존한다.
- 결과: 로컬 baseline `afd9e320795ca15e7ffceecdf37c345eb47b6e97` 고정. 새 공개 병합20PR·본문 한 문장 반례6개와 정답/기준을 출력 전에 봉인한 뒤 운영 기본값으로 실행했다. 작업2개 closed 알림 뒤 실행 프로세스 부재 확인: 완료7/작성실패1/도중중단1/미실행43(분모52). 종료 신호·직접 원인 UNKNOWN, 재시작·재시도0.
- 장부 대조: generation58/count60(무료 preflight2 포함). 확정 사용량 로컬추정184.296원 + 미확정 Terra 작성1건 최대예약365.760원 = 보수적 노출550.056원; 상한3000원 이내, 실청구 UNKNOWN. 중간 metrics/result는 run08까지라 완료·미확정 상태의 최종 근거로 쓰지 않는다.
- 채점: 완성7개 감독자7항목만 봉인(틀린부합/핵심사실오류/핵심누락0); 독립 저장점수0·전체 게이트 미완료. 부수 테스트 사실5개의 잘못된 gold 포인터만 UNSCORABLE 처리·원gold불변. 중단 확인의 과도한 metrics 출력으로 마지막2개 채점 전 회차 일부 노출을 한계로 기록했다. 실제/반례 연결표와 독립 결과는 미열람. 12장 독해자료는 총7개 완료라 구성불가, 응답0·사람독해 미시험.
- 복구 근거: `/Users/jeonggyuju/.codex/artifacts/launch-gate-20261111-live-sol/` 원자료와 `launch-gate-20261111-supervisor/{interruption-reconciliation.json,primary-score-seal-interrupted.json,pre-execution-seal.json}`. 중단 후757 runtime파일·HEAD/index·실행기·사전봉인7파일 불변 확인. 이번 후속은 문서3개/평가artifact만 기록, 제품편집·유료호출·Astra·추가작업생성·push·배포0.
- 남음: 닫힌 작업의 재개 의도 확인, 미확정 사용량 처리/실행 재개 정책, 독립채점 복구, 미실행43개와 정확한12장 독해자료. 완료나 출시 통과로 표시하지 않음.
- 읽기 전용 복구 대조: runtime 장부58 generation 중57건 정산/1건 미확정과 로컬 SQL 이벤트58예약/57정산/1미정산이 일치한다. `budget/snapshot.json`의52건 known은 run08 시점의 옛 snapshot이며 미확정 해소 근거가 아니다. 마지막 요청의 응답ID·HTTP결과·usage 영수증은 로그에 없다. 근거=`launch-gate-20261111-supervisor/recovery-read-only.json`; 추가 호출·DB변경·작업재시작0. 공급자 내부 완료/청구 여부는 여전히 UNKNOWN.
- 사용자 재개 확인: “계속 진행하려던 것” 응답으로 기존 Sol/high 구현·독립채점 작업에 재인계. 원래52계획 중 미시작43개(run10–52)만, 기존unknown365.760원 최대예약+신규비용을 합쳐3000원 상한 유지. run01–09 재실행·모델/코드/정답 변경 없음. 재개드라이버/회계addendum은 원본을 보존한 별도artifact로 동결하며 새unknown 발생 시 다시정지. 이전7개 primary부분봉인은 유지하고 신규채점도 연결표·독립결론 비공개로 이어간다.
- 재개 관측: `resume-dry-validation.json`의8검사/5파일구문·정확43선택·과거중복0·원본33파일보존 통과 뒤 새driver PID12262/child12280 실제live를확인했다. root blind watcher handle은 session50385. 복구metadata는 `resume-{current,metrics,result,seal,addendum}` 사용, 이전중간metrics/result불변. 독해평가용 SSR adapter는 실제 ReportTopSummary/CSS를쓰고 상세행만제외한다. 기능확인용별도자료에서 native Chrome 표표시/수동가림/60초자동가림과응답전환 확인, 실제HTML스크립트10개flow검사 통과. 실제12장선정/사람응답은아직0이며 기능확인을독해성공으로세지않음. 근거=`launch-gate-20261111-supervisor/{reader-functional-verification.json,reader-flow-checks.json}`.
- 재개 후 최종정지: run10–16만각1회, run16의기존탐색90초마감(90006ms)으로Luna usage미확정1추가→규칙대로전체정지. 전체완료12/실패3/과거중단1/미실행36, generation99/count101(preflight2포함), known입력721631/출력133199(reasoning105926포함). 확인사용량추정328.540+미확정최대예약402.336=보수적노출730.876원/상한3000,실청구UNKNOWN. 정상보고서없는40건은의미N/A. run04·15는작성cannot_write, run16은timeout. 재시도0·두번째자동재개0.
- 확보분 채점완료: primary12개봉인 `f212beee…31db7c`, secondary12개봉인 `93d52dc0…20f4` 뒤unblind. 틀린부합0/핵심사실오류0/선택색인의기능가용조건핵심누락1, 두채점자12/12같은판정·중재필요0. 원점수/원gold불변. 12개평균12.83/14(9–14), 모델가독성점수로사람독해성공주장안함. 두원본점수/근거·합성기능확인과실제자료구분보존. 근거=`launch-gate-20261111-supervisor/{assessment.md,terminal-assessment.json,unblinding.json}`.
- 미완료/다음: 완료12개중11개180초이내·중앙103.48초/P90 167.55초. 남은36개전부성공해도최대48/52=92.3%라기준50/52미달유지. 독해후보는첫회차실제9/반례1, 필요한반례3장부족. 미실행36·정식12장·사람응답은미완료이며정지후추가유료0. 새unknown처리와재개방침이외부결정으로남는다. 감독자최종원본고정검사통과; worker최종감사14/14(757runtime/33원본/과거116entry), 문서3개외제품편집/추가commit/push/deploy0.

- 잔여36회 계속 진행 결정: 원래52회 승인·사용자의 명시 계속 진행 의사 안에서 run17–52만각1회 수행하도록 기존 Sol/high 두 작업에 인계. 이전16상태·12점수/index/봉인불변, known328.540원+unknown최대402.336원 이월·상한3000·재시도0. 사후 실행 규칙 변경은 기존90초 locate/transport 마감만 실패/unknown최대예약으로 다음사례진행, 그외unknown·접근/할당량/예산/무결성/개인정보는정지. 제품/프롬프트/입력/정답/마감변경0, 별도resume2 runner/정책/봉인·phase2 index 사용. 감독자가 앞선봉인후독립결과와일부미실행조건연결을보았으므로후속primary의조건블라인드한계를명시; 독립critical채점에는map/primary미제공. 완료율미달유지·정식12장/사람응답미완료. 근거=launch-gate-20261111-supervisor/continuation36-decision.json.

- 잔여14 계속 진행: resume2는run17–38각1회, 전체30완료/7실패/1과거중단/14미시작. run26은90초예외1회,run38은기존provider_timeout60000 locate/transport(60003ms)로정지. 확인749.758+unknown4최대475.488=노출1225.246원/3000,실청구UNKNOWN. 복구16/16·최종감사17/17,757runtime/72원본/HEAD/index보존. 30primary별도봉인9d040d79…db75e,신규secondary미열람. 원래52승인범위에서run39–52만기존두Sol/high작업에인계;두번째사후규칙확장은동일locate/transport의기존60초provider마감도최대예약/실패보존하에다음미실행진행,다른global-stop유지. 별도resume3/phase3 index,기존30불변;재시도·제품튜닝0. source helper의PR base와diff merge base혼동도공개고정두SHA의GitHub compare증명으로만허용하도록수정(실제인용1+가드8검사·구문통과),제품/원gold/점수불변. 근거=launch-gate-20261111-supervisor/{continuation14-decision.json,citation-helper-merge-base-fix.json}.

- 최종52처리·자료준비 완료(2026-11-12): run39–52각1회, 전체43정상/8실패/1과거중단/0미실행·재시도0.301generation/303count(preflight2포함), 확인1061.662+unknown4최대475.488=노출1537.150원/3000,실청구UNKNOWN. 마지막회귀19/19·최종감사16/16·runtime757/원본180/과거SQL220/HEAD/index보존.43primary봉인2a2f1733…f6ed91·43secondary봉인3cef74ea…f7078d후대조:틀린부합0/핵심사실오류0,핵심누락합의1/판단차이1(사용자판정대기),범주42/43일치;원점수불변.완성률43/52=82.7%로50/52미달.반례11/12수락·불일치4/확인필요7·오부합0.정상36개180초이내·P50 120.666/P90 195.575/최대287.716초.첫회차사전순서실제8+반례4의실제상단표12장/비공개정답봉인,실제HTML10/10흐름검사·Chrome시작화면확인·응답0/독해미시험.남음은사용자독해와판단차이1건이며제품후속작업시작안함.최종근거=launch-gate-20261111-supervisor/{final-assessment.md,final-assessment.json,READER-PACK-SEALED.json};초기중단기록과구분.

### 2026-11-12 — 사용자 독해 방식 변경: 표 보며90초 작성
- 요청/범위: 가린 뒤 답하는60초 방식에 암기 부담이 있어, 같은12장 표를 보며 읽기+답 작성을90초 안에 하도록 평가 화면만 별도 제작. 원60초 HTML/키/봉인·표본·제품·기존43개 점수 보존.
- 동작: 데스크톱은 표와 입력란을 나란히, 작은 화면은 같은 페이지에서 오가며 작성. 수동종료/90초에 마지막 제한시간 내 답을 저장·입력잠금; 빈칸은미완료, 늦은입력제외. 정답률과 작성완료율을 분리하고 이전 평가 노출 표시를 남긴다.
- 검증: 실제 새 HTML 스크립트의 시간·부분답·늦은입력·12단계/다운로드 등12/12 통과. 이전 봉인파일/제품CSS hash 모두일치. 새 모델호출·평가재실행·제품편집·커밋·배포0. 근거=`/Users/jeonggyuju/.codex/artifacts/launch-gate-20261111-supervisor/reader-visible-90s-protocol.json`, `reading-evaluation-visible-90s.html`, `reader-visible-90s-flow-checks.json`. 새 조건 결과는 원60초 가림 평가의 합격으로 소급하지 않음. 실제 사용자 응답·정확도는 대기.

### 2026-11-12 — 외부 연구 검증 후속 대조·평가 해석 정정
- 요청/범위: 전달받은 연구 내용을 원52상태·43보고서·원gold와 대조하고 현재 결과 문서만 정정. 제품 표시 수정·재시도는 범위 선택 대기, 기존90초 독해 자극/정답 보존.
- 결과: 크기별 자연PR 미완성0/16·5/16·3/8, 완성13쌍 중 판정 종류 변화4쌍, 대형 미완성3/전체확인필요4/부합행1 재현. 반례 상단충돌 미표시4회 확인. ‘상세에서도 요청 누락1회’는 전체HTML·상세복사에서 재현 못함; 출처메모9회·목적/변경 직접표시2회로 보존 범위를 구분. C14는 사전 중대 구현사실 누락으로 후속감독자 판단2건에 포함하되 원 합의1/불일치1·점수·봉인은 불변.
- 검증/근거: 오프라인14/14; runtime 추적721파일·원평가103파일(점수86개 포함)·원보고서43개·HEAD/index 불변. `launch-gate-20261111-supervisor/audit-followup-20261112.{cjs,json}`, 정정 전 문서도 별도 보존. 새 모델/API/네트워크·제품편집·커밋·배포0. 독해 응답은 이번 작업에 제공되지 않았고90초 방식 유지.
- 남음: 사용자의 제품 수정 범위 선택과90초 독해 응답. 원평가 완성률82.7%·출시미달·비용1537.150원 보수노출/3000원(실청구UNKNOWN)은 불변.

### 2026-11-12 — 상단 표의 판정 관련 메모 표시
- 승인/범위: 사용자가 ‘상단 표의 판정 이유 표시부터 수정’을 선택. 표시 projection·표 renderer·관련 합성 테스트만 수정. 생성·프롬프트·저장 JSON 계약·재시도·대형PR 정책·기존 독해 자료는 유지.
- 구현: 표시 판정이 확인 필요/불일치인 행 아래에 기존 sourceNotes와 unconfirmed(미충족 추가 요구 포함)를 원문 전체로 표시한다. 새 판정 이유를 추론하지 않는다. 텍스트/Markdown main 복사에도 같은 문구를 넣고 작성자 인용·코드 근거는 기존 상세에 보존한다. 기존 CSS를 재사용해 두 독해 봉인의 CSS도 불변이다.
- 검증: 관련5파일69/69(신규4검사, KO/EN·reader/legacy·부가요구로 인한unknown·전체문장·escaping·참조/입력보존), typecheck·diffcheck 통과. 실제 Chrome 합성 SSR에서390px/1280px 메모가 상세 닫힘 상태에 표시되고 가로넘침 없음. 시각 검사는 사람 독해나 모델 정확도 평가가 아니다.
- 상태/근거: 제품3파일 worktree 변경, 커밋/배포/추가 모델호출0. `/Users/jeonggyuju/.codex/artifacts/purpose-verdict-notes-20261112-root/`에 시작 hash·테스트JSON·합성preview·변경diff·최종보존 검사 기록. 기존43보고서는 동결baseline 결과이며 이번 표시 수정의 정확도·완성률 개선 근거로 소급하지 않는다. 사용자90초 독해 응답은 아직 대기.

### 2026-11-13 — 판정 메모 다듬기·별도 커밋·새 화면90초 독해 준비
- 승인/범위: 사용자의 ‘해당 내용으로 진행’에 따라 저장 사유 위치 분류, 모바일 글자/여백·상세 중복 개선, 이번 표시 변경의 로컬 커밋과 같은12장의 새 화면 평가 봉인. 재시도·대형PR 제한·생성/프롬프트/저장계약 변경은 제외했다.
- 분류: 확인 필요/불일치35행 중 전용 sourceNotes/unconfirmed가 있는12행, 없는23행. 후자23행의 관련 문구는 독자용 참고11·변경4·원래 분석8에 남아 있었다. 저장 문구의 위치에 대한 감독자 주석이며 새 의미 채점이나 작성 단계의 원인 입증이 아니다. 임의 문구를 상단 사유로 추출하지 않았다.
- 구현/고정: 표 아래 메모를 본문과 같은14px(모바일)/15px(데스크톱)로 맞추고 여백을 추가했다. 상세에서는 메모 원문 대신 해당 상단 메모 링크와 기존 작성자/코드 provenance를 남긴다. 전체 복사도 중복을 줄이되 상세만 복사는 자립성을 유지한다. 제품/테스트/CSS4파일만 `a9e680afec765fb1dc38cad92346317eef120de1`로 커밋, 기존 관련 없는 dirty문서/평가자료는 stage하지 않았다.
- 검증: 최종 전체4698통과·0실패·105skip, typecheck·diffcheck 통과. 첫 전체 실행의 실패1은 중복 제거 전 상세문장을 기대한 테스트였으며 새 계약에 맞춘 뒤 전체 재확인했다. KO/EN·상세 열림/닫힘 합성4상태의390/1280폭에서 글자/중복/여백/앵커/가로넘침 확인. 새90초 HTML 기능12/12, 원래12장 순서·주행 내용·정답·43원보고서·기존111평가파일 보존.
- 자료/남음: `/Users/jeonggyuju/.codex/artifacts/reader-refresh-20261113/reading-evaluation-visible-90s.html`, `reader-protocol.json`, `READER-DISPLAY-V2-SEALED.json`, `final-checks.json`. 분석baseline은 `afd9e320`, 화면baseline은 새 커밋으로 분리한다. 기존CSS 원본은 같은 경로의 `previous-reader-css/`에 hash일치 보관하며 liveCSS는 의도적으로 달라졌다. 시작안내만 확인·사람응답0, 출시완성률43/52 미달 유지. 새 모델/유료호출·재채점·Astra·push·배포0. 남은 일은 사용자 독해 응답이며 승인 범위의 구현/준비는 완료했다.

### 2026-11-13 — Pro 연구 전달용 최근 결과 커밋 준비
- 요청/범위: 사용자가 메모4행 미리보기를 확인했다고 보고한 뒤, 최근 기록의 커밋·GitHub 검토 구간·다음 설계/검증을 요청할 핵심 프롬프트를 요청했다. 공식90초 답안·독해 성공으로 집계하지 않는다.
- 결과: 최신 요약을11/13 상태로 갱신하고 `docs/pro-review-handoff.md`에 baseline/화면 커밋 구분, 코드 지도, 최대3개 후보 중 다음 한 구현과 새 평가 설계를 요청하는 프롬프트를 작성했다. `docs/verification/2026-11-13-pro-handoff/aggregate-evidence.json`은 원평가·후속 감사·표시검증의 집계와 원파일hash만 담는다. 개별PR·gold·채점·독해 정답·전체 과거 사례목록은 전달묶음에서 제외한다.
- 검증/경계: 원 집계와 수치·합계·출처hash, 상대문서 링크, 표시 커밋 대비 제품 변경0·원평가111파일 보존 등15/15검사 통과. 기존전체4698통과/105skip·타입검사 기록은 화면 커밋의 근거로 인용하며 문서 변경으로 전체suite를 반복하지 않는다. 현재 UI커밋은GitHub API에서 찾을 수 없어 로컬과 원격 반영을 구분했다. 제품모델/유료실행·Astra·Pro로 실제 전송·push·배포는 하지 않는다.
- 복구 위치: `/Users/jeonggyuju/.codex/artifacts/pro-handoff-20261113/`. 문서와 집계만 별도 로컬 커밋하고, 첨부용 고정파일/manifest를 제공한다. 재시도·대형PR 제한·의미계약 변경은 연구 응답 후 결정할 사항이다.

### 2026-11-13 — Pro 후속: 기존 실패 분류까지만 완료
- 승인/범위: 사용자가 ‘추천대로 진행하되 불필요한 범위 확대 금지’를 지시. 기존 실패8건 재분류·중단1건 별도 보존·복구 후보 수 확정까지만 수행했다. 제품/계측/재시도 구현이나 새 유료 실행은 범위 밖이다.
- 결과: 작성 거부2(write/cannot_write), 분석 언어 검사2(assess; 작성 호출0), 목적 spec 검증1(purpose), 탐색 timeout3(locate;90초2/60초1). 제안된 작성 단계1회 복구 후보0이므로 구현하지 않는다. cannot_write 하위 사유·언어 실패 필드/문자 체계·spec 세부 분기·예외 당시 정확한 잔여 마감은 미보존이라 UNKNOWN. 원 응답/검증 입력도 없어 로컬 replay했다고 주장하지 않음.
- 검증: 최종 상태·실패별 원결과·ledger·로컬 SQL snapshot 대조48/48. usage확정 실패5건의known정산 일치, timeout3건unknown/중단1건pending·최대예약475.488원/원52분모·43완성 보존. 원자료13파일·원평가111파일·제품·HEAD/index 보존. 제품 수정0이라 전체suite/typecheck 반복0, 모델/유료/네트워크/replay/커밋/push0.
- 근거/종료: `/Users/jeonggyuju/.codex/artifacts/failure-classification-20261113/{report.md,classification.json,classify.cjs}`. 최신 요약에 결론 추가, GitHub 전달 자료와 원점수는 수정하지 않았다. 이번8건의 후보 제외를 작성 재시도의 일반 무효로 확대하지 않는다. 분석 언어 검사/탐색 지연의 추가 진단이나 수정은 별도 범위 결정이며 자동 착수하지 않는다.


## 2026-11-13 — 분석·탐색 실패 경계 로컬 조사

- 요청/허용 범위: 실패 메타데이터와 직접 관련 purpose 모듈 조사, 재현된 일반 결함의 최소 수정. 원 평가 재호출·유료 호출·판정/언어 정책·마감/한도 변경 없이 수행.
- VERIFIED: 응답 크기 초과 또는 이미 취소된 요청에서 스트림 정리 Promise가 끝나지 않으면 기존 오류 반환도 대기하는 결함 1개를 합성 스트림으로 재현. `purpose-provider.ts`의 정리 요청을 비동기 대기하지 않도록 수정하고 직접 회귀 3개 추가.
- 검증: 수정 전 회귀 3개 중 2개 실패·1개 통과. 수정 후 직접 소비자와 언어/출처/개인정보/취소/마감 관련 14개 파일 348개 통과, `tsc --noEmit --incremental false` 통과. 외부 네트워크 차단 상태에서 실행; 전체 스위트는 미실행.
- 과거 근거/한계: 지정 6개 기록 중 탐색 2건은 90초 공유 마감, 1건은 60초 호출 마감으로 중단됨. 언어 거부 2건과 목적 규격 거부 1건의 세부 원인은 보존 메타데이터로 확정할 수 없음(UNCLEAR). 현재 정리 대기 결함과 과거 실패의 인과·모델 정확도·완성률 개선은 주장하지 않음.
- 근거: `/Users/jeonggyuju/.codex/artifacts/astra-failure-investigation-20261113/findings.json` 및 같은 디렉터리의 전후 검사·불변성 기록. 남은 작업 없음; 과거 원 응답/검증 입력 부재는 UNKNOWN으로 종료.

### 2026-11-13 — 스트림 수정 로컬 고정·최소 닫힌 실패 진단
- VERIFIED: 기존 검증 patch와 동일한 `purpose-provider.ts`·`purpose-provider-body.test.ts` 두 파일만 `4bae6c9373e6ef472ca20cdbf93d1b923cd01c4b`로 로컬 커밋. 시작 HEAD `659a937c`·빈 index 확인, 기존 348검사/typecheck 기록의 동일 bytes이므로 커밋용 재검사 없음.
- 구현/worktree: `purpose-language.ts`·`purpose-spec.ts`·`purpose-failure.ts`와 직접 테스트, `purpose-reader-writing.ts`의 기존 cannot-write 사유 연결만 보강. 원문 없이 필드8범주·문자체계7범주, spec_invalid의 실제5분기, 기존 작성거부2사유를 WeakMap에 보존한다. 원 Error/cause·언어 허용/거부·출처/중복 오류·stage/phase/usage/timeout·보고서 저장 계약은 유지하며 진단 보강은 미커밋이다.
- 검증: 관련12파일269개 검사에서 최초268통과/신규테스트 기대오류1개. 기존 legacy/explore 미처리 출처 차이에 맞춰 테스트를 바로잡은 후 spec6/6, 최종 직접4파일78/78(신규17검사 포함). 타입 좁히기 오류도 기존 SHA 조건문 형태로 수정해 최종 `tsc --noEmit --incremental false`·`git diff --check` 통과. 자체 diff 검토 완료; 닫힌 값 필터·반환 복사 경계·민감 canary 비노출·합성 모의 요청1회 확인. 전체suite는 진단 한정 변경이라 미실행.
- 보존/한계: 기존 dirty/untracked72파일을 SHA256으로 대조한 뒤 이 로그만 추가했고 기존 문서/평가 자료·빈 index를 보존했다. 과거 원응답/검증 입력 부재로 역사적 세부 원인과 완성률 개선은 여전히 UNKNOWN. 새 모델/유료 평가·재시도·push·배포0. 승인 범위 완료, 남은 구현 blocker 없음.

## 2026-11-13 닫힌 진단·계약 경계와 새 자연 PR 4회
- 요청/범위: 기존 닫힌 진단 8파일과 직접 계약·실제 요청 로그 테스트만 고정하고, 새 자연 PR 소1·중2·대1 각1회 관찰. 과거1537.150원 보수노출을 유지한 총3000원 상한, push/deploy 없음.
- 로컬 상태: 합성32/33에서33만 proposal_shape 재현 후 서버 파생 부모의 legacy 재검사를 분리. 동일두입력 참조보존 통과, 실제 POST 실패 로그3종·민감 canary 비노출 포함 관련218/218·typecheck·diffcheck 통과.
- 결과/남음: 커밋586e74c0(제품·직접테스트9파일). 고정 자연PR4개 각1회=완료3·실패1·미시작0, 첫시도완료, 총316.795초·생성24/count24+사전2. Click3920은 assess/projection/purpose_summary_invalid, summaryFailure=limitation_enum; 다른 새 세부필드 UNKNOWN. 추가수정/재호출0. 신규확정usage추정60.526원·미확정예약0, 과거예약475.488원 유지한 합산1597.676/3000원, 실제청구UNKNOWN. 보호12·수정후취소2·SQL7·최종대조15 통과, 과거52자료 보존·재호출0. 패키지 남은 작업 없음; 대형 보고서 실패는 다음 작업 근거로 보존. 근거=/Users/jeonggyuju/.codex/artifacts/purpose-diagnostic-pilot-20261113-sol/result.md.

### 2026-11-13 — A 계약 수정·B 검증 실패 1회 재요청 완료
- 승인/범위: 사용자가 권장 순서 A→B 구현과 Sol/high 이상·Fast 하위 작업을 승인했다. 기존 Sol 6.1/high/Fast 구현과 Astra/max/Fast 경계 연구·최종 검토 1회로 진행. 제품6파일·직접 테스트3파일만 변경하고 이 복구 기록을 추가했다. C 탐색 마감 처리·cannot-write 집계·모델/프롬프트/화면 정책은 제외했다.
- A VERIFIED: `purpose-summary.ts`에 실제 방출되는 `localization_metadata_budget`을 추가하고 실제 수집→limited 요약→서명 저장 경로를 검증했다. 현재 생산 경로6모듈의 한계 코드 방출과 저장 검증기의 정합 검사도 추가했다(새 모듈·임의 동적 문자열·새 방출 문법까지 추적하지는 않음). `purpose-assessment.ts`의 파생 부모 참조33개 재검증은 절에서 다시 도출한 전체 hash로 확인해, 첫 컴파일만 고쳤던 기존 누락을 완결했다. legacy/절별32개 한도·위조 참조 거부는 유지했다.
- B VERIFIED: purpose·assess별 추가1회, legacy assess 배치 전체 추가1회. 실제 사용량과 앱 정산 증거가 있는 Luna OpenAI의 언어 오류, purpose expectedObservable·v2 assess purpose의 문자열 길이 오류만 허용한다. 원 입력·실제 payload·모델·기존300초/9회·독립 예약/정산·최초 실패 기록을 유지하고, 출처/인용/조건 참조 오류·작성 거부·timeout·usage 미확정·증거 없는 provider는 재요청하지 않는다. 기존 서비스 예약액은 비용 최대값이라는 보장이 아니다.
- 검토/보완: Astra P2 두 건(성공 후 wrapper 예외를 hash TypeError가 덮음, request clone이 payload 검사를 끊음)을 수정했다. 원 예외 identity·타이머 정리와 비동기 호출 문맥의 전송 전 검사, 정상 clone·staged 경로·동시 호출 격리를 직접 회귀로 확인했다. 추가 리뷰 체인은 만들지 않았다.
- 최종 검증: 구현자 최종 관련8파일236/236·typecheck·diffcheck 통과 원출력 대조. 감독자 전체 suite 1회 `pnpm test --reporter=dot`: 318파일/4769검사 통과·실패0·105skip(43.26초), 최종 diffcheck 통과. 로그 `/private/tmp/agentproof-contract-retry-full-suite-20261113.AvhVOB`; 연구/리뷰 `/Users/jeonggyuju/.codex/artifacts/purpose-contract-retry-20261113/{B-boundary.md,B-review.md}`.
- 상태/한계: A+B 승인 범위 완료·blocker 없음·미커밋, HEAD `586e74c0`·빈 index 유지. 새 유료 평가/원52회 재호출/commit/push/deploy0. 기존43/52와 새 관찰3/4를 수정 후 성능으로 소급하지 않으며 실제 복구율·소스 정확도·출시 합격 개선은 UNKNOWN이다. 유료 재측정과 C는 이번 작업에서 시작하지 않았다.


### 2026-11-14 — 수정본 실제8입력 평가 완료
- 요청/범위: 사용자 ‘실제로 돌려서 평가’에 따라 기존 Sol6.1/high/Fast 작업으로 회귀4+새PR4를 생성 전 고정해 각각1회 실행. 기존 누적1597.676원·unknown최대475.488원을 이월한 총3000원 한도, B 내부1회 외 수동 재실행0·원52회 재호출0. 제품/모델/프롬프트/판정/C 변경0.
- VERIFIED 결과:8/8완료=첫시도7+assess 언어 복구1, 실패/미시도0. 재요청의 실제wire·설정·제품로그hash가 동일하고 첫탈락1.094원/추가1.254원을 독립정산했다. 이전Click3920 limitation_enum 실패는 limited 보고서로 반환. 신규대형은2행모두unknown·전체unclear로 남아 의미판정 성공과 구분한다.
- 직접대조:45generation·45count+무료2, 모든usage/SQL정산확정·8scope종료. 신규추정137.921원·신규unknown0, 누적노출1735.597/3000원·잔여1264.403원·실청구UNKNOWN. 각46.678–149.067초, 배치713.616초. 감독자 별도정수비용/합계·중복없는call ID·보고서hash·과거장부·881런타임/27동결파일 일치 확인. 하네스14/SQL7/최종불변20 통과 근거 대조; 제품suite/typecheck 반복0.
- 품질/한계:모델 주석으로30참조 중15범위만대조, 사람gold/정확도율/출시합격 아님. 신규대형유보·사전HEAD주석오류1·보조HTTP미측정4건을 공개했고 초기감사·체크리스트는 보존했다. 감독자4보고서 표시대조에서 원문activate와상단비활성화가 함께남는범위도E56에별도기록. purpose/shape 복구는 미관찰. 실행 중 제품/docs/Git변경0, 종료후감독자가history/work-log만갱신. 추가호출·구현·commit/push/deploy0, 승인된8입력평가blocker없음.
- 근거:`/Users/jeonggyuju/.codex/artifacts/purpose-contract-retry-pilot-20261113-sol/{result.md,final-audit.json,quality-findings.json,ledger.json,reports/}`. 다음 실험/수정은 자동으로 시작하지 않는다.


### 2026-11-14 — Astra 대형PR 두unknown 원인 조사
- 요청/범위: 사용자명시Astra승인으로기존max/Fast작업이fresh-04의수집→전송→판단경계를조사하고일반결함재현시만최소수정. source-fit/범위/모델/프롬프트·한도변경과유료호출은제외했다.
- 결과: 설정해석·trace연결파일이노출됐으나읽지않은채locate2회/원문4범위후종료한공백확인. 선택evidence4개전송유실은재현되지않았고제품/테스트수정0. 원request/rawreply부재로정확한stopReason·모델판단원인은UNKNOWN이며두행supports를요구하지않는다.
- 검증: Astra보고기존입력경계2파일13PASS·diffcheckPASS. 감독자5호출·4evidence7196B·핵심unread상태·정상선택break경로및당시purpose런타임23파일hash직접대조. 제품재실행/유료generation/count·fullsuite/typecheck·Git조작0,기존A+B보존. 결과=`/Users/jeonggyuju/.codex/artifacts/astra-large-unknown-20261114/result.md`·상세이력E57.
- 남음: 일반코드결함은확인못함. 기존예산안의수집선택/종료정책변경또는변경목록밖timeline소비처읽기허용에대한제품방향결정이필요하다. 추가구현/평가를자동시작하지않았다.

### 2026-11-14 — 탐색 종료 안내 보강 완료
- 요청/범위: 사용자 승인 Astra 설계→Sol 구현으로 `purpose-provider.ts`의 explore_final_v1/locate prefix와 직접 테스트2파일만 변경. 기존 A+B·Protocol 이하·다른 프롬프트·changed-only/호출/읽기/마감/비용·권한/정산/취소 보호 보존, 서버의 의미적 종료 강제는 추가하지 않았다.
- 동작: 중요한 미확인 질문을 구체적인 허용 구간으로 확인할 여유가 있으면 후속 읽기 안내, 충분하면 조기 선택. 읽을 대상 부재와 한도 차단을 unresolved/budget으로 구분하며 판정을 좋게 바꾸거나 모든 파일을 읽도록 요구하지 않는다.
- 검증: 감독자 제품·테스트 diff 및 원출력 확인. 최종 지정5파일208/208·typecheck·diffcheck 통과. 조기 선택2회/후속 읽기3회, 양쪽 blob2회·공유/누적 evidence 보존과 기존 중복 구간 회귀 확인. 보완은 테스트1파일만 변경된1288파일 해시 검사로 확인했다. 전체 suite 반복0.
- 상태/한계: 승인 범위 완료·blocker 없음. 사용자 후속 요청으로 이번 지시문·직접 테스트2파일과 이 항목만 별도 로컬 커밋하며 기존 A+B와 다른 미커밋 자료는 보존한다. 208검사는 A+B가 포함된 현재 worktree에서 수행했다. 새 유료 호출/재평가/push/deploy0. 실제 모델의 공백 발견·유보 감소·품질·비용 효과는 UNKNOWN이며 E56의8/8을 이번 변경 성능으로 쓰지 않는다. 설계 근거=`/Users/jeonggyuju/.codex/artifacts/astra-large-unknown-20261114/termination-design.md`; 상세 이력 E58. 추가 실험은 시작하지 않았다.

### 2026-11-14 — 최신 실제8건 사용자 평가 페이지 제공
- 요청/범위: 코드 diff 대신 사용자가 볼 평가 페이지를 요청해 E56의 최신 실제8개 저장 보고서를 현재 제품 상단 표로 렌더했다. 기존12장 평가와 원보고서·제품은 보존했으며 새 생성/유료 호출0. 자료가 탐색 지시문 수정 전 결과라는 점을 시작 화면과 응답 JSON에 표시했다.
- 제공: `/Users/jeonggyuju/.codex/artifacts/reader-latest-8-20261114/reading-evaluation.html`, localhost `http://127.0.0.1:8768/reading-evaluation.html`. 표를 계속 보며 장당90초 안에 변경 요약·각 행 판정을 입력하고 마지막에 응답JSON을 내려받는다. 정답/자동 채점 없이8개9행, 원래12장과 별도 조건이다.
- 검증/상태: 재사용한 실제HTML 스크립트의 시간·부분답·늦은입력·8장 전환·다운로드·비공개 정답 비포함 검사12/12 통과. native Chrome 새 탭의 제목·1/8·시작 전·버튼과 버전 안내를 직접 확인했다. 사용자 타이머는 시작하지 않았고 실제 응답0·독해 성과 미측정. 제품/Git 변경0, 이 작업 기록만 추가했다.
- 모바일 후속 요청: 서로 다른 네트워크에서도 읽도록 평가 HTML 한 파일만 임시 HTTPS 공유했다. 루트·카드JSON·설정 경로404, 답변 업로드 없음. iPhone UA 외부 GET200·원HTML SHA256 일치·gzip 적용2.72초 확인. 주소와 연결 정보는 로컬 `reader-latest-8-20261114/mobile-share-check.json`에 보존하며 SSH/서버가 실행 중일 때만 유효하다. 제품/유료 호출/Git 변경0.

### 2026-11-14 — 최신8보고서 정확성 정적 대조 완료
- 사용자 요청에 따라 평가 페이지의8보고서9행을 원 요청·고정 리비전 source에 재대조했다. PR8개의title/body/head 동일, 인용30/30범위·27파일과 추가7파일 확인. 상단6부합/3유보는 판정 분포이고 정확도 점수가 아니다.
- 결과:5보고서의 검토 핵심 사실 일치, Click3917의 원문 활성화→최종 목적 비활성화 차이, pytest의 실제 changelog 미수집 유보, Vitest11612의 설정/연결 미수집과 printed/UI 질문 차이를 기록했다. 소스와 반대인 구현 설명은 이번 범위에서 발견하지 못했으나 독립gold/실행/반례 없이 전체정확도를 산출하지 않았다. 사용자 읽기 피드백도 정식 독해 점수로 세지 않는다.
- 제품/보고서/페이지/원점수·유료 호출·테스트·Git 변경0, 조사 범위 완료. 근거=`/Users/jeonggyuju/.codex/artifacts/latest-8-source-accuracy-20261114/audit.json`, 상세 E60. 수정은 자동 시작하지 않았다.
