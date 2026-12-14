import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { changeCell, changeCellLiterals, changeSentences, isIdentifierToken, markCodeTokens, middleTruncateFolder, sharedFolder } from "./change-cell";

const pr49 = JSON.parse(readFileSync(join(__dirname, "__fixtures__/e97-change-cell/pr-49.json"), "utf8")).purposeReview;
const clause = pr49.clauses[0];
const joined = (text: string, literals: string[] = []) => markCodeTokens(text, literals).map(part => part.text).join("");
const codes = (text: string, literals: string[] = []) => markCodeTokens(text, literals).filter(part => part.code).map(part => part.text);

describe("change cell label and files", () => {
  it("takes the stored label and the cited files once each, in citation order, with their shared folder", () => {
    const cell = changeCell(clause, pr49.references)!;
    expect(cell.label).toBe("축소된 body-content-types 결정 픽스처 재게시");
    expect(cell.files.map(file => file.name)).toEqual(["SOURCE.md", "source.json", "after.js", "case.test.js", "UPSTREAM-LICENSE.txt", "before.js"]);
    expect(cell.folder).toBe("fixtures/real-cases/20261014-body-content-types/");
  });
  it("keeps today's cell without a stored label or without a reader row", () => {
    expect(changeCell({ ...clause, changeSummary: undefined }, pr49.references)).toBeNull();
    expect(changeCell({ ...clause, changeSummary: { text: "  " } }, pr49.references)).toBeNull();
    expect(changeCell({ ...clause, readerRow: undefined }, pr49.references)).toBeNull();
  });
  it("merges several locations of one file into one entry and ignores unknown ids", () => {
    const refs = [
      { id: "a", path: "src/x/one.ts", side: "head", revision: "h", startLine: 1, endLine: 2 },
      { id: "b", path: "src/x/one.ts", side: "base", revision: "b", startLine: 5, endLine: 6 },
      { id: "c", path: "src/y/two.ts", side: "head", revision: "h", startLine: 1, endLine: 1 }
    ] as const;
    const cell = changeCell({ changeSummary: { text: "L" }, readerRow: { change: { text: "t", evidenceRefs: ["a", "missing", "b", "c", "a"] } } }, refs)!;
    expect(cell.files).toEqual([{ path: "src/x/one.ts", name: "one.ts", referenceIds: ["a", "b"] }, { path: "src/y/two.ts", name: "two.ts", referenceIds: ["c"] }]);
    expect(cell.folder).toBe("src/");
  });
  it("finds the deepest shared folder and middle-truncates a long one", () => {
    expect(sharedFolder(["a/b/c.ts", "a/b/d/e.ts"])).toBe("a/b/");
    expect(sharedFolder(["a/b.ts", "c/d.ts"])).toBe("");
    expect(sharedFolder(["README.md"])).toBe("");
    expect(sharedFolder(["ab/c.ts", "abc/d.ts"])).toBe("");
    expect(middleTruncateFolder("fixtures/real-cases/20261014-body-content-types/")).toBe("fixtures/…/20261014-body-content-types/");
    expect(middleTruncateFolder("src/lib/")).toBe("src/lib/");
  });
});

describe("sentences", () => {
  it("splits the PR #49 change at the Korean sentence end without changing text", () => {
    const text = clause.readerRow.change.text;
    const parts = changeSentences(text);
    expect(parts).toHaveLength(2);
    expect(parts.join("")).toBe(text);
    expect(parts[1].startsWith("after.js는")).toBe(true);
  });
  it("does not split file names, abbreviations or code spans", () => {
    expect(changeSentences("Use e.g. foo here. Then `a. b` stays.")).toEqual(["Use e.g. foo here. ", "Then `a. b` stays."]);
    expect(changeSentences("Reads config.json and exits.")).toEqual(["Reads config.json and exits."]);
    expect(changeSentences("Adds x. and y")).toEqual(["Adds x. and y"]);
  });
});

describe("code token marking", () => {
  it("marks cited paths, names, folder and identifier-shaped words in the PR #49 text, never plain numbers", () => {
    const cell = changeCell(clause, pr49.references)!, text = clause.readerRow.change.text;
    const marked = codes(text, changeCellLiterals(cell));
    expect(marked).toEqual(["fixtures/real-cases/20261014-body-content-types/", "before.js", "after.js", "case.test.js", "SOURCE.md", "source.json", "UPSTREAM-LICENSE.txt", "after.js", "route.content", "handlerReached", "before.js", "handlerReached"]);
    expect(marked).not.toContain("415");
    expect(marked).not.toContain("200");
    expect(joined(text, changeCellLiterals(cell))).toBe(text);
  });
  it.each([
    ["snake_case", true], ["MAX_FILE_BYTES", true], ["os.Args", true], ["parse()", true], ["--dry-run", true], ["handlerReached", true],
    ["ReportTopSummary", true], ["GitHub", false], ["JavaScript", false], ["macOS", false], ["e.g", false], ["word", false], ["Word", false], ["_", false], ["--", false]
  ])("%s reads as code: %s", (token, expected) => expect(isIdentifierToken(token)).toBe(expected));
  it("leaves numbers, versions and ordinary words plain, and marks backtick contents", () => {
    expect(codes("Returns 415 for 2^64 and v1.2 in GitHub; see `x y`.")).toEqual(["x y"]);
    expect(codes("Calls run() then --force.")).toEqual(["run()", "--force"]);
  });
  it("does not mark a cited name inside a longer word or path (after.json is whole, as an a.b word)", () => {
    expect(codes("after.json and lib/after.js but after.js.", ["after.js"])).toEqual(["after.json", "after.js"]);
  });
  it("keeps markup as text: parts are returned verbatim for the renderer to escape", () => {
    const text = "<script>alert(1)</script> sets a_b";
    expect(joined(text)).toBe(text);
    expect(codes(text)).toEqual(["a_b"]);
  });
});
