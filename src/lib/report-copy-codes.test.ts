import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  REPORT_CODE_LABELS,
  REPORT_FIXED_COPY,
  REPORT_TEMPLATE_COPY,
  copySegmentsText,
  hasOriginalEnglish,
  localizeReportText,
  reportCopyCode,
  type CopySource,
  type FixedCopy,
  type TemplateCopy
} from "./report-copy-codes";
import { REPORT_EXPORT_COPY } from "./report-export-copy";

const SOURCE_FILES: Record<CopySource, string> = {
  verifier: "verifier.ts",
  extractors: "extractors.ts",
  "tenant-report-validation": "tenant-report-validation.ts",
  "tenant-report-language": "tenant-report-language.ts",
  "purpose-summary": "purpose-summary.ts",
  "general-pr-assessment-presentation": "general-pr-assessment-presentation.ts",
  "requirement-presentation-v2": "requirement-presentation-v2.ts",
  "github-dashboard-view-model": "github-dashboard-view-model.ts",
  "pr-evidence-review": "pr-evidence-review.ts",
  "general-pr-documentation-presentation": "general-pr-documentation-presentation.ts",
  "general-pr-static-types-presentation": "general-pr-static-types-presentation.ts",
  types: "types.ts"
};
const source = (name: CopySource) => readFileSync(join(__dirname, SOURCE_FILES[name]), "utf8");

/** English assembled from parts in its source rather than written out once. */
const ARTIFACT_GAP = "No ${artifactExpectationLabel(kind)} evidence clearly maps to this requirement.";
const ASSEMBLED: Record<string, (text: string) => boolean> = {
  "verifier.gap.noTargetedTestMaps": text => text.includes(ARTIFACT_GAP) && text.includes('"targeted test-file"'),
  "verifier.gap.noDocumentationMaps": text => text.includes(ARTIFACT_GAP) && text.includes('"documentation artifact"'),
  "verifier.gap.noCiWorkflowMaps": text => text.includes(ARTIFACT_GAP) && text.includes('"CI workflow artifact"'),
  "verifier.gap.noImplementationMaps": text => text.includes(ARTIFACT_GAP) && text.includes('"implementation artifact"'),
  "review.authority.issue_source": text => text.includes("label:s.authority.replaceAll('_',' ')") && text.includes("issue_source"),
  "review.authority.pr_author_claim": text => text.includes("label:s.authority.replaceAll('_',' ')") && text.includes("pr_author_claim"),
  "review.authority.provided_source": text => text.includes("label:s.authority.replaceAll('_',' ')") && text.includes("provided_source"),
  "review.authority.mixed_sources": text => text.includes("label:s.authority.replaceAll('_',' ')") && text.includes("mixed_sources")
};

/** A source that now reads its copy from the table names the code (or its code family) itself. */
function readsTable(text: string, code: string): boolean {
  if (!text.includes("./report-copy-codes")) return false;
  const family = code.slice(0, code.lastIndexOf(".") + 1);
  return text.includes(`"${code}"`) || text.includes("`" + family + "${");
}

describe("code-keyed report copy", () => {
  it("keeps every English entry byte-identical to the text its source writes", () => {
    const drift: string[] = [];
    for (const [code, entry] of Object.entries(REPORT_FIXED_COPY) as Array<[string, FixedCopy]>) {
      const text = source(entry.source);
      const ok = ASSEMBLED[code]?.(text) ?? (text.includes(entry.en) || readsTable(text, code));
      if (!ok) drift.push(`${code} (${entry.source}): ${entry.en}`);
    }
    expect(drift).toEqual([]);
  });

  it("has Korean for every code and nothing left blank", () => {
    for (const [code, entry] of Object.entries(REPORT_FIXED_COPY) as Array<[string, FixedCopy]>) {
      expect(entry.ko, code).toMatch(/[가-힣]/);
    }
    for (const [group, { labels }] of Object.entries(REPORT_CODE_LABELS)) {
      for (const [code, label] of Object.entries(labels as Record<string, { en: string; ko: string }>)) expect(label.ko.trim(), `${group}.${code}`).not.toBe("");
    }
  });

  it("keeps the strength of the evidence claim in Korean", () => {
    const rules: Array<[RegExp, RegExp, string]> = [
      [/not established/i, /확인되지 않/, "not established → 확인되지 않음"],
      [/not proven|could not be proven/i, /증명되지 않|증명할 수 없/, "not proven → 증명되지 않음"],
      [/not (?:independently )?verified/i, /검증되지 않|검증 안 됨/, "not verified → 검증되지 않음"],
      [/\bmay\b/i, /수 있/, "may → ~일 수 있음"],
      [/\bappears?\b/i, /보입니다|보임/, "appears → ~로 보입니다"],
      [/inconclusive/i, /판단할 수 없/, "inconclusive → 판단할 수 없음"],
      [/\bclearly\b/i, /명확히/, "clearly → 명확히"]
    ];
    const weakened: string[] = [];
    for (const [code, entry] of Object.entries(REPORT_FIXED_COPY) as Array<[string, FixedCopy]>) {
      for (const [english, korean, rule] of rules) if (english.test(entry.en) && !korean.test(entry.ko)) weakened.push(`${code}: ${rule}`);
      // A failure in Korean needs the same word in English; no entry turns an open question into a refutation.
      if (/실패/.test(entry.ko) && !/fail/i.test(entry.en)) weakened.push(`${code}: 실패 without "fail"`);
      if (/반증|틀렸/.test(entry.ko)) weakened.push(`${code}: refutation wording`);
    }
    expect(weakened).toEqual([]);
  });

  it("finds a code only for the exact English, never for a near match", () => {
    expect(reportCopyCode("Evidence appears connected to this criterion.")).toEqual({ code: "verifier.note.evidenceConnected" });
    for (const near of [
      "Evidence appears connected to this criterion",
      "evidence appears connected to this criterion.",
      "Evidence appears connected to this criterion. ",
      "Evidence appears connected to the criterion.",
      "Implementation evidence is missing for this requirement!",
      "A different gap the table has never seen."
    ]) expect(reportCopyCode(near), near).toBeUndefined();
  });

  it("does not fold an unknown gap into a known kind (unlike tenantGapKind's fallback)", () => {
    const unknown = "Some new gap sentence written by a later pipeline.";
    expect(localizeReportText(unknown, "ko")).toEqual([{ original: unknown }]);
    expect(hasOriginalEnglish(localizeReportText(unknown, "ko"))).toBe(true);
  });

  it("rebuilds each template's English from its own match", () => {
    for (const [code, copy] of Object.entries(REPORT_TEMPLATE_COPY) as Array<[string, TemplateCopy<string>]>) {
      const english = copy.en(copy.example);
      const found = reportCopyCode(english);
      expect(found?.code, code).toBe(code);
      expect(copy.en(found!.args!), code).toBe(english);
      expect(copySegmentsText(copy.ko(copy.example, inner => localizeReportText(inner, "ko"))), code).toMatch(/[가-힣]/);
    }
  });

  it("leaves English reports untouched", () => {
    for (const text of ["Evidence appears connected to this criterion.", "Anything at all.", ""]) expect(localizeReportText(text, "en")).toEqual([text]);
  });

  it("translates the known sentences of a joined line and keeps the rest as original English", () => {
    const joined = "Test evidence appears connected to this criterion. Some brand-new sentence.";
    const segments = localizeReportText(joined, "ko");
    expect(copySegmentsText(segments)).toBe("테스트 근거가 이 기준에 연결된 것으로 보입니다. Some brand-new sentence.");
    expect(segments).toContainEqual({ original: "Some brand-new sentence." });
  });

  it("lists every code in the review table for the user", () => {
    const review = readFileSync(join(__dirname, "../../docs/review-requests/report-copy-ko-review.md"), "utf8");
    const missing = [...Object.keys(REPORT_FIXED_COPY), ...Object.keys(REPORT_TEMPLATE_COPY)].filter(code => !review.includes(`\`${code}\``));
    expect(missing).toEqual([]);
    for (const [code, entry] of Object.entries(REPORT_FIXED_COPY) as Array<[string, FixedCopy]>) expect(review, code).toContain(entry.ko.replace(/\|/g, "\\|"));
  });

  it("keeps quoted parts of a generated line verbatim", () => {
    const segments = localizeReportText("Status: failed. unit tests: FAIL InviteMemberForm.test.tsx", "ko");
    expect(segments).toEqual(["상태: 실패. ", { verbatim: "unit tests" }, ": ", { verbatim: "FAIL InviteMemberForm.test.tsx" }]);
  });
});

describe("export copy (Markdown, selected-report copy, Slack)", () => {
  const entries = Object.entries(REPORT_EXPORT_COPY) as Array<[string, { en: string; ko: string }]>;

  it("has Korean for every code", () => {
    for (const [code, entry] of entries) expect(entry.ko.trim(), code).not.toBe("");
  });

  it("keeps the strength of the evidence claim in Korean", () => {
    const weakened: string[] = [];
    for (const [code, entry] of entries) {
      if (/not (?:be )?(?:established|validated|verified)|could not/i.test(entry.en) && !/않|없었|못/.test(entry.ko)) weakened.push(`${code}: negation`);
      if (/unavailable/i.test(entry.en) && !/확보하지 못/.test(entry.ko)) weakened.push(`${code}: unavailable → 확보하지 못함`);
      if (/실패/.test(entry.ko) && !/fail/i.test(entry.en)) weakened.push(`${code}: 실패 without "fail"`);
      if (/반증|틀렸/.test(entry.ko)) weakened.push(`${code}: refutation wording`);
    }
    expect(weakened).toEqual([]);
  });

  it("lists every export code and template addition in the review table", () => {
    const review = readFileSync(join(__dirname, "../../docs/review-requests/report-copy-ko-review.md"), "utf8");
    const addendum = review.slice(review.indexOf("## 추가분"));
    expect(addendum.length).toBeGreaterThan(0);
    for (const [code, entry] of entries) {
      expect(addendum, code).toContain(`\`${code}\``);
      expect(addendum, code).toContain(entry.ko.replace(/\|/g, "\\|"));
    }
    for (const code of ["documentation.predicate", "static.predicate"]) expect(addendum).toContain(`\`${code}\``);
  });
});

