# Candidate verification

Read before comparing baseline and candidate performance. Before pushing measurement refs, triggering either deploy pipeline, or running a preprod Sitespeed pass, read [runtime and captures](runtime.md).

## Establish a baseline

Isolate source changes through [Mostbet worktrees](../../mostbet-worktrees/SKILL.md); preserve existing worktree changes.

Measure the affected cell first; control cells only for plausible regressions or requested coverage.

Validate page identity every iteration: authenticated routes inject the token through the environment and assert the authenticated marker; anonymous routes remove `user_token` and reject authenticated content.

Production investigations: Catchpoint WPT. Preprod baseline/candidate comparisons: Sitespeed. WPT authentication claims only after inspecting the test setup and request headers.

Record base revision, source diff state, GitLab pipeline and job URLs, deployed revisions, result references (Catchpoint test IDs and URLs for production; Sitespeed report paths, pass timestamps, Grafana queries for preprod), node/device/browser versions, route identity, viewport/DPR, cache mode, auth state, sanitized cookie names and state, connectivity, capture configuration. Baseline and candidate differ only by the source change and assigned stand; the crossover reverses that assignment.

Match user agent and backend, not only viewport and throttling: desktop Chrome with a narrow viewport is not an iPhone run; a preprod frontend on production APIs is a preprod result with that backend, not a production measurement.

## Admit one candidate

Before editing source or triggering a candidate build for JS or HTML work:

1. Rank the initial first-party chunks, HTML payload, and main-thread tasks by measured contribution.
2. Map the target through `loaded artifact -> module -> primary page content -> render or data boundary -> source condition`.
3. Attribute from the primary content graph outward: listings and cards, their data adapters and hooks, filters, state, pagination, then shared UI used by that content; route-specific secondary content and auxiliary metadata, analytics, or utilities only on material measured contribution.
4. Record current transferred and decoded bytes or main-thread duration, route-specific versus shared ownership, why the work loads or executes now, what the candidate should remove or defer, and the behavior to preserve.
5. Derive the acceptance threshold from that baseline contribution, not an assumed chunk owner, source-file size, or convenient edit boundary.

An unknown link or contribution means more attribution; source possibility and a cheap edit admit nothing.

## Measured hypotheses

Closed in MST-215555; re-propose only with new evidence against the premise:

- Head `preconnect` or `dns-prefetch` for `NEXT_CDN_HOST`. Production already sends `Link: <cdn>; rel=preconnect; crossorigin` as a response header (Next 16 emits it while no `next/font/local` declaration preloads), headers and first body bytes arrive under a millisecond apart, and the first CDN stylesheet request starts 11 ms after the headers, so an in-document hint gains at most ~10 ms. The CDN connection (DNS+TCP+TLS 0.53–0.65 s) stays on the critical path; only 103 Early Hints could start it earlier. Chrome keeps two CDN sockets: credentialed for CSS/JS, opened at stylesheet discovery, and anonymous from the crossorigin preconnect, used by fonts.
- Roboto `preload: true`. It preloads all four files (109 KB) through `Link: rel=preload; as=font` headers, RTL locales included. On preprod 3gfast Roboto text painted 1.3–3.2 s earlier, but desktop FCP rose 80–106 ms, LCP 164–378 ms, TTFB 30 ms: rejected.

Open hypothesis: `dns-prefetch` for the image hosts (`upload2`, `upload22`), whose LCP banner waits 300–460 ms for DNS on production.

## Test one candidate

Validate an existing candidate's diff and evidence; implement or revise only when changes are in scope.

Smallest readable change testing one verified cause, preserving the reason and invariant behind current behavior; one optimization per candidate. Focused correctness checks before measuring. A candidate changed after measurement starts discards that series and starts a new one.

A candidate targeting an accepted candidate's residual needs both arms to carry the accepted change, or the earlier cause still dominates and hides the residual: late-mounting content swamps a 0.17 CLS sidebar residual; against the accepted content fix it reads cleanly. That takes two branches with different lifetimes. The reviewable one stays off `master` with only its own change, so MRs never duplicate and merge in any order. The deployed one is a disposable `<KEY>-measure-<suffix>` branch per [Mostbet worktrees](../../mostbet-worktrees/SKILL.md), named after the change under test rather than the accumulated stack, deleted once the verdict is recorded. Record the base SHA and the applied change's SHA, not only the combined SHA, or deleting the branch strands the revision the numbers refer to.

Write the predicted movement and its rough size before the first pass lands: a prediction recorded in advance is falsifiable and the only cheap guard against reading a stand effect or coincidence as the candidate's.

Each independent candidate gets its own `<KEY>-<suffix>` branch ([Mostbet worktrees](../../mostbet-worktrees/SKILL.md)): no second Jira key, no waiting. Removing one experiment preserves the other candidate, its MR, and published history. Reuse a valid completed series; repeat only when changed code/configuration or mixed candidates invalidate it.

## Reset after rejection

A rejection ends its causal branch. Return to the baseline attribution before editing an adjacent boundary; the next candidate targets a different measured cause or carries new artifact evidence of why the rejected implementation failed to isolate the original cause, with its expected artifact delta recorded before source changes.

After two consecutive rejections, stop source changes and rebuild the ranked bottleneck dossier; the next build waits for runtime or bundle evidence admitting a new candidate.

## Measure baseline and candidate

Follow the remote build, deploy, identity, measurement, artifact, and crossover procedure in [runtime and captures](runtime.md).

- Sample counts and acceptance thresholds from task or project requirements; otherwise a small diagnostic series, then balanced repeated samples sufficient to separate the effect from run-to-run noise. Record materiality and guard thresholds before accepting.
- Compare median, p90, and run-to-run variation for the primary metric and guards; keep raw per-run values and sample counts. Small-series p90 is descriptive, not a stable tail estimate. Alternate or interleave baseline and candidate runs when practical to expose backend or machine drift.
- Track LCP, FCP, TTFB, CLS, Fully Loaded, transfer size, request count, LCP element/resource timing, layout shifts, and long tasks when relevant. INP only for a journey with a qualifying interaction; navigation-only evidence cannot establish it.
- Close to noise: extend both sides equally within the task's limits; a larger count alone repairs neither mismatched conditions nor significance.
- Never combine runs with different source, identity, auth, config, cache, viewport, browser, or server conditions.

Keep any unexplained delta between the two stands unassigned. Use the required crossover and, when needed, deploy one revision to both stands as a remote control to learn whether the stand or deployment metadata changes requested chunks, HTML, or runtime metrics. Earlier measurements stay valid observations; their delta belongs to the candidate only after the control isolates causality.

Exact transfer-size and request-count claims come from comparable measurement reports (Sitespeed for preprod, WPT for production). Bundle and static-budget claims come from GitLab analyzer artifacts whose build inputs differ solely by the source change; preprod timing cannot isolate byte-level artifact changes, since builds embed deployment-specific public metadata and use live shared infrastructure.

Accept a timing candidate when the target metric improves beyond observed noise and meets the recorded materiality/guard criteria; evaluate CLS by a meaningful absolute delta. A smaller bundle with unchanged target timing fixes no reported latency. Reject a demonstrated regression; insufficient evidence is inconclusive.

Keep invalid, partial, and stopped runs out of the comparison. Retain reports and selected raw artifacts in task-owned protected storage; HAR, screenshots, logs, cookies, and response data are sensitive.
