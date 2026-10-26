# Rebase workflow

Only for an authorized local rebase in `mostbet-next`.

## Worktree safety

- Branch name is the exact Jira key; temporary worktree at `<repo-parent>/<repo-name>-<JIRA_KEY>`, outside the repository tree.
- Reuse a matching worktree only when clean. Preserve dirty worktrees, report affected paths, continue independent MRs.
- Do not read, copy, or replace `.env.local`.
- Task-owned cleanup: `rf <path>`, then `git worktree prune`; never `rm -rf`.

## Steps

1. Create or reuse a clean worktree at the recorded remote source branch. A local branch that diverged from that remote SHA stays untouched; report `SKIP_LOCAL_DIVERGED`.
2. `git rebase origin/<target>`.
3. Per conflict, inspect the target version, `git rebase --show-current-patch`, and the conflicted source/callers when relevant. Resolve routine conflicts and continue; ask only when correct behavior needs a user decision that source, history, and requirements cannot settle. Never choose `ours` or `theirs` blindly.
4. Before `git rebase --continue`: `git diff --check`, stage only resolved paths.
5. After the rebase, verify `origin/<target>` is an ancestor and the worktree is clean. Audit the final diff against applicable project rules, then run affected correctness checks and required repository gates. `glab-ci` or `glab-job` only when a relevant pipeline/job artifact is part of that verification; optional e2e or prolonged CI polling needs demonstrated risk or an explicit request.
6. Report every MR as updated, already current, conflict, or blocked with its exact reason; record any required check that cannot run.
