/**
 * Opens and closes passwordless sudo, so agents working unattended do not stop
 * at a Touch ID prompt.
 *
 * `on` allows every command for 12 hours; sudo itself stops honoring the rule
 * after that. `off` ends the window early. The commands in `ALWAYS` need no
 * password in either state.
 *
 * Usage: `bun sudo-window.ts on | off`.
 */
import { $ } from "bun";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ok, runMain } from "./lib/log";

/** The last matching sudoers rule wins and files load in name order, hence the prefix. */
const RULES_FILE = "/etc/sudoers.d/zz-dotfiles-agents";

/** How long `on` keeps the window open. */
const WINDOW_MS = 12 * 60 * 60 * 1000;

/** Recurring harmless commands: the VPN host route `~/.ssh/sitespeed-proxy` adds, and a DNS cache flush. */
const ALWAYS = [
  String.raw`/sbin/route ^-n add -host [0-9]+\.[0-9]+\.[0-9]+\.[0-9]+ -ifscope utun[0-9]+ -interface utun[0-9]+$`,
  "/usr/bin/dscacheutil -flushcache",
  "/usr/bin/killall -HUP mDNSResponder",
];

/**
 * Renders the sudoers file.
 *
 * @param uid - User the rules apply to.
 * @param until - When the window for every command closes; omitted when it is closed.
 */
export function renderRules(uid: number, until?: Date): string {
  const rules = ALWAYS.map((command) => `#${uid} ALL = (root) NOPASSWD: ${command}`);
  if (until) {
    const notAfter = until.toISOString().replace(/\.\d+|[-:T]/g, "");
    rules.unshift(`#${uid} ALL = (ALL) NOTAFTER=${notAfter} NOPASSWD: ALL`);
  }
  return `${rules.join("\n")}\n`;
}

/** Installs the rules for the state the first argument names. */
async function main(): Promise<void> {
  const state = Bun.argv[2];
  if (state !== "on" && state !== "off") throw new Error("usage: bun sudo-window.ts on | off");

  // An open window would let any process extend itself; -k and -v ask the user every time.
  if (state === "on") await $`sudo -k && sudo -v`;
  const until = state === "on" ? new Date(Date.now() + WINDOW_MS) : undefined;

  const dir = await mkdtemp(join(tmpdir(), "sudo-window-"));
  try {
    const file = join(dir, "rules");
    await Bun.write(file, renderRules(process.getuid!(), until));
    await $`visudo -cf ${file}`.quiet();
    await $`sudo install -o root -g wheel -m 0440 ${file} ${RULES_FILE}`;
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
  ok(until ? `The sudo window is open until ${until.toLocaleString()}` : "The sudo window is closed");
}

if (import.meta.main) await runMain(main);
