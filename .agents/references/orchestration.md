# Orchestration on one machine

Rules for dispatching several chats or agents on one machine; as mandatory as `AGENTS.md`.

- Before dispatching, establish one root resource coordinator and a shared queue. Budget concurrent dependency installs, background indexers, builds, test runners, browsers, and containers against measured aggregate CPU, RAM, disk, and port capacity; separate worktrees do not isolate these resources.
- Only the root coordinator issues grants. Concurrent grants are fine when their combined CPU/RAM budgets fit measured capacity and their port reservations do not conflict. Before reissuing an exclusive resource or port, verify the previous owner's processes exited; independent grants need not wait. Track remote benchmark reservations separately and preserve pre-existing resources.
- Playwright installs on a shared machine set `PLAYWRIGHT_SKIP_BROWSER_GC=1` to keep pre-existing browser caches.
- Start task conversations at a stable project root. Include the project's cleanup procedure in each task brief. At the end of each round remove the task-owned clean worktree and keep the branch for later work. If the host requires the original workspace to resume, verify the branch and restore its missing checkout at that path with `git worktree add <path> <branch>`. The coordinator checks for leftover worktrees, processes, containers and database schemas after each round.
- When the user requests orchestration, the parent keeps responsibility for priorities, grants, dependencies, blockers, and verified outcomes until every delegated task finishes or hits a concrete external blocker. Creating chats is only dispatch: keep monitoring and advancing their work, with a persistent follow-up when needed.
