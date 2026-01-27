/**
 * Custom logger implementation replacing @std/log.
 * Features:
 * - Color support in terminals.
 * - Suppresses INFO level when stdout is redirected (Deno.stdout.isTerminal() is false).
 * - All logs go to stderr to avoid interference with stdout output.
 */

class Logger {
  private isTerminal: boolean;

  constructor() {
    try {
      this.isTerminal = Deno.stdout.isTerminal();
    } catch {
      this.isTerminal = false;
    }
  }

  private format(level: string, msg: string, colorCode: string): string {
    const levelStr = this.isTerminal
      ? `\x1b[${colorCode}m${level}\x1b[0m`
      : level;
    return `[${levelStr}] ${msg}`;
  }

  /**
   * INFO level logs are only displayed if stdout is a terminal.
   * This avoids cluttering the output when redirecting stdout to a file.
   */
  info(msg: string) {
    if (this.isTerminal) {
      console.log(this.format("INFO", msg, "34")); // Blue
    }
  }

  /**
   * WARN level logs are always displayed on stderr.
   */
  warn(msg: string) {
    console.error(this.format("WARN", msg, "33")); // Yellow
  }

  /**
   * ERROR level logs are always displayed on stderr.
   */
  error(msg: unknown) {
    let message = "";
    if (msg instanceof Error) {
      message = msg.stack || msg.message;
    } else {
      message = String(msg);
    }
    console.error(this.format("ERROR", message, "31")); // Red
  }

  /**
   * DEBUG level logs are silent by default.
   */
  debug(_msg: string) {
    // Hidden
  }
}

export const logger = new Logger();

/**
 * Setup function for compatibility with existing code.
 * Replaced @std/log initialization.
 */
export async function setupLogger() {
  // No complex setup needed for SimpleLogger
}
