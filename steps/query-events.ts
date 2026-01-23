/**
 * Step 2: Query events from ActivityWatch API
 */

import type { AWEvent, PipelineContext } from "../types.ts";

async function queryAW(awBaseUrl: string, query: string[], timeperiods: string[]): Promise<AWEvent[][]> {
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

export async function queryEvents(ctx: PipelineContext): Promise<PipelineContext> {
    console.error(`Fetching data for ${ctx.timeperiod}...`);

    let allEvents: AWEvent[] = [];

    for (const suffix of ctx.devices) {
        await new Promise(resolve => setTimeout(resolve, 200));
        const windowBucket = `aw-watcher-window_${suffix}`;
        const afkBucket = `aw-watcher-afk_${suffix}`;

        const query = [
            `window_events = query_bucket("${windowBucket}");`,
            `afk_events = query_bucket("${afkBucket}");`,
            `active_events = filter_period_intersect(window_events, filter_keyvals(afk_events, "status", ["not-afk"]));`,
            `RETURN = active_events;`,
        ];

        try {
            const result = await queryAW(ctx.config.awBaseUrl, query, [ctx.timeperiod]);
            const events = (result[0] || []).map((e: AWEvent) => ({ ...e, device: suffix }));
            allEvents = allEvents.concat(events);
        } catch (e) {
            console.error(`Error querying device ${suffix}:`, e);
        }
    }

    // Sort all events by timestamp
    allEvents.sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());

    return { ...ctx, events: allEvents };
}
