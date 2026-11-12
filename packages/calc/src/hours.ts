import { DEFAULT_CONFIG } from "./config";
import { round2 } from "./money";

export interface HoursSplit {
  regular: number;
  overtime: number;
}

/**
 * Splits the total hours of a single week into regular and overtime hours.
 * Overtime is every hour worked over the weekly threshold (40h by default).
 */
export function splitWeek(dailyHours: number[], threshold = DEFAULT_CONFIG.overtimeThreshold): HoursSplit {
  const total = dailyHours.reduce((acc, h) => acc + h, 0);
  if (total > threshold) {
    return { regular: threshold, overtime: round2(total - threshold) };
  }
  return { regular: round2(total), overtime: 0 };
}

/** Sums the regular/overtime split over several weeks. */
export function splitWeeks(weeks: number[][], threshold = DEFAULT_CONFIG.overtimeThreshold): HoursSplit {
  return weeks.reduce<HoursSplit>(
    (acc, week) => {
      const s = splitWeek(week, threshold);
      return { regular: round2(acc.regular + s.regular), overtime: round2(acc.overtime + s.overtime) };
    },
    { regular: 0, overtime: 0 },
  );
}

export function validateDailyHours(hours: number[]): string | null {
  if (hours.length !== 7) return "A weekly timesheet must have exactly 7 days";
  for (const h of hours) {
    if (!Number.isFinite(h) || h < 0 || h > 24) return "Hours per day must be between 0 and 24";
  }
  return null;
}
