/**
 * Tests `.local/bin/op-agent` with a fake `op` on `PATH`. The script calls the
 * real `/usr/bin/security`, so only the paths that end before it, or without a
 * token, run here; the `run` rewriting is tested with that call replaced.
 */
import { afterAll, beforeAll, expect, test } from "bun:test";
import { chmod, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { REPO } from "./lib/paths";

let dir = "";

/** Exit status and output of one `op-agent` call. */
interface Outcome {
  exitCode: number;
  stdout: string;
  stderr: string;
}

beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), "op-agent-"));
  const script = await Bun.file(join(REPO, ".local/bin/op-agent")).text();
  const files = {
    "op-agent": script.replace("/usr/bin/security", join(dir, "security")),
    // Knows one vault, as the keychain would.
    security: `#!/bin/sh\ncase "$*" in *"op-service-account:Agents "*) echo ops_fake ;; *) exit 44 ;; esac\n`,
    // Prints whether it got the token, then runs what follows -- for op run.
    op: `#!/bin/sh\necho "op token=$OP_SERVICE_ACCOUNT_TOKEN args=$*"\n[ "$1" = run ] || exit 7\nwhile [ "$1" != -- ]; do shift; done\nshift\nexec "$@"\n`,
  };
  for (const [name, text] of Object.entries(files)) {
    await Bun.write(join(dir, name), text);
    await chmod(join(dir, name), 0o755);
  }
});

afterAll(async () => {
  await rm(dir, { recursive: true, force: true });
});

/**
 * Runs the script with the fixture `PATH`.
 *
 * @param args - Arguments of `op-agent`.
 */
function opAgent(...args: string[]): Outcome {
  const env = { PATH: `${dir}:/usr/bin:/bin`, HOME: dir, USER: "tester" };
  const result = Bun.spawnSync({ cmd: [join(dir, "op-agent"), ...args], env, stdin: "ignore" });
  return { exitCode: result.exitCode, stdout: result.stdout.toString(), stderr: result.stderr.toString() };
}

test("op-agent gives op the vault's token and passes its arguments and exit status through", () => {
  const { exitCode, stdout } = opAgent("Agents", "read", "op://Agents/My item/credential");
  expect(stdout).toBe("op token=ops_fake args=read op://Agents/My item/credential\n");
  expect(exitCode).toBe(7);
});

test("the command op run starts does not get the token", () => {
  const { stdout } = opAgent("Agents", "run", "--no-masking", "--", "sh", "-c", 'echo "child=[$OP_SERVICE_ACCOUNT_TOKEN] $1"', "sh", "a -- b");
  expect(stdout).toContain("op token=ops_fake args=run --no-masking -- ");
  expect(stdout).toEndWith("child=[] a -- b\n");
});

test("op run without a command is refused, since env alone would print the secrets", () => {
  for (const args of [["run"], ["run", "--no-masking"], ["run", "--"]]) {
    const { exitCode, stdout, stderr } = opAgent("Agents", ...args);
    expect(exitCode).toBe(2);
    expect(stdout).toBe("");
    expect(stderr).toContain("put the command after --");
  }
});

test("a vault without a token fails with a hint and never reaches op", () => {
  const { exitCode, stdout, stderr } = opAgent("Personal", "read", "op://Personal/x/y");
  expect(exitCode).toBe(1);
  expect(stdout).toBe("");
  expect(stderr).toContain("just op-tokens");
});
