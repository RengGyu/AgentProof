import { afterEach, expect, it, vi } from "vitest";
vi.mock("next/navigation", () => ({ notFound: () => { throw Error("404"); } }));
import WriterComparisonPage from "./page";

afterEach(() => vi.unstubAllEnvs());

it("returns 404 in production and renders elsewhere", () => {
  vi.stubEnv("NODE_ENV", "production");
  expect(() => WriterComparisonPage()).toThrow("404");
  vi.stubEnv("NODE_ENV", "development");
  expect(WriterComparisonPage()).toBeTruthy();
});
