---
name: dats-team-cleanup
description: Use before the final response of completed Dats.Team work to remove task-owned resources and restore task-switched checkouts.
---

# Dats.Team Cleanup

Runs before the final response for Dats.Team work from any current directory, touching only recorded task-owned resources and their source repositories. With nothing created or changed, finish without a cleanup disclaimer.

## Ownership

Track in-session:

- named browser sessions created for this task, including namespace;
- task-started servers and containers, task-built images, and the databases or schemas the task created inside a shared local service;
- each task-created worktree's source repository, branch, and exact path: the direct sibling `<repo-name>-<KEY>[-<suffix>]` or `<repo-root>/.worktrees/<KEY>[-<suffix>]`;
- task-created measurement branches, their local and remote refs, candidate verdict, and base/change commit SHAs;
- temporary artifacts outside those worktrees, kept apart from requested deliverables and evidence;
- task-owned 1Password snapshot paths, kept apart from ordinary artifacts;
- primary checkouts whose branch this task changed.

Ownership comes from these records, never from a path. Before removal, verify the worktree's canonical path and branch against the recorded source repository and `git worktree list --porcelain`. Preserve pre-existing or managed worktrees, artifacts, branches, repositories, and shared sessions; retire managed worktrees through their host's lifecycle tool.

## Cleanup

1. With recorded task-created browser sessions, list them with the browser tool's lifecycle commands, close only those, and recheck; otherwise skip browser commands. Unnamed, shared, pre-existing, or unrecorded sessions stay open.
2. Stop recorded task-started servers and containers, remove task-built images, and drop the databases or schemas the task created inside a shared local service; the service itself and other tasks' data stay. Recheck by port, container list, and schema list.
3. For each recorded worktree, verify registration, layout, branch, and `git status --short --ignored`. A clean ordinary status does not prove ignored files disposable: inspect their paths and types without opening secrets. Retain unique outputs and local state; discard only known task-generated caches or dependencies. Remove task-owned secret snapshots through `$1password-handoff` before the containing worktree. Preserve the worktree when ownership or a needed output is uncertain. Only after these checks, from outside it, delete the worktree by its exact path. The worktree the current thread runs in stays, whoever created it, because its host cannot run the thread without the folder (T3 fails the turn with `t3_workspace_missing`): discard its regenerable ignored files (dependencies, build output, caches, generated files, an env file made from the example) and leave the clean checkout to whoever retires the thread.
4. Then run `git worktree prune --dry-run --verbose --expire now` in each affected source repository. Drop `--dry-run` only when every listed stale registration is a recorded worktree removed by this task; otherwise keep the registrations and report the blocker. Recheck `git worktree list --porcelain`.
5. Remove separately recorded ordinary temporary artifacts by exact path after verifying ownership. For task-owned 1Password snapshots, stop consumers, `rm --` each exact recorded secret file, `rmdir --` its empty private directory, and verify absence as `$1password-handoff` requires; secret snapshots never go to Trash. Preserve requested deliverables, source evidence, and primary-checkout files.
6. Delete a task-created `<KEY>-measure-<suffix>` branch only after its verdict and base/change SHAs are retained, its tip is reproducible from that evidence, and no worktree, MR, deployment, or other consumer uses it. Verify the exact local and remote refs. For a remote ref, use the preflight and Git transport in [Dats.Team](../../references/dats-team.md), record its current SHA, delete with `git push --force-with-lease=refs/heads/<branch>:<remote-sha> origin :refs/heads/<branch>`, and verify absence; then `git branch -D <branch>` for the unused local ref. If any check fails, preserve the branch and report why. Ordinary task branches are never deleted here.
7. For each primary checkout whose branch this task changed, require a clean status and verify no other task has since taken ownership. Detect the default branch with `git symbolic-ref --quiet --short refs/remotes/origin/HEAD`, strip `origin/`, and switch only when currently elsewhere, unless another final branch was explicitly requested. Without `origin/HEAD`, use `master` only when that local branch exists; otherwise report the blocker.

Preserve dirty, missing, unregistered, requested, or pre-existing resources and report the exact reason when it blocks requested cleanup; a cleanup blocker does not invalidate the completed implementation. No fetch, pull, rebase, reset, stash, force-checkout, deployed-state change, or remote-ref change beyond the verified measurement-branch deletion above. Recheck affected sessions and repositories. Reuse existing ownership and completion records; repeat no technical validation and create no archives unless the user asks to preserve something. Apply `$unslop` when reporting meaningful cleanup actions or a blocker; omit inventories of untouched resources.
