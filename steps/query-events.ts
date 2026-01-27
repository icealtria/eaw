/**
 * Step 2: Query events from ActivityWatch API
 */

import type { AWEvent, PipelineContext } from "../types.ts";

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
  console.error(`Fetching data for ${ctx.timeperiod}...`);

  const results = await Promise.all(
    ctx.devices.map(async (suffix) => {
      const windowBucket = `aw-watcher-window_${suffix}`;
      const afkBucket = `aw-watcher-afk_${suffix}`;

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
        console.error(`Error querying device ${suffix}:`, e);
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
