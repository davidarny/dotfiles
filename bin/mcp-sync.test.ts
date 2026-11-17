import { expect, test } from "bun:test";
import type { Servers } from "./lib/mcp";
import { renderClaude, renderCodex, renderOpencode, renderPi } from "./mcp-sync";

const SERVERS: Servers = {
  local: {
    command: "bunx",
    args: ["-y", "pkg@1.0.0"],
    env: { HOST: "example.com", TOKEN: "${TOKEN}", AWS_KEY: "${OTHER_KEY}" },
    timeout: 120,
  },
  remote: {
    url: "https://example.com/mcp",
    headers: { Authorization: "Bearer ${BEARER}", "x-api-key": "${API_KEY}" },
  },
  codexOnly: { agents: ["codex"], url: "https://codex.example.com/mcp" },
  disabled: { command: "off", enabled: false },
};

test("each agent gets only its servers, and only Codex keeps disabled ones", () => {
  expect(Object.keys(JSON.parse(renderClaude(SERVERS)))).toEqual(["local", "remote"]);
  expect(Object.keys(JSON.parse(renderPi(SERVERS)).mcpServers)).toEqual(["local", "remote"]);

  const codex = Bun.TOML.parse(renderCodex(SERVERS)) as Record<string, any>;
  expect(Object.keys(codex.mcp_servers)).toEqual(["local", "remote", "codexOnly", "disabled"]);
  expect(codex.mcp_servers.disabled.enabled).toBe(false);
});

test("Codex forwards secrets by name and maps renamed ones through /bin/sh", () => {
  const { local, remote } = (Bun.TOML.parse(renderCodex(SERVERS)) as Record<string, any>).mcp_servers;

  expect(local.command).toBe("/bin/sh");
  expect(local.args).toEqual(["-c", 'AWS_KEY="$OTHER_KEY" exec "$0" "$@"', "bunx", "-y", "pkg@1.0.0"]);
  expect(local.env_vars).toEqual(["TOKEN", "OTHER_KEY"]);
  expect(local.env).toEqual({ HOST: "example.com" });
  expect(local.startup_timeout_sec).toBe(120);
  expect(local.tool_timeout_sec).toBe(120);

  expect(remote.bearer_token_env_var).toBe("BEARER");
  expect(remote.env_http_headers).toEqual({ "x-api-key": "API_KEY" });
});

test("Codex rejects a secret embedded in a longer value", () => {
  expect(() => renderCodex({ bad: { command: "x", env: { URL: "https://${HOST}/api" } } })).toThrow(
    "bad: Codex cannot embed ${VAR} in env URL",
  );
});

test("Claude keeps ${VAR} references and converts the timeout to milliseconds", () => {
  const { local, remote } = JSON.parse(renderClaude(SERVERS));

  expect(local).toMatchObject({ type: "stdio", timeout: 120_000 });
  expect(local.env.AWS_KEY).toBe("${OTHER_KEY}");
  expect(remote).toMatchObject({ type: "http", headers: { Authorization: "Bearer ${BEARER}" } });
});

test("Pi keeps ${VAR} references and the timeout in seconds", () => {
  const { local, remote } = JSON.parse(renderPi(SERVERS)).mcpServers;

  expect(local).toMatchObject({ command: "bunx", timeout: 120 });
  expect(local.env.TOKEN).toBe("${TOKEN}");
  expect(remote).toMatchObject({ headers: { "x-api-key": "${API_KEY}" } });
});

test("always_load keeps a server's tools in front of the model where the agent can", () => {
  const servers: Servers = { core: { command: "core", always_load: true }, rest: { url: "https://example.com/mcp" } };

  const claude = JSON.parse(renderClaude(servers));
  expect(claude.core.alwaysLoad).toBe(true);
  expect(claude.rest).not.toHaveProperty("alwaysLoad");

  const opencode = JSON.parse(renderOpencode(servers, "{}")).mcp;
  expect(opencode.core.codemode).toBe(false);
  expect(opencode.rest).not.toHaveProperty("codemode");

  const pi = JSON.parse(renderPi(servers)).mcpServers;
  expect(pi.core.exposure).toBe("direct");
  expect(pi.rest.exposure).toBe("deferred");

  expect(renderCodex(servers)).not.toContain("always");
});

test("parallel_calls marks a server's tools as safe to run together in Codex only", () => {
  const servers: Servers = { index: { command: "index", parallel_calls: true }, rest: { url: "https://example.com/mcp" } };

  const codex = Bun.TOML.parse(renderCodex(servers)) as Record<string, any>;
  expect(codex.mcp_servers.index.supports_parallel_tool_calls).toBe(true);
  expect(codex.mcp_servers.rest).not.toHaveProperty("supports_parallel_tool_calls");

  for (const rendered of [renderClaude(servers), renderOpencode(servers, "{}"), renderPi(servers)]) {
    expect(rendered).not.toContain("parallel");
  }
});

test("OpenCode uses {env:VAR} and keeps the rest of its config", () => {
  const config = JSON.parse(renderOpencode(SERVERS, JSON.stringify({ $schema: "s", provider: { p: {} } })));

  expect(config.provider).toEqual({ p: {} });
  expect(config.mcp.local.environment.TOKEN).toBe("{env:TOKEN}");
  expect(config.mcp.local.command).toEqual(["bunx", "-y", "pkg@1.0.0"]);
  expect(config.mcp.remote).toMatchObject({ type: "remote", oauth: false, headers: { "x-api-key": "{env:API_KEY}" } });
});
