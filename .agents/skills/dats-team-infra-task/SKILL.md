---
name: dats-team-infra-task
description: Use when a host, network path, service, or pipeline needs the Dats.Team infrastructure team, or when the task needs an access the account lacks (Superset, GitLab, Grafana, a server); files the ticket through the OPS Help Desk portal.
---

# Dats.Team infra tickets

A developer account cannot create an issue in `INFRASTRUC` directly; Help Desk portal requests land there as ordinary issues. The request that uncovered an infra-owned cause (a host that stopped answering, a blocked network path, a service or pipeline that needs an operator) authorizes the ticket, and the published ticket is the deliverable. An ask that comes from your own risk assessment rather than a fault (rotating exposed credentials, purging logs or images, tightening access) is the user's decision, even when the Jira task says to agree the need with infra: show the user the evidence and the proposed ask, and file after they confirm (the user cancelled an unconfirmed rotation request, 2026-10-27). Write it in Russian with `$jira-syntax` markup.

## Establish the evidence

The infra engineer must act without asking you anything. The body carries:

- the symptom in one sentence, with exact hosts, addresses, and ports;
- when it started, as a date read from telemetry or logs;
- a control host or path that still works, which scopes the problem;
- the check you ran and what it printed, repeatable in one command;
- the business impact, stated apart from the symptom (the form asks for it separately);
- prior tickets on the same host or path: a recurring failure changes the ask from "перезагрузить" to "разобраться с причиной".

## Create the request

Run the Jira reachability preflight from [dats-team.md](../../references/dats-team.md) first.

Portal `OPS`, service desk id `23`, creates `INFRASTRUC` issues. Its catalogue and field sets are the source of truth; re-read them when a type looks unfamiliar:

```bash
curl -s -H @<(printf 'Authorization: Bearer %s\n' "$JIRA_API_TOKEN") \
  "https://jira.dats.tech/rest/servicedeskapi/servicedesk/23/requesttype?start=0&limit=25"
curl -s -H @<(printf 'Authorization: Bearer %s\n' "$JIRA_API_TOKEN") \
  "https://jira.dats.tech/rest/servicedeskapi/servicedesk/23/requesttype/<id>/field"
```

The field call returns `required` and `validValues` per field, so option ids are never guessed.

| Request type | id | Use for |
|---|---|---|
| Проблемы в разных окружениях (приложение крутится на серверах) | 892 | хост лёг, нет сетевого доступа, деградация на обычных серверах |
| Проблемы в разных окружениях (приложение в K8S-окружении) | 1232 | то же для приложений в кластере |
| Whitelists | 886 | сетевые разрешения и списки доступа |
| Починить внутренний сервис/pipeline внутреннего сервиса (Gitlab CI/CD) | 1029 | внутренний сервис или его пайплайн |
| Выдача доступа | 861 | доступ, роль или токен в GitLab, Grafana, Vault, K8S, на сервер |
| Получение доступов (BI) | 1375 | доступ в BI-системы: Superset `superset.lanabew.com`, JupyterHub и Airflow платформы WA |
| Доступ к деплой панели | 1732 | именно панель `deploy.mst9.tech` |
| Я не нашел нужного раздела | 1030 | ничего не подошло |

The catalogue holds more than fifty types: `limit=50` stops before `1030` and the server-hardware types, so fetch `start=50` too before concluding nothing fits.

Types `892` and `861` require `summary`, `customfield_14903` (DevTeam: `Mostbet.com` = `15802` for this workspace) and `customfield_16518` (Окружение: DEV `17656`, STAGE `17657`, PROD `17658`, INFRA `17659`), plus the type-specific fields below.

Type `1375` has no DevTeam field and requires `summary`, `customfield_16511` (Платформа: the WA Superset is `AnalyticsOps` = `17618`), `customfield_15135` (кому нужен доступ, user array), `customfield_15139` (перечень объектов: datasets by name and id, SQL Lab database, dashboards by id), `customfield_15141` (согласующий руководитель), `customfield_15142` (владелец платформы: `j.lementovich` approves AnalyticsOps requests, 2026-10), `customfield_16518` (Окружение, PROD for Superset) and `customfield_15404` (обоснование); `description` is optional and carries the exact probe and error.

Type `892` also requires `description`, `customfield_15502` (влияние на бизнес), `customfield_15513` (ссылка на репозиторий в GitLab) and `customfield_15504` (ссылка на логи или графики); a Grafana Explore deeplink showing the gap serves the logs field better than a dashboard root.

Type `861` also requires `customfield_15135` (кому нужен доступ, user array), `customfield_15136` (должность), `customfield_15137` (подразделение), `customfield_15138` (проект или система), `customfield_15417` (куда: GitLab `19334`, Vault `19330`, K8S `19331`, SSH `19333`, Grafana `19335`, Sentry `19336`, Nexus `19337`, Kibana `19342`, другое `19353`), `customfield_15140` (read-only `16024`, read-write `16025`), `customfield_15141` (согласующий руководитель), `customfield_15142` (СТО/тимлид) and `customfield_15404` (обоснование). `description` is optional for this type.

Copy the personal fields from the user's last access request instead of asking:

```bash
# JQL: project = INFRASTRUC AND reporter = <username> ORDER BY created DESC
# then read customfield_15136, _15137, _15138, _15141, _15142 off an issue of type
# "Service Request with Approvals"
```

Submit as the reporter:

```bash
curl --silent --show-error --fail-with-body --connect-timeout 5 --max-time 30 -X POST \
  -H @<(printf 'Authorization: Bearer %s\n' "$JIRA_API_TOKEN") -H "Content-Type: application/json" \
  --data @request.json "https://jira.dats.tech/rest/servicedeskapi/request"
```

with `{"serviceDeskId":"23","requestTypeId":"892","requestFieldValues":{...}}`. Build `request.json` with a script, not a heredoc, so the Russian description keeps its newlines.

Record the POST start time; the returned issue key is the creation receipt. A timeout, connection loss, server error, empty or malformed response, or a response without an issue key is an uncertain result: search recent `INFRASTRUC` issues through the Jira MCP by reporter and creation time, comparing request type, exact summary, and distinguishing fields; check recent portal requests; repeat after a short delay because indexing can lag. Reuse a matching key and continue with close-the-loop. Retry submission, including through the browser form, only when both views show no match after the recheck; multiple possible matches or an incomplete lookup block the retry until the status is resolved.

The shell normally has `JIRA_API_TOKEN` from `~/.config/mcp/mcp-secrets.env`. If empty, acquire `op://Dats.Team/Jira API/credential` through [1password-handoff](../1password-handoff/SKILL.md) before the portal calls and reuse the snapshot for catalogue reads, submission, and verification; prove one portal read with it before unattended work, and finish any initial desktop 1Password unlock while the user is available rather than leaving a later `op read` waiting. The `-H @<(...)` form pipes the header so the token stays out of `ps`-visible arguments; keep it out of logs and repository files.

`/rest/api/2/issue` or a Jira MCP create tool answers `Field 'summary' cannot be set. It is not on the appropriate screen, or unknown`: the project is refusing create permission, so switch to the portal endpoint instead of debugging screens. `createmeta` is disabled here (404); issue types come from `/rest/api/2/project/<KEY>`.

On a definitive API rejection, or when Jira search and the portal confirm no request was created, open `https://jira.dats.tech/plugins/servlet/desk/portal/23` in the built-in browser pane of the current app and submit the same fields through the form.

## Close the loop

- Link the ticket to the task that uncovered the cause: the infra ticket displays `blocks`, so the source task reads `is blocked by`. When the ask removes future friction rather than unblocking the current task, use `Relates` and say so.
- Jira automation adds its own `relates to` between the same pair when the description mentions the source key; remove the duplicate, keeping `Blocks` where it applies and one `Relates` otherwise.
- Link a repeat failure to the earlier ticket on the same host with `Relates`.
- Update the source task through `$dats-team-jira-comment`: edit the comment that recorded the gap so it carries the new key, instead of adding a second comment.
- Type `892` creates a `Problem` at `Major` priority; type `861` creates a `Service Request with Approvals` that opens in `Согласование с руководителем`. Leave priority and assignee to infra triage.
- Finish with `$dats-team-cleanup`.
