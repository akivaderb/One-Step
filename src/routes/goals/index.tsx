import { createFileRoute, Link } from "@tanstack/react-router";
import { Briefcase, GraduationCap, Heart, Plus } from "lucide-react";

import { DIFFICULTIES, categoryLabel, STATUSES } from "@/components/app/bits";
import { Pip } from "@/components/app/fx";
import { Loading, PageHead, Shell } from "@/components/app/shell";
import { Button } from "@/components/ui/button";
import { planKey, weekReport } from "@/lib/stats";
import { activeGoals, MAX_GOALS, useApp, type AppState, type Goal } from "@/lib/store";
import { quarterLabel, quarterOf, today } from "@/lib/time";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/goals/")({
  head: () => ({
    meta: [
      { title: "Goals · One Step" },
      { property: "og:title", content: "Goals · One Step" },
      {
        property: "og:description",
        content: "The goals you are working toward, and what protects each one.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      {
        name: "description",
        content: "The goals you are working toward, and what protects each one.",
      },
    ],
  }),
  component: GoalsPage,
});

function GoalsPage() {
  const { s, ready } = useApp();
  return <Shell>{ready ? <Goals s={s} /> : <Loading />}</Shell>;
}

const GLOW: Record<Goal["category"], string> = {
  personal: "bg-[radial-gradient(circle,var(--accent),transparent_65%)]",
  business: "bg-[radial-gradient(circle,var(--secondary),transparent_65%)]",
  educational: "bg-[radial-gradient(circle,var(--sand),transparent_65%)]",
};

const ICON = { personal: Heart, business: Briefcase, educational: GraduationCap } as const;

/** One goal as a card: what it is, why it matters, how it will feel, and how this week is going. */
function GoalCard({ s, g }: { s: AppState; g: Goal }) {
  const t = today();
  const key = planKey(g, quarterOf(t));
  const plan = key ? g.plans[key] : undefined;
  const ids = new Set(plan?.risks.flatMap((r) => r.habitIds) ?? []);
  const rows = weekReport(s, t, 7).filter((r) => ids.has(r.habit.id));
  const chances = rows.reduce(
    (n, r) => n + r.days.filter((d) => d.state !== "none" && d.state !== "off").length,
    0,
  );
  const kept = rows.reduce((n, r) => n + r.kept, 0);
  const pct = chances ? Math.round((kept / chances) * 100) : 0;
  const status = STATUSES.find((x) => x.value === plan?.status)?.label;
  const Icon = ICON[g.category];
  const difficulty = DIFFICULTIES.find((d) => d.value === g.difficulty)?.label;

  return (
    <Link
      to="/goals/$id"
      params={{ id: g.id }}
      className="group lift relative block overflow-hidden rounded-3xl border border-border bg-card p-6 hover:border-primary/30 hover:shadow-[0_18px_50px_-22px_oklch(0.4_0.06_200/0.45)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:p-9"
    >
      <div
        aria-hidden="true"
        className={cn(
          "drift pointer-events-none absolute -right-20 -top-24 size-80 rounded-full opacity-80",
          GLOW[g.category],
        )}
      />
      <div className="relative">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="inline-flex items-center gap-2 rounded-full bg-secondary px-3 py-1 text-secondary-foreground">
            <Icon
              aria-hidden="true"
              className="size-4 transition-transform duration-300 group-hover:scale-125 group-hover:-rotate-6"
            />
            {categoryLabel(g.category)}
          </span>
          {difficulty && <span className="text-muted-foreground">{difficulty}</span>}
          <span className="text-muted-foreground">· {g.year}</span>
          {status && (
            <span className="ml-auto rounded-full border border-border px-3 py-1 text-muted-foreground">
              {status}
            </span>
          )}
        </div>

        <h2 className="mt-5 max-w-2xl font-display text-4xl font-semibold leading-[1.08] tracking-tight transition-colors group-hover:text-primary md:text-5xl">
          {g.title}
        </h2>

        <div className="mt-8 grid gap-8 md:grid-cols-2 md:gap-12">
          <div>
            <h3 className="text-sm font-medium text-muted-foreground">Why I’m doing this</h3>
            <p className="mt-2 line-clamp-4 text-[1.0625rem] leading-relaxed">{g.why}</p>
          </div>
          <div>
            <h3 className="text-sm font-medium text-muted-foreground">How I’ll feel</h3>
            <p className="mt-2 line-clamp-4 font-display text-2xl italic leading-snug text-secondary-foreground">
              {g.meaning}
            </p>
          </div>
        </div>

        <div className="mt-8 grid gap-5 border-t border-border pt-6 md:grid-cols-[1fr_auto] md:items-end md:gap-12">
          <div>
            <p className="text-sm text-muted-foreground">
              {key ? quarterLabel(key) : "This quarter"}, on track means
            </p>
            <p className="mt-1">{plan?.target || "No target set yet."}</p>
          </div>
          <div className="md:w-64">
            <p className="flex justify-between gap-4 text-sm text-muted-foreground">
              <span>
                {ids.size} {ids.size === 1 ? "habit" : "habits"} protecting it
              </span>
              <span>{chances ? `${kept} of ${chances} this week` : "Starts soon"}</span>
            </p>
            <div
              className="mt-2 h-2 overflow-hidden rounded-full bg-primary/12"
              role="img"
              aria-label={
                chances ? `${kept} of ${chances} habit days kept this week` : "No habit days yet"
              }
            >
              <div
                className="grow-x h-full rounded-full bg-gradient-to-r from-[#1d6068] to-[#6fc1b6]"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        </div>
      </div>
    </Link>
  );
}

function Goals({ s }: { s: AppState }) {
  const goals = activeGoals(s);
  const full = goals.length >= MAX_GOALS;
  const archived = s.goals.filter((g) => g.archived);
  return (
    <div>
      <PageHead title="Goals">
        {full ? (
          <p className="max-w-xs text-sm text-muted-foreground">
            You have {MAX_GOALS} goals. Let one go to make room. Fewer goals means more of them get
            done.
          </p>
        ) : (
          <Button asChild className="h-11 rounded-full px-6">
            <Link to="/goals/new">
              <Plus aria-hidden="true" />
              New goal
            </Link>
          </Button>
        )}
      </PageHead>

      {goals.length === 0 ? (
        <div className="rise flex flex-col items-start gap-5 rounded-3xl border border-dashed border-primary/30 bg-card/60 p-8 sm:flex-row sm:items-center">
          <Pip mood="calm" className="size-24 shrink-0" />
          <div>
            <p className="font-display text-3xl font-semibold">Nothing here yet</p>
            <p className="mt-1 max-w-md text-lg text-muted-foreground">
              Your first goal takes about two minutes, one step at a time.
            </p>
          </div>
        </div>
      ) : (
        <ul className="space-y-6">
          {goals.map((g, i) => (
            <li key={g.id} className="rise" style={{ ["--i" as string]: i }}>
              <GoalCard s={s} g={g} />
            </li>
          ))}
        </ul>
      )}

      {archived.length > 0 && (
        <p className="mt-10 text-sm text-muted-foreground">
          {archived.length} {archived.length === 1 ? "goal" : "goals"} let go.
        </p>
      )}
    </div>
  );
}
