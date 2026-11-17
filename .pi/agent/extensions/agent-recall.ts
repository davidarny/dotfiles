/**
 * Pi's side of the prompt recall hook. When the user sends a message it asks
 * `~/.local/bin/agent-recall` (`bin/agent-recall.ts` in the dotfiles) for
 * Hindsight memories about it and appends them to the message. The same script
 * serves Claude Code, Codex, and OpenCode, so no logic lives here.
 *
 * It listens to `input`, which fires for every message, including one sent
 * while the agent is working; `before_agent_start` fires only when a run
 * starts.
 */
import { spawn } from "node:child_process";
import { homedir } from "node:os";
import { join } from "node:path";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

/** The hook entry shared by every agent. */
const HOOK = join(homedir(), ".local/bin/agent-recall");

/** Kills a hook that hangs; the script's own request timeout is shorter. */
const TIMEOUT_MS = 10_000;

/**
 * Runs the hook with a prompt hook's JSON on stdin.
 *
 * @param input - JSON with `prompt`, `cwd`, and `session_id`.
 * @returns The memory block, or an empty string when there is none or the hook failed.
 */
function recall(input: string): Promise<string> {
  return new Promise((resolve) => {
    const child = spawn(HOOK, { stdio: ["pipe", "pipe", "ignore"], timeout: TIMEOUT_MS });
    let output = "";
    child.stdout.on("data", (chunk) => (output += chunk));
    child.on("error", () => resolve(""));
    child.on("close", () => resolve(output.trim()));
    child.stdin.on("error", () => {});
    child.stdin.end(input);
  });
}

export default function (pi: ExtensionAPI): void {
  pi.on("input", async (event, ctx) => {
    // A message another extension injected is not the user's.
    if (event.source === "extension") return { action: "continue" };
    const sessionId = ctx.sessionManager.getSessionId();
    const block = await recall(JSON.stringify({ prompt: event.text, cwd: ctx.cwd, session_id: sessionId }));
    return block ? { action: "transform", text: `${event.text}\n\n${block}` } : { action: "continue" };
  });
}
