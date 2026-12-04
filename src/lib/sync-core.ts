// The rules for keeping an account copy and this device's copy in step. Plain functions, no
// network, so every case can be tested. The wizard draft is never synced: it belongs to one device.

import type { AppState } from "./store";

export type Snapshot = Omit<AppState, "draft">;

export function forAccount(s: AppState): Snapshot {
  const { draft: _draft, ...rest } = s;
  void _draft;
  return rest;
}

export const hasContent = (s: Snapshot | AppState): boolean =>
  s.goals.length > 0 || s.habits.length > 0 || Object.keys(s.log).length > 0;

/** JSON with sorted keys, so two copies that differ only in key order compare equal. */
export function canon(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(canon).join(",")}]`;
  if (v && typeof v === "object") {
    const o = v as Record<string, unknown>;
    return `{${Object.keys(o)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${canon(o[k])}`)
      .join(",")}}`;
  }
  return JSON.stringify(v) ?? "null";
}

/** Small stable fingerprint of a snapshot. */
export function fingerprint(s: Snapshot): string {
  const text = canon(s);
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) | 0;
  return `${text.length}:${(h >>> 0).toString(36)}`;
}

export type Remote = { data: Snapshot; updatedAt: string };
/** What this device last agreed with the account: the account's timestamp, and our copy's fingerprint. */
export type Synced = { updatedAt: string; print: string } | null;

export type Plan = "nothing" | "upload" | "adopt" | "ask";

/**
 * What to do when comparing this device with the account.
 * - Nothing in either place: nothing to do.
 * - Only here: upload. Only in the account: take it.
 * - Both, and we last synced with exactly this account version: whichever side changed wins.
 * - Both, no shared history (first sign-in on a used device), or both changed: ask the person.
 */
export function plan(local: Snapshot, remote: Remote | null, synced: Synced): Plan {
  if (!remote) return hasContent(local) ? "upload" : "nothing";
  if (!hasContent(local)) return "adopt";
  if (canon(local) === canon(remote.data)) return "nothing";
  if (synced && same(synced.updatedAt, remote.updatedAt)) {
    return fingerprint(local) === synced.print ? "nothing" : "upload";
  }
  if (synced && fingerprint(local) === synced.print) return "adopt";
  return "ask";
}

const same = (a: string, b: string) => new Date(a).getTime() === new Date(b).getTime();

export function describe(s: Snapshot): string {
  const g = s.goals.filter((x) => !x.archived).length;
  const h = s.habits.filter((x) => x.active).length;
  return `${g} ${g === 1 ? "goal" : "goals"}, ${h} ${h === 1 ? "habit" : "habits"}`;
}
