/**
 * Step 3: Filter out excluded applications
 */

import type { PipelineContext } from "../types.ts";

export function filterApps(ctx: PipelineContext): PipelineContext {
    const { enabled, excludedApps } = ctx.config.steps.filterApps;

    if (!enabled) {
        return ctx;
    }

    const filtered = ctx.events.filter(e => !excludedApps.includes(e.data.app));

    console.error(`Filtered apps: ${ctx.events.length} -> ${filtered.length} events`);

    return { ...ctx, events: filtered };
}
