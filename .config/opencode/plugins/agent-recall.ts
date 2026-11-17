/**
 * OpenCode's side of the prompt recall hook. When a prompt is admitted it asks
 * `~/.local/bin/agent-recall` (`bin/agent-recall.ts` in the dotfiles) for
 * Hindsight memories about the message and appends them to it. The same script
 * serves Claude Code, Codex, and Pi, so no logic lives here.
 */
import { spawn } from "node:child_process";
import { homedir } from "node:os";
import { join } from "node:path";
import { Plugin } from "@opencode/plugin";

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

export default Plugin.define({
  id: "dotfiles.agent-recall",
  async setup(ctx) {
    await ctx.session.hook("prompt", async (event) => {
      const input = { prompt: event.prompt.text, cwd: ctx.location.directory, session_id: event.sessionID };
      const block = await recall(JSON.stringify(input));
      if (block) event.prompt.text += `\n\n${block}`;
    });
  },
});
