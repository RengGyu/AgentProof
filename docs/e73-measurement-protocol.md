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
