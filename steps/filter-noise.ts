/**
 * Step 6: Filter noise (short duration events)
 */

import type { AWEvent, PipelineContext } from "../types.ts";

export function filterNoise(ctx: PipelineContext): PipelineContext {
    const { enabled, minDurationSeconds } = ctx.config.steps.filterNoise;

    if (!enabled) {
        return ctx;
    }

    const filtered: AWEvent[] = [];

    for (const event of ctx.events) {
        const last = filtered[filtered.length - 1];

        if (event.duration < minDurationSeconds) {
            // Short event - absorb into previous event
            if (last) {
                last.duration += event.duration;
            } else {
                // First event, keep it even if short
                filtered.push({ ...event, data: { ...event.data } });
            }
        } else {
            // Long enough event
            // Check if we're returning to the same app after absorbed noise
            if (last && last.data.app === event.data.app) {
                last.duration += event.duration;
                if (!last.data.title.includes(event.data.title) && last.data.title.length < 150) {
                    last.data.title += ` | ${event.data.title}`;
                }
            } else {
                filtered.push({ ...event, data: { ...event.data } });
            }
        }
    }

    console.error(`Filtered noise: ${ctx.events.length} -> ${filtered.length} events`);

    return { ...ctx, events: filtered };
}
