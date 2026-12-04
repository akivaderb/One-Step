import { useSyncExternalStore } from "react";
import { ALL_DAYS } from "./schedule";
import { today, defaultPlanningQuarter } from "./time";

export type Category = "personal" | "business" | "educational";
export type Difficulty = "hard" | "easy" | "impossible";
export type Status = "ontrack" | "behind" | "stalled";
export type Decision = "continue" | "adjust" | "archive";

export type Risk = { id: string; text: string; habitIds: string[] };
export type QuarterPlan = { target: string; risks: Risk[]; status: Status | ""; note: string };

export type Goal = {
  id: string;
  category: Category;
  title: string;
  why: string;
  meaning: string;
  difficulty: Difficulty;
  year: number;
  archived: boolean;
  created: string;
  plans: Record<string, QuarterPlan>;
  decisions: Record<string, Decision>;
};

export type Habit = {
  id: string;
  name: string;
  small: string;
  active: boolean;
  created: string;
  /** Days of the week it applies (0 = Sunday). Missing means every day. */
  days?: number[];
};

export type Draft = {
  category: Category | "";
  title: string;
  difficulty: Difficulty | "";
  why: string;
  meaning: string;
  quarter: string;
  target: string;
  risks: Risk[];
  newHabits: Habit[];
  /** Wizard step the person is on (1–7). Missing means step 1. */
  step?: number;
};

export type WeekReview = { commit: string; slipped: string; change: string };

export type AppState = {
  goals: Goal[];
  habits: Habit[];
  log: Record<string, Record<string, "done" | "small">>;
  weeks: Record<string, WeekReview>;
  draft: Draft | null;
};

export const MAX_GOALS = 5;
export const MAX_HABITS = 5;

const KEY = "one-step:v1";
const EMPTY: AppState = { goals: [], habits: [], log: {}, weeks: {}, draft: null };

let state: AppState = EMPTY;
let loaded = false;
const listeners = new Set<() => void>();

function read(raw: string | null): AppState {
  if (!raw) return EMPTY;
  try {
    return { ...EMPTY, ...(JSON.parse(raw) as Partial<AppState>) };
  } catch {
    return EMPTY;
  }
}

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    state = read(window.localStorage.getItem(KEY));
  } catch {
    // Storage can be blocked (private windows); the app still works for this visit.
  }
}

function persist() {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Ignore: nothing useful to do if storage is full or blocked.
  }
}

function emit() {
  for (const l of listeners) l();
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => {
    if (e.key !== KEY) return;
    state = read(e.newValue);
    cb();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

const getSnapshot = () => {
  load();
  return state;
};
const getServerSnapshot = () => EMPTY;
const noopSubscribe = () => () => {};

/** `ready` is false on the server and during hydration, so date-dependent UI renders after mount. */
export function useApp() {
  const s = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const ready = useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
  return { s, ready };
}

export function update(fn: (d: AppState) => void) {
  load();
  const next = structuredClone(state);
  fn(next);
  state = next;
  persist();
  emit();
}

export function replaceAll(next: Partial<AppState>) {
  load();
  state = { ...EMPTY, ...next };
  persist();
  emit();
}

export const newId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2);

export const activeGoals = (s: AppState) => s.goals.filter((g) => !g.archived);
export const activeHabits = (s: AppState) => s.habits.filter((h) => h.active);

export function blankDraft(): Draft {
  return {
    category: "",
    title: "",
    difficulty: "",
    why: "",
    meaning: "",
    quarter: defaultPlanningQuarter(),
    target: "",
    risks: [],
    newHabits: [],
    step: 1,
  };
}

export function ensureDraft() {
  if (!getSnapshot().draft) update((d) => void (d.draft = blankDraft()));
}

export function patchDraft(patch: Partial<Draft>) {
  update((d) => {
    if (d.draft) d.draft = { ...d.draft, ...patch };
  });
}

export function discardDraft() {
  update((d) => void (d.draft = null));
}

/** Turns the wizard draft into a real goal. Returns the new goal id. */
export function finishDraft(): string | null {
  let id: string | null = null;
  update((d) => {
    const dr = d.draft;
    if (!dr) return;
    const goal: Goal = {
      id: newId(),
      category: dr.category || "personal",
      title: dr.title.trim(),
      why: dr.why.trim(),
      meaning: dr.meaning.trim(),
      difficulty: dr.difficulty || "hard",
      year: Number(dr.quarter.slice(0, 4)),
      archived: false,
      created: today(),
      plans: { [dr.quarter]: { target: dr.target.trim(), risks: dr.risks, status: "", note: "" } },
      decisions: {},
    };
    d.habits.push(...dr.newHabits);
    d.goals.push(goal);
    d.draft = null;
    id = goal.id;
  });
  return id;
}

export function toggleHabit(habitId: string, date: string, mode: "done" | "small") {
  update((d) => {
    const day = (d.log[date] ??= {});
    if (day[habitId] === mode) delete day[habitId];
    else day[habitId] = mode;
  });
}

export function addHabit(name: string, small = "", days: number[] = ALL_DAYS): Habit | null {
  let made: Habit | null = null;
  update((d) => {
    if (d.habits.filter((h) => h.active).length >= MAX_HABITS) return;
    made = {
      id: newId(),
      name: name.trim(),
      small: small.trim(),
      active: true,
      created: today(),
      days,
    };
    d.habits.push(made);
  });
  return made;
}

export function updateGoal(id: string, fn: (g: Goal) => void) {
  update((d) => {
    const g = d.goals.find((x) => x.id === id);
    if (g) fn(g);
  });
}

export function updateHabit(id: string, fn: (h: Habit) => void) {
  update((d) => {
    const h = d.habits.find((x) => x.id === id);
    if (h) fn(h);
  });
}

/** Creates a plan for a quarter, copying the risks (and their habits) from another quarter. */
export function ensurePlan(goalId: string, quarter: string, cloneFrom?: string) {
  update((d) => {
    const g = d.goals.find((x) => x.id === goalId);
    if (!g || g.plans[quarter]) return;
    const from = cloneFrom ? g.plans[cloneFrom] : undefined;
    g.plans[quarter] = {
      target: "",
      status: "",
      note: "",
      risks: (from?.risks ?? []).map((r) => ({
        id: newId(),
        text: r.text,
        habitIds: [...r.habitIds],
      })),
    };
  });
}

export function addRisk(goalId: string, quarter: string, text: string) {
  updateGoal(goalId, (g) =>
    g.plans[quarter]?.risks.push({ id: newId(), text: text.trim(), habitIds: [] }),
  );
}

export function linkHabit(goalId: string, quarter: string, riskId: string, habitId: string) {
  updateGoal(goalId, (g) => {
    const r = g.plans[quarter]?.risks.find((x) => x.id === riskId);
    if (r && !r.habitIds.includes(habitId)) r.habitIds.push(habitId);
  });
}

export function unlinkHabit(goalId: string, quarter: string, riskId: string, habitId: string) {
  updateGoal(goalId, (g) => {
    const r = g.plans[quarter]?.risks.find((x) => x.id === riskId);
    if (r) r.habitIds = r.habitIds.filter((x) => x !== habitId);
  });
}

/** Adds a habit and links it to a risk in one step. Returns false when 5 habits are already active. */
export function addHabitToRisk(
  goalId: string,
  quarter: string,
  riskId: string,
  name: string,
  small: string,
  days: number[] = ALL_DAYS,
): boolean {
  let ok = true;
  update((d) => {
    if (d.habits.filter((h) => h.active).length >= MAX_HABITS) {
      ok = false;
      return;
    }
    const h: Habit = {
      id: newId(),
      name: name.trim(),
      small: small.trim(),
      active: true,
      created: today(),
      days,
    };
    d.habits.push(h);
    d.goals
      .find((g) => g.id === goalId)
      ?.plans[quarter]?.risks.find((r) => r.id === riskId)
      ?.habitIds.push(h.id);
  });
  return ok;
}

/** Removes a goal for good. Its habits stay, since other goals may rely on them. */
export function deleteGoal(id: string) {
  update((d) => void (d.goals = d.goals.filter((g) => g.id !== id)));
}

/** Removes a habit for good: from every plan that used it and from the daily log. */
export function deleteHabit(id: string) {
  update((d) => {
    d.habits = d.habits.filter((h) => h.id !== id);
    for (const g of d.goals)
      for (const plan of Object.values(g.plans))
        for (const r of plan.risks) r.habitIds = r.habitIds.filter((x) => x !== id);
    for (const day of Object.values(d.log)) delete day[id];
  });
}

/** Removes one quarter's plan from a goal. A goal always keeps at least one plan. */
export function deleteQuarterPlan(goalId: string, quarter: string) {
  update((d) => {
    const g = d.goals.find((x) => x.id === goalId);
    if (!g || Object.keys(g.plans).length <= 1) return;
    delete g.plans[quarter];
  });
}

/** Current state without subscribing. For code outside React, such as account sync. */
export function getState(): AppState {
  load();
  return state;
}

/** Calls `cb` after every change to the app state, including ones made by this tab only. */
export function onChange(cb: () => void): () => void {
  listeners.add(cb);
  return () => void listeners.delete(cb);
}
