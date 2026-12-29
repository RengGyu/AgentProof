import { describe, expect, it } from "vitest";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import { HOME_VISIT_FILTER } from "./HomeVisitCount";

type VisitEvent = { type: string; url: string };
function filter(url: string): VisitEvent | null {
  const window: { vaq?: ArrayLike<unknown>[] } = {};
  new Function("window", HOME_VISIT_FILTER)(window);
  const [name, beforeSend] = Array.from(window.vaq![0]) as [string, (event: VisitEvent) => VisitEvent | null];
  expect(name).toBe("beforeSend");
  return beforeSend({ type: "pageview", url });
}

describe("home visit count", () => {
  it("sends the home page with campaign labels only", () => {
    expect(filter("https://site.test/?utm_source=geeknews&token=secret&ref=friend#private")).toEqual({ type: "pageview", url: "https://site.test/?utm_source=geeknews&ref=friend" });
  });
  it.each(["/dashboard", "/reports/tenant_123", "/reports/share?token=x", "/privacy"])("never sends %s", (path) => {
    expect(filter(`https://site.test${path}`)).toBeNull();
  });
});

describe("search files", () => {
  it("lists public pages and keeps signed-in and shared-report pages out", () => {
    const rules = robots().rules as { disallow: string[] };
    const paths = sitemap().map(({ url }) => new URL(url).pathname);
    expect(paths).toEqual(["/", "/support", "/privacy", "/terms"]);
    for (const path of ["/dashboard", "/reports", "/api/"]) expect(rules.disallow).toContain(path);
    for (const path of paths) expect(rules.disallow.some((blocked) => path.startsWith(blocked))).toBe(false);
  });
});
