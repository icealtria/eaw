/**
 * Secret resolver to fetch sensitive tokens from various sources
 */

export async function resolveSecret(input: string): Promise<string | undefined> {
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
            const process = new Deno.Command(cmd, {
                args: args,
                stdout: "piped",
                stderr: "null",
            });
            const { stdout, success } = await process.output();
            if (success) {
                return new TextDecoder().decode(stdout).trim();
            }
        } catch (e) {
            console.error(`Failed to execute secret command: ${command}`, e);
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
