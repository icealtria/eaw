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
  logger.info("Fetching buckets...");
  ctx = await fetchBuckets(ctx);

  logger.info("Querying events...");
  ctx = await queryEvents(ctx);

  if (ctx.events.length === 0) {
    logger.info("No activity recorded for today yet.");
    return;
  }

  logger.info("Filtering apps...");
  ctx = filterApps(ctx);

  if (ctx.events.length === 0) {
    logger.info("No non-excluded activity recorded for today yet.");
    return;
  }

  logger.info("Cleaning titles...");
  ctx = cleanTitles(ctx);

  logger.info("Merging events...");
  ctx = mergeEvents(ctx);

  logger.info("Filtering noise...");
  ctx = filterNoise(ctx);

  logger.info("Generating output...");
  ctx = generateOutput(ctx);

  // AI and Upload steps
  logger.info("Summarizing with Gemini...");
  ctx = await summarizeWithGemini(ctx);

  logger.info("Uploading to GitHub...");
  ctx = await uploadToGitHub(ctx);

  logger.info("Pipeline completed successfully.");
}
