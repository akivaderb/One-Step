import { useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";

import { DaysChart, WeeksChart } from "@/components/app/charts";
import { DECISIONS, Pills, STATUSES, categoryLabel, fieldClass } from "@/components/app/bits";
import { Loading, PageHead, Shell } from "@/components/app/shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import {
  dayPercent,
  focusQuarter,
  habitsForGoal,
  keptInQuarter,
  toughestWeekday,
  weekReport,
  weeklySeries,
} from "@/lib/stats";
import {
  activeGoals,
  ensurePlan,
  updateGoal,
  useApp,
  type AppState,
  type Decision,
  type Goal,
  type Status,
} from "@/lib/store";
import {
  addDays,
  lastDays,
  nextQuarter,
  prevQuarter,
  quarterLabel,
  quarterOf,
  quartersOfYear,
  shortDate,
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
      { property: "og:title", content: "Review · One Step" },
      { property: "og:description", content: "Look back on the week, the quarter and the year." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ReviewPage,
});

function ReviewPage() {
  const { s, ready } = useApp();
  // The address only sets the opening tab: the editor preview can reset it, so the chosen tab
  // lives in page state and the address is updated as a courtesy.
  const { tab: linked } = Route.useSearch();
  const [tab, setTab] = useState<Tab>(linked);
  const navigate = useNavigate();
  return (
    <Shell>
      <PageHead title="Review" />
      {!ready ? (
        <Loading />
      ) : (
        <Tabs
          value={tab}
          onValueChange={(v) => {
            setTab(v as Tab);
            void navigate({ to: "/review", search: { tab: v as Tab }, replace: true });
          }}
        >
          <TabsList className="rise mb-10 h-auto rounded-full bg-secondary p-1">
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
  const days = lastDays(7).map((d) => ({ date: d, label: shortDay(d), pct: dayPercent(s, d) }));
  const weeks = weeklySeries(s, 8);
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

      {hasData && <Heatmap s={s} />}
      {hasData && <WeekReport s={s} />}
    </div>
  );
}

/** The last 20 weeks as a grid of days. Darker means more of that day's habits were kept. */
function Heatmap({ s }: { s: AppState }) {
  const t = today();
  const weeks = 20;
  const first = addDays(weekStart(t), -7 * (weeks - 1));
  const cols = Array.from({ length: weeks }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => addDays(first, w * 7 + d)),
  );
  const kept = cols.flat().filter((d) => d <= t && (dayPercent(s, d) ?? 0) > 0).length;
  const shade = (pct: number | null) =>
    pct === null
      ? "bg-primary/[0.04]"
      : pct === 0
        ? "bg-primary/[0.08]"
        : pct < 50
          ? "bg-primary/30"
          : pct < 100
            ? "bg-primary/60"
            : "bg-primary";
  return (
    <section aria-labelledby="heat" className="rise">
      <h2 id="heat" className="font-display text-2xl font-semibold">
        The last 20 weeks
      </h2>
      <p className="mb-5 mt-1 text-sm text-muted-foreground">
        {kept} days with at least one habit kept. Darker means more of the day.
      </p>
      <div className="overflow-x-auto pb-2">
        <div
          role="img"
          aria-label={`${kept} days with a habit kept in the last 20 weeks`}
          className="inline-grid grid-flow-col gap-1"
          style={{ gridTemplateRows: "repeat(7, 1fr)" }}
        >
          {cols.flat().map((d, i) => {
            const pct = d > t ? null : dayPercent(s, d);
            return (
              <span
                key={d}
                title={`${shortDate(d)}${pct === null ? "" : `: ${pct}%`}`}
                style={{ ["--i" as string]: Math.floor(i / 7) }}
                className={cn(
                  "pop size-4 rounded-[5px] [animation-delay:calc(var(--i)*30ms)] sm:size-5",
                  d > t ? "opacity-0" : shade(pct),
                  d === t && "ring-2 ring-primary/50 ring-offset-2 ring-offset-background",
                )}
              />
            );
          })}
        </div>
      </div>
    </section>
  );
}

const DAY_NAME = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** The Sunday review, read from what you logged: nothing to write. */
function WeekReport({ s }: { s: AppState }) {
  const t = today();
  const rows = weekReport(s, t, 7);
  const chances = rows.reduce(
    (n, r) => n + r.days.filter((d) => d.state !== "none" && d.state !== "off").length,
    0,
  );
  const kept = rows.reduce((n, r) => n + r.kept, 0);
  const tiny = rows.reduce((n, r) => n + r.smallDays, 0);
  const tough = toughestWeekday(s, t, 8);
  const slipped = rows.filter((r) => r.skipped.length >= 2);

  return (
    <section aria-labelledby="report" className="max-w-3xl">
      <h2 id="report" className="font-display text-3xl font-semibold">
        Your week
      </h2>
      <p className="mt-1 text-muted-foreground">
        Read from what you logged. There is nothing to write.
      </p>

      <dl className="mt-8 grid gap-6 sm:grid-cols-3">
        <div>
          <dt className="text-sm text-muted-foreground">Kept</dt>
          <dd className="font-display text-4xl font-semibold">
            {kept}
            <span className="text-2xl text-muted-foreground"> of {chances}</span>
          </dd>
        </div>
        <div>
          <dt className="text-sm text-muted-foreground">Tiny versions on down days</dt>
          <dd className="font-display text-4xl font-semibold">{tiny}</dd>
        </div>
        <div>
          <dt className="text-sm text-muted-foreground">Hardest day for you</dt>
          <dd className="font-display text-4xl font-semibold">
            {tough ? DAY_NAME[tough.day] : "No pattern yet"}
          </dd>
        </div>
      </dl>

      <ul className="mt-10 divide-y divide-border border-y border-border">
        {rows.map((r) => (
          <li key={r.habit.id} className="grid gap-4 py-6 md:grid-cols-[1fr_auto] md:items-center">
            <div>
              <h3 className="font-display text-2xl font-semibold leading-tight">{r.habit.name}</h3>
              <p className="mt-1 text-muted-foreground">
                {r.kept} of {r.days.filter((d) => d.state !== "none" && d.state !== "off").length}{" "}
                days
                {r.smallDays > 0 && ` · ${r.smallDays} tiny`}
              </p>
              {r.skipped.length > 0 && (
                <p className="mt-2 text-sm">
                  Skipped {r.skipped.map((d) => shortDay(d)).join(", ")}.
                  {r.missedTwice &&
                    " Two in a row happened. That’s the pattern to catch early, and the next day is the restart."}
                </p>
              )}
              {r.skipped.length === 0 && r.kept > 0 && (
                <p className="mt-2 text-sm">Nothing skipped.</p>
              )}
            </div>
            <ol className="flex gap-2" aria-label={`${r.habit.name}, last 7 days`}>
              {r.days.map((d) => (
                <li key={d.date} className="flex flex-col items-center gap-1.5">
                  <span
                    className={cn(
                      "grid size-7 place-items-center rounded-full",
                      d.state === "done" && "bg-primary",
                      d.state === "small" && "border-2 border-primary bg-secondary",
                      d.state === "skipped" && "bg-sand",
                      d.state === "open" && "border border-dashed border-primary/50",
                      d.state === "none" && "opacity-0",
                      d.state === "off" && "border border-dashed border-primary/25",
                    )}
                  >
                    {d.state === "small" && <span className="size-2 rounded-full bg-primary" />}
                    <span className="sr-only">
                      {shortDay(d.date)}:{" "}
                      {
                        {
                          done: "kept",
                          small: "tiny version",
                          skipped: "skipped",
                          open: "today",
                          none: "not started",
                          off: "not scheduled",
                        }[d.state]
                      }
                    </span>
                  </span>
                  <span aria-hidden="true" className="text-xs text-muted-foreground">
                    {shortDay(d.date).slice(0, 2)}
                  </span>
                </li>
              ))}
            </ol>
          </li>
        ))}
      </ul>

      <div className="mt-10 rounded-3xl bg-secondary/60 p-6 md:p-8">
        <h3 className="font-display text-2xl font-semibold">For next week</h3>
        <ul className="mt-3 space-y-2 text-[1.0625rem]">
          {slipped.length > 0 ? (
            slipped.map((r) => (
              <li key={r.habit.id}>
                <strong className="font-medium">{r.habit.name}</strong> slipped {r.skipped.length}{" "}
                times. On those days the tiny version is enough:{" "}
                <em className="not-italic text-muted-foreground">{r.habit.small}</em>
              </li>
            ))
          ) : (
            <li>Nothing slipped more than once. Keep the same plan.</li>
          )}
          {tough && (
            <li>
              {DAY_NAME[tough.day]} is where habits slip most ({tough.missed} of {tough.chances}{" "}
              over recent weeks). Decide now to use the tiny versions that day.
            </li>
          )}
        </ul>
      </div>
    </section>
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
