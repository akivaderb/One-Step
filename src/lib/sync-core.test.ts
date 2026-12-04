import { describe, expect, it } from "vitest";

import { canon, fingerprint, plan, type Remote, type Snapshot } from "./sync-core";

const empty: Snapshot = { goals: [], habits: [], log: {}, weeks: {} };
const habit = (id: string) => ({
  id,
  name: id,
  small: "tiny",
  active: true,
  created: "2027-01-01",
});
const withHabit = (id: string): Snapshot => ({ ...empty, habits: [habit(id)] });
const remote = (data: Snapshot, updatedAt = "2027-02-01T10:00:00.000Z"): Remote => ({
  data,
  updatedAt,
});

describe("account sync rules", () => {
  it("does nothing when neither side has anything", () => {
    expect(plan(empty, null, null)).toBe("nothing");
    expect(plan(empty, remote(empty), null)).toBe("adopt");
  });
  it("uploads when only this device has goals, and adopts when only the account does", () => {
    expect(plan(withHabit("a"), null, null)).toBe("upload");
    expect(plan(empty, remote(withHabit("a")), null)).toBe("adopt");
  });
  it("treats copies that differ only in key order as the same", () => {
    const a = { x: 1, y: { b: 2, a: 1 } };
    const b = { y: { a: 1, b: 2 }, x: 1 };
    expect(canon(a)).toBe(canon(b));
    expect(plan(withHabit("a"), remote(JSON.parse(canon(withHabit("a")))), null)).toBe("nothing");
  });
  it("asks when both sides have different goals and no shared history", () => {
    expect(plan(withHabit("a"), remote(withHabit("b")), null)).toBe("ask");
  });
  it("uploads when only this device changed since the last sync", () => {
    const synced = { updatedAt: "2027-02-01T10:00:00.000Z", print: fingerprint(withHabit("a")) };
    expect(plan(withHabit("b"), remote(withHabit("a"), "2027-02-01T10:00:00+00:00"), synced)).toBe(
      "upload",
    );
  });
  it("adopts when only the account changed since the last sync", () => {
    const synced = { updatedAt: "2027-02-01T10:00:00.000Z", print: fingerprint(withHabit("a")) };
    expect(plan(withHabit("a"), remote(withHabit("b"), "2027-02-02T09:00:00.000Z"), synced)).toBe(
      "adopt",
    );
  });
  it("asks when both changed since the last sync", () => {
    const synced = { updatedAt: "2027-02-01T10:00:00.000Z", print: fingerprint(withHabit("a")) };
    expect(plan(withHabit("c"), remote(withHabit("b"), "2027-02-02T09:00:00.000Z"), synced)).toBe(
      "ask",
    );
  });
});
