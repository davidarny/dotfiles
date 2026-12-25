/** The 1Password service account tokens in the login keychain, shared by `op-tokens.ts` and `doctor.ts`. */
import { $ } from "bun";
import { join } from "node:path";
import { HOME } from "./paths";

/** The keychain that holds the tokens; the default one can differ from it. */
export const KEYCHAIN = join(HOME, "Library/Keychains/login.keychain-db");

/** Where each vault's token is stored. A service account's vaults are fixed, so every vault has its own. */
export const TOKEN_REFERENCES: Record<string, string> = {
  Agents: "op://Personal/45zpsy4fzmbsuzk53bvqc4a7ky/credential",
  "Dats.Team": "op://Dats.Team/tbe3x4eaohwazuhb57nykoedza/credential",
};

/**
 * Name of the keychain entry, as `.local/bin/op-agent` looks it up.
 *
 * @param vault - Vault the token reads.
 */
export function keychainService(vault: string): string {
  return `op-service-account:${vault}`;
}

/** Exit status of `security` for an entry that does not exist (errSecItemNotFound). */
const NOT_FOUND = 44;

/**
 * Whether the login keychain holds the vault's token; does not read the token.
 *
 * @param vault - Vault the token reads.
 */
export async function hasToken(vault: string): Promise<boolean> {
  const found = await $`/usr/bin/security find-generic-password -a ${Bun.env.USER} -s ${keychainService(vault)} ${KEYCHAIN}`
    .quiet()
    .nothrow();
  if (found.exitCode !== 0 && found.exitCode !== NOT_FOUND) {
    throw new Error(`${vault}: cannot read the login keychain: ${found.stderr.toString().trim()}`);
  }
  return found.exitCode === 0;
}
