# Preprod candidate measurement

Production is measured with Catchpoint WPT. Preprod is not: `preprod*.mostbet-ssr.com` answers **403** to any agent outside the corporate network, so a WPT test against a stand spends its runs on a single failed document request. Preprod candidates are measured by the Sitespeed fleet in `performance-synthetic-monitoring-tests`, whose runners sit inside that network.

Local work may inspect source and downloaded artifacts or run focused correctness checks; it never builds, starts, or measures baseline/candidate applications locally.

## Performance stands

- Only `https://preprod14-ssr.dev-mst.com` and `https://preprod15-ssr.dev-mst.com`, reserved for the performance team (`code-style/16-deploy.md`). The suites target them directly: the legacy `https://preprodN.mostbet-ssr.com` hosts answer 308, and auth cookies set for the legacy host never reach the final document, so Auth routes would render guest pages. Every other preprod stand belongs to QA; every `dev*` stand stays outside this workflow, whatever the deploy mechanism makes reachable.
- A stand runs the frontend against the `https://mostbet-gate.com` backend (`DEPLOY_ENV=preproduction`, `CLUSTER=stage`, `HELM_RELEASE=web-<release>`), so its timing describes that backend, not production.
- The preprod suites send `wellcome=in202511` and `design=new` on every row.

## Deploying a revision to a stand

Push the revision's branch, then tag the commit to serve:

```sh
git tag mostbet-next-<version>-preprod15 <sha>
git push origin mostbet-next-<version>-preprod15
```

`<version>` is digits and dots above the highest existing one (`git ls-remote --tags origin | sort -V | tail`). The stand name is the tag's fourth dash-separated field and is what the pipeline deploys, so it must match exactly.

The push produces a `source=push` pipeline with exactly three jobs, `env`, `build:web`, `deploy:web`. The stand serves the revision once `deploy:web` finishes, roughly fifteen minutes from push.

The rule is the `DEPLOY_TAG_STAND` anchor in `datsteam/ops/deploy`, `mostbet-next/.gitlab-ci.yml`: it covers `devi`, `dev<N>`, `dev<N>s<M>`, `preprod`, and `preprod1` upward, and deliberately excludes `production`, `preprod0`, and a bare `dev`, so a tag cannot reach production. Read the anchor before assuming a stand is reachable; if it is gone, deploying is the user's manual step from the deploy panel: hand them a copy-paste table with both stands, the `RELEASE`, and the `ref`, including the stand that keeps what it already serves. Only the reserved stands, whatever the rule makes reachable.

Read what a stand serves from the `deployInfo` object in the page's RSC flight payload:

```json
{"environment":"preproduction","stand":"preprod14","branch":"master",
 "commitSha":"<40 hex>","shortCommitSha":"<8 hex>","deployedAt":"<UTC>",
 "pipelineId":"<id>","pipelineUrl":"<url>"}
```

Fetch the route from this machine (inside the network), follow the matching host redirect only when it preserves path and query, and read that object before and after every measurement round. Reject a stale image, a mismatched revision, any other redirect, a guest shell, a skeleton, or an error page.

Before the first deploy, record each stand's `branch`, `commitSha`, and `pipelineId`; finishing returns both stands to that record ([Returning the stands](#returning-the-stands)).

`deployedAt` is the **build** job's start, not when the stand began serving; the gap runs to ten minutes or more. Assign passes to the new revision by `finished_at` of the pipeline's `deploy:web` job and discard every pass started before it.

## Measuring through the Sitespeed fleet

### 1. Put the route in the preprod suite

Cells live in `tests/preprod/<cell>/<cell>.txt`, one line per URL and connectivity:

```text
https://preprod14-ssr.dev-mst.com/en/promo --browsertime.connectivity.profile 3gfast --cookie wellcome=in202511 --cookie design=new
```

Add the route for both stands, matching the file's grouping and its three profiles (`4g`, `3gfast`, `native`). Commit on the Jira branch and push. Leave `preprod0` lines alone; that stand is not in this comparison.

### 2. Run the narrowed pass

Preprod runners: `speed.mumbai.preprod` (13.200.63.41) and `speed.frankfurt.preprod` (35.159.45.190); `~/.ssh/config` carries user and key under `Host speed.*`. Each loops its preprod suites forever; `pgrep -af loop.sh` on the runner shows which.

`deploy_single` is a manual job in the branch (and MR) pipeline, a parallel matrix keyed by runner IP: it redeploys the repo tarball to that runner and restarts `loop.sh`. Four optional variables narrow the run: `TEST_SUITES`, `TEST_DOMAIN`, `TEST_PAGE`, `TEST_CONNECTIVITY`. `TEST_DOMAIN` unset measures every host in the suite for that page and connectivity, putting both stands in the same pass on the same machine, the comparison you want.

Find the job for the preprod runner and play it with variables:

```sh
P=datsteam%2Fperformance%2Fperformance-synthetic-monitoring-tests
glab api "projects/$P/pipelines?ref=<branch>&per_page=1"          # pipeline id
glab api "projects/$P/pipelines/<pipeline>/jobs?per_page=100"      # find deploy_single: [13.200.63.41, ...]
glab api --method POST "projects/$P/jobs/<job>/play" \
  -H "Content-Type: application/json" --input play.json
```

`play.json` holds `{"job_variables_attributes":[{"key":"TEST_SUITES","value":"preprod/emulatedMobileFirstView"},{"key":"TEST_PAGE","value":"/en/promo"},{"key":"TEST_CONNECTIVITY","value":"3gfast"}]}`.

Confirm on the runner: `pgrep -af loop.sh` shows the exports and the narrowed suite. If the job fails, continue over SSH per [When deploy_single cannot run](#when-deploy_single-cannot-run).

### 3. Read the numbers from Grafana

Every pass also writes to VictoriaMetrics. Read the comparison here first (one MCP call, no SSH); on-box reports only for what these series lack.

Grafana MCP, datasource `victoriametrics_performance` (uid `ac874ca1-8d7f-4da8-8b3f-37df78544021`). Dashboard **Preprod Compare**, uid `359c9f03-5677-43a3-802a-8c50169d5ecc` (folder `Performance`, uid `bfd4c6gzyxq0wf`), frames this comparison; list the folder for the other Sitespeed dashboards. When a uid stops resolving, find the datasource or dashboard by name.

Series are `<metric>_<aggregation>`, aggregation one of `min`, `mean`, `median`, `p90`, `max` (the data also carries `p10`, `p99`, `mdev`, `rsd`, `stddev`). Metric names and label values below are from the current fleet; confirm them with `list_prometheus_metric_names` and `list_prometheus_label_values` before building a query on them. Selector:

```promql
largestContentfulPaint_median{environment="preprod", statistics="googleWebVitals",
  summaryType="pageSummary", group=~"preprod1[45]-ssr_dev-mst_com",
  machine="in_mumbai_cpu_8_ram_16_aws", page="_en_promo",
  testName="mobileFirstView_360x800", connectivity="3gfast", browser="chrome"}
```

| Label | Value |
| --- | --- |
| `group` | measured host after the redirect, dots as underscores — `preprod14-ssr_dev-mst_com`. Separates the two stands. |
| `page` | route, slashes as underscores — `_en_promo` |
| `environment` | `preprod`, `production`, `experiment` |
| `testName` | cell slug — `mobileFirstView_360x800`, `mobileWarmCache_360x800`, `desktopFirstView`, plus the `…Auth…` and `desktopFirstViewVisual` variants |
| `connectivity` | `3gfast`, `4g`, `native` |
| `machine` | preprod runners: `in_mumbai_cpu_8_ram_16_aws`, `de_frankfurt_cpu_8_ram_16_aws` |
| `summaryType` | always `pageSummary` for a route; `summary` is the run-wide roll-up |
| `statistics` | which producer group the metric belongs to — see below |
| `origin` | `browsertime`, `pagexray` or `coach` — the producer |

`statistics` routes the metric name:

| `statistics` | Carries |
| --- | --- |
| `googleWebVitals` | `largestContentfulPaint`, `firstContentfulPaint`, `cumulativeLayoutShift`, `totalBlockingTime`, `firstInputDelay`, `interactionToNextPaint`, `ttfb` |
| `timings` | `backEndTime`, `frontEndTime`, `fullyLoaded`, `pageLoadTime`, `domInteractive`, `serverResponseTime`, `ttfb`, and the whole navigation-timing set |
| `deltaToTFFB` | `largestContentfulPaint`, `firstContentfulPaint` measured from TTFB |
| `pageinfo` | `cumulativeLayoutShift`, `domElements` |
| `cpu` | `RecalcStyleCount`, `FirstMeaningfulPaint`, `JSHeapUsedSize`, `cpuBenchmark`, trace event durations (`Layout`, `ParseHTML`, `RunTask`, …) |
| `errors`, `console`, `cdp`, `browser`, `renderBlocking` | run health and browser identity |

Three names live in two groups each: `largestContentfulPaint` and `firstContentfulPaint` (`googleWebVitals` + `deltaToTFFB`), `cumulativeLayoutShift` (`googleWebVitals` + `pageinfo`), `ttfb` (`googleWebVitals` + `timings`). Omit `statistics` and the series double.

Artifact size and request counts: `pagexray` `*_value` metrics without `statistics`: `contentSize_value{contentType="html", party="firstParty"}`, likewise `javascript`/`css`/`image`/`svg`/`font`, and `200_value{responseCodes="response"}` for the request count. Pin `contentType` and `party`, or the unlabelled roll-up returns a mixed, unusable series. A markup change shows here directly: SSR'ing a route moved `contentType="html"` from 414 874 to 442 158 bytes on the pass where the candidate took over.

Annotation tracks `mostbet_next_deploy_finished_preprod0/14/15` mark deploy boundaries on the dashboard.

Two limits. A pass writes one point per URL, already an aggregate over its iterations, so a median of these points is a median of medians: range query with a step no larger than the pass interval, never an instant query at "now". Nothing here carries `commitSha`; revision identity comes from step 4. A point's timestamp is the pass start, the same as its on-box directory name, so a window opening at the `deploy:web` finish (or at the kill below) already excludes passes straddling the deploy.

A flat gap at the right edge usually means a stuck runner, not broken metrics. A pass spanning a deploy hits `config/webVitalsComplete.js`, the suite's `pageCompleteCheck`, which needs `loadEventEnd > 0`, one LCP entry, and five seconds with an unchanged LCP signature; while the stand rolls this never becomes true, and browsertime retries the iteration five times at 120 s each: ten minutes with nothing written.

As soon as a deploy lands, or whenever a pass runs far longer than the cell's normal duration, check and abort:

```sh
ssh speed.mumbai.preprod 'sudo -n docker logs --tail 50 sitespeedio 2>&1 | grep -c "trying .* more time"'
ssh speed.mumbai.preprod 'sudo -n docker kill sitespeedio'
```

`run.sh` starts one `docker run --rm --name sitespeedio` per URL without checking its exit code, and `loop.sh` keys only on `run.sh`'s final `chown_results`, so killing the container ends that one URL's run and the loop proceeds immediately; monitoring continues. The aborted pass leaves a directory with no HAR for that host; discard it, it straddles two revisions anyway. Best: kill the moment `deploy:web` finishes, before the retries start, turning a ten-minute stall into the next pass.

### 4. Go to the on-box reports for what Grafana does not carry

Per-iteration values, the deployed revision of each pass, waterfalls, traces, screenshots.

Results land on the runner under `sitespeed-result/<slug>/<YYYY-MM-DD-HH-MM-SS>/`, one directory per sitespeed invocation, `<slug>` the cell config slug. Inside, `pages/<host with dots as underscores>/<route>/` holds `index.html`, one `N.html` per iteration, `metrics.html`, and `data/` with `browsertime.har.gz`, `trace-N.json.gz`, `console-N.json.gz`, and `screenshots/`.

In the HAR, `log.pages[i]` is iteration `i` and carries `_googleWebVitals` (`largestContentfulPaint`, `cumulativeLayoutShift`, `firstContentfulPaint`, `ttfb`, `totalBlockingTime`) and `_cpu.longTasks`. The document entry's `response.content.text` holds the served HTML, so its `deployInfo.commitSha` assigns the pass to a revision.

`data/screenshots/<iteration>/` holds `largestContentfulPaint.jpg` with the LCP element boxed in red, `layoutShift.jpg`, and `afterPageCompleteCheck.jpg`. Compare baseline and candidate LCP screenshots: the same boxed element means the candidate moved when it arrives, not what counts as LCP, which is the claim a timing improvement needs. The slug root also carries a latest-pass copy per URL (`<group>.<page>.<testName>.largestContentfulPaint.chrome.<connectivity>.jpg`, `…layoutShift…`, plus a `.json` with browser version and iteration count), overwritten every pass, so take the per-pass copies inside the pass directory.

Assign passes by that `commitSha`, not wall-clock against deploy time: stands are shared, a pass can land on someone else's branch between baseline and candidate, and only the HAR shows it.

Copy what the comparison needs into the task's evidence directory; `tar --exclude="trace-*.json.gz"` keeps a pass around 7 MB instead of 40. On-box reports are pruned within hours; collect promptly.

### 5. Restore the runner

The narrowed run replaces that runner's normal preprod monitoring until restored; meanwhile the other preprod cells and routes go unmeasured. Restoring is part of finishing the task.

Record the pre-task loop before narrowing: `pgrep -af loop.sh` lists its suites, and `start_tmux.sh` in the test directory holds the command the last deploy started. Replay a `deploy_single` job for that runner with `TEST_SUITES` set to exactly those suites and no other variables; without variables the playbook falls back to its default preprod set, four cells without the `…Auth` ones, which need not match what the runner ran.

Pick the pipeline deliberately: `deploy_single` also ships that pipeline's copy of `tests/`, so replaying from your branch restores every cell but leaves your suite edit on the runner. Decide with the user what happens to the route added in step 1:

- keep it: open an MR for the suite change, merge it, then replay `deploy_single` from the new `master` pipeline;
- drop it: replay `deploy_single` from the last `master` pipeline, which returns the runner to its pre-task state.

Confirm with `pgrep -af loop.sh` on the runner that the exports are gone and the recorded suites are listed again; record that check in the evidence.

### When deploy_single cannot run

The job can fail before reaching the runner, for example when the CI runner cannot pull its ansible image. Narrow and restore over SSH then; the runner's files stay as the last deploy left them.

Since MST-216934 the playbook builds the image in `<test_dir>-build` before stopping the loop, so a failed build («Сборка docker-образа») leaves the old loop running; a failure after the stop runs the playbook's `rescue`, which restarts the loop itself and ends the job red with `Цикл тестов после восстановления: работает` or `НЕ ЗАПУЩЕН` plus the tail of `/tmp/sitespeed.io.log`. Start the loop by hand only for `НЕ ЗАПУЩЕН` or an older job: `ssh <runner> 'sudo -n -u perf_deploy_user /home/sitespeedio/performance-synthetic-monitoring-tests/start_tmux.sh'`, then confirm with `pgrep -af loop.sh`. A red job needs a redeploy; the build directory stays on the runner until the next deploy removes it.

- The loop runs in the `tests` tmux session of `perf_deploy_user`, not of `sitespeedio`.
- Stop it in one SSH call: kill the processes matched by `pgrep -f '[l]oo[p][.]sh|[r]u[n][.]sh'`, then `sudo -n docker rm -f sitespeedio` and remove `sitespeed.run`. The bracketed pattern keeps `pgrep` from matching the call's own command line; a stop call spelling out `loop.sh` kills its own SSH session.
- Start the loop in a second call: `sudo -n -u perf_deploy_user tmux send-keys -t tests "<command>" C-m`. For the restore, `<command>` is the `start_tmux.sh` command itself; for a narrowed run, the same command with `export TEST_PAGE=/en; export TEST_CONNECTIVITY=3gfast;` before `./loop.sh` and the narrowed suites as its arguments.

## Returning the stands

The user wants borrowed stands back once measurement ends (stated 2026-10-17): after every report is collected, return both stands to the deployments recorded before the first deploy, as part of finishing.

Retry the recorded pipeline's `build:web` job, wait for it, then retry its `deploy:web` (`glab api --method POST projects/<id>/jobs/<job>/retry`). Retrying `deploy:web` alone fails with `missing_dependency_failure` once the `build:web` artifacts expire, about a day. The retried `build:web` can finish in seconds, and a deploy-panel pipeline (`source=trigger`) retries the same way. Read `deployInfo` back and compare `branch`, `commitSha`, and `pipelineId` with the record.

## Preserve the comparison

- The first baseline/candidate assignment to preprod14/preprod15 is half the experiment: swap the revisions between stands and collect an equally sized second half before accepting a timing result.
- The crossover separates a candidate effect from a stand effect, so it is skippable only when that question is already answered. CLS qualifies when it holds one value per revision across every run on both stands and the same-revision control put both stands on the identical figure: the control, not an untested assumption, falsifies the stand hypothesis. A timing metric never qualifies. Skipping is the user's call; record the justifying control figures next to the result.
- `master` moves during a measurement day. Before the crossover, check it still points at the candidate's base; if not, rebase the candidate onto the new `master` and redeploy both stands so each half compares one base. Halves may sit on different bases as long as each half is internally consistent: say so in the evidence and support it with a measurement of the new base on the same route and cell.
- Before the candidate lands, run one pass with both stands on the same revision: that control measures the stand-to-stand delta under identical source, the only way to tell a candidate effect from a stand effect later. Keep any unexplained delta unassigned until the control or the crossover isolates it.
- Keep both halves separate in the evidence; combine only after confirming the same page identity, revision, cell, cookies, connectivity, and iteration count.
- Finish one candidate before deploying the next. A rejected candidate ends that branch; return to the admitted baseline evidence before testing another source change.
- Keep the deployments and the narrowed run until every report is collected; then restore the runner (step 5) and return the stands.
