import { expect, test } from "bun:test";
import { $ } from "bun";
import { mkdir, mkdtemp, rename, rm, symlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { messages, type Message } from "./fff-mcp";
import { REPO } from "./lib/paths";

const INITIALIZE = { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "test", version: "1" } };

/** Reads one response from the proxy, failing on an unexpected EOF. */
async function receive(reader: AsyncGenerator<Message>): Promise<Message> {
  const next = await reader.next();
  if (next.done) throw new Error("FFF proxy closed stdout");
  return next.value;
}

test("discovery works at home and the implicit Git root cannot widen a search to home", async () => {
  const parent = await mkdtemp(join(tmpdir(), "fff-home-"));
  const home = join(parent, "home");
  const nested = join(home, "nested");
  try {
    await $`git init -q ${home}`;
    await mkdir(nested);
    const broken = join(home, "broken");
    await mkdir(join(broken, ".git"), { recursive: true });
    for (const cwd of [parent, home, nested, broken]) {
      const proxy = Bun.spawn([process.execPath, "--no-env-file", "fff-mcp.ts", "/opt/homebrew/bin/fff-mcp", cwd], {
        cwd: import.meta.dir,
        env: { ...Bun.env, HOME: home, XDG_STATE_HOME: home },
        stdin: "pipe",
        stdout: "pipe",
        stderr: "inherit",
      });
      const reader = messages(proxy.stdout);
      try {
        proxy.stdin.write(JSON.stringify({ jsonrpc: "2.0", id: 0, method: "initialize", params: INITIALIZE }) + "\n");
        proxy.stdin.flush();
        expect((await receive(reader)).result).toBeDefined();
        proxy.stdin.write('{"jsonrpc":"2.0","method":"notifications/initialized"}\n');
        const params = { name: "grep", arguments: { query: "marker" } };
        proxy.stdin.write(JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params }) + "\n");
        proxy.stdin.flush();
        expect((await receive(reader)).error?.message).toContain("projectPath");
      } finally {
        proxy.stdin.end();
        expect(await proxy.exited).toBe(0);
      }
    }
  } finally {
    await rm(parent, { recursive: true, force: true });
  }
});

test("one MCP connection isolates concurrent worktrees, cursors and replaced directories", async () => {
  const dir = await mkdtemp(join(tmpdir(), "fff-test-"));
  const main = join(dir, "main");
  const other = join(dir, "linked tree");
  try {
    await $`git init -q ${main}`;
    await $`git -C ${main} -c core.hooksPath=/dev/null -c commit.gpgsign=false -c user.name=Test -c user.email=test@example.invalid commit -q --allow-empty -m fixture`;
    await $`git -C ${main} -c core.hooksPath=/dev/null worktree add -q --detach ${other}`;
    await Bun.write(join(main, "marker.txt"), "fffmarker primary");
    await Bun.write(join(other, "marker.txt"), "fffmarker sibling");
    for (const suffix of ["one", "two", "three"]) await Bun.write(join(other, `page-${suffix}.txt`), "page");
    await symlink(other, join(dir, "alias"));
    await mkdir(join(main, "nested"));
    await Bun.write(join(main, "bunfig.toml"), 'preload = ["./missing.ts"]');

    const proxy = Bun.spawn([join(REPO, ".local/bin/fff-worktrees"), "/opt/homebrew/bin/fff-mcp"], {
      cwd: main,
      env: { ...Bun.env, PATH: "/usr/bin:/bin", XDG_STATE_HOME: dir },
      stdin: "pipe",
      stdout: "pipe",
      stderr: "inherit",
    });
    const reader = messages(proxy.stdout);
    /** Sends a request without waiting, so the first calls can race. */
    function send(id: number | string | undefined, method: string, params: Record<string, unknown>): void {
      proxy.stdin.write(JSON.stringify({ jsonrpc: "2.0", id, method, params }) + "\n");
      proxy.stdin.flush();
    }

    try {
      send(0, "initialize", INITIALIZE);
      expect((await receive(reader)).result).toBeDefined();
      send(undefined, "notifications/initialized", {});
      send(1, "tools/list", {});
      const tools = (await receive(reader)).result!.tools!;
      for (const name of ["find_files", "grep", "multi_grep"]) {
        const schema = tools.find((tool) => tool.name === name)!.inputSchema;
        expect(schema.properties.projectPath).toMatchObject({ type: "string" });
        expect(schema.required).toContain(name === "multi_grep" ? "patterns" : "query");
        expect(schema.required).not.toContain("projectPath");
      }

      send("cancel", "tools/call", { name: "grep", arguments: { query: "fffmarker" } });
      send(undefined, "notifications/cancelled", { requestId: "cancel" });
      send("main", "tools/call", { name: "grep", arguments: { query: "fffmarker", cursor: "" } });
      send(2, "tools/call", { name: "multi_grep", arguments: { projectPath: other, patterns: ["fffmarker"] } });
      const page = { query: "page-", maxResults: 1, projectPath: other };
      send(3, "tools/call", { name: "find_files", arguments: page });
      const results = new Map<string | number, string>();
      for (let i = 0; i < 3; i++) {
        const reply = await receive(reader);
        results.set(reply.id!, reply.result!.content![0].text);
      }
      expect(results.get("main")).toContain("fffmarker primary");
      expect(results.get(2)).toContain("fffmarker sibling");
      const first = results.get(3)!;
      const cursor = first.match(/cursor: (\S+)/)![1];
      send(4, "tools/call", { name: "find_files", arguments: { ...page, cursor, projectPath: main } });
      expect((await receive(reader)).error?.message).toContain("cursor");
      send(5, "tools/call", { name: "find_files", arguments: { ...page, cursor, projectPath: join(dir, "alias") } });
      const second = (await receive(reader)).result!.content![0].text;
      expect(second).toContain("page-");
      expect(second).not.toContain(first.match(/page-\w+\.txt/)![0]);

      for (const projectPath of ["", null, ".", join(dir, "missing"), join(main, "nested"), join(main, "marker.txt")]) {
        send(`invalid-${projectPath}`, "tools/call", { name: "grep", arguments: { query: "fffmarker", projectPath } });
        expect((await receive(reader)).error).toBeDefined();
      }
      await rename(other, join(dir, "old"));
      await mkdir(other);
      await Bun.write(join(other, "new.txt"), "fffmarker replacement");
      send(7, "tools/call", { name: "grep", arguments: { query: "fffmarker", projectPath: other } });
      expect((await receive(reader)).result!.content![0].text).toContain("fffmarker replacement");
      send(8, "tools/call", { name: "find_files", arguments: { ...page, cursor } });
      expect((await receive(reader)).error?.message).toContain("cursor");
    } finally {
      proxy.stdin.end();
      expect(await proxy.exited).toBe(0);
    }
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}, 15000);
