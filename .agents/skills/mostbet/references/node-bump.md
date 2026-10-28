# Node version bumps across Dats.Team repositories

Playbook for a Node security bump across the frontend repositories. Target versions come from the advisory; current pins come from each repository's `.nvmrc`, `engines`, Dockerfiles and deploy CI.

## Order

Deploy MR first (build images, CI Node), then the application MRs. Until it merges, MR pipelines of repositories with a strict engine pin (`mostbet-core`, `frontend-docs`) fail with `EBADENGINE`.

## Gates

- `engine-strict=true` with an exact `engines.node` pin (`mostbet-core`, `npm-vulnerability-check`, `mostbet-ds-figma-plugin`) mirrors the pin into `package-lock.json`. Regenerate the lock under the new Node with `npm install --package-lock-only --no-engine-strict`; `npm ci` then works, and the lock diff is only the engines lines.
- Repositories outside the workspace (`frontend-docs`, `npm-vulnerability-check`, the Figma plugin, `performance-scripts`) are cloned as siblings `<name>-<KEY>` with `--depth 50`. The implied single-branch refspec breaks `@{u}` after `push -u` until `git config --add remote.origin.fetch '+refs/heads/<KEY>:refs/remotes/origin/<KEY>'` and a fetch.
- `performance-scripts` pre-push runs `bun run test:coverage`; `tests/grafana-resources.test.ts` needs `out/results.json` from `bun run collect` (Grafana and Superset credentials). Without them, publish the branch through the GitLab commits API.
- OSV scanner image: `registry.dats.services/proxy-ghcrio/google/osv-scanner`, as cicd 8.4.4 uses; the `harbor.dats.tech/ghcr-proxy` path no longer resolves. cicd 8.4.4 `OSV_NOTIFY_IMAGE` pins its own Node and is overridable per project.
- Sitespeed images bundle their own Node: check with `docker run --rm --entrypoint node sitespeedio/sitespeed.io:<version> --version`.
- `datsteam/greenback/payment-widget/frontend/widget-next` is on the DTF repository list but answers 404 to this account; its deploy pins the build image Node separately.

## Verify

`node --version` in the built image or job proves the patched runtime. Bundled component versions such as `process.versions.brotli` stay the same across patch releases.
