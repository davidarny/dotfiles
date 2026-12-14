# Task Context and Artifact Protocol

Build this dossier before inspecting the diff for findings: what the change must do, why, how it is verified, and which constraints live outside source. The full inventory applies to a full MR review; a selected-discussion follow-up reads only what those claims need and keeps unrelated findings outside classification and action scope. Honor an explicit limit on inspection itself.

## Contents

- [Resolve the task set](#resolve-the-task-set)
- [Read Jira deeply](#read-jira-deeply)
- [Inspect every accessible artifact](#inspect-every-accessible-artifact)
- [Build the artifact ledger](#build-the-artifact-ledger)
- [Synthesize requirements](#synthesize-requirements)
- [Handle missing or conflicting evidence](#handle-missing-or-conflicting-evidence)

## Resolve the task set

1. Extract Jira keys from the branch, MR title/description, commits, and links.
2. Identify the primary task and every referenced parent, epic, subtask, blocker, duplicate, or related issue.
3. Read Jira through `atlassian-jira-dc` per the shared Atlassian rules; `$jira-communication` holds operation details and the permitted fallback, gated by the workspace availability protocol.
4. Record keys, titles, types, statuses, updated timestamps, and relationships.
5. When tasks disagree on scope, preserve the conflict.

## Read Jira deeply

Read the complete primary issue: summary and description; acceptance criteria and definition of done; fields relevant to behavior, environment, rollout, analytics, or testing; every human comment in order; status changes or decisions that supersede earlier text; parent/epic context, subtasks, linked issues, blockers, duplicates, dependencies; every attachment and remote link; referenced environments, routes, accounts, flags, metrics, and reproduction steps.

Read linked issues deeply when they define shared behavior, supply missing acceptance criteria, report regressions, or constrain rollout; a title alone is not enough.

A later explicit decision overrides the description: record who changed the requirement, where, and when. An ambiguous remark is not supersession.

## Inspect every accessible artifact

Inventory and open every task- or MR-linked artifact, not only its filename or preview.

### Jira and documentation

Attachments, screenshots, recordings, PDFs, spreadsheets, logs, archives; Confluence pages through `atlassian-confluence-dc`; linked specifications, ADRs, runbooks, product requirements, test plans; external URLs through the matching connector first, then approved fallback. Render visual artifacts when layout, state, timing, or copy matters; extract the relevant pages, frames, sheets, or log regions while preserving the artifact's overall conclusion.

### GitLab MR

Title, description, labels, commits, complete diff; all human discussions in scope, including resolved and outdated threads, with reviewer replies and decisions; the diff versions needed to understand why code changed; screenshots, videos, design links, benchmarks, reproduction files; pipeline summary, failed or warning job logs, test and coverage reports; linked issues, environments, deployments, release notes. Do not repeat a finding already raised or fixed in a later diff version.

Pipeline evidence that affects a finding: `$glab-ci`; a specific job's log or artifact: `$glab-job`. This does not turn a review into pipeline monitoring, retry, cancellation, or deployment.

### Repository

Read the applicable repository and subtree instructions, `code-style/`, ownership docs, specs, ADRs, schemas and API contracts. Inspect the implementation, callers, callees, equivalent flows, tests, snapshots, fixtures, mocks, Storybook stories and e2e scenarios. Check flags, defaults, environment configuration, manifests and deployment contracts. Use history or blame only to explain an otherwise unclear invariant.

### Committed fixtures and recordings

A diff committing recorded traffic (WireMock mappings, captured payloads) usually claims the data was anonymized. Verify against the files: search for session cookies, bearer tokens, JWT payloads, and personal data, and report what the search covered. The recordings are also the scenario's data contract: a branch written to tolerate missing data hides a broken recording.

### Safety and scale

- Never print credentials, cookies, tokens, private user data, or secret-bearing configuration; treat downloaded logs, HARs, screenshots, and reports as sensitive.
- For a very large artifact, inspect its structure and every task-relevant section; record deliberately skipped bulk data and why it cannot change the conclusion.
- No deployments, external writes, destructive jobs, or production experiments merely to collect review context.

## Build the artifact ledger

Private ledger:

| Artifact | Source/locator | Updated | What it establishes | Requirements/risks | Conflicts | Status |
|---|---|---|---|---|---|---|
| Jira description | `MST-…` | timestamp | intended outcome | R1, R2 | none | inspected |
| Jira comment | comment ID | timestamp | changed edge case | R2 replaces old wording | description | inspected |
| Screenshot | attachment ID | timestamp | expected layout | visual constraint | none | inspected |
| CI report | pipeline/job | timestamp | tested paths | missing flag branch | none | inspected |

Statuses:

- `inspected` — opened and incorporated; a listed but unopened artifact is not `inspected`;
- `unavailable` — exact tool/auth/format failure recorded;
- `superseded` — newer authoritative evidence identified;
- `irrelevant` — inspected, with a concrete reason it cannot affect this review.

## Synthesize requirements

Private matrix before finding discovery:

| Requirement | Authoritative source | Scenario | Expected behavior | Implementation path | Verification artifact |
|---|---|---|---|---|---|

Include the happy path and explicit edge cases; supported feature-flag and environment combinations; server/client, auth/anonymous, empty/error/loading, and timing states; analytics, performance, accessibility, rollout, and compatibility constraints when specified; explicit non-goals. Map each changed file to at least one requirement or supporting need; flag unexplained scope as a candidate only after checking all artifacts.

## Handle missing or conflicting evidence

- A registered but uncallable MCP follows the session availability protocol before fallback; state the exact reason before using a browser or generic fetch instead of Atlassian MCP.
- An unavailable immaterial artifact: record the gap and continue. One that controls expected behavior: stop that review area or mark it incomplete.
- Two conflicting authoritative sources: seek a later explicit decision or ask the user; never invent precedence.
- An artifact reporting a symptom establishes context, not code causality; verify the implementation path independently.
