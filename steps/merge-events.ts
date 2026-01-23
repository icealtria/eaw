/**
 * Step 5: Merge consecutive events from the same app
 */

import type { AWEvent, PipelineContext } from "../types.ts";

export function mergeEvents(ctx: PipelineContext): PipelineContext {
    const { enabled, maxTitleLength } = ctx.config.steps.mergeEvents;

    if (!enabled) {
        return ctx;
    }

    const merged: AWEvent[] = [];

    for (const event of ctx.events) {
        const last = merged[merged.length - 1];

        if (last && last.data.app === event.data.app) {
            // Merge with previous event
            last.duration += event.duration;

            // Append title if not duplicate and within length limit
            if (!last.data.title.includes(event.data.title) && last.data.title.length < maxTitleLength) {
                last.data.title += ` | ${event.data.title}`;
            }
        } else {
            // Start new event
            merged.push({
                ...event,
                data: { ...event.data },
            });
        }
    }

    console.error(`Merged events: ${ctx.events.length} -> ${merged.length}`);

    return { ...ctx, events: merged };
}
