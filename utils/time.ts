/**
 * Time utility functions
 */

export function calculateTimeperiod(
  dayStartHour: number,
  dateStr?: string,
): { timeperiod: string; startOfReport: Date } {
  const startOfReport = dateStr ? new Date(dateStr) : new Date();

  if (!dateStr) {
    // Default behavior: report for "today" (last 24h leading into now)
    if (startOfReport.getHours() < dayStartHour) {
      startOfReport.setDate(startOfReport.getDate() - 1);
    }
  }

  startOfReport.setHours(dayStartHour, 0, 0, 0);

  const endOfReport = new Date(startOfReport);
  if (dateStr) {
    // If specific date provided, show full 24h for that day
    endOfReport.setDate(endOfReport.getDate() + 1);
  } else {
    // Otherwise use current time
    endOfReport.setTime(Date.now());
  }

  const timeperiod =
    `${startOfReport.toISOString()}/${endOfReport.toISOString()}`;

  return { timeperiod, startOfReport };
}
