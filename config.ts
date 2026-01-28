/**
 * Configuration loader and defaults
 */

import { parse as parseYaml } from "@std/yaml";
import type { PipelineConfig } from "./types.ts";
import { logger } from "./utils/logger.ts";

export const AW_BASE_URL = "http://127.0.0.1:5600/api/0";
export const AW_WATCHER_WINDOW_PREFIX = "aw-watcher-window_";
export const AW_WATCHER_AFK_PREFIX = "aw-watcher-afk_";

const DEFAULT_CONFIG: PipelineConfig = {
  awBaseUrl: AW_BASE_URL,
  dayStartHour: 4,
  steps: {
    filterApps: {
      enabled: true,
      excludedApps: [
        "Finder",
        "System Settings",
        "loginwindow",
        "App Store",
        "SecurityAgent",
        "Activity Monitor",
        "rundll32.exe",
        "OpenWith.exe",
        "splwow64.exe",
        "SearchHost.exe",
        "DeviceProperties.exe",
        "ApplicationFrameHost.exe",
      ],
    },
    cleanTitles: {
      enabled: true,
      rules: [
        { pattern: " - Google Chrome$", replace: "" },
        { pattern: " — Firefox Developer Edition$", replace: "" },
        { pattern: " - Visual Studio Code$", replace: "" },
        { pattern: " @ .+$", replace: "", app: "Telegram" },
      ],
    },
    mergeEvents: {
      enabled: true,
      maxTitleLength: 150,
    },
    filterNoise: {
      enabled: true,
      minDurationSeconds: 30,
    },
    output: {
      format: "markdown",
      showSummary: true,
      showTimeline: true,
    },
    gemini: {
      enabled: false,
      model: "gemini-2.0-flash-exp",
      systemPrompt:
        "You are an assistant that summarizes daily activity logs. Please provide a concise summary of the highlights, categorized by project or activity type. Keep it professional and insightful.",
      apiKeyEnv: "GEMINI_API_KEY",
    },
    github: {
      enabled: false,
      owner: "",
      repo: "",
      path: "reports",
      tokenEnv: "GITHUB_TOKEN",
      branch: "",
      base: "main",
      createPR: false,
    },
  },
};

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function deepMerge(
  target: Record<string, unknown>,
  source: Record<string, unknown>,
): Record<string, unknown> {
  const result = { ...target };
  for (const key of Object.keys(source)) {
    const sourceValue = source[key];
    const targetValue = result[key];

    if (isPlainObject(sourceValue) && isPlainObject(targetValue)) {
      result[key] = deepMerge(targetValue, sourceValue);
    } else if (sourceValue !== undefined) {
      result[key] = sourceValue;
    }
  }
  return result;
}

async function findConfigFile(configPath: string): Promise<string | null> {
  const homeDir = Deno.env.get("HOME") || Deno.env.get("USERPROFILE") || "";
  const globalConfigDir = `${homeDir}/.config/eaw`;

  // Determine filename
  const filename = configPath.endsWith(".yaml") || configPath.endsWith(".yml")
    ? configPath
    : `${configPath}.yaml`;

  // Search paths in order: absolute path, local config, global config
  const searchPaths = configPath.startsWith("/") ? [configPath] : [
    `configs/${filename}`,
    `${globalConfigDir}/${filename}`,
  ];

  for (const path of searchPaths) {
    try {
      await Deno.stat(path);
      return path;
    } catch {
      continue;
    }
  }
  return null;
}

function loadConfigFromPath(
  content: string,
  configName: string,
): PipelineConfig {
  const parsed = parseYaml(content);
  if (isPlainObject(parsed)) {
    const merged = deepMerge(
      DEFAULT_CONFIG as unknown as Record<string, unknown>,
      parsed,
    ) as unknown;
    return merged as PipelineConfig;
  }
  logger.warn(`Config file ${configName} has invalid format, using defaults`);
  return DEFAULT_CONFIG;
}

export async function loadConfig(configPath?: string): Promise<PipelineConfig> {
  const homeDir = Deno.env.get("HOME") || Deno.env.get("USERPROFILE") || "";
  const globalDefault = `${homeDir}/.config/eaw/default.yaml`;

  if (configPath) {
    const fullPath = await findConfigFile(configPath);
    if (fullPath) {
      const content = await Deno.readTextFile(fullPath);
      logger.info(`Using config: ${fullPath}`);
      return loadConfigFromPath(content, fullPath);
    }
    logger.error(`Config file not found: ${configPath}`);
  }

  try {
    const content = await Deno.readTextFile(globalDefault);
    logger.info(`Using config: ${globalDefault}`);
    return loadConfigFromPath(content, globalDefault);
  } catch {
    logger.info("Using built-in defaults");
    return DEFAULT_CONFIG;
  }
}
