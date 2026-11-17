/**
 * Pi's side of the prompt recall hook. Before a run starts it asks
 * `~/.local/bin/agent-recall` (`bin/agent-recall.ts` in the dotfiles) for
 * Hindsight memories about the user's message and adds them as a hidden
 * message. The same script serves Claude Code, Codex, and OpenCode, so no
 * logic lives here.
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
  pi.on("before_agent_start", async (event, ctx) => {
    if (event.messageType !== "user") return;
    const sessionId = ctx.sessionManager.getSessionId();
    const block = await recall(JSON.stringify({ prompt: event.prompt, cwd: ctx.cwd, session_id: sessionId }));
    if (block) return { message: { customType: "hindsight-memories", content: block, display: false } };
  });
}
