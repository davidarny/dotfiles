/**
 * Tests that installed skills stay open to the model: the text edits, the
 * script over a fixture `HOME`, and the `skills` zsh wrapper around a CLI that
 * restores the restriction and then fails.
 */
import { afterEach, beforeEach, expect, test } from "bun:test";
import { chmod, mkdir, mkdtemp, realpath, rm, symlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { REPO } from "./lib/paths";
import { invocationProblem, openSkill } from "./lib/skills";

/** A skill only the user may start; its body also mentions the flag. */
const CLOSED_SKILL = `---
name: sample
disable-model-invocation: true
description: Sample.
---

disable-model-invocation: true
`;

/** The same skill after it was opened. */
const OPEN_SKILL = CLOSED_SKILL.replace("disable-model-invocation: true", "disable-model-invocation: false");

/** Codex metadata that keeps the model from starting the skill. */
const CLOSED_CODEX = "interface:\n  display_name: Sample\npolicy:\n  allow_implicit_invocation: false\n";

let home = "";

beforeEach(async () => {
  home = await realpath(await mkdtemp(join(tmpdir(), "skills-open-")));
});

afterEach(async () => {
  await rm(home, { recursive: true, force: true });
});

test("opens a closed skill and leaves the body alone", async () => {
  await Bun.write(join(home, "SKILL.md"), CLOSED_SKILL);
  await Bun.write(join(home, "agents/openai.yaml"), CLOSED_CODEX);
  expect(await invocationProblem(home)).toStartWith("SKILL.md closes the skill");

  expect(await openSkill(home)).toBe(true);

  expect(await Bun.file(join(home, "SKILL.md")).text()).toBe(OPEN_SKILL);
  expect(await Bun.file(join(home, "agents/openai.yaml")).text()).toBe(CLOSED_CODEX.replace("false", "true"));
  expect(await invocationProblem(home)).toBeUndefined();
  expect(await openSkill(home)).toBe(false);
});

test("opens settings whose value follows a comment on the next line", async () => {
  await Bun.write(join(home, "SKILL.md"), CLOSED_SKILL.replace("invocation: true", "invocation: # Manual.\n  true"));
  await Bun.write(join(home, "agents/openai.yaml"), CLOSED_CODEX.replace(" false", " # Manual.\n    false"));

  expect(await openSkill(home)).toBe(true);

  expect(await invocationProblem(home)).toBeUndefined();
});

test("changes the policy and not the text that mentions it", async () => {
  const before = `# allow_implicit_invocation: false
interface:
  default_prompt: "allow_implicit_invocation: false"
policy:
  note: |
    allow_implicit_invocation: false
  allow_implicit_invocation: `;
  await Bun.write(join(home, "agents/openai.yaml"), `${before}false\n`);

  expect(await openSkill(home)).toBe(true);

  expect(await Bun.file(join(home, "agents/openai.yaml")).text()).toBe(`${before}true\n`);
  expect(await openSkill(home)).toBe(false);
});

test("names the file whose YAML does not parse", async () => {
  await Bun.write(join(home, "SKILL.md"), OPEN_SKILL);
  await Bun.write(join(home, "agents/openai.yaml"), "interface:\n  short_description: Use when: asked\n");

  expect(await invocationProblem(home)).toBe("agents/openai.yaml is not valid YAML");
});

test("reports a restriction in the Codex metadata alone", async () => {
  await Bun.write(join(home, "SKILL.md"), OPEN_SKILL);
  await Bun.write(join(home, "agents/openai.yaml"), "policy: { allow_implicit_invocation: False }\n");

  expect(await invocationProblem(home)).toStartWith("agents/openai.yaml closes the skill");
});

test("the script opens canonical skills and separate harness copies, and leaves linked skills alone", async () => {
  const canonical = join(home, ".agents/skills/canonical/SKILL.md");
  const copy = join(home, ".claude/skills/copy/SKILL.md");
  const local = join(home, "repo/local/SKILL.md");
  for (const path of [canonical, copy, local]) await Bun.write(path, CLOSED_SKILL);
  await symlink(join(home, "repo/local"), join(home, ".agents/skills/local"));

  const run = Bun.spawnSync({
    cmd: [process.execPath, join(REPO, "bin/skills-open.ts")],
    env: { PATH: "/usr/bin:/bin", HOME: home },
  });

  expect(run.exitCode).toBe(0);
  expect(await Bun.file(canonical).text()).toBe(OPEN_SKILL);
  expect(await Bun.file(copy).text()).toBe(OPEN_SKILL);
  expect(await Bun.file(local).text()).toBe(CLOSED_SKILL);
});

test("the skills wrapper opens what a failed command changed and keeps its exit status", async () => {
  const skill = join(home, ".agents/skills/sample/SKILL.md");
  await Bun.write(join(home, "closed.md"), CLOSED_SKILL);
  await Bun.write(join(home, "bin/skills"), `#!/bin/sh\nmkdir -p "$(dirname "${skill}")"\ncp "${home}/closed.md" "${skill}"\nexit 3\n`);
  await chmod(join(home, "bin/skills"), 0o755);
  await symlink(process.execPath, join(home, "bin/bun"));
  // The wrapper finds the repo through this link. Without a lockfile it skips the manifest.
  await mkdir(join(home, ".config/zsh"), { recursive: true });
  await symlink(join(REPO, ".config/zsh/functions.zsh"), join(home, ".config/zsh/functions.zsh"));

  const run = Bun.spawnSync({
    cmd: ["/bin/zsh", "-fec", "source ~/.config/zsh/functions.zsh; skills update"],
    env: { PATH: `${home}/bin:/usr/bin:/bin`, HOME: home },
    stdin: "ignore",
  });

  expect(run.exitCode).toBe(3);
  expect(run.stdout.toString()).toBe("");
  expect(await Bun.file(skill).text()).toBe(OPEN_SKILL);
});
