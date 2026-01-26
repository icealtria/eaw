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
import { summarizeWithGemini } from "./steps/gemini.ts";
import { uploadToGitHub } from "./steps/github.ts";

function calculateTimeperiod(
  dayStartHour: number,
  dateStr?: string,
): { timeperiod: string; startOfReport: Date } {
  const startOfReport = dateStr ? new Date(dateStr) : new Date();

  if (!dateStr) {
    // Default behavior: report for "today" (last 24h leading into now)
    if (startOfReport.getHours() < dayStartHour) {
      startOfReport.setDate(startOfReport.getDate() - 1);
    }
  }

  startOfReport.setHours(dayStartHour, 0, 0, 0);

  const endOfReport = new Date(startOfReport);
  if (dateStr) {
    // If specific date provided, show full 24h for that day
    endOfReport.setDate(endOfReport.getDate() + 1);
  } else {
    // Otherwise use current time
    endOfReport.setTime(Date.now());
  }

  const timeperiod =
    `${startOfReport.toISOString()}/${endOfReport.toISOString()}`;

  return { timeperiod, startOfReport };
}

export async function runPipeline(
  config: PipelineConfig,
  dateStr?: string,
): Promise<void> {
  const { timeperiod, startOfReport } = calculateTimeperiod(
    config.dayStartHour,
    dateStr,
  );

  // Initialize context
  let ctx: PipelineContext = {
    config,
    devices: [],
    timeperiod,
    startOfReport,
    events: [],
  };

  // Run pipeline steps
  console.error("Fetching buckets...");
  ctx = await fetchBuckets(ctx);

  console.error("Querying events...");
  ctx = await queryEvents(ctx);

  if (ctx.events.length === 0) {
    console.log("No activity recorded for today yet.");
    return;
  }

  console.error("Filtering apps...");
  ctx = filterApps(ctx);

  if (ctx.events.length === 0) {
    console.log("No non-excluded activity recorded for today yet.");
    return;
  }

  console.error("Cleaning titles...");
  ctx = cleanTitles(ctx);

  console.error("Merging events...");
  ctx = mergeEvents(ctx);

  console.error("Filtering noise...");
  ctx = filterNoise(ctx);

  console.error("Generating output...");
  ctx = generateOutput(ctx);

  // AI and Upload steps
  console.error("Summarizing with Gemini...");
  ctx = await summarizeWithGemini(ctx);

  console.error("Uploading to GitHub...");
  ctx = await uploadToGitHub(ctx);

  console.error("Pipeline completed successfully.");
}
