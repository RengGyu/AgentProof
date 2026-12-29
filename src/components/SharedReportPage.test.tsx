import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { SharedReportPage } from "./SharedReportPage";

it("shows the shared loading indicator while opening, not the failure screen", () => {
  const html = renderToStaticMarkup(<SharedReportPage />);
  expect(html).toContain('class="loading-state is-screen"');
  expect(html).toContain("Opening shared report");
  expect(html).not.toContain("Shared report unavailable");
});
