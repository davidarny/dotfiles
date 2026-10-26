---
name: mostbet-worktrees
description: Use for source changes in mostbet-next that need an isolated task worktree, when worktree layout, hooks, local assets, or Jira-labelled commits matter.
---

# Mostbet worktrees

Task worktrees in `mostbet-next`. Read the repository instructions and its commit guide before changing source. Preserve existing checkouts, branches, and uncommitted changes.

## Select the layout

Branch: the exact Jira key `<KEY>`, or `<KEY>-<suffix>` (kebab-case, describing the change, e.g. `MST-207625-sidebar`) when one task needs several branches at once, such as independent candidates from one investigation or a split delivery. Commits still carry `[<KEY>]`; the worktree path follows the branch name. No task branch when the key is unknown.

A branch built only to be deployed or measured, never reviewed, takes `<KEY>-measure-<suffix>`, named after the one change under test, not the stack it sits on: `MST-207625-measure-sidebar`, never `-content-sidebar`, which would grow a segment per accepted change. Record its ingredients as commit SHAs in the evidence (the base and the change applied on top) so the revision stays reproducible once the branch is gone. Delete it as soon as its candidate has a verdict; `git branch -r --list 'origin/*-measure-*'` finds leftovers.

Inspect the task base first:

- `<repo-root>/.worktrees/<KEY>` only when that revision contains `scripts/setup-worktree.sh` and `.husky/post-checkout`, and its Jest and ESLint configs ignore in-repository worktree directories. MR !3919 adds setup and hook fixes; MR !3915 adds the Jest and ESLint exclusions. Their contents exist only once they are in the selected base.
- Otherwise the direct sibling `<repo-parent>/<repo-name>-<KEY>`, which keeps legacy Jest, ESLint, and pre-commit discovery out of the additional checkout.

Create a new branch from the requested task base, normally `origin/master`, or attach the existing task branch, after inspecting `git worktree list`, the local branch, and its remote ref. Never overwrite or reuse another task's worktree.

Modern in-repository layout:

```bash
git worktree add --no-track -b <KEY> .worktrees/<KEY> origin/master
```

Legacy sibling layout:

```bash
git worktree add --no-track -b <KEY> ../<repo-name>-<KEY> origin/master
```

## Provision the worktree

Modern layout: `post-checkout` should run `scripts/setup-worktree.sh`. Verify `.husky/_/h` and `public/locales/locales.json`; if setup did not complete, run this from the worktree root and recheck:

```bash
sh scripts/setup-worktree.sh
```

The script may link `.env.local` from the main checkout; replace that link only when the task needs worktree-specific runtime values.

Legacy sibling layout: install with the `.nvmrc` Node and copy the ignored locale list from the main checkout only when missing:

```bash
mise x node@<.nvmrc-version> -- npm ci
if [ ! -f public/locales/locales.json ]; then
  mkdir -p public/locales
  cp -p ../<repo-name>/public/locales/locales.json public/locales/
fi
```

Either layout: when the main checkout has the user's `AGENTS.local.md` and the worktree lacks it, link the notes with the relative path to the main checkout (`../<repo-name>` for a sibling, `../..` inside `.worktrees/`):

```bash
ln -s <path-to-main-checkout>/AGENTS.local.md AGENTS.local.md
ln -s AGENTS.local.md CLAUDE.local.md
```

No `node_modules` symlink: in the modern layout tools find the main checkout's dependencies through parent-directory lookup; a sibling worktree uses its own install.

`.env.local` is needed only to run the app; source inspection, lint, type checking, and unit tests work without it. Inspect its file type first; if the main checkout uses a FIFO, neither read nor copy it. `$1password-handoff` creates a separate task-scoped FIFO only when runtime work needs secrets.

When selecting Jest tests manually, put the path before `--testPathIgnorePatterns` and confirm with `--listTests` before a long run.

## Set up CodeGraph

Each worktree is its own CodeGraph project (shared code-navigation rule). Before the first request:

```bash
git rev-parse --show-toplevel
codegraph status <worktree-root>
```

On a stale, borrowed, or different-worktree warning, run from the worktree, verify, and retry with the verified root as `projectPath`:

```bash
codegraph init -i
codegraph status <worktree-root>
```

## Commit from a task worktree

Before the first commit, verify the branch and that Husky is installed:

```bash
git rev-parse --abbrev-ref HEAD
test -f "$(git rev-parse --show-toplevel)/.husky/_/h"
```

Commit with the Jira key already in the subject (shared Dats.Team format `<type>: [<KEY>] <imperative lowercase summary>`):

```bash
git commit -m 'perf: [MST-207625] render promo content on the server'
```

The key sits after the colon, not in a conventional-commit scope. `jira-prepare-commit-msg@1.7.2` does not duplicate a key already in the subject, and the explicit form keeps the correct label when a legacy worktree hook reads an ignored main-checkout branch such as `master`.

Commit under the `.nvmrc` Node, `mise x node@<.nvmrc-version> -- git commit ...`: the pre-commit hook runs related Jest tests, and a newer system Node fails existing suites such as `src/__tests__/proxy.test.ts`.

Keep all hooks enabled: never `--no-verify` or `-n`. Project `SKIP_*` variables only when the user explicitly requests the matching exception.

After every commit, compare the branch key with the committed subject:

```bash
git log -1 --format='%H%n%s'
```

Success requires `[<KEY>]` in the subject, no other task key, and hooks that ran. A legacy hook can still prepend a different key when the main checkout is on another task branch: stop and report the conflict instead of bypassing hooks. Once the !3919 hook fix is in the task base, the hook reads the current worktree branch.

## Finish

Keep the worktree while it holds required evidence or unpublished task changes. At completion, `$dats-team-cleanup` removes only clean, task-owned resources and preserves the branch, MR, evidence, and unrelated worktrees.
