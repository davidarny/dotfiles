---
name: dats-team-mr-create
description: Use to prepare, create, or correct a Dats.Team GitLab merge request with the team's title and description conventions.
---

# Dats.Team MR creation

For MR preparation, description correction, or publication from a repository under `~/Developer/Dats.Team` on `gitlab.dats.tech`. Read the nearest repository instructions and its MR creation guide wherever the project keeps it, including `.claude/commands/create-mr.md` when present. Follow `glab-mr` for GitLab operations.

## Scope and mode

- `Create` covers MR delivery included in the requested implementation or publication under the shared autonomy policy: the scoped push and MR creation, with no further permission prompt. `Prepare` applies when the user asks only for draft text or excludes publication, and returns the body without GitLab writes. A GitLab draft is `Create` with `--draft`.
- A description-only correction changes only the requested body: keep title, assignee, reviewers, branches, and code, then verify both the corrected fact and the removal of superseded wording. For a description-only edit of an existing MR, use its current metadata and authorization, skip repository preconditions, duplicate lookup, push, and MR creation, apply only the body rules, and verify the edited MR. In mostbet-next, PR-Agent wraps the body in its own block about 20 seconds after creation and a full body replace drops that block: after changing the body, post a `/describe` note and read the regenerated body back.
- Workspace overrides: target `master`, assign `d.arutyunyan`, use the uppercase Jira branch key with its kebab-case suffix when the branch carries one. Project automation assigns reviewers; keep its selection. When the read-back shows no reviewers, request at least two yourself (Review and publication).

## Preconditions

Run independent checks together and stop on a required failure:

1. `git rev-parse --show-toplevel` resolves inside `/Developer/Dats.Team/` or `/Developer/dats.team/`, including an allowed submodule or sibling `<repo-name>-<KEY>` checkout.
2. Normalize `git remote get-url origin`, require host `gitlab.dats.tech`, and derive the project path from it.
3. `git rev-parse --abbrev-ref HEAD` matches `^[A-Z]+-[0-9]+(-[a-z0-9-]+)?$`; the key is the part before the kebab-case suffix. Preserve a nonconforming branch and resolve its identity; never rename it silently.
4. Inspect `git status --porcelain`, separating unrelated work from the scoped commits. Fetch `origin/master` and require at least one commit in `origin/master..HEAD`.

Gather the task commits and diff (`git log`, `git diff --stat`, `git diff`); for a very large diff, use the commits and stat plus focused reads. Keep dynamic values in safely quoted arguments or a temporary description file; never `eval`.

## Title and description

Choose the task commit, excluding incidental merge commits, and copy its final subject exactly: `<type>: [<JIRA-KEY>] <lowercase imperative summary>`, without rewording, adding a scope, or fabricating a ticket. If several task commits make the choice ambiguous, resolve it from scope or ask one focused question.

The body starts directly with these three sections, in this order, and no other:

```markdown
## Кратко
Одно или два предложения о сути и причине изменения.

## Что изменено
- Логические изменения с описанием смысла.

## Зачем
Техническая или продуктовая причина и неочевидные компромиссы.
```

A Jira link in `Кратко` only when the context supplies one. QA guidance and detailed evidence go to Jira through `$dats-team-for-qa` and `$dats-team-jira-comment`, never into the MR. Describe only checks, results, screenshots, and user actions that happened; local paths, hosts, ports, worktrees, temporary artifacts, secrets, and private tooling stay out. Write the body by `$writing-for-humans`, keeping the three headings and supported facts. Exact technical details only where the reader needs them to understand the change; operational identifiers stay in working records.

`$show-me` within these sections when a before/after comparison or small flow clarifies the change, in a view GitLab supports; a simple change stays in prose.

Screenshots of a visible change follow the screenshot rule of the global communication rules and go into `Что изменено` beside the item they show. Upload each through the project uploads API (`POST /projects/:id/uploads`, multipart field `file`) and embed the `markdown` value it returns.

## Review and publication

In `Create` mode, verify `glab` authentication and run the duplicate check before any push:

```bash
glab mr list --source-branch "$branch" --target-branch master --output json --per-page 100
```

If an open MR already uses this source and target, reuse it and complete the requested branch/body update rather than creating a duplicate or stopping: skip `glab mr create`, update only the requested metadata, and apply the same push and read-back checks below. In `Prepare` mode return this reviewable block; in `Create` mode validate the same fields internally and publish without an approval ceremony:

```text
Branch:  <branch>  →  master
Ticket:  <JIRA-KEY>
Assignee: d.arutyunyan
Title:   <title>

--- description ---
<the complete body>
---
```

Before publishing, fetch the current relevant refs and inspect the upstream with `git rev-parse --abbrev-ref --symbolic-full-name @{u}`. An existing upstream must be exactly `origin/<branch>`; compare its fetched head with the reviewed commits, reconcile only authorized remote changes, and preserve unpublished or unrelated commits. Push only the scoped commits, fast-forward only (never force-push as part of MR creation), then require `git ls-remote --exit-code origin "refs/heads/$branch"` to point to the reviewed `HEAD`. A push to an existing MR resets its approvals.

With authenticated `glab`, inspect the installed `glab mr create --help`, prefer `--description-file`, pass `--target-branch master`, `--source-branch`, `--assignee d.arutyunyan`, and `--draft` only in GitLab draft mode. Verify the returned title, body, source/target, assignee, reviewers, and draft state; after an ambiguous failure, inspect the source branch before retrying. For an authorized URL handoff, or when the CLI/auth path is unavailable after reporting the duplicate-check limitation, build the URL-encoded `/-/merge_requests/new` link with source, target, title, and description after validating those fields; above 7,500 characters omit only the description and print the body separately. The prefilled URL never submits the MR and still needs `d.arutyunyan` set manually before submission.

An MR that reads back with no reviewers (no project automation, as in `datsteam/ops/deploy`) gets at least two: people who reviewed or approved recent merged MRs on the same files, including as many eligible approvers from `projects/<project>/merge_requests/<iid>/approval_state` as its approval rule requires. Add them with `glab mr update <iid> --reviewer +<username>` and read the reviewers back.

When the MR must merge after another MR, record the order as a GitLab dependency besides naming it in the body: `glab api --hostname gitlab.dats.tech -X POST "projects/<blocked-project>/merge_requests/<blocked-iid>/blocks?blocking_merge_request_iid=<iid>&blocking_project_id=<blocking-project>"` (URL-encoded paths; omit `blocking_project_id` within one project; 409 means the block exists). Verify with `GET .../merge_requests/<blocked-iid>/blocks` listing the blocker; the blocked MR then reads `detailed_merge_status: merge_request_blocked`.
