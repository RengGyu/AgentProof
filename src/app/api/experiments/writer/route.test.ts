import { afterEach, expect, it, vi } from "vitest";

vi.mock("@/lib/workspace-server/writer-comparison", () => ({
  GET: async () => new Response("ran", { status: 200 }),
  POST: async () => new Response("ran", { status: 200 })
}));
import { GET, POST } from "./route";

afterEach(() => vi.unstubAllEnvs());

it("is hidden in production unless the operator token is sent", async () => {
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("AGENTPROOF_OPS_TOKEN", "ops-token-fixture");
  const url = "https://app.test/api/experiments/writer";
  expect((await GET(new Request(url))).status).toBe(404);
  expect((await POST(new Request(url, { method: "POST" }))).status).toBe(404);
  expect((await GET(new Request(url, { headers: { "x-agentproof-ops-token": "wrong-token-fixture" } }))).status).toBe(404);
  expect((await GET(new Request(url, { headers: { "x-agentproof-ops-token": "ops-token-fixture" } }))).status).toBe(200);
});

it("stays available outside production", async () => {
  vi.stubEnv("NODE_ENV", "development");
  expect((await GET(new Request("https://app.test/api/experiments/writer"))).status).toBe(200);
});
