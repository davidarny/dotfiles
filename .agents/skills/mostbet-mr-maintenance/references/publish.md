# Publishing rewritten branches

For publication included in the requested rebase or branch update. Honor an explicit local-only limit; otherwise follow the shared autonomy policy without another confirmation.

Before any GitLab write, verify the visible actor:

```bash
glab auth status --hostname gitlab.dats.tech
glab api --hostname gitlab.dats.tech user
```

Re-read the remote source ref against the SHA recorded before preparation; if it advanced, stop, fetch, and reconcile that MR. Bind the lease to the recorded SHA:

```bash
git push --force-with-lease=refs/heads/<branch>:<recorded-remote-sha> origin <branch>:refs/heads/<branch>
```

A failed lease stops that MR and is reported as a concurrent update; never replace it with an unconditional force-push. After success, read the remote ref back and compare it with the prepared local SHA. A local rebase, a published branch, passing CI, and a merged MR are separate states.

The batch helper's push mode takes the same original remote SHA and verified prepared SHA as explicit arguments. Run the required project checks first: a successful rebase proves no test success. Publish only a branch whose target ancestry, worktree cleanliness, and prepared SHA were rechecked.
