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

## Dats.Team cleanup

Before the final response of every completed Dats.Team task, invoke the `dats-team-cleanup` skill. It removes only task-owned clean resources and restores only branches changed by that task. When there is nothing to clean up, finish without a cleanup disclaimer.

## Atlassian

For every Jira or Confluence URL, issue/page lookup, search, or action, **always use the matching Atlassian MCP first**: `atlassian-jira-dc` for Jira and `atlassian-confluence-dc` for Confluence. Extract the issue key or page identifier from the URL and call MCP directly; do not open the page first. Never use `agent-browser`, built-in browser, or generic web fetch while the matching MCP is available. Browser fallback is allowed only after verifying that MCP is unavailable/disconnected, authentication failed, or the required operation is UI-only/unsupported; state the reason before falling back.
