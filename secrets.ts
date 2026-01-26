/**
 * Secret resolver to fetch sensitive tokens from various sources
 */

export async function resolveSecret(
  input: string,
): Promise<string | undefined> {
  if (!input) return undefined;

  // 1. Try as environment variable (Current behavior)
  const envVal = Deno.env.get(input);
  if (envVal) return envVal;

  // 2. Try as Command Substitution: $(command)
  if (input.startsWith("$(") && input.endsWith(")")) {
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
          } catch (_) { /* ignore */ }
          reject(new Error(`Secret command timed out after 10s: ${command}`));
        }, 10000);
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

  // 3. Try as local file path
  if (input.startsWith("/") || input.startsWith("./")) {
    try {
      const content = await Deno.readTextFile(input);
      return content.trim();
    } catch {
      // Not a file, ignore
    }
  }

  return undefined;
}
