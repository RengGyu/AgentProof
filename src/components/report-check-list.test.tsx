import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ReportTopSummary } from "./ReportTopSummary";
import { getStoreReviewSample } from "@/lib/store-review-demo";
import { formatPurposeReview } from "@/lib/shared-report-copy";

/** Top summary: fully confirmed fit counted apart from fit with open items, and one "what to check" line per row that is not fully confirmed. */
type Report = NonNullable<ReturnType<typeof getStoreReviewSample>>["report"];
type Clause = NonNullable<NonNullable<Report>["purposeReview"]>["clauses"][number];
const sample = (locale: "en" | "ko", edit?: (clauses: Clause[]) => Clause[]) => {
  const report = getStoreReviewSample(undefined, locale)!.report!;
  if (edit) report.purposeReview!.clauses = edit(report.purposeReview!.clauses);
  return report;
};
const render = (report: Report) => renderToStaticMarkup(<ReportTopSummary report={report} stored />);
const counts = (html: string) => [...(html.match(/<p class="report-verdict-counts"[\s\S]*?<\/p>/)?.[0] ?? "").matchAll(/class="state-([\w-]+)"><i aria-hidden="true"><\/i>([^<]*) <b>(\d+)<\/b>/g)].map(m => `${m[1]}:${m[2]}:${m[3]}`);
const plain = (html: string) => html.replace(/<[^>]+>/g, "");
/** Each check line: [state class, row number, purpose, visible item text, aria-controls]. */
const lines = (html: string) => [...html.matchAll(/<button type="button" class="report-check-item state-([\w-]+)" aria-controls="([^"]+)"[^>]*><span class="report-check-number">(\d+)<\/span><span class="report-check-purpose">([^<]*)<\/span><span class="report-check-text">([\s\S]*?)<\/span><\/button>/g)]
  .map(m => [m[1], m[3], m[4], plain(m[5]), m[2]]);
const rowId = (report: Report, n: number) => "purpose-row-" + report!.purposeReview!.clauses[n - 1].clauseId;
const openCondition = (text: string, kind: "condition" | "exception" | "additional_request" = "condition") => ({ text, kind, state: "open" as const });

describe("report top summary: split counts and what to check", () => {
  it.each([
    ["ko", ["conflict:불일치:1", "check:확인 필요:1", "fit-open:조건 미확인:1", "fit:코드 일치:1"], "확인할 것",
      [["conflict", "4", "한도에 걸리면 언제 다시 쓸 수 있는지 알려 준다.", "불일치 이유: 요청은 초기화 시각 안내인데, 인용한 응답에는 오류 코드만 있다."],
        ["check", "3", "같은 커밋은 10분 안에 다시 분석하지 않는다.", "남은 확인: options.repeatWindowMs의 기본값이 어디서 정해지고 10분인지"],
        ["fit-open", "2", "웹과 모바일 요청 모두에 한 달 50번이라는 하나의 한도를 적용한다.", "남은 확인: 다시 시도한 분석은 두 번 계산되지 않는다."]]],
    ["en", ["conflict:Conflicts:1", "check:Needs confirmation:1", "fit-open:Conditions open:1", "fit:Source aligned:1"], "What to check",
      [["conflict", "4", "Tell the user when the limit resets.", "Why it conflicts: The request asks for the reset time, but the cited response has only the error code."],
        ["check", "3", "Do not analyze the same commit again within 10 minutes.", "Left to confirm: Where options.repeatWindowMs gets its default, and whether that default is 10 minutes"],
        ["fit-open", "2", "Apply one monthly limit of 50 analyses to both web and mobile requests.", "Left to confirm: A retried analysis is not counted twice."]]]
  ] as const)("store sample (%s): promoted row counted apart, conflict, check focus and open condition listed most urgent first", (locale, expected, heading, items) => {
    const report = sample(locale), before = JSON.stringify(report), html = render(report);
    expect(counts(html)).toEqual(expected);
    expect(html).toContain(`<h4>${heading}</h4>`);
    expect(lines(html)).toEqual(items.map(([state, n, purpose, text]) => [state, n, purpose, text, rowId(report, Number(n))]));
    // The row itself keeps its E86 display, and the list sits with the counts in the caption above the rows.
    expect(html).toContain(locale === "ko" ? "코드 일치 · 조건 1개 미확인" : "Source aligned · 1 condition not confirmed");
    expect(html.indexOf("report-check-list")).toBeLessThan(html.indexOf("</caption>"));
    // With the list in the caption, the table is named by its heading only.
    expect(html).toMatch(/<table class="report-purpose-table" role="table" aria-labelledby="(purpose-table-title-[^"]+)"><caption[^>]*><h3 id="\1">/);
    expect(JSON.stringify(report)).toBe(before);
  });

  it.each([["ko", "추가 요청 미확인", "코드 일치 · 추가 요청 1개 미확인"], ["en", "Additional requests open", "Source aligned · 1 additional request not confirmed"]] as const)(
    "a row with only an open additional request (E86) counts under its own name (%s)", (locale, name, rowLabel) => {
      const request = locale === "ko" ? "한도 초과 응답에 남은 횟수를 함께 보낸다." : "Send the remaining count with the limit response.";
      const html = render(sample(locale, ([fit, core, check, conflict]) => {
        core.claimFit!.conditions = [core.claimFit!.conditions[0], openCondition(request, "additional_request")];
        return [fit, core, check, conflict];
      }));
      expect(counts(html)).toContain(`fit-open:${name}:1`);
      expect(html).toContain(rowLabel);
      expect(lines(html).find(l => l[1] === "2")!.slice(0, 4)).toEqual(["fit-open", "2", expect.any(String), `${locale === "ko" ? "남은 확인" : "Left to confirm"}: ${request}`]);
    });

  it.each([["ko", "조건·요청 미확인", "외 2건"], ["en", "Conditions/requests open", "and 2 more"]] as const)(
    "several open items show the first and how many more; conditions and requests together are named as both (%s)", (locale, name, more) => {
      const html = render(sample(locale, ([fit, core, check, conflict]) => {
        core.claimFit!.conditions = [...core.claimFit!.conditions, openCondition("Second open condition."), openCondition("An extra request.", "additional_request")];
        return [fit, core, check, conflict];
      }));
      expect(counts(html)).toContain(`fit-open:${name}:1`);
      const first = locale === "ko" ? "다시 시도한 분석은 두 번 계산되지 않는다." : "A retried analysis is not counted twice.";
      expect(lines(html).find(l => l[1] === "2")![3]).toBe(`${locale === "ko" ? "남은 확인" : "Left to confirm"}: ${first} ${more}`);
    });

  it("a core row and a row with contradicted additional requests are listed with their own row note; urgency then row order", () => {
    const html = render(sample("en", ([fit, core, check, conflict]) => {
      const blocked = { ...structuredClone(core), clauseId: "pc_blocked", counterEvidenceRefs: [core.changeDescriptions[0].evidenceRefs[0]] } as Clause;
      const requested = structuredClone(check);
      delete requested.checkFocus;
      requested.sourceAssessment!.additionalRequirements = [{ text: "Return Retry-After.", implementation: "contradicts", evidenceRefs: [] }, { text: "Log the refusal.", implementation: "contradicts", evidenceRefs: [] }];
      return [fit, blocked, requested, conflict];
    }));
    expect(counts(html)).toEqual(["conflict:Conflicts:2", "core:Core aligned:1", "fit:Source aligned:1"]);
    expect(lines(html).map(l => [l[0], l[1], l[3]])).toEqual([
      ["conflict", "3", "Additional request the code conflicts with: Return Retry-After. and 1 more"],
      ["conflict", "4", "Why it conflicts: The request asks for the reset time, but the cited response has only the error code."],
      ["core", "2", "Left to confirm: A retried analysis is not counted twice."]
    ]);
  });

  it("a conflict row without a stored reason shows its change as the table does", () => {
    const html = render(sample("ko", ([fit, core, check, conflict]) => { delete conflict.unconfirmed; return [fit, core, check, conflict]; }));
    expect(lines(html).find(l => l[1] === "4")![3]).toBe("한도 응답에 초기화 시각 없음");
  });

  it("hides the list when every row is fully confirmed, and keeps a single-row report as before", () => {
    const allFit = render(sample("ko", ([fit, core]) => { core.claimFit!.conditions = core.claimFit!.conditions.map(c => ({ ...c, state: "confirmed" as const })); return [fit, core]; }));
    expect(counts(allFit)).toEqual(["fit:코드 일치:2"]);
    expect(allFit).not.toContain("report-check-list");
    expect(allFit).not.toContain("aria-labelledby");
    const single = render(sample("ko", ([, core]) => [core]));
    expect(single).not.toContain("report-verdict-counts");
    expect(single).not.toContain("report-check-list");
    expect(single).toContain("남은 확인: </span>다시 시도한 분석은 두 번 계산되지 않는다.");
  });

  it("exports do not repeat the top counts or the check list", () => {
    for (const locale of ["ko", "en"] as const) {
      const review = sample(locale)!.purposeReview!;
      for (const out of [formatPurposeReview(review, { format: "markdown" }), formatPurposeReview(review, { format: "text" })]) {
        expect(out).not.toMatch(/조건 미확인 1|Conditions open|확인할 것|What to check/);
      }
    }
  });
});
