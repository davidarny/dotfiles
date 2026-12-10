# Repository Routing and Project Catalog

Workspace root: `~/Developer/Dats.Team`; use the actual checkout path, including an existing historical lowercase path.

This document records stable ownership and navigation. Changing details (versions, branches, hosts, CI refs, image names, datasource identifiers, thresholds, environment values) come from current repository files; that applies to every section.

## Direct children

| Path | Type | Role |
|---|---|---|
| `.codegraph/` | local tooling metadata | Workspace-level CodeGraph data; not a product repository, never committed. Each Git repository also has its own `.codegraph/` index. |
| `mostbet-next/` | Git repository | Customer-facing Mostbet web application. |
| `mostbet-spa/` | Git repository | Legacy browser-rendered Mostbet application with its own build and deployment pipeline. |
| `mostbet-core/` | Git repository, npm workspace monorepo | Shared `@core/*` libraries, test utilities, assets, and developer tooling. |
| `deploy/` | Git repository | Central GitOps, build, and Kubernetes deployment configuration. |
| `deploy-panel/` | Git repository | SSO web panel that triggers GitLab deploy pipelines for stands. |
| `datshub/` | Git repository (GitLab `datsteam/datshub`) | Stand-occupancy dashboard at `hub.dats.tech`; a separate Next.js product. |
| `performance-synthetic-monitoring-tests/` | Git repository | Sitespeed and Catchpoint synthetic test production and fleet management. |
| `performance-load-tests/` | Git repository (GitLab `datsteam/performance/performance-load-tests`) | k6 load scenarios against the isolated SSR pod `web-stresstests`. |
| `performance-scripts/` | Git repository (GitLab `datsteam/performance/performance-scripts`) | Performance budget collection, reporting, Grafana dashboards, and alerts. |
| `sitespeed-lcp-export/` | Git repository | Sitespeed LCP and Catchpoint WPT export to Google Sheets. |
| `wpt-full-load-report/` | Git repository (GitLab `datsteam/performance/wpt-full-load-report`) | Monthly visual Full Load from Catchpoint WPT filmstrips: agent procedure, tooling, and per-month evidence. |

The Git repositories are independent. `mostbet-core` owns its own npm workspaces and publishes packages consumed by other repositories; a published dependency is not a local workspace link or automatic synchronization.

## Routing summary

| Primary repository | Owns | Choose it for |
|---|---|---|
| `mostbet-next` | Next.js frontend source and application tests | UI, routing, SSR/client logic, API clients, auth/profile flows, localization, frontend instrumentation |
| `mostbet-spa` | Legacy React frontend, Webpack configuration and application tests | SPA features, browser routing, legacy auth/state/localization, base-path and CDN builds |
| `mostbet-core` | Shared package source, build/test tooling, exports and release contracts | `@core/*` dependencies, UI library, icons/tokens, markers, test fixtures/CLI, shared lint configuration |
| `deploy` | GitLab CI, image build, Helm/Kubernetes, ingress, Vault integration, runtime environment | CI/CD, images, deployment jobs, environments, resources, probes, metrics scrape, ingress, injected API/OTEL config |
| `deploy-panel` | Panel actions, SSO role mapping, GitLab trigger calls | A stand/variant missing from the panel, action access for a team role, panel UI/API behavior |
| `datshub` | Dashboard source, Prisma schema and migrations, Authentik OIDC login, SSE | Who occupies which stand and usage, project roles and access matrix, the dashboard's UI/API |
| `performance-synthetic-monitoring-tests` | Sitespeed/WPT producer and measurement fleet | Synthetic scenarios, URL lists, metrics production, browser/network profiles, custom plugins, Ansible VM deployment |
| `performance-load-tests` | k6 scenarios, load profiles, stress-machine run and CI scripts | SSR capacity limit, incident traffic replay, recovery and heap-setting runs on `web-stresstests` |
| `performance-scripts` | Budget calculation and Grafana resources | Thresholds, PromQL, RUM/synthetic comparison, reports, dashboards, alert rules |
| `sitespeed-lcp-export` | Monthly performance exports | Google Sheets layout/writes, Sitespeed LCP export, Catchpoint submit/collect/aggregate flows |
| `wpt-full-load-report` | Monthly visual Full Load procedure, capture and Sheet tooling, run evidence | WebPageTest Full Load tab values, filmstrip frame review, the monthly WPT Visual Complete report |

When a task spans domains, the primary repository is the one whose file or contract must change; downstream consumers stay secondary until evidence shows they need edits.

---

## `mostbet-next`

Large multilingual customer-facing application: home, sportsbook/esports, casino/live casino, poker, authentication, profile, payments, promotions, bonuses, loyalty, missions, VIP, referrals.

Stack: TypeScript, Next.js App Router, React, Redux Toolkit, SWR, `next-intl`; Sentry, OpenTelemetry, Prometheus metrics, GrowthBook; npm, Node.js; Jest/Testing Library, Playwright, Storybook, MSW/WireMock; ESLint, Prettier, Stylelint, Husky. `package.json` and its engine fields are the version authority.

### Important paths

- `src/app/layout.tsx` — global document layout.
- `src/app/[locale]/layout.tsx` — localized composition and providers.
- `src/app/[locale]/page.tsx` — localized home entrypoint.
- `src/proxy.ts` — locale/session/realm/request routing layer.
- `src/instrumentation.ts` — OpenTelemetry, metrics, Sentry, cache initialization.
- `src/app/metrics/route.ts` — application metrics endpoint.
- `src/api/` — fetcher, endpoints, server actions, frontend-owned API contracts.
- `src/ui/` — reusable UI, page composition, providers, styles.
- `src/shared/` — routing, localization, hooks, utilities, constants, auth helpers.
- `src/redux/` — store, slices, middleware, providers.
- `e2e/` — Playwright tests and API mocks.
- `code-style/` — architecture, installation, run, deployment documentation.
- `Dockerfile.web`, `Dockerfile.storybook` — source-owned image definitions used by deployment CI.
- `.gitlab-ci.yml` — delegates the real pipeline to `deploy`.
- `eslint-custom-rules/` — local nested ESLint plugin package, not a separate product repository.

### Typical validation

```bash
npm install
npm run type:check
npm run lint
npm run lint:styles:check
npm run test
npm run test:e2e
npm run build
```

Run only the checks relevant to the change. First-time local setup may require locale assets described in `code-style/5-installation.md`.

### Routing cautions

- Frontend source owns API path usage; backend implementations are outside this workspace.
- Deployment environment values, images, ingress, and production runtime settings belong to `deploy`.
- Documentation may lag the package manifest.

---

## `mostbet-spa`

Legacy customer-facing React application, independent of the SSR application. Mixed JavaScript/TypeScript, React Router with connected-react-router/history, Redux, Axios, i18next, Sass, custom CRA-derived Webpack/Babel scripts; Jest and Testing Library. Library versions and browser support come from current manifests; SSR/core upgrade targets are not defaults for SPA.

### Important paths

- `src/index.js`, `src/bootstrap.js` — asynchronous bootstrap, React root, providers, browser initialization.
- `src/components/App/`, `src/pages/`, `src/landings/` — application composition and UI.
- `src/router/routes.js` — browser route definitions.
- `src/store/`, `src/initializeReduxStore.ts`, `src/logic/` — state initialization and application logic.
- `src/api/`, `src/axiosConfig.js` — API access and Axios configuration.
- `src/i18n.js` — i18next setup, separate from SSR's next-intl.
- `src/setupTests.ts`, `jest.config.json`, `config/jest/` — test setup and configuration.
- `config/webpack.config.js`, `config/webpack-config/`, `config/paths.js`, `config/env.js` — bundling, asset paths, build-time environment.
- `scripts/start.js`, `scripts/build.js`, `scripts/build_local.js`, `scripts/setHomePage.js` — development and build entrypoints.
- `package.json`, `yarn.lock` — commands, engines, resolutions, Yarn Classic dependency graph.
- `.gitlab-ci.yml` — CI include for `deploy/mostbet/mostbet-front/.gitlab-ci.yml`.
- `Makefile`, `deploy/`, `ansible-runner/` — legacy delivery tooling; inspect callers before executing.

### Working and validation boundaries

- Use the repository's Yarn workflow and preserve `yarn.lock`: no npm lockfile, no core npm-workspace commands. Check the Node/Yarn the environment selects against current engines and CI; old README commands and legacy Dockerfiles can describe other runtimes, so establish which files the active pipeline uses.
- Checks come from `package.json`: `lint`, `type-check`, `test`, and the relevant build variant. The test wrapper may watch by default; choose a bounded mode the current script supports. Preserve the configured browser baseline and polyfills when updating dependencies; inspect direct and transitive dependencies rather than assuming similarly named SSR libraries use compatible majors.
- Build variants set `REACT_APP_INNER_ROUTE` and `REACT_APP_DESTINATION` for root, `/spa/`, development prefixes and CDN output. `scripts/setHomePage.js` writes the destination into tracked `package.json` before building: record the starting value, use an isolated task checkout, review any resulting manifest diff, and ship no unintended build-induced homepage change. Check deep-link reloads, history navigation, lazy chunks and asset URLs for the selected base path.
- `make dev` is documented as a deployment to selected servers, not a local dev server; deployment/Ansible commands require the requested delivery scope and a known target. `yarn start` is local development.
- Service-worker helpers do not prove registration is enabled; inspect the bootstrap and actual registration before reasoning about caching.

### Cross-project boundary

Resolve SPA CI from its own include, not `deploy/mostbet-next`. Source similarities, a shared API host or the same user-facing feature do not establish a package dependency on `mostbet-next` or `mostbet-core`; verify manifests/imports and external auth/cookie/API contracts before adding work in another repository. Isolation uses the general Dats.Team sibling-worktree convention; `mostbet-worktrees` is specific to `mostbet-next`.

---

## `mostbet-core`

Owns shared packages under `packages/*`. Read root and package instructions before work; root `package.json`, `lerna.json`, `nx.json` and package manifests establish current workspace, task and release behavior.

- `packages/ui/` — shared React components, styles, Storybook, visual tests.
- `packages/icons/` — SVG generation, React icon modules, published asset paths.
- `packages/tokens/` — design-token import and CSS theme generation.
- `packages/marker-tree/` — marker construction and consumer test selectors.
- `packages/testing/` — Playwright fixtures, mock record/replay, TestRail/mock-management CLI.
- `packages/scripts/` — developer commands for installing and linking shared packages.
- `packages/oxlint-config/`, `packages/oxlint-plugin/` — shared lint/format configuration and custom rules.

### Dependency and release work

- Use npm workspace commands from the current manifests. Root Lerna/Nx commands fan out across packages: select affected workspaces first, broadening when shared tooling or emitted artifacts warrant it. Check the Node/npm `mise` selects against both core and consumer engines before installing.
- For a dependency change, distinguish package runtime dependencies, build-only tools and peer requirements imposed on consumers. Compare release tags and published artifacts when a version bump has little source change. Check generated JS/CSS, declarations, `exports`, `types`, `bin` filenames and ESM/CJS loading: a source typecheck does not prove the packaged artifact works in a consumer.
- Build, type-check, lint, unit, coverage and visual-test commands come from the affected package scripts. Inspect lifecycle scripts before running them: clean/build/generator commands may remove or overwrite generated assets, and token-loading commands may call external services. Use a disposable task checkout for generated-output comparisons and respect the workspace deletion rules.
- The root pre-commit hook runs `type-check`, `fix`, and `test` across all packages and then `git add .`, so the commit takes every untracked and modified file: commit from a clean tree. `@core/ui` type-check resolves `@core/icons` from its built output: run `npm run build` in a fresh checkout before the first commit. Commit subjects are `type(scope): subject` with a scope from `commitlint.config.ts`; the hook inserts `[KEY]` from the branch.
- Stable releases and stands are tag-driven through `make` (`bin/create_tag.sh`), with CI in `deploy/mostbet/core/.gitlab-ci.yml`: `release` → `X.Y.Z-release` (only from `master`), `sync-tokens` → `X.Y.Z-tokens` (Figma sync pushed straight to `master`, then `lint:css`), `deploy-dev1..10` → Storybook stands. MR pipelines run type-check, lint, unit and non-blocking visual tests; plain branch pushes run nothing. The MR pipeline also fails on an already broken `master` package (for example `@core/ui` stylelint after a token sync): base the task branch on the last green commit and report the breakage instead of fixing it in scope.
- Branch builds of `@core/*` for a consumer go only through `make release-dev` from the task branch; `mostbet-core/AGENTS.local.md` has its mechanics, credentials and the forbidden prerelease path.
- When the task includes a consumer update, validate a built package or a `release-dev` branch build in that consumer before the repository's stable release/update sequence. `@core/testing` consumers outside this workspace (multi-white-label `admin-notifications`, `admin-loyalty`, `licence-uz`) pin their own Playwright; find current ones with a GitLab blob search for `"@core/testing"` before narrowing a peer or engine range. Confirm release authorization from the task; testing does not require publishing. Unrelated core packages and consumer applications stay out of scope.

### Consumer boundary

`mostbet-next` has consumed `@core/marker-tree` and `@core/testing`; confirm its current manifest rather than assuming every core package is installed. Core UI/icons/tokens changes affect only proven consumers after they adopt the new artifacts. `@sb/react-lib` belongs to the separate sportsbook library, not `mostbet-core`; locate its producer independently.

---

## `deploy`

Central GitOps repository for GitLab CI, image build/deploy, Helm values, Kubernetes services, ingress, probes, resources, metrics, alerts, and Vault-backed configuration. Hierarchy: project/application/environment/cluster/namespace/postfix; underscore-prefixed directories hold shared templates and scripts.

Stack: GitLab CI YAML; Helm/Kubernetes values and templates; Python validation and migration utilities; Vault, shell, `curl`, `jq`; external shared CI and chart templates. No root application package manager or conventional build.

### Important paths

- `mostbet-next/.gitlab-ci.yml` — build/deploy contract for frontend web and Storybook images.
- `mostbet-next/web/` — web service template and environment values.
- `mostbet-next/storybook/` — Storybook deployment values.
- `_template/` — baseline for new service deployment definitions.
- `_common/` — shared deployment fragments.
- `_scripts/` — operational scripts; inspect before running, some mutate files or Vault.
- `cicd-check.py` — repository validation script.
- `.gitlab-ci.yml` — root operational pipeline.

### Typical validation

No working repository-wide gate. `cicd-check.py` pins cicd `6.2.3` while most files include `8.x`, so it reports errors almost everywhere; read its values rules (list-shaped `ingress`, `whitelist.files`, `vault.paths`, no `unified:` wrapper, no CPU limit) as schema hints for the files you change. Validate a pipeline change by running the consuming app pipeline with `CI_DEPLOY_REF=<deploy branch>` where its stub supports it (`mostbet-next`, `mostbet-core`). In `mostbet_next`, `CI_DEPLOY_REF` is also a project-level CI variable (its variables API answers 403; CI Lint shows the effect), so editing the `ref:` of the `master` include changes nothing. To run its MR jobs against a deploy branch, replace the include block on the app branch with one unconditional include of that branch in a separate commit (`ci: [KEY] include deploy CI from branch KEY unconditionally for testing`) and restore the original block once the deploy MR has merged, before the app MR merges.

Secret migration/export commands change state; never run them as validation.

### Routing cautions

- App repositories include their pipeline from `deploy` `master`: a merged change is live in the next pipeline of every consumer.
- Many product namespaces; for this skill the primary cross-project owner is `deploy/mostbet-next`.
- Shared CI refs and environment values are volatile; read current YAML.
- A frontend deployment change may require source Dockerfile or runtime environment verification in `mostbet-next`.
- OPS reject shell or Node logic inside deploy CI YAML: put it in an app script (`npm run <script>` producing reports and artifacts) and keep the deploy job to that command plus `artifacts`.

---

## `deploy-panel`

GitLab `datsteam/deploy-panel/deploy-panel-rs`, served at `https://deploy.mst9.tech/`. A signed-in user picks project → environment → action, fills a small form, and the panel starts a pipeline in the target GitLab project. It serves many Dats.Team products; the Mostbet frontend actions are `COM_SSR_*` (`mostbet_next`), `COM_FRONT_*` (`mostbet-front`, the SPA) and `COM_FRONT_CORE_*` (`core`, UI library stands). The repository changes through `INFRASTRUC-*` branches.

Stack: Rust with axum, tokio and reqwest; static jQuery/Bootstrap UI in `front/`; YAML configuration; k6 load test. `Cargo.toml` is the version authority.

### Important paths

- `src/app.rs` — routes, role filtering, form validation, GitLab trigger calls, in-memory run history, status polling.
- `configuration/actions.yml` — action key → `project`, `environment`, `title`, `gitlab_project_id`, token env var, `predefined_params`, form fields (`Text`, or `Select` with `variants`).
- `configuration/roles.yml` — Authentik group (`sso_dp_*`) → allowed action keys; Mostbet roles are `sso_dp_mst_*`.
- `configuration/config.yml`, `src/app_config.rs` — ports and the status-poll token, overridable through `APP_*` variables.
- `.env.example`, `docker-compose.yml` — local run.
- `.gitlab-ci.yml` — includes `deploy-panel/deploy-panel-rs/.gitlab-ci.yml` from `deploy`; Helm values and ingress live beside it there.

### Behavior contracts

- The app trusts the Authentik headers set by the ingress: `x-authentik-username` and pipe-separated `x-authentik-groups`. An action outside the caller's roles returns 400. The menu shows only keys present in both `roles.yml` and `actions.yml`; role entries without a matching action (such as `COM_SSR_LOCALES_*`) are inert.
- The token prefix selects the GitLab route: `glptt-` uses the trigger API, `glpat-` creates the pipeline with `CI_PIPELINE_SOURCE=trigger`, an unknown prefix falls back to the trigger API. Either way the pipeline sees `CI_PIPELINE_SOURCE == "trigger"`, the form values and `predefined_params` as variables (`ref` becomes the ref), plus `x_user` and `x_requested_from=deploy-panel-rs`.
- Form field ids are the target pipeline's variable contract: SSR reads `RELEASE` (rules `DEPLOY_PANEL` / `DEPLOY_PANEL_PROD` in `deploy/mostbet-next`), the SPA reads `SERVER_GROUP` with `DEPLOY_ENVIRONMENT` (`deploy/mostbet/mostbet-front`), core reads `ENVIRONMENT_STAND` with `IS_DEPLOY_PANEL` (`deploy/mostbet/core`). A `Select` accepts only its listed variants, so a new stand needs its deploy values/rules and a panel variant.
- Token values come from Vault through the deployment's env; `actions.yml` names only the variable. A new token variable needs OPS to add the secret.
- Configuration is read at startup: a config change reaches users only after the manual `deploy` job on `master`. Run history lives in memory and a restart clears it. Status polls every 60 s for up to an hour; GitLab `manual` (blocked on rollback/restart jobs) is shown as `success`.

### Validation

`make pre_push` runs `cargo test`, clippy with `-D warnings`, `cargo fmt --check` and `cargo audit`. For an actions/roles change, start the built binary with `APP_API_PORT`/`APP_METRICS_PORT` on free ports (it panics on invalid YAML) and query `/api/v1/menu` and `/api/v1/form/<KEY>` with an `x-authentik-groups: <role>` header; expect the action under its project/environment and the form listing the new variants. Omit `APP_GITLABSTATUSTOKEN` and do not POST a form: a POST with a real token starts a real pipeline.

### Agent route

The deployed panel sits behind Authentik SSO and an IP whitelist; agents deploy through tag rules, and the panel stays the user's manual step. For SSR stands the tag route is the `DEPLOY_TAG_STAND` rule in `deploy/mostbet-next` (see `mostbet-page-performance` for stand reservation and tag format). Production and `preprod0` are panel-only, and production is the teamlead's action. When a deployment must go through the panel, give the user the project, action title, `ref` and variant to select.

---

## `datshub`

Dashboard of test-stand occupancy for any Dats.Team project: a project holds stand groups, a stand holds usages (`frontend`, `backend`), members occupy and release a usage, everyone sees who holds what in real time. Served at `https://hub.dats.tech` from K8S namespace `datshub` (two pods, external Postgres). It records occupancy only: it deploys nothing and has no link to `deploy-panel` actions.

Stack: Next.js App Router, React with React Compiler, Redux Toolkit, Prisma with Postgres, Authentik OIDC through `openid-client` with an own JWT session cookie, zod, CSS Modules, SSE over Postgres `LISTEN/NOTIFY`, pino; Vitest, Playwright; npm with a strictly pinned Node (`.nvmrc`, `engines`, `Dockerfile` change together).

`AGENTS.md` (Russian) is the authority for structure, endpoints, UI tokens, logging and form rules, and the project asks to record important changes there; `DEPLOY.md` holds the runtime requirements for OPS. Read both before editing.

### Important paths

- `src/app/api/`, `src/app/oauth/callback/` — route handlers, each wrapped in `withRequestContext`.
- `src/lib/` — server-only modules: auth, Prisma singleton, SSE bus and transports, rate limit, logger.
- `src/configs/` — roles, actions and the access matrix; a new operation extends the matrix for every role.
- `src/constants/project-events.ts` — SSE event names shared by server and client.
- `src/schemas/`, `src/types.ts` — zod request schemas and the types inferred from them.
- `prisma/schema.prisma`, `prisma/migrations/` — schema changes ship only as committed migrations, applied at pod start by `npm run start`.
- `e2e/`, `playwright.config.ts` — Playwright against a production build on its own `e2e` schema.
- `.gitlab-ci.yml` — includes `datshub/.gitlab-ci.yml` from `deploy`.

### Validation

`npm run typecheck`, `npm run lint`, `npm run lint:styles`, `npm test`, `npx playwright test`; `npm run bundle:report` after a build. DB tests and e2e need Postgres (`docker compose up -d`, `TEST_DATABASE_URL`). `npm run dev:login` creates a local session without Authentik.

### Routing cautions

- `.env.remote-dev` and `.env.remote-prod` point at the issued shared databases: a Prisma command under them changes real data, so run one only when the task asks for that database.
- Helm values, ingress (SSE needs `proxy_buffering off` and a long read timeout) and secrets live in `deploy/datshub`; the app repository states the requirements in `DEPLOY.md`.
- The Next.js version is newer than common knowledge: its `AGENTS.md` block points to `node_modules/next/dist/docs/` for current APIs.

---

## `performance-load-tests`

k6 scenarios that load one isolated Mostbet SSR pod, `web-stresstests` (`https://web-stresstests.mst9.tech`, cluster `mostbet-prod`), from two stress machines. Scenarios replay incident traffic (casino wave, registration step), find the pod's limit with a staircase, add mixed background, test recovery, client aborts and heap settings.

Stack: k6 scripts in JavaScript (the k6 version on the machines is the API authority), Bash run/sync/CI scripts, GitLab CI with pipeline inputs. No package manager.

`AGENTS.md` holds safety, conventions, CI access and the verification steps; `README.md` (Russian) is the operator guide with every scenario's parameters. Read both before changing a scenario.

### Important paths

- `scenarios/0N-*.js` — one file per scenario: entry URLs, expected final pages, defaults.
- `lib/config.js`, `lib/metrics.js`, `lib/profiles.js`, `lib/client.js` — env parsing with the `BASE_URL` guard, tags and threshold selectors, smoke/full profiles, the visitor.
- `bin/run.sh`, `bin/sync.sh`, `bin/check.sh`, `bin/ci-run.sh`, `bin/scenario-env.sh` — run on a machine, copy the repository there, build check, CI run, the env-name allowlist.
- `.gitlab-ci.yml` — own pipeline (no `deploy` include): web/API runs only, one `run` job, always the full profile.
- `results/` — run directories with `report.html`, `meta.txt` and raw measurements.

### Routing cautions

- The pod renders against production APIs, so every run loads production backends. Scenarios default to the smoke profile; `FULL_LOAD=1` and any CI pipeline are full load and start only on the user's request for that run.
- The stand answers only the two stress machines (403 elsewhere): run through `bin/run.sh` on a machine or through CI. `bin/check.sh` is the only local check.
- The stand's code changes only through the deploy panel's "Deploy stresstests" action (`RELEASE=stresstests`, rule `DEPLOY_PANEL_STRESS` in `deploy/mostbet-next`); pod resources and `NODE_OPTIONS` change through an OPS MR to `values-web-stresstests.yaml` there.
- Checks assert the redirect chain and final page of each entry URL, so a `mostbet-next` routing change can fail them without a scenario edit.
- Pod-side evidence (response times, heap, restarts) lives in the SSR logs and metrics, not in this repository; its stress machines and SSH key are separate from the Sitespeed fleet.

---

## `performance-synthetic-monitoring-tests`

Distributed synthetic performance testing for desktop/mobile, first/warm view, anonymous/authenticated, production/preproduction, and Catchpoint WebPageTest matrices. Publishes metrics/artifacts and manages measurement servers through Ansible.

Stack: Sitespeed.io and Browsertime/Chrome; Bash orchestration; JavaScript ESM custom plugins; Docker and JSON configuration; Ansible inventories/playbooks; GitLab CI; optional local Grafana, InfluxDB, object storage. No root Node package; plugin subdirectories have independent npm manifests.

### Important paths

- `loop.sh` — long-running suite scheduler.
- `run.sh` — native/container suite execution.
- `config/` — reusable browser/device/cache/auth profiles and metric plugin settings.
- `tests/` — production, preproduction, local, and script-oriented URL/journey suites.
- `machines.csv` — fleet dimensions and roles.
- `deploy/` — Ansible inventories, templates, tasks, playbooks.
- `.gitlab-ci.yml` — inventory/config validation and fleet deployment jobs.
- `scripts/webpagetest.sh` — independent interactive Catchpoint WPT submission flow.
- `plugins/lateststorer/` — latest artifact/summary publication.
- `plugins/s3ng/` — object-storage upload.
- `plugins/fileRemover/` — result-file filtering/removal.
- `plugins/excludeMetrics/` — metric filtering before publication.

### Typical validation

```bash
ANSIBLE_CONFIG=deploy/ansible.cfg ansible-inventory -i deploy/inventories --graph
ANSIBLE_CONFIG=deploy/ansible.cfg ansible-playbook -i deploy/inventories deploy/playbooks/* --syntax-check
```

Validate changed JSON configuration separately. Full suite execution is operational and potentially long-running; start it only when requested.

### Routing cautions

- Changes to metric names, labels, groups, test names, profiles, units, or aggregation can break both performance consumers. A config `slug` becomes the `testName` label that `sitespeed-lcp-export` maps in `TESTNAME_TO_DIMENSIONS`.
- The Sitespeed version is pinned in `Dockerfile`, `run.sh` and `deploy/playbooks/deploy_and_run.yml`; the default suite set per host is `default_test_names` in that playbook, authoritative over the READMEs.
- `tests/scripts/auth.cjs` sets `disable_notifications=true` and blocks `*multiauth*` for injected tokens; both are contracts with `mostbet-next` auth behavior.
- Preproduction and production targets depend on deployed frontend environments and ingress configuration.
- Catchpoint WPT logic overlaps with `sitespeed-lcp-export`; duplicated, not imported.

---

## `performance-scripts`

Collects synthetic metrics through Grafana/Prometheus-compatible APIs and RUM Web Vitals through Superset, calculates UX/content/network/API budgets, writes Markdown/JSON reports, and builds/deploys Grafana dashboards and alert rules.

Stack: TypeScript; Bun runtime and package manager; Grafana Foundation SDK; native HTTP clients for Grafana, Prometheus-compatible APIs, Superset; Vitest, Oxlint, Oxfmt, Husky.

### Important paths

- `config.json` — pages, profiles, metric selectors, RUM mappings, thresholds.
- `scripts/collect-budgets.ts` — main data collection and report generation flow.
- `scripts/export-grafana.ts` — code-first Grafana resource export.
- `scripts/deploy-grafana.ts` — direct Grafana provisioning deployment.
- `lib/` — clients, queries, calculations, report generation.
- `grafana/` — dashboard, alert-rule, model, query definitions.
- `tests/` — calculator, client, resource, query, report tests.
- `package.json` — authoritative commands and dependency versions.

### Typical validation

```bash
bun install
bun run typecheck
bun run lint
bun run test
bun run grafana:export
bun run grafana:deploy:dry
```

Dry-run before any Grafana write; deploy dashboards or alerts only on explicit request.

### Routing cautions

- Consumes synthetic telemetry without owning its production schema.
- Deploys Grafana resources directly, not through the central `deploy` repository.
- RUM/Superset and observability backends are external to this workspace.

---

## `sitespeed-lcp-export`

Three Python CLI flows:

1. `sitespeed-lcp-export`: query monthly Sitespeed LCP through Grafana/VictoriaMetrics-compatible APIs and write mapped values to Google Sheets.
2. `wpt-export`: submit, collect, aggregate, and export Catchpoint WebPageTest results to Google Sheets.
3. `performance-degradation-report`: read both sources back from the sheet and publish month-over-month degradations to Confluence.

Monthly WebPageTest visual Full Load values for the Performance Metrics Sheet come from `wpt-full-load-report`, with its own `AGENTS.md` and project skill; they stay out of this repository until the user asks for integration.

Stack: Python; Click, requests, gspread, python-dotenv; setuptools/pip editable installation; Pytest; Make targets; GitLab CI scheduled/manual export jobs.

### Important paths

- `sitespeed_lcp_export/cli.py` — Sitespeed export orchestration.
- `sitespeed_lcp_export/grafana.py` — Grafana proxy client.
- `sitespeed_lcp_export/metrics.py` — metric query and label mapping.
- `sitespeed_lcp_export/sheet_layout.py` — worksheet structure parsing.
- `sitespeed_lcp_export/sheets_writer.py` — planned and guarded batch writes.
- `wpt_export/cli.py` — WPT submit/run/collect CLI.
- `wpt_export/api.py` — Catchpoint API, retries, throttling, pagination.
- `wpt_export/collect.py` — metric extraction and monthly aggregation.
- `tests/` — metrics, sheets, WPT API/collection, CLI tests.
- `pyproject.toml` — authoritative package metadata and console entrypoints.
- `.gitlab-ci.yml` — tests and scheduled/manual dry-run/apply jobs.

### Typical validation

```bash
make dev
make test
make dry
```

Google Sheets writes and Catchpoint submissions are external side effects: dry-run paths unless the user explicitly requests apply/submit. The CLI skips non-empty cells without `--overwrite`, but the CI variable `OVERWRITE` defaults to `"true"`, so scheduled and UI apply jobs overwrite.

### Routing cautions

- The Sitespeed metric contract comes from `performance-synthetic-monitoring-tests`.
- Grafana access conventions overlap with `performance-scripts`; no code package is shared.
- Catchpoint WPT ownership overlaps with the synthetic repository; compare both implementations before changing their common matrix or API assumptions.
