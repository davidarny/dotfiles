# Dats.Team

Rules for Dats.Team work. `AGENTS.md` points here; they are as mandatory as `AGENTS.md` itself.

## Dats.Team network access

- Before the first network request to any Dats.Team resource in a turn, verify real Jira reachability with:
  `curl --silent --show-error --fail --connect-timeout 5 --max-time 10 https://jira.dats.tech/rest/api/2/serverInfo | jq -e '.baseUrl == "https://jira.dats.tech"' >/dev/null`
- This preflight gates all Dats.Team hosts and tools, including GitLab and the MCP servers `elasticsearch-main`, `mostbet-elasticsearch`, `grafana`, `sitespeed-minio`, `heapdumps-minio`, `atlassian-jira-dc`, and `atlassian-confluence-dc`.
- If the preflight fails, do not call Dats.Team resources and do not diagnose the failure as credentials, permissions, MCP startup, or service health yet. Tell the user that GlobalProtect may be disconnected, ask them to connect it, and rerun the preflight after they confirm.
- Rerun the preflight before troubleshooting any Dats.Team `403`, timeout, DNS, connection, or unexpected MCP availability error. GlobalProtect processes, the enabled system extension, and `utun` interfaces do not prove that its tunnel is connected.

## 1Password service account

For multi-step Dats.Team work that needs `op` reads, the user-provided service-account token is `op://Dats.Team/tbe3x4eaohwazuhb57nykoedza/credential`. Use [1password-handoff](../skills/1password-handoff/SKILL.md) to acquire it once into a task-owned snapshot while the user can authorize the initial read. A read-only probe on 2026-09-28 confirmed that the token can access the `Dats.Team` vault; prove the task's required item access before leaving the run unattended. Keep `OP_SERVICE_ACCOUNT_TOKEN` process-scoped to task-owned `op` calls so other 1Password workflows retain their normal account. The existing MCP secret environment already supplies application tokens; do not put this service-account token into its global template.

## Jira task creation

For Jira issues created through the standard issue API, assign `d.arutyunyan` and include `i.tyapkin` in Request participants unless the user names different people. For MST tasks, pass `"assignee": {"name": "d.arutyunyan"}` and `"customfield_10602": [{"name": "i.tyapkin"}]` under `jira_createIssue.customFields`. For another project, resolve its create fields before using the same people. Read the created issue and confirm both fields; correct a missing value before reporting completion. OPS Help Desk portal requests use their own form and infra triage assignment.

## MST Jira workflow

The user supplied the workflow diagram on 2026-10-14. Use it to understand the process; read the issue's current transitions and their fields before each status change. Other projects and issue types may use another workflow.

| Process | Status sequence |
| --- | --- |
| Design | `Готово к проектированию` → `Проектирование` → `Согласование проектирования` → `Готово к разработке` |
| Development and delivery | `Готово к разработке` → `В процессе` → `Ревью` → `Готово к тестированию` → `Тестирование на DEV` → `Тестирование на STAGE` → `Готово к релизу` → `Приемка на проде` |
| Waiting and rework | `Backlog`, `Нужен фидбек`, `Ожидает Front/Back`, `Доработки`; return through the transitions currently offered by Jira |
| Additional stages | `Готово к демо`, `Тест Ревью` |
| Terminal outcomes | `Закрыта` for completed work; `Отмена` for cancelled work |

- The initial arrow enters `Готово к разработке`. The diagram also contains return paths; the main sequence does not require advancing every issue through every stage.
- A black `Все` marker means a global transition from all workflow statuses, even when its line looks like a loop. The diagram shows one for `Отмена` as well as `Закрыта`. Conditions, permissions, validators, and transition fields can still affect the actions offered for a particular issue and actor; the marker alone does not prove an API call will succeed.
- Use the explicit `Отмена` transition for cancellation. `Закрыта` and a manually supplied resolution are not substitutes. Do not edit `status` directly or guess transition IDs from another issue.
- If cancellation is absent from the current transition list, follow the user-confirmed route to `В процессе`, using `Готово к разработке` as an intermediate stage when needed. Read back `В процессе`, then fetch transitions again and select `Отмена`. The user clarified this route on 2026-10-14; stopping at `Готово к разработке` is insufficient. The route held for issues the user reported. For an issue reported by someone else, `Отмена` was offered from none of `Готово к разработке`, `В процессе` and `Ревью` (2026-10-19): ask the user how to proceed after the first refreshed list. Distinguish transitions with the same destination by their IDs and fields; do not assume their conditions or effects are identical.
- Absence from one status's transition list is insufficient evidence of an administrative blocker. Check the applicable workflow route and actual validation errors before escalating or moving the issue to `Нужен фидбек`. Do not cycle through unrelated testing or release stages to discover actions.
- Publish and verify the cancellation reason before transitioning. Reuse an existing comment for the same decision; remove a superseded blocker claim when later evidence disproves it. Read back the final `Отмена` status, resolution, and saved comment before reporting cancellation.

## Jira status changes

- Before creating a separate issue for existing work, check the original issue and linked MR. Reuse them for work already implemented or covered there. Create a separate issue only for an independent scope of work or when the user explicitly requests separate tracking.
- Before planning work on a Jira issue, read every linked issue (parent, child, related, cause, duplicate) in full — description and comments — and follow their links one more level when they touch the same code or decision. Linked issues carry agreed decisions, overlapping open work, and known defects in the same code path.
- When the user assigns implementation of an existing issue in `Готово к разработке`, inspect the issue and transition fields, estimate the agent's own active effort for investigation, implementation, checks, and CI follow-up, then set a realistic `timetracking.originalEstimate` and move it to `В процессе` before implementation. Exclude waiting for resource slots, installs, builds, tests, CI, or access, and exclude cancelled work. Do not reuse a human developer estimate or a fixed default. Read back the status and estimate.
- When the assigned Jira work and its required checks and deliverables are complete, ensure the issue is in `Ревью` before the final response. Read its current status, follow the available workflow path to `Ревью`, and verify the resulting status. If Jira offers no valid path, report the exact workflow blocker.
- Treat work as ready for `Ревью` or task-owned cleanup only after every material, testable hypothesis has been actively checked and all planned validations are complete; lack of a measured optimization is inconclusive, and any real external blocker must be named with conclusions limited to verified facts.
- Move an issue to `Нужен фидбек` when a specific missing fact or external decision blocks progress after checking the evidence and viable technical choices, and for every approval request to analysts or another team (a reviewer asking to "get an approve from the analysts" included): the approvers go into the feedback owner field and the explanation into the transition comment. A plain comment with mentions is not an approval request; the user removed one on 2026-10-23. Make a defensible technical choice yourself when no external decision is needed.
- Analysts are identified by Jira groups, not by issue fields: `Adv_BSAnalytics` members split into `Adv_BSA_MST` (platform: language, locale, translations, footer, profile), `Adv_BSA_MarketingCRM` (CRM popups, notifications), `Adv_BSA_Casino`, `Adv_BSA_Sport`, `Adv_BSA_Marketing`. Read groups with `GET /rest/api/2/user?username=<user>&expand=groups` and pick the owners of the touched domain. [MST-198713](https://jira.dats.tech/browse/MST-198713) holds the approved general principle of lazy loading with a brief loader; cite it for similar changes.
- The `Нужен фидбек` transition (id 351 in MST) carries the full explanation itself: one request with `customfield_17406` (Ответственный за фидбек, the person who must answer) and the complete comment (the blocker, what was checked, the precise question) as the transition comment. A hidden validator rejects the transition without that comment (the error is the generic "Необходимо заполнить обязательные поля" with an empty `errors` map), and a comment published separately before it leaves a redundant second comment on the issue. Routes, in order:
  1. MCP `jira_transitionIssue` with `fields: {"customfield_17406": [{"name": "<user>"}]}` and `customFields: {"update": {"comment": [{"add": {"body": "<full comment>"}}]}}`. Verified on 2026-10-21 only that `fields` alone is rejected; the `customFields.update` form follows the tool's own documentation and is the first thing to try.
  2. `uv run ~/.agents/skills/jira-communication/scripts/workflow/jira-transition.py do <KEY> 351 -c "<full comment>" --fields-json '{"customfield_17406":[{"name":"<user>"}]}'`, which also lints the wiki markup.
  3. REST, verified on 2026-10-21: `POST /rest/api/2/issue/<KEY>/transitions` with `JIRA_API_TOKEN` and the body `{"transition":{"id":"351"},"fields":{"customfield_17406":[...]},"update":{"comment":[{"add":{"body":"..."}}]}}`.

  `jira issue move --comment` cannot set the feedback owner, so the jira CLI is not a route here. Read back the status, the feedback owner, and the saved comment.
- Cancel an issue only when the user asks to cancel the issue itself, or evidence supports stopping its work. A request to drop an approach or topic inside an issue re-scopes the work: keep the issue and continue under it. Before the transition, publish and verify a Jira comment explaining the reason and linking a duplicate or successor when one exists. For either transition, inspect the available workflow and fields through the Atlassian route below, then verify the final status and saved comment.
- For MST status routing, follow the MST Jira workflow above. If `Отмена` is absent, move through the available route to `В процессе` and refresh transitions after each step before declaring a blocker. Cancellation ends in `Отмена`; `Закрыта` is a different outcome.

## Time tracking

- When asked to log time, distribute it from the current date forward across Monday–Friday only, with a maximum of 6 hours per working day across all issues. Count existing entries toward each day's limit and use the user's Jira timezone. A different period or limit requires an explicit user instruction.
- Use recorded active effort or the agreed realistic estimate as the task's booking total. Deduct time already logged for the same work and preserve existing entries. Keep estimates distinct from measured time.
- Read back saved worklogs and verify issue totals, dates, weekdays, and the daily limit. After an ambiguous write, check existing entries before retrying to avoid duplicates.

## Dats.Team projects

Applies to Dats.Team projects, normally located under `~/Developer/Dats.Team`. Ignore this section for unrelated projects.

- Task branch: the exact Jira key, e.g. `MST-185094`, `INFRASTRUC-79752`. When one task needs several branches at once, suffix the key in kebab-case: `<KEY>-<suffix>`, e.g. `MST-207625-sidebar`. Commits still carry `[<KEY>]`. Derive the key from the issue, current branch, or MR; ask only when creating a task branch requires an unknown key. Existing release branches use the exact supplied release name through `mostbet-release-update`. Read-only work needs no new branch or invented key.
- Commit: `type: [KEY] imperative lowercase description`, no period. Types: `feat`, `fix`, `chore`, `refactor`, `docs`, `test`, `perf`, `style`, `ci`, `build`.
- Forge: GitLab at `gitlab.dats.tech`. Use authenticated `glab`, never `gh`. Run `glab` from the target repository checkout; outside one, `glab` targets `gitlab.com`, so pass `--hostname gitlab.dats.tech` to `glab api` and `-R gitlab.dats.tech/<group>/<project>` to other commands. Treat a GitLab `401` as a token problem only after confirming the request went to `gitlab.dats.tech`.
- MR: follow [dats-team-mr-create](../skills/dats-team-mr-create/SKILL.md) for title, Russian body, assignee, reviewers, duplicate handling, and publication. Prefer a description file for multiline text; use `master` for task MRs unless the requested workflow specifies another target.
- Git over SSH signs through the 1Password agent and may wait for approval. For unattended Git work, run the whole Git command or script with process-scoped HTTPS rewriting and the `glab` credential helper, including fetch, push, and tags. This also covers scripts that call `git ... origin` without changing the saved remote:

  ```sh
  env \
    GIT_CONFIG_COUNT=4 \
    GIT_CONFIG_KEY_0=credential.helper GIT_CONFIG_VALUE_0= \
    GIT_CONFIG_KEY_1=credential.helper GIT_CONFIG_VALUE_1='!glab auth git-credential' \
    GIT_CONFIG_KEY_2=url.https://gitlab.dats.tech/.insteadOf GIT_CONFIG_VALUE_2=git@gitlab.dats.tech: \
    GIT_CONFIG_KEY_3=url.https://gitlab.dats.tech/.insteadOf GIT_CONFIG_VALUE_3=ssh://git@gitlab.dats.tech/ \
    git fetch origin
  ```

  Replace the trailing `git fetch origin` with each Git command or script to run. Before leaving the run unattended, check that `glab auth status --hostname gitlab.dats.tech` (without `--show-token`) reports keyring storage, verify `git ls-remote --get-url origin` resolves to HTTPS under the same environment, then make one real read-only `git ls-remote origin HEAD`. Keep tokens out of URLs, arguments, logs, and repository files. Verify a published remote head through `glab api .../repository/branches/<branch>`.
- A CI value defined in neither the project repository nor `datsteam/ops/deploy` (for example `E2E_PLAYWRIGHT_IMAGE`) lives in GitLab CI/CD settings and belongs to OPS. Locate where a value is defined before proposing a change; for an OPS-owned value, report the required change and its timing to the user and keep repositories unchanged.
- View pipeline: `glab mr view <id>`, `glab ci status`
- Long runs (builds, E2E, CI pipelines) start in the background with a monitor whose filter matches failures as well as completion. Read and report each failure as it appears, and keep the user informed between events; the user should never have to background a command or ask whether it is stuck.
- Watch a CI pipeline with exactly one monitor. Call `glab api --hostname gitlab.dats.tech` with an explicit project path so the watch survives worktree cleanup, print an `ERROR` line whenever a request fails or its response does not parse, and exit on every terminal status. Before cleanup and the final answer, confirm the monitor exited or stop it.
- GitLab issue comments use `glab issue note`; Jira comments use the Atlassian route below. Do not substitute a GitLab issue for a Jira issue.
- Browser: `glab mr view <id> -w`
- Say MR, not PR, for GitLab.
- Write code comments, JSDoc, Jira comments, and GitLab MR review comments in Russian.
- Dats.Team task worktree: for `mostbet-next`, follow [mostbet-worktrees](../skills/mostbet-worktrees/SKILL.md); it selects the layout supported by the task base, provisions the checkout, and validates Jira-labelled commits. For other repositories, when isolation is needed, create a direct sibling at `<repo-parent>/<repo-name>-<KEY>` using branch `<KEY>` from the current task base, normally `origin/master`, or attach the existing branch. Follow current repository provisioning instructions, inspect `.env.local` metadata before touching it, and use `mise` when dependencies are required.

## Publishing to the team

- A request to review a GitLab MR authorizes publishing validated inline findings within the requested review scope and reporting direct links, unless the user limits the result to draft, local-only, read-only, or report-only work. Review alone does not authorize branch edits, approvals, or merges.
- Keep 1Password and internal credential/access mechanisms out of Jira, GitLab, and other team-facing publications. Handle agent access problems privately in the coordination chat.
- Publish For QA only in the Jira issue description through [dats-team-for-qa](../skills/dats-team-for-qa/SKILL.md). Link to it from an MR; do not put QA scenarios in MR descriptions or comments.
- For automated report comments, lead with the verdict, then group the details under headed sections, with tables for per-item before/after values. Keep the main results table visible; reserve disclosure for long supplementary detail. Keep statistical formulas, raw significance values, internal hashes, and generic diagnostic instructions in linked documentation or artifacts. Review representative normal, warning, and failure outputs as reader-facing content before publishing a template change.

## Performance and monitoring

- For performance investigations, measure and profile the normal user workflow and its dominant stages before ranking proposals. Rank by saved work and scenario frequency; treat rare fast paths as secondary. Before recommending moving checks between stages, establish the actual commit/push cadence (a cadence or workflow frequency the user states is established; measure it only when unknown) and compare the complete workflow: moving the same wait is a feedback-timing change, and batching savings require evidence that batching occurs. Preserve coverage and state where feedback moves.
- When expanding synthetic monitoring, validate every included route on each target stand in its guest/auth role: HTTP status, final URL, rendered content, and hard/soft 404 detection proven against a missing-page control. Metric presence alone does not establish a valid page measurement.
- Do not propose A/B tests. The user cancelled further A/B work; resume it only after a new explicit user request.

## Dats.Team cleanup

Before the final response of every completed Dats.Team task, invoke the `dats-team-cleanup` skill. It removes only task-owned clean resources and restores only branches changed by that task. When there is nothing to clean up, finish without a cleanup disclaimer.

## Atlassian

For every Jira or Confluence URL, issue/page lookup, search, or action, **always use the matching Atlassian MCP first**: `atlassian-jira-dc` for Jira and `atlassian-confluence-dc` for Confluence. Extract the issue key or page identifier from the URL and call MCP directly; do not open the page first. Never use `agent-browser`, built-in browser, or generic web fetch while the matching MCP is available. Browser fallback is allowed only after verifying that MCP is unavailable/disconnected, authentication failed, or the required operation is UI-only/unsupported; state the reason before falling back.
