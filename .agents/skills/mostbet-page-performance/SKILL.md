---
name: mostbet-page-performance
description: Diagnose production Mostbet page performance with Catchpoint WebPageTest and verify preprod candidates through GitLab deployments and comparable Sitespeed runs on preprod14/15.
---

# Mostbet Page Performance

One verified bottleneck at a time. Source reads and single runs are diagnostics; an optimization claim needs repeated comparable baseline and candidate measurements. Repository tools and plain shell only: no skill-local scripts, registries, lane locks, or orchestration helpers.

## Boundaries

- Grafana for a production regression; Superset RUM Web Vitals for what real users experience on the route.
- Evidence matches the claim: source for implementation, installed versions for API contracts, runtime artifacts for observed behavior, history for design decisions. Memory and earlier reports are leads to verify.
- A restart "without prior agent work" starts a fresh evidence chain from the supplied inputs; nothing from the excluded session or its scratch artifacts.
- Separate `verified fact`, `hypothesis`, `unknown`; publish only verified facts unless hypotheses are requested.
- An investigation-only request keeps that scope; with remote deployment excluded, finish source and artifact analysis without a candidate comparison.
- Updating or rolling back a test environment is a separate external action under the user's established authorization; a monitor, cron entry, or finished measurement authorizes no rollback.
- Never reset, clean, stash, stop, or delete another task's work.

## Completion

Finish every safe, available check the claim needs; for each material uncertainty pick a check that can verify or falsify it and follow the evidence until resolved or blocked by a named access, infrastructure, or reproduction constraint. Inspect runtime network behavior when build inventory cannot show what the browser loaded. Keep task resources until the evidence is captured; an intermediate finding is no completion point while checks remain. A user stop, narrower scope, or time/resource limit wins: finish independent work inside it and state what the missing evidence prevents.

## Preflight

Before reading evidence or touching any system, run [preflight](references/preflight.md): one real call per access and tool, secrets acquired once, transports needing no approval. Done when every check passed or has a named fallback and the user was told in one message they can leave, plus the only events that would call them back.

## Choose the work needed

- Source, Jira, dashboard, or supplied-artifact analysis: workflow below.
- Creating, provisioning, or committing from a task worktree: [Mostbet worktrees](../mostbet-worktrees/SKILL.md) first.
- Configuring, launching, monitoring, or exporting Catchpoint WebPageTest: [WPT investigations](references/wpt.md) first; it holds the whole REST sequence (credential, endpoints, payload, node/device/connection ids, result field map). Follow it through completed exports and page-identity validation, not just submission.
- Pushing candidate revisions, triggering GitLab build/deploy pipelines, or reading any preprod measurement: [runtime and captures](references/runtime.md) first; it holds the whole preprod path (stands, deploy readback, narrowed Sitespeed pass, Grafana series first, on-box reports as fallback, the runner restore that ends the task).
- Capturing a page from this machine (Playwright, CDP, `curl`) or counting loaded bytes, images, coverage, or bundle modules: [captures and byte accounting](references/captures.md) first.
- Choosing or implementing a candidate, collecting runs, or assessing comparability: the relevant sections of [candidate verification](references/candidate-verification.md); its implementation section applies only when changing a candidate is in scope.

## Workflow

### Define the measured problem

Start from the supplied evidence and requested claim: the Jira description and comments, or for a regression the Grafana panel and current production evidence.

Establish the production symptom before building a candidate: run the affected production page through Catchpoint WPT or reuse a current valid supplied series, then download, validate, and analyze the exports. Production results diagnose; acceptance comes from comparable preprod baseline/candidate runs.

With the task's broader history in scope, read chronological comments, changelog, current and historical issue links, key mentions, relevant Confluence pages, and MR/development context; record which decisions supersede earlier requirements.

Survey existing work whole, not the first page a list command returns:

- **Merge requests.** `X-Total` on `merge_requests?state=opened&per_page=1`, page through all, filter the complete set; repeat for `state=merged` over a window covering the task's age. A merge landing mid-investigation moves the baseline: check whether production already serves it before trusting an earlier measurement.
- **Jira.** Search the route, not only the task key: a closed earlier investigation of the same page carries measurements and rejected hypotheses. Read the parent's `issuelinks` for the whole decomposition and the sibling tasks with a verdict; they fix which remedy this codebase accepts for a cause, so the candidate follows that pattern.

Name the covering MR or issue for every cause not pursued.

Keep the user's route, metric, period, product, and exclusions explicit. In a route-specific investigation, separate the route's contribution from shared layouts/chunks and tracked defects; a known CAPTCHA, analytics request, off-screen component, or global bottleneck counts only when current evidence ties it to the requested scope.

Record:

- exact route, locale, viewport, DPR, cache mode, connectivity, auth state;
- reported metric and affected cell;
- expected final pathname and one stable page-specific DOM marker;
- forbidden states: 404, login redirect, guest shell, skeleton, error page.

Read the producer's metric definition, units, labels, and aggregation before interpreting a dashboard: page-level response-code totals, SSR upstream counters, browser API timings, and server processing time cover different events. Query samples and Prometheus step points are not browser runs; count runs from source records.

Unvalidated cell or page identity stops the dependent conclusions and comparisons: mismatched measurements are `invalid`, missing evidence `inconclusive`; independent source or artifact checks continue in scope.

A by-design redirect measures its destination. An unavailable account/flag/balance prerequisite never justifies copying conclusions from another page: report it; change a monitor only when authorized.

### Prove the bottleneck

Shortest complete evidence chain:

```text
late pixels -> viewport element -> component -> render/data boundary -> request or resource -> timing -> source condition
```

Use filmstrips, screenshots, HAR, traces, resource timing, DOM state, source, git history. Distinguish delayed request discovery from backend time, transfer time, and main-thread rendering. Verify runtime state for auth, feature flags, media queries, lazy boundaries, hydration gates, waits; source alone proves only possible behavior.

Release regression: anchor the last good and first bad runs to the deployment and identify the responsible diff. A changed final LCP element stays a symptom until the browser's candidate sequence and source condition explain it. A red box on an end-of-run screenshot may outline an earlier element under a later overlay; attribute by recorded element, resource URL, size, and event time. Resolve competing explanations with a faithful isolated replay changing one suspected condition, or equivalent runtime evidence; state the prediction first and keep the result that could have falsified it.

JS and HTML: GitLab build or analyzer artifacts for size or duplication claims, remote runtime evidence for loaded resources. Separate shared from route-specific bytes, compressed transfer from decoded size, build inventory from requested chunks. Verify the installed framework contract before recommending configuration changes.

Before changing an SSR/layout boundary, learn why it exists and keep that invariant. State a measured contribution or a labelled estimate; source size alone promises no percentage.

Challenge attractive explanations with the raw trace: a connectivity label does not establish the throttling mechanism, matching cache headers do not establish the same CDN edge; validate from runner configuration, protocol evidence, and request metadata. For runner/authentication defects, inspect the synthetic journey and a working CI login flow before changing application behavior.

### Admit a candidate

Edit source or start a candidate build only after the baseline proves the candidate's measured contribution and complete path:

```text
loaded artifact -> module -> primary page content -> render or data boundary -> source condition
```

JS and HTML: rank initial first-party chunks, HTML payload, and main-thread tasks first. Start at the primary content graph (listings, cards, data hooks, filters, state, pagination); auxiliary metadata, analytics, or utilities only on measured material contribution to the requested problem.

Record the target's transferred or decoded bytes, main-thread duration, route-specific versus shared ownership, why the browser loads or executes it now, the exact work to remove or defer, and the correctness invariant. Materiality comes from the measured baseline, not assumed chunk ownership or source size. An unknown link or contribution means more diagnosis, not a diagnostic guess.

### Verify a candidate

Optimization comparison: [candidate verification](references/candidate-verification.md) (baseline identity, independent candidates, repeated samples, acceptance criteria). An investigation-only request ends with the supported diagnosis.

### Report the result

`$dats-team-jira-comment` governs Jira comment structure, wording, validation, authorization, and publication; only the performance-specific content is defined here.

After each candidate verdict, prepare a self-contained Jira comment: symptom, source change, measured revisions and conditions, baseline and candidate numbers, guards, verdict, MR. State the shared diagnosis in the first comment and refer to it later. Publish when authorized, otherwise return the draft.

After an MR that changes browser-visible behavior or page loading, apply `$dats-team-for-qa` to publish a separate For QA section per branch in the Jira description before reporting completion.

Report measurement validity and candidate outcome separately when they differ:

- `accepted`: repeated comparable evidence proves the improvement and guards are safe;
- `rejected`: the candidate is worse or a guard regresses;
- `inconclusive`: evidence is too noisy or a verified blocker prevents a conclusion;
- `invalid`: page identity or measurement conditions differ;
- `stopped`: the user deliberately stopped the attempt.

Mismatched identity or conditions invalidate the series; missing evidence leaves the claim inconclusive. Accept or reject only on valid comparable evidence. A partial diagnosis can establish one fact and leave another unproven.

Lead with the verified symptom, cause, and measured outcome. For a comparison keep diff, exact revisions, conditions, sample counts, median, p90, variation, delta, guard results, correctness checks, and verdict in the evidence record; present what the reader needs, with descriptive links to detail, not a mandatory template.

Without a candidate, report the verified diagnosis and its limits. A preprod PoC, passing CI, deployment, and post-deploy effectiveness are separate results; the production symptom is fixed only on production evidence. If the user will supply a snapshot or declines polling, wait without a monitor.

If the user stops attempts against a hanging or inaccessible source, keep that boundary: finish independent source and artifact checks, report which claim the missing evidence prevents, stop retrying the same SSH or secret lookup.
