# mostbet-next SSR logs in Elasticsearch

For reading `mostbet-next` server logs through the Elasticsearch MCP. The field reference is Confluence page 877864251; field-shape rules for writing log records live in `mostbet-next/AGENTS.local.md`.

## Index

- `mostbet-elasticsearch` targets the Mostbet log cluster `elastic-logs-mostbet-frnxse-*`; `elasticsearch-main` targets `elastic-logs-main-frnx-*`. The index names below were verified just before the MCP moved to the `frnxse` cluster: re-check them there before relying on them.
- Production SSR: `logs_k8s_mostbet_mostbet-front-ssr_-*`; stage: `logs_k8s_stage_mostbet-front-ssr_-*`. 14-day ILM, about 3.5–4M `in_http` records a day. The older `logs_mostbet_next-*` pattern matches no shards.
- Query the index pattern. The MCP user gets 403 on the alias `logs_mostbet_next` (a misleading role error) and on `list_indices`; discover index names with a `terms` aggregation on `_index` over `*` for the last 15 minutes, and read the mapping with `get_index` on one concrete daily index.

## Record types

| `name` | `log_type` | Source |
|---|---|---|
| `nextjs_app` | application records; `out_http_*` for outgoing requests | `logMessage` in `src/shared/utils/logger.ts`; `pure-fetcher.ts` |
| `nextjs_http` | `in_http` | pino-http injected by `patches/next+<version>.patch` |
| `next.js` | `console` | next-logger |

## Real traffic

- `in_http` keeps the request cookies (`user_token` masked as `[HIDDEN]`) and headers; `req.headers.rsc` marks client navigations.
- Exclude the synthetic fleet by `req.headers.x-real-ip` from `performance-synthetic-monitoring-tests/machines.csv` plus the `disable_popups=true` cookie: the fleet makes about three quarters of `/en/sport` full loads.
- MST-215090 strips query strings, cookies, authorization, and non-allowlisted headers from `in_http`; once it reaches production, re-check which request fields remain before relying on `x-real-ip`, `rsc`, or the `disable_popups` cookie.

## Known quirks

Fixes in review are named; check whether they merged.

- `missing_translation_keys` records with an object `tags` land as `_jsonparsefailure` (MR !4383); load-error records use `translationTags`.
- The locale field is spelled `lunetics_locae` (no fix).
- `revalidateCacheKeysByUserToken` logs `userToken` unmasked (MR !4381).
