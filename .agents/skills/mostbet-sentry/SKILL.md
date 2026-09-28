---
name: mostbet-sentry
description: Triage Mostbet Next errors in self-hosted Sentry (sentry2.dats.tech) and link them to Jira. Use for a Sentry error review, a Sentry issue URL or MOSTBET-NEXT-* id, creating or deduplicating tasks from Sentry groups, and checking in Sentry whether a fix or release removed an error.
---

# Mostbet Sentry

Project `mostbet-next` (id 53), organization `sentry`, host `https://sentry2.dats.tech`; group short ids look like `MOSTBET-NEXT-57Z`. Before the first Sentry call, read [Sentry access](references/access.md): it holds the MCP calls, the HTTP fallback, and which event fields to trust. Before any Jira write, read [Jira tasks](references/jira.md).

## Choose the branch

- Project review for a period and environment, ending in tasks: the whole workflow.
- One group: steps 3–4 for that group, then 6.
- Fix check: [Verify a fix](#verify-a-fix).

## Workflow

### 1. Preflight

Run the Dats.Team Jira preflight, then make one read call to the Sentry MCP. Check ingestion: `search_issues` with `lastSeen:-24h` and no project. An empty result means Sentry stopped accepting events; find the last event time, treat it as the end of every window, and report it.

Sentry keeps about 14 days of events, so the available window is the real period. State period and environment in every result.

### 2. Inventory

`search_issues` with `is:unresolved environment:production`, period `30d`, limit 100, once sorted by `freq` and once by `user`. List counts cover the requested period; `get_sentry_resource` shows lifetime totals. Keep the two apart, and take exact window counts from Discover (HTTP).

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

A support task describing the symptom of your root cause is the existing task: add the Sentry context there.

### 5. Create tasks

One task per root cause; a research task when the need for a fix is unclear. Fields, template, and links are in [Jira tasks](references/jira.md). Each task carries the Sentry links, the observed error, events and users with period and environment, a proposed priority, and verified facts kept apart from hypotheses.

### 6. Link both ways

Add a Sentry note to every group that got a task or an existing one, and to fixed groups with the fix task and release. Link Jira per the reference.

### 7. Update existing tasks

Comment on each related existing task with its Sentry context: group links, counts, what its open MR will leave behind. Use `$dats-team-jira-comment`.

### 8. Summary

Comment on the triage task with `$dats-team-jira-comment`: period, environment, ingestion state, new tasks with priorities, existing tasks, and every meaningful group left without work plus the reason.

## Error classes

Leave these without a task and name the reason in the summary:

- Expected API responses and `fetch` network failures captured by `handleFetchError` (`src/api/fetcher/fetcher.utils.ts`): noise until the fetcher stops sending them. Check the group notes for the task that tracks it.
- `Error invoking post*: Java object is gone` or `Method not found`: the Android WebView wrapper's bridge, no site code.
- Third-party scripts: `app:///usedesk-*`, `app:///executors/*`, `cdn.jsdelivr.net`, reCAPTCHA.
- `removeChild` NotFoundError and Safari's `The object can not be found here` with no app frames: page translation or extensions rewriting the DOM.
- A stack like `undefined:192:41` from a single browser family: a script the browser injects.

These look like noise and are real:

- APIs newer than the users' browsers (`findLast`, `Set.union`, `BroadcastChannel`): check `.browserslistrc` and whether those users land in global-error.
- `messaging/unsupported-browser`: Firebase initialised before `isSupported()`.
- `ChunkLoadError`: chunk retention on the CDN after deploys.

## Verify a fix

- Events in a release that contains the fix commit mean it is not fixed.
- Compare `lastSeen` with the release deploy, and check ingestion first: silence during an outage proves nothing.
- For a change that stops sending an expected status, check `extra.status` and `extra.url` of new events, not tags.
