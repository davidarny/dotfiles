---
name: sudo-handoff
description: Prepare local macOS sudo work before an unattended task when Touch ID could interrupt privileged commands. Batch root steps and verify access in the agent's execution context.
---

# Sudo handoff

Prepare the exact local privileged work while the user is available. A sudo ticket belongs to its execution context and may expire during a long task; a successful check in the user's Terminal does not authorize a separate agent shell. This skill covers local macOS sudo. Use the host's own access procedure for remote machines.

## Prepare and prove the privileged phase

1. List the exact commands that need root and their expected effects. Prepare inputs, diffs, and validation without sudo. Move known privileged steps before long waits when the task allows it.
2. In the execution context that will run those commands, try `sudo -n -v` once. If it fails, use a task-owned persistent PTY that can show the user's Touch ID prompt. Run one bounded `sudo -v` there while the user is present. End the attempt if the user does not approve; never leave a prompt waiting in the background or retry it in a loop.
3. Run direct privileged commands as `sudo -n <command>` in that same PTY. If a tool invokes sudo internally, run the real tool there and verify its result. A different terminal or a new headless tool call may need separate authentication; the timestamp check alone does not prove the tool will work.
4. Release the user when all planned privileged steps and their checks have finished. Continue the remaining work without sudo. For an unexpected later direct step, try `sudo -n <command>` once. If a nested sudo call cannot be made noninteractive, do not launch it unattended. Finish independent work and report the exact blocked command in one handoff.

If a known privileged step cannot run before the user leaves, keep that step pending and name the exact dependency. A recurring prompt-free privilege route requires a separate, explicit machine-policy decision; general task authorization does not install one. Keep the machine's sudoers, PAM, and timestamp settings intact, and do not pass a password through `sudo -S`.
