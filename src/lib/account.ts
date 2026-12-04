// Sign-in and keeping the account copy in step with this device. The app works fully without an
// account; signing in only adds a safe copy that follows the person to other devices.

import { useSyncExternalStore } from "react";

import { lovable } from "@/integrations/lovable";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import {
  describe,
  fingerprint,
  forAccount,
  plan,
  type Remote,
  type Snapshot,
  type Synced,
} from "./sync-core";
import { getState, onChange, replaceAll, type AppState } from "./store";

export type SyncStatus = "signed-out" | "checking" | "saving" | "saved" | "error" | "conflict";

export type Conflict = { remote: Remote; here: string; there: string };

type Acct = {
  ready: boolean;
  user: { id: string; email: string; name: string } | null;
  status: SyncStatus;
  savedAt: number;
  conflict: Conflict | null;
};

let acct: Acct = { ready: false, user: null, status: "signed-out", savedAt: 0, conflict: null };
const listeners = new Set<() => void>();
const set = (patch: Partial<Acct>) => {
  acct = { ...acct, ...patch };
  for (const l of listeners) l();
};
const SERVER: Acct = acct;

export function useAccount(): Acct {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => void listeners.delete(cb);
    },
    () => acct,
    () => SERVER,
  );
}

const syncKey = (uid: string) => `one-step:sync:${uid}`;
const BACKUP_KEY = "one-step:before-sync-backup";

function readSynced(uid: string): Synced {
  try {
    const raw = window.localStorage.getItem(syncKey(uid));
    return raw ? (JSON.parse(raw) as Synced) : null;
  } catch {
    return null;
  }
}
function writeSynced(uid: string, value: Synced) {
  try {
    if (value) window.localStorage.setItem(syncKey(uid), JSON.stringify(value));
    else window.localStorage.removeItem(syncKey(uid));
  } catch {
    // Without storage the app just compares again next time.
  }
}

let applying = false; // true while we write the account's copy into this device, so it isn't re-uploaded
let timer: ReturnType<typeof setTimeout> | undefined;
let busy: Promise<void> | null = null;
let started = false;

async function fetchRemote(uid: string): Promise<Remote | null> {
  const { data, error } = await supabase
    .from("user_data")
    .select("data, updated_at")
    .eq("user_id", uid)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const snap = data.data as unknown as Snapshot;
  return {
    data: {
      goals: snap.goals ?? [],
      habits: snap.habits ?? [],
      log: snap.log ?? {},
      weeks: snap.weeks ?? {},
    },
    updatedAt: data.updated_at ?? new Date(0).toISOString(),
  };
}

/** Writes this device's copy. Only replaces the account version we last saw, so another device's newer save is never overwritten. */
async function upload(uid: string, local: Snapshot, expected: string | null): Promise<boolean> {
  const stamp = new Date().toISOString();
  const payload = JSON.parse(JSON.stringify(local)) as NonNullable<Json>;
  if (expected === null) {
    const { error } = await supabase
      .from("user_data")
      .insert({ user_id: uid, data: payload, updated_at: stamp });
    if (error) {
      if (error.code === "23505") return false; // a row appeared meanwhile: compare again
      throw error;
    }
  } else {
    const { data, error } = await supabase
      .from("user_data")
      .update({ data: payload, updated_at: stamp })
      .eq("user_id", uid)
      .eq("updated_at", expected)
      .select("user_id");
    if (error) throw error;
    if (!data || data.length === 0) return false; // changed elsewhere since we looked
  }
  writeSynced(uid, { updatedAt: stamp, print: fingerprint(local) });
  return true;
}

function adopt(uid: string, remote: Remote) {
  const here = getState();
  if (forAccount(here).goals.length || forAccount(here).habits.length) {
    try {
      window.localStorage.setItem(BACKUP_KEY, JSON.stringify(forAccount(here)));
    } catch {
      // No room for a backup copy; the account copy is still the one being kept.
    }
  }
  applying = true;
  replaceAll({ ...remote.data, draft: here.draft });
  applying = false;
  writeSynced(uid, { updatedAt: remote.updatedAt, print: fingerprint(remote.data) });
}

/** Compares this device with the account and does the safe thing, or asks. */
async function reconcile(uid: string): Promise<void> {
  for (let attempt = 0; attempt < 3; attempt++) {
    const remote = await fetchRemote(uid);
    const local = forAccount(getState());
    const action = plan(local, remote, readSynced(uid));
    if (action === "nothing") {
      if (remote) writeSynced(uid, { updatedAt: remote.updatedAt, print: fingerprint(local) });
      return set({ status: "saved", savedAt: Date.now(), conflict: null });
    }
    if (action === "adopt" && remote) {
      adopt(uid, remote);
      return set({ status: "saved", savedAt: Date.now(), conflict: null });
    }
    if (action === "ask" && remote) {
      return set({
        status: "conflict",
        conflict: { remote, here: describe(local), there: describe(remote.data) },
      });
    }
    // upload
    if (await upload(uid, local, remote ? remote.updatedAt : null)) {
      return set({ status: "saved", savedAt: Date.now(), conflict: null });
    }
  }
  set({ status: "error" });
}

function run(task: () => Promise<void>): Promise<void> {
  const next = (busy ?? Promise.resolve()).then(task).catch((e: unknown) => {
    console.error("[sync]", e);
    set({ status: "error" });
  });
  busy = next.finally(() => {
    if (busy === next) busy = null;
  });
  return busy;
}

function schedule() {
  if (!acct.user || applying || acct.status === "conflict") return;
  clearTimeout(timer);
  set({ status: "saving" });
  const uid = acct.user.id;
  timer = setTimeout(() => void run(() => reconcile(uid)), 1500);
}

type SessionUser = {
  id: string;
  email?: string | undefined;
  user_metadata?: Record<string, unknown> | undefined;
};

/** A first name for the greeting: the name Google gave us, else the start of the email. */
function nameOf(u: SessionUser): string {
  const meta = u.user_metadata ?? {};
  const raw = [meta["given_name"], meta["full_name"], meta["name"]].find(
    (v): v is string => typeof v === "string" && v.trim().length > 0,
  );
  const first = (raw ?? (u.email ?? "").split("@")[0] ?? "").trim().split(/[\s._-]+/)[0] ?? "";
  return first ? first.charAt(0).toUpperCase() + first.slice(1) : "";
}

function onSession(user: SessionUser | null) {
  clearTimeout(timer);
  if (!user) return set({ user: null, status: "signed-out", conflict: null, ready: true });
  if (acct.user?.id === user.id) return set({ ready: true });
  set({
    user: { id: user.id, email: user.email ?? "", name: nameOf(user) },
    status: "checking",
    ready: true,
  });
  void run(() => reconcile(user.id));
}

/** Call once, from the root layout, in the browser. */
export function startAccount() {
  if (started || typeof window === "undefined") return;
  started = true;
  void supabase.auth.getSession().then(
    ({ data }) => onSession(data.session?.user ?? null),
    () => set({ ready: true }),
  );
  supabase.auth.onAuthStateChange((_event, session) => {
    // Never await Supabase calls inside this callback; hand off to the next turn.
    setTimeout(() => onSession(session?.user ?? null), 0);
  });
  onChange(schedule);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && acct.user && acct.status !== "conflict") {
      const uid = acct.user.id;
      void run(() => reconcile(uid));
    }
  });
}

export async function resolveConflict(choice: "account" | "device") {
  const c = acct.conflict;
  const uid = acct.user?.id;
  if (!c || !uid) return;
  set({ status: "checking", conflict: null });
  await run(async () => {
    if (choice === "account") {
      adopt(uid, c.remote);
      return set({ status: "saved", savedAt: Date.now() });
    }
    try {
      window.localStorage.setItem(BACKUP_KEY, JSON.stringify(c.remote.data));
    } catch {
      // No room for a backup copy; the choice still goes ahead.
    }
    const local = forAccount(getState());
    if (await upload(uid, local, c.remote.updatedAt)) {
      return set({ status: "saved", savedAt: Date.now() });
    }
    await reconcile(uid);
  });
}

export const retrySync = () => {
  const uid = acct.user?.id;
  if (uid) void run(() => reconcile(uid));
};

export type AuthResult = { ok: true; note?: string } | { ok: false; message: string };

const friendly = (m: string): string =>
  /invalid login/i.test(m)
    ? "That email and password don’t match."
    : /already registered|already been registered/i.test(m)
      ? "There’s already an account with that email. Try signing in."
      : /password/i.test(m) && /(short|least|weak|characters)/i.test(m)
        ? "Choose a longer password, at least 8 characters."
        : /rate|too many/i.test(m)
          ? "Too many tries. Wait a minute and try again."
          : "Something went wrong. Check your connection and try again.";

export async function signIn(email: string, password: string): Promise<AuthResult> {
  const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
  return error ? { ok: false, message: friendly(error.message) } : { ok: true };
}

export async function signUp(email: string, password: string): Promise<AuthResult> {
  const { data, error } = await supabase.auth.signUp({
    email: email.trim(),
    password,
    options: { emailRedirectTo: window.location.origin },
  });
  if (error) return { ok: false, message: friendly(error.message) };
  if (!data.session) {
    return { ok: true, note: "Check your email for a link to confirm your account, then sign in." };
  }
  return { ok: true };
}

export async function signInWithGoogle(): Promise<AuthResult> {
  const result = await lovable.auth.signInWithOAuth("google", {
    redirect_uri: window.location.origin,
  });
  if (result.error) return { ok: false, message: "Google sign-in didn’t finish. Try again." };
  return { ok: true };
}

export async function sendReset(email: string): Promise<AuthResult> {
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
    redirectTo: `${window.location.origin}/reset-password`,
  });
  return error
    ? { ok: false, message: friendly(error.message) }
    : { ok: true, note: "If that email has an account, a reset link is on its way." };
}

export async function setNewPassword(password: string): Promise<AuthResult> {
  const { error } = await supabase.auth.updateUser({ password });
  return error ? { ok: false, message: friendly(error.message) } : { ok: true };
}

/**
 * Signs out. This device's copy is cleared so the next person on it starts clean, but only when
 * the account is confirmed to hold the latest version. Otherwise it stays, so nothing is lost.
 */
export async function signOut(): Promise<{ cleared: boolean }> {
  clearTimeout(timer);
  const uid = acct.user?.id;
  if (uid) await run(() => reconcile(uid)); // a last save, so nothing typed a moment ago is lost
  const safe = acct.status === "saved";
  await supabase.auth.signOut();
  if (uid && safe) {
    writeSynced(uid, null);
    applying = true;
    replaceAll({});
    applying = false;
  }
  set({ user: null, status: "signed-out", conflict: null });
  return { cleared: safe };
}

export type { AppState };
