/**
 * Main entry point with CLI support
 *
 * Usage:
 *   bun run main.ts              # Use default config
 *   bun run main.ts -c dev       # Use configs/dev.yaml
 *   bun run main.ts -c custom.yaml  # Use custom.yaml
 *   bun run main.ts -h           # Show help
 */

import { parseArgs } from "node:util";
import { loadConfig } from "./config.ts";
import { runPipeline } from "./pipeline.ts";
import { logger, setupLogger } from "./utils/logger.ts";

async function main() {
  await setupLogger();
  const { values: args } = parseArgs({
    args: process.argv.slice(2),
    options: {
      config: { type: "string", short: "c" },
      date: { type: "string", short: "d" },
      help: { type: "boolean", short: "h" },
    },
  });

  if (args.help) {
    console.log(`
Usage:
  bun run main.ts [options]

Options:
  -c, --config <path>   Use specific config file/name (e.g., dev, custom.yaml)
  -d, --date <date>     Date for the report (YYYY-MM-DD), defaults to today
  -h, --help            Show this help message
    `);
    process.exit(0);
  }

  const configPath = args.config;
  const dateStr = args.date;
  const config = await loadConfig(configPath);

  await runPipeline(config, dateStr);
  process.exit(0);
}

if (import.meta.main) {
  main().catch((err) => {
    logger.error(err);
    process.exit(1);
  });
}
