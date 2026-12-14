import { describe, expect, it } from "vitest";
import { diffHunks, diffLines } from "./line-diff";

const before = [
  "export function bodyDecision(route, request) {",
  "  const validator = route.content ? route.content[request.mediaType] : route.validateBody;",
  "  const error = validator ? validator(request.body) : null;",
  "  if (error && !route.attachValidation) return { status: 400, handlerReached: false };",
  "  return { status: 200, handlerReached: true, validationError: error ?? null };",
  "}"
];
const added = "  if (route.content && validator === undefined) return { status: 415, handlerReached: false };";
const after = [...before.slice(0, 2), added, ...before.slice(2)];

describe("line diff", () => {
  it("finds the one added line of the PR #49 decision with two lines of context", () => {
    const ops = diffLines(before, after)!;
    expect(ops.filter(op => op.kind !== "same")).toEqual([{ kind: "add", text: added, newNumber: 3 }]);
    const hunks = diffHunks(ops, 2);
    expect(hunks).toHaveLength(1);
    expect(hunks[0].lines.map(op => [op.kind, op.oldNumber, op.newNumber])).toEqual([
      ["same", 1, 1], ["same", 2, 2], ["add", undefined, 3], ["same", 3, 4], ["same", 4, 5]
    ]);
  });
  it("lists removed lines before added ones and numbers both sides", () => {
    const ops = diffLines(["a", "b", "c"], ["a", "x", "c"])!;
    expect(ops).toEqual([
      { kind: "same", text: "a", oldNumber: 1, newNumber: 1 }, { kind: "del", text: "b", oldNumber: 2 },
      { kind: "add", text: "x", newNumber: 2 }, { kind: "same", text: "c", oldNumber: 3, newNumber: 3 }
    ]);
  });
  it("handles empty sides and identical files", () => {
    expect(diffLines([], ["a"])).toEqual([{ kind: "add", text: "a", newNumber: 1 }]);
    expect(diffLines(["a"], [])).toEqual([{ kind: "del", text: "a", oldNumber: 1 }]);
    expect(diffHunks(diffLines(["a", "b"], ["a", "b"])!)).toEqual([]);
  });
  it("keeps a longest common subsequence: every kept line appears in both files in order", () => {
    const a = "the quick brown fox jumps over the lazy dog".split(" "), b = "the slow brown cat jumps under the lazy dog today".split(" ");
    const ops = diffLines(a, b)!;
    expect(ops.filter(op => op.kind !== "add").map(op => op.text)).toEqual(a);
    expect(ops.filter(op => op.kind !== "del").map(op => op.text)).toEqual(b);
    expect(ops.filter(op => op.kind === "same")).toHaveLength(6);
  });
  it("splits distant changes into separate hunks and merges near ones", () => {
    const a = Array.from({ length: 20 }, (_, i) => `l${i}`), b = [...a];
    b[2] = "X"; b[15] = "Y";
    expect(diffHunks(diffLines(a, b)!, 2)).toHaveLength(2);
    b[6] = "Z";
    expect(diffHunks(diffLines(a, b)!, 2)).toHaveLength(2);
  });
  it("refuses a middle too large for the cell budget instead of using unbounded memory", () => {
    expect(diffLines(["a", "b"], ["c", "d"], 4)).toBeNull();
    expect(diffLines(["same", "a"], ["same", "b"], 4)).not.toBeNull();
  });
});
