/**
 * Tells the terminal when Pi has finished and waits for input: Ghostty then
 * marks the tab and shows a desktop notification. Claude Code, Codex, and
 * OpenCode do this themselves; this is Pi's equivalent, after the `notify.ts`
 * example in Pi's repository.
 */
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

/** OSC 777, the desktop notification sequence Ghostty understands. */
const NOTIFICATION = "\x1b]777;notify;Pi;Ready for input\x07";

/**
 * Wraps an escape sequence so that tmux hands it to the outer terminal, which
 * it does with `allow-passthrough on`.
 *
 * @param sequence - Sequence meant for the terminal.
 * @returns The sequence, wrapped when Pi runs inside tmux.
 */
function throughTmux(sequence: string): string {
  return process.env.TMUX ? `\x1bPtmux;${sequence.replaceAll("\x1b", "\x1b\x1b")}\x1b\\` : sequence;
}

export default function (pi: ExtensionAPI): void {
  // agent_end fires after each low-level run, which Pi may still retry or
  // continue; agent_settled fires once the whole run is over.
  pi.on("agent_settled", async (event, ctx) => {
    // Print and RPC modes write their result to stdout, so only the terminal
    // UI gets the sequence. A run the user stopped has their attention already.
    if (ctx.mode !== "tui" || event.aborted) return;
    process.stdout.write(throughTmux(NOTIFICATION));
  });
}
