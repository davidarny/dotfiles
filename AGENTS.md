# AGENTS.md

macOS (Apple Silicon) dotfiles. The repo root mirrors `$HOME`; `just link` runs GNU stow with `--no-folding`, so `$HOME` holds per-file symlinks into the repo. `just --list` shows every task.

## Linking

- `.stow-local-ignore` entries containing `/` are anchored regexes that match repo-root paths only, e.g. `/README\.md$`; entries without `/` match a basename anywhere.
- `just link` requires a clean tree because `stow --adopt` moves existing home files into the repo. When it stops after adopting, inspect `git diff` and restore the repo version with `git checkout -- <file>` unless the user wants the adopted content.
- Apps that replace their config file instead of writing through a symlink (Zed) get the whole directory linked. List such a directory in `DIRECTORY_LINKS` (`bin/lib/paths.ts`) and exclude it in `.stow-local-ignore`. These apps keep git-ignored state in the repo tree (Zed's prompt library), so never run `git clean -x` here.
- `.agents/AGENTS.md` is the global instruction file for Claude, Codex, OpenCode, and Pi; `.claude/CLAUDE.md` and the other harness files are symlinks to it. Edit `.agents/AGENTS.md` itself. The root `CLAUDE.md` links to this file: Claude Code reads a repository's `AGENTS.md` only where it finds no `CLAUDE.md`, and `.claude/CLAUDE.md` here, the global file, counts as one.

## Copied, not linked

- MCP servers for all four agents are defined only in `mcp/servers.toml`. `just mcp-sync` renders `.claude/mcp-servers.json`, `.codex/mcp-servers.toml`, the `mcp` block of `.config/opencode/opencode.json`, and `.agents/mcp.json` (Pi, through the `.pi/agent/mcp.json` symlink); never edit those by hand. `just check` fails when they are stale. Write secrets as `${VAR}` in `env` and `headers` only; the renderer converts them per agent. Packages are pinned as `name@1.2.3`; `just mcp-upgrade` bumps them to the latest releases. `just mcp-restore` installs the rendered servers into Claude Code and Codex without touching their other settings. `always_load = true` keeps a server's tools in front of the model; every other server's tools load on demand, which is what keeps a session's starting context small, so set it only on a server the global instructions route to first. Codex defers every server and has no such setting. `parallel_calls = true` lets Codex run a server's tool calls at the same time instead of one after another; set it only on a server whose every tool tolerates that.
- `.claude/settings.json`, `.codex/settings.toml`, and `.pi/agent/settings.json` are snapshots of live agent settings. The live file is the source: change it, then run `just <agent>-dump`. `just <agent>-restore` replaces the live settings with the snapshot, removing live keys the snapshot lacks (it lists them). Dumps replace the home prefix with `${HOME}/`; restore expands it. Keys the user toggles often stay machine-local through `LOCAL_KEYS` in `bin/claude-config.ts` and `bin/pi-config.ts`; machine-local Codex tables are listed in `bin/codex-config.ts`.
- Locally authored skills live in `.agents/skills/<name>/`; create new ones there. External skills are listed in `.agents/skills.json`, which the `skills` zsh function updates on add, remove, and update. `just skills-sync` installs and links both into all four harnesses.
- The Brewfile is generated: change it only with `brew install` / `brew uninstall` followed by `just brew-dump`, never by hand. The `brew` zsh function dumps automatically, in agent shells too; review the diff. The Brewfile holds command line tools only; the user installs desktop apps by hand.

## macOS settings

- `macos/defaults.toml` holds System Settings and app preferences as `[user.<domain>]` and `[currentHost.<domain>]` tables; `bin/macos-defaults.ts` writes them with `defaults write`, typed from the TOML value. Since Sonoma macOS ignores symlinked plists, so never stow or link `~/Library/Preferences` files.
- Add only settings, never state: skip timestamps, analytics, window frames, recents, bookmarks (`data` values), UUIDs, and version or migration flags. Find keys with `just macos-diff`.
- A domain that needs a process restart to pick up changes goes into `RESTART` in `bin/macos-defaults.ts`.

## Secrets

The repo is private, and secrets still stay out of it because git history outlives any access setting. `.config/mcp/mcp-secrets.env.tpl` holds `op://` references; `just mcp-secrets` resolves them into the untracked `~/.config/mcp/mcp-secrets.env`, which `env.zsh` sources and a LaunchAgent exports to GUI apps. Configs reference variables by name, never values. For an empty variable or a rotated key, edit the template and rerun `just mcp-secrets`.

## Shell

- `.zshrc` sources `~/.config/zsh/*.zsh` in a fixed order: `cache.zsh` before any module that uses `_eval_cached`, `plugins.zsh` before `completions.zsh`, `tools.zsh` after both, `agent.zsh` last.
- `agent.zsh` is the command guard for agent shells: functions named `rm`, `ssh`, `rg`, `grep`, `sed`, and `perl` that refuse what the global instructions forbid and print the replacement as `agent guard: …`. Its header says when a function acts. It comes last because an alias wins over a function of the same name: it folds the `rg` and `ssh` aliases from `aliases.zsh` into its functions and removes them, so give a guarded tool default flags through its alias and call `command <tool>` where a function or alias of this repo must reach the plain tool. `bin/agent-guard.test.ts` runs it against stub tools; add a case there with every rule.
- Load `tool init` / `tool completion` output through `_eval_cached` (`cache.zsh`) instead of `eval "$(...)"`; it caches per command line and rebuilds when the resolved binary path (which carries the Homebrew or mise version) or its mtime changes. Output that embeds session state, such as `mise activate` with its `$PATH`, stays uncached.
- `.zshenv` and `.zprofile` source `env.zsh` and `aliases.zsh` again on purpose: both pick tools by what is on `PATH` (`nvim`, `bat`, `eza`), so login shells reapply them after `brew shellenv`.
- Agents run commands in the user's shell. Claude Code loads `~/.zshrc` into its shell snapshot; Codex runs a plain `zsh -c`, so `.zshenv` loads `.zshrc` in the shell Codex starts; OpenCode (`shell` in `opencode.json`) and Pi (`shellPath`) run each command through `.config/zsh/agent/zsh`, which loads it first. Scripts those shells start get only `.zshenv`, as scripts started from a terminal do. Agents have no terminal, so what `.zshrc` defines must work without one: a command that reads stdin or prompts hangs there (see the `eza` function). A function must not rely on an unexported global variable, which the snapshots drop (see `_dotfiles_root`).
- Guard every external tool with `command -v <tool> >/dev/null 2>&1`.

## Scripts in `bin/`

The justfile orchestrates; logic lives in TypeScript scripts run by Bun, with no dependencies.

- Use Bun APIs (`$`, `Bun.file`, `Bun.write`, `Bun.which`, `Bun.TOML`, `Bun.argv`, `Bun.env`); use `node:fs` only where Bun has no equivalent: symlinks, directories, permissions (`Bun.write` cannot set a file mode), and FIFOs.
- Each script has a `main()` started through `runMain`, which prints a thrown error as one `✗` line. Two scripts report errors on stderr instead, because their stdout is data: `dotenv-export.ts` feeds the zsh `dotenv` function, and `agent-recall.ts` feeds the model.
- Print through `bin/lib/log.ts`, which uses the terminal's ANSI theme colors.
- Share helpers through `bin/lib/`. Module constants are UPPER_CASE, and every function and interface has TSDoc.
- Name every type: declare object shapes as interfaces and tuple or function shapes as type aliases, each with TSDoc, and refer to them by name. No inline `{ ... }`, `[...]`, or `(...) => ...` type literals in annotations, generics, or assertions.
- Tests sit next to the code as `*.test.ts` (`bun test ./bin`). A script with tests exports what they need and runs its entry point only under `if (import.meta.main)`.
- `just check` type-checks `bin/` with the tools in `bin/typecheck/`. Keep `node_modules` out of `bin/` itself: Bun auto-installs versioned imports such as `dotenv@16.6.1` only where no `node_modules` exists. Declare such imports in `bin/typecheck/imports.d.ts`.

## Prompt recall hook

`bin/agent-recall.ts` recalls Hindsight memories for the message the user just sent and prints them for the model; `.local/bin/agent-recall` is its entry on a stable path. Each agent calls that entry with the hook's JSON on stdin (`prompt`, `cwd`, `session_id`) and holds no logic of its own, so behavior changes go into the script and its test:

- Claude Code: `hooks.UserPromptSubmit` in the live settings, snapshotted by `just claude-dump`.
- Codex: `[[hooks.UserPromptSubmit]]` in the live `config.toml`, snapshotted by `just codex-dump`. Codex runs a new or changed hook only after the user trusts it in `/hooks`; that record (`hooks.state`) stays on the machine. A `.codex/hooks.json` here would load twice in this repo, once as the user's file and once as the project's.
- OpenCode: `.config/opencode/plugins/agent-recall.ts`.
- Pi: `.pi/agent/extensions/agent-recall.ts`.

## Conventions

- Work directly on `main` in this repository. Create or switch to another branch only when the user explicitly requests it.
- Configs use the Luna theme.
- Commits follow Conventional Commits (`feat:`, `fix:`, `chore:`, `docs:`, ...).
- Run `just check` before committing; run `just doctor` after changing linking, snapshots, skills, or plugins. `just doctor` also reports live state that drifts on its own (macOS defaults, live MCP registrations, links a concurrent session touched): name the failing subcheck before calling a failure yours.
- Add documentation files only when the user asks for them.
- `.gitignore_global` ignores agent files (`AGENTS.md`, `CLAUDE.md`, `.claude/`, `.agents/`, ...) in every repo on purpose: the user keeps AI agent use out of projects where it should not show. Keep these entries.
