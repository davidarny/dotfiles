---
name: mostbet-mr-maintenance
description: Audit or rebase open Mostbet MRs in mostbet-next and publish requested branch updates.
---

# Mostbet MR Maintenance

Only for `mostbet-next`; needs authenticated `git` and `glab` access to `gitlab.dats.tech`. `mostbet` routes repositories; `mostbet-page-performance` supplies performance evidence when the task needs it.

## Scope and mode

- An audit is read-only. A rebase includes validation and publication under the shared autonomy policy unless the user limits it to local work. Task-to-release merges and sequential main-checkout lint/build go through `mostbet-release-update`.
- Before changing anything, record the selected MR set, each remote source SHA, target SHA, and ownership of existing worktrees. Verify the requested mode's result before reporting; continue independent eligible MRs when one is blocked.
- Preserve independent candidates and published MRs. Prefer a scoped corrective commit when rewriting is unnecessary; never delete a source branch or recreate an MR as a shortcut.

## Discover the MR set

1. One MR: `glab mr view <iid>`.
2. A batch: current open MRs assigned to the requested user:

   ```bash
   glab api --hostname gitlab.dats.tech 'projects/datsteam%2Fmostbet%2Fmostbet_next/merge_requests?state=opened&assignee_username=<username>&scope=all&per_page=100'
   ```

   Record IID, source branch, target branch, and URL across all pages; `glab-api` for pagination or fields the MR commands lack. Refresh assignment, state, branch heads, and remote SHAs immediately before any push.
3. `git fetch origin --prune` before changing branches. Rebase only when `origin/<target>` is not an ancestor of the source branch. Not every MR targets `master`; report a non-master target when the request names `master`.

## Batch helper

`scripts/mostbet-mr-batch.sh` handles an audit or rebase when its paginated inventory and worktree layout fit. Inspect every returned status before the next stage. Rebase prints source, target, and prepared SHAs per MR; after the required correctness checks, pass the original source SHA and verified prepared SHA to push, which checks current MR/ref state and uses the exact lease (no state file). Read the publishing workflow before push. Resolve each failed or skipped result from its concrete cause.

```bash
bash ~/.agents/skills/mostbet-mr-maintenance/scripts/mostbet-mr-batch.sh audit --assignee d.arutyunyan
bash ~/.agents/skills/mostbet-mr-maintenance/scripts/mostbet-mr-batch.sh rebase --assignee d.arutyunyan
# After required project checks:
bash ~/.agents/skills/mostbet-mr-maintenance/scripts/mostbet-mr-batch.sh push --assignee d.arutyunyan --branch <KEY> --expected-remote <original-sha> --prepared-sha <verified-sha>
```

## Mode-specific procedures

- [Rebase workflow](references/rebase.md): read before creating or reusing a worktree.
- [Publishing workflow](references/publish.md): read before publication (actor checks, recorded-SHA leasing, post-push verification).

## Cleanup and report

After verification, apply `dats-team-cleanup`: remove only task-created clean worktrees whose work is safely retained; preserve pre-existing worktrees unless deletion was explicitly requested.

Report with `$unslop`: outcome per requested MR, useful completed checks, and any blocker. Translate helper status codes into their concrete meaning, use descriptive MR links, keep raw statuses and hashes in working records; `$show-me` when a batch scans better as a comparison. A mode is complete only once its requested remote or local state is verified.
