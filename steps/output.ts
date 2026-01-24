/**
 * Step 7: Generate output in configured format
 */

import { format } from "@std/datetime";
import type { PipelineContext } from "../types.ts";

function formatDuration(seconds: number): string {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = Math.floor(seconds % 60);
    const parts = [];
    if (hours > 0) parts.push(`${hours}h`);
    if (minutes > 0) parts.push(`${minutes}m`);
    if (secs > 0 || parts.length === 0) parts.push(`${secs}s`);
    return parts.join(" ");
}

function generateMarkdown(ctx: PipelineContext): string {
    const { showSummary, showTimeline } = ctx.config.steps.output;
    const events = ctx.events;

    if (events.length === 0) {
        return "No activity recorded for today yet.";
    }

    const dayOfWeek = ctx.startOfReport.toLocaleDateString('en-US', { weekday: 'long' });
    let output = `# Activity Report (${format(ctx.startOfReport, "yyyy-MM-dd")}) ${dayOfWeek}\n\n`;

    if (showSummary) {
        // Summarize by App
        const appSummary: Record<string, number> = {};
        for (const event of events) {
            appSummary[event.data.app] = (appSummary[event.data.app] || 0) + event.duration;
        }

        output += `## Summary by App\n\n`;
        const sortedApps = Object.entries(appSummary).sort((a, b) => b[1] - a[1]);
        for (const [app, duration] of sortedApps) {
            output += `- ${app}: ${formatDuration(duration)}\n`;
        }
    }

    if (showTimeline) {
        output += `\n## Detailed Timeline\n\n`;
        for (const event of events) {
            const time = format(new Date(event.timestamp), "HH:mm");
            const minutes = Math.round(event.duration / 60);
            const durationStr = minutes < 60 ? `${minutes}m` : `${(minutes / 60).toFixed(1)}h`;
            output += `- [${time}] **${event.data.app}** (${durationStr}): ${event.data.title}\n`;
        }
    }

    return output;
}

function generateJson(ctx: PipelineContext): string {
    const events = ctx.events;
    const appSummary: Record<string, number> = {};
    for (const event of events) {
        appSummary[event.data.app] = (appSummary[event.data.app] || 0) + event.duration;
    }

    return JSON.stringify({
        date: format(ctx.startOfReport, "yyyy-MM-dd"),
        summary: appSummary,
        timeline: events.map(e => ({
            time: format(new Date(e.timestamp), "HH:mm"),
            app: e.data.app,
            duration: e.duration,
            title: e.data.title,
        })),
    }, null, 2);
}

function generatePlain(ctx: PipelineContext): string {
    const { showSummary, showTimeline } = ctx.config.steps.output;
    const events = ctx.events;
    const dayOfWeek = ctx.startOfReport.toLocaleDateString('en-US', { weekday: 'long' });
    let output = `Activity Report - ${format(ctx.startOfReport, "yyyy-MM-dd")} ${dayOfWeek}\n\n`;

    if (showSummary) {
        const appSummary: Record<string, number> = {};
        for (const event of events) {
            appSummary[event.data.app] = (appSummary[event.data.app] || 0) + event.duration;
        }
        output += `Summary by App\n\n`;
        const sortedApps = Object.entries(appSummary).sort((a, b) => b[1] - a[1]);
        for (const [app, duration] of sortedApps) {
            output += `${app}: ${formatDuration(duration)}\n`;
        }
        output += `\n`;
    }

    if (showTimeline) {
        output += `Detailed Timeline\n\n`;
        for (const event of events) {
            const time = format(new Date(event.timestamp), "HH:mm");
            const minutes = Math.round(event.duration / 60);
            output += `${time} | ${event.data.app} (${minutes}m) | ${event.data.title}\n`;
        }
    }

    return output;
}

export function generateOutput(ctx: PipelineContext): PipelineContext {
    const { format: outputFormat } = ctx.config.steps.output;

    let output: string;
    switch (outputFormat) {
        case "json":
            output = generateJson(ctx);
            break;
        case "plain":
            output = generatePlain(ctx);
            break;
        case "markdown":
        default:
            output = generateMarkdown(ctx);
            break;
    }

    console.log(output);

    return { ...ctx, outputContent: output };
}
