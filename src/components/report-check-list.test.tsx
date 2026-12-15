import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ReportTopSummary } from "./ReportTopSummary";
import { getStoreReviewSample } from "@/lib/store-review-demo";
import { formatPurposeReview } from "@/lib/shared-report-copy";

/** Top summary as first rendered: split counts only, each a closed toggle over one shared, empty and hidden row list. */
type Report = NonNullable<ReturnType<typeof getStoreReviewSample>>["report"];
type Clause = NonNullable<NonNullable<Report>["purposeReview"]>["clauses"][number];
const sample = (locale: "en" | "ko", edit?: (clauses: Clause[]) => Clause[]) => {
  const report = getStoreReviewSample(undefined, locale)!.report!;
  if (edit) report.purposeReview!.clauses = edit(report.purposeReview!.clauses);
  return report;
};
const render = (report: Report) => renderToStaticMarkup(<ReportTopSummary report={report} stored />);
const counts = (html: string) => [...(html.match(/<p class="report-verdict-counts"[\s\S]*?<\/p>/)?.[0] ?? "").matchAll(/class="state-([\w-]+)"><i aria-hidden="true"><\/i>([^<]*) <b>(\d+)<\/b>/g)].map(m => `${m[1]}:${m[2]}:${m[3]}`);
/** Each count toggle: [group in its id, aria-expanded, aria-controls]. */
const toggles = (html: string) => [...html.matchAll(/<button type="button" id="purpose-count-(\w+)-[^"]+" class="report-count-toggle" aria-expanded="(\w+)" aria-controls="([^"]+)">/g)].map(m => [m[1], m[2], m[3]]);
const openCondition = (text: string, kind: "condition" | "exception" | "additional_request" = "condition") => ({ text, kind, state: "open" as const });

describe("report top summary: counts first, every row list closed", () => {
  it.each([
    ["ko", ["conflict:불일치:1", "check:확인 필요:1", "fit-open:조건 미확인:1", "fit:코드 일치:1"]],
    ["en", ["conflict:Conflicts:1", "check:Needs confirmation:1", "fit-open:Conditions open:1", "fit:Source aligned:1"]]
  ] as const)("store sample (%s): all four counts most urgent first, each a closed toggle of the one hidden list", (locale, expected) => {
    const report = sample(locale), before = JSON.stringify(report), html = render(report);
    expect(counts(html)).toEqual(expected);
    const listId = "purpose-count-rows-" + report.purposeReview!.clauses[0].clauseId;
    expect(toggles(html)).toEqual(["conflict", "check", "open", "fit"].map(group => [group, "false", listId]));
    expect(html).toContain(`<p class="report-verdict-counts" role="group" aria-label="${locale === "ko" ? "판정 요약" : "Verdict counts"}">`);
    // The list exists for aria-controls but is hidden and holds no row until a count is tapped.
    expect(html).toContain(`<div id="${listId}" class="report-check-list" role="group" hidden=""></div>`);
    expect(html).not.toContain("report-check-item");
    // The row itself keeps its E86 display; with buttons in the caption, the table is named by its heading only.
    expect(html).toContain(locale === "ko" ? "코드 일치 · 조건 1개 미확인" : "Source aligned · 1 condition not confirmed");
    expect(html).toMatch(/<table class="report-purpose-table" role="table" aria-labelledby="(purpose-table-title-[^"]+)"><caption[^>]*><h3 id="\1">/);
    expect(JSON.stringify(report)).toBe(before);
  });

  it.each([["ko", "추가 요청 미확인"], ["en", "Additional requests open"]] as const)(
    "a row with only an open additional request (E86) counts under its own name (%s)", (locale, name) => {
      const html = render(sample(locale, ([fit, core, check, conflict]) => {
        core.claimFit!.conditions = [core.claimFit!.conditions[0], openCondition("Send the remaining count with the limit response.", "additional_request")];
        return [fit, core, check, conflict];
      }));
      expect(counts(html)).toContain(`fit-open:${name}:1`);
    });

  it.each([["ko", "조건·요청 미확인"], ["en", "Conditions/requests open"]] as const)("open conditions and requests together are named as both (%s)", (locale, name) => {
    const html = render(sample(locale, ([fit, core, check, conflict]) => {
      core.claimFit!.conditions = [...core.claimFit!.conditions, openCondition("An extra request.", "additional_request")];
      return [fit, core, check, conflict];
    }));
    expect(counts(html)).toContain(`fit-open:${name}:1`);
  });

  it("an all-fit report still shows its count as a toggle; a single-row report keeps its row note and no counts", () => {
    const allFit = render(sample("ko", ([fit, core]) => { core.claimFit!.conditions = core.claimFit!.conditions.map(c => ({ ...c, state: "confirmed" as const })); return [fit, core]; }));
    expect(counts(allFit)).toEqual(["fit:코드 일치:2"]);
    expect(toggles(allFit).map(([group, expanded]) => [group, expanded])).toEqual([["fit", "false"]]);
    const single = render(sample("ko", ([, core]) => [core]));
    expect(single).not.toContain("report-verdict-counts");
    expect(single).not.toContain("report-check-list");
    expect(single).not.toContain("aria-labelledby");
    expect(single).toContain("남은 확인: </span>다시 시도한 분석은 두 번 계산되지 않는다.");
  });

  it("exports do not repeat the top counts or a row list", () => {
    for (const locale of ["ko", "en"] as const) {
      const review = sample(locale)!.purposeReview!;
      for (const out of [formatPurposeReview(review, { format: "markdown" }), formatPurposeReview(review, { format: "text" })]) {
        expect(out).not.toMatch(/조건 미확인 1|Conditions open|판정 요약|Verdict counts/);
      }
    }
  });
});
