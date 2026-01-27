/**
 * Step 2: Query events from ActivityWatch API
 */

import type { AWEvent, PipelineContext } from "../types.ts";
import { AW_WATCHER_AFK_PREFIX, AW_WATCHER_WINDOW_PREFIX } from "../config.ts";
import { logger } from "../utils/logger.ts";

async function queryAW(
  awBaseUrl: string,
  query: string[],
  timeperiods: string[],
): Promise<AWEvent[][]> {
  const response = await fetch(`${awBaseUrl}/query`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query, timeperiods }),
  });
  if (!response.ok) {
    throw new Error(`Failed to query ActivityWatch: ${response.statusText}`);
  }
  return await response.json();
}

export async function queryEvents(
  ctx: PipelineContext,
): Promise<PipelineContext> {
  logger.info(`Fetching data for ${ctx.timeperiod}...`);

  const results = await Promise.all(
    ctx.devices.map(async (suffix) => {
      const windowBucket = `${AW_WATCHER_WINDOW_PREFIX}${suffix}`;
      const afkBucket = `${AW_WATCHER_AFK_PREFIX}${suffix}`;

      const query = [
        `window_events = query_bucket("${windowBucket}");`,
        `afk_events = query_bucket("${afkBucket}");`,
        `active_events = filter_period_intersect(window_events, filter_keyvals(afk_events, "status", ["not-afk"]));`,
        `RETURN = active_events;`,
      ];

      try {
        const result = await queryAW(ctx.config.awBaseUrl, query, [
          ctx.timeperiod,
        ]);
        return (result[0] || []).map((e: AWEvent) => ({
          ...e,
          device: suffix,
        }));
      } catch (e) {
        logger.error(`Error querying device ${suffix}: ${e}`);
        return [];
      }
    }),
  );

  const allEvents: AWEvent[] = results.flat();

  // Sort all events by timestamp
  allEvents.sort((a, b) =>
    new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
  );

  return { ...ctx, events: allEvents };
}
