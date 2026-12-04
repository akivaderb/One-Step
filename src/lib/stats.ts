import type { AppState, Goal, Habit } from "./store";
import { addDays, parseDate, quarterRange, shortDate, today, weekStart } from "./time";

export function dayStats(s: AppState, date: string): { done: number; total: number } {
  const habits = s.habits.filter((h) => h.active && h.created <= date);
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
