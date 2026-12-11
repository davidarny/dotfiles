---
name: mostbet-release-update
description: Integrate selected Mostbet task branches into a release-ssr branch in mostbet-next, validate it, and publish when requested.
---

# Mostbet release update

Release preparation in `~/Developer/Dats.Team/mostbet-next`. Release branch, Jira keys or URLs, dates, revisions, runtime, and warning counts are live inputs. Work in the main checkout one branch at a time: no delegation, no new worktrees, pre-existing worktrees preserved.

## Contract and inputs

Read applicable repository guides and `$mostbet` routing. Run the Jira reachability preflight from [dats-team.md](../../references/dats-team.md) before any Dats.Team request; Jira MCP confirms tasks, authenticated `glab` finds matching MRs. Record branch, HEAD, clean/dirty state, worktrees, and local/remote heads; never stash or overwrite user changes. Fetch refs and resolve each source branch from its actual MR/ref. Use the exact supplied release branch; if it is absent remotely, ask for its starting point. Detect already integrated changes, including squashed or cherry-picked equivalents.

Local-only integration or validation stays local; otherwise preparation includes validation and publication of the selected task and release branches under the shared autonomy policy. Approving or merging MRs, changing Jira state, or messaging anyone is never incidental work.

## Prepare task branches

Pin one `origin/master` SHA as the batch base. For each source use a clean equal or fast-forwardable local branch and preserve unpublished local commits. If a branch diverged or is checked out elsewhere, prepare from the remote head at detached HEAD and record the prepared SHA outside tracked files, leaving the local branch unreset and unrewritten. Merge pinned master when needed, hooks enabled, with repository-compliant task merge messages. Resolve ordinary conflicts from instructions, both versions, history, and callers; follow renames or modify/delete targets instead of resurrecting obsolete paths. Verify the remote task head and pinned master are ancestors of the prepared SHA.

## Assemble and validate

Switch to the clean release branch and synchronize safely, preserving unexplained local-only release commits. Merge prepared task heads one by one, then verify the final head contains pinned master, every task head, and the original release head. Audit the net diff and record the exact release SHA.

Use the configured `mise` Node runtime and current package scripts; install dependencies once, only when changed manifests, lockfiles, or hooks require it. Run no local checks on the release head: lint, type check, build, tests, and E2E belong to CI (user, 2026-12-11), even when the request names them as pre-push checks. Hooks on merge commits stay enabled. When CI fails on the integration, fix it minimally in the owning task branch and merge that branch into the release again; after a CI type error, run `npm run type:check` once on the release head to collect the remaining ones before the next push. Restore only proven generated tracked drift.

## Publish and finish

Immediately before pushing, refresh the selected refs, compare remote heads with recorded starts, confirm fast-forward ancestry, and revalidate after integrating any concurrent update. Push prepared task SHAs sequentially, then the validated release SHA, with explicit non-force refspecs; read back and compare all remote SHAs. Watch the release MR pipeline on the pushed SHA with one monitor until a terminal status and report its lint and build results; a failure attributable to the integration is fixed and pushed again. If publication is outside scope, retain validated branches locally and report that state.

Apply `$dats-team-cleanup` to task-owned resources and restore the main checkout to its default branch when clean, unless another final branch was requested. The report states which changes are included, whether the release is prepared or published, and the validation results. Local completion requires the verified release head; published completion also requires verified remote refs and a terminal release MR pipeline for that release.
