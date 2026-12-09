---
name: dats-team-for-qa
description: Use to write or publish a For QA handoff in a Dats.Team Jira issue description with concrete tester scenarios and expected results.
---

# Dats.Team For QA

Owns tester-facing content, structure, and publication in the Jira issue description. Apply `$writing-for-humans` and `$jira-syntax`. QA guidance lives in Jira only, never in a GitLab MR description or comment.

## Gather the QA contract

Read the Jira issue and relevant MR or change. A purely technical change that leaves product functionality unaffected may skip separate QA once developers have verified it themselves. QA text lives in the issue description in every case (user, 2026-11-24): for a skip, the `h3. For QA` section states why separate QA is unnecessary, what developers checked, and what they observed, and Jira comments carry no QA paragraph. After review the issue can proceed to release through the available Jira transition.

For changes that go to QA, extract only what a tester needs:

- reachable MR link, when one exists;
- environment, route, role, feature flag, viewport, device, cache, or network preconditions that materially affect the scenario;
- the main user action and observable expected result;
- fallback, error, or regression cases directly affected by the change;
- a measurable acceptance threshold only when the task requires one.

The tester's only tools are the deploy panel and a browser: they deploy the MR branch to a preprod stand and run every scenario there before release, without access to the code, Git, MRs, or pipelines (user, 2026-10-28). Deployment is their routine, so scenarios start on the stand with the branch already deployed (user, 2026-10-28). Write each check as a browser-observable action and outcome (what the page shows, how the UI behaves, what DevTools exposes); server-side and CI effects stay with the developer's own verification. Describe source-traced regression risk in the same browser terms. For CI or build changes with a product regression risk, describe the affected browser behavior and compare it with a preprod stand running master when useful.

Leave out implementation details, full benchmark output, and generic neighboring checks. Setup, environment readiness, and expected results come from evidence; report a blocker when evidence cannot define a meaningful result. A missing account, flag, or balance prerequisite stays a prerequisite, never an assumed result.

QA deploys one branch at a time and tests branches separately: give each branch its own handoff and never ask QA to deploy several branches together. An engineering investigation report goes in a separate Jira comment through `$dats-team-jira-comment`.

## Structure

Start with `h3. For QA`, then the reachable MR link. Name the branch beside it only when it differs from the Jira key, such as a kebab-case suffix. With several branches, title each section `h3. For QA: <branch>`. A narrow change takes a short sentence or compact bullets; a multi-step change adds only sections that carry information:

- `*Предусловия*` for required setup;
- `*Основной сценарий*` with numbered user actions;
- `*Ожидаемый результат*` with observable outcomes;
- `*Fallback*` for a verified fallback path;
- `*Регрессия*` for source-traced neighboring behavior.

Omit empty headings. Preserve exact routes, flags, response codes, and commands the tester needs to reproduce or judge the scenario. When an expected result is a visible state, put its screenshot beside it by the screenshot rule of the global communication rules, uploaded and embedded as in `$dats-team-jira-comment`. Reread the For QA sections with the `$writing-for-humans` checks before publishing; use `$show-me` when a compact scenario/outcome comparison or sequence helps, in Jira-supported markup. The handoff covers what the tester should do and observe, not the author's unperformed checks. No `h3. TL;DR` prefix.

Publish in the issue description, not a comment: replace the existing For QA sections, or append them at the end when absent, keeping the rest byte-identical. A request to write or publish For QA authorizes that description edit with the screenshots it embeds, and no other field. When only a draft is requested, return the body without a Jira write.
