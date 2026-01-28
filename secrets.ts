/**
 * Secret resolver to fetch sensitive tokens from various sources
 */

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

  const envVal = Deno.env.get(input);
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
      const commandObj = new Deno.Command(cmd, {
        args: args,
        stdout: "piped",
        stderr: "null",
      });

      const process = commandObj.spawn();
      const timeoutPromise = new Promise<null>((_, reject) => {
        setTimeout(() => {
          try {
            process.kill();
          } catch (_) {
            // ignore
          }
          reject(
            new Error(
              `Secret command timed out after ${COMMAND_TIMEOUT_MS}ms: ${command}`,
            ),
          );
        }, COMMAND_TIMEOUT_MS);
      });

      const result = await Promise.race([
        process.output(),
        timeoutPromise,
      ]);

      if (result && result.success) {
        return new TextDecoder().decode(result.stdout).trim();
      }
    } catch (e) {
      console.error(
        `Error resolving secret: ${e instanceof Error ? e.message : String(e)}`,
      );
    }
  }

  if (isValidFilePath(input)) {
    try {
      const content = await Deno.readTextFile(input);
      return content.trim();
    } catch {
      return undefined;
    }
  }

  return undefined;
}
