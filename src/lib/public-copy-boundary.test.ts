import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const publicCopyFiles = [
  ["README", "../../README.md"],
  ["app metadata", "../app/layout.tsx"],
  ["home page", "../app/page.tsx"],
  ["workspace surface", "../components/AnalyzeWorkspace.tsx"],
  ["tenant setup page", "../app/tenant/page.tsx"]
] as const;

function readPublicCopySources(): { label: string; source: string }[] {
  return publicCopyFiles.map(([label, path]) => ({
    label,
    source: readFileSync(new URL(path, import.meta.url), "utf8")
  }));
}

function matchingLineContexts(source: string, pattern: RegExp): string[] {
  const lines = source.split(/\r?\n/);
  const contexts: string[] = [];

  lines.forEach((line, index) => {
    if (!pattern.test(line)) return;

    contexts.push(
      lines
        .slice(Math.max(0, index - 5), Math.min(lines.length, index + 2))
        .join(" ")
        .replace(/\s+/g, " ")
        .trim()
    );
  });

  return contexts;
}

describe("public launch copy boundary", () => {
  it("does not use broad AI review phrasing on monitored public surfaces", () => {
    for (const { label, source } of readPublicCopySources()) {
      expect(source, label).not.toMatch(/\bAI code review(?:er|ers)?\b/i);
      expect(source, label).not.toMatch(/\bgeneric AI review\b/i);
      expect(source, label).not.toMatch(/\bautomated approval\b/i);
    }
  });

  it("mentions merge authority, bug finding, or security scope only as explicit limitations", () => {
    const sensitiveTerms = /auto[- ]merge|merge approval|merge authority|bug[- ]finding|bug finder|security scanner|security certification|generic code[- ]review/i;
    const limitationContext = /\b(do not|does not|not|never|no|without|cannot|off by default|separate opt-in|limitations?)\b/i;

    for (const { label, source } of readPublicCopySources()) {
      for (const context of matchingLineContexts(source, sensitiveTerms)) {
        expect(context, `${label}: ${context}`).toMatch(limitationContext);
      }
    }
  });
});
