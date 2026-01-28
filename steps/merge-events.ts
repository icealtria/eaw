/**
 * Step 5: Merge consecutive events from the same app
 */

import type { AWEvent, PipelineContext } from "../types.ts";
import { logger } from "../utils/logger.ts";

const DEFAULT_MAX_TITLE_LENGTH = 150;

export function mergeEvents(ctx: PipelineContext): PipelineContext {
  const { enabled, maxTitleLength = DEFAULT_MAX_TITLE_LENGTH } =
    ctx.config.steps.mergeEvents;

  if (!enabled) {
    return ctx;
  }

  logger.info("Merging events...");

  const merged: AWEvent[] = [];

  for (const event of ctx.events) {
    const last = merged[merged.length - 1];

    if (last && last.data.app === event.data.app) {
      const shouldMergeTitle = !last.data.title.includes(event.data.title) &&
        last.data.title.length < maxTitleLength;
      const newTitle = shouldMergeTitle
        ? `${last.data.title} | ${event.data.title}`
        : last.data.title;
      const mergedEvent: AWEvent = {
        ...last,
        duration: last.duration + event.duration,
        data: { ...last.data, title: newTitle },
      };
      merged[merged.length - 1] = mergedEvent;
    } else {
      merged.push({
        ...event,
        data: { ...event.data },
      });
    }
  }

  logger.info(`Merged events: ${ctx.events.length} -> ${merged.length}`);

  return { ...ctx, events: merged };
}
