import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, X } from "lucide-react";

import { navigateOrLoad } from "@/lib/hard-navigate";

import {
  DIFFICULTIES,
  DIFFICULTY_HINT,
  Field,
  NativeSelect,
  Pills,
  STATUSES,
  SchedulePicker,
  categoryLabel,
  fieldClass,
} from "@/components/app/bits";
import { Loading, Shell } from "@/components/app/shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { keptInQuarter, planKey } from "@/lib/stats";
import { ConfirmDelete } from "@/components/app/confirm";
import { celebrate } from "@/components/app/fx";
import { ALL_DAYS } from "@/lib/schedule";
import { habitExample } from "@/lib/suggest";
import {
  MAX_HABITS,
  activeHabits,
  addHabitToRisk,
  deleteGoal,
  deleteQuarterPlan,
  addRisk,
  ensurePlan,
  linkHabit,
  unlinkHabit,
  updateGoal,
  useApp,
  type AppState,
  type Goal,
  type Status,
} from "@/lib/store";
import { nextQuarter, quarterLabel, quarterOf, today } from "@/lib/time";

export const Route = createFileRoute("/goals/$id")({
  head: () => ({
    meta: [
      { title: "Goal · One Step" },
      {
        name: "description",
        content: "Your goal, quarterly plans and the habits that protect it.",
      },
      { property: "og:title", content: "Goal · One Step" },
      {
        property: "og:description",
        content: "Your goal, quarterly plans and the habits that protect it.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: GoalPage,
});

function GoalPage() {
  const { id } = Route.useParams();
  const { s, ready } = useApp();
  const goal = s.goals.find((g) => g.id === id);
  return (
    <Shell>
      {!ready ? (
        <Loading />
      ) : !goal ? (
        <div>
          <p className="text-lg text-muted-foreground">This goal isn’t here anymore.</p>
          <Button asChild variant="link" className="px-0">
            <Link to="/goals">Back to goals</Link>
          </Button>
        </div>
      ) : (
        <GoalDetail s={s} goal={goal} />
      )}
    </Shell>
  );
}

function GoalDetail({ s, goal }: { s: AppState; goal: Goal }) {
  useEffect(() => {
    try {
      if (window.sessionStorage.getItem("one-step:just-began")) {
        window.sessionStorage.removeItem("one-step:just-began");
        celebrate({ big: true });
      }
    } catch {
      /* ignore */
    }
  }, []);
  const navigate = useNavigate();
  const current = quarterOf(today());
  const [picked, setPicked] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [note, setNote] = useState("");
  const qs = Object.keys(goal.plans).sort();
  const q = picked && goal.plans[picked] ? picked : planKey(goal, current);
  const plan = q ? goal.plans[q] : undefined;
  const latest = qs[qs.length - 1];
  const upcoming = latest ? nextQuarter(latest) : nextQuarter(current);
  // Planning reaches one quarter past today, so the button can't be clicked into the far future.
  const canPlanAhead = upcoming <= nextQuarter(current);

  return (
    <article className="max-w-3xl">
      <Button asChild variant="ghost" size="sm" className="-ml-3 mb-8 text-muted-foreground">
        <Link to="/goals">
          <ArrowLeft aria-hidden="true" />
          All goals
        </Link>
      </Button>

      <p className="text-sm text-muted-foreground">
        {categoryLabel(goal.category)} · {goal.year} ·{" "}
        {DIFFICULTIES.find((d) => d.value === goal.difficulty)?.label}
      </p>
      {editing ? (
        <div className="mt-4 space-y-6">
          <Field label="Goal" htmlFor="t">
            <Textarea
              id="t"
              rows={2}
              className={fieldClass}
              value={goal.title}
              onChange={(e) => updateGoal(goal.id, (g) => void (g.title = e.target.value))}
            />
          </Field>
          <Field label="How hard is it?">
            <Pills
              value={goal.difficulty}
              options={DIFFICULTIES}
              label="Difficulty"
              onChange={(d) => updateGoal(goal.id, (g) => void (g.difficulty = d))}
            />
            <p className="pt-1 text-sm text-muted-foreground">{DIFFICULTY_HINT[goal.difficulty]}</p>
          </Field>
          <Field label="Why" htmlFor="w">
            <Textarea
              id="w"
              rows={3}
              className={fieldClass}
              value={goal.why}
              onChange={(e) => updateGoal(goal.id, (g) => void (g.why = e.target.value))}
            />
          </Field>
          <Field label="Feeling or meaning" htmlFor="m">
            <Textarea
              id="m"
              rows={3}
              className={fieldClass}
              value={goal.meaning}
              onChange={(e) => updateGoal(goal.id, (g) => void (g.meaning = e.target.value))}
            />
          </Field>
          <Button variant="secondary" onClick={() => setEditing(false)}>
            Done editing
          </Button>
        </div>
      ) : (
        <>
          <h1 className="rise mt-2 font-display text-5xl font-semibold leading-[1.05] tracking-tight md:text-6xl">
            {goal.title}
          </h1>
          {(goal.why || goal.meaning) && (
            <div
              className="rise mt-8 grid gap-6 rounded-3xl bg-gradient-to-br from-secondary/70 to-card p-6 text-lg md:grid-cols-2"
              style={{ ["--i" as string]: 1 }}
            >
              {goal.why && (
                <div>
                  <h2 className="text-sm font-medium text-muted-foreground">Why</h2>
                  <p className="mt-1">{goal.why}</p>
                </div>
              )}
              {goal.meaning && (
                <div>
                  <h2 className="text-sm font-medium text-muted-foreground">When you get there</h2>
                  <p className="mt-1">{goal.meaning}</p>
                </div>
              )}
            </div>
          )}
          <Button
            variant="ghost"
            size="sm"
            className="-ml-3 mt-4 text-muted-foreground"
            onClick={() => setEditing(true)}
          >
            Edit goal
          </Button>
        </>
      )}

      <hr className="my-12 border-border" />

      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="font-display text-3xl font-semibold">{q ? quarterLabel(q) : "Plan"}</h2>
        <div className="flex flex-wrap items-center gap-3">
          {qs.length > 1 && (
            <Pills
              value={q ?? ""}
              label="Quarter"
              options={qs.map((x) => ({ value: x, label: quarterLabel(x) }))}
              onChange={setPicked}
            />
          )}
          {canPlanAhead && (
            <Button
              variant="outline"
              className="rounded-full"
              onClick={() => {
                ensurePlan(goal.id, upcoming, latest);
                setPicked(upcoming);
              }}
            >
              Plan {quarterLabel(upcoming)}
            </Button>
          )}
          {q && qs.length > 1 && (
            <ConfirmDelete
              title={`Remove ${quarterLabel(q)}?`}
              body="This quarter's target, reasons and check-in are removed. Your goal and its other quarters stay."
              action="Remove quarter"
              onConfirm={() => {
                deleteQuarterPlan(goal.id, q);
                setPicked(null);
              }}
              trigger={
                <Button variant="ghost" className="rounded-full text-muted-foreground">
                  Remove {quarterLabel(q)}
                </Button>
              }
            />
          )}
        </div>
      </div>

      {!q || !plan ? (
        <p className="mt-6 text-muted-foreground">No plan yet.</p>
      ) : (
        <div className="mt-8 space-y-12">
          <Field label="What would tell you this is on track?" htmlFor="target">
            <Textarea
              id="target"
              rows={2}
              className={fieldClass}
              value={plan.target}
              onChange={(e) =>
                updateGoal(
                  goal.id,
                  (g) => void (g.plans[q] && (g.plans[q].target = e.target.value)),
                )
              }
            />
          </Field>

          <section aria-labelledby="risks">
            <h3 id="risks" className="font-display text-2xl font-semibold">
              What could get in the way
            </h3>
            <p className="mt-1 text-muted-foreground">
              Each reason is covered by habits you will or won’t do.
            </p>
            {note && (
              <p role="status" className="mt-4 rounded-2xl bg-sand px-4 py-3 text-[0.95rem]">
                {note}
              </p>
            )}
            <ul className="mt-6 space-y-8">
              {plan.risks.map((r) => (
                <RiskRow key={r.id} s={s} goal={goal} q={q} riskId={r.id} onNote={setNote} />
              ))}
            </ul>
            <AddRisk onAdd={(t) => addRisk(goal.id, q, t)} />
          </section>

          <section aria-labelledby="checkin">
            <h3 id="checkin" className="font-display text-2xl font-semibold">
              Check-in
            </h3>
            <p className="mt-1 text-muted-foreground">
              Where do things stand for {quarterLabel(q)}?
            </p>
            <div className="mt-5 space-y-5">
              <Pills
                value={plan.status}
                allowEmpty
                label="Status"
                options={STATUSES}
                onChange={(v: Status | "") =>
                  updateGoal(goal.id, (g) => void (g.plans[q] && (g.plans[q].status = v)))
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
                    goal.id,
                    (g) => void (g.plans[q] && (g.plans[q].note = e.target.value)),
                  )
                }
              />
            </div>
          </section>
        </div>
      )}

      <hr className="my-12 border-border" />
      <Button
        variant="ghost"
        className="-ml-4 text-muted-foreground"
        onClick={() => {
          updateGoal(goal.id, (g) => void (g.archived = true));
          navigateOrLoad(() => navigate({ to: "/goals" }), "/goals");
        }}
      >
        Let this goal go
      </Button>
      <ConfirmDelete
        title="Delete this goal?"
        body="The goal, its plans and its check-ins are removed for good. Your habits stay, and so does your daily history."
        action="Delete goal"
        onConfirm={() => {
          deleteGoal(goal.id);
          navigateOrLoad(() => navigate({ to: "/goals" }), "/goals");
        }}
        trigger={
          <Button variant="ghost" className="text-muted-foreground">
            Delete goal
          </Button>
        }
      />
    </article>
  );
}

function AddRisk({ onAdd }: { onAdd: (t: string) => void }) {
  const [t, setT] = useState("");
  const add = () => {
    if (!t.trim()) return;
    onAdd(t);
    setT("");
  };
  return (
    <div className="mt-8 flex gap-3">
      <Input
        value={t}
        aria-label="Add a reason it could fail"
        placeholder="Add another reason it could fail"
        className={fieldClass + " h-12"}
        onChange={(e) => setT(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && add()}
      />
      <Button
        variant="secondary"
        onClick={add}
        disabled={!t.trim()}
        className="h-12 rounded-xl px-6"
      >
        Add
      </Button>
    </div>
  );
}

function RiskRow({
  s,
  goal,
  q,
  riskId,
  onNote,
}: {
  s: AppState;
  goal: Goal;
  q: string;
  riskId: string;
  onNote: (t: string) => void;
}) {
  const [t, setT] = useState("");
  const [sm, setSm] = useState("");
  const [days, setDays] = useState<number[]>(ALL_DAYS);
  const risk = goal.plans[q]?.risks.find((r) => r.id === riskId);
  if (!risk) return null;
  const habits = activeHabits(s);
  const linked = habits.filter((h) => risk.habitIds.includes(h.id));
  const reusable = habits.filter((h) => !risk.habitIds.includes(h.id));

  const add = () => {
    if (!t.trim() || !sm.trim()) return;
    if (!addHabitToRisk(goal.id, q, riskId, t, sm, days)) {
      onNote(
        `You’re tracking ${MAX_HABITS} habits. Reuse one you already have, or stop one on the Habits page.`,
      );
      return;
    }
    onNote("");
    setT("");
    setSm("");
    setDays(ALL_DAYS);
  };

  return (
    <li className="space-y-4 border-t border-border pt-6">
      <div className="flex items-start gap-3">
        <Input
          aria-label="Reason it could fail"
          value={risk.text}
          className={
            fieldClass +
            " h-auto border-0 bg-transparent px-0 font-display text-2xl font-semibold focus-visible:ring-0 md:text-2xl"
          }
          onChange={(e) =>
            updateGoal(goal.id, (g) => {
              const r = g.plans[q]?.risks.find((x) => x.id === riskId);
              if (r) r.text = e.target.value;
            })
          }
        />
        <Button
          variant="ghost"
          size="sm"
          className="shrink-0 text-muted-foreground"
          aria-label={`Remove reason: ${risk.text}`}
          onClick={() =>
            updateGoal(goal.id, (g) => {
              const p = g.plans[q];
              if (p) p.risks = p.risks.filter((x) => x.id !== riskId);
            })
          }
        >
          Remove
        </Button>
      </div>
      <p className="text-sm text-muted-foreground">
        {linked.length
          ? `Protected by ${linked.length} ${linked.length === 1 ? "habit" : "habits"}`
          : "No habit yet. Add one so this has something protecting it."}
      </p>
      {linked.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {linked.map((h) => (
            <li
              key={h.id}
              className="inline-flex items-center gap-1 rounded-full bg-secondary py-1.5 pl-4 pr-2 text-secondary-foreground"
            >
              {h.name}{" "}
              <span className="sr-only">, {keptInQuarter(s, h.id, q)} days kept this quarter</span>
              <button
                type="button"
                aria-label={`Remove habit: ${h.name}`}
                className="grid size-6 place-items-center rounded-full hover:bg-background/60"
                onClick={() => unlinkHabit(goal.id, q, riskId, h.id)}
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="space-y-3">
        <Input
          value={t}
          aria-label={`New habit for: ${risk.text}`}
          placeholder={"e.g. " + habitExample(risk.text, goal.title).name}
          className={fieldClass + " h-12"}
          onChange={(e) => setT(e.target.value)}
        />
        <Input
          value={sm}
          aria-label={`When you’re down, for the new habit on: ${risk.text}`}
          placeholder={"When I’m down, e.g. " + habitExample(risk.text, goal.title).small}
          className={fieldClass + " h-12"}
          onChange={(e) => setSm(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && add()}
        />
        <SchedulePicker value={days} onChange={setDays} />
        <Button
          variant="secondary"
          onClick={add}
          disabled={!t.trim() || !sm.trim()}
          className="h-12 rounded-xl px-6"
        >
          Add habit
        </Button>
      </div>
      {reusable.length > 0 && (
        <NativeSelect
          aria-label={`Use an existing habit for: ${risk.text}`}
          value=""
          onChange={(e) => e.target.value && linkHabit(goal.id, q, riskId, e.target.value)}
        >
          <option value="">Use a habit I already have</option>
          {reusable.map((h) => (
            <option key={h.id} value={h.id}>
              {h.name}
            </option>
          ))}
        </NativeSelect>
      )}
    </li>
  );
}
