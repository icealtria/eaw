import * as log from "@std/log";

export async function setupLogger() {
  await log.setup({
    handlers: {
      console: new log.ConsoleHandler("INFO", {
        formatter: (record) => {
          const level = record.levelName === "ERROR"
            ? `\x1b[31m${record.levelName}\x1b[0m` // Red for ERROR
            : `\x1b[34m${record.levelName}\x1b[0m`; // Blue for INFO/WARN
          return `[${level}] ${record.msg}`;
        },
        useColors: false, // We handle colors manually in formatter for better control or disable if needed
      }),
    },
    loggers: {
      default: {
        level: "INFO",
        handlers: ["console"],
      },
    },
  });
}

export const logger = log.getLogger();
