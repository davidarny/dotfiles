# Review passes

Run after the task dossier and project-rule checklist are ready. The passes generate falsifiable candidates; the [validation gate](validation-gate.md) decides what survives. Pick the probes that fit the changed contracts, not a quota or a per-line checklist.

## Independent perspectives

Apply `$code-review` with two separate perspectives:

- **Requirements and behavior:** each relevant requirement and correctness invariant against reachable behavior; data and state traced through actual callers, error paths, and consumers; the tests that claim to protect those paths.
- **Standards and design:** documented rules, plus a maintainability pass: avoidable branching, indirection, duplicated state, weak type boundaries, misplaced responsibilities, non-atomic updates. Seek a concrete restructuring that removes complexity while preserving required behavior; distinguish a mandatory rule from a design judgment.

With native subagents and delegation allowed, run both in parallel on the same pinned diff, commits, dossier, and guides, with independent discovery, a bounded scope each, and trigger, impact, source evidence, counterevidence, and a plausible fix required per candidate. Solo, run them as separate passes. A follow-up uses only what the selected discussion needs.

An MR authored by the user (`d.arutyunyan`) gets a third perspective: one Sol reviewer started as in `$sol-loop` steps 1–2, with its round 1 brief on the pinned base and head. Its findings are candidates like any other; a fix of them pushed under this review goes through the sol-loop rounds the global rule requires before push. Skip it when Sol is unreachable or the user asked to work without subagents, and say so in the report.

The parent revalidates candidates, merges duplicates, and orders surviving findings by consequence while keeping each tagged as behavior defect, rule violation, or design concern. Agent agreement, persuasive wording, accepted replies, and resolved threads are not correctness evidence.

### Mostbet overrides for imported skills

- Use the MR's resolved base/head and the Jira dossier; no fixed-point question, issue-tracker setup file, or setup skill.
- Audit mandatory project rules even when tooling enforces them; verify a candidate rather than assuming lint covers it.
- File length, smell labels, speculative future callers, and an imagined cleaner design are prompts to investigate. A structural finding needs a demonstrated maintenance cost, an applicable rule or concrete design problem, and a scoped alternative; explain the cost rather than inventing a runtime failure.
- Use Mostbet's validation, publication authority, and [comment format](comment-format.md). Do not publish the two agents' raw reports, force their headings or word limits, or turn review into implementation, approval, or a larger refactor.

## Design principles and convention probes

A missing documented rule proves nothing about quality. Judge against the design principles first, then against the conventions current usage establishes. Probes with named costs:

- **KISS.** Count the concepts a reader holds to follow one path: boolean parameters forking behavior deep in shared code, wrappers adding an implicit step, state threaded through a call chain for one branch.
- **DRY.** One concept written twice, especially adjacent and in two syntaxes; the cost is the pair drifting apart unnoticed.
- **SRP.** Name each responsibility a function holds. A helper that acts, validates a response, asserts state, and cleans up has four, and its caller keeps none.
- **YAGNI.** The branch no supported input reaches, the parameter one caller passes, the return field one consumer reads.

Measure the diff against the nearest existing equivalent (the directory or module already solving the same kind of task) on size, division of labour, and where the meaning lives. A helper directory larger than every comparable directory combined, feeding spec files with no assertions, is a measurement the author can check.

Establish each undocumented convention by counting current usage in comparable files, judge the diff against that count, and report the count when the user questions a call. Conventions to probe when touched:

- **Named types.** A module's public shape carries a name in a `*.types.ts` file. Flag an inline shape when it also duplicates a declaration, leaves an exported function's return type anonymous, or writes one concept in two syntaxes. Method shorthand and arrow properties differ under `strictFunctionTypes`.
- **Module constants.** Static objects and arrays follow the repository's dominant casing; a static value built inside a render or a call is a rebuild the caller pays for.
- **Test selectors.** e2e assertions use the project's marker schema; a third-party class name, computed style, or element geometry breaks on an unrelated change.
- **Comment and message language.** Code comments, JSDoc, and assertion messages follow the repository's stated language.

A convention finding still passes the gate: the establishing count, the concrete cost in this diff, and a fix the file can hold.

## Test sensitivity

For tests covering changed behavior, name the regression the test prevents and ask: **if the implementation lost that behavior, would this test fail?** Follow the mock and assertion, not the name. The test must observe the real boundary: a timeout test exercises cancellation of a pending operation, not an injected error with a timeout-like message; a retry test shows the next attempt after the relevant failure. Mocks control external dependencies while keeping the contract under test. A Jest config that maps CSS modules and SVG to stubs (as `mostbet-next` does) leaves unit tests unable to prove a computed style or rendered graphic; that claim needs a rendered check on a production build and stays `inconclusive` when none is permitted.

When source cannot settle sensitivity, compare the correct and a deliberately broken variant through a small temporary mutation or negative control in an isolated setup, without changing the submitted branch, proportional to the claim; add no mutation-testing dependency and demand no tests for every line. A finding names the missing protection and the smallest regression test that supplies it.

Read global test setup, automatic mocks, fixtures, provider helpers, fake timers, and the configured environment before proposing test changes.

## Real boundary continuity

Trace one actual value through producer, adapters, serialization, persistence, and final consumer or UI; required fields, units, compound identity, context, and error meaning must survive each changed boundary. A field collected upstream but dropped before the consumer does not satisfy the requirement.

Where a new producer/consumer contract is tested only with hand-built fixtures, check whether either fixture can drift from the real output; prefer a focused check that passes the real producer result to the consumer or serializer and proves the specific field at risk.

Read the actual error contract of wrappers: returning `{ data, error }` differs from throwing, and options may switch it. Verify before recommending retries, `allSettled`, or a new error boundary.

For flattening, merging, filtering, deduplication, and cache-key changes, identify what distinguishes two valid inputs; check collisions (same key in different domains) and raw versus rendered counts. Equal-looking values or functions do not have interchangeable identities.

## Interrupted work and repeated entry

For changed asynchronous or stateful flows, trace start, success, error, the window before recovery, cancellation, superseding request, unmount, and re-entry; establish who owns the operation and who clears its loading state. An ignored stale response can leave a flag stuck; an error can re-enable an observer and retrigger the same request forever.

Test the reachable sequence, including ordering or batched delivery, and empty or filtered data when a sentinel, listener, or next request depends on visible content. A timing story alone is not proof; use source and a focused state/event check when order matters. `page.reload()` starts a new document with fresh app state, so a test built on it cannot cover repeated delivery or reopening within one document; re-trigger inside the page.

Keep resource cleanup tied to acquisition even when a sibling operation fails first. For UI transitions, compare loading, ready, empty, and error states, including geometry, semantics, and event ownership: a backdrop event bubbling through player handlers or a heading disappearing after hydration is part of the contract.

## Other consumers and observable outcomes

When a candidate depends on effects outside the changed module, use `$blast-radius`: trace actual consumers, dependency versions, local patches, and lifecycle order, then test the key safety assumption with real code where feasible. Existing Mostbet tools and scope govern this pass; companion skills or agents the imported skill names are not required.

Group callers by their assumptions (payload shape, callbacks, default options, flags, cleanup ownership) rather than applying one fix everywhere. Verify a neighboring proven solution's preconditions before reusing it.

For monitoring, fallback, retries, or durable history, start from the failure the task promises to handle and follow it to the observable signal or retained result, including early exits and paths that never issue the request or event. Verify required data survives after temporary artifacts expire. Keep unrelated gaps separate from the diff.

## Recheck after a correction

Validate the original trigger and the adjacent behavior the proposed fix changes. Classify each subclaim independently: a comment may combine a valid defect, an incorrect explanation, and an unsafe fix; keep the valid part only.

When consulting old discussions, compare comment time with MR versions: GitLab may reanchor a note to a later revision, so its current position may not be the originally reviewed code. Read the matching version before calling a historical claim wrong or addressed.
