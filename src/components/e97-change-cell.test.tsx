import { readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ReportTopSummary } from "./ReportTopSummary";
import type { DashboardReportDetail } from "@/lib/github-dashboard-view-model";

const fixtures = join(__dirname, "../lib/__fixtures__");
const load = (file: string) => JSON.parse(readFileSync(join(fixtures, file), "utf8"));
const asReport = (stored: Record<string, unknown>) => ({ requirements: [], testing: { ciStatus: "unknown", lintStatus: "unknown", typecheckStatus: "unknown" }, ...stored }) as unknown as DashboardReportDetail["report"];
const render = (stored: Record<string, unknown>, readCode?: Parameters<typeof ReportTopSummary>[0]["readCode"]) => renderToStaticMarkup(<ReportTopSummary report={asReport(stored)} stored readCode={readCode} />);
const cellOf = (html: string, n = 0) => html.split('<td class="report-row-change')[n + 1].split("</td>")[0];

describe("E97 change cell", () => {
  const pr49 = load("e97-change-cell/pr-49.json");
  it("shows the stored label first, then the file count with the shared folder and four chips plus a count", () => {
    const cell = cellOf(render(pr49));
    expect(cell).toMatch(/^ has-change-label"/);
    expect(cell).toContain('<p class="report-row-text report-change-label"><strong>축소된 body-content-types 결정 픽스처 재게시</strong>');
    expect(cell).toContain('title="fixtures/real-cases/20261014-body-content-types/">파일 6개 · <span translate="no">fixtures/…/20261014-body-content-types/</span>');
    expect(cell.match(/class="report-change-chip"/g)).toHaveLength(4);
    expect([...cell.matchAll(/<code translate="no">([^<]+)<\/code>/g)].map(m => m[1])).toEqual(["SOURCE.md", "source.json", "after.js", "case.test.js"]);
    expect(cell).toContain('aria-label="인용 파일 2개 더">+2</span>');
    // Closed: the label stands for the stored sentence and the three notes; the sentence itself is not in the closed cell.
    expect(cell).toContain(">설명 +4</span>");
    expect(cell).not.toContain("handlerReached");
  });
  it("the full stored change sits once in the row's details fold as a sentence list with code marked; the cell keeps label and files", () => {
    const clauseId = pr49.purposeReview.clauses[0].clauseId;
    const html = render(pr49, { readable: new Set(), onRead() {}, selected: { id: "none", origin: { clauseId, kind: "summary", index: 0 } } });
    const cell = cellOf(html);
    expect(cell).not.toContain("설명 +");
    expect(cell).not.toContain("handlerReached");
    const fold = html.split(`id="row-more-${clauseId}"`)[1].split("</details>")[0];
    const explanation = fold.split('<section class="report-primary-changes report-change-text"><h4>수정 설명</h4>')[1].split("</section>")[0];
    expect(explanation.match(/<li>/g)).toHaveLength(2);
    expect(explanation).toContain('<code class="report-change-token" translate="no">route.content</code>가 있을 때');
    expect(explanation).toContain('<code class="report-change-token" translate="no">handlerReached</code> false');
    expect(explanation).not.toMatch(/report-change-token[^>]*>(415|200)</);
    expect(html.split("handlerReached</code> true").length).toBe(2);
    expect(html).not.toContain("report-row-change-rest");
  });
  it("chips open the cited file in the code reader when it is readable, else stay plain", () => {
    const refs = pr49.purposeReview.references as { id: string; path: string }[];
    const after = refs.find(ref => ref.path.endsWith("/after.js"))!.id;
    const cell = cellOf(render(pr49, { readable: new Set([after]), onRead() {} }));
    expect(cell.match(/<button type="button" class="report-change-chip"/g)).toHaveLength(1);
    expect(cell).toContain('aria-label="근거 코드: fixtures/real-cases/20261014-body-content-types/after.js"');
    expect(cell.match(/<span class="report-change-chip"/g)).toHaveLength(3);
  });
  it("escapes stored markup and never alters the stored text", () => {
    const stored = structuredClone(pr49);
    stored.purposeReview.clauses[0].readerRow.change.text = "Adds <b>x</b> & calls run_now().";
    const clauseId = stored.purposeReview.clauses[0].clauseId;
    const cell = render(stored, { readable: new Set(), onRead() {}, selected: { id: "none", origin: { clauseId, kind: "summary", index: 0 } } }).split("수정 설명")[1];
    expect(cell).toContain("Adds &lt;b&gt;x&lt;/b&gt; &amp; calls <code class=\"report-change-token\" translate=\"no\">run_now()</code>.");
    expect(cell).not.toContain("<b>x</b>");
  });
  it.each(["a-04.json", "a-14.json", "a-26.json", "b-01.json"])("%s: a stored label and its cited files lead each reader row", file => {
    const stored = load("e85-stored-reports/" + file), html = render(stored);
    stored.purposeReview.clauses.forEach((clause: { changeSummary?: { text: string } }, i: number) => {
      const cell = cellOf(html, i);
      expect(cell).toContain(`<strong>${clause.changeSummary!.text.replaceAll("&", "&amp;").replaceAll("<", "&lt;")}</strong>`);
      expect(cell).toMatch(/report-change-folder/);
      expect((cell.match(/class="report-change-chip"/g) ?? []).length).toBeLessThanOrEqual(4);
    });
  });
  it("a-04: seven cited files show four chips and +3; English counts read as files", () => {
    const cell = cellOf(render(load("e85-stored-reports/a-04.json")));
    expect(cell).toMatch(/>7 files · /);
    expect(cell).toContain('aria-label="3 more cited files">+3</span>');
  });
  it("a row without a reader row keeps today's cell", () => {
    const html = render(load("e85-stored-reports/b-14.json"));
    expect(html).not.toContain("has-change-label");
    expect(html).not.toContain("report-change-chip");
  });
});
