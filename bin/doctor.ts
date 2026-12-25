/**
 * Read-only health report for this machine's dotfiles setup.
 *
 * Every check only reads the filesystem or asks a tool for its status, and
 * suggests what to run to fix a problem. Checks run concurrently and are
 * reported in a fixed order. Exits with 1 when any check fails.
 *
 * Usage: `bun doctor.ts` (run from `just doctor`).
 */
import { $ } from "bun";
import { existsSync } from "node:fs";
import { readdir, readlink, realpath } from "node:fs/promises";
import { basename, dirname, join } from "node:path";
import { isSymlink } from "./lib/fs";
import { healthProblems, hindsightApi, listAll, type MentalModel, type Operation } from "./lib/hindsight";
import { canonicalJson, readJson } from "./lib/json";
import { fail, ok, runMain, step, summary } from "./lib/log";
import { hasToken, TOKEN_REFERENCES } from "./lib/op-tokens";
import { DIRECTORY_LINKS, fromPortable, HOME, REPO, tilde } from "./lib/paths";
import {
  CANONICAL_SKILLS_DIR,
  HARNESS_SKILL_DIRS,
  installedSkillDirs,
  invocationProblem,
  listLocalSkills,
  readSkills,
} from "./lib/skills";
import { readToml } from "./lib/toml";
import { findDrift, readSettings } from "./macos-defaults";

/** Label of the LaunchAgent that publishes MCP secrets to GUI apps (see the justfile). */
const LAUNCH_AGENT = "local.dotfiles.mcp-secrets-env";

/** The 1Password SSH agent socket that `env.zsh` and `~/.ssh/config` use. */
const SSH_AGENT_SOCKET = join(HOME, "Library/Group Containers/2BUA8C4S2C.com.1password/t/agent.sock");

/** A skill link in the global instructions, e.g. `skills/show-me/SKILL.md`. */
const SKILL_LINK = /skills\/([a-z0-9-]+)\/SKILL\.md/g;

/** How many drifted macOS settings the report lists before summarizing the rest. */
const MACOS_DRIFT_SHOWN = 5;

/** Total time for reading the Hindsight server's state. */
const HINDSIGHT_TIMEOUT_MS = 5000;

/** A named check and the problems it found; no problems means it passed. */
interface CheckResult {
  /** What was verified, phrased as the healthy state. */
  label: string;
  /** One line per problem, each with a hint how to fix it. */
  problems: string[];
}

/** One health check. */
type Check = () => Promise<CheckResult>;

/** An MCP server entry as Claude Code and Codex store it. */
interface McpServer {
  /** Executable name or path; absent for HTTP servers. */
  command?: string;
  /** Codex: `false` for a registered but disabled server. */
  enabled?: boolean;
  /** Codex: working directory that relative commands resolve against. */
  cwd?: string;
  /** Command arguments. */
  args?: string[];
}

/** The part of Claude Code's `~/.claude.json` that holds user-scope MCP servers. */
interface ClaudeState {
  mcpServers?: Record<string, McpServer>;
}

/** The part of Codex's `~/.codex/config.toml` that holds MCP servers. */
interface CodexConfig {
  mcp_servers?: Record<string, McpServer>;
}

/** The global Bun manifest, `~/.bun/install/global/package.json`. */
interface BunManifest {
  dependencies?: Record<string, string>;
}

/** yazi's `package.toml`. */
interface YaziPackage {
  plugin?: YaziPlugins;
}

/** The `[plugin]` table of yazi's `package.toml`. */
interface YaziPlugins {
  deps?: YaziDependency[];
}

/** One pinned yazi plugin, e.g. `use = "yazi-rs/plugins:git"`. */
interface YaziDependency {
  use: string;
}

/**
 * Turns a tool's failure into a problem line when its output held none of
 * the lines a check looks for, so a missing or broken tool never reads as a
 * pass.
 *
 * @param tool - Tool name for the message.
 * @param exitCode - The tool's exit code.
 * @param stderr - The tool's error output.
 * @param problems - Problems parsed from the output.
 */
function toolFailure(tool: string, exitCode: number, stderr: string, problems: string[]): string[] {
  if (exitCode === 0 || problems.length) return problems;
  const reason = stderr.trim().split("\n").at(-1) || `exited with ${exitCode}`;
  return [`${tool} failed: ${reason}`];
}

/**
 * Lists every directory of the repo that holds tracked files, with all of its
 * ancestors. Stow only creates links in the matching home directories, so
 * these are the only places a stale repo link can be.
 */
async function trackedDirs(): Promise<string[]> {
  const dirs = new Set<string>(["."]);
  for (const file of (await $`git ls-files`.cwd(REPO).text()).split("\n")) {
    for (let dir = dirname(file); dir !== "."; dir = dirname(dir)) dirs.add(dir);
  }
  return [...dirs];
}

/**
 * Stow links from the repo are all in place and none are blocked by existing
 * files. A dry run of `stow` lists each missing link as `LINK:`.
 */
async function checkStowLinks(): Promise<CheckResult> {
  const { stdout, stderr, exitCode } = await $`stow --no --verbose --no-folding --target=${HOME} .`.cwd(REPO).quiet().nothrow();
  const problems = `${stdout}${stderr}`
    .split("\n")
    .filter((line) => /^LINK|conflict|existing target/.test(line))
    .map((line) => `${line.trim()} → run just link`);

  return { label: "Stow links in place", problems: toolFailure("stow", exitCode, stderr.toString(), problems) };
}

/** No symlink into the repo points at a file that no longer exists. */
async function checkBrokenLinks(): Promise<CheckResult> {
  const repoName = `${basename(REPO)}/`;
  const problems: string[] = [];

  for (const dir of await trackedDirs()) {
    const entries = await readdir(join(HOME, dir), { withFileTypes: true }).catch(() => []);
    for (const entry of entries.filter((entry) => entry.isSymbolicLink())) {
      const path = join(HOME, dir, entry.name);
      // existsSync follows the link and, unlike Bun.file(), also accepts directories.
      if ((await readlink(path)).includes(repoName) && !existsSync(path)) {
        problems.push(`${tilde(path)} is broken → remove it or run just link`);
      }
    }
  }

  return { label: "No broken repo symlinks", problems };
}

/** Every directory in `DIRECTORY_LINKS` links to the repo as a whole. */
async function checkDirectoryLinks(): Promise<CheckResult> {
  const problems: string[] = [];
  for (const relativePath of DIRECTORY_LINKS) {
    const path = join(HOME, relativePath);
    const target = await realpath(path).catch(() => "");
    if (!(await isSymlink(path)) || target !== join(REPO, relativePath)) {
      problems.push(`${tilde(path)} is not a directory symlink → run just link`);
    }
  }

  return { label: "Config directories linked", problems };
}

/** Every variable from the secrets template has a non-empty resolved value. */
async function checkMcpSecrets(): Promise<CheckResult> {
  const label = "MCP secrets resolved";
  const secretsPath = join(HOME, ".config/mcp/mcp-secrets.env");
  const secrets = Bun.file(secretsPath);
  if (!(await secrets.exists())) {
    return { label, problems: [`${tilde(secretsPath)} is missing → run just mcp-secrets`] };
  }

  const exported = /^export ([A-Za-z_][A-Za-z0-9_]*)=(.*)$/gm;
  const template = await Bun.file(join(REPO, ".config/mcp/mcp-secrets.env.tpl")).text();
  const values = new Map(
    [...(await secrets.text()).matchAll(exported)].map(([, name, value]) => [name, value.replace(/^['"]|['"]$/g, "")]),
  );
  const problems = [...template.matchAll(exported)]
    .map(([, name]) => name)
    .filter((name) => !values.get(name)?.trim())
    .map((name) => `${name} is empty → run just mcp-secrets`);

  return { label, problems };
}

/** Everything in the Brewfile is installed. */
async function checkBrewfile(): Promise<CheckResult> {
  const { stdout, stderr, exitCode } = await $`brew bundle check --file=Brewfile --verbose --no-upgrade`.cwd(REPO).quiet().nothrow();
  const problems = stdout
    .toString()
    .split("\n")
    .filter((line) => line.startsWith("→"))
    .map((line) => `${line.slice(1).trim()} → run just brew-install`);

  return { label: "Brewfile dependencies installed", problems: toolFailure("brew", exitCode, stderr.toString(), problems) };
}

/**
 * Reports an MCP server whose command is missing.
 *
 * @param agent - Agent the server is registered in, for the message.
 * @param name - Server name.
 * @param server - Server entry.
 * @returns A problem line, or `undefined` when the command exists.
 */
function missingCommand(agent: string, name: string, { command, args = [] }: McpServer): string | undefined {
  // mcp-sync wraps a Codex server in `/bin/sh -c '... exec "$0" "$@"' <command>` to rename variables.
  const real = command === "/bin/sh" && args[0] === "-c" ? args[2] : command;
  if (!real) return undefined;

  const found = real.includes("/") ? existsSync(real) : Bun.which(real) !== null;
  return found ? undefined : `${agent} ${name}: ${real} not found → reinstall it or run just mcp-restore`;
}

/**
 * Reads a tracked snapshot with the `${HOME}/` placeholder expanded, as
 * restore writes it.
 *
 * @param path - Snapshot path relative to the repo.
 */
async function readSnapshot(path: string): Promise<string> {
  return fromPortable(await Bun.file(join(REPO, path)).text());
}

/**
 * The live Claude Code and Codex MCP servers match the snapshots rendered from
 * `mcp/servers.toml`. Codex may also run servers of its own, so only the
 * snapshot's servers are compared there.
 */
async function checkMcpRestored(): Promise<CheckResult> {
  const [claude, codex, claudeSnapshot, codexSnapshot] = await Promise.all([
    readJson<ClaudeState>(join(HOME, ".claude.json")),
    readToml<CodexConfig>(join(HOME, ".codex/config.toml")),
    readSnapshot(".claude/mcp-servers.json"),
    readSnapshot(".codex/mcp-servers.toml"),
  ]);
  const problems: string[] = [];

  if (canonicalJson(claude?.mcpServers ?? {}) !== canonicalJson(JSON.parse(claudeSnapshot))) {
    problems.push("Claude Code MCP servers differ from mcp/servers.toml → quit Claude and run just mcp-restore");
  }

  const codexServers = (Bun.TOML.parse(codexSnapshot) as CodexConfig).mcp_servers ?? {};
  const stale = Object.keys(codexServers).filter(
    (name) => canonicalJson(codex?.mcp_servers?.[name]) !== canonicalJson(codexServers[name]),
  );
  if (stale.length) {
    problems.push(`Codex MCP servers differ from mcp/servers.toml: ${stale.join(", ")} → quit Codex and run just mcp-restore`);
  }

  return { label: "Agent MCP configs restored", problems };
}

/** The command of every enabled Claude Code and Codex MCP server exists. */
async function checkMcpCommands(): Promise<CheckResult> {
  const [claude, codex] = await Promise.all([
    readJson<ClaudeState>(join(HOME, ".claude.json")),
    readToml<CodexConfig>(join(HOME, ".codex/config.toml")),
  ]);

  const problems = [
    ...Object.entries(claude?.mcpServers ?? {}).map(([name, server]) => missingCommand("claude", name, server)),
    ...Object.entries(codex?.mcp_servers ?? {})
      // Disabled servers and app-relative commands are not ours to check.
      .filter(([, server]) => server.enabled !== false && !server.cwd)
      .map(([name, server]) => missingCommand("codex", name, server)),
  ].filter((problem) => problem !== undefined);

  return { label: "MCP server commands exist", problems };
}

/**
 * The Hindsight memory server answers, no operation failed lately, and no
 * mental model is stuck on a failed refresh. A read that does not finish is a
 * problem too, so a slow or unreachable server never reads as healthy.
 */
async function checkHindsight(): Promise<CheckResult> {
  const label = "Hindsight memory healthy";
  try {
    const api = await hindsightApi();
    const signal = AbortSignal.timeout(HINDSIGHT_TIMEOUT_MS);
    const [failed, models] = await Promise.all([
      listAll<Operation>(api, "/operations?status=failed", "operations", signal),
      listAll<MentalModel>(api, "/mental-models?detail=metadata", "items", signal),
    ]);
    return { label, problems: healthProblems(failed, models, new Date()) };
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    return { label, problems: [`the check did not complete: ${reason} → see the ai-memory skill`] };
  }
}

/**
 * Every skill that the global instructions (`AGENTS.md` and its
 * `references/`) link, the manifest lists, or the repo authors has a
 * `SKILL.md` in the canonical directory and in all harnesses, and the model may
 * start every installed or authored skill on its own.
 */
async function checkSkills(): Promise<CheckResult> {
  const referenced: string[] = [];
  for await (const path of new Bun.Glob("{AGENTS.md,references/*.md}").scan(join(REPO, ".agents"))) {
    const doc = await Bun.file(join(REPO, ".agents", path)).text();
    referenced.push(...[...doc.matchAll(SKILL_LINK)].map(([, name]) => name));
  }
  const listed = Object.keys(await readSkills(join(REPO, ".agents/skills.json")));
  const local = await listLocalSkills(join(REPO, ".agents/skills"));
  const skills = [...new Set([...referenced, ...listed, ...local])];

  const problems: string[] = [];
  for (const skill of skills) {
    for (const dir of [CANONICAL_SKILLS_DIR, ...HARNESS_SKILL_DIRS]) {
      if (!(await Bun.file(join(HOME, dir, skill, "SKILL.md")).exists())) {
        problems.push(`~/${dir}/${skill} is missing → run just skills-sync`);
      }
    }
  }
  for (const dir of [...(await installedSkillDirs()), ...local.map((skill) => join(REPO, ".agents/skills", skill))]) {
    const problem = await invocationProblem(dir);
    if (problem) problems.push(`${tilde(dir)}/${problem}`);
  }

  return { label: `${skills.length} skills in all harnesses`, problems };
}

/**
 * Reads the tool names from `mise ls --json` output, an object keyed by tool.
 *
 * @param json - Command output; empty output means no tools.
 * @returns Tool names, or `undefined` when the output is not JSON.
 */
function miseToolNames(json: string): string[] | undefined {
  try {
    return Object.keys(JSON.parse(json || "{}"));
  } catch {
    return undefined;
  }
}

/** Every runtime pinned in the mise config is installed. */
async function checkMiseRuntimes(): Promise<CheckResult> {
  const label = "mise runtimes installed";
  const { stdout, exitCode } = await $`mise ls --missing --json`.cwd(HOME).quiet().nothrow();
  const missing = exitCode === 0 ? miseToolNames(stdout.toString()) : undefined;
  if (!missing) return { label, problems: ["mise ls --missing failed → run it to see why"] };
  return { label, problems: missing.map((tool) => `${tool} is missing → run just mise-install`) };
}

/** Every global Bun package in the stowed manifest is installed. */
async function checkBunPackages(): Promise<CheckResult> {
  const globalDir = join(HOME, ".bun/install/global");
  const manifest = await readJson<BunManifest>(join(globalDir, "package.json"));
  const problems: string[] = [];
  for (const name of Object.keys(manifest?.dependencies ?? {})) {
    if (!(await Bun.file(join(globalDir, "node_modules", name, "package.json")).exists())) {
      problems.push(`${name} is missing → run just bun-sync`);
    }
  }
  return { label: "Global Bun packages installed", problems };
}

/** The LaunchAgent that publishes MCP secrets to GUI apps is loaded. */
async function checkLaunchAgent(): Promise<CheckResult> {
  const { exitCode } = await $`launchctl print gui/${process.getuid!()}/${LAUNCH_AGENT}`.quiet().nothrow();
  return {
    label: "MCP secrets LaunchAgent loaded",
    problems: exitCode === 0 ? [] : [`${LAUNCH_AGENT} is not loaded → run just mcp-launchagent`],
  };
}

/** The 1Password SSH agent answers and offers keys. */
async function checkSshAgent(): Promise<CheckResult> {
  const label = "1Password SSH agent ready";
  // ssh-add -l exits 1 when the agent has no keys and 2 when it cannot reach the agent.
  const { exitCode } = await $`ssh-add -l`.env({ ...Bun.env, SSH_AUTH_SOCK: SSH_AGENT_SOCKET }).quiet().nothrow();
  if (exitCode === 0) return { label, problems: [] };
  if (exitCode === 1) {
    return { label, problems: ["the agent offers no keys → add keys to the vaults in ~/.config/1Password/ssh/agent.toml"] };
  }
  return { label, problems: ["the agent does not answer → enable it in 1Password, Settings, Developer"] };
}

/** The login keychain holds the service account tokens `op-agent` uses. */
async function checkOpTokens(): Promise<CheckResult> {
  const problems: string[] = [];
  for (const vault of Object.keys(TOKEN_REFERENCES)) {
    if (!(await hasToken(vault))) problems.push(`no token for the vault ${vault} → run just op-tokens`);
  }
  return { label: "1Password service account tokens saved", problems };
}

/** gh is signed in, so it can clone and call the GitHub API. */
async function checkGhAuth(): Promise<CheckResult> {
  const label = "gh signed in";
  if (!Bun.which("gh")) return { label, problems: ["gh is not installed → run just brew-install"] };
  const { exitCode } = await $`gh auth status`.quiet().nothrow();
  return { label, problems: exitCode === 0 ? [] : ["gh is not signed in → run gh auth login"] };
}

/** TPM is cloned, so tmux can load its plugins. */
async function checkTpm(): Promise<CheckResult> {
  const installed = await Bun.file(join(HOME, ".tmux/plugins/tpm/tpm")).exists();
  return {
    label: "TPM installed",
    problems: installed ? [] : ["~/.tmux/plugins/tpm is missing → start tmux once; tmux.conf installs it"],
  };
}

/** Every yazi plugin pinned in package.toml or authored in the repo is installed. */
async function checkYaziPlugins(): Promise<CheckResult> {
  const pkg = await readToml<YaziPackage>(join(REPO, ".config/yazi/package.toml"));
  // `owner/plugins:git` installs as git.yazi, `owner/name.yazi` as name.yazi.
  const pinned = (pkg?.plugin?.deps ?? []).map(({ use }) => {
    const name = use.includes(":") ? use.split(":").at(-1)! : use.split("/").at(-1)!;
    return name.endsWith(".yazi") ? name : `${name}.yazi`;
  });
  const authored = (await readdir(join(REPO, ".config/yazi/plugins"), { withFileTypes: true }))
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name);

  const problems: string[] = [];
  for (const plugin of [...pinned, ...authored]) {
    if (!existsSync(join(HOME, ".config/yazi/plugins", plugin))) {
      problems.push(`${plugin} is missing → run just yazi-plugins`);
    }
  }

  return { label: "yazi plugins installed", problems };
}

/** Every setting in `macos/defaults.toml` has its value on this machine. */
async function checkMacosDefaults(): Promise<CheckResult> {
  const drift = await findDrift(await readSettings());
  const problems = drift
    .slice(0, MACOS_DRIFT_SHOWN)
    .map(({ scope, domain, key }) => `${scope === "currentHost" ? "currentHost " : ""}${domain} ${key} differs → run just macos`);
  if (drift.length > MACOS_DRIFT_SHOWN) problems.push(`and ${drift.length - MACOS_DRIFT_SHOWN} more → run just macos-check`);
  return { label: "macOS settings applied", problems };
}

/** Every check, in report order. */
const CHECKS = [
  checkStowLinks,
  checkBrokenLinks,
  checkDirectoryLinks,
  checkMcpSecrets,
  checkLaunchAgent,
  checkBrewfile,
  checkMiseRuntimes,
  checkBunPackages,
  checkMcpRestored,
  checkMcpCommands,
  checkHindsight,
  checkSkills,
  checkSshAgent,
  checkOpTokens,
  checkGhAuth,
  checkTpm,
  checkYaziPlugins,
  checkMacosDefaults,
];

/**
 * Runs one check, turning an error it throws into a failed result so one
 * broken check never hides the others.
 *
 * @param check - Check to run.
 */
async function runCheck(check: Check): Promise<CheckResult> {
  try {
    return await check();
  } catch (error) {
    const label = check.name.replace(/^check/, "").replace(/([a-z])([A-Z])/g, "$1 $2");
    return { label: `${label} check`, problems: [error instanceof Error ? error.message : String(error)] };
  }
}

/** Runs every check concurrently and reports them in order. */
async function main(): Promise<void> {
  step("Dotfiles doctor");

  const results = await Promise.all(CHECKS.map(runCheck));
  for (const { label, problems } of results) {
    if (problems.length) fail(label, problems);
    else ok(label);
  }

  const failed = results.filter(({ problems }) => problems.length).length;
  summary(failed ? `${failed} of ${results.length} checks failed` : `All ${results.length} checks passed`, failed === 0);
  process.exitCode = failed ? 1 : 0;
}

await runMain(main);
