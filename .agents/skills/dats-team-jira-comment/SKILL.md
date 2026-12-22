---
name: dats-team-jira-comment
description: Use to draft, publish, or edit a Dats.Team Jira comment carrying results, decisions, status, or evidence.
---

# Dats.Team Jira comments

Owns the comment's evidence, authorization, and publication. Follow the workspace Atlassian routing and apply `$jira-communication`, `$jira-syntax`, and `$writing-for-humans`; their tool, markup, and language rules stay there.

## Mode

From the current request and context:

- `Draft` prepares text without Jira writes.
- `Publish` adds one new comment, only with explicit publication authorization.
- `Edit` changes one existing comment, only when its target is explicitly identified or confirmed. A correction to a published report edits that comment in place rather than adding a new one.

Investigation, reporting, finishing a task, creating an MR, or showing a draft does not authorize a Jira write. Comment permission covers the screenshots the comment embeds and excludes fields, status, assignee, links, other attachments, and other issue state.

## Evidence

1. Resolve the exact issue key; read its summary, description, current comments, and relevant linked evidence.
2. Check the latest comments for an identical result before posting. Inspect linked tasks, MRs, dashboards, or repository evidence when they support the claim.
3. Complete safe in-scope checks before drafting. State verified facts as facts, mark material hypotheses and unknowns, and match wording to the decision state (proposal, local implementation, published MR, deployed, or verified after deployment).
4. Verify Jira link type and direction from the current issue's side before describing a dependency.
5. Before publishing measurements, run one [Dats.Team review](../dats-team-review/SKILL.md) of the numbers and methods, unless the user ruled out subagents. Give each reviewer the draft and, for each number, the command, output stripped of sensitive data, units, cache state and filters. Collect the required verdicts, verify objections and correct or drop disproved claims.

## Body

Write the body by `$writing-for-humans`: the outcome first, then the observations or decisions the reader needs. Report completed work per the global communication rules, not skipped checks or scope exclusions. Technical bookkeeping stays in the evidence record; links are descriptive. Name pods, builds, and other runtime instances by what distinguishes them for the reader (capture time, release, role, observed behavior); generated names and hashes stay in the evidence record.

Content sets length and structure: a detailed investigation may use `h3. TL;DR`, a short result needs no summary heading, and a `For QA` handoff never gets one. Use `$show-me` when a comparison, sequence, or check/result view helps, in Jira wiki markup with columns chosen for the actual information; a supported list or table replaces an unsupported diagram or local HTML link.

Screenshots follow the screenshot rule of the global communication rules. Upload each with `jira-attachment.py add <KEY> <file>` from `$jira-communication`, under the same process-scoped environment as its worklog script in [Dats.Team Jira](../../references/dats-team-jira.md#time-tracking), and embed it beside its claim as `!<name>.png|width=900!`. Name files by what they show: Jira lists them among the issue's attachments.

Keep published text self-contained. Link only reachable Jira issues, MRs, repository files, dashboards, or documentation. Local paths, hosts, ports, temporary artifacts, skill internals, secrets, cookies, tokens, and raw sensitive logs stay out. For QA goes through `$dats-team-for-qa`, which owns the body and publishes into the issue description.

## Validate and publish

After the factual draft, finish the `$writing-for-humans` steps, ending with its reread checks on the final body, then apply the global communication rules. Apply `$jira-syntax` and its validator as a separate gate. Apply the latest requested wording and scope; an edit to one comment does not rewrite earlier issue history.

`Draft` returns the final Jira-formatted body. `Publish` or `Edit` performs exactly one authorized comment operation, verifies the issue key, comment ID, author, and returned body, and reads back only when the write response is insufficient. On an ambiguous write, verify Jira before retrying; never add a second comment merely to supply a missing summary. Remove task-created validation files with `$dats-team-cleanup`.
