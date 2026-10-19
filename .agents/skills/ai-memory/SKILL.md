---
name: ai-memory
description: Administer the self-hosted Hindsight memory server `ai-memory` (194.247.187.96). Use when a request mentions ai-memory, the self-hosted Hindsight stack or its MCP endpoint, Hindsight LLM quota errors, or moving, backing up, or restoring a Hindsight bank.
---

# ai-memory

`ai-memory` runs the Hindsight memory that every agent reaches through the `hindsight` MCP server in `mcp/servers.toml`. Debian 13, 4 vCPU, 6 GB RAM, Docker Compose; it hosts nothing else.

## Connect

`ssh ai-memory` logs in as root with the 1Password agent key from `~/.ssh/config`. The ECDSA host key is `SHA256:cr3b49d5Xxngk2cOkwHkqSHOvU4DzhEEnDVhP4X4m4w`.

## Layout

| Item | Location |
|---|---|
| Compose project `hindsight` | `/opt/hindsight/docker-compose.yml`; the source of truth is [assets/docker-compose.yml](assets/docker-compose.yml) |
| TLS reverse proxy | `/opt/hindsight/Caddyfile`, from [assets/Caddyfile](assets/Caddyfile) |
| Secrets | `/opt/hindsight/.env`, mode 600: `HINDSIGHT_API_KEY` (= `op://Personal/Hindsight Self-hosted/password`), `OPENROUTER_API_KEY` (= `op://Hobby/OpenRouter/API key`) and `HINDSIGHT_DB_PASSWORD` (server only) |
| Data | Docker volumes `hindsight_pg_data` (Postgres 18 + pgvector) and `hindsight_caddy_data` (certificates) |
| Codex login | `/root/.codex`, mounted into the container and owned by UID 1000 |
| Public endpoint | `https://194-247-187-96.sslip.io`; MCP for the bank `personal` at `/mcp/personal/` |

Only Caddy publishes ports (80, 443). Hindsight listens on `127.0.0.1:8888` and rejects requests without `Authorization: Bearer $HINDSIGHT_API_KEY` (401). Embeddings run locally on the CPU; the bank re-embeds on import.

## Reranker

Recall reranks 300 candidates with `cohere/rerank-v3.5` through OpenRouter (about 1 s per recall, roughly $0.003). The local MiniLM-L6 cross-encoder took 36–344 s per recall here because the VPS loses over half its CPU to hypervisor steal. Choose a replacement by Hindsight's own reranker benchmark (`vectorize-io/hindsight-benchmarks`, `results/leaderboard/reranker`), not general leaderboards: inside Hindsight, Cohere v3 matched MiniLM while Cohere 4 Pro/Fast and Voyage rerank-2 ranked worse.

## LLM and quota

Hindsight calls the ChatGPT subscription through the `openai-codex` provider: `gpt-6-luna` first, then `gpt-reserve`. Codex routes the `gpt-reserve` slug to the Luna Reserve pool, a separate weekly allowance that opens when the main limit is exhausted. When both are exhausted, retain extraction, consolidation and mental-model refreshes defer until the reset; recall needs no LLM and keeps working.

- Check the quota: `ssh ai-memory python3 - < scripts/codex-quota.py` (read-only).
- Mental-model refreshes run through reflect, which defers on a `gpt-6-luna` quota error instead of falling over to `gpt-reserve`; the deferred task keeps the old reset time even after an early reset. Once the main quota is back, cancel those pending `refresh_mental_model` operations (`DELETE /v1/default/banks/personal/operations/{id}`) and refresh each model (`POST .../mental-models/{id}/refresh`); a model whose last refresh failed is skipped by consolidation until one succeeds.
- Spend usage-reset credits only on the user's explicit request.
- Mental models refresh at most once an hour (`HINDSIGHT_API_MENTAL_MODEL_MIN_REFRESH_INTERVAL_SECONDS`).

Re-login after a 401 from Codex or an expired refresh token: run `codex login --device-auth` on the server, give the user the printed code and URL, then `chown -R 1000:1000 /root/.codex` and restart `hindsight`. Any Codex CLI run as root rewrites `auth.json` as root, so repeat the `chown` after it. Copying `~/.codex/auth.json` from another machine breaks one of the two sessions when the refresh token rotates.

## Operate

Run Compose commands from `/opt/hindsight`:

- Status and logs: `docker compose ps`, `docker compose logs --tail=100 hindsight`.
- Change config: edit the asset in this skill, copy it to `/opt/hindsight/`, run `docker compose up -d`, and commit the asset.
- Upgrade: bump the `hindsight-api` tag in the asset, then deploy it as above; migrations run on startup.
- A restart drops every MCP session; each connected agent gets one `session expired` error, and its next call reconnects.
- Verify after any change: `curl -s -o /dev/null -w '%{http_code}' https://194-247-187-96.sslip.io/health` gives 200, the same POST to `/mcp/personal/` without a key gives 401, and an MCP recall from an agent returns memories.

## Banks

A bank id lives in three places: the bank on the server, the MCP URL in `mcp/servers.toml`, and `.agents/AGENTS.md`; rename a bank only with all three updated together.

- Rename: `docker compose exec hindsight hindsight-admin rename-bank --from OLD --to NEW` (supports `--dry-run`).
- Move between instances: export with `POST /v1/default/banks/{bank}/transfer/export`, poll `/operations/{id}`, download `GET /v1/default/files/download/{storage_key}`. Import with `hindsight-admin import-bank --archive FILE --target-bank BANK` inside the container; the HTTP import route needs an existing bank in its path. Import refuses an existing target bank; it re-embeds without LLM calls.
- Delete or reset a bank only on the user's explicit request.

## Security

Treat SSH and firewall changes as lockout risks: keep the current session open, apply nftables changes with a rollback timer (`systemd-run --on-active=120 /usr/sbin/nft delete table inet hostfw`), and confirm a fresh `ssh ai-memory` before cancelling it.

- SSH: key-only root login in `/etc/ssh/sshd_config.d/01-hardening.conf`, which sorts before `50-cloud-init.conf` (first value wins).
- Firewall: `/etc/nftables.conf` (service `nftables`) defines only `table inet hostfw`, an input filter that admits 22/tcp, 80/tcp, 443/tcp and 443/udp. It deliberately has no `flush ruleset`: Docker keeps its own iptables-nft tables, and published container ports pass through forward.
- fail2ban: `sshd` jail with the systemd backend and nftables bans, `/etc/fail2ban/jail.local`.
- Updates: `unattended-upgrades` installs Debian stable and security updates daily without rebooting; reboot by hand after a kernel update. Docker packages update only by hand.

## Backups

`docker compose exec hindsight hindsight-admin backup /tmp/backup.zip`, then `docker compose cp hindsight:/tmp/backup.zip <dest>` and copy it off the server. `hindsight-admin restore` replaces all data. No scheduled backup exists yet.
