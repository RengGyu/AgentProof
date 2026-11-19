# E73 prospective measurement protocol

Freeze the candidate code, Git index, ordered smoke and main inputs, and grading artifacts. Record expected provider identities, the prior exposure ledger, and the source comparison used for release review. The prespecified launch decision required the supervisor to report the comparison and verify that the user’s causal stop condition had not triggered. It did trigger, so E73 ended before smoke with zero paid slots. Any future paid run requires a new user decision. The experiment history records the terminal decision.

## Execution and stopping

Run the four frozen smoke slots, then the original ordered set of 50 main slots. Advance after the current slot reaches a terminal result. Keep one consecutive-failure counter across phases. A completion resets the counter, and the third consecutive failure stops the run. Record completed, failed, and unattempted slots.

Stop immediately for changes to frozen measurement code, index or inputs, or when the next mandatory reservation would exceed the cumulative 20,000 KRW cap. Include prior usage estimates and unresolved reservation holds. Keep provider identity mismatch as a distinct failed slot and exclude its output from acceptance. Product freshness unavailability and observed source or anchor change count as ordinary failed slots. Record the evidence for each stop and each failure. Disable automatic experiment repeats and model validation replay.

## Acceptance and grading

A pass requires at least 48 completed main reports out of 50 attempts, zero incorrect source-fit judgments in either direction and zero critical factual errors. Incorrect source fit covers support claimed without the applicable source and contradiction claimed against source that supports the stated requirement. A definite supported outcome left unknown is recorded separately as an undercall. An undercall alone does not count as a critical error. Major factual omissions and false claims remain separately eligible for the critical-error gate.

After all 50 main attempts, G1 and G2 independently blind-grade every completed main report using the frozen rubric, including a run that completes fewer than 48. Preserve their unmodified scores and flags. The supervisor checks disputed and material judgments against fixed author spans and source evidence. An early stop ends the run without blind grading.

## Product evidence

Check generated prose normalization before validation and stored report creation. For preservation qualifiers, inspect whether the cited previous and current source establish the same behavior and scope. For stated-intent conflict, inspect the cited PR and linked-issue spans, the obligations they express, and their execution scope. Issued references establish provenance. Semantic relevance and the correctness of the relation require source review. Record any failed source collection and any incomplete comparison separately from observed changes.

## Resumed authorization

A new user decision authorized a separate E73 run. The original E73 stop before smoke and its zero-call record remain historical. Freeze the resumed product, measurement code, Git index, inputs and grading artifacts before the first paid slot. Use the same four ordered smoke cases, the original 50 ordered main cases, E72 blind grading inputs and rubric, and the original stop, reservation and cumulative 20,000 KRW rules above. Count the prior estimates and unresolved holds in the cap. Keep the three-consecutive-failure rule across phases. A source change or unavailable freshness check remains an ordinary failed slot.

For the beta, require all of the following.

- At least 48 of the 50 main reports complete.
- The sum of wrong support and wrong contradiction is at most one across **all** completed main reports. Count wrong scoped judgments once and report the number of affected reports separately.
- There are zero independent critical factual errors. Count a separate false explanation or major omission when the source review establishes it independently of the wrong-fit label.
- Every positive row has valid source citations. Check the issued identity, revision, line range and substantive support for the row’s scoped claim. An unresolved check leaves this criterion unverified.

The formal goal uses the same rules with zero wrong support and wrong contradiction. Record supported outcomes left unknown as undercalls and exclude them from both wrong-fit thresholds. They do not excuse any separate critical false claim or material omission. After all 50 main attempts, grade every completed main report even below 48 completions. Two independent E72-rubric graders seal their first top-reading observations and their scores, then the supervisor reconciles flags and verifies the actual fixed sources. Preserve the original scores and flags. If the run ends before all 50 main attempts, retain terminal records without blind grades.

### Measurement and denominators

Report smoke and main separately and give the main rollup over all completed reports and their displayed purpose rows. Record row counts and the unknown-row fraction, as well as counts of distinct report-level undercalls. For recovery or limitation cohorts, use the existing localization, zero-source, time and writer categories and report observed unknown rows divided by observed displayed rows in each cohort. A denominator of zero gives an undefined rate.

For generated prose, count actual edge trims by purpose, assessment and writer stage, then count unique saved rows reached by verified field, member and row joins. Account separately for report-wide fields, context members, failed slots, unattached writer output and ambiguous joins. For prior-state preservation, record observed qualifier verdicts and applicable prior and head citations, including successful dual-side checks, one-sided gaps and other reasons. Count actual supports-to-unknown changes distinct from rows already unknown, intent-limited, or blocked for multiple reasons. For PR and linked-issue conflict, separately count confirmed member/span pairs and actual fit changes. Size the denominator from uniquely joined saved rows for each rule, then count the union of touched rows without duplication across rules. Compare their stored and displayed judgments with blinded and fixed-source adjudication. Keep unresolved or unobserved data distinct from zero events. A row may enter more than one rule cohort. Keep B-1 and B-2 on hold.
