// Streaks and wins, worked out from the daily log. Nothing extra is stored.
// A scheduled day that wasn't kept ends a streak; days a habit isn't scheduled neither
// count nor break it, and today never breaks a streak until the day is over.

import { isScheduled } from "./schedule";
import type { AppState, Habit } from "./store";
import { addDays, today } from "./time";

const kept = (s: AppState, id: string, date: string) => s.log[date]?.[id] !== undefined;

/** Consecutive scheduled days kept, counting back from `end` (today by default). */
export function streakOf(s: AppState, h: Habit, end: string = today()): number {
  let n = 0;
  for (let i = 0, d = end; i < 800 && d >= h.created; i++, d = addDays(d, -1)) {
    if (!isScheduled(h, d) && !kept(s, h.id, d)) continue;
    if (kept(s, h.id, d)) n++;
    else if (d !== end) break; // a missed day ends it; today is still open
  }
  return n;
}

/** The longest run of kept scheduled days, ever. */
export function bestStreak(s: AppState, h: Habit, end: string = today()): number {
  let best = 0;
  let run = 0;
  for (let d = h.created; d <= end; d = addDays(d, 1)) {
    if (kept(s, h.id, d)) {
      run++;
      best = Math.max(best, run);
    } else if (isScheduled(h, d) && d !== end) run = 0;
  }
  return best;
}

/** How grown a habit's plant is: 0 seed, 1 sprout, 2 young, 3 leafy, 4 in bloom. */
export const plantStage = (streak: number): 0 | 1 | 2 | 3 | 4 =>
  streak >= 21 ? 4 : streak >= 7 ? 3 : streak >= 3 ? 2 : streak >= 1 ? 1 : 0;

/** Days when every scheduled habit was kept (at least one habit existed). */
export function perfectDays(s: AppState, end: string = today()): string[] {
  const out: string[] = [];
  for (const date of Object.keys(s.log).sort()) {
    if (date > end) continue;
    const due = s.habits.filter((h) => h.active && h.created <= date && isScheduled(h, date));
    if (due.length > 0 && due.every((h) => kept(s, h.id, date))) out.push(date);
  }
  return out;
}

/** True if some habit was kept the day after a scheduled day was missed: never miss twice, in action. */
function bouncedBack(s: AppState, end: string): boolean {
  for (const h of s.habits) {
    for (let d = addDays(h.created, 1); d <= end; d = addDays(d, 1)) {
      if (!kept(s, h.id, d)) continue;
      const prev = addDays(d, -1);
      if (prev >= h.created && isScheduled(h, prev) && !kept(s, h.id, prev)) return true;
    }
  }
  return false;
}

export type Win = { id: string; title: string; hint: string; earned: boolean };

export function wins(s: AppState, end: string = today()): Win[] {
  const best = s.habits.reduce((m, h) => Math.max(m, bestStreak(s, h, end)), 0);
  const logged = Object.values(s.log).some((d) => Object.keys(d).length > 0);
  const tiny = Object.values(s.log).some((d) => Object.values(d).includes("small"));
  const perfect = perfectDays(s, end);
  const checkedIn = s.goals.some((g) => Object.values(g.plans).some((p) => p.status !== ""));
  return [
    { id: "first", title: "First step", hint: "Keep a habit once", earned: logged },
    {
      id: "three",
      title: "Three in a row",
      hint: "Keep one habit 3 days running",
      earned: best >= 3,
    },
    { id: "week", title: "A full week", hint: "Keep one habit 7 days running", earned: best >= 7 },
    { id: "month", title: "A month", hint: "Keep one habit 30 days running", earned: best >= 30 },
    {
      id: "perfect",
      title: "Perfect day",
      hint: "Keep every habit due in one day",
      earned: perfect.length > 0,
    },
    { id: "tiny", title: "Tiny counts", hint: "Use a tiny version on a down day", earned: tiny },
    {
      id: "bounce",
      title: "Bounced back",
      hint: "Keep a habit the day after a miss",
      earned: bouncedBack(s, end),
    },
    {
      id: "plan",
      title: "Checked in",
      hint: "Say where a goal stands this quarter",
      earned: checkedIn,
    },
  ];
}
