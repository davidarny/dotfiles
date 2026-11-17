/**
 * The self-hosted Hindsight memory server's REST API, for the scripts that
 * talk to it outside an agent: the prompt recall hook and the doctor check.
 * The address comes from the `hindsight` server in `mcp/servers.toml`, the
 * token from `HINDSIGHT_MCP_TOKEN`.
 */
import { counted } from "./log";
import { readServers } from "./mcp";

/** Where a bank's REST API lives and how to authenticate. */
export interface HindsightApi {
  /** Bank root, e.g. `https://host/v1/default/banks/personal`. */
  base: string;
  /** Bearer token. */
  token: string;
}

/** A background task of the server, as its operations list returns it. */
export interface Operation {
  id: string;
  /** What ran, e.g. `retain` or `refresh_mental_model`. */
  task_type: string;
  error_message?: string | null;
  /** ISO time of the last status change; for a failed operation, when it failed. */
  updated_at: string;
}

/** A mental model's refresh state, as the mental models list returns it. */
export interface MentalModel {
  id: string;
  /** ISO time of the last successful refresh. */
  last_refreshed_at?: string | null;
  /** ISO time of the last failed refresh. */
  last_refresh_failed_at?: string | null;
}

/** A page of a list endpoint: the items under an endpoint-specific key, and the total. */
type ListPage = Record<string, unknown>;

/** A bank's MCP endpoint path, e.g. `/mcp/personal/`. */
const MCP_PATH = /^\/mcp\/([^/]+)\/?$/;

/** Items per page; the server's maximum. */
const PAGE_SIZE = 100;

/** How long ago a failed operation still counts as a current problem. */
const FAILURE_WINDOW_MS = 48 * 60 * 60 * 1000;

/** How much of an operation's error message a problem line shows. */
const ERROR_SHOWN = 120;

/**
 * Derives a bank's REST root from its MCP endpoint, which lives on the same
 * origin.
 *
 * @param mcpUrl - MCP endpoint, e.g. `https://host/mcp/personal/`.
 * @throws When the URL is not a bank's MCP endpoint.
 */
export function restBase(mcpUrl: string): string {
  const url = new URL(mcpUrl);
  const bank = url.pathname.match(MCP_PATH)?.[1];
  if (!bank) throw new Error(`${mcpUrl} is not a Hindsight bank endpoint (/mcp/<bank>/)`);
  return `${url.origin}/v1/default/banks/${bank}`;
}

/**
 * Reads the API address from `mcp/servers.toml` and the token from the
 * environment.
 *
 * @throws When the server entry or the token is missing.
 */
export async function hindsightApi(): Promise<HindsightApi> {
  const url = (await readServers()).hindsight?.url;
  if (!url) throw new Error("mcp/servers.toml has no hindsight url");
  const token = Bun.env.HINDSIGHT_MCP_TOKEN;
  if (!token) throw new Error("HINDSIGHT_MCP_TOKEN is not set → run just mcp-secrets");
  return { base: restBase(url), token };
}

/**
 * Calls the API and returns the parsed JSON response.
 *
 * @param api - Bank root and token.
 * @param path - Path under the bank root, with its query.
 * @param signal - Aborts the request, e.g. a deadline shared by several calls.
 * @param body - JSON body; its presence makes the request a POST.
 * @throws When the server does not answer in time or answers with an error status.
 */
export async function request<T>(api: HindsightApi, path: string, signal: AbortSignal, body?: unknown): Promise<T> {
  const response = await fetch(`${api.base}${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: { Authorization: `Bearer ${api.token}`, "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal,
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return (await response.json()) as T;
}

/**
 * Reads every item of a paginated list endpoint.
 *
 * @param api - Bank root and token.
 * @param path - List path, with any filters in its query.
 * @param key - Response field that holds the items.
 * @param signal - Aborts the whole read.
 * @throws When a page lacks the item list or the total, so a partial read never passes for a full one.
 */
export async function listAll<T>(api: HindsightApi, path: string, key: string, signal: AbortSignal): Promise<T[]> {
  const items: T[] = [];
  const separator = path.includes("?") ? "&" : "?";
  for (;;) {
    const page = await request<ListPage>(api, `${path}${separator}limit=${PAGE_SIZE}&offset=${items.length}`, signal);
    const batch = page[key];
    if (!Array.isArray(batch) || typeof page.total !== "number") throw new Error(`unexpected response from ${path}`);
    items.push(...(batch as T[]));
    if (!batch.length || items.length >= page.total) return items;
  }
}

/**
 * Turns the server's state into doctor problems: operations that failed
 * recently, and mental models whose latest refresh failed. A model in that
 * state is skipped by consolidation until a refresh succeeds.
 *
 * @param failed - Every failed operation.
 * @param models - Every mental model.
 * @param now - Current time.
 * @returns One line per problem; empty when the server is healthy.
 */
export function healthProblems(failed: Operation[], models: MentalModel[], now: Date): string[] {
  const problems: string[] = [];

  const recent = failed
    .filter(({ updated_at }) => now.getTime() - Date.parse(updated_at) < FAILURE_WINDOW_MS)
    .sort((a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at));
  if (recent.length) {
    const [{ task_type: task, error_message: error }] = recent;
    const reason = (error ?? "no error message").slice(0, ERROR_SHOWN);
    problems.push(`${counted(recent.length, "operation")} failed in the last 48 hours, latest ${task}: ${reason} → see the ai-memory skill`);
  }

  for (const { id, last_refreshed_at: refreshed, last_refresh_failed_at: failedAt } of models) {
    if (failedAt && (!refreshed || Date.parse(failedAt) > Date.parse(refreshed))) {
      problems.push(`mental model ${id} fails to refresh → refresh it by hand, see the ai-memory skill`);
    }
  }
  return problems;
}
