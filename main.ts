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
import { logger, setupLogger } from "./utils/logger.ts";

async function main() {
  await setupLogger();
  const args = parseArgs(Deno.args, {
    string: ["c", "config", "d", "date"],
    alias: { c: "config", d: "date" },
  });

  const configPath = args.config;
  const dateStr = args.date;
  const config = await loadConfig(configPath);

  await runPipeline(config, dateStr);
  Deno.exit(0);
}

if (import.meta.main) {
  main().catch((err) => {
    logger.error(err);
    Deno.exit(1);
  });
}
