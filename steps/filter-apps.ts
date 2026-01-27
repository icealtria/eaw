/**
 * Step 3: Filter out excluded applications
 */

import type { PipelineContext } from "../types.ts";
import { logger } from "../utils/logger.ts";

export function filterApps(ctx: PipelineContext): PipelineContext {
  const { enabled, excludedApps } = ctx.config.steps.filterApps;

  if (!enabled) {
    return ctx;
  }

  logger.info("Filtering apps...");

  const filtered = ctx.events.filter((e) => !excludedApps.includes(e.data.app));

  logger.info(
    `Filtered apps: ${ctx.events.length} -> ${filtered.length} events`,
  );

  return { ...ctx, events: filtered };
}
