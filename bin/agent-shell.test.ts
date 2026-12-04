/**
 * Tests `.config/zsh/agent/zsh`, the shell OpenCode and Pi run commands in,
 * with `HOME` set to a fixture whose `.zshrc` defines one function.
 */
import { afterAll, beforeAll, expect, test } from "bun:test";
import { mkdtemp, realpath, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { REPO } from "./lib/paths";

/** The wrapper under test. */
const WRAPPER = join(REPO, ".config/zsh/agent/zsh");

let home = "";

beforeAll(async () => {
  home = await realpath(await mkdtemp(join(tmpdir(), "agent-shell-")));
  await Bun.write(join(home, ".zshrc"), "function from_zshrc { print loaded }\n");
});

afterAll(async () => {
  await rm(home, { recursive: true, force: true });
});

/**
 * Runs the wrapper the way an agent does and returns its stdout.
 *
 * @param args - Arguments after the wrapper path.
 */
function run(args: string[]): string {
  const result = Bun.spawnSync({ cmd: [WRAPPER, ...args], env: { PATH: "/usr/bin:/bin", HOME: home }, stdin: "ignore" });
  return result.stdout.toString();
}

test("the agent shell wrapper loads ~/.zshrc however the agent passes the command", () => {
  // Pi passes `-c <command>`; OpenCode puts shell options first.
  expect(run(["-c", "from_zshrc"])).toBe("loaded\n");
  expect(run(["+o", "nomatch", "-c", "from_zshrc"])).toBe("loaded\n");
});

test("the agent shell wrapper applies the shell options before -c", () => {
  expect(run(["+o", "nomatch", "-c", "print -r -- $options[nomatch]"])).toBe("off\n");
});
