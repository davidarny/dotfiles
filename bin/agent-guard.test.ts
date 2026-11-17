/**
 * Tests the command guard in `.config/zsh/agent.zsh` by running it in a plain
 * `zsh -f` whose tools are stubs that only report their arguments, so nothing
 * is searched, edited, or deleted.
 */
import { afterAll, beforeAll, expect, test } from "bun:test";
import { chmod, mkdir, mkdtemp, realpath, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { REPO } from "./lib/paths";

/** The module under test. */
const MODULE = join(REPO, ".config/zsh/agent.zsh");

/** The shell OpenCode and Pi run commands in. */
const WRAPPER = join(REPO, ".config/zsh/agent/zsh");

/** Tools the guard wraps; each gets a stub on `PATH`. */
const TOOLS = ["rm", "rg", "grep", "sed", "perl", "ssh"];

/** What a command did under the guard. */
interface Outcome {
  code: number;
  stdout: string;
  stderr: string;
}

/** Environment variables of the shell under test. */
type ShellEnv = Record<string, string>;

/** The marker Claude Code sets, the default for a guarded run. */
const CLAUDE: ShellEnv = { CLAUDECODE: "1" };

let root = "";
let work = "";
let outside = "";

beforeAll(async () => {
  root = await realpath(await mkdtemp(join(tmpdir(), "agent-guard-")));
  work = join(root, "work");
  outside = join(root, "outside");
  await mkdir(join(work, "sub"), { recursive: true });
  await mkdir(outside);
  await mkdir(join(root, "stubs"));
  await Bun.write(join(work, "sub/a.txt"), "needle\n");
  await Bun.write(join(work, "f.txt"), "x\n");
  // The wrapper loads ~/.zshrc; with HOME set to the fixture, that is the guard alone.
  await Bun.write(join(root, ".zshrc"), `source ${MODULE}\n`);
  for (const tool of TOOLS) {
    const stub = join(root, "stubs", tool);
    await Bun.write(stub, `#!/bin/sh\necho "STUB ${tool} $*"\n`);
    await chmod(stub, 0o755);
  }
});

afterAll(async () => {
  await rm(root, { recursive: true, force: true });
});

/**
 * Runs a script with the guard loaded. The environment is exactly what is
 * passed, so an agent marker inherited from the shell running the tests never
 * leaks in.
 *
 * @param script - Commands to run after sourcing the module.
 * @param env - Agent markers and other variables.
 * @param flags - zsh flags before `-c`.
 */
function run(script: string, env: ShellEnv = CLAUDE, flags: string[] = ["-f"]): Outcome {
  const result = Bun.spawnSync({
    cmd: ["/bin/zsh", ...flags, "-c", `source ${MODULE}; ${script}`],
    cwd: work,
    env: { PATH: `${join(root, "stubs")}:/usr/bin:/bin`, TMPDIR: join(root, "tmp"), HOME: root, ...env },
    stdin: "ignore",
  });
  return { code: result.exitCode, stdout: result.stdout.toString(), stderr: result.stderr.toString() };
}

/**
 * Expects the guard to refuse a script before any tool runs.
 *
 * @param script - Commands an agent would type.
 * @param env - Agent markers.
 */
function expectDenied(script: string, env?: ShellEnv): void {
  const outcome = run(script, env);
  expect({ script, code: outcome.code, ran: outcome.stdout.includes("STUB") }).toEqual({ script, code: 1, ran: false });
  expect(outcome.stderr).toStartWith("agent guard: ");
}

/**
 * Expects a script to reach its tool without a word from the guard.
 *
 * @param script - Commands to run.
 * @param env - Agent markers.
 * @param flags - zsh flags before `-c`.
 */
function expectRuns(script: string, env?: ShellEnv, flags?: string[]): void {
  const outcome = run(script, env, flags);
  expect({ script, guard: outcome.stderr.includes("agent guard"), ran: outcome.stdout.includes("STUB") }).toEqual({
    script,
    guard: false,
    ran: true,
  });
}

test("rm goes through the trash, except task-owned temporary files", () => {
  expectDenied("rm -rf sub");
  expectDenied("rm f.txt");
  expectDenied("rm -f f.txt");
  expectDenied("rm -- f.txt");
  expectDenied("rm --");
  expectDenied("if true; then rm -rf sub; fi");
  expect(run("rm f.txt").stderr).toContain("`rf <path>`");

  expectRuns(`rm -- ${join(root, "tmp/secret.json")}`);
  expectRuns("rm -- /tmp/agent-guard-example");
  expectRuns("command rm -f f.txt");
});

test("rm on another host waits for the user", () => {
  expectDenied("ssh host rm -rf /opt/app");
  expectDenied("ssh host 'cd /opt && rm -f app.log'");
  expectDenied("ssh -p 2222 host 'sudo /bin/rm -r /var/tmp/x'");
  expectDenied("ssh host 'find /var/tmp/x -name a -exec rm {} +'");
  expectDenied("ssh host 'sudo -u deploy rm app.log'");
  expectDenied("ssh host 'sudo -n rm app.log'");
  expectDenied("ssh host 'sudo -nu deploy rm app.log'");
  expectDenied("ssh host 'sudo --user deploy rm app.log'");
  expectDenied("ssh host 'env LC_ALL=C rm app.log'");
  expectDenied("ssh host 'LC_ALL=C rm app.log'");
  expectDenied("ssh host 'sudo -uroot rm app.log'");
  expectDenied("ssh host 'env -i rm app.log'");
  expectDenied("ssh host 'xargs -0 rm --'");
  expectDenied(`ssh host '"/bin/rm" app.log'`);
  expectDenied("ssh -tp 2222 host 'rm app.log'");
  expectDenied(`ssh host "sh -c 'rm app.log'"`);
  expectDenied(`ssh -i "/tmp/o'neil" host 'rm app.log'`);
  expectDenied("ssh host 'which git; rm app.log'");

  expectRuns("ssh host 'env LC_ALL=C ls /opt'");
  expectRuns("ssh host 'docker compose ps'");
  expectRuns("ssh host 'docker rm -f web'");
  expectRuns(`ssh host "sh -c 'docker rm -f web'"`);
  expectRuns("ssh host 'docker run --rm alpine true'");
  expectRuns("ssh host 'ls /opt/arm; systemctl status rm-agent'");
  expectRuns("ssh host 'command -v rm'");
  expectRuns("command ssh host rm -rf /opt/app");
});

test("rg and a recursive grep leave the working tree to FFF", () => {
  expectDenied("rg needle");
  expectDenied("rg needle .");
  expectDenied("rg -n needle sub");
  expectDenied("rg -t ts needle");
  expectDenied(`rg -e ${outside}`);
  expectDenied("print x | rg needle .");
  expectDenied("rg --no-ignore needle .");
  expectDenied("rg --files");
  expectDenied("rg --files sub");
  expectDenied("print x | rg --files --max-depth 1");
  expectDenied("grep -rn needle .");
  expectDenied("grep -Rin needle sub");
  expectDenied("grep --recursive needle");
  expectDenied("print x | grep -rl needle");

  expectRuns("rg needle sub/a.txt");
  expectRuns(`rg needle ${outside}`);
  expectRuns(`rg --files ${outside}`);
  expectRuns("print needle | rg needle");
  expectRuns("print f.txt | rg f.txt");
  expectRuns("rg needle < f.txt");
  expectRuns("rg needle <<< needle");
  expectRuns("grep -n needle sub/a.txt");
  expectRuns("print needle | grep -n needle");
  expectRuns(`grep -r needle ${outside}`);
  expectRuns("grep -eerror f.txt");
  expectRuns("grep -- -r f.txt");
  expectRuns("command rg needle .");
});

test("in-place edits go through the edit tool", () => {
  expectDenied("sed -i '' 's/x/y/' f.txt");
  expectDenied("sed -Ei.bak 's/x/y/' f.txt");
  expectDenied("sed --in-place 's/x/y/' f.txt");
  expectDenied("perl -pi -e 's/x/y/' f.txt");
  expectDenied("perl -i.bak -pe 's/x/y/' f.txt");

  expectRuns("sed -n '1p' f.txt");
  expectRuns("sed -E 's/i/j/' f.txt");
  expectRuns("perl -pe 's/x/y/' f.txt");
  expectRuns("perl -Mstrict -ne 'print' f.txt");
  expectRuns("perl -MList::Util=sum -e 1");
  expectRuns("perl -F: -lane 'print' f.txt");
});

test("only a command an agent typed is guarded", () => {
  expectDenied("rm -rf sub", { CODEX_THREAD_ID: "1" });
  expectDenied("rm -rf sub", { DOTFILES_AGENT_SHELL: "1" });
  expectDenied("eval 'rm -rf sub'");

  expectRuns("rm -rf sub", {});
  expectRuns("grep -rn needle .", {});
  expectRuns("ssh host rm -rf /opt/app", {});
  expectRuns("rm -rf sub", { CODEX_THREAD_ID: "" });
  expectRuns("rm -rf sub", CLAUDE, ["-f", "-i"]);
  expectRuns("cleanup() { rm -rf sub }; cleanup");
  expectRuns("search() { grep -rn needle . }; search");
});

test("a tool that is not installed gets no wrapper", () => {
  const result = Bun.spawnSync({
    cmd: ["/bin/zsh", "-f", "-c", `source ${MODULE}; whence -w rg grep`],
    env: { PATH: "/usr/bin:/bin" },
  });
  expect(result.stdout.toString()).toBe("rg: none\ngrep: function\n");
});

test("the agent shell wrapper guards a command however the agent passes it", () => {
  const env = { PATH: "/usr/bin:/bin", HOME: root };

  // Pi passes `-c <command>`; OpenCode puts shell options first.
  for (const options of [[], ["+o", "nomatch"]]) {
    const result = Bun.spawnSync({ cmd: [WRAPPER, ...options, "-c", "grep -rn needle ."], cwd: work, env, stdin: "ignore" });
    expect({ options, code: result.exitCode, stdout: result.stdout.toString() }).toEqual({ options, code: 1, stdout: "" });
    expect(result.stderr.toString()).toStartWith("agent guard: ");
  }

  const nomatch = Bun.spawnSync({ cmd: [WRAPPER, "+o", "nomatch", "-c", "print -r -- $options[nomatch]"], cwd: work, env });
  expect(nomatch.stdout.toString()).toBe("off\n");
});

test("an alias becomes the function's default flags", () => {
  expect(run("print needle | rg needle").stdout).toBe("STUB rg needle\n");

  const aliases = "alias rg='command rg --hidden --smart-case'; alias ssh='TERM=xterm-256color command ssh'";
  const aliased = Bun.spawnSync({
    cmd: ["/bin/zsh", "-f", "-c", `${aliases}; source ${MODULE}; whence -w rg ssh; print needle | rg needle; ssh host uptime`],
    cwd: work,
    env: { PATH: `${join(root, "stubs")}:/usr/bin:/bin`, ...CLAUDE },
    stdin: "ignore",
  });
  expect(aliased.stdout.toString()).toBe(
    "rg: function\nssh: function\nSTUB rg --hidden --smart-case needle\nSTUB ssh host uptime\n",
  );
});
