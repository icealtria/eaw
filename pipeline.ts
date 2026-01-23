/**
 * Pipeline runner - orchestrates all steps
 */

import type { PipelineConfig, PipelineContext } from "./types.ts";
import { fetchBuckets } from "./steps/fetch-buckets.ts";
import { queryEvents } from "./steps/query-events.ts";
import { filterApps } from "./steps/filter-apps.ts";
import { cleanTitles } from "./steps/clean-titles.ts";
import { mergeEvents } from "./steps/merge-events.ts";
import { filterNoise } from "./steps/filter-noise.ts";
import { generateOutput } from "./steps/output.ts";

function calculateTimeperiod(dayStartHour: number): { timeperiod: string; startOfReport: Date } {
    const now = new Date();
    const startOfReport = new Date(now);

    if (now.getHours() < dayStartHour) {
        startOfReport.setDate(startOfReport.getDate() - 1);
    }
    startOfReport.setHours(dayStartHour, 0, 0, 0);

    const start = startOfReport.toISOString();
    const end = now.toISOString();
    const timeperiod = `${start}/${end}`;

    return { timeperiod, startOfReport };
}

export async function runPipeline(config: PipelineConfig): Promise<void> {
    const { timeperiod, startOfReport } = calculateTimeperiod(config.dayStartHour);

    // Initialize context
    let ctx: PipelineContext = {
        config,
        devices: [],
        timeperiod,
        startOfReport,
        events: [],
    };

    // Run pipeline steps
    ctx = await fetchBuckets(ctx);
    ctx = await queryEvents(ctx);

    if (ctx.events.length === 0) {
        console.log("No activity recorded for today yet.");
        return;
    }

    ctx = filterApps(ctx);

    if (ctx.events.length === 0) {
        console.log("No non-excluded activity recorded for today yet.");
        return;
    }

    ctx = cleanTitles(ctx);
    ctx = mergeEvents(ctx);
    ctx = filterNoise(ctx);
    generateOutput(ctx);
}
