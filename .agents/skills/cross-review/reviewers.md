# Selecting and running reviewers

Use this procedure for each round of cross-review, council and independent project reviews. A review pass requested by a parent runs solo. Respect a request to work without subagents.

## Choose one independent reviewer per available vendor

Include both OpenAI and Claude wherever possible, regardless of the model in the chat. A Codex-only environment runs a separate OpenAI reviewer, even on the same model. A Claude-only environment runs a separate Claude reviewer. The parent never reviews in place of a delegate.

1. Apply the target project's review rules to this round. Inspect the host's authorized delegation routes. Search the full model catalog if the default list is partial. For each of Astra, Sol and Opus, resolve the latest standard release that supports **extra high** reasoning (`xhigh`). Compare numeric versions and deduplicate accounts, aliases and gateways.
2. From this file's directory run `python3 scripts/reviewers.py astra sol opus`, passing **only** the available families. For example, use `python3 scripts/reviewers.py astra sol` for Codex alone. Use CodexBar's active Codex account. For Claude, use the active account or select a configured token account with `--claude-account <label>`.
3. Launch every model in `primary` at `xhigh`. Set the resolved ID and the host's documented option for that exact effort. Verify the effective model and effort. A route that silently lowers effort cannot satisfy the request.

The helper reads `codexbar usage` independently for each available preferred model. `remainingPercent` shows the smallest remaining share across applicable shared and model-specific windows. Keep raw account data private.

| Vendor | At least 10% left or unknown | Below 10% or preferred model unavailable |
| --- | --- | --- |
| OpenAI | Astra | Sol |
| Anthropic | Opus | Opus if below 10%; no fallback |

Treat a missing CLI, unverified account or unusable reading as unknown. If only one model is available for a vendor, try it even with a low remaining quota. If a provider rejects the preferred model for quota, try its fallback once, if it has one. Keep the other review running. Exclude a vendor only when all its eligible routes are confirmed unavailable, for example due to exhausted quota or missing access. Report the reason and keep its unresolved findings open. An empty primary list leaves the review incomplete.

## Run the round

- Start fresh reviewers in parallel where supported. Give each the same snapshot and self-contained brief without chat history. Include requirements, decisions, scope, evidence, check results, instruction and guide paths, and the required verdict format. Name FFF and ast-grep for code search.
- Ask reviewers to investigate independently, trace callers, reproduce suspected defects and run focused tests. Allow temporary edits, builds and experiments in isolated copies of the snapshot within the user's permissions. Coordinate shared resources and clean up experiments. State in the brief that reviewers return evidence and proposed fixes while the parent owns changes to the submitted work, publication, memory updates and further delegation.
- Follow the host's completion protocol. Keep the snapshot stable until the round ends. For a transient failure or missing verdict from a selected primary, retry that reviewer once. Collect all selected primary verdicts, at least one. Report the exact gap if a required verdict is still missing. A silent reviewer never counts as approval.

## Record the outcome

After each review loop, retain one Hindsight record per responding model tagged `topic:review-outcome` and `reviewer:<model>`. Use the executed model ID in lowercase without a gateway or provider prefix. Start with `Review outcome: <project>, <MR or task>, rounds <n>, findings <n> (fixed <n>, declined <n>, disproved <n>)`. Repeat the counts as `metadata` keys `rounds`, `findings`, `fixed`, `declined`, `disproved`, add `effort` (the level the reviewer ran at) and `stage` (`council` or `cross-review`), and list each finding's severity and fate. Council and cross-review of one task get separate records.
