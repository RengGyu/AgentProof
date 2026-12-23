import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { loadingState } from "./loading-state";

it("announces the label once, with the icon hidden from screen readers", () => {
  const html = renderToStaticMarkup(loadingState("Loading reports…"));
  expect(html).toMatch(/^<p role="status" class="loading-state is-screen"><svg[^>]*aria-hidden="true"/);
  expect(html.match(/Loading reports…/g)).toHaveLength(1);
});
