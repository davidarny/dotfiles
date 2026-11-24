# Relationship Map

A navigation and blast-radius map, not a substitute for current source: confirm every edge from current manifests, configuration, queries, and implementation before changing another repository.

## Evidence classes

- `explicit`: direct CI include, configuration reference, source call, or matching owned path.
- `operational/config`: shared deployment environment, hostname, ingress, image, or runtime configuration contract.
- `telemetry/protocol`: producer/consumer relationship through metrics, labels, datasource, HTTP API, or report schema.
- `inferred`: an organizational or infrastructure relationship still requiring evidence.

Operational and telemetry edges do not establish source dependencies.

## Topology

```text
mostbet-spa source
    | independent legacy CI include
    v
deploy/mostbet/mostbet-front

mostbet-core/packages/*
    | published @core/* artifacts, peer/engine contracts
    v
confirmed package consumers (including mostbet-next)

mostbet-next source
    | explicit CI include and source-owned Dockerfiles
    v
deploy/mostbet-next
    | image build, Helm/Kubernetes, ingress, runtime environment
    v
deployed frontend environments
    | browser-level synthetic measurements
    v
performance-synthetic-monitoring-tests
    | Sitespeed metric and label protocol
    +------------------------------+
    |                              |
    v                              v
performance-scripts         sitespeed-lcp-export
    |                              |
    v                              v
Grafana dashboards/alerts   Google Sheets reports

performance-synthetic-monitoring-tests <--> sitespeed-lcp-export
             independent/overlapping Catchpoint WPT flows

deploy-panel actions (SSO user)
    | GitLab trigger/pipeline API, form values as CI variables
    v
mostbet_next, mostbet-front, core pipelines defined in deploy

performance-load-tests (k6 on two stress machines)
    | HTTP load, asserted redirect chains
    v
web-stresstests pod (mostbet-next image, values in deploy/mostbet-next)
    | SSR against production APIs
    v
production backends

datshub source
    | explicit CI include
    v
deploy/datshub
```

## Verified edges

### `mostbet-spa -> deploy`

`explicit` CI include: the SPA delegates CI to `mostbet/mostbet-front/.gitlab-ci.yml` in the deployment repository, a separate pipeline from SSR.

- Evidence: `mostbet-spa/.gitlab-ci.yml`, its referenced deploy YAML, `mostbet-spa/package.json`, `scripts/setHomePage.js`, `config/paths.js`.
- Impact: SPA build variants, base paths, CDN destinations, pipeline runtime and delivered assets. Trace the active Docker/Ansible path before treating a legacy file as deployed configuration.

### `mostbet-spa <-> mostbet-next`

Potential `operational/config` and external API contracts, established per task.

- Evidence: both applications' route/auth/cookie/API implementations and the relevant deployment host/redirect configuration.
- Impact: a shared session, cross-application redirect or backend contract may need coordinated changes once that link is verified.
- Not established by similar features: shared source, a local package link, identical dependency versions, or a requirement to port every change. Check core-package consumption separately from manifests and lockfiles.

### `mostbet-core -> mostbet-next`

`explicit` published-package dependency, not a local workspace link: consumer-pinned `@core/*` artifacts with their exports, declarations, CLI, peer dependencies and supported engines.

- Evidence: `mostbet-core/package.json`, `lerna.json`, `nx.json`; affected `mostbet-core/packages/*/package.json`, source and build configuration; `mostbet-next/package.json`, `package-lock.json` and imports/scripts using the package.
- Impact: marker changes can alter test selectors; testing changes can affect fixtures, mock CLI, Playwright and CI browser compatibility. For other packages, establish a real consumer before claiming frontend impact.
- Delivery: validate emitted artifacts and the consumer's resolved dependency tree. Source changes or publication in core do not update an already pinned consumer.
- Ownership: `@sb/react-lib` has its own producer outside core; core changes do not relax sportsbook peer constraints.

### `mostbet-next -> deploy`

`explicit`: frontend GitLab CI includes the Mostbet pipeline from the central deployment repository.

- Evidence: `mostbet-next/.gitlab-ci.yml`, `deploy/mostbet-next/.gitlab-ci.yml`.
- Impact: pipeline contract changes can affect frontend builds and releases without a frontend source change.

### `mostbet-core -> deploy`

`explicit` CI include (`deploy/mostbet/core/.gitlab-ci.yml`, switchable through `CI_DEPLOY_REF`): tags created by `make` targets drive release publishing, Figma token sync pushed to `master`, and Storybook stands; MR pipelines run the checks.

- Impact: changing tag patterns, publish commands or Nexus settings in `deploy` changes how every `@core/*` release happens without a core source change.

### `deploy -> mostbet-next runtime`

`explicit` and `operational/config`: deployment CI builds the source-owned web/Storybook Dockerfiles, pushes images, deploys Helm resources, and injects API and observability environment values.

- Evidence: `deploy/mostbet-next/.gitlab-ci.yml`, `deploy/mostbet-next/web/template.yaml`, `deploy/mostbet-next/web/**/values*.yaml`, `deploy/mostbet-next/storybook/**/values*.yaml`, `mostbet-next/Dockerfile.web`, `mostbet-next/Dockerfile.storybook`, `mostbet-next/next.config.mjs`, `mostbet-next/src/api/fetcher/`, `mostbet-next/src/instrumentation.ts`.
- Impact: Dockerfile names, image build inputs, public/runtime variables, API routing, metrics paths, OpenTelemetry endpoints, ingress, probes, resources.

### `deploy-panel -> deploy pipelines`

`explicit` HTTP call and `operational/config` variable contract: each action posts to the GitLab API for its `gitlab_project_id`; the target pipeline's `CI_PIPELINE_SOURCE == "trigger"` rules read the panel's form field ids and `predefined_params` as variables.

- Evidence: `deploy-panel/configuration/actions.yml`, `configuration/roles.yml`; `deploy/mostbet-next/.gitlab-ci.yml` (`DEPLOY_PANEL`, `DEPLOY_PANEL_PROD`, `RELEASE` cases); `deploy/mostbet/mostbet-front/.gitlab-ci.yml` (`SERVER_GROUP`, `DEPLOY_ENVIRONMENT`); `deploy/mostbet/core/.gitlab-ci.yml` (`IS_DEPLOY_PANEL`, `ENVIRONMENT_STAND`).
- Impact: renaming a variable, adding or removing a stand, or changing a trigger rule on one side silently breaks or hides the panel action; change both sides together. A role change affects which teams see an action.
- Hosting: `deploy/deploy-panel/deploy-panel-rs` builds and deploys the panel itself (ingress, Authentik auth, Vault env).

### `performance-load-tests -> mostbet-next runtime`

`operational/config`: the scenarios request the `web-stresstests` pod, a single-replica copy of the production SSR release, and assert each entry URL's redirect chain and final page. Not a CI include or package dependency.

- Evidence: `performance-load-tests/scenarios/`, `lib/config.js` (the `BASE_URL` guard), `README.md`; `deploy/mostbet-next/.gitlab-ci.yml` (`DEPLOY_PANEL_STRESS`, `env:stresstests`, `build:stresstests:web`, `deploy:stresstests:web`); `deploy/mostbet-next/web/prod/mostbet-prod/mostbet-front-ssr/values-web-stresstests.yaml`; the current redirect logic in `mostbet-next/src/proxy.ts`.
- Impact: a redirect or locale-routing change in `mostbet-next` changes requests per click and can fail scenario checks; pod resources, `NODE_OPTIONS` or the stand's deploy rule change what a run measures. The pod uses production env, so load reaches production backends.

### `datshub -> deploy`

`explicit` CI include (`deploy/datshub/.gitlab-ci.yml`) with Helm values beside it; no edge to the Mostbet frontends, `deploy-panel`, or the performance repositories.

- Evidence: `datshub/.gitlab-ci.yml`, `datshub/Dockerfile`, `datshub/DEPLOY.md`, `deploy/datshub/`.
- Impact: Node version (set in the app's `Dockerfile`), runtime env and secrets, ingress settings for the SSE route, Postgres connectivity.

### `deploy -> synthetic targets`

`operational/config`: synthetic suites target preproduction and production frontend environments provisioned by deployment configuration. Not a CI include, package dependency, or source import.

- Evidence: current ingress/host values under `deploy/mostbet-next/web/`; current URL and journey files under `performance-synthetic-monitoring-tests/tests/`.
- Impact: environment, domain, redirect, auth, cookie, or ingress changes can invalidate synthetic targets.

### `performance-synthetic-monitoring-tests -> performance-scripts`

`telemetry/protocol`: Sitespeed produces metric names and dimensions consumed by budget queries and selectors. Not a shared package or direct CI dependency.

- Producer evidence: `performance-synthetic-monitoring-tests/config/`, `performance-synthetic-monitoring-tests/deploy/templates/`, `performance-synthetic-monitoring-tests/machines.csv`, `performance-synthetic-monitoring-tests/tests/`.
- Consumer evidence: `performance-scripts/config.json`, `performance-scripts/lib/`, `performance-scripts/grafana/`.
- Impact: verify metric names, labels, page groups, test names, profiles, units, aggregation, and historical continuity on both sides.

### `performance-synthetic-monitoring-tests -> sitespeed-lcp-export`

`telemetry/protocol`: the exporter queries Sitespeed metrics and maps their labels into monthly reports. Not a source import or package dependency.

- Producer evidence: synthetic `config/`, fleet metadata, and test suites.
- Consumer evidence: `sitespeed-lcp-export/sitespeed_lcp_export/config.py`, `sitespeed-lcp-export/sitespeed_lcp_export/metrics.py`, `sitespeed-lcp-export/sitespeed_lcp_export/grafana.py`.
- Impact: metric name, label, unit, group, profile, and aggregation changes.

### Synthetic telemetry transport

`inferred`. Known: the fleet (`deploy/inventories/group_vars/all.yml`) and the `mostbet-next` MR job `mr:performance` (measurement `ci_perf_comparison`) write InfluxDB v2 protocol to `162.55.43.84:8429`, org `mostbet`, bucket `performance`; consumers query the VictoriaMetrics datasource through Grafana. Unknown here: the component behind port 8429 and its ingestion settings. Claim a specific transport implementation only with evidence from infrastructure outside these repositories.

### `performance-synthetic-monitoring-tests <-> sitespeed-lcp-export`

`explicit overlap`, not dependency: both implement Catchpoint WebPageTest submission assumptions and overlapping URL/location/device/network matrices.

- Evidence: `performance-synthetic-monitoring-tests/scripts/webpagetest.sh`, `performance-synthetic-monitoring-tests/docs/WEBPAGETEST.md`, `sitespeed-lcp-export/wpt_export/config.py`, `sitespeed-lcp-export/wpt_export/api.py`, `sitespeed-lcp-export/wpt_export/collect.py`, `sitespeed-lcp-export/.gitlab-ci.yml`.
- Impact: compare both for API URL/version, authentication header, payload fields, node/device/network mappings, custom headers, throttling, retries, result metrics, and environment variable names.
- Ownership: the synthetic repository provides an interactive submit path; the exporter provides submit, collection, aggregation, scheduled jobs, and sheet writes.

### `performance-scripts <-> sitespeed-lcp-export`

`telemetry/protocol`: both use similar Grafana datasource proxy and Prometheus-compatible query conventions. No shared code, workspace linkage, or automatic synchronization.

- Evidence: `performance-scripts/lib/prometheus.ts`, `performance-scripts/config.json`, `sitespeed-lcp-export/sitespeed_lcp_export/grafana.py`, `sitespeed-lcp-export/sitespeed_lcp_export/config.py`.
- Impact: datasource/proxy/auth/query-semantics changes may need coordinated updates.

### `performance-scripts -> mostbet-next`

`operational/config` for target mapping; otherwise performance governance: budgets evaluate telemetry for deployed frontend pages and journeys.

- Evidence: current page/group mappings in budget config and current frontend/deploy route ownership.
- Impact: route/page-group changes can require budget mapping updates; threshold/report changes usually need no frontend source edits. Infer automatic CI enforcement only from a current pipeline or ticket.

### `sitespeed-lcp-export -> mostbet-next`

`operational/config` for target mapping; otherwise reporting: monthly Sitespeed and WPT reports represent deployed frontend properties. Not a source dependency.

- Evidence: current exporter mappings, synthetic targets, and deploy/frontend route ownership.
- Impact: domain, route, page-group, and product-label changes may require reporting updates.

## Major cross-project workflows

### Frontend release

```text
mostbet-next source and Dockerfiles
  -> frontend GitLab include
  -> deploy/mostbet-next build jobs
  -> image registry
  -> Helm/Kubernetes values and templates
  -> deployed web/Storybook services, ingress, secrets, metrics, and probes
```

Primary: `mostbet-next` for application code or Dockerfile behavior; `deploy` for pipeline, environment, ingress, Kubernetes, or runtime injection.

### Synthetic measurement to budgets

```text
deployed frontend
  -> Sitespeed suites on managed measurement hosts
  -> metric names and fleet/test labels
  -> external telemetry storage and Grafana access
  -> performance-scripts synthetic queries
  -> RUM comparison, budget reports, dashboards, and alerts
```

A producer schema change starts in `performance-synthetic-monitoring-tests`; a threshold/dashboard/report change starts in `performance-scripts`.

### Monthly Sitespeed reporting

```text
Sitespeed telemetry
  -> Grafana/VictoriaMetrics-compatible query
  -> label and worksheet mapping
  -> guarded Google Sheets write
```

Producer: `performance-synthetic-monitoring-tests`; reporting consumer: `sitespeed-lcp-export`.

### Catchpoint WebPageTest reporting

```text
frontend URLs and test matrix
  -> Catchpoint submission
  -> history/result collection
  -> aggregation
  -> Google Sheets reporting
```

Check both repositories: submission assumptions are duplicated. `sitespeed-lcp-export` is primary for scheduled collection/reporting changes; the synthetic repository for its interactive shell flow.

### Application observability

```text
mostbet-next metrics endpoint and OpenTelemetry instrumentation
  -> deploy-owned scrape/runtime configuration
  -> external observability backends
```

This application telemetry plane is distinct from browser-level Sitespeed telemetry; performance budgets do not consume the application's own metrics endpoint.

## Explicitly absent direct edges

No verified direct integration exists for:

- `performance-scripts <-> deploy`;
- `sitespeed-lcp-export <-> deploy`;
- sibling repositories through Git submodules;
- sibling repositories through npm, Bun, pip, Composer, or Go workspace links (the core published-package edge above is separate from local workspace linkage);
- CI include/trigger relationships among the performance repositories;
- `performance-load-tests` and the Sitespeed telemetry, budgets, or exports (its results stay in job artifacts and on the machines);
- a shared generated API contract or telemetry-schema package.

When evidence still shows no edge, say so instead of creating a speculative coordination task.
