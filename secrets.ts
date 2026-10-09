/**
 * Secret resolver to fetch sensitive tokens from various sources
 */

import { readFile } from "node:fs/promises";

const COMMAND_TIMEOUT_MS = 10000;
const ALLOWED_PATH_PREFIXES = ["/", "./", "~"];

function isValidFilePath(input: string): boolean {
  return ALLOWED_PATH_PREFIXES.some((prefix) => input.startsWith(prefix));
}

function isValidCommand(input: string): boolean {
  const command = input.slice(2, -1).trim();
  const parts = command.split(/\s+/);
  const cmd = parts[0];

  const allowedCommands = [
    "bw",
    "op",
    "pass",
    "gpg",
    "git",
    "aws",
    "az",
    "vault",
  ];

  const isAllowedCmd = allowedCommands.includes(cmd) ||
    !/[;&|`$()]/.test(command);

  return command.length > 0 && isAllowedCmd;
}

export async function resolveSecret(
  input: string,
): Promise<string | undefined> {
  if (!input) return undefined;

  const envVal = process.env[input];
  if (envVal) return envVal;

  if (input.startsWith("$(") && input.endsWith(")")) {
    if (!isValidCommand(input)) {
      console.error(
        `Error resolving secret: Invalid or unsafe command: ${input}`,
      );
      return undefined;
    }

    const command = input.slice(2, -1).trim();
    const parts = command.split(/\s+/);
    const cmd = parts[0];
    const args = parts.slice(1);

    try {
      const proc = Bun.spawn({
        cmd: [cmd, ...args],
        stdout: "pipe",
        stderr: "ignore",
      });
      const timeout = setTimeout(() => proc.kill(), COMMAND_TIMEOUT_MS);
      const stdout = await new Response(proc.stdout).text();
      clearTimeout(timeout);

      if ((await proc.exited) === 0) {
        return stdout.trim();
      }
    } catch (e) {
      console.error(
        `Error resolving secret: ${e instanceof Error ? e.message : String(e)}`,
      );
    }
  }

  if (isValidFilePath(input)) {
    try {
      const content = await readFile(input, "utf-8");
      return content.trim();
    } catch {
      return undefined;
    }
  }

  return undefined;
}
