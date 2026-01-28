/**
 * Step 6: Filter noise (short duration events)
 */

import type { AWEvent, PipelineContext } from "../types.ts";
import { logger } from "../utils/logger.ts";

const DEFAULT_MIN_DURATION_SECONDS = 30;
const DEFAULT_MAX_TITLE_LENGTH = 150;

export function filterNoise(ctx: PipelineContext): PipelineContext {
  const { enabled, minDurationSeconds = DEFAULT_MIN_DURATION_SECONDS } =
    ctx.config.steps.filterNoise;

  if (!enabled) {
    return ctx;
  }

  logger.info("Filtering noise...");

  const filtered: AWEvent[] = [];

  for (const event of ctx.events) {
    const last = filtered[filtered.length - 1];

    if (event.duration < minDurationSeconds) {
      if (last) {
        const mergedEvent: AWEvent = {
          ...last,
          duration: last.duration + event.duration,
        };
        filtered[filtered.length - 1] = mergedEvent;
      } else {
        filtered.push({ ...event, data: { ...event.data } });
      }
    } else {
      if (last && last.data.app === event.data.app) {
        const shouldMergeTitle = !last.data.title.includes(event.data.title) &&
          last.data.title.length < DEFAULT_MAX_TITLE_LENGTH;
        const newTitle = shouldMergeTitle
          ? `${last.data.title} | ${event.data.title}`
          : last.data.title;
        const mergedEvent: AWEvent = {
          ...last,
          duration: last.duration + event.duration,
          data: { ...last.data, title: newTitle },
        };
        filtered[filtered.length - 1] = mergedEvent;
      } else {
        filtered.push({ ...event, data: { ...event.data } });
      }
    }
  }

  logger.info(
    `Filtered noise: ${ctx.events.length} -> ${filtered.length} events`,
  );

  return { ...ctx, events: filtered };
}
