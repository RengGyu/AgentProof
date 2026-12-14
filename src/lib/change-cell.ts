/**
 * E97: what the "Change" cell shows, derived only from the stored purpose review. Nothing here
 * rewrites stored text: every function returns slices of it, so joining them gives the input back.
 */
type Reference = { id: string; path: string; side: "head" | "base"; revision: string; startLine: number; endLine: number };
type Clause = { changeSummary?: { text: string } | null; readerRow?: { change: { text: string; evidenceRefs: string[] } } | null };

export type ChangeCellFile = { path: string; name: string; referenceIds: string[] };
export type ChangeCell = { label: string; files: ChangeCellFile[]; folder: string };

/** Files shown as chips before the rest are counted. */
export const CHANGE_CELL_CHIPS = 4;

const basename = (path: string) => path.slice(path.lastIndexOf("/") + 1);
const dirname = (path: string) => path.includes("/") ? path.slice(0, path.lastIndexOf("/") + 1) : "";

/** Deepest folder every path sits in, with its trailing slash; empty when they share none. */
export function sharedFolder(paths: readonly string[]): string {
  if (!paths.length) return "";
  let folder = dirname(paths[0]);
  for (const path of paths.slice(1)) while (folder && !path.startsWith(folder)) folder = dirname(folder.slice(0, -1));
  return folder;
}

/** A long folder keeps its first and last parts: "a/…/z/". The full folder stays available as a title. */
export function middleTruncateFolder(folder: string, max = 36): string {
  if (folder.length <= max) return folder;
  const parts = folder.slice(0, -1).split("/");
  if (parts.length < 3) return folder;
  return `${parts[0]}/…/${parts[parts.length - 1]}/`;
}

/**
 * The short stored label and the files the reader row cites, each path once in citation order.
 * Null keeps today's cell: a row without a reader row or without a stored change summary.
 */
export function changeCell(clause: Clause, references: readonly Reference[]): ChangeCell | null {
  const label = clause.changeSummary?.text?.trim();
  if (!clause.readerRow || !label) return null;
  const files: ChangeCellFile[] = [];
  for (const id of clause.readerRow.change.evidenceRefs) {
    for (const ref of references.filter(item => item.id === id)) {
      const file = files.find(item => item.path === ref.path);
      if (file) { if (!file.referenceIds.includes(ref.id)) file.referenceIds.push(ref.id); }
      else files.push({ path: ref.path, name: basename(ref.path), referenceIds: [ref.id] });
    }
  }
  return { label: clause.changeSummary!.text, files, folder: sharedFolder(files.map(file => file.path)) };
}

/**
 * Sentences of the stored change, unchanged and in order. A sentence ends at . ! ? followed by space when
 * the next part starts a sentence (capital, Hangul, digit, quote, bracket) or the stop closes a Korean
 * predicate ("…한다. after.js는"). Code spans, quotes and abbreviations never split.
 */
export function changeSentences(text: string): string[] {
  const out: string[] = [];
  let code = false, quote = false, start = 0;
  for (let i = 0; i < text.length - 1; i++) {
    const ch = text[i];
    if (ch === "`") code = !code; else if (ch === "\"") quote = !quote;
    if (code || quote || !/[.!?]/.test(ch) || !/\s/.test(text[i + 1])) continue;
    const before = text.slice(start, i);
    if (/(?:^|[\s(.])(?:[A-Za-z]|e\.g|i\.e|etc|vs|cf|approx|no)$/i.test(before)) continue;
    let next = i + 1;
    while (next < text.length && /\s/.test(text[next])) next++;
    if (next >= text.length) break;
    const korean = /\p{Script=Hangul}$/u.test(before);
    if (!korean && !/^[\p{Lu}\p{Script=Hangul}`"'(\d]/u.test(text.slice(next))) continue;
    out.push(text.slice(start, next));
    start = next;
  }
  out.push(text.slice(start));
  return out.filter(part => part.trim());
}

export type TextPart = { text: string; code: boolean };

const IDENTIFIER = /(?<![\w$./-])(?:--[A-Za-z][\w-]*|[A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*(?:\(\))?)/g;

/** Whether a word reads as code: snake_case, a.b, a call(), a --flag, camelCase, or a PascalCase name with two humps. */
export function isIdentifierToken(token: string): boolean {
  if (token.startsWith("--")) return token.length > 2;
  if (token.endsWith("()")) return true;
  if (token.length < 2) return false;
  if (token.includes("_") && /[A-Za-z0-9]/.test(token)) return true;
  if (token.includes(".")) return !token.split(".").every(part => part.length === 1);
  if (/^[a-z$]/.test(token)) return /[a-z][A-Z][a-z]/.test(token);
  return (token.match(/[a-z][A-Z]/g)?.length ?? 0) >= 2;
}

/**
 * Splits stored text into plain and code parts without changing a character. Code: the cited paths,
 * their file names and shared folder, backtick contents, and identifier-shaped words. Plain numbers and
 * ordinary words stay plain. Rendering escapes every part as text.
 */
export function markCodeTokens(text: string, literals: readonly string[] = []): TextPart[] {
  const spans: Array<[number, number]> = [];
  const free = (start: number, end: number) => spans.every(([s, e]) => end <= s || start >= e);
  const words = [...new Set(literals.filter(Boolean))].sort((a, b) => b.length - a.length);
  for (const word of words) {
    for (let at = text.indexOf(word); at >= 0; at = text.indexOf(word, at + 1)) {
      const end = at + word.length;
      if (/[\w$./-]/.test(text[at - 1] ?? "") || /[\w$/-]/.test(text[end] ?? "") || (text[end] === "." && /[\w$]/.test(text[end + 1] ?? ""))) continue;
      if (free(at, end)) spans.push([at, end]);
    }
  }
  for (const m of text.matchAll(/`([^`\n]+)`/g)) {
    const start = m.index + 1, end = start + m[1].length;
    if (free(start, end)) spans.push([start, end]);
  }
  for (const m of text.matchAll(IDENTIFIER)) {
    const start = m.index, end = start + m[0].length;
    if (isIdentifierToken(m[0]) && free(start, end) && !/[\w$]/.test(text[end] ?? "")) spans.push([start, end]);
  }
  spans.sort((a, b) => a[0] - b[0]);
  const parts: TextPart[] = [];
  let last = 0;
  for (const [start, end] of spans) {
    if (start > last) parts.push({ text: text.slice(last, start), code: false });
    parts.push({ text: text.slice(start, end), code: true });
    last = end;
  }
  if (last < text.length) parts.push({ text: text.slice(last), code: false });
  return parts;
}

/** Literal strings of a cell that always read as code: each cited path, its file name and the shared folder. */
export function changeCellLiterals(cell: ChangeCell): string[] {
  const folder = cell.folder ? [cell.folder, cell.folder.slice(0, -1)] : [];
  return [...cell.files.flatMap(file => [file.path, file.name]), ...folder];
}
