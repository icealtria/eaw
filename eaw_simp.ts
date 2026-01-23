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

    // ... 前面的代码 (Filter out excluded apps) ...

    // --- 1. Clean & Merge Consecutive Same-App Events ---
    const mergedEvents: AWEvent[] = [];

    // 辅助：移除标题中的通用后缀
    const cleanTitle = (t: string, app: string) => {
        let title = t.replace(/ - Google Chrome$| — Firefox Developer Edition$| - Visual Studio Code$/g, "");
        if (app === "Telegram") {
            title = title.replace(/ @ .+$/g, "");
        }
        return title.trim();
    };

    for (const event of events) {
        const last = mergedEvents[mergedEvents.length - 1];
        const cleanT = cleanTitle(event.data.title, event.data.app) || event.data.app; // 标题为空则用App名

        if (last && last.data.app === event.data.app) {
            last.duration += event.duration;
            // 简单的去重逻辑：如果新标题不在旧标题里，且旧标题不算太长，就追加
            // 这样可以将 "Google Search" -> "Github" 变成 "Google Search | Github"
            if (!last.data.title.includes(cleanT) && last.data.title.length < 150) {
                last.data.title += ` | ${cleanT}`;
            }
        } else {
            mergedEvents.push({ ...event, data: { ...event.data, title: cleanT } });
        }
    }

    // --- 2. Filter Noise (Anti-Thrashing) ---
    const finalEvents: AWEvent[] = [];
    const MIN_DURATION_SECONDS = 30; // 阈值：小于30秒的操作被视为噪音/切换过程

    for (const event of mergedEvents) {
        const last = finalEvents[finalEvents.length - 1];

        // 如果事件过短
        if (event.duration < MIN_DURATION_SECONDS) {
            if (last) {
                // 将时间“吞”给上一个主事件
                last.duration += event.duration;
            } else {
                // 如果是当天的第一个事件且很短，可以选择保留或丢弃，这里保留但标记
                finalEvents.push(event);
            }
        } else {
            // 如果事件足够长，检查是否因为中间的噪音被吞了，导致我又回到了同一个App
            // 例如: Coding (10m) -> [Chat (5s) 被吞] -> Coding (20m)
            // 结果应该是 Coding (30m+5s)
            if (last && last.data.app === event.data.app) {
                last.duration += event.duration;
                if (!last.data.title.includes(event.data.title) && last.data.title.length < 150) {
                    last.data.title += ` | ${event.data.title}`;
                }
            } else {
                finalEvents.push(event);
            }
        }
    }

    // --- 3. Generate Output ---

    // Summarize by App (using original events for accuracy, or finalEvents for consistency)
    // 使用 finalEvents 统计可能导致小应用完全消失，为了总览准确，建议这里重新遍历 events 或 finalEvents
    // 这里使用 finalEvents 保持一致性
    const appSummary: Record<string, number> = {};
    for (const event of finalEvents) {
        appSummary[event.data.app] = (appSummary[event.data.app] || 0) + event.duration;
    }

    let output = `# Activity Report (${format(startOfReport, "yyyy-MM-dd")}) ${startOfReport.getDay().toLocaleString('zh-CN')}\n\n`;

    output += `## Summary by App\n\n`;
    const sortedApps = Object.entries(appSummary).sort((a, b) => b[1] - a[1]);
    for (const [app, duration] of sortedApps) {
        output += `- ${app}: ${formatDuration(duration)}\n`;
    }

    output += `\n## Detailed Timeline\n\n`;
    for (const event of finalEvents) {
        const time = format(new Date(event.timestamp), "HH:mm");
        // 进一步简化时长显示：只显示分钟，节省 token
        const minutes = Math.round(event.duration / 60);
        const durationStr = minutes < 60 ? `${minutes}m` : `${(minutes / 60).toFixed(1)}h`;

        output += `- [${time}] **${event.data.app}** (${durationStr}): ${event.data.title}\n`;
    }

    console.log(output);
}

if (import.meta.main) {
    main().catch(console.error);
}
