import { afterEach, expect, mock, spyOn, test } from "bun:test";
import { type HindsightApi, healthProblems, listAll, type MentalModel, type Operation, request, restBase } from "./hindsight";

const API: HindsightApi = { base: "https://memory.example/v1/default/banks/personal", token: "token" };
const NOW = new Date("2026-11-17T12:00:00Z");

/** A fetch call as the stub records it. */
type FetchCall = [url: string, init: RequestInit];

/**
 * Replaces `fetch` with a stub that answers each call with the next response.
 *
 * @param responses - Responses in call order.
 * @returns The recorded calls.
 */
function stubFetch(responses: Response[]): FetchCall[] {
  const calls: FetchCall[] = [];
  spyOn(globalThis, "fetch").mockImplementation((async (url: string, init: RequestInit) => {
    calls.push([url, init]);
    return responses.shift() ?? new Response("{}", { status: 500 });
  }) as unknown as typeof fetch);
  return calls;
}

afterEach(() => {
  mock.restore();
});

test("the REST root comes from the bank's MCP endpoint", () => {
  expect(restBase("https://194.247.187.96/mcp/personal/")).toBe("https://194.247.187.96/v1/default/banks/personal");
  expect(() => restBase("https://194.247.187.96/mcp/")).toThrow("not a Hindsight bank endpoint");
});

test("a request sends the token and fails on an error status", async () => {
  const calls = stubFetch([Response.json({ ok: true }), new Response("denied", { status: 401 })]);
  const signal = AbortSignal.timeout(1000);

  expect(await request<unknown>(API, "/memories/recall", signal, { query: "q" })).toEqual({ ok: true });
  expect(calls[0][0]).toBe(`${API.base}/memories/recall`);
  expect(calls[0][1].method).toBe("POST");
  expect(calls[0][1].headers).toMatchObject({ Authorization: "Bearer token" });
  expect(request(API, "/operations", signal)).rejects.toThrow("HTTP 401");
});

test("a list is read page by page until the total", async () => {
  const page = Array.from({ length: 100 }, (_, id) => ({ id }));
  const calls = stubFetch([Response.json({ operations: page, total: 101 }), Response.json({ operations: [{ id: 100 }], total: 101 })]);

  const items = await listAll<unknown>(API, "/operations?status=failed", "operations", AbortSignal.timeout(1000));
  expect(items).toHaveLength(101);
  expect(calls.map(([url]) => url.split("?")[1])).toEqual(["status=failed&limit=100&offset=0", "status=failed&limit=100&offset=100"]);
});

test("a page without the item list or the total fails instead of passing for a full read", async () => {
  stubFetch([Response.json({ items: [] })]);
  expect(listAll(API, "/mental-models", "items", AbortSignal.timeout(1000))).rejects.toThrow("unexpected response from /mental-models");
});

test("only operations that failed in the last 48 hours are problems", () => {
  const failed: Operation[] = [
    { id: "old", task_type: "retain", error_message: "old error", updated_at: "2026-11-10T12:00:00Z" },
    { id: "a", task_type: "retain", error_message: "first", updated_at: "2026-11-16T13:00:00Z" },
    { id: "b", task_type: "refresh_mental_model", error_message: "latest error", updated_at: "2026-11-17T11:00:00Z" },
  ];

  expect(healthProblems(failed, [], NOW)).toEqual([
    "2 operations failed in the last 48 hours, latest refresh_mental_model: latest error → see the ai-memory skill",
  ]);
  expect(healthProblems([failed[0]], [], NOW)).toEqual([]);
});

test("a mental model whose latest refresh failed is a problem", () => {
  const models: MentalModel[] = [
    { id: "fresh", last_refreshed_at: "2026-11-17T10:00:00Z", last_refresh_failed_at: "2026-11-02T10:00:00Z" },
    { id: "stuck", last_refreshed_at: "2026-11-02T10:00:00Z", last_refresh_failed_at: "2026-11-10T10:00:00Z" },
    { id: "never", last_refresh_failed_at: "2026-11-10T10:00:00Z" },
    { id: "new" },
  ];

  expect(healthProblems([], models, NOW)).toEqual([
    "mental model stuck fails to refresh → refresh it by hand, see the ai-memory skill",
    "mental model never fails to refresh → refresh it by hand, see the ai-memory skill",
  ]);
});
