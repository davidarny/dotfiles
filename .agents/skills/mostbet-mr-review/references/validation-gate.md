# Finding Validation Gate

Run on every candidate before drafting or publishing a comment. The dossier and freshness scope follow the mode selected in `SKILL.md`: the complete relevant dossier for a full review, the selected claims and their necessary context for a targeted follow-up.

## Mandatory evidence record

| Field | Required evidence |
|---|---|
| Diff location | Current path and changed line |
| Claim | One falsifiable statement |
| Requirement source | Jira field/comment, attachment, linked artifact, or independent correctness invariant |
| Artifact evidence | Inspected dossier artifacts that support or constrain the claim |
| Causality | The reviewed diff introduces or exposes the behavior |
| Trigger | Concrete input, state, timing, flag, environment, or call sequence |
| Reachability | Actual caller/configuration path reaches the trigger |
| Effect | Observable incorrect behavior or maintainability contract violation |
| Impact | Who or what is affected and how |
| Support | Source, test, compiler, runtime, config, or official documentation |
| Counterevidence | Guards, invariants, types, tests, framework behavior, or alternate paths checked |
| Verification | Smallest decisive check and its result |
| Fix | Minimal credible correction |
| Verdict | `valid`, `rejected`, or `inconclusive` |

No blank field at publication, except `Verification` when current source already proves both the claim and its refutation search.

## Evidence hierarchy

Strongest first:

1. deterministic reproduction or focused failing test;
2. compiler/typecheck/linter output that directly proves the claim;
3. exact current source plus a complete caller/configuration path;
4. current official framework or platform documentation;
5. inference, never sufficient alone.

Validate the diagnosis, its subclaims, and the proposed fix separately: a sound defect does not prove its example patch works in this repository's test environment or preserves other callers. A resolved or accepted discussion records a disposition, not correctness. Jira and linked artifacts prove intended behavior, constraints, and reported symptoms, not the alleged runtime effect; connect them to current source or executable evidence.

## Mandatory gates

### 1. Task and artifact alignment

Evaluate against the dossier the mode requires: full Jira description and acceptance criteria; all comments in order; attachments, remote links, parent/epic, subtasks, related issues; MR description, discussions, prior diff versions, screenshots, CI/test reports, linked documents; relevant repository specifications, tests, fixtures, configuration, feature flags.

Trace the candidate to an explicit requirement or an independent correctness invariant; check for a later artifact superseding earlier wording. Conflicting sources without resolvable ownership make it `inconclusive`. Reject findings built on partial Jira context or an uninspected relevant artifact.

### 2. Diff causality

The behavior must be introduced, changed, or newly exposed by the reviewed diff, compared with the actual base implementation and configuration; a hypothetical optimized baseline or an unrelated future rollout establishes no regression.

For QA reports from a mobile WebView, verify the deployed revision and compare the exact reported URL through base and head. Trace the resulting URL through the tested mobile build's navigation and deep-link handlers using accessible repository sources; a missing local checkout is only a discovery gap. Attribute each reported symptom separately, and finish the producer-to-consumer check or name the actual external blocker before answering whether the MR caused it.

A failed CI job counts against the diff only after its trace is compared with the same job at the base and in recent pipelines of unrelated MRs; an expired artifact or a failure that also occurs there bounds the evidence rather than proving a defect.

Reject unrelated pre-existing defects, broad redesign opportunities, cleanup outside the changed contract, and problems already fixed in the current head.

A CI `include` pinned to the branch of a companion MR in another repository (`datsteam/ops/cicd`, `datsteam/ops/deploy`) is how the team tests the pair together before merge: treat it as deliberate, not as a finding (user, 2026-12-08).

### 3. Reachability

Name the exact path to the defect: callers and call order; feature-flag combinations; authenticated/anonymous and server/client branches; viewport breakpoints and DPR, checked on both sides of each boundary; empty, partial, error, timeout, and unmount states; production configuration and defaults; mutual exclusion or invariants that make the state impossible. Reject a trigger unreachable under supported behavior.

### 4. Semantic correctness

Verify the language, type-system, browser, React/Next.js, and library semantics the claim depends on. Intuition is insufficient for closure narrowing and callback execution; observer/event batching or ordering; Suspense, streaming, hydration, or client/server execution; cleanup timing; promise rejection and cancellation; cache keys and invalidation; coercion, nullability, default values. Use a focused typecheck, test, reproduction, or official documentation when semantics are not obvious from current source.

### 5. Specific impact

Connect cause to an observable consequence: wrong UI or state; crash, stuck loading, hydration mismatch, layout shift; stale/incorrect data; duplicated request or side effect; security or operational failure; a misleading current contract that makes callers misuse the API. No generic claims such as “может сломаться”, “небезопасно”, or “плохо масштабируется”. Naming and maintainability findings are valid only when the current name contradicts actual scope or behavior, not because another name is preferred.

### 6. Refutation pass

Try to disprove the candidate:

- Is there a guard before the actual use?
- Does a caller guarantee the value or state?
- Are branches mutually exclusive?
- Does a fallback, cleanup, or error boundary already handle it?
- Does the type system narrow here, especially across an async callback or closure?
- Does current framework behavior differ from the assumed model?
- Does an existing test cover the exact state rather than a nearby one?
- Is the alleged effect visible, or does CSS/configuration preserve the contract?
- Is the suggested fix already harmful in an empty/error state?
- Does any Jira comment, attachment, screenshot, design, test report, or prior discussion contradict the interpretation?

Clearing a candidate needs the same evidence as keeping one. Before writing off a declaration, literal, or table as harmless, read every consumer of the values it declares: a field that looks like a display label often also drives a branch, a key, or a lookup. Write the strongest counterargument; the candidate is valid only if the evidence defeats it.

### 7. Minimal-fix plausibility

Identify a correction for the proven cause without broad redesign; it preserves relevant existing behavior, handles the demonstrated trigger, fits repository patterns, and avoids a known regression in adjacent branches. Without a credible fix or clarifying question, keep investigating or classify as inconclusive.

### 8. Freshness

Immediately before publication: refresh the MR head SHA and diff refs; refresh Jira `updated` state, comments, attachments, and MR discussions; re-read the cited source; confirm the line is still changed and anchorable; check that no discussion or push already addressed it. A defect that another open MR already fixes stays out of the comments; name that MR in the report to the user (user, 2026-12-25). Any head change invalidates line anchors and requires revalidation.

## Verdict rules

### Valid

Causality, reachability, semantics, and impact proven; the complete dossier supports the interpretation; no defeating counterexample from the refutation pass; the defect statable without hedging; a plausible scoped fix.

### Rejected

Any evidence disproves the claim. Keep it private. Example:

> Candidate: `observer?.disconnect()` is redundant because a null guard appears below callback creation.
>
> Counterevidence: the callback closes over the nullable outer variable before the guard; TypeScript does not preserve that later narrowing inside the closure, and `observer.disconnect()` produces `TS18047`.
>
> Verdict: `rejected`. Do not publish the comment.

### Inconclusive

Plausible but unprovable from reachable source, tests, configuration, or current documentation. Never publish it as a question to transfer investigation to the author; ask only when the missing fact is genuinely the author's and the user explicitly wants question-style feedback.

## Positive validation examples

### Batched observer entries

A callback reads only the first entry. Before commenting:

1. confirm the observer can deliver multiple relevant entries;
2. confirm their order and which entry represents current state;
3. construct the exact batch, such as `[enter, leave]`;
4. prove the current code schedules work from stale state;
5. run a focused regression test.

### Feature-flag fallback

A fallback is conditional. Before commenting:

1. enumerate supported flag combinations;
2. trace which block renders in each combination;
3. compare fallback and resolved layout for row count and empty data;
4. confirm a `null` fallback reintroduces the reviewed layout change;
5. verify the proposed fallback preserves branded and single-row variants.
