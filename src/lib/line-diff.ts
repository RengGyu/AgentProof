/**
 * E97: a small line diff shared by the report-code server and its tests. Longest common subsequence over
 * whole lines after trimming the common head and tail; deterministic, no heuristics. Too large a middle
 * returns null so the caller can fall back to the plain excerpt instead of spending unbounded memory.
 */
export type DiffOp = { kind: "same" | "add" | "del"; text: string; oldNumber?: number; newNumber?: number };
export type DiffHunk = { lines: DiffOp[] };

export const DIFF_MAX_CELLS = 4_000_000;

export function diffLines(before: readonly string[], after: readonly string[], maxCells = DIFF_MAX_CELLS): DiffOp[] | null {
  let head = 0;
  while (head < before.length && head < after.length && before[head] === after[head]) head++;
  let tail = 0;
  while (tail < before.length - head && tail < after.length - head && before[before.length - 1 - tail] === after[after.length - 1 - tail]) tail++;
  const a = before.slice(head, before.length - tail), b = after.slice(head, after.length - tail);
  const n = a.length, m = b.length;
  if ((n + 1) * (m + 1) > maxCells) return null;
  // lcs[i][j]: common length of a[i..] and b[j..], flattened row-major.
  const width = m + 1, lcs = new Uint32Array((n + 1) * width);
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--)
    lcs[i * width + j] = a[i] === b[j] ? lcs[(i + 1) * width + j + 1] + 1 : Math.max(lcs[(i + 1) * width + j], lcs[i * width + j + 1]);
  const ops: DiffOp[] = [];
  for (let k = 0; k < head; k++) ops.push({ kind: "same", text: before[k], oldNumber: k + 1, newNumber: k + 1 });
  let i = 0, j = 0;
  while (i < n || j < m) {
    if (i < n && j < m && a[i] === b[j]) { ops.push({ kind: "same", text: a[i], oldNumber: head + i + 1, newNumber: head + j + 1 }); i++; j++; }
    // Removed lines come before added ones at the same place, as in a unified diff.
    else if (i < n && (j >= m || lcs[(i + 1) * width + j] >= lcs[i * width + j + 1])) { ops.push({ kind: "del", text: a[i], oldNumber: head + i + 1 }); i++; }
    else { ops.push({ kind: "add", text: b[j], newNumber: head + j + 1 }); j++; }
  }
  for (let k = 0; k < tail; k++) ops.push({ kind: "same", text: before[before.length - tail + k], oldNumber: before.length - tail + k + 1, newNumber: after.length - tail + k + 1 });
  return ops;
}

/** Changed lines with `context` unchanged lines around each change; nearby changes share one hunk. */
export function diffHunks(ops: readonly DiffOp[], context = 2): DiffHunk[] {
  const keep = new Array<boolean>(ops.length).fill(false);
  ops.forEach((op, index) => {
    if (op.kind === "same") return;
    for (let k = Math.max(0, index - context); k <= Math.min(ops.length - 1, index + context); k++) keep[k] = true;
  });
  const hunks: DiffHunk[] = [];
  let current: DiffOp[] | null = null;
  ops.forEach((op, index) => {
    if (!keep[index]) { current = null; return; }
    if (!current) { current = []; hunks.push({ lines: current }); }
    current.push(op);
  });
  return hunks;
}
