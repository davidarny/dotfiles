# mostbet-next SSR logs in Elasticsearch

For reading `mostbet-next` server logs through the Elasticsearch MCP. The field reference is Confluence page 877864251; field-shape rules for writing log records live in `mostbet-next/AGENTS.local.md`.

## Index

- SSR logs live in `mostbet-elasticsearch` (the Mostbet log cluster); `elasticsearch-main` is the main cluster. Cluster hosts are in the dotfiles `mcp/servers.toml`.
- Production SSR: `logs_k8s_mostbet_mostbet-front-ssr_-*`; stage: `logs_k8s_stage_mostbet-front-ssr_-*`. One index per day, so the oldest index present marks the retention window. Production writes millions of `in_http` records a day: aggregate and bound the time range instead of paging hits. The older `logs_mostbet_next-*` pattern matches no shards.
- Query the index pattern. When `list_indices` or the alias `logs_mostbet_next` answer 403 (the MCP user's role does not cover them; the error text names a role, not a missing index), discover index names with a `terms` aggregation on `_index` over the pattern, and read the mapping with `get_index` on one concrete daily index.

## Record types

| `name` | `log_type` | Source |
|---|---|---|
| `nextjs_app` | application records; `out_http_*` for outgoing requests | `logMessage` in `src/shared/utils/logger.ts`; `pure-fetcher.ts` |
| `nextjs_http` | `in_http` | pino-http injected by `patches/next+<version>.patch` |
| `next.js` | `console` | next-logger |

## Real traffic

- `in_http` carries request headers; `req.headers.rsc` marks client navigations. Masking from MST-215090 strips query strings, cookies, authorization, and non-allowlisted headers, so records written before and after its release differ: confirm a field exists in records across the whole window before filtering on it.
- Exclude the synthetic fleet by `req.headers.x-real-ip` from `performance-synthetic-monitoring-tests/machines.csv`, plus the `disable_popups=true` cookie where cookies remain: the fleet makes a large share of full loads on the routes it monitors.

## Known quirks

Fixes in review are named; check whether they merged. Delete a quirk's line once its fix is in production and the indices written before it have aged out.

- `missing_translation_keys` records with an object `tags` land as `_jsonparsefailure` (MR !4383); load-error records use `translationTags`.
- The locale field is spelled `lunetics_locae` (no fix).
- `revalidateCacheKeysByUserToken` logs `userToken` unmasked (MR !4381).
