/**
 * Step 1: Fetch ActivityWatch buckets and identify devices
 */

import type { PipelineContext } from "../types.ts";
import { AW_WATCHER_AFK_PREFIX, AW_WATCHER_WINDOW_PREFIX } from "../config.ts";
import { logger } from "../utils/logger.ts";

interface BucketsResponse {
  [key: string]: { type: string; [key: string]: unknown };
}

async function getBuckets(awBaseUrl: string): Promise<BucketsResponse> {
  const response = await fetch(`${awBaseUrl}/buckets`);
  if (!response.ok) throw new Error("Failed to fetch buckets");
  return await response.json();
}

export async function fetchBuckets(
  ctx: PipelineContext,
): Promise<PipelineContext> {
  const buckets = await getBuckets(ctx.config.awBaseUrl);
  const bucketIds = Object.keys(buckets);

  // Find all unique hostnames/suffixes that have both window and afk buckets
  const windowBuckets = bucketIds.filter((id) =>
    id.startsWith(AW_WATCHER_WINDOW_PREFIX)
  );
  const devices = windowBuckets
    .map((id) => id.replace(AW_WATCHER_WINDOW_PREFIX, ""))
    .filter((suffix) =>
      bucketIds.includes(`${AW_WATCHER_AFK_PREFIX}${suffix}`)
    );

  logger.info(`Found devices: ${devices.join(", ")}`);

  return { ...ctx, devices };
}
