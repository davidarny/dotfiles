---
name: dats-team-cleanup
description: Clean up task-owned resources and restore task-switched checkouts when finishing Dats.Team work.
---

# Dats.Team Cleanup

Use before the final response for Dats.Team work, regardless of the current directory. Operate only on recorded task-owned resources and their source repositories. If none were created or changed, finish without a cleanup disclaimer.

## Ownership

Track in-session:

- named `agent-browser` sessions created for this task, including namespace;
- each task-created worktree's source repository, branch, and exact path: either the direct sibling `<repo-name>-<KEY>[-<suffix>]` or `<repo-root>/.worktrees/<KEY>[-<suffix>]`;
- task-created measurement branches, their local and remote refs, candidate verdict, and base/change commit SHAs;
- temporary artifacts created outside those worktrees, separately from requested deliverables and evidence;
- task-owned 1Password snapshot paths, separately from ordinary artifacts;
- primary checkouts whose branch this task changed.

Never infer ownership from a path. Before removal, verify the worktree's canonical path and branch against the recorded source repository and `git worktree list --porcelain`. Preserve pre-existing or managed worktrees, artifacts, branches, repositories, and shared sessions; retire managed worktrees through their host's lifecycle tool.

## Cleanup

1. When recorded task-created browser sessions exist, list them with the lifecycle commands in `$agent-browser`, close only those sessions, and recheck them. When none were created, skip browser commands. Leave unnamed, shared, pre-existing, or unrecorded sessions untouched.
2. For each recorded worktree, verify registration, layout, branch, and `git status --short --ignored`. A clean ordinary status does not prove ignored files are disposable: inspect their paths and types without opening secrets. Retain unique outputs and local state; discard only known task-generated caches or dependencies. Remove task-owned secret snapshots through `$1password-handoff` before removing their containing worktree. Preserve the worktree if ownership or a needed output is uncertain. From outside it, run `rf <exact-worktree-path>` only after these checks.
3. After removing worktrees, run `git worktree prune --dry-run --verbose --expire now` in each affected source repository. Run the same command without `--dry-run` only when every listed stale registration is a recorded worktree removed by this task. Otherwise preserve the registrations and report the blocker. Recheck `git worktree list --porcelain`.
4. Remove separately recorded ordinary temporary artifacts with `rf <exact-path>` after verifying ownership. For task-owned 1Password snapshots, stop consumers, remove each exact recorded secret file with `rm --`, remove its empty private directory with `rmdir --`, and verify absence as `$1password-handoff` requires. Never send secret snapshots to Trash. Preserve requested deliverables, source evidence, and primary-checkout files.
5. Delete only a task-created `<KEY>-measure-<suffix>` branch after its verdict and base/change SHAs are retained, its tip is reproducible from that evidence, and no worktree, MR, deployment, or other consumer uses it. Verify the exact local and remote refs. For a remote ref, use the preflight and Git transport in [Dats.Team](../../references/dats-team.md), record its current SHA, delete with `git push --force-with-lease=refs/heads/<branch>:<remote-sha> origin :refs/heads/<branch>`, and verify it is absent. Then delete the unused local ref with `git branch -D <branch>`. If any check fails, preserve the branch and report why. Never delete an ordinary task branch here.
6. For each primary checkout whose branch this task changed, require a clean status and verify that another task has not since taken ownership of it. Detect the default branch with `git symbolic-ref --quiet --short refs/remotes/origin/HEAD`; remove `origin/` and switch only when currently elsewhere, unless another final branch was explicitly requested. If `origin/HEAD` is unavailable, use `master` only when that local branch exists; otherwise report the blocker.

If `rf` is unavailable, stop before ordinary deletion. Preserve dirty, missing, unregistered, requested, or pre-existing resources and report the exact reason when it blocks requested cleanup. A cleanup blocker does not invalidate the completed implementation. Do not fetch, pull, rebase, reset, stash, force-checkout, alter deployed state, or change remote refs except for the verified measurement-branch deletion above. Recheck affected sessions and repositories. Reuse the existing ownership and completion records; do not repeat technical validation or create archives unless the user asks to preserve something. Apply `$unslop` when reporting meaningful cleanup actions or a blocker requiring attention; omit routine inventories of untouched resources.
