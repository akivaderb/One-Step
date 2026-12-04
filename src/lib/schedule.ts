import type { Habit } from "./store";
import { parseDate } from "./time";

export const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];
export const WEEKDAYS = [1, 2, 3, 4, 5];
export const WEEKENDS = [0, 6];

const NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** Days a habit applies on (0 = Sunday). Habits saved before schedules existed apply every day. */
export const daysOf = (h: Pick<Habit, "days">): number[] =>
  h.days && h.days.length > 0 ? h.days : ALL_DAYS;

export const isScheduled = (h: Pick<Habit, "days">, date: string): boolean =>
  daysOf(h).includes(parseDate(date).getDay());

const same = (a: number[], b: number[]) =>
  a.length === b.length && [...a].sort().join() === [...b].sort().join();

export function scheduleLabel(days: number[]): string {
  if (same(days, ALL_DAYS)) return "Every day";
  if (same(days, WEEKDAYS)) return "Weekdays";
  if (same(days, WEEKENDS)) return "Weekends";
  return [...days]
    .sort((a, b) => a - b)
    .map((d) => NAMES[d])
    .join(", ");
}

export const dayNames = NAMES;
