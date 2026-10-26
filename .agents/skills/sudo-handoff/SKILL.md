---
name: sudo-handoff
description: Use before an unattended task whose local macOS steps need sudo and Touch ID could interrupt them; batch the root steps and prove access in the agent's own execution context.
---

# Sudo handoff

A sudo ticket belongs to its execution context and may expire during a long task; a check in the user's Terminal does not authorize a separate agent shell. Local macOS only; remote machines use the host's own access procedure.

1. List the exact root commands and their expected effects. Prepare inputs, diffs, and validation without sudo; move known privileged steps ahead of long waits when the task allows.
2. In the execution context that will run them, try `sudo -n -v` once. If it fails, run one bounded `sudo -v` in a task-owned persistent PTY that can show the Touch ID prompt while the user is present. End the attempt if the user does not approve; never leave a prompt waiting in the background or retry in a loop.
3. Run direct privileged commands as `sudo -n <command>` in that same PTY. If a tool invokes sudo internally, run the real tool there and verify its result: another terminal or a new headless tool call may need separate authentication, and the timestamp check alone proves nothing about the tool.
4. Release the user once all planned privileged steps and checks are done, and continue without sudo. For an unexpected later direct step, try `sudo -n <command>` once. A nested sudo call that cannot be made noninteractive does not run unattended: finish independent work and report the exact blocked command in one handoff.

If a known privileged step cannot run before the user leaves, keep it pending and name the exact dependency. A recurring prompt-free privilege route needs a separate, explicit machine-policy decision; task authorization does not install one. Keep sudoers, PAM, and timestamp settings intact; never pass a password through `sudo -S`.
