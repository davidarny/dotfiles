# Local E2E in mostbet-next

For running, comparing, or diagnosing `mostbet-next` Playwright E2E outside CI, and for classifying failed MR jobs against the known CI flakes. `code-style/8.2-e2e-testing.md` and `code-style/8.3-e2e-mocking.md` own the commands; this file records how to reproduce the CI verdict locally.

## Baseline assumption

`master` E2E is green in CI. A local failure is an environment or change defect until a same-condition baseline run proves otherwise; compare before diagnosing product behavior.

## Run shape

- Next.js and Playwright run on the host with the Node from `.nvmrc`; Docker runs only WireMock through `npm run mock-server:start` / `mock-server:stop`.
- Build once with `npm run build:mocks`. The build is independent of Playwright, Allure, and `@core/testing` versions, so a baseline checkout with identical app source can reuse a copy of `build/`.
- Install the browsers of the Playwright version in `node_modules`: `npx playwright install chromium webkit`. The `mobile` project is `iPhone 15` (WebKit).
- `E2E_AUTH_TOKEN` comes from the main checkout's `.env.local` 1Password FIFO through `1password-handoff`; the task worktree has no `.env.local`.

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

## Known CI flakes

When a failed job's trace matches a row and the test is outside the diff, retry the newest job of that name (`POST /projects/:id/jobs/:job_id/retry`); start a new MR pipeline only when GitLab answers `Job is not retryable` (403, also returned for a superseded job ID). A shard retried more than a day after `mr:build:e2e` fails with `missing_dependency_failure` because the build artifacts expire after one day: retry `mr:build:e2e`, and GitLab recreates the shards. Auto-retry only on the user's own MRs; on someone else's MR, classify the failure without retrying.

Shards move as specs are added: match by test and signature. `mobile-virtual-sport.spec.ts` (banners) and `desktop-header-auth.spec.ts` (clicks) flake only within Playwright retries, listed under `N flaky` in green jobs.

| Job | Test | Signature | Example MR |
| --- | --- | --- | --- |
| `mr:test` | `src/services/sentry/__tests__/sentry-http-module.server.test.ts` › `keeps a successful request unchanged`, `times out a queued request when a response keeps the only socket busy` | `Sentry request timed out after 50 ms` or `connect ECANCELED 127.0.0.1` | [!4211](https://gitlab.dats.tech/datsteam/mostbet/mostbet_next/-/merge_requests/4211) |
| `mr:test` | `src/ui/ui-kit/input/__tests__/input.test.tsx` › `handles password whitespace removal` | `Expected: "passwordwithspaces"` | [!4240](https://gitlab.dats.tech/datsteam/mostbet/mostbet_next/-/merge_requests/4240) |
| `mr:test` | `src/domains/loyalty/pages/loyalty-program/components/awards-section-container/hooks/use-acquire-claim/__tests__/use-acquire-claim.hook.test.ts` › `retry on GENERIC re-requests the same claim` | `● useAcquireClaim › retry on GENERIC re-requests the same claim` | [!4034](https://gitlab.dats.tech/datsteam/mostbet/mostbet_next/-/merge_requests/4034) |
| `mr:test` | `src/domains/auth/pages/registration/components/registration-client/components/forms/reg-email-form/__tests__/reg-email-form.test.tsx` › any test | `Exceeded timeout of 5000 ms for a test.` under `● <RegEmailForm />` | [!4249](https://gitlab.dats.tech/datsteam/mostbet/mostbet_next/-/merge_requests/4249) |
| `mr:e2e 7/16` | `e2e/tests/registration/fields.spec.ts` › `поле пароля: иконка показа/скрытия меняет тип ввода`, `поле email: автокомплит и ввод значения` | `Locator: locator('input[type="password"]').first()` or `Expected: "test@example.com"` | [!4361](https://gitlab.dats.tech/datsteam/mostbet/mostbet_next/-/merge_requests/4361) |
| `mr:e2e 8/16` | `e2e/tests/registration/success.spec.ts` › `email: форма закрывается и происходит переход после регистрации` | `waiting for locator('[role="option"]').first() to be visible` | [!4347](https://gitlab.dats.tech/datsteam/mostbet/mostbet_next/-/merge_requests/4347) |
| `mr:e2e 8/16` | `e2e/tests/registration/opening.spec.ts` › `из формы авторизации по ссылке` | `unexpected value "http://localhost:3000/en/login?type=email"` | [!2845](https://gitlab.dats.tech/datsteam/mostbet/mostbet_next/-/merge_requests/2845) |
| `mr:e2e 8/16` | `e2e/tests/registration/one-click-hydration.spec.ts` › `Закрытие модальной регистрации после переключения Email → One-click` | `Locator: locator('[data-testid=\'modalBlue/root\']')` | [!3996](https://gitlab.dats.tech/datsteam/mostbet/mostbet_next/-/merge_requests/3996) |
| `mr:e2e 9/16` | `e2e/tests/casino/buy-bonus-mobile.spec.ts` › `для неавторизованного пользователя` | `strict mode violation: locator('[data-testid=\'casino/section/root\']') resolved to 2 elements` (one stays hidden: an unrevealed stream segment); can fail all three attempts of one job | [!4588](https://gitlab.dats.tech/datsteam/mostbet/mostbet_next/-/merge_requests/4588) |
| `mr:e2e 9/16` | `e2e/tests/store/store.spec.ts` › any test | `page.goto: Timeout 30000ms exceeded` with `navigating to "http://localhost:3000/store", waiting until "load"`; the trace shows `https://nullapp.org/lib.js` or `/public/wv.js` without a response, which holds the `load` event | [!4685](https://gitlab.dats.tech/datsteam/mostbet/mostbet_next/-/merge_requests/4685) |
| `mr:e2e 15/16` | `e2e/tests/loyalty/loyalty-navigation.mobile.spec.ts` › `[New loyalty][393px] Горизонтальное меню, переходы и данные Missions/My bonuses` | `Expected value: "hidden"` | [!3692](https://gitlab.dats.tech/datsteam/mostbet/mostbet_next/-/merge_requests/3692) |
| `mr:e2e 16/16` | `e2e/tests/registration/registration-gift-analytics-mobile.spec.ts` › `регистрация: успех и оверлей PW (ready)` | `registration-gift-analytics-scenarios.ts:210` (`registration-onboarding/root` stays visible) or `registration-gift-analytics-pw.ts:141` (`Expected: "function"`); usually fails all three attempts of one job | [!4863](https://gitlab.dats.tech/datsteam/mostbet/mostbet_next/-/merge_requests/4863) |
| `mr:e2e 16/16` | `e2e/tests/store/store-mobile.spec.ts` › `Успешная покупка Free spins`, `Повторная попытка после ошибки запроса покупки`, `Повторная загрузка информации о товаре после ошибки` | `Expected substring: "25"` or `getByTestId('message')` | [!4369](https://gitlab.dats.tech/datsteam/mostbet/mostbet_next/-/merge_requests/4369) |
