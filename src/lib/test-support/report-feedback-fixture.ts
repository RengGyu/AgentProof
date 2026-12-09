import type { PurposeReview } from "../purpose-contract";
/** Synthetic saved review with one row per plain verdict. */
export function reportFeedbackReview(): PurposeReview {
  const id = (prefix: string, digit: string) => `${prefix}_${digit.repeat(24)}`, head = "a".repeat(40), base = "b".repeat(40), ref = id("pe", "1");
  return { version: 1, flow: "explore_final_v1", locale: "en", headSha: head, baseSha: base,
    clauses: ([["a", "supports"], ["b", "contradicts"], ["c", "unknown"]] as const).map(([digit, implementation]) => ({
      clauseId: id("pc", digit), goalId: id("pg", digit), purpose: `Purpose ${digit}`, implementation, conditions: [], exceptions: [],
      changeDescriptions: [{ text: `Change ${digit}.`, evidenceRefs: [ref] }], testDescriptions: [], evidenceRefs: [ref], counterEvidenceRefs: implementation === "contradicts" ? [ref] : []
    })),
    references: [{ id: ref, path: "src/a.ts", side: "head", revision: head, startLine: 1, endLine: 3 }]
  } as unknown as PurposeReview;
}
