import { readFile, writeFile } from "node:fs/promises";

const ENV_FILE = ".env";

/**
 * Proton invalidates the refresh token after each use and issues a new one.
 * Since this script runs unattended once a day, the rotated token must be
 * written back to .env or every subsequent run fails with "Invalid refresh token".
 */
export async function persistRefreshToken(refreshToken: string): Promise<void> {
  const content = await readFile(ENV_FILE, "utf-8");
  const line = `REFRESH_TOKEN=${refreshToken}`;
  const updated = /^REFRESH_TOKEN\s*=.*$/m.test(content)
    ? content.replace(/^REFRESH_TOKEN\s*=.*$/m, line)
    : `${content.trimEnd()}\n${line}\n`;
  await writeFile(ENV_FILE, updated, "utf-8");
}
