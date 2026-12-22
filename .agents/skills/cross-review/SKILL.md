---
name: cross-review
description: Run automatically for code reviews of local changes, commits, branches, diffs, MRs and PRs. Also check implementations before publication and recheck fixes.
---

# Cross-review

## Pin the change

Preserve the requested scope. Use the supplied diff or project workflow's pinned snapshot when available. For a proposed merge compare the merge base with the actual head. For uncommitted changes check `git status --short` and compare against `HEAD`, including relevant untracked files. Give reviewers the exact diff command or equivalent evidence. Isolate unrelated edits and ask only if the scope cannot be separated. Run covering checks within the task's permissions and record existing failures and the initial diff size.

## Reviewing someone else's MR or PR

Establish authorship from the user's request or the change request's author and the user's account. For another author's change, the parent coordinates and validates. Assign the entire requested search for defects to the reviewers below. The parent prepares the context, checks coverage and merges duplicates. Skip a separate parent pass over the diff, even when the reviewers report no findings.

For each candidate, verify the requirement, inspect the relevant code at the pinned revision, try to disprove the trigger and check the proposed fix. Run focused checks where needed. Report only substantiated findings. If coverage is missing, send that scope back to the reviewers or report the gap. A missing review cannot establish a clean result.

## Review

Follow the [shared reviewer procedure](reviewers.md) for every round. Give each reviewer the base, paths, intent, exclusions and check results. Select applicable review skills from the installed catalog by canonical path. Use the project's review skill or `code-review`, plus domain skills where needed, such as `blast-radius` for shared contracts or `web-design-guidelines` for UI.

Ask each reviewer to apply those skills sequentially and test their conclusions against the evidence. Use the skills' review criteria within this round, without starting nested reviews. Flag broken requirements, reachable regressions, violated project rules and unnecessary complexity. Recommend a permanent test only for a named regression that current checks miss. Require this reply format with stable finding IDs.

```text
VERDICT: APPROVE | CHANGES
<id> [blocker|should|nit] <file>:<line> <trigger, impact and evidence>. <minimal fix>
```

A blocker breaks the intended case. A should identifies a real in-scope defect or documented rule violation. Everything else is a nit. Request APPROVE when only nits remain.

## Resolve and recheck

- Verify each finding independently and merge duplicates, keeping reviewer attribution. Record fixes, declined items and counterevidence by ID. Favor a smaller change and recheck scope if fixes grow the diff materially.
- For a request to review existing code, return validated findings through the project's reporting workflow and stop. Review alone grants no permission to change the submitted branch. For authorized implementation work, make the smallest correction, rerun the affected checks and check the correction against the project rules.
- Recheck changed behavior or an open blocker or should. Send the original brief, changes since review, and evidence for each resolution or disagreement. A returning reviewer checks the delta and open IDs. A replacement reviews the full current change. Ask for each old ID to be resolved or explained.
- Budget three rounds total. Allow up to five for security, authentication, permissions, data loss, concurrency or an explicit request. Nits and purely editorial fixes need no new round.

## Finish

Require APPROVE on the current behavior from every selected primary reviewer, with at least one such reviewer and no verified blocker or should outstanding from any source.

A finding the parent disproved with evidence (a test, a run, the source or the requirement) goes back to its reviewer once with that evidence. If the reviewer repeats it without new evidence, record it as disproved: it stops holding the push, and a CHANGES verdict that rests only on such findings counts as approval (user, 2026-12-22). Show the user the evidence on each side in the report. A finding declined on judgment, without disproof, stays open.

Missing required verdicts, any other stalled dispute or an exhausted budget with open findings leave the change unapproved. Hold the push, show the evidence on each side and state the decision or access needed. Continue independent work.

After approval, publish only as authorized. Report the reviewers and rounds, what changed, significant declined findings, change in scope and publication result.
