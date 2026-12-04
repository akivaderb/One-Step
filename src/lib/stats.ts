import { isScheduled } from "./schedule";
import type { AppState, Goal, Habit } from "./store";
import { addDays, parseDate, quarterRange, shortDate, today, weekStart } from "./time";

export function dayStats(s: AppState, date: string): { done: number; total: number } {
  const habits = s.habits.filter((h) => h.active && h.created <= date && isScheduled(h, date));
  const log = s.log[date] ?? {};
  return { done: habits.filter((h) => log[h.id] !== undefined).length, total: habits.length };
}

export const isDone = (s: AppState, habitId: string, date: string) =>
  s.log[date]?.[habitId] !== undefined;

/** Share of habits kept on each day, 0 to 100. `null` when no habit existed that day. */
export function dayPercent(s: AppState, date: string): number | null {
  const { done, total } = dayStats(s, date);
  return total ? Math.round((done / total) * 100) : null;
}

/** Average daily share for each of the last `n` weeks. Weeks start on Sunday. */
export function weeklySeries(s: AppState, n = 8, end: string = today()) {
  const thisWeek = weekStart(end);
  return Array.from({ length: n }, (_, i) => {
    const start = addDays(thisWeek, -7 * (n - 1 - i));
    const values: number[] = [];
    for (let k = 0; k < 7; k++) {
      const date = addDays(start, k);
      if (date > end) break;
      const p = dayPercent(s, date);
      if (p !== null) values.push(p);
    }
    const pct = values.length
      ? Math.round(values.reduce((a, b) => a + b, 0) / values.length)
      : null;
    return { start, label: shortDate(start), pct };
  });
}

/** Days within [from, to] (capped at today) on which the habit was kept. */
export function daysKept(s: AppState, habitId: string, from: string, to: string): number {
  const stop = to < today() ? to : today();
  let n = 0;
  for (let d = from; d <= stop; d = addDays(d, 1)) if (isDone(s, habitId, d)) n++;
  return n;
}

/** Active habits that protect the goal in the given quarter. */
export function habitsForGoal(s: AppState, goal: Goal, quarter: string): Habit[] {
  const ids = new Set(goal.plans[quarter]?.risks.flatMap((r) => r.habitIds) ?? []);
  return s.habits.filter((h) => h.active && ids.has(h.id));
}

export function keptInQuarter(s: AppState, habitId: string, quarter: string): number {
  const [from, to] = quarterRange(quarter);
  return daysKept(s, habitId, from, to);
}

export function protects(s: AppState, habitId: string): { goal: Goal; risk: string }[] {
  const out: { goal: Goal; risk: string }[] = [];
  for (const goal of s.goals) {
    if (goal.archived) continue;
    for (const plan of Object.values(goal.plans))
      for (const r of plan.risks)
        if (r.habitIds.includes(habitId)) out.push({ goal, risk: r.text });
  }
  return out;
}

export const weekday = (date: string) => parseDate(date).getDay();

/** The plan to show for a goal: the requested quarter, else the most recent one it has. */
export function planKey(goal: Goal, quarter: string): string | null {
  if (goal.plans[quarter]) return quarter;
  const keys = Object.keys(goal.plans).sort();
  return keys.length ? (keys[keys.length - 1] ?? null) : null;
}

/** The quarter to look at first: this one if any goal plans it, else the nearest planned one ahead. */
export function focusQuarter(goals: Goal[], current: string): string {
  const keys = goals.filter((g) => !g.archived).flatMap((g) => Object.keys(g.plans));
  if (keys.includes(current)) return current;
  return keys.filter((k) => k > current).sort()[0] ?? current;
}

export type DayState = "done" | "small" | "skipped" | "open" | "none" | "off";

export type HabitWeek = {
  habit: Habit;
  days: { date: string; state: DayState }[];
  kept: number;
  smallDays: number;
  skipped: string[];
  /** Two skipped days in a row, the pattern "never miss twice" is meant to stop. */
  missedTwice: boolean;
};

/**
 * What happened to each habit over the last `n` days, read from the log.
 * Today is "open" until it is kept, since the day isn't over; days before a habit existed are "none".
 */
export function weekReport(s: AppState, end: string = today(), n = 7): HabitWeek[] {
  const dates = Array.from({ length: n }, (_, i) => addDays(end, i - (n - 1)));
  return s.habits
    .filter((h) => h.active)
    .map((habit) => {
      const days = dates.map((date) => {
        const logged = s.log[date]?.[habit.id];
        let state: DayState;
        if (logged === "done") state = "done";
        else if (logged === "small") state = "small";
        else if (habit.created > date) state = "none";
        else if (!isScheduled(habit, date)) state = "off";
        else if (date === end) state = "open";
        else state = "skipped";
        return { date, state };
      });
      const kept = days.filter((d) => d.state === "done" || d.state === "small").length;
      const smallDays = days.filter((d) => d.state === "small").length;
      const skipped = days.filter((d) => d.state === "skipped").map((d) => d.date);
      // "Twice in a row" means two scheduled days in a row, so a weekend off doesn't hide or fake it.
      const planned = days.filter((d) => d.state !== "off" && d.state !== "none");
      const missedTwice = planned.some(
        (d, i) => d.state === "skipped" && planned[i + 1]?.state === "skipped",
      );
      return { habit, days, kept, smallDays, skipped, missedTwice };
    });
}

/** The weekday (0 = Sunday) where habits are skipped most over recent weeks, or null if no clear pattern. */
export function toughestWeekday(
  s: AppState,
  end: string = today(),
  weeks = 8,
): { day: number; missed: number; chances: number } | null {
  const tally = Array.from({ length: 7 }, () => ({ missed: 0, chances: 0 }));
  for (let i = 0; i < weeks * 7; i++) {
    const date = addDays(end, -i);
    if (date === end) continue; // today isn't over
    for (const h of s.habits) {
      if (!h.active || h.created > date || !isScheduled(h, date)) continue;
      const t = tally[weekday(date)];
      if (!t) continue;
      t.chances++;
      if (!isDone(s, h.id, date)) t.missed++;
    }
  }
  let best: { day: number; missed: number; chances: number } | null = null;
  tally.forEach((t, day) => {
    if (t.chances < 4 || t.missed < 3) return;
    const rate = t.missed / t.chances;
    const cur = best ? best.missed / best.chances : 0;
    if (rate > cur) best = { day, ...t };
  });
  const overall =
    tally.reduce((a, t) => a + t.missed, 0) /
    Math.max(
      1,
      tally.reduce((a, t) => a + t.chances, 0),
    );
  const found = best as { day: number; missed: number; chances: number } | null;
  // Only call out a day that is clearly worse than the rest, not just the least-bad of a good week.
  return found && found.missed / found.chances >= overall + 0.15 ? found : null;
}
