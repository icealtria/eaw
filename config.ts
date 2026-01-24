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
        gemini: {
            enabled: false,
            model: "gemini-2.0-flash-exp",
            systemPrompt: "You are an assistant that summarizes daily activity logs. Please provide a concise summary of the highlights, categorized by project or activity type. Keep it professional and insightful.",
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

    // Search paths in order: absolute path, local config, global config
    const searchPaths = configPath.startsWith("/")
        ? [configPath]
        : [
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

export async function loadConfig(configPath?: string): Promise<PipelineConfig> {
    const homeDir = Deno.env.get("HOME") || Deno.env.get("USERPROFILE") || "";
    const globalDefault = `${homeDir}/.config/eaw/default.yaml`;

    // If config specified, search for it
    if (configPath) {
        const fullPath = await findConfigFile(configPath);
        if (fullPath) {
            const content = await Deno.readTextFile(fullPath);
            const parsed = parseYaml(content) as Partial<PipelineConfig>;
            console.error(`Using config: ${fullPath}`);
            return deepMerge(DEFAULT_CONFIG as unknown as Record<string, unknown>, parsed as unknown as Record<string, unknown>) as unknown as PipelineConfig;
        }
        console.error(`Config file not found: ${configPath}`);
    }

    // No config specified or not found, try global default
    try {
        const content = await Deno.readTextFile(globalDefault);
        const parsed = parseYaml(content) as Partial<PipelineConfig>;
        console.error(`Using config: ${globalDefault}`);
        return deepMerge(DEFAULT_CONFIG as unknown as Record<string, unknown>, parsed as unknown as Record<string, unknown>) as unknown as PipelineConfig;
    } catch {
        // Global default not found, use built-in defaults
        console.error("Using built-in defaults");
        return DEFAULT_CONFIG;
    }
}
