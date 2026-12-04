import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Check, Leaf } from "lucide-react";

import { BreatheDialog } from "@/components/app/breathe";
import { DayRing, Panel } from "@/components/app/bits";
import { Rhythm } from "@/components/app/rhythm";
import { Loading, Shell } from "@/components/app/shell";
import { Button } from "@/components/ui/button";
import { useAccount } from "@/lib/account";
import { isScheduled } from "@/lib/schedule";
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

function Today({ s }: { s: AppState }) {
  const t = today();
  const y = addDays(t, -1);
  const habits = activeHabits(s);
  const todays = habits.filter((h) => isScheduled(h, t));
  const resting = habits.filter((h) => !isScheduled(h, t));
  const goals = activeGoals(s);
  const { done, total } = dayStats(s, t);
  const account = useAccount();
  const hello = account.user?.name ? `hello ${account.user.name}` : "hello";
  const q = focusQuarter(goals, quarterOf(t));
  const risks = goals.reduce((n, g) => n + (g.plans[q]?.risks.length ?? 0), 0);
  const [down, setDown] = useState(false);
  const week = weekReport(s, t, 7);
  const weekKept = week.reduce((n, w) => n + w.kept, 0);
  const weekChances = week.reduce(
    (n, w) => n + w.days.filter((d) => d.state !== "none" && d.state !== "off").length,
    0,
  );

  return (
    <div className="space-y-14">
      <Panel className="relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-20 size-80 rounded-full bg-[radial-gradient(circle,var(--accent),transparent_65%)] opacity-70"
        />
        <div className="relative flex flex-col-reverse items-start justify-between gap-8 sm:flex-row sm:items-center">
          <div>
            <h1 className="font-display text-5xl font-semibold leading-[1.02] tracking-tight md:text-6xl">
              {goals.length ? hello : "Begin with one goal"}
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
                <Link to="/goals/new">Set your first goal</Link>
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
        <section aria-labelledby="today-habits">
          <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="today-habits" className="font-display text-3xl font-semibold">
              Today’s habits
            </h2>
            <BreatheDialog />
          </div>
          <div
            className={cn(
              "mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl px-5 py-4 transition-colors",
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
              {todays.map((h) => {
                const st = s.log[t]?.[h.id];
                const slipped = !st && h.created <= y && isScheduled(h, y) && !isDone(s, h.id, y);
                return (
                  <li
                    key={h.id}
                    className={cn(
                      "flex items-center gap-2 rounded-2xl border transition-colors",
                      st ? "border-primary/25 bg-secondary/70" : "border-border bg-card",
                    )}
                  >
                    <button
                      type="button"
                      aria-pressed={down && h.small ? st === "small" : st === "done"}
                      onClick={() => toggleHabit(h.id, t, down && h.small ? "small" : "done")}
                      className="flex min-w-0 flex-1 items-center gap-4 rounded-2xl p-4 text-left"
                    >
                      <span
                        aria-hidden="true"
                        className={cn(
                          "grid size-9 shrink-0 place-items-center rounded-full border-2 transition-colors",
                          st
                            ? "border-primary bg-primary text-primary-foreground"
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
                      </span>
                    </button>
                    {!down && h.small && st !== "done" && (
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-pressed={st === "small"}
                        onClick={() => toggleHabit(h.id, t, "small")}
                        className="mr-3 h-auto shrink-0 whitespace-normal py-2 text-left text-muted-foreground hover:text-foreground"
                      >
                        {st === "small" ? "Undo tiny version" : `Tiny: ${h.small}`}
                      </Button>
                    )}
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
            <p className="mt-6 font-display text-2xl text-secondary-foreground">
              That’s today. Rest well.
            </p>
          )}
        </section>
      )}

      {goals.length > 0 && (
        <section aria-labelledby="rhythm">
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
