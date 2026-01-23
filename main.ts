/**
 * Main entry point with CLI support
 *
 * Usage:
 *   deno run -A main.ts              # Use default config
 *   deno run -A main.ts -c dev       # Use configs/dev.yaml
 *   deno run -A main.ts -c custom.yaml  # Use custom.yaml
 */

import { parseArgs } from "@std/cli/parse-args";
import { loadConfig } from "./config.ts";
import { runPipeline } from "./pipeline.ts";

async function main() {
    const args = parseArgs(Deno.args, {
        string: ["c", "config"],
        alias: { c: "config" },
    });

    const configPath = args.config || args.c;
    const config = await loadConfig(configPath);

    await runPipeline(config);
}

if (import.meta.main) {
    main().catch(console.error);
}
