/**
 * Keeps the 1Password service account tokens that `.local/bin/op-agent` uses in
 * the login keychain.
 *
 * Usage: `bun op-tokens.ts save | save-missing | delete`.
 */
import { $ } from "bun";
import { ok, runMain } from "./lib/log";
import { hasToken, KEYCHAIN, keychainService, TOKEN_REFERENCES } from "./lib/op-tokens";

/** Shape of a service account token; it also keeps the value safe inside a `security -i` command line. */
const TOKEN_PATTERN = /^ops_[A-Za-z0-9_=-]+$/;

/**
 * Reads one token through the 1Password app and stores it.
 *
 * @param vault - Vault the token reads.
 * @param reference - `op://` reference of the token.
 */
async function save(vault: string, reference: string): Promise<void> {
  // Without these op signs in through the app; a token in the environment could be the revoked one this run replaces.
  const { OP_SERVICE_ACCOUNT_TOKEN: _token, OP_CONNECT_HOST: _host, OP_CONNECT_TOKEN: _connect, ...env } = Bun.env;
  const read = await $`op read --no-newline ${reference}`.env(env).quiet().nothrow();
  if (read.exitCode !== 0) throw new Error(`${vault}: op could not read the token: ${read.stderr.toString().trim()}`);
  const token = read.stdout.toString();
  if (!TOKEN_PATTERN.test(token)) throw new Error(`${vault}: ${reference} is not a service account token`);

  // security -i takes the command on stdin, which keeps the token out of the process list.
  const service = keychainService(vault);
  const command = `add-generic-password -U -a "${Bun.env.USER}" -s "${service}" -w "${token}" "${KEYCHAIN}"\n`;
  await $`/usr/bin/security -i < ${Buffer.from(command)}`.quiet().nothrow();
  const stored = await $`/usr/bin/security find-generic-password -a ${Bun.env.USER} -s ${service} -w ${KEYCHAIN}`.quiet().nothrow();
  if (stored.stdout.toString().trim() !== token) throw new Error(`${vault}: the keychain did not store the token`);
  ok("Saved to the login keychain", vault);
}

/** Saves or deletes the tokens, as the first argument says. */
async function main(): Promise<void> {
  const action = Bun.argv[2];
  if (action !== "save" && action !== "save-missing" && action !== "delete") {
    throw new Error("usage: bun op-tokens.ts save | save-missing | delete");
  }
  for (const [vault, reference] of Object.entries(TOKEN_REFERENCES)) {
    const present = await hasToken(vault);
    if (action === "delete") {
      if (present) await $`/usr/bin/security delete-generic-password -a ${Bun.env.USER} -s ${keychainService(vault)} ${KEYCHAIN}`.quiet();
      ok(present ? "Deleted from the login keychain" : "Not in the login keychain", vault);
    } else if (action === "save-missing" && present) {
      ok("Already in the login keychain", vault);
    } else {
      await save(vault, reference);
    }
  }
}

if (import.meta.main) await runMain(main);
