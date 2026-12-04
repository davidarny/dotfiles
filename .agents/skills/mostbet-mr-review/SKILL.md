---
name: mostbet-mr-review
description: Review Mostbet MRs or handle selected reviewer discussions against Jira requirements and current source.
---

# Mostbet MR Review

Keep candidate findings private, try to disprove them before publication, and finish at the user's requested verified outcome. Use `mostbet` for repository routing and cross-project impact; follow `glab-mr` before any GitLab write. Load [the comment format](references/comment-format.md) before drafting the first comment and the other `references/` files at the step that names them. When an outcome depends on an imported skill's rules, read that skill's file.

## Choose the review mode

- **Full MR review:** complete Jira and artifact dossier, then finding discovery across the whole diff.
- **Targeted discussion follow-up:** the same bar applied only to the requested discussions at the current MR head, with only the requirements, history, source, callers, and artifacts needed to judge those claims. Read every requested discussion and reply, including fixed, superseded, and rejected claims. Unrelated findings stay outside the ledger and action scope; never expand into a full review.
- **Comment rewrite:** restate the user's own existing comments in this format. Replace each note's body in place with `PUT /projects/:id/merge_requests/:iid/notes/:note_id`, one note per thread; a reply under the original leaves the old wording standing. A comment the user wrote is a claim to prove, not evidence.
- **Read-only reviewer pass:** another agent's brief (a sol-loop reviewer) on a base-to-working-tree diff. Apply sections 1–4 to the brief's base, intent, and Jira key, run the review passes solo, and answer in the brief's format and severity scale; skip the Sol perspective, delegation, comment format, publication, fixes, approvals, and MR-only steps (MR IID, head SHA, discussions, freshness).

Sections 2–6 describe the full review; a follow-up applies each step to the selected claims only, and a rewrite validates each restated claim the same way.

Classify each claim independently. Challenging comments calls for counterevidence; fixing findings includes scoped implementation, checks, commit, and push under the shared autonomy policy. Publish replies or resolve discussions when that is part of the requested outcome; resolve only after the concern is verified as addressed or explicitly withdrawn. Merge state GitLab already shows (conflicts, commits behind target) goes only in the user report and does not withhold approval of a clean diff. A thread resolved while its defect remains at the current head is reopened in place with current-source evidence. A thread still unfixed at the current head stays open and silent; a reply there must add information the thread lacks (a rebuttal of the author's counterargument, the specific gap a partial fix left).

## Review contract

- The diff defines the scope (base versus head); correctness is judged from complete source at the reviewed head and its real execution paths.
- Applicable repository rules are mandatory gates: map changed files to their instructions and audit the final diff; passing tooling or an existing violation does not waive a rule. A diff-introduced violation is a candidate.
- KISS, DRY, SRP, and YAGNI hold whether or not `code-style/` names them; an undocumented convention binds once current usage establishes it. Such a finding needs the concrete cost in this diff and a fix the file can hold.
- Evidence: the task, accessible linked artifacts, current source, tests, manifests, framework contracts. The dossier and candidate ledger stay private.
- Publish only `valid` new findings. In requested replies, explain rejected claims with counterevidence and inconclusive claims with the missing evidence.
- Comments in Russian; paths, identifiers, code, and commands in English.
- Audit a scope constraint the user states ("tests only, selectors on components are allowed") against every file outside its primary area and give the verdict in the report even when the diff honors it.
- Publication authority per the shared Dats.Team rules: a review request includes publishing validated inline findings within scope and reporting direct links; honor explicit draft, local-only, read-only, or report-only limits; review alone authorizes no branch edits, approvals, or merging.

## Delegate at the reviewer's level

Delegate a full review or an independent judgment pass only to a subagent with the same model and reasoning effort as the parent (set both explicitly when the tool permits) or a verified comparable level; otherwise run the pass in the parent. Lower-capability subagents get bounded mechanical work with checkable output (listing changed files, extracting issue fields, collecting CI results); verify it before use. Requirement interpretation, classification, discussion resolution, approval, and publication stay with the parent or a comparable reviewer.

## 1. Pin the review target

A remote-only brief («только удалённо», «только через glab api») limits local work, not publication: it replaces steps 1–2 with API reads. Pin base and head from the MR `versions` endpoint, read each file at the head SHA through `repository/files/<path>/raw?ref=<sha>` (instruction files included), and take test evidence from existing CI jobs. Under HTTP 429, request known files, a narrow `tree?path=`, or `search?scope=blobs`, wait 30–60 s, and repeat the same request. Word runtime, rendering, and design claims there as source-level.

1. Resolve the MR IID, project, source and target branches, base SHA, and head SHA. Fetch current refs and record the immutable comparison:

   ```bash
   git diff <merge-base>...<head-sha>
   git log <merge-base>..<head-sha> --oneline
   ```

2. Reuse a suitable checkout read-only. If another agent is editing it, read the pinned diff and source through immutable Git blobs, revalidate each finding against the latest head before publication, and run checks only when the checkout matches that head and stays stable; use an isolated clean worktree when checks need isolation and the user's limits permit it, otherwise wait. Preserve the other agent's checkout and changes.
3. From the repository root through each changed file's directory, read the applicable instruction files and referenced guides by the current agent's discovery precedence, without combining mutually exclusive fallback files. Build the project-rule checklist before judging correctness.
4. If a required guide cannot be read or a conflict cannot be resolved by precedence and task context, stop only the affected area and report the exact issue. If the head SHA changes, discard stale anchors and revalidate the checklist and every surviving finding.

## 2. Build the dossier before finding discovery

Read [the task context and artifact protocol](references/task-context.md) first; Atlassian Jira MCP first. Read the complete task, all comments, relationships, and every accessible task- or MR-linked artifact that can affect the diff. Complete the requirement matrix and artifact ledger before discovery, recording exact failures, contradictions, superseded requirements, scope, and non-goals. In a follow-up, record material unavailable evidence and stop only the claim that needs it.

Map intended behavior, changed contracts, relevant callers/callees, flags/configuration, tests, state boundaries, and cross-project edges from `mostbet`. Read every changed source file completely at the pinned head, including unchanged sections (in a follow-up: the full files needed for the selected claims). Trace each changed contract from real callers through callees, shared state, cleanup, and error handling, plus the unchanged modules, tests, and configuration that control those paths. CodeGraph for exact symbols and paths when its index belongs to the current worktree; FFF for file and literal search.

## 3. Discover and validate candidates privately

Read [the review passes](references/review-passes.md) before discovery. Apply `$code-review` with independent requirements/behavior and standards/design perspectives; the reference defines Mostbet overrides, bounded parallel work, test sensitivity, and the conditional use of `$blast-radius`. A follow-up uses only the pass that judges the selected claim.

Inspect every changed hunk with its context. Record per candidate: current path/diff line, requirement or invariant, falsifiable claim, reachable trigger and source-to-effect path, observable impact, supporting/counterevidence, smallest decisive check, plausible minimal fix. Prioritize broken requirements; reachable runtime/SSR/hydration/async/state/cache/error defects; flag and empty/partial-data regressions; security/data-loss/operational risks; misleading contracts whose scope contradicts behavior. In a follow-up, include a candidate only when needed to answer a requested claim.

A focus area the user names sets where to look first, not where to stop: sweep every declaration in the files it names (type shapes, data tables, module state, and the consumers of each). A second pass over them after the user prompts belonged in the first.

Read [the validation gate](references/validation-gate.md) before classifying. Prosecute the strongest concrete case for each candidate, then refute it with guards, caller preconditions, types, framework semantics, configuration, flags, tests, and reachable-state analysis; run the smallest decisive check when source evidence is insufficient. Never post formatting preferences, broad refactors, hypothetical future problems, or unrelated pre-existing defects.

Verdicts:

- `valid` — causality, reachability, semantics, impact, and a scoped fix are proven;
- `rejected` — evidence or a counterexample disproves it;
- `inconclusive` — the claim or impact cannot be established.

Missing tests justify a finding only when a concrete changed behavior has a demonstrated blind spot: name the regression existing checks would miss and the smallest check that detects it. A green test count or a test named after the behavior proves nothing about what it exercises. Only `valid` candidates become new findings; requested replies still cover rejected and inconclusive discussions without presenting them as defects.

## 4. Draft and audit the result

Word findings after validation, keeping location, reachable trigger, causal evidence, consequence, and scoped fix. Investigate meaningful uncertainty instead of turning an unverified suspicion into a question for the author; ask only when the missing fact belongs to the author and the review scope calls for it. Function length alone proves no defect; a retry recommendation needs the API's retry and idempotency contract. Wording neither replaces source inspection, tests, or linters nor grants fix, approval, or publication authority.

Apply [the comment format](references/comment-format.md) and `$writing-for-humans`; `$show-me` when a compact comparison, flow, or check/result view is clearer. Anchor each new finding to the narrowest current changed line. Discussion replies use concise Russian evidence and the applicable answer, without forcing `Фикс:` for a rejected or inconclusive claim.

Audit the complete batch before publication: re-read every cited line from the current head; refresh Jira and all in-scope MR discussions; verify requirement trace, reachability, specific impact, counterevidence, duplicates, addressed threads, and fix plausibility; rerun focused checks affected by the final interpretation. In a follow-up, refresh only the selected discussions, their current head lines, and material requirements/artifacts, and verify each requested claim, reply, fix, and resolution independently. If a mandatory check fails, keep the affected finding or action private.

## 5. Publish validated findings

Fetch fresh MR versions and SHAs immediately before posting; verify the returned position for each new inline finding or the exact discussion ID for an existing-thread reply. Use the `glab-mr` JSON inline flow when native anchoring is unavailable; consult `$glab-api` only for a REST operation or pagination it does not cover. A general resolvable discussion is the last placement fallback, with the limitation reported only to the user. Publish the complete validated batch for a full review, only the authorized response or fix for a follow-up; in a rewrite, `PUT` each new body to that note's id and confirm the returned body is the one you wrote. Leave new threads unresolved; revalidate if the head changes between audit and posting.

A published comment stays yours to correct: when later evidence shows a claim was overstated, wrong, or weaker than its `Фикс:` implies, rewrite that note and say so in the completion report.

## 6. Report completion

Finish the requested result: a full review ends with a verified report and direct links to every published finding; a follow-up covers every requested discussion and only its authorized action; a re-review uses the current head.

Lead with the outcome, then the findings or observed behavior supporting it. State CI as it stands at the reviewed head: a job still running is unfinished, not green. When no candidate survives, say plainly that there are no findings in the reviewed changes and summarize useful completed checks. Keep revision SHAs, candidate counts, access logs, and the evidence ledger in working records; use descriptive links for findings and evidence the reader needs. Reader-friendly reporting does not reduce the investigation, freshness, or validation requirements above.
