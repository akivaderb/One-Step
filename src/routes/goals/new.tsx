import { useEffect, useRef, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, Check, X } from "lucide-react";

import {
  CATEGORIES,
  DIFFICULTIES,
  DIFFICULTY_HINT,
  Field,
  NativeSelect,
  Pills,
  SchedulePicker,
  fieldClass,
} from "@/components/app/bits";
import { Wordmark } from "@/components/app/shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  MAX_GOALS,
  MAX_HABITS,
  activeGoals,
  activeHabits,
  discardDraft,
  ensureDraft,
  finishDraft,
  newId,
  patchDraft,
  updateHabit,
  useApp,
  type AppState,
  type Draft,
  type Habit,
} from "@/lib/store";
import { ALL_DAYS, daysOf, scheduleLabel } from "@/lib/schedule";
import {
  goalPlaceholder,
  habitExample,
  riskExample,
  targetExample,
  whyPrompt,
} from "@/lib/suggest";
import { nextQuarter, quarterLabel, quarterOf, today } from "@/lib/time";
import { firstOpenStep, stepProblem } from "@/lib/validate";
import { hardNavigate, navigateOrLoad } from "@/lib/hard-navigate";

export const Route = createFileRoute("/goals/new")({
  validateSearch: (search: Record<string, unknown>): { step: number } => {
    const n = Math.round(Number(search["step"]));
    return { step: Number.isFinite(n) ? Math.min(7, Math.max(1, n)) : 1 };
  },
  head: () => ({
    meta: [
      { title: "New goal · One Step" },
      { name: "description", content: "Set a goal one step at a time." },
      { property: "og:title", content: "New goal · One Step" },
      { property: "og:description", content: "Set a goal one step at a time." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: NewGoalPage,
});

const STEPS = ["Goal", "Why", "Quarter", "Risks", "Habits", "Down days", "Begin"] as const;
const LAST = STEPS.length;

function NewGoalPage() {
  const { s, ready } = useApp();
  const { step } = Route.useSearch();
  const navigate = useNavigate();
  const draft = s.draft;
  // Set while finishing, so clearing the draft doesn't trigger a fresh one or a redirect to step 1.
  const finishing = useRef(false);
  const [bounce, setBounce] = useState("");

  useEffect(() => {
    if (ready && !draft && !finishing.current) ensureDraft();
  }, [ready, draft]);

  useEffect(() => {
    if (!ready || !draft || finishing.current) return;
    const pool = [...activeHabits(s), ...draft.newHabits];
    const open = firstOpenStep(draft, pool);
    if (step > open) {
      setBounce(stepProblem(open, draft, pool) ?? "");
      void navigate({ to: "/goals/new", search: { step: open }, replace: true });
    }
  }, [ready, draft, s, step, navigate]);

  if (!ready || !draft) return <div className="min-h-screen" aria-busy="true" />;
  if (activeGoals(s).length >= MAX_GOALS && !finishing.current) {
    return (
      <div className="mx-auto max-w-xl px-5 pt-24 text-center">
        <h1 className="font-display text-4xl font-semibold">You have {MAX_GOALS} goals</h1>
        <p className="mt-4 text-lg text-muted-foreground">
          That is the most One Step holds, so each one gets real attention. Delete or let one go,
          then come back.
        </p>
        <Button asChild className="mt-8 h-12 rounded-full px-8 text-base">
          <Link to="/goals">See your goals</Link>
        </Button>
      </div>
    );
  }
  return (
    <Wizard
      s={s}
      draft={draft}
      step={step}
      bounce={bounce}
      onFinishing={() => (finishing.current = true)}
    />
  );
}

function Wizard({
  s,
  draft,
  step,
  bounce,
  onFinishing,
}: {
  s: AppState;
  draft: Draft;
  step: number;
  bounce: string;
  onFinishing: () => void;
}) {
  const navigate = useNavigate();
  const [note, setNote] = useState("");
  const [attempted, setAttempted] = useState(false);
  const feedback = useRef<HTMLParagraphElement>(null);
  const pool = [...activeHabits(s), ...draft.newHabits];
  // Latest data for the stalled-navigation check, which runs after this render.
  const latest = useRef({ draft, pool, step });
  latest.current = { draft, pool, step };
  const target = useRef<number | null>(null);
  useEffect(() => {
    if (target.current === step) target.current = null;
  }, [step]);

  const go = (n: number) => {
    setNote("");
    setAttempted(false);
    target.current = n;
    let outcome = "pending";
    void Promise.resolve(navigate({ to: "/goals/new", search: { step: n } })).then(
      () => (outcome = "resolved"),
      (e: unknown) => {
        outcome = `rejected: ${e instanceof Error ? e.message : String(e)}`;
        console.error("[wizard] navigation failed", e);
      },
    );
    // A click must never look like nothing happened: if the step did not change, say why.
    window.setTimeout(() => {
      if (target.current !== n) return;
      const { draft: d, pool: p, step: now } = latest.current;
      if (now === n) return;
      const open = firstOpenStep(d, p);
      const problems = [1, 2, 3, 4, 5, 6].map((k) => stepProblem(k, d, p));
      const href = window.location.href;
      console.warn("[wizard] stuck", { from: now, to: n, open, problems, outcome, href });
      const problem = problems.find(Boolean);
      if (problem) {
        setNote(problem);
        requestAnimationFrame(() => feedback.current?.focus());
        return;
      }
      // Answers are complete and saved, so a full page load to the next step is safe.
      setNote("Opening the next step…");
      const url = new URL(href);
      url.searchParams.set("step", String(n));
      hardNavigate(url.toString());
    }, 700);
  };

  const shownBounce = bounce && bounce === stepProblem(step, draft, pool) ? bounce : "";
  const validationNote = attempted ? stepProblem(step, draft, pool) : null;
  const next = () => {
    try {
      advance();
    } catch (e) {
      setNote(`Something went wrong: ${e instanceof Error ? e.message : String(e)}`);
    }
  };
  const advance = () => {
    const problem = step < LAST ? stepProblem(step, draft, pool) : null;
    if (problem) {
      setAttempted(true);
      if (step === 6) {
        const missing = draft.risks
          .flatMap((r) => r.habitIds)
          .map((id) => pool.find((h) => h.id === id))
          .find((h) => h && !h.small.trim());
        const input = missing ? document.getElementById(`down-${missing.id}`) : null;
        if (input instanceof HTMLInputElement) {
          input.scrollIntoView({ block: "center", behavior: "instant" });
          input.focus();
          input.setCustomValidity(problem);
          input.reportValidity();
          return;
        }
      }
      requestAnimationFrame(() => {
        feedback.current?.scrollIntoView({ block: "center", behavior: "instant" });
        feedback.current?.focus();
      });
      return;
    }
    if (step === LAST) {
      const open = firstOpenStep(draft, pool);
      if (open < LAST) return go(open);
      if (activeGoals(s).length >= MAX_GOALS) {
        return setNote(`You already have ${MAX_GOALS} goals. Let one go first, then come back.`);
      }
      onFinishing();
      const id = finishDraft();
      if (id) navigateOrLoad(() => navigate({ to: "/goals/$id", params: { id } }), `/goals/${id}`);
      else setNote("Couldn’t save this goal. Reload the page and try again.");
      return;
    }
    go(step + 1);
  };

  const titles = [
    ["What do you want?", "Start with one goal. You can add others later."],
    ["Why does it matter?", "Your reasons carry you through the hard weeks."],
    [
      "Which quarter are you planning?",
      "Big goals move in quarters. Pick the first one and say what progress looks like.",
    ],
    [
      "What could get in the way?",
      `Picture ${quarterLabel(draft.quarter)} ending with this goal missed. Why did it happen? Name each reason.`,
    ],
    [
      "What will you do about it?",
      "A habit is something you will or won’t do. Give each reason at least one.",
    ],
    [
      "What will you do when you’re down?",
      "Some days you’ll be tired, sick or discouraged. Write the smallest version of each habit that you would still do, so a bad day never breaks the chain.",
    ],
    ["Ready to begin", "One last look at what you’ve built."],
  ] as const;
  const [title, lead] = titles[step - 1] ?? titles[0];

  return (
    <div className="min-h-screen">
      <header className="mx-auto flex max-w-2xl items-center justify-between px-5 pt-6 md:pt-8">
        <Wordmark />
        <Button
          asChild
          variant="ghost"
          size="sm"
          className="text-muted-foreground"
          onClick={() => discardDraft()}
        >
          <Link to="/goals">
            <X aria-hidden="true" />
            Close
          </Link>
        </Button>
      </header>

      <div className="mx-auto max-w-2xl px-5 pb-24 pt-10 md:pt-14">
        <Stepper step={step} onGo={(n) => n < step && go(n)} />

        <div key={step} className="mt-12 animate-in fade-in slide-in-from-bottom-2 duration-500">
          <h1 className="font-display text-4xl font-semibold leading-tight tracking-tight md:text-5xl">
            {title}
          </h1>
          <p className="mt-3 max-w-lg text-lg text-muted-foreground">{lead}</p>
          {step < LAST && (
            <p className="mt-2 text-sm text-muted-foreground">Every field is required.</p>
          )}

          <div className="mt-10 space-y-8">
            {step === 1 && <StepGoal draft={draft} />}
            {step === 2 && <StepWhy draft={draft} />}
            {step === 3 && <StepQuarter draft={draft} />}
            {step === 4 && <StepRisks draft={draft} />}
            {step === 5 && <StepHabits s={s} draft={draft} />}
            {step === 6 && <StepDown s={s} draft={draft} showErrors={attempted} />}
            {step === 7 && <StepBegin s={s} draft={draft} />}
          </div>

          {(note || validationNote || shownBounce) && (
            <p
              ref={feedback}
              role="alert"
              tabIndex={-1}
              className="mt-8 rounded-2xl bg-sand px-4 py-3 text-[0.95rem]"
            >
              {note || validationNote || shownBounce}
            </p>
          )}

          <div className="mt-12 flex items-center justify-between">
            {step > 1 ? (
              <Button variant="ghost" onClick={() => go(step - 1)} className="gap-2">
                <ArrowLeft aria-hidden="true" />
                Back
              </Button>
            ) : (
              <span />
            )}
            <Button onClick={next} className="h-12 gap-2 rounded-full px-8 text-base">
              {step === LAST ? "Begin" : "Continue"}
              {step < LAST && <ArrowRight aria-hidden="true" />}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

function Stepper({ step, onGo }: { step: number; onGo: (n: number) => void }) {
  return (
    <nav aria-label="Progress">
      <p className="mb-4 text-sm text-muted-foreground md:hidden">
        Step {step} of {STEPS.length}: {STEPS[step - 1]}
      </p>
      <ol className="flex items-start">
        {STEPS.map((name, i) => {
          const n = i + 1;
          const state = n < step ? "done" : n === step ? "now" : "todo";
          return (
            <li key={name} className="flex flex-1 items-start last:flex-none">
              <button
                type="button"
                disabled={state !== "done"}
                onClick={() => onGo(n)}
                aria-current={state === "now" ? "step" : undefined}
                className="group flex flex-col items-center gap-2 disabled:cursor-default"
              >
                <span
                  className={
                    "grid size-8 place-items-center rounded-full text-sm transition-colors " +
                    (state === "done"
                      ? "bg-primary text-primary-foreground"
                      : state === "now"
                        ? "border-2 border-primary text-primary"
                        : "border border-border text-muted-foreground")
                  }
                >
                  {state === "done" ? <Check className="size-4" aria-label="Completed" /> : n}
                </span>
                <span
                  className={
                    "hidden text-sm md:block " +
                    (state === "now" ? "font-medium" : "text-muted-foreground")
                  }
                >
                  {name}
                </span>
              </button>
              {n < STEPS.length && (
                <span
                  aria-hidden="true"
                  className={"mx-2 mt-4 h-px flex-1 " + (n < step ? "bg-primary" : "bg-border")}
                />
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

function StepGoal({ draft }: { draft: Draft }) {
  return (
    <>
      <Field label="Category">
        <Pills
          value={draft.category}
          options={CATEGORIES}
          label="Category"
          onChange={(category) => patchDraft({ category })}
        />
      </Field>
      <Field label="Your goal" htmlFor="goal">
        <Textarea
          id="goal"
          rows={3}
          value={draft.title}
          placeholder={goalPlaceholder(draft.category)}
          className={fieldClass}
          onChange={(e) => patchDraft({ title: e.target.value })}
        />
      </Field>
      <Field label="How hard is it?">
        <Pills
          value={draft.difficulty}
          options={DIFFICULTIES}
          label="Difficulty"
          onChange={(difficulty) => patchDraft({ difficulty })}
        />
        {draft.difficulty && (
          <p className="pt-1 text-sm text-muted-foreground">{DIFFICULTY_HINT[draft.difficulty]}</p>
        )}
      </Field>
    </>
  );
}

function StepWhy({ draft }: { draft: Draft }) {
  const quoted = draft.title.trim().replace(/[.!?]+$/, "");
  return (
    <>
      {quoted && (
        <p className="rounded-2xl bg-secondary/60 px-5 py-4 font-display text-2xl leading-snug">
          “{quoted}”
        </p>
      )}
      <Field
        label="Why do you want it?"
        htmlFor="why"
        hint="The real reason, not the method. Wanting a business may really be wanting freedom."
      >
        <Textarea
          id="why"
          rows={4}
          value={draft.why}
          placeholder={whyPrompt(draft.title)}
          className={fieldClass}
          onChange={(e) => patchDraft({ why: e.target.value })}
        />
      </Field>
      <Field
        label="What will you feel, or find meaningful, when you get there?"
        htmlFor="meaning"
        hint="Emotional, spiritual, practical. Whatever is true for you."
      >
        <Textarea
          id="meaning"
          rows={4}
          value={draft.meaning}
          className={fieldClass}
          onChange={(e) => patchDraft({ meaning: e.target.value })}
        />
      </Field>
    </>
  );
}

function StepQuarter({ draft }: { draft: Draft }) {
  const current = quarterOf(today());
  const options = [current, nextQuarter(current)].map((q, i) => ({
    value: q,
    label: `${i === 0 ? "This quarter" : "Next quarter"} (${quarterLabel(q)})`,
  }));
  return (
    <>
      <Field label="Quarter">
        <Pills
          value={draft.quarter}
          options={options}
          label="Quarter"
          onChange={(quarter) => patchDraft({ quarter })}
        />
      </Field>
      <Field
        label={`By the end of ${quarterLabel(draft.quarter)}, what would tell you this is on track?`}
        htmlFor="target"
      >
        <Textarea
          id="target"
          rows={3}
          value={draft.target}
          placeholder={targetExample(draft)}
          className={fieldClass}
          onChange={(e) => patchDraft({ target: e.target.value })}
        />
      </Field>
    </>
  );
}

function StepRisks({ draft }: { draft: Draft }) {
  const [text, setText] = useState("");
  const addText = (value: string) => {
    const t = value.trim();
    if (!t) return;
    patchDraft({ risks: [...draft.risks, { id: newId(), text: t, habitIds: [] }] });
  };
  const add = () => {
    addText(text);
    setText("");
  };
  return (
    <>
      <div className="flex gap-3">
        <Input
          value={text}
          aria-label="A reason it could fail"
          placeholder={riskExample(draft)}
          className={fieldClass + " h-12"}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && add()}
        />
        <Button
          variant="secondary"
          onClick={add}
          disabled={!text.trim()}
          className="h-12 rounded-xl px-6"
        >
          Add
        </Button>
      </div>
      {draft.risks.length > 0 && (
        <ul className="divide-y divide-border border-y border-border">
          {draft.risks.map((r) => (
            <li key={r.id} className="flex items-center justify-between gap-4 py-4">
              <span>{r.text}</span>
              <Button
                variant="ghost"
                size="sm"
                className="text-muted-foreground"
                aria-label={`Remove: ${r.text}`}
                onClick={() => patchDraft({ risks: draft.risks.filter((x) => x.id !== r.id) })}
              >
                Remove
              </Button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function StepHabits({ s, draft }: { s: AppState; draft: Draft }) {
  const [text, setText] = useState<Record<string, string>>({});
  const [days, setDays] = useState<Record<string, number[]>>({});
  const [full, setFull] = useState(false);
  const pool: Habit[] = [...activeHabits(s), ...draft.newHabits];
  const nameOf = (id: string) => pool.find((h) => h.id === id)?.name ?? "";

  const setRisk = (riskId: string, fn: (ids: string[]) => string[]) =>
    patchDraft({
      risks: draft.risks.map((r) => (r.id === riskId ? { ...r, habitIds: fn(r.habitIds) } : r)),
    });

  const add = (riskId: string) => {
    const t = (text[riskId] ?? "").trim();
    if (!t) return;
    if (pool.length >= MAX_HABITS) return setFull(true);
    const h: Habit = {
      id: newId(),
      name: t,
      small: "",
      active: true,
      created: today(),
      days: days[riskId] ?? ALL_DAYS,
    };
    patchDraft({
      newHabits: [...draft.newHabits, h],
      risks: draft.risks.map((r) =>
        r.id === riskId ? { ...r, habitIds: [...r.habitIds, h.id] } : r,
      ),
    });
    setText({ ...text, [riskId]: "" });
  };

  return (
    <>
      {full && (
        <p role="status" className="rounded-2xl bg-sand px-4 py-3 text-[0.95rem]">
          You’re tracking {MAX_HABITS} habits. Reuse one you already have. Fewer habits are easier
          to keep.
        </p>
      )}
      {draft.risks.map((r) => {
        const reusable = pool.filter((h) => !r.habitIds.includes(h.id));
        const example = habitExample(r.text, draft.title);
        return (
          <section key={r.id} className="space-y-4 border-t border-border pt-6">
            <h2 className="font-display text-2xl font-semibold">{r.text}</h2>
            {r.habitIds.length > 0 && (
              <ul className="flex flex-wrap gap-2">
                {r.habitIds.map((id) => (
                  <li
                    key={id}
                    className="inline-flex items-center gap-1 rounded-full bg-secondary py-1.5 pl-4 pr-2 text-secondary-foreground"
                  >
                    {nameOf(id)}
                    <span className="text-sm text-muted-foreground">
                      {scheduleLabel(daysOf(pool.find((h) => h.id === id) ?? {}))}
                    </span>
                    <button
                      type="button"
                      aria-label={`Remove habit: ${nameOf(id)}`}
                      className="grid size-6 place-items-center rounded-full hover:bg-background/60"
                      onClick={() => setRisk(r.id, (ids) => ids.filter((x) => x !== id))}
                    >
                      <X className="size-3.5" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <div className="space-y-3">
              <SchedulePicker
                value={days[r.id] ?? ALL_DAYS}
                onChange={(d) => setDays({ ...days, [r.id]: d })}
              />
              <div className="flex gap-3">
                <Input
                  value={text[r.id] ?? ""}
                  aria-label={`New habit for: ${r.text}`}
                  placeholder={`e.g. ${example.name}`}
                  className={fieldClass + " h-12"}
                  onChange={(e) => setText({ ...text, [r.id]: e.target.value })}
                  onKeyDown={(e) => e.key === "Enter" && add(r.id)}
                />
                <Button
                  variant="secondary"
                  disabled={!(text[r.id] ?? "").trim()}
                  onClick={() => add(r.id)}
                  className="h-12 rounded-xl px-6"
                >
                  Add habit
                </Button>
              </div>
            </div>
            {reusable.length > 0 && (
              <NativeSelect
                aria-label={`Use an existing habit for: ${r.text}`}
                value=""
                onChange={(e) => e.target.value && setRisk(r.id, (ids) => [...ids, e.target.value])}
              >
                <option value="">Use a habit I already have</option>
                {reusable.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.name}
                  </option>
                ))}
              </NativeSelect>
            )}
          </section>
        );
      })}
    </>
  );
}

/** One habit at a time, on its own step, so the person has to stop and think about each. */
function StepDown({ s, draft, showErrors }: { s: AppState; draft: Draft; showErrors: boolean }) {
  const pool: Habit[] = [...activeHabits(s), ...draft.newHabits];
  const used = [...new Set(draft.risks.flatMap((r) => r.habitIds))]
    .map((id) => pool.find((h) => h.id === id))
    .filter((h): h is Habit => Boolean(h));

  const setSmall = (h: Habit, value: string) => {
    if (draft.newHabits.some((x) => x.id === h.id))
      patchDraft({
        newHabits: draft.newHabits.map((x) => (x.id === h.id ? { ...x, small: value } : x)),
      });
    else updateHabit(h.id, (x) => void (x.small = value));
  };

  return (
    <>
      {used.map((h) => {
        const risk = draft.risks.find((r) => r.habitIds.includes(h.id));
        const example = habitExample(risk?.text ?? "", draft.title);
        const invalid = showErrors && !h.small.trim();
        return (
          <section key={h.id} className="space-y-3 border-t border-border pt-6">
            <p className="text-sm text-muted-foreground">Your habit</p>
            <h2 className="font-display text-2xl font-semibold">{h.name}</h2>
            <label htmlFor={`down-${h.id}`} className="block text-base font-medium">
              On a day I’m down, I will…
            </label>
            <Input
              id={`down-${h.id}`}
              value={h.small}
              placeholder={`e.g. ${example.small}`}
              required
              aria-invalid={invalid}
              aria-describedby={invalid ? `down-error-${h.id}` : undefined}
              className={fieldClass + " h-12"}
              onChange={(e) => {
                e.currentTarget.setCustomValidity("");
                setSmall(h, e.target.value);
              }}
            />
            {invalid && (
              <p id={`down-error-${h.id}`} className="text-sm font-medium text-destructive">
                This is still empty. The grey text is only an example; type your own answer.
              </p>
            )}
          </section>
        );
      })}
    </>
  );
}

function StepBegin({ s, draft }: { s: AppState; draft: Draft }) {
  const pool = [...activeHabits(s), ...draft.newHabits];
  return (
    <div className="space-y-8 rounded-3xl border border-border bg-card p-6 md:p-8">
      <div>
        <p className="text-sm text-muted-foreground">
          {CATEGORIES.find((c) => c.value === draft.category)?.label} ·{" "}
          {quarterLabel(draft.quarter)}
        </p>
        <p className="mt-1 font-display text-3xl font-semibold leading-tight">{draft.title}</p>
        {draft.why && <p className="mt-3 text-muted-foreground">{draft.why}</p>}
        {draft.target && (
          <p className="mt-3">
            <span className="text-muted-foreground">On track means: </span>
            {draft.target}
          </p>
        )}
      </div>
      <ul className="space-y-5 border-t border-border pt-6">
        {draft.risks.map((r) => (
          <li key={r.id}>
            <p className="text-sm text-muted-foreground">
              If {r.text.charAt(0).toLowerCase() + r.text.slice(1)}
            </p>
            <ul className="mt-1 space-y-1">
              {r.habitIds
                .map((id) => pool.find((h) => h.id === id))
                .filter((h): h is Habit => Boolean(h))
                .map((h) => (
                  <li key={h.id}>
                    {h.name}{" "}
                    <span className="text-sm text-muted-foreground">
                      ({scheduleLabel(daysOf(h))})
                    </span>
                    <span className="block text-sm text-muted-foreground">
                      When I’m down: {h.small}
                    </span>
                  </li>
                ))}
            </ul>
          </li>
        ))}
      </ul>
    </div>
  );
}
