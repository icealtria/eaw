/**
 * Step 4: Clean event titles based on configurable rules
 */

import type { AWEvent, PipelineContext, TitleCleanRule } from "../types.ts";
import { logger } from "../utils/logger.ts";

function cleanTitle(
  title: string,
  app: string,
  rules: TitleCleanRule[],
): string {
  let result = title;

  for (const rule of rules) {
    // If rule is app-specific, skip if app doesn't match
    if (rule.app && rule.app !== app) {
      continue;
    }

    try {
      const regex = new RegExp(rule.pattern, "g");
      result = result.replace(regex, rule.replace);
    } catch (e) {
      logger.error(`Invalid regex pattern: ${rule.pattern} (${e})`);
    }
  }

  return result.trim();
}

export function cleanTitles(ctx: PipelineContext): PipelineContext {
  const { enabled, rules } = ctx.config.steps.cleanTitles;

  if (!enabled) {
    return ctx;
  }

  logger.info("Cleaning titles...");

  const cleaned: AWEvent[] = ctx.events.map((event) => ({
    ...event,
    data: {
      ...event.data,
      title: cleanTitle(event.data.title, event.data.app, rules) ||
        event.data.app,
    },
  }));

  return { ...ctx, events: cleaned };
}
