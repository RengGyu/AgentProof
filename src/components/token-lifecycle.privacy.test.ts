import { readFileSync } from "fs";
import { join } from "path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

describe("client token lifecycle privacy", () => {
  it("does not collect a client-supplied analysis token", () => {
    const source = readFileSync(join(root, "src/components/AnalyzeWorkspace.tsx"), "utf8");
    expect(source).not.toContain('id="githubToken"');
    expect(source).not.toContain('githubToken:');
  });

  it("does not collect a pasted GitHub write token for PR comments", () => {
    const source = readFileSync(join(root, "src/components/ReportView.tsx"), "utf8");
    expect(source).not.toContain("commentToken");
    expect(source).not.toContain("/api/github/comment");
  });
});
