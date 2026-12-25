/** Tests the sudoers rules `sudo-window.ts` installs, without root. */
import { afterAll, beforeAll, expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { renderRules } from "./sudo-window";

const UNTIL = new Date("2026-01-02T03:04:05.678Z");

let dir = "";

beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), "sudo-window-test-"));
});

afterAll(async () => {
  await rm(dir, { recursive: true, force: true });
});

test("the window allows every command until a UTC time, and nothing of it stays once closed", () => {
  expect(renderRules(501, UNTIL)).toStartWith("#501 ALL = (ALL) NOTAFTER=20260102030405Z NOPASSWD: ALL\n");
  const closed = renderRules(501);
  expect(closed).not.toContain("NOPASSWD: ALL");
  expect(renderRules(501, UNTIL)).toEndWith(closed);
});

test("sudo accepts both files", async () => {
  for (const rules of [renderRules(501), renderRules(501, UNTIL)]) {
    const file = join(dir, "rules");
    await Bun.write(file, rules);
    expect(Bun.spawnSync(["/usr/sbin/visudo", "-cf", file]).exitCode).toBe(0);
  }
});

test("the permanent route rule covers only host routes through the VPN", () => {
  // visudo does not check the pattern itself, so a broken one would only show as a refused ssh.
  const pattern = new RegExp(renderRules(501).match(/\/sbin\/route (\^.*\$)/)![1]!);
  expect("-n add -host 10.0.0.1 -ifscope utun4 -interface utun4").toMatch(pattern);
  for (const args of [
    "-n add -host 10.0.0.1 -ifscope en0 -interface en0",
    "-n delete -host 10.0.0.1 -ifscope utun4 -interface utun4",
    "-n add -host example.com -ifscope utun4 -interface utun4",
    "-n add -host 10x0x0x1 -ifscope utun4 -interface utun4",
    "-n add -host 10.0.0.1 -ifscope utun4 -interface utun4 -blackhole",
  ]) {
    expect(args).not.toMatch(pattern);
  }
});
