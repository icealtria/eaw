import { format } from "@std/datetime";

const AW_BASE_URL = "http://127.0.0.1:5600/api/0";

import { EXCLUDED_APPS } from "./exclude.ts";

interface AWEvent {
    timestamp: string;
    duration: number;
    data: {
        app: string;
        title: string;
    };
    device?: string;
}

async function queryAW(query: string[], timeperiods: string[]): Promise<AWEvent[][]> {
    const response = await fetch(`${AW_BASE_URL}/query`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query, timeperiods }),
    });
    if (!response.ok) {
        throw new Error(`Failed to query ActivityWatch: ${response.statusText}`);
    }
    return await response.json();
}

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

async function getBuckets() {
    const response = await fetch(`${AW_BASE_URL}/buckets`);
    if (!response.ok) throw new Error("Failed to fetch buckets");
    return await response.json();
}

async function main() {
    const buckets = await getBuckets();
    const bucketIds = Object.keys(buckets);

    // Find all unique hostnames/suffixes that have both window and afk buckets
    const windowBuckets = bucketIds.filter(id => id.startsWith("aw-watcher-window_"));
    const devices = windowBuckets.map(id => id.replace("aw-watcher-window_", ""))
        .filter(suffix => bucketIds.includes(`aw-watcher-afk_${suffix}`));

    const DAY_START_HOUR = 4; // 凌晨4点前都算作前一天
    const now = new Date();
    const startOfReport = new Date(now);
    if (now.getHours() < DAY_START_HOUR) {
        startOfReport.setDate(startOfReport.getDate() - 1);
    }
    startOfReport.setHours(DAY_START_HOUR, 0, 0, 0);

    const start = startOfReport.toISOString();
    const end = now.toISOString();
    const timeperiod = `${start}/${end}`;

    console.error(`Fetching data for ${timeperiod} from devices: ${devices.join(", ")}...`);

    let allEvents: AWEvent[] = [];

    for (const suffix of devices) {
        await new Promise(resolve => setTimeout(resolve, 200));
        const windowBucket = `aw-watcher-window_${suffix}`;
        const afkBucket = `aw-watcher-afk_${suffix}`;

        const query = [
            `window_events = query_bucket("${windowBucket}");`,
            `afk_events = query_bucket("${afkBucket}");`,
            `active_events = filter_period_intersect(window_events, filter_keyvals(afk_events, "status", ["not-afk"]));`,
            `RETURN = active_events;`,
        ];

        try {
            const result = await queryAW(query, [timeperiod]);
            const events = (result[0] || []).map((e: AWEvent) => ({ ...e, device: suffix }));
            allEvents = allEvents.concat(events);
        } catch (e) {
            console.error(`Error querying device ${suffix}:`, e);
        }
    }

    if (allEvents.length === 0) {
        console.log("No activity recorded for today yet.");
        return;
    }

    // Sort all events by timestamp
    allEvents.sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());

    // Filter out excluded apps
    const events = allEvents.filter((e: AWEvent) => !EXCLUDED_APPS.includes(e.data.app));

    if (events.length === 0) {
        console.log("No non-excluded activity recorded for today yet.");
        return;
    }

    // Process events: merge consecutive identical apps/titles
    const processed: AWEvent[] = [];
    for (const event of events) {
        const last = processed[processed.length - 1];
        if (last && last.data.app === event.data.app && last.data.title === event.data.title) {
            last.duration += event.duration;
        } else {
            processed.push({ ...event });
        }
    }

    // Summarize by App
    const appSummary: Record<string, number> = {};
    for (const event of events) {
        appSummary[event.data.app] = (appSummary[event.data.app] || 0) + event.duration;
    }

    // Generate Markdown
    let output = `# Activity Report (${format(startOfReport, "yyyy-MM-dd")})\n\n`;

    output += `## Summary by App\n\n`;
    const sortedApps = Object.entries(appSummary).sort((a, b) => b[1] - a[1]);
    for (const [app, duration] of sortedApps) {
        output += `- ${app}: ${formatDuration(duration)}\n`;
    }

    output += `\n## Detailed Timeline\n\n`;
    for (const event of processed) {
        const time = format(new Date(event.timestamp), "HH:mm:ss");
        // const deviceTag = devices.length > 1 ? ` [${event.device}]` : "";
        output += `- [${time}]${event.data.app} ${event.data.title} (${formatDuration(event.duration)})\n`;
    }

    console.log(output);
}

if (import.meta.main) {
    main().catch(console.error);
}
