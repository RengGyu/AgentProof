import { readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ReportTopSummary } from "./ReportTopSummary";
import { reportCopy } from "./report-copy";
import { formatPurposeReview, purposeDisplayedFit, purposeTableRows } from "@/lib/shared-report-copy";
import { isPurposeReview } from "@/lib/purpose-summary";
import type { DashboardReportDetail } from "@/lib/github-dashboard-view-model";

const dir = join(__dirname, "../lib/__fixtures__/e85-stored-reports");
const asReport = (stored: Record<string, unknown>) => ({ requirements: [], testing: { ciStatus: "unknown", lintStatus: "unknown", typecheckStatus: "unknown" }, ...stored }) as unknown as DashboardReportDetail["report"];
type Entry = { text: string; kind: "condition" | "exception" | "additional_request"; state: "confirmed" | "open" };
type Shape = "requests" | "mixed" | "conditions";
const FILES = { ko: "b-01.json", en: "a-04.json" } as const;
const extras = (locale: "ko" | "en") => locale === "ko" ? ["변경 기록을 추가한다.", "문서를 갱신한다."] : ["Add a changelog entry.", "Update the docs."];

/** A real stored report whose first row keeps its own conditions and gets open additional_request entries, as the validator requires. */
const build = (shape: Shape, locale: "ko" | "en", requestCount = 2) => {
  const stored = JSON.parse(readFileSync(join(dir, FILES[locale]), "utf8"));
  const review = stored.purposeReview;
  const clause = review.clauses[0];
  const own = clause.claimFit.conditions as Entry[];
  own.forEach((e, i) => { e.state = shape !== "requests" && i === 0 ? "open" : "confirmed"; });
  const texts = shape === "conditions" ? [] : extras(locale).slice(0, requestCount);
  clause.claimFit.conditions = [...own, ...texts.map(text => ({ text, kind: "additional_request", state: "open" }))];
  clause.sourceAssessment.additionalRequirements = texts.map(text => ({ text, implementation: "unknown", evidenceRefs: [] }));
  delete clause.unmodifiedConditions;
  return { stored, review, clause, entries: clause.claimFit.conditions as Entry[] };
};

describe("E86 additional requests in a promoted row", () => {
  it.each(["ko", "en"] as const)("%s: fixture locale matches and the report is accepted", locale => {
    for (const shape of ["requests", "mixed", "conditions"] as const) {
      const { review, clause } = build(shape, locale);
      expect(review.locale).toBe(locale);
      expect(isPurposeReview(review)).toBe(true);
      expect(purposeDisplayedFit(clause)).toMatchObject({ state: "fit", promoted: true });
    }
  });

  const labels = {
    ko: { requests: "코드 일치 · 추가 요청 2개 미확인", one: "코드 일치 · 추가 요청 1개 미확인", mixed: "코드 일치 · 미확인 3개", conditions: "코드 일치 · 조건 1개 미확인", heading: "미확인 추가 요청" },
    en: { requests: "Source aligned · 2 additional requests not confirmed", one: "Source aligned · 1 additional request not confirmed", mixed: "Source aligned · 3 not confirmed", conditions: "Source aligned · 1 condition not confirmed", heading: "Additional requests not confirmed" }
  };

  it.each(["ko", "en"] as const)("%s: label, closed-card line, opened headings, export and counts", locale => {
    for (const shape of ["requests", "mixed", "conditions"] as const) {
      const { stored, review, clause, entries } = build(shape, locale);
      expect(isPurposeReview(review)).toBe(true);
      const t = reportCopy(locale);
      const row = purposeTableRows(review).find(r => r.clause === clause)!;
      expect(row.verdict[0]).toBe("fit");
      expect(row.verdict[1]).toBe(labels[locale][shape]);
      // Closed-card line lists the stored open sentences in order, under the generic "left to confirm" label.
      const open = entries.filter(e => e.state === "open");
      expect(row.verdictNotes[0]).toMatchObject({ kind: "condition", label: t.openConditions });
      expect(row.verdictNotes[0].text).toBe(open.slice(0, 2).map(e => e.text).join(" / ") + (open.length > 2 ? " " + t.moreConditions.replace("{n}", String(open.length - 2)) : ""));
      // Opened row.
      const html = renderToStaticMarkup(<ReportTopSummary report={asReport(stored)} stored />);
      const requests = entries.filter(e => e.kind === "additional_request");
      if (requests.length) {
        expect(html).toContain(`<h4>${labels[locale].heading}</h4>`);
        const section = html.slice(html.indexOf(`<h4>${labels[locale].heading}</h4>`));
        for (const r of requests) expect(section).toContain(`<li>${r.text}</li>`);
        for (const r of requests) expect(html).not.toContain(`${t.conditionOpenShort}: ${r.text}`);
      } else expect(html).not.toContain(labels[locale].heading);
      // E91: an open condition is on screen once, in the row note or in the list; a confirmed one keeps its list line.
      for (const e of entries.filter(e => e.kind !== "additional_request")) expect(html).toContain(e.state === "open" ? e.text : `${t.conditionState.confirmed}: ${e.text}`);
      // Markdown export.
      const md = formatPurposeReview(review, { format: "markdown" });
      expect(md.length).toBeGreaterThan(0);
      expect(md).toContain(labels[locale][shape]);
      if (requests.length) {
        expect(md).toContain(labels[locale].heading);
        for (const r of requests) expect(md).toContain(`- ${r.text}`);
        for (const r of requests) expect(md).not.toContain(`- ${t.conditionState.open}: ${r.text}`);
      } else expect(md).not.toContain(labels[locale].heading);
      // Counts: such a row keeps its fit display but counts apart from a fully confirmed fit, named by what is open (conditions, requests or both).
      const counts = html.match(/<p class="report-verdict-counts"[\s\S]*?<\/p>/)?.[0] ?? "";
      const fitRows = purposeTableRows(review).filter(r => r.verdict[0] === "fit").length;
      expect(fitRows).toBeGreaterThan(0);
      if (counts) expect(counts).toContain(`class="state-fit-open"><i aria-hidden="true"></i>${t.openStateName[shape === "requests" ? "requests" : shape === "mixed" ? "mixed" : "conditions"]} <b>`);
    }
  });

  it("a single additional request reads in the singular, in both languages", () => {
    for (const locale of ["ko", "en"] as const) {
      const { review, clause } = build("requests", locale, 1);
      expect(isPurposeReview(review)).toBe(true);
      expect(purposeTableRows(review).find(r => r.clause === clause)!.verdict[1]).toBe(labels[locale].one);
    }
  });

  it("a contrary signal still blocks promotion with request entries present", () => {
    const { review, clause } = build("mixed", "en");
    expect(isPurposeReview(review)).toBe(true);
    const blocked = { ...clause, counterEvidenceRefs: ["pe_1"] };
    expect(purposeDisplayedFit(blocked)).toMatchObject({ promoted: false, state: "core", openConditions: 3 });
  });
});
