import { useEffect, useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Check, Leaf, Sparkles } from "lucide-react";

import { BreatheDialog } from "@/components/app/breathe";
import { Pip, Plant, celebrate, centreOf, type Mood } from "@/components/app/fx";
import { DayRing, Panel } from "@/components/app/bits";
import { Rhythm } from "@/components/app/rhythm";
import { Loading, Shell } from "@/components/app/shell";
import { Button } from "@/components/ui/button";
import { useAccount } from "@/lib/account";
import { isScheduled } from "@/lib/schedule";
import { plantStage, streakOf, wins, type Win } from "@/lib/streaks";
import { dayStats, focusQuarter, isDone, weekReport } from "@/lib/stats";
import { activeGoals, activeHabits, toggleHabit, useApp, type AppState } from "@/lib/store";
import { addDays, quarterLabel, quarterOf, today } from "@/lib/time";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Today · One Step" },
      { name: "description", content: "Your habits for today, and where your goals stand." },
      { property: "og:title", content: "Today · One Step" },
      { property: "og:description", content: "Your habits for today, and where your goals stand." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: TodayPage,
});

function TodayPage() {
  const { s, ready } = useApp();
  return <Shell>{ready ? <Today s={s} /> : <Loading />}</Shell>;
}

/** One line from Pip, steady through the day so it doesn't flicker, and kind in every state. */
function pipSays(opts: { done: number; total: number; down: boolean; name: string; day: number }) {
  const { done, total, down, name, day } = opts;
  const pick = (a: string[]) => a[day % a.length] ?? "";
  if (down)
    return pick([
      "Rough day? The tiny version still counts. I mean it.",
      "Soft day. Do the small thing and call it a win.",
      "No heroics today. Small is plenty.",
    ]);
  if (total === 0) return "Nothing scheduled today. Rest is part of the plan.";
  if (done === total)
    return pick([
      `That's the whole day${name ? `, ${name}` : ""}. Go enjoy it.`,
      "All done. Look at you, quietly doing it again.",
      "Every habit kept. Rest well.",
    ]);
  if (done === 0)
    return pick([
      "One small step is enough to start.",
      "Pick the easiest one first. Momentum is sneaky.",
      "Ready when you are. No rush.",
    ]);
  return pick([
    `${done} down, ${total - done} to go. Nice and steady.`,
    "You're moving. Keep it small and keep going.",
    "Look at that. The day is already on your side.",
  ]);
}

const SEEN_KEY = "one-step:wins-seen";

/** Watches for newly earned wins, and celebrates each one exactly once. */
function useNewWin(all: Win[]): Win | null {
  const [fresh, setFresh] = useState<Win | null>(null);
  useEffect(() => {
    try {
      const earned = all.filter((w) => w.earned).map((w) => w.id);
      const raw = window.localStorage.getItem(SEEN_KEY);
      if (raw === null) {
        // First visit with this feature: wins you already had are not "new".
        window.localStorage.setItem(SEEN_KEY, JSON.stringify(earned));
        return;
      }
      const seen = JSON.parse(raw) as string[];
      const next = all.find((w) => w.earned && !seen.includes(w.id));
      if (!next) return;
      window.localStorage.setItem(SEEN_KEY, JSON.stringify([...seen, ...earned]));
      setFresh(next);
      celebrate({ big: true });
      const t = setTimeout(() => setFresh(null), 5200);
      return () => clearTimeout(t);
    } catch {
      return;
    }
  }, [all]);
  return fresh;
}

function Today({ s }: { s: AppState }) {
  const t = today();
  const y = addDays(t, -1);
  const habits = activeHabits(s);
  const todays = habits.filter((h) => isScheduled(h, t));
  const resting = habits.filter((h) => !isScheduled(h, t));
  const goals = activeGoals(s);
  const { done, total } = dayStats(s, t);
  const account = useAccount();
  const name = account.user?.name ?? "";
  const hello = name ? `hello ${name}` : "hello";
  const q = focusQuarter(goals, quarterOf(t));
  const risks = goals.reduce((n, g) => n + (g.plans[q]?.risks.length ?? 0), 0);
  const [down, setDown] = useState(false);
  const week = weekReport(s, t, 7);
  const weekKept = week.reduce((n, w) => n + w.kept, 0);
  const weekChances = week.reduce(
    (n, w) => n + w.days.filter((d) => d.state !== "none" && d.state !== "off").length,
    0,
  );
  const allWins = wins(s, t);
  const fresh = useNewWin(allWins);
  const mood: Mood = down
    ? "cozy"
    : total > 0 && done === total
      ? "cheer"
      : done > 0
        ? "happy"
        : "calm";
  const dayNum = Math.floor(new Date().getTime() / 86400000);
  const says = pipSays({ done, total, down, name, day: dayNum });
  const circles = useRef<Record<string, HTMLSpanElement | null>>({});

  const keep = (id: string, mode: "done" | "small") => {
    const was = s.log[t]?.[id];
    toggleHabit(id, t, mode);
    if (was === undefined) {
      const finishes = total > 0 && done + 1 === total;
      celebrate({ ...centreOf(circles.current[id] ?? null), big: false });
      if (finishes) window.setTimeout(() => celebrate({ big: true }), 250);
    }
  };

  return (
    <div className="space-y-14">
      <Panel className="rise relative overflow-hidden">
        <div
          aria-hidden="true"
          className="drift pointer-events-none absolute -right-16 -top-20 size-80 rounded-full bg-[radial-gradient(circle,var(--accent),transparent_65%)] opacity-70"
        />
        <div
          aria-hidden="true"
          className="drift pointer-events-none absolute -bottom-24 -left-10 size-72 rounded-full bg-[radial-gradient(circle,var(--sand),transparent_65%)] opacity-60 [animation-delay:-9s]"
        />
        <div className="relative flex flex-col-reverse items-start justify-between gap-8 sm:flex-row sm:items-center">
          <div className="min-w-0">
            {goals.length > 0 && (
              <div className="mb-5 flex items-end gap-3">
                <Pip mood={mood} className="size-20 shrink-0 md:size-24" />
                <p
                  role="status"
                  className="relative mb-3 max-w-xs rounded-2xl rounded-bl-sm bg-secondary px-4 py-2.5 text-[0.95rem] text-secondary-foreground"
                >
                  {says}
                </p>
              </div>
            )}
            <h1 className="font-display text-5xl font-semibold leading-[1.02] tracking-tight md:text-6xl">
              {goals.length ? (
                <>
                  {hello} <span className="wave">👋</span>
                </>
              ) : (
                "Begin with one goal"
              )}
            </h1>
            <p className="mt-4 max-w-md text-lg text-muted-foreground">
              {goals.length
                ? new Date().toLocaleDateString(undefined, {
                    weekday: "long",
                    month: "long",
                    day: "numeric",
                  }) + ". Keep today small and steady."
                : "Say what you want, name what could get in the way, and choose the habits that protect it."}
            </p>
            {!goals.length && (
              <Button asChild size="lg" className="mt-6 h-12 rounded-full px-8 text-base">
                <Link to="/goals/new" search={{ step: 1 }}>
                  Set your first goal
                </Link>
              </Button>
            )}
          </div>
          <div className="shrink-0">
            <DayRing done={done} total={total} />
          </div>
        </div>
      </Panel>

      {goals.length > 0 && <SaveNudge />}

      {goals.length > 0 && (
        <section aria-labelledby="today-habits" className="rise" style={{ ["--i" as string]: 2 }}>
          <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="today-habits" className="font-display text-3xl font-semibold">
              Today’s habits
            </h2>
            <BreatheDialog />
          </div>
          <div
            className={cn(
              "mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl px-5 py-4 transition-colors duration-500",
              down ? "bg-secondary" : "bg-secondary/50",
            )}
          >
            <p className="max-w-md text-[0.95rem]">
              {down
                ? "Small counts. Doing the tiny version is still keeping the habit."
                : "Feeling low today? Switch to the tiny version of each habit."}
            </p>
            <Button
              variant={down ? "default" : "secondary"}
              aria-pressed={down}
              onClick={() => setDown(!down)}
              className="gap-2 rounded-full"
            >
              <Leaf aria-hidden="true" />
              {down ? "Back to full habits" : "I’m down today"}
            </Button>
          </div>
          {habits.length === 0 ? (
            <p className="text-muted-foreground">
              No habits yet.{" "}
              <Link to="/habits" className="text-primary underline underline-offset-4">
                Add one
              </Link>{" "}
              to protect a goal.
            </p>
          ) : (
            <ul className="space-y-3">
              {todays.map((h, i) => {
                const st = s.log[t]?.[h.id];
                const slipped = !st && h.created <= y && isScheduled(h, y) && !isDone(s, h.id, y);
                const streak = streakOf(s, h, t);
                const mode = down && h.small ? "small" : "done";
                return (
                  <li
                    key={h.id}
                    className={cn(
                      "rise flex items-center gap-2 rounded-2xl border transition-[background-color,border-color,box-shadow] duration-500",
                      st
                        ? "border-primary/25 bg-secondary/70 shadow-[0_6px_24px_-14px_oklch(0.45_0.07_200/0.5)]"
                        : "border-border bg-card hover:border-primary/30",
                    )}
                    style={{ ["--i" as string]: i + 3 }}
                  >
                    <button
                      type="button"
                      aria-pressed={mode === "small" ? st === "small" : st === "done"}
                      onClick={() => keep(h.id, mode)}
                      className="flex min-w-0 flex-1 items-center gap-4 rounded-2xl p-4 text-left"
                    >
                      <span
                        ref={(el) => {
                          circles.current[h.id] = el;
                        }}
                        aria-hidden="true"
                        className={cn(
                          "grid size-9 shrink-0 place-items-center rounded-full border-2 transition-colors duration-300",
                          st
                            ? "pop border-primary bg-primary text-primary-foreground"
                            : "border-primary/40",
                        )}
                      >
                        {st && <Check className="size-5" />}
                      </span>
                      <span className="min-w-0">
                        <span className="block font-medium">
                          {down && h.small ? h.small : h.name}
                        </span>
                        {down && h.small && (
                          <span className="block text-sm text-muted-foreground">
                            Tiny version of: {h.name}
                          </span>
                        )}
                        {down && !h.small && (
                          <Link
                            to="/habits"
                            className="block text-sm text-primary underline underline-offset-4"
                          >
                            Add what you’ll do when you’re down
                          </Link>
                        )}
                        {!down && st === "small" && (
                          <span className="block text-sm text-muted-foreground">
                            Small version counted
                          </span>
                        )}
                        {slipped && (
                          <span className="block text-sm text-muted-foreground">
                            Yesterday slipped. Today is a fresh start.
                          </span>
                        )}
                        {streak >= 2 && (
                          <span className="mt-0.5 block text-sm text-primary">
                            {streak} days in a row
                          </span>
                        )}
                      </span>
                    </button>
                    {!down && h.small && st !== "done" && (
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-pressed={st === "small"}
                        onClick={() => keep(h.id, "small")}
                        className="h-auto shrink-0 whitespace-normal py-2 text-left text-muted-foreground hover:text-foreground"
                      >
                        {st === "small" ? "Undo tiny version" : `Tiny: ${h.small}`}
                      </Button>
                    )}
                    <span className="mr-3 hidden shrink-0 sm:block">
                      <Plant stage={plantStage(streak)} className="size-12" />
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
          {habits.length > 0 && todays.length === 0 && (
            <p className="font-display text-2xl text-secondary-foreground">
              Nothing is scheduled today. Rest well.
            </p>
          )}
          {resting.length > 0 && (
            <p className="mt-6 text-sm text-muted-foreground">
              Not today: {resting.map((h) => h.name).join(" · ")}
            </p>
          )}
          {total > 0 && done === total && (
            <p className="pop mt-6 font-display text-2xl text-secondary-foreground">
              That’s today. Rest well.
            </p>
          )}
        </section>
      )}

      {goals.length > 0 && habits.length > 0 && (
        <section aria-labelledby="wins" className="rise" style={{ ["--i" as string]: 4 }}>
          <div className="mb-6 flex items-baseline justify-between gap-3">
            <h2 id="wins" className="font-display text-3xl font-semibold">
              Your wins
            </h2>
            <p className="text-sm text-muted-foreground">
              {allWins.filter((w) => w.earned).length} of {allWins.length}
            </p>
          </div>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {allWins.map((w, i) => (
              <li
                key={w.id}
                title={w.hint}
                className={cn(
                  "lift rise rounded-2xl border p-4",
                  w.earned
                    ? "border-primary/25 bg-gradient-to-br from-secondary to-card"
                    : "border-dashed border-border bg-transparent text-muted-foreground",
                )}
                style={{ ["--i" as string]: i + 5 }}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "mb-3 grid size-10 place-items-center rounded-full",
                    w.earned ? "pop bg-primary text-primary-foreground" : "bg-muted",
                  )}
                >
                  <Sparkles className="size-5" />
                </span>
                <p className="font-medium leading-tight">{w.title}</p>
                <p className="mt-1 text-xs">{w.earned ? "Earned" : w.hint}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {goals.length > 0 && (
        <section aria-labelledby="rhythm" className="rise" style={{ ["--i" as string]: 6 }}>
          <h2 id="rhythm" className="mb-8 font-display text-3xl font-semibold">
            Where you are
          </h2>
          <Rhythm
            stops={[
              {
                name: "Year",
                line: `${goals.length} ${goals.length === 1 ? "goal" : "goals"} in view`,
              },
              {
                name: "Quarter",
                line: `${quarterLabel(q)}: ${risks} ${risks === 1 ? "risk" : "risks"} named`,
              },
              {
                name: "Month",
                line: `${habits.length} ${habits.length === 1 ? "habit" : "habits"} in practice`,
              },
              {
                name: "Week",
                line: weekChances
                  ? `${weekKept} of ${weekChances} habit-days kept in the last 7`
                  : "Your week fills in as you go",
              },
              {
                name: "Day",
                line: total ? `${done} of ${total} kept so far` : "No habits yet",
                here: true,
              },
            ]}
          />
        </section>
      )}

      {fresh && (
        <div
          role="status"
          className="pop fixed inset-x-4 bottom-24 z-50 mx-auto flex max-w-sm items-center gap-4 rounded-3xl border border-primary/20 bg-card px-5 py-4 shadow-[0_18px_50px_-20px_oklch(0.4_0.06_200/0.6)] md:bottom-10"
        >
          <span className="grid size-11 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground">
            <Sparkles className="size-5" aria-hidden="true" />
          </span>
          <span>
            <span className="block text-sm text-muted-foreground">New win</span>
            <span className="block font-display text-2xl font-semibold leading-tight">
              {fresh.title}
            </span>
          </span>
        </div>
      )}
    </div>
  );
}

const NUDGE_KEY = "one-step:nudge-dismissed";

/** A quiet, once-dismissible offer to keep goals safe. Never blocks anything. */
function SaveNudge() {
  const a = useAccount();
  const [hidden, setHidden] = useState(true);
  useEffect(() => {
    try {
      setHidden(window.localStorage.getItem(NUDGE_KEY) === "1");
    } catch {
      setHidden(false);
    }
  }, []);
  if (!a.ready || a.user || hidden) return null;
  return (
    <aside
      aria-label="Keep your goals safe"
      className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-secondary/60 px-6 py-5"
    >
      <p className="max-w-xl">
        Your goals are saved in this browser. Create a free account to keep them safe and on every
        device.
      </p>
      <div className="flex items-center gap-2">
        <Button asChild className="rounded-full">
          <Link to="/account" reloadDocument>Create account</Link>
        </Button>
        <Button
          variant="ghost"
          className="rounded-full text-muted-foreground"
          onClick={() => {
            try {
              window.localStorage.setItem(NUDGE_KEY, "1");
            } catch {
              // Not remembered; it will just ask again next visit.
            }
            setHidden(true);
          }}
        >
          Not now
        </Button>
      </div>
    </aside>
  );
}
