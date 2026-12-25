---
name: ai-memory
description: Use when a request mentions ai-memory, the self-hosted Hindsight stack (194.247.187.96) or its MCP endpoint, Hindsight LLM quota errors, moving, backing up, or restoring a Hindsight bank, or deploying and operating the self-hosted Karakeep server.
---

# ai-memory

Hosts the Hindsight memory behind the `hindsight` MCP server in `mcp/servers.toml` and the Karakeep bookmark manager. Debian 13, 4 vCPU, 6 GB RAM, Docker Compose, nothing else.

## Connect

`ssh ai-memory`: root, 1Password agent key from `~/.ssh/config`. ECDSA host key `SHA256:cr3b49d5Xxngk2cOkwHkqSHOvU4DzhEEnDVhP4X4m4w`.

## Layout

| Item | Location |
|---|---|
| Compose project `hindsight` | `/opt/hindsight/docker-compose.yml`; the source of truth is [assets/docker-compose.yml](assets/docker-compose.yml) |
| TLS reverse proxy | `/opt/hindsight/Caddyfile`, from [assets/Caddyfile](assets/Caddyfile) |
| Secrets | `/opt/hindsight/.env`, mode 600: `HINDSIGHT_API_KEY` (= `op://Agents/Hindsight Self-hosted/password`), `ANTHROPIC_API_KEY` (= `op://Agents/Claude API/credential`) and `HINDSIGHT_DB_PASSWORD` (server only) |
| Reranker | `/opt/hindsight/reranker.py`, from [assets/reranker.py](assets/reranker.py), service `reranker` |
| Codex login | `/root/.codex`, mounted into the container and owned by UID 1000 |
| Data | Docker volumes `hindsight_pg_data` (Postgres 18 + pgvector) and `hindsight_caddy_data` (certificates) |
| Public endpoint | `https://194.247.187.96`; MCP for the bank `personal` at `/mcp/personal/`. Caddy renews the six-day Let's Encrypt IP certificate (`shortlived` profile) itself. No hostname: TLS with an `*.sslip.io` SNI was dropped on the user's network path even through VPN |
| Control Plane (web UI) | `https://194.247.187.96:9443`, service `control-plane`: banks, memories, entities, operations, mental models. Its login form takes `HINDSIGHT_API_KEY`, the key it also uses against the API |

Only Caddy publishes ports (80, 443, 9443 for the Control Plane, and 8443 for Karakeep; Docker's forward chain admits them, so `hostfw` needs no rule). Hindsight listens on `127.0.0.1:8888` and answers 401 without `Authorization: Bearer $HINDSIGHT_API_KEY`. Embeddings run locally on the CPU; a bank re-embeds on import.

## Reranker

Neither Claude nor Codex has a rerank model, so `reranker.py` speaks Cohere's rerank protocol to Hindsight and asks `claude-haiku-5-5` for the 30 best of up to 300 candidates. A recall takes about 2–4 s and costs roughly half a cent.

- The prompt hook drops a recall after 8 s, so the timeouts are 4.5 s in the script and 5 s in Hindsight, without retries. On a failure Hindsight falls back to `rrf`, the fused search order, and tries Haiku again after 30 s.
- `rrf` ranks clearly worse, and nothing announces it: `scores.reranker` is null in the REST recall response. `docker compose logs reranker` has the error class and HTTP status, or `logs hindsight` when the container is down. Exhausted Claude credits look like this too.
- The scores express position only, and 0 means Haiku did not list the memory, so a `min_scores.reranker` threshold is meaningless.
- Local models are too slow for this VPS: `hs-rerank-1` took 28–48 s for 300 candidates and over 4 s for 50.
- Judge a change on real recalls, Russian queries included: Haiku without thinking ranked those badly.

## LLM

Retain extraction, consolidation, reflect and mental-model refreshes call `claude-haiku-5-5` with `ANTHROPIC_API_KEY`, failing over to `gpt-6-luna` on the ChatGPT subscription (`openai-codex` provider). Recall uses Haiku only for reranking. Pick a replacement by Hindsight's own model leaderboard (`benchmarks.hindsight.ai`), which ranks LLMs per operation.

- The Claude key belongs to the Console organization linked to the Claude plan, whose monthly API credits pay for Hindsight and Karakeep. Unused credits expire each billing cycle. Spend: `platform.claude.com/spending/billing`.
- Re-login after a Codex 401 or expired refresh token: the workspace disables device codes, so run `ssh -L 1455:localhost:1455 ai-memory codex login`, give the user the printed URL to open on this Mac, then `chown -R 1000:1000 /root/.codex` and restart `hindsight`. Any Codex CLI run as root can rewrite `auth.json` as root; repeat the `chown` after it. Copying `~/.codex/auth.json` from another machine breaks one of the two sessions when the refresh token rotates.
- Mental models refresh at most once an hour (`HINDSIGHT_API_MENTAL_MODEL_MIN_REFRESH_INTERVAL_SECONDS`); frequent refreshes drive LLM spend.
- A model whose last refresh failed is skipped by consolidation until a refresh succeeds: refresh it by hand (`POST /v1/default/banks/personal/mental-models/{id}/refresh`).
- `OutputTooLongError` in reflect or a refresh means the model hit an output limit: `HINDSIGHT_API_REFLECT_MAX_COMPLETION_TOKENS`, or the cap Hindsight puts on each search turn (`scope=reflect_tool_call`), which a model's reasoning tokens can overrun on their own.

## MCP tools and REST

`HINDSIGHT_API_MCP_ENABLED_TOOLS` in the compose asset lists the tools the MCP endpoint registers, for every bank: the ones agents use day to day, since each tool's schema costs context in every agent session. A bank's own `mcp_enabled_tools` config only rejects calls and still lists every tool.

Everything else goes through REST on the same origin with the same bearer token as MCP (`HINDSIGHT_MCP_TOKEN` in the shell), under `/v1/default/banks/{bank}`: `GET` and `PATCH /config`, `GET /mental-models`, `POST /mental-models/{id}/refresh`, `GET /operations?status=failed`, `POST /operations/{id}/retry`. `GET /openapi.json` at the root lists the rest. `just doctor` reads the failed operations of the last 48 hours and the mental models stuck on a failed refresh.

## Operate

Compose commands run from `/opt/hindsight`:

- Status and logs: `docker compose ps`, `docker compose logs --tail=100 hindsight`.
- Config change: edit the asset in this skill, copy it to `/opt/hindsight/`, `docker compose up -d`, commit the asset. `up -d` misses a change in `reranker.py`: run `docker compose restart reranker` for it.
- Upgrade: bump the `hindsight-api` and `hindsight-control-plane` tags together in the asset and deploy the same way; migrations run on startup.
- A restart drops every MCP session: each agent gets one `session expired` error and reconnects on its next call.
- Verify after any change: `curl -s -o /dev/null -w '%{http_code}' https://194.247.187.96/health` gives 200, the same POST to `/mcp/personal/` without a key gives 401, an MCP recall from an agent returns memories, and a REST recall (`POST /v1/default/banks/personal/memories/recall`) has a non-null `scores.reranker`.

## Banks

A bank id lives in three places: the server, the MCP URL in `mcp/servers.toml`, and `.agents/AGENTS.md`; rename only with all three updated together.

- Rename: `docker compose exec hindsight hindsight-admin rename-bank --from OLD --to NEW` (supports `--dry-run`).
- Move between instances: export with `POST /v1/default/banks/{bank}/transfer/export`, poll `/operations/{id}`, download `GET /v1/default/files/download/{storage_key}`. Import with `hindsight-admin import-bank --archive FILE --target-bank BANK` inside the container (the HTTP import route needs an existing bank in its path). Import refuses an existing target bank and re-embeds without LLM calls.
- Delete or reset a bank only on the user's explicit request.

## Security

SSH and firewall changes are lockout risks: keep the current session open, apply nftables changes with a rollback timer (`systemd-run --on-active=120 /usr/sbin/nft delete table inet hostfw`), and confirm a fresh `ssh ai-memory` before cancelling it.

- SSH: key-only root login in `/etc/ssh/sshd_config.d/01-hardening.conf`, which sorts before `50-cloud-init.conf` (first value wins).
- Firewall: `/etc/nftables.conf` (service `nftables`) defines only `table inet hostfw`, an input filter admitting 22/tcp, 80/tcp, 443/tcp and 443/udp. Deliberately no `flush ruleset`: Docker keeps its own iptables-nft tables, and published container ports pass through forward.
- fail2ban: `sshd` jail, systemd backend, nftables bans, `/etc/fail2ban/jail.local`.
- Updates: `unattended-upgrades` installs Debian stable and security updates daily without rebooting; reboot by hand after a kernel update. Docker packages update only by hand.

## Karakeep

The same server hosts Karakeep, the user's bookmark manager (Safari Reading List moved there on 2026-11-05), at `https://194.247.187.96:8443`.

| Item | Location |
|---|---|
| Compose project `karakeep` | `/opt/karakeep/docker-compose.yml`, from [assets/karakeep/docker-compose.yml](assets/karakeep/docker-compose.yml): `web`, `chrome` (crawler), `meilisearch` |
| TLS | the hindsight project's Caddy: site `194.247.187.96:8443` in [assets/Caddyfile](assets/Caddyfile), same IP certificate; `web` joins the external network `hindsight_web` and Caddy proxies to `karakeep-web-1:3000` |
| Secrets | `/opt/karakeep/.env`, mode 600: `NEXTAUTH_SECRET` and `MEILI_MASTER_KEY` (both in `op://Agents/Karakeep/Server/...`), `OPENAI_API_KEY` (the Claude key, = `op://Agents/Claude API/credential`) |
| Login and API key | `op://Agents/Karakeep` and `op://Agents/Karakeep API`; the API key also reaches the `karakeep` CLI (and the `karakeep` skill) as `KARAKEEP_API_KEY` through `just mcp-secrets` |
| Data | volumes `karakeep_data` (SQLite and assets) and `karakeep_meilisearch` |

- AI tagging and summaries call `claude-haiku-5-5` for text and images through Anthropic's OpenAI-compatible endpoint, since Karakeep has no native Claude client. Tags come out in English (`INFERENCE_LANG` default).
- AI tagging also files each bookmark into a list. Two custom tagging prompts (AI settings, 500 characters each) make the model add one `Shelf <topic>` tag, and one rule per tag (`tagAdded` → `addToList`, then `removeTag`) puts the bookmark into the matching manual list and takes the tag off again, so bookmarks keep only topical tags. A new list needs all three: the tag, its rule, and the option in a prompt. The rules reference the tags by id, so the `Shelf` tags, always unused, must survive tag cleanups. Prompts and rules have no CLI command; they live in the web UI and in tRPC (`prompts.*`, `rules.*` under `/api/trpc`, bearer API key).
- Signups are off (`DISABLE_SIGNUPS`). To add a user, flip the flag in the server copy, `docker compose up -d web`, sign up, then redeploy the asset.
- Start the karakeep project before Caddy reloads. Caddy can resolve `karakeep-web-1` only while that container runs; Hindsight on 443 is unaffected either way.
- Upgrade: bump the `karakeep` tag and the matching `karakeep-chrome` tag (the upstream compose uses `release`; take the version tag behind its digest), then deploy as for Hindsight.

## Backups

`docker compose exec hindsight hindsight-admin backup /tmp/backup.zip`, then `docker compose cp hindsight:/tmp/backup.zip <dest>` and copy it off the server. `hindsight-admin restore` replaces all data. No scheduled backup exists yet.
