# E72 prospective measurement protocol

Freeze the candidate product and measurement code, Git index, ordered smoke and main inputs, and grading artifacts before the first slot. Record their identifiers and hashes, the expected provider identities, and prior exposure in the execution receipt. Use the four approved smoke slots, the original ordered set of 50 main cases, and the existing gold and rubric.

## Execution and stopping

1. Run the four smoke slots in order, then attempt the 50 main slots in order. Advance after the current slot reaches a terminal result. Mark each slot completed, failed or unattempted in the terminal record.
2. Count consecutive failed slots across the phase transition. Completion resets the count. Continue after the first and second consecutive failures. Stop at the third.
3. A change to frozen measurement code, the frozen Git index or frozen input triggers an immediate lab-integrity stop. Record the changed artifact and the evidence. Product freshness failures are failed slots under the normal consecutive-failure and budget rules. Record `github_source_unavailable` for unavailable source and `github_source_changed`, `github_head_changed` or `github_base_changed` for observed changes. A provider identity mismatch is a separately classified failed slot. Exclude its output from accepted completion and advance under the normal stop rules.
4. Stop when the next mandatory reservation would exceed the cumulative 15,000 KRW cap. Include prior confirmed usage estimates, prior unresolved reservation holds, and current exposure. Retain receipts for each issued call and outstanding hold. Preserve the exact stop category and observed cause. Record unknowns explicitly. Disable automatic experiment repeats and model validation replay.

A passing run requires at least 48 of the 50 main reports to complete, zero wrong-source fits, and zero critical factual errors. Immediately after all 50 main attempts, G1 and G2 independently blind-grade every completed main report under the frozen rubric, including when fewer than 48 completed. Keep the original grades and preserve disagreements for supervisor adjudication against the issued source and its cited locations. An early stop ends the run without blind grading.

## Product behavior under test

PR metadata and linked issue GETs allow one retry after an eligible timeout, including a body timeout or HTTP 408, or HTTP 5xx. Both attempts share the original eight-second stage and any earlier parent deadline. The first is limited to four seconds and the second uses the remaining time. Preserve the failure category, attempt counts, and HTTP status when observed.

The single active assessment asks for a verdict on every issued condition and exception in each selected member. Supporting verdicts must cite acquired evidence applicable to that member, including a current-head reference. A shared reference can support several members when it is applicable to each. Eligibility establishes citation provenance and coverage. Semantic relevance is model judgment and remains subject to grading. A writer-only language mismatch preserves the validated assessment in a limited report with the language reason, subject to freshness and authorization checks.
