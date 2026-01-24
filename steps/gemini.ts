/**
 * Step 8: Send report to Gemini for summarization
 */

import { callGeminiAPI } from "../gemini.ts";
import { resolveSecret } from "../secrets.ts";
import type { PipelineContext } from "../types.ts";

export async function summarizeWithGemini(ctx: PipelineContext): Promise<PipelineContext> {
    const { enabled, model, systemPrompt, apiKeyEnv } = ctx.config.steps.gemini;

    if (!enabled || !ctx.outputContent) {
        return ctx;
    }

    const apiKey = await resolveSecret(apiKeyEnv);
    if (!apiKey) {
        console.error(`Gemini API key not found via: ${apiKeyEnv}`);
        return ctx;
    }

    console.error(`Summarizing report with Gemini (${model})...`);

    try {
        const aiContent = await callGeminiAPI(apiKey, {
            systemPrompt,
            content: ctx.outputContent,
            model,
        });

        return { ...ctx, aiContent };
    } catch (e) {
        console.error(`Failed to summarize with Gemini:`, e);
        return ctx;
    }
}
