---
name: dats-team-review
description: Apply before dispatching reviewers for council, code or measurement reviews in Dats.Team and Mostbet.
---

# Dats.Team reviews

Use the target project's identity, including Mostbet, a Dats.Team task, a checkout under `~/Developer/Dats.Team` or a `gitlab.dats.tech` remote. This includes worktrees and reviews without a checkout. A mention of the company in another project's files does not put that project in scope.

1. Follow the [Dats.Team network preflight](../../references/dats-team.md#network-access) before contacting company services. Use only company or user-assigned endpoints for company work. Keep company data off public free tiers.
2. Only the coordinator dispatches reviewers. Alongside the [standard reviewers](../cross-review/reviewers.md), request **one** additional independent review from `dats.team/coding-agent-heavy` at **high** through the company gateway. Resolve the host's equivalent ID for provider `dats.team` and model `coding-agent-heavy`. Repeat this for every round, including rechecks. Use the same snapshot and brief.
3. Heavy is advisory. If the network preflight fails, skip the gateway call and let the primary reviewers continue with available evidence. If Heavy is unavailable, fails or has no reply when the primary reviews finish, skip it without waiting or retrying. Stop any outstanding run before editing the checkout. Verify its findings on the evidence. It cannot grant or veto approval or replace a missing primary.
4. Include the user's `AGENTS.local.md` in the brief when present. For Mostbet code reviews use the delegated reviewer pass in [mostbet-mr-review](../mostbet-mr-review/SKILL.md). Validate runtime, CSS and layout claims with production measurements and include the numbers. A local production build suffices for CSS and layout, never timings.
5. Keep council scores, reviewer identities and automated review summaries out of Dats.Team MR descriptions.
