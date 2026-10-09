/**
 * Step 7: Generate output in configured format
 */

import type { PipelineContext } from "../types.ts";
import { logger } from "../utils/logger.ts";

const SECONDS_PER_HOUR = 3600;
const SECONDS_PER_MINUTE = 60;

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function formatDate(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function formatTime(d: Date): string {
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

type AWEvent = {
  timestamp: string;
  duration: number;
  data: { app: string; title: string };
};

function formatDuration(seconds: number): string {
  const hours = Math.floor(seconds / SECONDS_PER_HOUR);
  const minutes = Math.floor((seconds % SECONDS_PER_HOUR) / SECONDS_PER_MINUTE);
  const secs = Math.floor(seconds % SECONDS_PER_MINUTE);
  const parts = [];

  if (hours > 0) {
    parts.push(`${hours}h`);
    parts.push(`${minutes}m`);
    parts.push(`${secs}s`);
  } else if (minutes > 0) {
    parts.push(`${minutes}m`);
    parts.push(`${secs}s`);
  } else {
    parts.push(`${secs}s`);
  }

  return parts.join("");
}

function calculateAppSummary(events: AWEvent[]): Record<string, number> {
  const appSummary: Record<string, number> = {};
  for (const event of events) {
    const current = appSummary[event.data.app] || 0;
    appSummary[event.data.app] = current + event.duration;
  }
  return appSummary;
}

interface OutputFormatter {
  format(ctx: PipelineContext): string;
}

class MarkdownFormatter implements OutputFormatter {
  format(ctx: PipelineContext): string {
    const { showSummary, showTimeline } = ctx.config.steps.output;
    const events = ctx.events;

    if (events.length === 0) {
      return "No activity recorded for today yet.";
    }

    const dayOfWeek = ctx.startOfReport.toLocaleDateString("en-US", {
      weekday: "long",
    });
    let output = `# Activity Report (${
      formatDate(ctx.startOfReport)
    }) ${dayOfWeek}\n\n`;

    if (showSummary) {
      const appSummary = calculateAppSummary(events);
      output += `## Summary by App\n\n`;
      const sortedApps = Object.entries(appSummary).sort((a, b) => b[1] - a[1]);
      for (const [app, duration] of sortedApps) {
        output += `- ${app}: ${formatDuration(duration)}\n`;
      }
    }

    if (showTimeline) {
      output += `\n## Detailed Timeline\n\n`;
      for (const event of events) {
        const time = formatTime(new Date(event.timestamp));
        const durationStr = formatDuration(event.duration);
        output +=
          `- [${time}] **${event.data.app}** (${durationStr}): ${event.data.title}\n`;
      }
    }

    return output;
  }
}

class JsonFormatter implements OutputFormatter {
  format(ctx: PipelineContext): string {
    const events = ctx.events;
    const appSummary = calculateAppSummary(events);

    return JSON.stringify(
      {
        date: formatDate(ctx.startOfReport),
        summary: appSummary,
        timeline: events.map((e) => ({
          time: formatTime(new Date(e.timestamp)),
          app: e.data.app,
          duration: e.duration,
          title: e.data.title,
        })),
      },
      null,
      2,
    );
  }
}

class PlainFormatter implements OutputFormatter {
  format(ctx: PipelineContext): string {
    const { showSummary, showTimeline } = ctx.config.steps.output;
    const events = ctx.events;
    const dayOfWeek = ctx.startOfReport.toLocaleDateString("en-US", {
      weekday: "long",
    });
    let output = `Activity Report - ${
      formatDate(ctx.startOfReport)
    } ${dayOfWeek}\n\n`;

    if (showSummary) {
      const appSummary = calculateAppSummary(events);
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
        const time = formatTime(new Date(event.timestamp));
        const durationStr = formatDuration(event.duration);
        output +=
          `${time} | ${event.data.app} (${durationStr}) | ${event.data.title}\n`;
      }
    }

    return output;
  }
}

function getFormatter(outputFormat: string): OutputFormatter {
  const formatters: Record<string, OutputFormatter> = {
    markdown: new MarkdownFormatter(),
    json: new JsonFormatter(),
    plain: new PlainFormatter(),
  };
  return formatters[outputFormat] || formatters.markdown;
}

export function generateOutput(ctx: PipelineContext): PipelineContext {
  logger.info("Generating output...");
  const { format: outputFormat } = ctx.config.steps.output;
  const formatter = getFormatter(outputFormat);
  const output = formatter.format(ctx);

  return { ...ctx, outputContent: output };
}
