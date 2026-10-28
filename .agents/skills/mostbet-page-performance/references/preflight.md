# Preflight

Run before reading evidence or touching any system. Goal: an **unattended** run, every access proven while the user is still at the keyboard, so nothing later stops on a prompt, an approval dialog, or a broken tool.

## Prove each access with one real call

Registration, a running process, a config entry, or `glab auth status` alone proves nothing. One read-only call per row the task needs; skip a row only when the task will not use it.

| Need | Proving call | Gotcha |
| --- | --- | --- |
| Network | The Jira reachability check in `~/.agents/references/dats-team.md` | Gates every row below. |
| Jira, Confluence | Read the task issue and its comments through the Atlassian MCP | |
| GitLab API | `projects/<id>` for `datsteam/mostbet/mostbet_next` and `datsteam/performance/performance-synthetic-monitoring-tests`; read `permissions.project_access` and `permissions.group_access` | Playing `deploy_single` and pushing deploy tags need Developer or higher on the effective level. |
| Git transport | `git fetch` over HTTPS with `glab auth git-credential` | SSH waits for a 1Password approval; use HTTPS for the unattended part. |
| Stands | `curl` the task route on `preprod14` and `preprod15` with `Cookie: wellcome=in202511`, expecting 200 | |
| Preprod runners | `ssh -o IdentityAgent=none speed.mumbai.preprod 'hostname; pgrep -af loop.sh'`, same for `speed.frankfurt.preprod` | The SSH proxy may add a VPN route through `sudo`; complete the runner handoff below. A GlobalProtect reconnect drops that route and a headless call then hangs on the proxy's `sudo`: before headless SSH, check the route with `route -n get -ifscope <VPN interface> <runner IP>` and redo the handoff when it is gone. `Host key verification failed` on any `speed.*` runner means it is missing from `known_hosts`: accept its key with `-o StrictHostKeyChecking=accept-new`. The key file `~/.ssh/sitespeed` signs directly with `IdentityAgent=none`; the 1Password agent waits for an approval and fails with `communication with agent failed`. |
| Grafana | One datasource read (`victoriametrics_performance`, uid `ac874ca1-8d7f-4da8-8b3f-37df78544021`) through the Grafana MCP | |
| Superset | One `superset_chart_data` query with `result_type: "results"` on each dataset the task reads | Sign-in and dashboard reads prove no dataset access. |
| Catchpoint | Take the API key into a [1password-handoff](../../1password-handoff/SKILL.md) snapshot, then one `GET /history` | |
| Auth token | Needed when the route or its canonical suite is authenticated. Take the JWT into the snapshot, fetch the route once with it, check the page marker and the gating settings in the flight payload, such as `loyalty.loyalty_new` | `/api/login_check` demands a reCAPTCHA token, so take ready JWTs from 1Password: `op://Dats.Team/Mostbet E2E user/6slxz5utl6ih5pg72h4nkedfcy` (`loyalty_new: false`) and `op://Dats.Team/Mostbet user New Loyalty/gdt4v6qgxwol32eizyosrcdvea` (`loyalty_new: true`). Both work on production and preprod until September 2031. The Sitespeed `…Auth` cells use the CI variable `PERF_AUTH_TOKEN` of `performance-synthetic-monitoring-tests`, an account with `loyalty_new: true`. |
| Code navigation | `codegraph status mostbet-next` and one FFF search inside the repository | |

Needed runners: follow [sudo-handoff](../../sudo-handoff/SKILL.md) to establish each VPN route from a task-owned PTY while the user can approve Touch ID once, with `-o IdentityAgent=none`, then repeat the same real SSH read from the ordinary headless agent shell. That second call proves later runner access no longer reaches the proxy's `sudo` step; `sudo -v` alone does not.

## Handle a failing check

Name the failing layer, make one bounded probe, then use a fallback or ask the user one question. A tool needing lengthy diagnosis goes to a separate session with the full symptom record while this task continues.

## Release the user

One closing message: the check table, a plain statement that the user can leave, and the only events that would call them back. Settle everything else with a stated default.
