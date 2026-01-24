/**
 * Core types for ActivityWatch Pipeline
 */

export interface AWEvent {
    timestamp: string;
    duration: number;
    data: {
        app: string;
        title: string;
    };
    device?: string;
}

/**
 * Context passed between pipeline steps
 */
export interface PipelineContext {
    config: PipelineConfig;
    devices: string[];
    timeperiod: string;
    startOfReport: Date;
    events: AWEvent[];
    outputContent?: string;
    aiContent?: string;
}

/**
 * Configuration for title cleaning rules
 */
export interface TitleCleanRule {
    pattern: string;
    replace: string;
    app?: string; // If specified, only apply to this app
}

/**
 * Pipeline configuration schema
 */
export interface PipelineConfig {
    awBaseUrl: string;
    dayStartHour: number;

    steps: {
        filterApps: {
            enabled: boolean;
            excludedApps: string[];
        };

        cleanTitles: {
            enabled: boolean;
            rules: TitleCleanRule[];
        };

        mergeEvents: {
            enabled: boolean;
            maxTitleLength: number;
        };

        filterNoise: {
            enabled: boolean;
            minDurationSeconds: number;
        };

        output: {
            format: "markdown" | "json" | "plain";
            showSummary: boolean;
            showTimeline: boolean;
        };

        gemini: {
            enabled: boolean;
            model: string;
            systemPrompt: string;
            apiKeyEnv: string;
        };

        github: {
            enabled: boolean;
            owner: string;
            repo: string;
            path: string;
            tokenEnv: string;
            branch?: string;
            base?: string;
            createPR?: boolean;
        };
    };
}

/**
 * Pipeline step interface
 */
export interface PipelineStep {
    name: string;
    run(ctx: PipelineContext): Promise<PipelineContext>;
}
