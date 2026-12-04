import { createFileRoute, Link } from "@tanstack/react-router";
import { Plus } from "lucide-react";

import { categoryLabel, STATUSES } from "@/components/app/bits";
import { Loading, PageHead, Shell } from "@/components/app/shell";
import { Button } from "@/components/ui/button";
import { planKey } from "@/lib/stats";
import { activeGoals, MAX_GOALS, useApp, type AppState } from "@/lib/store";
import { quarterLabel, quarterOf, today } from "@/lib/time";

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

function Goals({ s }: { s: AppState }) {
  const goals = activeGoals(s);
  const full = goals.length >= MAX_GOALS;
  const q = quarterOf(today());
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
            <Link to="/goals/new" search={{ step: 1 }}>
              <Plus aria-hidden="true" />
              New goal
            </Link>
          </Button>
        )}
      </PageHead>

      {goals.length === 0 ? (
        <p className="max-w-md text-lg text-muted-foreground">
          No goals yet. Your first one takes about two minutes, one step at a time.
        </p>
      ) : (
        <ul className="divide-y divide-border border-y border-border">
          {goals.map((g) => {
            const key = planKey(g, q);
            const plan = key ? g.plans[key] : undefined;
            const habitCount = new Set(plan?.risks.flatMap((r) => r.habitIds) ?? []).size;
            const status = key
              ? STATUSES.find((x) => x.value === g.plans[key]?.status)?.label
              : undefined;
            return (
              <li key={g.id}>
                <Link
                  to="/goals/$id"
                  params={{ id: g.id }}
                  className="group grid gap-2 py-7 md:grid-cols-[1fr_auto] md:items-baseline md:gap-8"
                >
                  <div>
                    <p className="text-sm text-muted-foreground">
                      {categoryLabel(g.category)} · {g.year}
                    </p>
                    <h2 className="mt-1 font-display text-3xl font-semibold leading-tight group-hover:text-primary">
                      {g.title}
                    </h2>
                    {plan?.target ? (
                      <p className="mt-2 max-w-xl text-muted-foreground">
                        {key ? quarterLabel(key) : ""} target: {plan.target}
                      </p>
                    ) : null}
                  </div>
                  <p className="text-sm text-muted-foreground md:text-right">
                    {plan?.risks.length ?? 0} {(plan?.risks.length ?? 0) === 1 ? "risk" : "risks"} ·{" "}
                    {habitCount} {habitCount === 1 ? "habit" : "habits"}
                    {status ? ` · ${status}` : ""}
                  </p>
                </Link>
              </li>
            );
          })}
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
