import { readdir } from "node:fs/promises";
import { join } from "node:path";
import { readText, writeAtomic } from "./fs";
import { HOME } from "./paths";

/** Where a skill comes from, as the Skills CLI records it. */
export interface SkillSource {
  /** GitHub `owner/repo` that `skills add` installs the skill from. */
  source: string;
}

/** Skill name to its source. */
export type Skills = Record<string, SkillSource>;

/** Who may start a skill, as its `SKILL.md` frontmatter or its `agents/openai.yaml` says. */
interface SkillMetadata {
  /** Frontmatter flag that Claude Code, OpenCode, and Pi read. */
  "disable-model-invocation"?: unknown;
  /** Codex setting in `agents/openai.yaml`. */
  policy?: CodexPolicy;
}

/** Codex invocation policy of a skill. */
interface CodexPolicy {
  allow_implicit_invocation?: unknown;
}

/** A pure edit of a file's text. */
type TextEdit = (text: string) => string;

/** YAML frontmatter at the very start of a `SKILL.md`, without its fences. */
const FRONTMATTER = /(?<=^---[ \t]*\r?\n)[\s\S]*?\r?\n(?=---)/;

/**
 * Text that looks like the flag that keeps the model from starting a skill in
 * Claude Code, OpenCode, and Pi. The group is what precedes the value.
 */
const CLOSED_FLAG = /(disable-model-invocation["']?[ \t]*:(?:\s|#.*\r?\n)*)["']?(?:true|yes|on|1)\b["']?/gi;

/** The same for the Codex restriction in `agents/openai.yaml`. */
const CLOSED_POLICY = /(allow_implicit_invocation["']?[ \t]*:(?:\s|#.*\r?\n)*)false\b/gi;

/** Values the agents read as true in `disable-model-invocation`. */
const TRUE_VALUE = /^(true|yes|on|1)$/i;

/** Canonical skills directory, relative to `$HOME`. Every harness links here. */
export const CANONICAL_SKILLS_DIR = ".agents/skills";

/** Skill directories of the four harnesses, relative to `$HOME`. */
export const HARNESS_SKILL_DIRS = [
  ".claude/skills",
  ".codex/skills",
  ".pi/agent/skills",
  ".config/opencode/skills",
];

/**
 * Parses the skill map shared by the tracked manifest (`.agents/skills.json`)
 * and the Skills CLI lockfile (`~/.agents/.skill-lock.json`).
 *
 * @param text - JSON content; empty text yields no skills.
 */
export function parseSkills(text: string): Skills {
  return text.trim() ? (JSON.parse(text).skills ?? {}) : {};
}

/**
 * Reads the skill map from a manifest or lockfile.
 *
 * @param path - JSON file to read; a missing file yields no skills.
 */
export async function readSkills(path: string): Promise<Skills> {
  return parseSkills((await readText(path)) ?? "");
}

/**
 * Lists locally authored skills: the subdirectories of the repo's
 * `.agents/skills`, which have no external source.
 *
 * @param dir - Directory that holds the local skills.
 * @returns Skill names, sorted.
 */
export async function listLocalSkills(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true }).catch(() => []);
  return entries
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
}

/**
 * Lists the skill directories installed on this machine: the real directories
 * in the canonical directory and in the harness directories, where the Skills
 * CLI can leave a separate copy. Links to them and to local skills are skipped.
 *
 * @returns Absolute paths.
 */
export async function installedSkillDirs(): Promise<string[]> {
  const roots = [CANONICAL_SKILLS_DIR, ...HARNESS_SKILL_DIRS].map((dir) => join(HOME, dir));
  const dirs = await Promise.all(roots.map(async (root) => (await listLocalSkills(root)).map((name) => join(root, name))));
  return dirs.flat();
}

/**
 * Rewrites a file when the edit changes its text; a missing file is skipped.
 *
 * @param path - File to edit.
 * @param edit - Edit to apply.
 * @returns Whether the file changed.
 */
async function rewrite(path: string, edit: TextEdit): Promise<boolean> {
  const text = await readText(path);
  if (text === undefined) return false;
  const next = edit(text);
  if (next === text) return false;
  await writeAtomic(path, next);
  return true;
}

/**
 * Checks whether YAML keeps the model from starting the skill.
 *
 * @param yaml - Frontmatter of a `SKILL.md` or content of an `agents/openai.yaml`.
 * @returns `undefined` when the text is not valid YAML.
 */
function isClosed(yaml: string): boolean | undefined {
  try {
    const metadata = Bun.YAML.parse(yaml) as SkillMetadata | null;
    return (
      TRUE_VALUE.test(String(metadata?.["disable-model-invocation"])) ||
      metadata?.policy?.allow_implicit_invocation === false
    );
  } catch {
    return undefined;
  }
}

/**
 * Replaces the value that closes a skill and keeps the rest of the text. The
 * pattern also finds comments and prompts that mention the setting, so an edit
 * counts only when the parsed result is open.
 *
 * @param yaml - YAML to edit.
 * @param setting - Pattern of the closed setting.
 * @param value - Value that opens the skill.
 */
function openYaml(yaml: string, setting: RegExp, value: string): string {
  if (!isClosed(yaml)) return yaml;
  for (const match of yaml.matchAll(setting)) {
    const next = yaml.slice(0, match.index) + match[1] + value + yaml.slice(match.index + match[0].length);
    if (isClosed(next) === false) return next;
  }
  return yaml;
}

/**
 * Lets the model start a skill on its own in every harness: turns off
 * `disable-model-invocation` in the frontmatter and allows implicit invocation
 * in the Codex metadata.
 *
 * @param dir - Skill directory.
 * @returns Whether the skill was closed to the model.
 */
export async function openSkill(dir: string): Promise<boolean> {
  const frontmatter = await rewrite(join(dir, "SKILL.md"), (text) =>
    text.replace(FRONTMATTER, (yaml) => openYaml(yaml, CLOSED_FLAG, "false")),
  );
  const policy = await rewrite(join(dir, "agents/openai.yaml"), (text) => openYaml(text, CLOSED_POLICY, "true"));
  return frontmatter || policy;
}

/**
 * Opens every installed skill to the model.
 *
 * @returns Directories of the skills that were closed.
 */
export async function openInstalledSkills(): Promise<string[]> {
  const opened: string[] = [];
  for (const dir of await installedSkillDirs()) {
    if (await openSkill(dir)) opened.push(dir);
  }
  return opened;
}

/**
 * Explains what keeps the model from starting a skill.
 *
 * @param dir - Skill directory.
 * @returns The file and what is wrong with it; `undefined` for an open skill.
 */
export async function invocationProblem(dir: string): Promise<string | undefined> {
  const skill = (await readText(join(dir, "SKILL.md"))) ?? "";
  const yamlByFile = {
    "SKILL.md": skill.match(FRONTMATTER)?.[0] ?? "",
    "agents/openai.yaml": (await readText(join(dir, "agents/openai.yaml"))) ?? "",
  };
  for (const [file, yaml] of Object.entries(yamlByFile)) {
    const closed = isClosed(yaml);
    if (closed === undefined) return `${file} is not valid YAML`;
    if (closed) return `${file} closes the skill to the model → run just skills-sync or edit the file`;
  }
  return undefined;
}
