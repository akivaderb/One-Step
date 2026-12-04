import { createFileRoute, Link } from "@tanstack/react-router";
import { Check } from "lucide-react";

import { BreatheDialog } from "@/components/app/breathe";
import { DayRing, Panel } from "@/components/app/bits";
import { Rhythm } from "@/components/app/rhythm";
import { Loading, Shell } from "@/components/app/shell";
import { Button } from "@/components/ui/button";
import { dayStats, focusQuarter, isDone } from "@/lib/stats";
import { activeGoals, activeHabits, toggleHabit, useApp, type AppState } from "@/lib/store";
import { addDays, quarterLabel, quarterOf, today, weekStart } from "@/lib/time";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Today · One Step" },
      { name: "description", content: "Your habits for today, and where your goals stand." },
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
  const goals = activeGoals(s);
  const { done, total } = dayStats(s, t);
  const hour = new Date().getHours();
  const hello = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const q = focusQuarter(goals, quarterOf(t));
  const risks = goals.reduce((n, g) => n + (g.plans[q]?.risks.length ?? 0), 0);
  const reviewed = Boolean(s.weeks[weekStart(t)]?.commit || s.weeks[weekStart(t)]?.change);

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

      {goals.length > 0 && (
        <section aria-labelledby="today-habits">
          <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="today-habits" className="font-display text-3xl font-semibold">
              Today’s habits
            </h2>
            <BreatheDialog />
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
              {habits.map((h) => {
                const st = s.log[t]?.[h.id];
                const slipped = !st && h.created <= y && !isDone(s, h.id, y);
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
                      aria-pressed={st === "done"}
                      onClick={() => toggleHabit(h.id, t, "done")}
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
                        <span className="block font-medium">{h.name}</span>
                        {st === "small" && (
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
                    {h.small && st !== "done" && (
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-pressed={st === "small"}
                        onClick={() => toggleHabit(h.id, t, "small")}
                        className="mr-3 h-auto shrink-0 whitespace-normal py-2 text-left text-muted-foreground hover:text-foreground"
                      >
                        {st === "small" ? "Undo small version" : "Small version"}
                      </Button>
                    )}
                  </li>
                );
              })}
            </ul>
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
                line: reviewed ? "This week’s review is written" : "Review waits for Sunday",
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
