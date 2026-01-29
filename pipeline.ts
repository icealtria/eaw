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
import { calculateTimeperiod } from "./utils/time.ts";
import { logger } from "./utils/logger.ts";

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
  ctx = await fetchBuckets(ctx);
  ctx = await queryEvents(ctx);

  if (ctx.events.length === 0) {
    logger.info("No activity recorded for today yet.");
    return;
  }

  ctx = filterApps(ctx);

  if (ctx.events.length === 0) {
    logger.info("No non-excluded activity recorded for today yet.");
    return;
  }

  ctx = cleanTitles(ctx);
  ctx = mergeEvents(ctx);
  ctx = filterNoise(ctx);
  ctx = generateOutput(ctx);

  // AI and Upload steps
  ctx = await summarizeWithGemini(ctx);
  ctx = await uploadToGitHub(ctx);

  // Final Output to stdout
  if (ctx.aiContent) {
    console.log(ctx.aiContent);
    console.log("\n---");
  }
  if (ctx.outputContent) {
    console.log(ctx.outputContent);
  }

  logger.info("Pipeline completed successfully.");
}
