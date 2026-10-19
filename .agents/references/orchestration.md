# Orchestration on one machine

Rules for dispatching several chats or agents on one machine. `AGENTS.md` points here; they are as mandatory as `AGENTS.md` itself.

- Before dispatching, establish one root resource coordinator and a shared queue. Budget concurrent dependency installs, background indexers, builds, test runners, browsers, and containers against measured aggregate CPU, RAM, disk, and port capacity; separate worktrees do not isolate these resources.
- The root coordinator alone issues grants. Concurrent grants are fine when their combined CPU/RAM budgets fit measured available capacity and their port reservations do not conflict. Before reissuing the same exclusive resource or port reservation, verify the previous owner's processes have exited; independent grants need not wait for unrelated owners. Track remote benchmark reservations separately and preserve pre-existing resources.
- For Playwright installs on a shared machine, set `PLAYWRIGHT_SKIP_BROWSER_GC=1` to preserve pre-existing browser caches.
- When the user requests orchestration, the parent keeps responsibility for priorities, resource grants, dependencies, blockers, and verified outcomes until every delegated task finishes or reaches a concrete external blocker. Creating chats is only dispatch; continue monitoring and advancing their work, with a persistent follow-up when needed.
