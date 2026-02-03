/**
 * Main entry point with CLI support
 *
 * Usage:
 *   deno run -A main.ts              # Use default config
 *   deno run -A main.ts -c dev       # Use configs/dev.yaml
 *   deno run -A main.ts -c custom.yaml  # Use custom.yaml
 *   deno run -A main.ts -h           # Show help
 */

import { parseArgs } from "@std/cli/parse-args";
import { loadConfig } from "./config.ts";
import { runPipeline } from "./pipeline.ts";
import { logger, setupLogger } from "./utils/logger.ts";

async function main() {
  await setupLogger();
  const args = parseArgs(Deno.args, {
    string: ["c", "config", "d", "date"],
    boolean: ["h", "help"],
    alias: { c: "config", d: "date", h: "help" },
  });

  if (args.help) {
    console.log(`
Usage:
  deno run -A main.ts [options]

Options:
  -c, --config <path>   Use specific config file/name (e.g., dev, custom.yaml)
  -d, --date <date>     Date for the report (YYYY-MM-DD), defaults to today
  -h, --help            Show this help message
    `);
    Deno.exit(0);
  }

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
