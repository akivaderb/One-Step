import { useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";

import { DaysChart, WeeksChart } from "@/components/app/charts";
import { DECISIONS, Pills, STATUSES, categoryLabel, fieldClass } from "@/components/app/bits";
import { Loading, PageHead, Shell } from "@/components/app/shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { dayPercent, focusQuarter, habitsForGoal, keptInQuarter, weeklySeries } from "@/lib/stats";
import {
  activeGoals,
  ensurePlan,
  update,
  updateGoal,
  useApp,
  type AppState,
  type Decision,
  type Goal,
  type Status,
  type WeekReview,
} from "@/lib/store";
import {
  lastDays,
  nextQuarter,
  prevQuarter,
  quarterLabel,
  quarterOf,
  quartersOfYear,
  shortDay,
  today,
  weekStart,
} from "@/lib/time";
import { cn } from "@/lib/utils";

type Tab = "week" | "quarter" | "year";

export const Route = createFileRoute("/review")({
  validateSearch: (search: Record<string, unknown>): { tab: Tab } => {
    const t = search["tab"];
    return { tab: t === "quarter" || t === "year" ? t : "week" };
  },
  head: () => ({
    meta: [
      { title: "Review · One Step" },
      { name: "description", content: "Look back on the week, the quarter and the year." },
    ],
  }),
  component: ReviewPage,
});

function ReviewPage() {
  const { s, ready } = useApp();
  const { tab } = Route.useSearch();
  const navigate = useNavigate();
  return (
    <Shell>
      <PageHead title="Review" />
      {!ready ? (
        <Loading />
      ) : (
        <Tabs
          value={tab}
          onValueChange={(v) => void navigate({ to: "/review", search: { tab: v as Tab } })}
        >
          <TabsList className="mb-10 h-auto rounded-full bg-secondary p-1">
            {(["week", "quarter", "year"] as const).map((t) => (
              <TabsTrigger
                key={t}
                value={t}
                className="rounded-full px-6 py-2 text-base capitalize data-[state=active]:bg-card"
              >
                {t}
              </TabsTrigger>
            ))}
          </TabsList>
          {tab === "week" && <Week s={s} />}
          {tab === "quarter" && <Quarter s={s} />}
          {tab === "year" && <Year s={s} />}
        </Tabs>
      )}
    </Shell>
  );
}

function Week({ s }: { s: AppState }) {
  const t = today();
  const wk = weekStart(t);
  const review: WeekReview = s.weeks[wk] ?? { commit: "", slipped: "", change: "" };
  const days = lastDays(7).map((d) => ({ date: d, label: shortDay(d), pct: dayPercent(s, d) }));
  const weeks = weeklySeries(s, 8);
  const set = (k: keyof WeekReview, v: string) =>
    update(
      (d) =>
        void (d.weeks[wk] = {
          ...(d.weeks[wk] ?? { commit: "", slipped: "", change: "" }),
          [k]: v,
        }),
    );
  const hasData = s.habits.some((h) => h.active);

  return (
    <div className="space-y-16">
      {hasData ? (
        <div className="grid gap-12 md:grid-cols-2">
          <section aria-labelledby="days">
            <h2 id="days" className="font-display text-2xl font-semibold">
              The last 7 days
            </h2>
            <p className="mb-4 mt-1 text-sm text-muted-foreground">
              Share of your habits kept each day.
            </p>
            <DaysChart data={days} />
          </section>
          <section aria-labelledby="weeks">
            <h2 id="weeks" className="font-display text-2xl font-semibold">
              The last 8 weeks
            </h2>
            <p className="mb-4 mt-1 text-sm text-muted-foreground">
              Average share kept, week by week.
            </p>
            <WeeksChart data={weeks} />
          </section>
        </div>
      ) : (
        <p className="text-muted-foreground">
          Your charts appear once you have a habit and a day or two of keeping it.
        </p>
      )}

      <section aria-labelledby="sunday" className="max-w-2xl">
        <h2 id="sunday" className="font-display text-3xl font-semibold">
          Sunday review
        </h2>
        <p className="mt-1 text-muted-foreground">Fifteen minutes. Write it down.</p>
        <div className="mt-8 space-y-7">
          {(
            [
              ["commit", "What did I commit to?"],
              ["slipped", "What slipped more than once?"],
              ["change", "What would I change?"],
            ] as const
          ).map(([k, label]) => (
            <div key={k} className="space-y-2">
              <label htmlFor={k} className="text-base font-medium">
                {label}
              </label>
              <Textarea
                id={k}
                rows={3}
                className={fieldClass}
                value={review[k]}
                onChange={(e) => set(k, e.target.value)}
              />
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function Quarter({ s }: { s: AppState }) {
  const current = quarterOf(today());
  const goals = activeGoals(s);
  const [q, setQ] = useState(() => focusQuarter(goals, current));
  const next = nextQuarter(q);

  return (
    <div className="max-w-3xl">
      <Pills
        value={q}
        label="Quarter"
        options={[prevQuarter(current), current, nextQuarter(current)].map((x) => ({
          value: x,
          label: quarterLabel(x),
        }))}
        onChange={setQ}
      />
      {goals.length === 0 && <p className="mt-10 text-muted-foreground">No goals to review yet.</p>}
      <div className="mt-10 space-y-14">
        {goals.map((g) => {
          const plan = g.plans[q];
          const habits = habitsForGoal(s, g, q);
          return (
            <section key={g.id} className="border-t border-border pt-8" aria-label={g.title}>
              <p className="text-sm text-muted-foreground">{categoryLabel(g.category)}</p>
              <h2 className="mt-1 font-display text-3xl font-semibold leading-tight">{g.title}</h2>
              {!plan ? (
                <div className="mt-5">
                  <p className="text-muted-foreground">No plan for {quarterLabel(q)} yet.</p>
                  <Button
                    variant="secondary"
                    className="mt-3 rounded-full"
                    onClick={() =>
                      ensurePlan(
                        g.id,
                        q,
                        Object.keys(g.plans)
                          .sort()
                          .filter((k) => k < q)
                          .pop() ?? Object.keys(g.plans).sort()[0],
                      )
                    }
                  >
                    Start {quarterLabel(q)} from the last plan
                  </Button>
                </div>
              ) : (
                <div className="mt-6 space-y-6">
                  <div>
                    <h3 className="text-sm font-medium text-muted-foreground">Target</h3>
                    <p className="mt-1">{plan.target || "No target set."}</p>
                  </div>
                  <div>
                    <h3 className="text-sm font-medium text-muted-foreground">What protected it</h3>
                    {habits.length ? (
                      <ul className="mt-2 space-y-1">
                        {habits.map((h) => (
                          <li key={h.id}>
                            {h.name}{" "}
                            <span className="text-muted-foreground">
                              · {keptInQuarter(s, h.id, q)} days kept
                            </span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="mt-1 text-muted-foreground">No habits linked yet.</p>
                    )}
                  </div>
                  <div className="space-y-3">
                    <h3 className="text-sm font-medium text-muted-foreground">Where are we?</h3>
                    <Pills
                      value={plan.status}
                      allowEmpty
                      label="Status"
                      options={STATUSES}
                      onChange={(v: Status | "") =>
                        updateGoal(g.id, (x) => void (x.plans[q] && (x.plans[q].status = v)))
                      }
                    />
                    <Textarea
                      rows={3}
                      aria-label="What happened"
                      placeholder="What happened this quarter?"
                      className={fieldClass}
                      value={plan.note}
                      onChange={(e) =>
                        updateGoal(
                          g.id,
                          (x) => void (x.plans[q] && (x.plans[q].note = e.target.value)),
                        )
                      }
                    />
                  </div>
                  <NextTarget goal={g} next={next} from={q} />
                </div>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}

/** Writing the next quarter's target starts its plan, with this quarter's risks carried over. */
function NextTarget({ goal, next, from }: { goal: Goal; next: string; from: string }) {
  const plan = goal.plans[next];
  return (
    <div className="space-y-2">
      <label htmlFor={`next-${goal.id}`} className="text-base font-medium">
        What should {quarterLabel(next)} look like?
      </label>
      <Input
        id={`next-${goal.id}`}
        className={fieldClass + " h-12"}
        value={plan?.target ?? ""}
        placeholder="Next quarter’s target"
        onChange={(e) => {
          ensurePlan(goal.id, next, from);
          updateGoal(
            goal.id,
            (g) => void (g.plans[next] && (g.plans[next].target = e.target.value)),
          );
        }}
      />
      {!plan && (
        <p className="text-sm text-muted-foreground">
          Typing here starts a plan that carries over this quarter’s risks and habits.
        </p>
      )}
    </div>
  );
}

function Year({ s }: { s: AppState }) {
  const now = new Date().getFullYear();
  const years = Array.from(new Set([now, now + 1, ...s.goals.map((g) => g.year)])).sort();
  const [year, setYear] = useState(
    years.includes(now) && s.goals.some((g) => g.year === now) ? now : (s.goals[0]?.year ?? now),
  );
  const goals = activeGoals(s);

  return (
    <div className="max-w-3xl">
      <Pills
        value={String(year)}
        label="Year"
        options={years.map((y) => ({ value: String(y), label: String(y) }))}
        onChange={(v) => setYear(Number(v))}
      />
      {goals.length === 0 && <p className="mt-10 text-muted-foreground">No goals yet.</p>}
      <div className="mt-10 space-y-14">
        {goals.map((g) => (
          <section key={g.id} aria-label={g.title} className="border-t border-border pt-8">
            <h2 className="font-display text-3xl font-semibold leading-tight">{g.title}</h2>
            <ol
              className="mt-6 grid grid-cols-2 gap-2 md:grid-cols-4"
              aria-label={`Quarters of ${year}`}
            >
              {quartersOfYear(year).map((q) => {
                const p = g.plans[q];
                const st = STATUSES.find((x) => x.value === p?.status)?.label;
                return (
                  <li
                    key={q}
                    className={cn(
                      "rounded-2xl px-4 py-3",
                      p?.status === "ontrack" && "bg-primary text-primary-foreground",
                      p?.status === "behind" && "bg-sand",
                      p?.status === "stalled" && "bg-muted text-muted-foreground",
                      !p?.status && "border border-dashed border-border text-muted-foreground",
                    )}
                  >
                    <p className="font-display text-xl font-semibold">
                      {quarterLabel(q).split(" ")[0]}
                    </p>
                    <p className="text-sm">{st ?? (p ? "Not checked in" : "No plan")}</p>
                  </li>
                );
              })}
            </ol>
            <div className="mt-6 space-y-3">
              <h3 className="text-sm font-medium text-muted-foreground">For {year}</h3>
              <Pills
                value={g.decisions[String(year)] ?? ""}
                allowEmpty
                label={`Decision for ${year}`}
                options={DECISIONS}
                onChange={(v: Decision | "") => {
                  updateGoal(g.id, (x) => {
                    if (v) x.decisions[String(year)] = v;
                    else delete x.decisions[String(year)];
                    if (v === "archive") x.archived = true;
                  });
                }}
              />
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
