# E70 prospective source-read measurement protocol

E70 measures completion and source-read timing after the GitHub retry change. The run uses the approved frozen cases, their order, gold, grading rubric, and acceptance thresholds. The execution record pins the code, input and grading artifacts, prior exposure, and authorized cap before any slot runs. The previous source-manifest deadline failure motivates the measurement. Its cause remains unknown.

## Slot order and stopping

1. Run the four smoke slots in order, then the 50 main slots in order. Advance only after the current slot reaches a terminal result. Attempt all 50 main slots unless an authorized stop condition fires.
2. Keep one consecutive-failure counter across smoke and main. Each failed slot increments it. A completed slot resets it. The phase transition leaves the counter as it stands. Record the first and second consecutive failures and continue. Stop at the third consecutive failure.
3. Stop immediately for an integrity failure or the authorized cap, including when the next mandatory reservation would exceed it. Preserve the exact stop category and trigger. A newly seen or nonconsecutive failure alone leaves the run in progress.
4. Record each slot as completed, failed, or unattempted. For a failure, record its type, stage, and observed cause. Use `unknown` when evidence does not establish a cause. Keep failed and unattempted slots visible in the terminal record. An automatic repeat of the experiment is disabled.

The fixed acceptance criteria are at least 48 of 50 completed main slots, zero wrong-source fits, and zero critical factual errors. The cumulative cap is 15,000 KRW, including prior known exposure and unresolved reservation holds. Immediately after all 50 main attempts, G1 and G2 independently blind-grade every completed main report under the frozen rubric and produce scores even if fewer than 48 completed. An early stop ends the run without blind grading.

## Call policy

The production options and the measurement use `validationReplay: 'disabled'`. Purpose, localization, final assessment, and writer requests use the existing models, prompts, seed policy, and call and budget limits.

The source reader may repeat a GitHub metadata or blob GET once after an observed transport or body timeout, HTTP 408, or HTTP 5xx. It uses the original 15s manifest or 8s repository read deadline. The first transport attempt is capped at 7.5s for metadata and 4s for a blob, subject to the remaining stage time. The second uses the remaining stage time. An expired or cancelled parent, a revoked grant or changed visibility, invalid source identity or contents, and all other transport errors or HTTP responses end that GET. The retry spends the existing read and byte allowances. Discarded body prefixes count towards those byte allowances. The repository still checks the returned source before exposing it as evidence.

## Timing evidence

The normal runtime emits `agentproof_source_timing` JSON lines with a version, sanitized request correlation, operation, attempt, outcome, HTTP status where available, and a closed reason where available. It records elapsed milliseconds for async transport and body waiting, local processing, authorization and validation checks, and the remainder. Failed attempts are recorded. Timing records omit response bodies, URLs, paths, revisions, and credentials.

Observed async wait includes event-loop scheduling and can overlap other work. Authorization checks can include their own remote work. The elapsed buckets are wall time, and summing nested or concurrent events can double count. The trace cannot isolate GitHub network time, event-loop delay, or process CPU time. A missing observation is unknown. The terminal record reports measured outcomes separately from this prospective protocol.
