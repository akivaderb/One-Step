import { beforeEach, describe, expect, it } from "vitest";

import { isScheduled, scheduleLabel } from "./schedule";
import {
  dayPercent,
  dayStats,
  habitsForGoal,
  toughestWeekday,
  weekReport,
  weeklySeries,
} from "./stats";
import { suggestHabits, suggestRisks } from "./suggest";
import { firstOpenStep, stepProblem } from "./validate";
import {
  MAX_HABITS,
  addHabit,
  addHabitToRisk,
  blankDraft,
  ensurePlan,
  finishDraft,
  newId,
  patchDraft,
  replaceAll,
  toggleHabit,
  update,
  ensureDraft,
} from "./store";
import * as store from "./store";
import * as streak from "./streaks";
import {
  addDays,
  defaultPlanningQuarter,
  nextQuarter,
  prevQuarter,
  quarterOf,
  quarterRange,
  weekStart,
} from "./time";

const snap = () => {
  let out!: store.AppState;
  update((d) => void (out = d));
  return out;
};

describe("time", () => {
  it("rolls quarters over year ends", () => {
    expect(nextQuarter("2026-Q4")).toBe("2027-Q1");
    expect(prevQuarter("2027-Q1")).toBe("2026-Q4");
    expect(quarterOf("2026-12-03")).toBe("2026-Q4");
    expect(quarterRange("2027-Q1")).toEqual(["2027-01-01", "2027-03-31"]);
  });

  it("plans the next quarter during the last month of a quarter", () => {
    expect(defaultPlanningQuarter("2026-12-03")).toBe("2027-Q1");
    expect(defaultPlanningQuarter("2026-10-15")).toBe("2026-Q4");
  });

  it("starts weeks on Sunday", () => {
    expect(weekStart("2026-12-03")).toBe("2026-11-29");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });
});

describe("store and stats", () => {
  beforeEach(() => replaceAll({}));

  it("turns a draft into a goal with a quarter plan and new habits", () => {
    ensureDraft();
    const riskId = newId();
    const habitId = newId();
    patchDraft({
      ...blankDraft(),
      title: "Run a half marathon",
      quarter: "2027-Q1",
      target: "10 km without stopping",
      risks: [{ id: riskId, text: "Too tired", habitIds: [habitId] }],
      newHabits: [
        {
          id: habitId,
          name: "I will sleep 8 hours",
          small: "",
          active: true,
          created: "2026-12-01",
        },
      ],
    });
    const id = finishDraft();
    const s = snap();
    expect(id).toBeTruthy();
    expect(s.draft).toBeNull();
    expect(s.goals[0]?.year).toBe(2027);
    expect(s.goals[0]?.plans["2027-Q1"]?.risks[0]?.habitIds).toEqual([habitId]);
    expect(s.habits.map((h) => h.name)).toEqual(["I will sleep 8 hours"]);
    expect(s.goals[0] && habitsForGoal(s, s.goals[0], "2027-Q1").length).toBe(1);
  });

  it("caps active habits", () => {
    for (let i = 0; i < MAX_HABITS; i++) expect(addHabit(`h${i}`)).not.toBeNull();
    expect(addHabit("one too many")).toBeNull();
  });

  it("links a new habit to a risk, and refuses past the cap", () => {
    ensureDraft();
    patchDraft({ title: "g", quarter: "2027-Q1", risks: [{ id: "r1", text: "x", habitIds: [] }] });
    const id = finishDraft() as string;
    expect(addHabitToRisk(id, "2027-Q1", "r1", "I will walk", "5 minutes")).toBe(true);
    for (let i = 0; i < MAX_HABITS - 1; i++) addHabit(`h${i}`);
    expect(addHabitToRisk(id, "2027-Q1", "r1", "extra", "tiny")).toBe(false);
  });

  it("carries risks forward into a new quarter plan", () => {
    ensureDraft();
    patchDraft({
      title: "g",
      quarter: "2027-Q1",
      risks: [{ id: "r1", text: "x", habitIds: ["h"] }],
    });
    const id = finishDraft() as string;
    ensurePlan(id, "2027-Q2", "2027-Q1");
    const plan = snap().goals[0]?.plans["2027-Q2"];
    expect(plan?.risks[0]?.text).toBe("x");
    expect(plan?.risks[0]?.id).not.toBe("r1");
    expect(plan?.risks[0]?.habitIds).toEqual(["h"]);
  });

  it("counts a day's share and ignores habits that did not exist yet", () => {
    const a = addHabit("a");
    const b = addHabit("b");
    update((d) => void d.habits.forEach((h) => (h.created = "2026-12-01")));
    toggleHabit(a?.id ?? "", "2026-12-02", "done");
    toggleHabit(b?.id ?? "", "2026-12-02", "small");
    toggleHabit(b?.id ?? "", "2026-12-03", "done");
    expect(dayPercent(snap(), "2026-12-02")).toBe(100);
    expect(dayPercent(snap(), "2026-12-03")).toBe(50);
    expect(dayPercent(snap(), "2026-11-20")).toBeNull();
    toggleHabit(b?.id ?? "", "2026-12-03", "done");
    expect(dayPercent(snap(), "2026-12-03")).toBe(0);
  });

  it("builds eight weekly points", () => {
    expect(weeklySeries(snap(), 8, "2026-12-03")).toHaveLength(8);
  });
});

describe("weekly report from data", () => {
  it("reads skipped days, small days and the never-miss-twice pattern from the log", () => {
    const end = "2027-02-10";
    const h = {
      id: "h1",
      name: "I will sleep 8 hours",
      small: "In bed by 11",
      active: true,
      created: "2027-01-01",
    };
    const state: store.AppState = {
      goals: [],
      habits: [h],
      log: {
        "2027-02-04": { h1: "done" },
        "2027-02-05": { h1: "small" },
        "2027-02-08": { h1: "done" },
        "2027-02-09": { h1: "done" },
      },
      weeks: {},
      draft: null,
    };
    const r = weekReport(state, end, 7)[0]!;
    expect(r.days.map((d) => d.state)).toEqual([
      "done",
      "small",
      "skipped",
      "skipped",
      "done",
      "done",
      "open",
    ]);
    expect(r.kept).toBe(4);
    expect(r.smallDays).toBe(1);
    expect(r.missedTwice).toBe(true);
    expect(r.skipped).toEqual(["2027-02-06", "2027-02-07"]);
    expect(toughestWeekday(state, end, 8)).toBeNull();
  });
});

describe("wizard rules and suggestions", () => {
  const base = blankDraft();
  it("blocks every step until its fields are filled", () => {
    expect(stepProblem(1, base, [])).toMatch(/category/i);
    const d = {
      ...base,
      category: "business" as const,
      title: "Launch Freigh",
      difficulty: "hard" as const,
    };
    expect(stepProblem(1, d, [])).toBeNull();
    expect(stepProblem(2, d, [])).toMatch(/why/i);
    expect(firstOpenStep(d, [])).toBe(2);
  });
  it("needs a habit and a small version for every risk", () => {
    const hb = {
      id: "h",
      name: "I will sleep 8 hours",
      small: "",
      active: true,
      created: "2027-01-01",
    };
    const d = {
      ...base,
      risks: [{ id: "r", text: "I’m tired", habitIds: ["h"] }],
      newHabits: [hb],
    };
    expect(stepProblem(5, d, [hb])).toBeNull();
    expect(stepProblem(6, d, [hb])).toMatch(/small version/i);
    expect(stepProblem(6, d, [{ ...hb, small: "In bed by 11" }])).toBeNull();
    expect(stepProblem(5, { ...d, risks: [{ id: "r", text: "x", habitIds: [] }] }, [])).toMatch(
      /at least one habit/i,
    );
  });
  it("tailors ideas to what was written", () => {
    const run = suggestRisks({
      ...base,
      category: "personal",
      title: "Run a half marathon",
      risks: [],
    });
    expect(run.join(" ")).toMatch(/tired|weather|injured/i);
    const money = suggestRisks({
      ...base,
      category: "business",
      title: "Save $20,000 for inventory",
      risks: [],
    });
    expect(money.join(" ")).toMatch(/spend|bill/i);
    expect(suggestHabits("I’m too tired after work")[0]!.name).toMatch(/sleep/i);
  });
});

describe("habit schedules", () => {
  const h = {
    id: "w",
    name: "I will plan the day",
    small: "Write one task",
    active: true,
    created: "2027-01-01",
    days: [1, 2, 3, 4, 5],
  };
  it("only counts a weekday habit on weekdays", () => {
    const state: store.AppState = { goals: [], habits: [h], log: {}, weeks: {}, draft: null };
    expect(dayStats(state, "2027-02-08")).toEqual({ done: 0, total: 1 }); // Monday
    expect(dayStats(state, "2027-02-07")).toEqual({ done: 0, total: 0 }); // Sunday
  });
  it("shows weekend days as off and does not count them as skipped or as a missed pair", () => {
    const state: store.AppState = {
      goals: [],
      habits: [h],
      log: { "2027-02-05": { w: "done" }, "2027-02-08": { w: "done" } },
      weeks: {},
      draft: null,
    };
    const r = weekReport(state, "2027-02-10", 7)[0]!; // Thu Feb 4 .. Wed Feb 10
    expect(r.days.map((d) => d.state)).toEqual([
      "skipped",
      "done",
      "off",
      "off",
      "done",
      "skipped",
      "open",
    ]);
    expect(r.skipped).toEqual(["2027-02-04", "2027-02-09"]);
    expect(r.missedTwice).toBe(false);
  });
  it("labels schedules in words and treats old habits as every day", () => {
    expect(scheduleLabel([1, 2, 3, 4, 5])).toBe("Weekdays");
    expect(scheduleLabel([1, 3, 5])).toBe("Mon, Wed, Fri");
    expect(isScheduled({}, "2027-02-07")).toBe(true);
  });
});

describe("quarter plans", () => {
  it("removes a quarter but always keeps one", () => {
    ensureDraft();
    patchDraft({ title: "g", quarter: "2027-Q1", risks: [{ id: "r", text: "x", habitIds: [] }] });
    const id = finishDraft() as string;
    ensurePlan(id, "2027-Q2", "2027-Q1");
    store.deleteQuarterPlan(id, "2027-Q2");
    expect(Object.keys(snap().goals.find((g) => g.id === id)!.plans)).toEqual(["2027-Q1"]);
    store.deleteQuarterPlan(id, "2027-Q1");
    expect(Object.keys(snap().goals.find((g) => g.id === id)!.plans)).toEqual(["2027-Q1"]);
  });
});

describe("streaks and wins", () => {
  const mk = (
    days: number[] | undefined,
    log: Record<string, Record<string, "done" | "small">>,
  ) => {
    const h = {
      id: "h",
      name: "x",
      small: "y",
      active: true,
      created: "2027-02-01",
      ...(days ? { days } : {}),
    };
    return { h, state: { goals: [], habits: [h], log, weeks: {}, draft: null } as store.AppState };
  };
  it("counts a streak, and today being open does not break it", () => {
    const { h, state } = mk(undefined, {
      "2027-02-08": { h: "done" },
      "2027-02-09": { h: "small" },
    });
    expect(streak.streakOf(state, h, "2027-02-10")).toBe(2);
    expect(streak.streakOf(state, h, "2027-02-09")).toBe(2);
  });
  it("a missed day ends it", () => {
    const { h, state } = mk(undefined, {
      "2027-02-07": { h: "done" },
      "2027-02-09": { h: "done" },
    });
    expect(streak.streakOf(state, h, "2027-02-10")).toBe(1);
  });
  it("skips days the habit isn't scheduled", () => {
    // weekdays only: Fri Feb 5, Mon Feb 8 kept; the weekend between neither counts nor breaks
    const { h, state } = mk([1, 2, 3, 4, 5], {
      "2027-02-05": { h: "done" },
      "2027-02-08": { h: "done" },
    });
    expect(streak.streakOf(state, h, "2027-02-08")).toBe(2);
  });
  it("finds the best streak and the plant stage", () => {
    const log: Record<string, Record<string, "done">> = {};
    for (const d of ["2027-02-02", "2027-02-03", "2027-02-04", "2027-02-06"])
      log[d] = { h: "done" };
    const { h, state } = mk(undefined, log);
    expect(streak.bestStreak(state, h, "2027-02-10")).toBe(3);
    expect([0, 1, 3, 7, 21].map(streak.plantStage)).toEqual([0, 1, 2, 3, 4]);
  });
  it("awards wins from the log, including bouncing back after a miss", () => {
    const { state } = mk(undefined, { "2027-02-02": { h: "done" }, "2027-02-04": { h: "small" } });
    const got = Object.fromEntries(streak.wins(state, "2027-02-10").map((w) => [w.id, w.earned]));
    expect(got).toMatchObject({ first: true, tiny: true, bounce: true, three: false, week: false });
  });
});
