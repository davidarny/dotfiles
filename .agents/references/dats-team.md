# Dats.Team

Rules for Dats.Team work, as mandatory as `AGENTS.md`.

## Network access

- Before the first network request to any Dats.Team resource in a turn, verify Jira reachability:
  `curl --silent --show-error --fail --connect-timeout 5 --max-time 10 https://jira.dats.tech/rest/api/2/serverInfo | jq -e '.baseUrl == "https://jira.dats.tech"' >/dev/null`
- This preflight gates every Dats.Team host and tool: GitLab and the MCP servers `elasticsearch-main`, `mostbet-elasticsearch`, `grafana`, `sitespeed-minio`, `heapdumps-minio`, `atlassian-jira-dc`, `atlassian-confluence-dc`, `superset`.
- When it fails, call nothing and diagnose nothing yet (not credentials, permissions, MCP startup, or service health): tell the user GlobalProtect may be disconnected, ask them to connect it, rerun after they confirm. GlobalProtect processes, the enabled system extension, and `utun` interfaces do not prove the tunnel is connected.
- Rerun it before troubleshooting any Dats.Team `403`, timeout, DNS, connection, or unexpected MCP availability error.

## Missing access

When a resource the task needs is closed to the account (a Superset dataset or SQL Lab, a GitLab project, a Grafana folder, a server), request the access through the OPS Help Desk portal in the same task via [dats-team-infra-task](../skills/dats-team-infra-task/SKILL.md) (user, 2026-10-30): BI systems such as Superset take request type `1375` (Получение доступов (BI)), everything else type `861` (Выдача доступа). Link the ticket to the task, continue the work that does not depend on the access, and name the pending ticket in the report.

## 1Password service account

For multi-step Dats.Team work that needs `op` reads, the service-account token is `op://Dats.Team/tbe3x4eaohwazuhb57nykoedza/credential`. Acquire it once through [1password-handoff](../skills/1password-handoff/SKILL.md) while the user can authorize the read (a probe on 2026-09-28 confirmed access to the `Dats.Team` vault; prove the task's item access before going unattended). Keep `OP_SERVICE_ACCOUNT_TOKEN` process-scoped to task-owned `op` calls and out of the global MCP secret template.

## Jira task creation

Through the standard issue API, assign `d.arutyunyan` and add the acting team lead to Request participants unless the user names other people: `a.tokarev` from 2026-11-02 through 2027-02-02 (user, 2026-11-02), `i.tyapkin` after that unless told otherwise. For MST: `"assignee": {"name": "d.arutyunyan"}` and `"customfield_10602": [{"name": "a.tokarev"}]` under `jira_createIssue.customFields`; MST also requires `"customfield_15705": {"id": "16810"}` (Направление: tech) and `"customfield_18814": [{"id": "23987"}]` (Teams: DTF Platform). Epics (`issueTypeId` `10000`) additionally need `customfield_10009` (Epic Name) and take `customfield_11000` (Parent Link) `MST-180548` for platform-team epics; tasks join an epic through `customfield_10008` (Epic Link). For another project, resolve its create fields first through `GET /rest/api/2/issue/createmeta/<PROJECT>/issuetypes/<typeId>` (the `expand=projects.issuetypes.fields` form answers 404). Read the created issue back and fix a missing field before reporting. Before creating follow-up tasks, search Jira by topic words without label filters and read sibling tasks that reached a verdict; link follow-ups of a research issue with Relates, not Blocks. Create only tasks the team can finish with its own access, in its own code and repositories: a finding whose fix needs a new `patches/` patch of a dependency, a proxy, CDN, or other infrastructure change, or a request to backend or OPS stays a note in the research report (user, 2026-11-23). OPS Help Desk portal requests use their own form and infra triage assignment.

## MST Jira workflow

From the user's diagram (2026-10-14); other projects and issue types may differ. Read the issue's current transitions and their fields before each status change.

| Process | Status sequence |
| --- | --- |
| Design | `Готово к проектированию` → `Проектирование` → `Согласование проектирования` → `Готово к разработке` |
| Development and delivery | `Готово к разработке` → `В процессе` → `Ревью` → `Готово к тестированию` → `Тестирование на DEV` → `Тестирование на STAGE` → `Готово к релизу` → `Приемка на проде` |
| Waiting and rework | `Backlog`, `Нужен фидбек`, `Ожидает Front/Back`, `Доработки`; return through the transitions Jira currently offers |
| Additional stages | `Готово к демо`, `Тест Ревью` |
| Terminal | `Закрыта` for completed work; `Отмена` for cancelled work |

- The initial arrow enters `Готово к разработке`; return paths exist, and an issue need not pass every stage.
- A black `Все` marker is a global transition from every status (`Отмена` and `Закрыта` have one); conditions, permissions, validators, and transition fields can still hide it for a given issue and actor.
- Cancel with the explicit `Отмена` transition, never by editing `status`, supplying a resolution to `Закрыта`, or guessing transition IDs from another issue. When `Отмена` is absent, take the user-confirmed route to `В процессе` (via `Готово к разработке` when needed), read back `В процессе`, refresh transitions, then select `Отмена`; stopping at `Готово к разработке` is insufficient (user, 2026-10-14). For an issue reported by someone else, `Отмена` was offered from none of `Готово к разработке`, `В процессе`, `Ревью` (2026-10-19): ask the user after the first refreshed list. Distinguish same-destination transitions by ID and fields.
- Absence from one status's transition list is not an administrative blocker: check the workflow route and actual validation errors before escalating or moving to `Нужен фидбек`, and do not cycle through testing or release stages to discover actions.
- Publish and verify the cancellation reason before transitioning; reuse an existing comment for the same decision and remove a disproved blocker claim. Read back the final `Отмена` status, resolution, and comment.

## Jira status changes

- Before creating a separate issue, check the original issue and linked MR; reuse them for work already implemented or covered there. A separate issue needs an independent scope or an explicit request.
- Before planning work on an issue, read every linked issue (parent, child, related, cause, duplicate) in full, description and comments, and follow their links one more level when they touch the same code or decision.
- Before implementing an issue, validate every claim and requirement of its description against the current code, configuration, and project settings: run what can be run, and report a verdict with its evidence per item, including a criterion the code alone cannot meet (user, 2026-11-25).
- "Возьми в работу <issue>" asks for the whole issue: claiming it is the first step, and the same turn carries on into the work through `Ревью`.
- When assigned an issue in `Готово к разработке`: inspect the issue and transition fields, estimate the agent's own active effort, set `timetracking.originalEstimate`, move to `В процессе` before implementation, read back both.
- The estimate is agent run time in half-hour steps, 30 minutes at least: sum the planned steps (investigation, implementation, checks, review loops, MR and Jira updates, CI follow-up) at the pace of measured runs, leaving out waits for slots, installs, builds, tests, CI, and access, and cancelled work, then round up to the next half hour. Measured in datshub on 2026-12-09: a Node version bump across config and docs with two MRs ran 15 minutes end to end, a 30-minute estimate; a dependency update with input limits in schemas and forms, tests, a council round, and three Sol rounds ran 33 minutes, a 1-hour estimate. A figure above 2 hours names the step that takes that long. Figures of 2–10 hours set for six agent-implemented tasks were unrealistically large (user, 2026-12-09).
- When the assigned work, checks, and deliverables are complete, move the issue to `Ревью` before the final response along the available workflow path and verify; report the exact blocker when Jira offers no path. Before review, follow [dats-team-for-qa](../skills/dats-team-for-qa/SKILL.md) to publish the handoff or document a justified QA skip. Ready for `Ревью` means every material testable hypothesis was checked and all planned validations ran; a missing measured optimization is inconclusive, and a real external blocker is named with conclusions limited to verified facts.
- Move to `Нужен фидбек` when a specific missing fact or external decision blocks progress after checking the evidence and viable technical choices, and for every approval request to analysts or another team (including a reviewer's "get an approve from the analysts"): approvers go into the feedback owner field, the explanation into the transition comment. A plain comment with mentions is not an approval request (the user removed one on 2026-10-23). Make a defensible technical choice yourself when no external decision is needed.
- One issue carries one MR. After the merge the issue moves only forward: no return to `В процессе`, no second phase or follow-up MR under its key. Scope that has to wait for other merges is proposed to the user as a separate issue before the first MR. Work found after the merge is reported to the user, who decides whether it is done and where (user, 2026-12-16).
- Move to `Ожидает Front/Back` when the remaining work waits on another team's delivery, an OPS ticket included, and log the effort already spent in the same turn; `В процессе` means someone is working on the issue now (user, 2026-12-11).
- An `INFRASTRUC` ticket the agent filed that reaches `Приёмка` gets accepted without asking once the agent has verified its result itself (the datasource answers, the path opens, the access works): transition `Готово` (id 361, to `Закрыта`), then read the status back. A result that fails the check goes back through `Переоткрыть` with a comment naming what does not work (user, 2026-12-11).
- Analysts come from Jira groups, not issue fields: `Adv_BSAnalytics` members split into `Adv_BSA_MST` (platform: language, locale, translations, footer, profile), `Adv_BSA_MarketingCRM` (CRM popups, notifications), `Adv_BSA_Casino`, `Adv_BSA_Sport`, `Adv_BSA_Marketing`. Read groups with `GET /rest/api/2/user?username=<user>&expand=groups` and pick the owners of the touched domain.
- The `Нужен фидбек` transition (id 351 in MST) carries the explanation itself: one request with `customfield_17406` (Ответственный за фидбек) and the complete comment (blocker, what was checked, the precise question) as the transition comment. A hidden validator rejects it without that comment (generic "Необходимо заполнить обязательные поля" with an empty `errors` map), and a comment published beforehand leaves a redundant second comment. Routes, in order:
  1. MCP `jira_transitionIssue` with `fields: {"customfield_17406": [{"name": "<user>"}]}` and `customFields: {"update": {"comment": [{"add": {"body": "<full comment>"}}]}}` (verified 2026-10-23; the list takes several owners).
  2. `uv run ~/.agents/skills/jira-communication/scripts/workflow/jira-transition.py do <KEY> 351 -c "<full comment>" --fields-json '{"customfield_17406":[{"name":"<user>"}]}'`, which also lints the wiki markup.
  3. REST (verified 2026-10-21): `POST /rest/api/2/issue/<KEY>/transitions` with `JIRA_API_TOKEN` and `{"transition":{"id":"351"},"fields":{"customfield_17406":[...]},"update":{"comment":[{"add":{"body":"..."}}]}}`.

  `jira issue move --comment` cannot set the feedback owner. Read back status, feedback owner, and comment.
- Cancel an issue only when the user asks to cancel the issue itself or evidence supports stopping its work; dropping an approach or topic inside an issue re-scopes it, so keep the issue. Before the transition, publish and verify a comment with the reason and a link to a duplicate or successor when one exists. Inspect the workflow and fields through the Atlassian route, then verify the final status and comment. Cancellation ends in `Отмена`; `Закрыта` is a different outcome.

## Time tracking

- Log the agent's active effort on a task when its work ends (the move to `Ревью`, `Закрыта`, or `Отмена`), in the same turn and without a separate request (user, 2026-12-11).
- Distribute logged time from the current date forward across Monday–Friday only, at most 6 hours per working day across all issues, counting existing entries, in the user's Jira timezone. Another period or limit needs an explicit instruction.
- Log time in 30-minute increments. Round active effort up to a multiple of 30 minutes (16m becomes 30m, 31m becomes 1h) or use the agreed realistic estimate. Deduct time already logged for the same work, preserve existing entries, and keep estimates distinct from measured time.
- Take each date's weekday from `date -j -f '%Y-%m-%d' <date> '+%A'`, never from memory, and query `worklogDate` over the whole candidate range before writing.
- The Atlassian MCP has no worklog operation: write with `uv run ~/.agents/skills/jira-communication/scripts/core/jira-worklog.py add <KEY> <time> --started <date>T10:00:00 -c "..."` (move a misplaced entry with `delete <KEY> <worklogId>`) under process-scoped `JIRA_URL=https://jira.dats.tech JIRA_PERSONAL_TOKEN="$JIRA_API_TOKEN"`; `--dry-run` passes without them, a real write fails. Write `<time>` with a space between units (`"1h 30m"`): Jira rejects `1h30m` as an invalid duration, which `--dry-run` does not catch.
- Read back saved worklogs and verify totals, dates, weekdays, and the daily limit. After an ambiguous write, check existing entries before retrying.

## Dats.Team projects

Projects normally live under `~/Developer/Dats.Team`.

- Task branch: the exact Jira key (`MST-185094`, `INFRASTRUC-79752`). Several branches for one task take a kebab-case suffix, `<KEY>-<suffix>` (`MST-207625-sidebar`); commits still carry `[<KEY>]`. Derive the key from the issue, branch, or MR; ask only when a new task branch needs an unknown key. Release branches use the exact supplied name through `mostbet-release-update`. Read-only work needs no branch.
- Commit: `type: [KEY] imperative lowercase description`, no period. Types: `feat`, `fix`, `chore`, `refactor`, `docs`, `test`, `perf`, `style`, `ci`, `build`.
- Forge: GitLab at `gitlab.dats.tech` through authenticated `glab`, never `gh`. Run `glab` from the target checkout; outside one it targets `gitlab.com`, so pass `--hostname gitlab.dats.tech` to `glab api` and `-R gitlab.dats.tech/<group>/<project>` to other commands. A GitLab `401` is a token problem only after confirming the request went to `gitlab.dats.tech`. Say MR, not PR. `glab api` has no `--jq`: pipe its JSON to `jq` (structured commands such as `glab ci status` take `--output json --jq`).
- MR: [dats-team-mr-create](../skills/dats-team-mr-create/SKILL.md) owns title, Russian body, assignee, reviewers, duplicates, and publication. Prefer a description file for multiline text; target `master` unless the workflow specifies another.
- Git over SSH signs through the 1Password agent and may wait for approval. For unattended Git work (including scripts that call `git ... origin`), run each Git command or script with process-scoped HTTPS rewriting and the `glab` credential helper:

  ```sh
  env \
    GIT_CONFIG_COUNT=4 \
    GIT_CONFIG_KEY_0=credential.helper GIT_CONFIG_VALUE_0= \
    GIT_CONFIG_KEY_1=credential.helper GIT_CONFIG_VALUE_1='!glab auth git-credential' \
    GIT_CONFIG_KEY_2=url.https://gitlab.dats.tech/.insteadOf GIT_CONFIG_VALUE_2=git@gitlab.dats.tech: \
    GIT_CONFIG_KEY_3=url.https://gitlab.dats.tech/.insteadOf GIT_CONFIG_VALUE_3=ssh://git@gitlab.dats.tech/ \
    git fetch origin
  ```

  Before going unattended: `glab auth status --hostname gitlab.dats.tech` (without `--show-token`) reports keyring storage, `git ls-remote --get-url origin` resolves to HTTPS under that environment, and one real `git ls-remote origin HEAD` succeeds. Keep tokens out of URLs, arguments, logs, and repository files. Verify a published remote head through `glab api .../repository/branches/<branch>`.
- A CI value defined in neither the project repository nor `datsteam/ops/deploy` (e.g. `E2E_PLAYWRIGHT_IMAGE`) lives in GitLab CI/CD settings and belongs to OPS: locate where a value is defined first, and for an OPS-owned value report the required change and timing instead of editing repositories.
- Pipelines: `glab mr view <id>`, `glab ci status`; browser `glab mr view <id> -w`. Long runs (builds, E2E, CI) start in the background with a monitor whose filter matches failures as well as completion; report each failure as it appears and keep the user informed between events. Watch a pipeline with exactly one monitor through `glab api --hostname gitlab.dats.tech` with an explicit project path (survives worktree cleanup), print an `ERROR` line when a request fails or does not parse, exit on every terminal status, and confirm it exited before cleanup and the final answer. Match a failed `mostbet-next` job against the known CI flakes in the `mostbet` skill before retrying it.
- Verification deploys of a `mostbet-next` branch (tag `mostbet-next-<ver>-<stand>`) go to `preprod14` or `preprod15`. Every other stand needs the user's explicit choice for that deploy: `preprod17` is off-limits (user, 2026-10-28), and a stand from an earlier task is no precedent.
- GitLab issue comments use `glab issue note`; Jira comments use the Atlassian route. A GitLab issue is not a substitute for a Jira issue.
- Code comments, JSDoc, Jira comments, and MR review comments are in Russian.
- Apply [dats-team-review](../skills/dats-team-review/SKILL.md) before dispatching reviewers for every council, cross-review and measurement check, including rechecks. Keep non-review research delegates on Sol. Company data stays on company or user-assigned endpoints. Never send it to public free tiers.
- In `mostbet-next` and `mostbet-core`, keep personal instructions in `AGENTS.local.md` and its `CLAUDE.local.md` symlink. The user's own supplement is outside the team restriction on ignored AI configuration. Edit it only on request.
- Task worktree: for `mostbet-next`, [mostbet-worktrees](../skills/mostbet-worktrees/SKILL.md). For other repositories needing isolation, create a direct sibling `<repo-parent>/<repo-name>-<KEY>` on branch `<KEY>` from the task base (normally `origin/master`) or attach the existing branch; follow repository provisioning, inspect `.env.local` metadata before touching it, use `mise` for dependencies.

## Publishing to the team

- A request to review a GitLab MR authorizes publishing validated inline findings within the requested scope and reporting direct links, unless the user limits publication or changes. Review alone does not authorize branch edits, approvals, or merges. When the request includes approval, approve only once no valid finding or discussion whose claim validated as a defect stays open and no CI failure traces to the MR's own changes.
- Keep 1Password and internal credential or access mechanisms out of Jira, GitLab, and other team-facing publications; handle agent access problems privately in the coordination chat.
- Before attaching a file or archive to Jira or GitLab, scan its contents for home and temp paths, local endpoints, and secret-bearing URLs (bundler output embeds absolute home paths) and sanitize them; verify a GitLab upload through the path the API returned, since a lookup by numeric upload ID answers 403.
- Run the Jira wiki-markup validator as `JIRA_SYNTAX_SCAN_LOCALE=C ~/.agents/skills/jira-syntax/scripts/validate-jira-syntax.sh <file>`: under the default UTF-8 locale macOS awk aborts its dash scan on Cyrillic with `towc: multibyte conversion failure`.
- Publish For QA only in the Jira issue description through [dats-team-for-qa](../skills/dats-team-for-qa/SKILL.md); link to it from an MR instead of putting scenarios there.
- Automated report comments lead with the verdict, then headed sections with tables for per-item before/after values; the main results table stays visible, long supplementary detail goes behind disclosure, and formulas, raw significance values, internal hashes, and generic diagnostics go to linked documentation or artifacts. Review representative normal, warning, and failure outputs before publishing a template change.

## Performance and monitoring

- Performance investigations measure and profile the normal user workflow and its dominant stages before ranking proposals, by saved work and scenario frequency; rare fast paths are secondary. Before moving checks between stages, establish the actual commit/push cadence (a stated cadence counts; measure only when unknown) and compare the complete workflow: moving the same wait changes feedback timing, batching savings need evidence that batching occurs, and coverage and where feedback moves are preserved.
- SSH to synthetic-fleet hosts goes through their `speed.*` aliases in `~/.ssh/config` (find the alias by `HostName <ip>`): the alias's `ProxyCommand` (`~/.ssh/sitespeed-proxy`) pins the connection to the GlobalProtect interface. GlobalProtect split-tunnels only some fleet IPs, so a raw-IP `ssh` to the rest leaves from the home address and the host allowlist drops it at key exchange (`kex_exchange_identification: Connection closed` or `reset`, a healthy host included): a routing symptom, not a host failure. The proxy adds each missing host route with sudo on first use; for several hosts, add the routes in one sudo prompt through [sudo-handoff](../skills/sudo-handoff/SKILL.md) (`route -n add -host <ip> -ifscope <utunN> -interface <utunN>`) before the sweep (user, 2026-11-02).
- When expanding synthetic monitoring, validate every route on each target stand in its guest/auth role: HTTP status, final URL, rendered content, hard and soft 404 detection proven against a missing-page control. Metric presence alone is not a valid page measurement.
- No A/B test proposals: the user cancelled further A/B work until a new explicit request.
- Before saving a Grafana dashboard through the API or MCP, read its full current JSON and version, give each new panel an ID above the dashboard-wide maximum (row-nested panels included), and read the saved panels back.
- The `superset` MCP (`superset.lanabew.com`) runs under the account in the MCP secrets (the user's own `darutyunyan`, roles Gamma and Vitals, on 2026-10-30), so its access is that account's roles. A `status: pending` reply with a `job_id` (from `superset_chart_get_data` or `result_type: "full"`) means Superset queued the query asynchronously: read the data through `superset_chart_data` with `result_type: "results"`, building the query from the chart's `form_data` (`superset_dashboard_charts`). A chart 404 or `DATASOURCE_SECURITY_ACCESS_ERROR` means the account lacks that dataset, and a SQL Lab 403 means it lacks SQL Lab: name what is missing to the user, request it per [Missing access](#missing-access), and keep reading through dashboard RBAC meanwhile: `superset_chart_data` with `form_data: {"dashboardId": <id>, "slice_id": <chart on that dashboard>}` answers any query on that chart's dataset (verified 2026-10-30 for dataset 542 through dashboard 276). Physical columns absent from a dataset's Superset metadata (`Columns missing in dataset`) are reachable as adhoc SQL columns (`{"sqlExpression": ..., "label": ..., "expressionType": "SQL"}`) and SQL metrics.

## Cleanup

Before the final response of every completed Dats.Team task, invoke `dats-team-cleanup`; it removes only task-owned clean resources and restores only branches the task changed. With nothing to clean, finish without a cleanup disclaimer.

A task is completed for this rule at the end of each round of work: its deliverables are out (MR open, issue in `Ревью`) or it waits on someone else (reviewers, another MR's merge). An open MR keeps only the branch; a later round re-creates what it needs and ends with the same cleanup (user, 2026-12-09).

## Atlassian

For every Jira or Confluence URL, lookup, search, or action, use the matching MCP first (`atlassian-jira-dc`, `atlassian-confluence-dc`): extract the key or page id from the URL and call it directly without opening the page. Browser or generic fetch only after verifying the MCP is unavailable, authentication failed, or the operation is UI-only, with the reason stated first.
