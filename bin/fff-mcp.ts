/** Route FFF tool calls to a separate, reusable index for each worktree. */
import { existsSync, realpathSync, statSync } from "node:fs";
import { dirname, isAbsolute, join } from "node:path";
import { HOME } from "./lib/paths";

/** JSON-RPC keeps numeric and string IDs distinct. */
type Id = string | number;

/** Only the fields the proxy reads or changes are described here. */
export interface Message {
  jsonrpc: string;
  id?: Id;
  method?: string;
  params?: Params;
  result?: Result;
  error?: RpcError;
}

/** Tool arguments or a cancellation target. */
interface Params {
  arguments?: Record<string, unknown>;
  requestId?: Id;
}

/** FFF tool discovery or search result. */
interface Result {
  tools?: Tool[];
  content?: TextBlock[];
}

/** Tool description supplied by the installed FFF. */
interface Tool {
  name: string;
  inputSchema: Schema;
}

/** The proxy adds one optional field and leaves required fields intact. */
interface Schema {
  properties: Record<string, unknown>;
  required: string[];
}

/** FFF returns paginated results as text. */
interface TextBlock {
  text: string;
}

/** A JSON-RPC failure. */
interface RpcError {
  code: number;
  message: string;
}

const IDLE_MS = 5 * 60_000;
const REQUEST_MS = 60_000;
const SERVERS = new Map<string, Server>();

/** Decode newline-delimited messages even when a read splits a UTF-8 character. */
export async function* messages(stream: ReadableStream<Uint8Array>): AsyncGenerator<Message> {
  const decoder = new TextDecoder();
  let rest = "";
  for await (const chunk of stream) {
    const lines = (rest + decoder.decode(chunk, { stream: true })).split("\n");
    rest = lines.pop()!;
    for (const line of lines) if (line.trim()) yield JSON.parse(line);
  }
}

/** FFF discovers a containing Git root, including a linked worktree's .git file. */
function projectRoot(path: unknown): string {
  const dir = path === undefined ? Bun.argv[3] : path;
  if (typeof dir !== "string" || !isAbsolute(dir)) throw new Error("projectPath must be an absolute directory");
  let root = realpathSync(dir);
  for (let parent = root; parent !== "/"; parent = dirname(parent)) {
    if (!existsSync(join(parent, ".git"))) continue;
    if (path !== undefined && parent !== root) throw new Error(`Use the Git root as projectPath: ${parent}`);
    root = parent;
    break;
  }
  const home = realpathSync(HOME);
  if (root === "/" || root === home || home.startsWith(root + "/")) {
    throw new Error("Pass a smaller projectPath that excludes the home directory");
  }
  return root;
}

/** One upstream connection, including its cursor namespace and outstanding requests. */
class Server {
  readonly child;
  readonly ready: Promise<Message>;
  private readonly pending = new Map<Id, PromiseWithResolvers<Message>>();
  readonly prefix = crypto.randomUUID() + ":";
  private idle?: Timer;

  /** Replay the client's handshake before forwarding any tool calls. */
  constructor(readonly root: string, readonly identity: string, initialize: Message) {
    this.child = Bun.spawn([Bun.argv[2], "--no-update-check", root], {
      cwd: root, stdin: "pipe", stdout: "pipe", stderr: "inherit",
    });
    void this.read();
    this.ready = this.request(initialize).then((response) => {
      if (response.error) {
        this.close();
        throw new Error(response.error.message);
      }
      this.send({ jsonrpc: "2.0", method: "notifications/initialized" });
      return response;
    });
  }

  /** Write a single MCP frame. */
  private send(message: Message): void {
    this.child.stdin.write(JSON.stringify(message) + "\n");
    this.child.stdin.flush();
  }

  /** Deliver out-of-order replies to the request that owns each ID. */
  private async read(): Promise<void> {
    try {
      for await (const message of messages(this.child.stdout)) {
        if (message.id === undefined) console.log(JSON.stringify(message));
        else this.pending.get(message.id)?.resolve(message);
      }
    } catch (error) {
      console.error(error);
    } finally {
      this.close();
    }
  }

  /** Stop tracking cancelled requests even when FFF sends no reply. */
  async request(message: Message, signal?: AbortSignal): Promise<Message> {
    signal?.throwIfAborted();
    clearTimeout(this.idle);
    const reply = Promise.withResolvers<Message>();
    this.pending.set(message.id!, reply);
    signal?.addEventListener("abort", () => {
      reply.reject(signal.reason);
      this.send(signal.reason);
    }, { once: true });
    const timer = setTimeout(() => {
      reply.reject(new Error(`FFF timed out for ${this.root}`));
      if (message.method === "initialize") this.close();
    }, REQUEST_MS);
    try {
      this.send(message);
      return await reply.promise;
    } finally {
      clearTimeout(timer);
      this.pending.delete(message.id!);
      if (!this.pending.size && SERVERS.get(this.root) === this) this.idle = setTimeout(() => this.close(), IDLE_MS);
    }
  }

  /** Fail outstanding calls and let the next call build a fresh index. */
  close(): void {
    clearTimeout(this.idle);
    if (SERVERS.get(this.root) === this) SERVERS.delete(this.root);
    for (const reply of this.pending.values()) reply.reject(new Error(`FFF stopped for ${this.root}`));
    if (this.child.exitCode === null) this.child.kill();
  }
}

/** FFF can skip a broken .git marker or follow a gitfile to a different worktree. */
function verifyRoot(root: string): void {
  const check = Bun.spawnSync([Bun.argv[2], "--no-update-check", "--healthcheck", root], {
    cwd: root,
    timeout: 5000,
  });
  const report = check.stdout.toString();
  const worktree = /^ +\[\+\] Git repository: (\/.*)$/m.exec(report)?.[1];
  const usesBasePath = /^ +(?:\[!\] Git repository: not found|\[\+\] Git repository: bare repository$)/m.test(report);
  if (!check.success || (!worktree && !usesBasePath)) {
    throw new Error(`Could not verify the FFF index for projectPath ${root}`);
  }
  if (worktree && realpathSync(worktree) !== root) {
    throw new Error(`FFF would index ${worktree} instead of projectPath ${root}`);
  }
}

/** A worktree may have been removed and recreated at the same path. */
function serverFor(root: string, initialize: Message): Server {
  const stat = statSync(root, { bigint: true });
  if (!stat.isDirectory()) throw new Error(`Not a directory: ${root}`);
  const identity = `${stat.dev}:${stat.ino}`;
  const cached = SERVERS.get(root);
  if (cached?.identity === identity && cached.child.exitCode === null) return cached;
  cached?.close();
  verifyRoot(root);
  const server = new Server(root, identity, initialize);
  SERVERS.set(root, server);
  return server;
}

/** Route searches by root and keep discovery available even when launched in $HOME. */
async function route(message: Message, initialize: Message, signal: AbortSignal): Promise<Message> {
  const call = message.method === "tools/call";
  const args = message.params?.arguments;
  const server = serverFor(call ? projectRoot(args?.projectPath) : "/var/empty", initialize);
  const handshake = await server.ready;
  if (message.method === "initialize") return handshake;
  if (call && args) {
    delete args.projectPath;
    if (args.cursor != null && args.cursor !== "") {
      if (typeof args.cursor !== "string" || !args.cursor.startsWith(server.prefix)) {
        throw new Error("Foreign or expired FFF cursor. Repeat the search without cursor.");
      }
      args.cursor = args.cursor.slice(server.prefix.length);
    }
  }
  const reply = await server.request(message, signal);
  if (message.method === "tools/list") {
    for (const tool of reply.result?.tools ?? []) {
      tool.inputSchema.properties.projectPath = {
        type: "string",
        description: "Absolute Git worktree root or non-Git directory for this call. Defaults to the launch directory. Repeat it with cursor.",
      };
    }
  }
  if (call) {
    for (const block of reply.result?.content ?? []) {
      block.text = block.text.replace(/(^|\n)cursor: (\d+)$/u, `$1cursor: ${server.prefix}$2`);
    }
  }
  return reply;
}

/** Keep stdin responsive to cancellation and parallel calls during initial indexing. */
async function main(): Promise<void> {
  let initialize: Message | undefined;
  const active = new Map<Id, AbortController>();
  try {
    for await (const message of messages(Bun.stdin.stream())) {
      if (message.method === "initialize") initialize = message;
      const { id } = message;
      if (id === undefined) {
        if (message.method === "notifications/cancelled" && message.params?.requestId !== undefined)
          active.get(message.params.requestId)?.abort(message);
        continue;
      }
      if (!initialize) throw new Error("Expected initialize");
      const controller = new AbortController();
      active.set(id, controller);
      void route(message, initialize, controller.signal)
        .catch((error) => ({ jsonrpc: "2.0", id, error: { code: -32602, message: error.message } }))
        .then((reply) => {
          active.delete(id);
          if (!controller.signal.aborted) console.log(JSON.stringify(reply));
        });
    }
  } finally {
    for (const server of SERVERS.values()) server.close();
  }
}

if (import.meta.main) await main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
