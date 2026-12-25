# Local E2E in mostbet-next

For running, comparing, or diagnosing `mostbet-next` Playwright E2E outside CI, and for judging and retrying failed MR jobs. `code-style/8.2-e2e-testing.md` and `code-style/8.3-e2e-mocking.md` own the commands; this file records how to reproduce the CI verdict locally.

## Baseline assumption

`master` E2E is green in CI. A local failure is an environment or change defect until a same-condition baseline run proves otherwise; compare before diagnosing product behavior.

## Run shape

- Next.js and Playwright run on the host with the Node from `.nvmrc`; Docker runs only WireMock through `npm run mock-server:start` / `mock-server:stop`.
- Build once with `npm run build:mocks`. The build is independent of Playwright, Allure, and `@core/testing` versions, so a baseline checkout with identical app source can reuse a copy of `build/`.
- Install the browsers of the Playwright version in `node_modules`: `npx playwright install chromium webkit`. The `mobile` project is `iPhone 15` (WebKit).
- `E2E_AUTH_TOKEN` comes from the main checkout's `.env.local` 1Password FIFO, loaded with the zsh function `dotenv`; the task worktree has no `.env.local`.

## CI parity

- `CI=true`: CI retries, worker count, and `forbidOnly`. Without it the HTML reporter's `open: 'on-failure'` serves the report and the process never exits after a failure.
- `MOCK_TARGET_URL=` (empty): the tracked `.env.test` sets it, making WireMock proxy unmatched requests to the real API; CI writes its own `.env.test` without it.
- `MOCK_SERVER_URL=http://localhost:8080 NODE_ENV=test`, then `npx playwright test`.
- One run per spec: all workers share one WireMock, so `--repeat-each` with parallel workers races on mapping import and fails with `Failed to import mappings: Not Found`.

## Comparison

Run baseline (`origin/master` dependencies) and candidate with the identical command, sequentially (both use ports 3000 and 8080). Report passed, failed, flaky, and skipped for each. Record Node through Allure `environment.properties` (`NODE_VERSION`).

## Watching the run

Run in the background with a log monitor matching every terminal outcome: `✘`, `Error:`, `BUILD MISMATCH`, the summary counts, and the end marker. Inspect each failure's `test-results/*/error-context.md` as it appears and report it while the run continues. Rotate logs by filename: truncating a log a running process writes corrupts its head.

## CI browsers

`mr:e2e` runs in the image from the GitLab CI/CD variable `E2E_PLAYWRIGHT_IMAGE` and installs no browsers. A Playwright bump needs the matching `mcr.microsoft.com/playwright:v<version>-jammy`; the variable lives outside every repository, so its change belongs to OPS and must land together with the merge, because `master` still uses the old version.

## Failed CI jobs

A failed `mr:test` or `mr:e2e` job is a flake only on current evidence: the test is outside the diff, and the same test fails with the same error at the base or in recent pipelines of unrelated MRs. Look it up in GitLab each time and keep no list of flaky tests.

On the user's own MR, retry the newest job of that name (`POST /projects/:id/jobs/:job_id/retry`); on someone else's MR, classify the failure without retrying. Start a new MR pipeline only when GitLab answers `Job is not retryable` (403, also returned for a superseded job ID). A shard that fails with `missing_dependency_failure` has lost its expired build artifacts: retry `mr:build:e2e`, and GitLab recreates the shards.
