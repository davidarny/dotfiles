/**
 * Lets the model start every installed skill on its own.
 *
 * Some upstream skills allow only the user to start them, and the Skills CLI
 * restores that restriction on every install and update, also when the command
 * fails halfway. The `skills` zsh wrapper and `just upgrade-skills` therefore
 * run this after the CLI whatever its exit status.
 *
 * Usage: `bun skills-open.ts`.
 */
import { ok, runMain } from "./lib/log";
import { tilde } from "./lib/paths";
import { openInstalledSkills } from "./lib/skills";

/** Opens the installed skills and prints the ones that were closed. */
async function main(): Promise<void> {
  for (const dir of await openInstalledSkills()) ok("Opened to the model", tilde(dir));
}

// Tests run the script over a fixture HOME; an import must not touch the installed skills.
if (import.meta.main) await runMain(main);
