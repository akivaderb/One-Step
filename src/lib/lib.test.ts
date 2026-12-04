import { beforeEach, describe, expect, it } from "vitest";

import { dayPercent, habitsForGoal, weeklySeries } from "./stats";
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
    expect(addHabitToRisk(id, "2027-Q1", "r1", "I will walk")).toBe(true);
    for (let i = 0; i < MAX_HABITS - 1; i++) addHabit(`h${i}`);
    expect(addHabitToRisk(id, "2027-Q1", "r1", "extra")).toBe(false);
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
