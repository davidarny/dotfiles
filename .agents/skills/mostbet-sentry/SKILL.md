---
name: mostbet-sentry
description: Triage Mostbet Next errors in self-hosted Sentry (sentry2.dats.tech) and link them to Jira. Use for a Sentry error review, a Sentry issue URL or MOSTBET-NEXT-* id, creating or deduplicating tasks from Sentry groups, and checking in Sentry whether a fix or release removed an error.
---

# Mostbet Sentry

Project `mostbet-next` (id 53), organization `sentry`, host `https://sentry2.dats.tech`; group short ids look like `MOSTBET-NEXT-57Z`. Before the first Sentry call, read [Sentry access](references/access.md): it holds the MCP calls, the HTTP fallback, and which event fields to trust. Before any Jira write, read [Jira tasks](references/jira.md).

## Choose the branch

Run step 1 for every branch. A request to inspect errors stops before Jira or Sentry writes and returns the findings to the user.

If a project review omits the period or environment, use the last 14 days in `production`. For one group, inspect its event environments and report each relevant one; do not assume they are all production.

- Project review for a period and environment: steps 2–4 and 8. Continue through steps 5–7 only when the request or its triage task calls for published tasks and links.
- One group: steps 3–4 for that group. If task creation or linking was requested, continue through steps 5–7 as needed, then report the result; otherwise report the diagnosis.
- Fix check: [Verify a fix](#verify-a-fix). Publish a Sentry note only when requested.

## Workflow

### 1. Preflight

Run the Dats.Team Jira preflight, then make one bounded read call to the Sentry MCP. Follow the verified HTTP fallback in [Sentry access](references/access.md) if the MCP fails. Check ingestion independently of issue search: a query returning no groups does not show that Sentry stopped accepting events. Find the latest error in the project and chosen environment through Discover with `dataset=errors`; report the last observed time and leave ingestion status unknown if that check is inconclusive.

The instance keeps about 14 days of events. Compare the requested period with the available events, state the effective window and environment in every result, and report any missing portion.

### 2. Inventory

`search_issues` for project `mostbet-next` with `is:unresolved environment:<requested>`, a period covering the requested window, and limit 100, once sorted by `freq` and once by `user`. If a result reaches the limit, page through the issues HTTP API or narrow the window until the inventory is complete. Use group metadata for ranking; `get_sentry_resource` shows lifetime totals. Take exact counts for the requested window from Discover (HTTP).

### 3. Diagnose

Open every group that matters: at least ~100 users, any crash into global-error (tag `boundary: global-error`), any server 500 (`mechanism: auto.function.nextjs.on_request_error`).

- Follow the first-party frame of the latest event to source on `origin/master` of `mostbet-next`. Read the current file; the frame's line numbers come from the event's release.
- Break mixed groups down by `title` through Discover, and sample events for what titles hide (`extra.status`, `extra.url`).
- Read the `release` tag distribution. A release is `YYYY.MM.DD-<sha8>`; `git merge-base --is-ancestor <fix-commit> <sha8>` tells whether a fix shipped in it.
- One root cause is one candidate, however many groups it spans.

Classify with [error classes](#error-classes) before admitting a candidate.

### 4. Deduplicate

Done when every candidate either names an existing task or has a recorded search that found none:

- Sentry notes on the group (`get_issue_activity`): earlier triages record their tasks there.
- Jira, by file or function name, endpoint, error text, and route, including closed and cancelled tasks and the reasons given. Read support Problem tasks (`[SSR] ...` from support): their comments often quote the API response that exposes the cause.
- In-flight branches: `git diff origin/master...origin/<KEY>` shows what open MRs already change.

A support task describing the symptom of your root cause is an existing task. Report its Sentry context, and add that context to the task only when the update was requested.

### 5. Create tasks

One task per root cause; a research task when the need for a fix is unclear. Fields, template, and links are in [Jira tasks](references/jira.md). Each task carries the Sentry links, the observed error, events and users with period and environment, a proposed priority, and verified facts kept apart from hypotheses.

### 6. Link both ways

When linking was requested, add a Sentry note to every group that got a new or existing task, and to fixed groups with the fix task and release. Link Jira per the reference.

### 7. Update existing tasks

Comment on a related existing task only when that publication was requested. Include its Sentry context: group links, counts, and what its open MR will leave behind. Use [dats-team-jira-comment](../dats-team-jira-comment/SKILL.md).

### 8. Summary

Report the period, environment, ingestion state, created or proposed tasks with priorities, existing tasks, and every meaningful group left without work plus the reason. Publish that summary to a specified triage task with [dats-team-jira-comment](../dats-team-jira-comment/SKILL.md) when requested; otherwise return it to the user.

## Error classes

Treat these as possible noise. Leave a group without a task only after its events, first-party frames, impact, and existing notes support that conclusion; name the reason in the summary:

- Expected API responses and `fetch` network failures captured by `handleFetchError` (`src/api/fetcher/fetcher.utils.ts`): noise until the fetcher stops sending them. Check the group notes for the task that tracks it.
- `Error invoking post*: Java object is gone` or `Method not found`: the Android WebView wrapper's bridge, no site code.
- Third-party scripts: `app:///usedesk-*`, `app:///executors/*`, `cdn.jsdelivr.net`, reCAPTCHA.
- `removeChild` NotFoundError and Safari's `The object can not be found here` with no app frames: page translation or extensions rewriting the DOM.
- A stack like `undefined:192:41` from a single browser family: a script the browser injects.

Treat these as possible product defects and verify their impact:

- APIs newer than the users' browsers (`findLast`, `Set.union`, `BroadcastChannel`): check `.browserslistrc` and whether those users land in global-error.
- `messaging/unsupported-browser`: inspect Firebase initialization and the `isSupported()` check before attributing the event.
- `ChunkLoadError`: chunk retention on the CDN after deploys.

## Verify a fix

- A matching error after deployment in a release containing the fix commit means the fix did not eliminate that error. Compare the event signature before drawing that conclusion from a mixed group.
- Compare `lastSeen` with the release deploy, and check ingestion first: silence during an outage proves nothing.
- For a change that stops sending an expected status, check `extra.status` and `extra.url` of new events, not tags.
