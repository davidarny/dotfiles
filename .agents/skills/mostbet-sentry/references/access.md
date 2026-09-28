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

`search_issue_events` with 100 events overflows the output and lands in a file: count the `**title**:`, `**culprit**:` and `**eventID**:` lines there; `**groupID**:` is the numeric group id used in event URLs (`/organizations/sentry/issues/<numeric>/events/<eventId>/`).

`search_events` answers 404 on this instance. Take aggregations from Discover over HTTP.

`add_issue_note` needs a token with Issue & Event: Write. On 403, ask the user to update the token in `op://Dats.Team/Sentry/API token`, run `just mcp-secrets` in dotfiles, and reconnect the MCP. The API works with the token alone; only the web UI needs a browser login.

## HTTP API

The token is `SENTRY_ACCESS_TOKEN` in the zsh environment (from `~/.config/mcp/mcp-secrets.env`). Feed the header through stdin so the token stays out of process arguments:

```sh
auth() { printf 'Authorization: Bearer %s\n' "$SENTRY_ACCESS_TOKEN"; }
auth | curl -s -H @- "https://sentry2.dats.tech/api/0/organizations/sentry/events/?project=53&field=title&field=count()&field=count_unique(user)&query=issue:MOSTBET-NEXT-57Z&sort=-count&statsPeriod=14d&per_page=20" | jq '.data'
```

- Discover, `organizations/sentry/events/`: fields such as `title`, `issue`, `environment`, `url`, `release`, `count()`, `count_unique(user)`; `query` takes `issue:<short id>`, `environment:production`.
- `organizations/sentry/issues/?project=53&query=...&statsPeriod=14d`
- `issues/<numeric>/events/latest/` and `issues/<numeric>/tags/<key>/`

Use it for aggregations the MCP lacks and after a verified MCP failure.

## Which fields to trust

- Fetcher events set `extra.url`, `extra.method`, `extra.status` inside `withScope` at capture time, so they describe the failed request.
- On the server, tags `url`, `transaction` and the `nextjs.request_path` context often belong to another concurrent request. Attribute a server error by its stack and extras.
- Client tags describe the page the event came from.
- A group's title is its latest event's message. A `FetcherError` group spans every endpoint behind the same stack, and a bare `Fetch error` title means the response had no message: the status is only in the event's `extra.status`.
- Server events have no users, so the user count reads 0.
