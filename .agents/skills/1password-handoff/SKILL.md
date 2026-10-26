---
name: 1password-handoff
description: Use before multi-step work that needs 1Password secrets or managed env/FIFO files; acquire the task's credentials once into a private temporary snapshot, reuse it unattended, and remove it when finished.
---

# 1Password handoff

One acquisition phase before unattended work, then a private, task-owned temporary snapshot. The shared instructions authorize this for secrets the task already needs, not reading unrelated items, sharing secrets with new destinations, or changing 1Password security settings. `$1password` handles CLI access; this skill owns reuse and cleanup, and does not replace an existing task's snapshot or stop its consumers.

## 1. Plan the acquisition

- Before any authorization prompt, collect the `op://` references, managed env/FIFO paths, and variable names the task needs; reuse a source already authorized for this task. Ask for a missing reference or source path, never for the secret value.
- Snapshot only those credentials and application variables: no vault export, no inherited-environment dump, no CLI session tokens, account passwords, or recovery keys to keep `op` unlocked. A user-supplied, vault-scoped service-account token is a task credential (section 2).
- Prefer one `op run` resolving all sources. 1Password policy may still prompt per item: promise no repeated reads during work, not suppression of every initial prompt.
- `lstat` each source before reading; preserve existing files, symlinks, FIFOs, permissions, and producer processes.

## 2. Read references and FIFO files

### Individual secret references

Pass reference-valued environment variables to one `op run` subprocess. `CAPTURE_SCRIPT` is a task-local program prepared beforehand, not a bundled command:

```sh
SERVICE_TOKEN='op://Vault/Service/token' \
DATABASE_PASSWORD='op://Vault/Database/password' \
op run -- python3 "$CAPTURE_SCRIPT"
```

The capture program reads only the selected variable names and writes them straight to the private snapshot. Resolve references inside the subprocess, never via `$(op read ...)` in command arguments. For values that cannot be environment variables, hold `op read` output in memory and write it to a private file without printing.

### Service-account token

Resolve a user-supplied service-account token reference through the existing user-authorized `op run` session under a neutral variable name, then capture it into the snapshot. Never assign an `op://` reference to `OP_SERVICE_ACCOUNT_TOKEN`: `op` parses that variable before resolving references. Keep the token out of command arguments, output, and permanent shell or agent configuration.

### 1Password managed env/FIFO files

For an existing dotenv-format source, including a configured `.env.local` FIFO, use its supported consumer once:

```sh
op run --env-file="$PROJECT_ENV_SOURCE" -- python3 "$CAPTURE_SCRIPT"
```

The capture program allowlists application variables from the env schema or documented runtime requirements. Never `cat`, preview, hash, `cp`, or `source` the FIFO (a read can block, consume the stream, or trigger another prompt), replace it with a regular file, or copy it into a worktree.

References and `--env-file` combine in one call. Check duplicate names first: env files beat inherited variables, and the last `--env-file` beats earlier ones; rename temporary reference variables so the wrong credential is not captured silently.

A FIFO is a transport, not a format. For non-dotenv contents, use the configured consumer or one bounded reader for that known format and write straight to the snapshot; never guess a parser or read repeatedly to discover the format.

Bound the acquisition process and its children so a missing FIFO producer or authorization timeout cannot hang. If initial authorization times out, delete the partial snapshot and ask the user to unlock/approve once before retrying: the snapshot prevents later reads, not initial authorization. Never loop on prompts or disable authentication protections.

## 3. Store only for this task

Write capture/launch code with the native file editor; the snapshot itself is written programmatically so values go from the authorized process straight to private storage, never through a tool call or response.

- `mkdtemp` under the OS temporary directory, unpredictable task-specific name, directory mode `0700`; `umask 077`, exclusive file creation with mode `0600`; reject symlink destinations. Never a repository, Downloads, a synced folder, a shared fixed filename, or Trash.
- JSON for an env snapshot so quotes, dollar signs, backticks, and newlines stay data. Separate private files only when a consumer requires them, with exact paths recorded for cleanup. Never `source` or `eval` the snapshot.
- Record task owner, creation time, selected variable names, and expiry beside the snapshot. Default expiry: eight hours or task completion, whichever is first; shorter credential lifetimes win. Never cache OTPs.
- Validate required values without printing them. Report only success, variable count, permissions, and expiry. The temporary path lives in task state; credential values never enter reports, memory, source, skills, or commits.
- On a mid-acquisition failure, delete partial task-owned secret files immediately; preserve unrelated files and other tasks' caches.

## 4. Work without further prompts

Load the snapshot in the task's launcher, merge only required variables into each child's environment, or read a secret into the driver's memory. Pass file paths, not secret values, on command lines. Builds, tests, servers, API clients, and repeated measurements all use this snapshot instead of another desktop authorization.

For task-owned `op` calls with a captured service-account token, set `OP_SERVICE_ACCOUNT_TOKEN` only in those child processes; before unattended work, make one bounded read-only call proving access to the required vault and item. Other vaults keep using the user's normal account. Successful reads do not authorize writes.

Before each reuse, check ownership, permissions, file type, snapshot expiry, and credential expiry. Refuse expired snapshots; refresh only the required credentials when authorized. A 401/403 justifies neither dumping more secrets nor reauthorizing every run.

`op run` masks stdout/stderr; a cached launcher keeps that: redact secret values before forwarding logs, or capture logs in private files and inspect a sanitized projection. Never run `printenv`, enable shell tracing, or log authorization/cookie headers. Add generated credential files and browser profiles to the cleanup inventory.

Reuse is local to the authorized task; other tasks' processes and snapshots stay untouched. On interruption, keep only path, owner, expiry, and pending cleanup in task state and validate them on resume.

## 5. Delete and verify

Cleanup is part of completion: a `finally`/exit handler for failures and cancellations plus an explicit final cleanup. Stop or await task-owned consumers, then `rm -- "$secret_file"` for each exact recorded file and `rmdir -- "$secret_dir"` for the empty directory. This is the explicit exception to the shared trash convention: these credentials must not remain in Trash. Never recursive or wildcard deletion, `rm -rf`, or a broad `/tmp` sweep; confirm each path lies in this task's directory, and inspect unexpected contents instead of deleting more broadly.

Verify every recorded path is absent before reporting cleanup. Delete an expired snapshot on discovery even mid-task: expiry metadata only prevents reuse. After a crash or forced termination, run recorded cleanup on resume rather than assuming the exit handler ran. `rm` is not secure erasure; do not claim it.

Completion means one bounded acquisition, snapshot reuse, and verified deletion. If cleanup is blocked, state the exact remaining private path and reason without exposing contents.
