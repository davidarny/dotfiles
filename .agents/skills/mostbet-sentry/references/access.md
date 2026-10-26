# Sentry access

## MCP

The `sentry` server (`mcp/servers.toml` in dotfiles) is registered for Claude and Codex only. Pass `organizationSlug: sentry` and `regionUrl: https://sentry2.dats.tech` on every call, and the project slug `mostbet-next` where a tool takes one.

| Need | Call |
|---|---|
| Groups with counts for a period | `search_issues` |
| Latest event and lifetime totals | `get_sentry_resource` with the issue URL |
| A specific event | `execute_sentry_tool` → `get_issue_details` with `eventId` |
| Tag distribution: `release`, `browser.name`, `transaction`, `url`, `environment` | `execute_sentry_tool` → `get_issue_tag_values` |
| Up to 100 sample events | `execute_sentry_tool` → `search_issue_events` |
| Notes on a group | `execute_sentry_tool` → `get_issue_activity`, `add_issue_note` |

`search_issue_events` with 100 events may save output to a file: read every record before concluding, or request fewer events and paginate. `**groupID**:` is the numeric group id used in event URLs (`/organizations/sentry/issues/<numeric>/events/<eventId>/`).

`search_events` answers 404 on this instance; aggregations come from Discover over HTTP.

`add_issue_note` needs a token with Issue & Event: Write. On 403, rerun the Dats.Team network preflight and verify token scope before asking the user to update `op://Dats.Team/Sentry/API token`, run `just mcp-secrets` in dotfiles, and reconnect the MCP. `Authorization Expired` from the MCP while direct API access works with the configured token: HTTP fallback and MCP reconnect, not token rotation. Only the web UI needs a browser login.

## HTTP API

The token is `SENTRY_ACCESS_TOKEN` in the zsh environment (from `~/.config/mcp/mcp-secrets.env`). Feed the header through stdin so the token stays out of process arguments:

```sh
set -o pipefail
auth() { printf 'Authorization: Bearer %s\n' "$SENTRY_ACCESS_TOKEN"; }
auth | curl --silent --show-error --fail --connect-timeout 5 --max-time 30 -H @- "https://sentry2.dats.tech/api/0/organizations/sentry/events/?project=53&field=title&field=count()&field=count_unique(user)&query=issue:MOSTBET-NEXT-57Z&sort=-count&statsPeriod=14d&per_page=20" | jq '.data'
```

- Ingestion check: Discover with `project=53`, `dataset=errors`, `field=timestamp`, `query=environment:<requested>`, `sort=-timestamp`, `statsPeriod=14d`, `per_page=1`. A recent `.data[0].timestamp` proves errors are stored; an empty result leaves ingestion unverified. Without `dataset=errors`, Discover also returns transactions, which keep arriving when the error pipeline has stopped.
- Locating an error-ingestion stop: compare `project=-1&dataset=errors` with `project=-1` (all projects), and read outcomes from `organizations/sentry/stats_v2/?field=sum(quantity)&groupBy=outcome&category=error&interval=6h&statsPeriod=3d`. `filtered` and `client_discard` still growing while `accepted` is zero means Relay receives errors that processing never stores; that belongs to OPS through `dats-team-infra-task`.
- Discover, `organizations/sentry/events/`: fields such as `title`, `issue`, `environment`, `url`, `release`, `count()`, `count_unique(user)`; `query` takes `issue:<short id>`, `environment:production`.
- `organizations/sentry/issues/?project=53&query=...&statsPeriod=14d`
- `issues/<numeric>/events/latest/` and `issues/<numeric>/tags/<key>/`

Use it for aggregations the MCP lacks and after a verified MCP failure.

## Which fields to trust

- Fetcher events set `extra.url` and `extra.method` inside `withScope` at capture time; HTTP `FetcherError` events also set `extra.status`, generic network failures may not.
- On the server, tags `url`, `transaction` and the `nextjs.request_path` context often belong to another concurrent request; attribute a server error by its stack and extras.
- Client tags describe the page the event came from.
- A group's title is its latest event's message. A `FetcherError` group spans every endpoint behind the same stack; for an HTTP `FetcherError` with a bare `Fetch error` title, read the event's `extra.status`.
- Server events have no users, so the user count reads 0.
