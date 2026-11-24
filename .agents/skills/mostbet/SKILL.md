---
name: mostbet
description: Route Mostbet/Dats.Team work across Next.js SSR (mostbet-next), legacy mostbet-spa, mostbet-core shared packages, deployment (GitOps and the deploy panel), the datshub stand dashboard, and performance repositories (synthetic, budgets, k6 load tests) when ownership or cross-project impact is unclear.
---

# Mostbet Workspace

Covers `~/Developer/Dats.Team`, including the historical lowercase path and repository worktrees: independent repositories connected through published packages, CI, deployed environments, telemetry schemas, and external APIs. `mostbet-core` is itself an npm workspace monorepo owning the shared `@core/*` packages; the workspace directory is not a monorepo. Package relationships come from producer and consumer manifests and lockfiles.

## Route the task

Choose the primary repository by the source or contract that must change. Read [repository routing](references/repository-routing.md) when ownership or an entrypoint is unclear (only the relevant section) and the [relationship map](references/relationship-map.md) when a changed contract can affect another repository. A known repository and a focused edit need neither.

- `mostbet-next` is Next.js SSR; `mostbet-spa` is the legacy browser application with its own Yarn, Webpack, routing, localization and test contracts (see its routing section). Similar features or URLs do not imply shared source or a need to change both.
- `@core/*` implementation, dependency, packaging, or peer/engine changes start in `mostbet-core` (see its routing section); trace actual consumers before planning their updates. A request covering core and the application permits a coordinated library-and-consumer solution; a restrictive peer range is a compatibility constraint to investigate, not a reason to stop at the consumer.
- `performance-load-tests` (k6) puts real load on production backends through the `web-stresstests` pod: a full profile or its CI pipeline starts only on the user's request for that run. `datshub` is a separate Next.js product (stand-occupancy dashboard), not part of the Mostbet frontend.
- Repository agent notes hold gotchas and cross-repo contracts: `AGENTS.md` in `datshub`, `deploy`, `deploy-panel`, `performance-load-tests`, `performance-synthetic-monitoring-tests` and `sitespeed-lcp-export`; `AGENTS.local.md` in `mostbet-core` and `mostbet-next`. Read the one in the chosen repository.

Implementation includes the relevant checks and fixing failures the change caused; delivery follows the shared autonomy policy.

## Choose the specialized workflow

| Request | Skill |
|---|---|
| Page regression, runtime/resource timing, comparable measurements | `mostbet-page-performance` |
| Sentry error review, tasks from Sentry groups, fix check in Sentry | `mostbet-sentry` |
| Review a diff or handle reviewer findings | `mostbet-mr-review` |
| Rebase assigned open MRs | `mostbet-mr-maintenance` |
| Merge task branches into a release and validate it | `mostbet-release-update` |
| Prepare or create an MR | `dats-team-mr-create` |
| Draft, publish, or edit a Jira result comment | `dats-team-jira-comment` |
| Tester handoff | `dats-team-for-qa` with `dats-team-jira-comment` |
| Host, network path, service, or pipeline needs the infrastructure team | `dats-team-infra-task` |
| Finalize task-owned local resources | `dats-team-cleanup` |

A small review correction runs the affected checks and required repository gates; e2e, repeated builds, or extended CI polling need a concrete unresolved risk or an explicit request. A deep-investigation request requires finishing the available evidence checks and authorizes no unrelated implementation or publication.

## Environment and evidence

- Use the configured `mise` Node/npm and verify the runtime scripts actually use.
- Before running, comparing, or diagnosing `mostbet-next` E2E locally, and before retrying or classifying a failed `mr:test` or `mr:e2e` job, read [local E2E](references/e2e-local.md).
- Before querying `mostbet-next` server logs in Elasticsearch, read [SSR logs](references/ssr-logs.md).
- Real-user Web Vitals (RUM) live in Superset; synthetic Sitespeed metrics live in Grafana. Find a Superset dashboard by title through `superset_dashboard_list`, follow one marked outdated (title or banner) to the replacement it links, and take its datasets from `superset_dashboard_datasets`. `performance-scripts` holds a working RUM quantile query: `lib/superset.ts`, dataset in `config.json` under `rum`.
- Before a Node version bump, read [Node bump](references/node-bump.md).
- Browser flags, authentication setup, and measurement transport changes stay in the synthetic repository when the cause belongs there.
- Observability: the available MCP first. After a verified MCP transport or capability failure, use the service's documented HTTP API with the configured credentials and bounded queries, credentials kept out of arguments, logs, and artifacts; reuse the diagnosis within the task. A broken MCP does not make the backend unavailable.
- Cross-project conclusions distinguish source/CI dependencies, deployment configuration, and telemetry/API contracts (edge types and source locations in the [relationship map](references/relationship-map.md)). Verify inferred edges before relying on them; report only the affected repositories and the evidence the decision needs.

## Cross-project checks

- Shared `@core/*` changes: `mostbet-core` package source, build configuration, exports/types/bin and peer/engine contracts, then the affected consumer manifest, lockfile and imports. Validate the built package as consumed; changing or publishing core alone does not update `mostbet-next`.
- Core test-tool or Node changes: `@core/testing`, consumer Playwright/Node versions and CI browser images together. Package validation stays separate from publishing; follow the repository release workflow when a release is part of the outcome.
- Frontend CI, image, environment, ingress, API base, or OpenTelemetry changes: `mostbet-next` and `deploy`.
- Legacy SPA build, base path, CDN or deployment changes: `mostbet-spa` and the CI file referenced by its own `.gitlab-ci.yml`, not the SSR pipeline. Cross-application auth, cookie or route changes need both implementations only when a shared external contract is established.
- Deploy host or environment changes: synthetic test targets.
- Stand list, deploy variable or trigger-rule changes: `deploy-panel` actions and the target pipeline in `deploy` together. Agents cannot use the SSO panel; its deployment route is in the `deploy-panel` routing section.
- `mostbet-next` redirect chains or final pages for the casino and registration entry URLs: the k6 scenarios in `performance-load-tests` assert them. `web-stresstests` pod resources, `NODE_OPTIONS`, or its deploy rule: `deploy/mostbet-next` and the load-test README together.
- `datshub` image, environment, ingress, or Postgres changes: `datshub` and `deploy/datshub`.
- Sitespeed metric names, labels, page groups, test names, profiles, or units: the producer plus both consumers (`performance-scripts` and `sitespeed-lcp-export`).
- Catchpoint WebPageTest API, matrix, device, location, network, header, or rate-limit changes: compare the independent implementations in `performance-synthetic-monitoring-tests` and `sitespeed-lcp-export`.
- Grafana datasource or Prometheus-compatible proxy changes: both performance consumers; there is no shared package.
- Budget or reporting changes that only consume existing telemetry usually need no frontend source change; verify their target mapping.
