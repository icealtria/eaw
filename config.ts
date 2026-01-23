/**
 * Configuration loader and defaults
 */

import { parse as parseYaml } from "@std/yaml";
import type { PipelineConfig } from "./types.ts";

export const AW_BASE_URL = "http://127.0.0.1:5600/api/0";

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
    },
};

function deepMerge<T extends Record<string, unknown>>(target: T, source: Partial<T>): T {
    const result = { ...target };
    for (const key of Object.keys(source) as Array<keyof T>) {
        const sourceValue = source[key];
        const targetValue = target[key];
        if (
            sourceValue !== undefined &&
            typeof sourceValue === "object" &&
            sourceValue !== null &&
            !Array.isArray(sourceValue) &&
            typeof targetValue === "object" &&
            targetValue !== null &&
            !Array.isArray(targetValue)
        ) {
            result[key] = deepMerge(
                targetValue as Record<string, unknown>,
                sourceValue as Record<string, unknown>
            ) as T[keyof T];
        } else if (sourceValue !== undefined) {
            result[key] = sourceValue as T[keyof T];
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

    // Search paths in order: absolute path, global config, local config
    const searchPaths = configPath.startsWith("/")
        ? [configPath]
        : [
            `${globalConfigDir}/${filename}`,
            `configs/${filename}`,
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

export async function loadConfig(configPath?: string): Promise<PipelineConfig> {
    if (!configPath) {
        return DEFAULT_CONFIG;
    }

    const fullPath = await findConfigFile(configPath);

    if (!fullPath) {
        console.error(`Config file not found: ${configPath}, using defaults`);
        console.error(`Searched: ~/.config/eaw/${configPath}.yaml, configs/${configPath}.yaml`);
        return DEFAULT_CONFIG;
    }

    try {
        const content = await Deno.readTextFile(fullPath);
        const parsed = parseYaml(content) as Partial<PipelineConfig>;
        console.error(`Using config: ${fullPath}`);
        return deepMerge(DEFAULT_CONFIG as unknown as Record<string, unknown>, parsed as unknown as Record<string, unknown>) as unknown as PipelineConfig;
    } catch (e) {
        if (e instanceof Deno.errors.NotFound) {
            console.error(`Config file not found: ${fullPath}, using defaults`);
            return DEFAULT_CONFIG;
        }
        throw e;
    }
}
