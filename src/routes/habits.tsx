import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";

import { SchedulePicker, fieldClass } from "@/components/app/bits";
import { ConfirmDelete } from "@/components/app/confirm";
import { Loading, PageHead, Shell } from "@/components/app/shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ALL_DAYS, daysOf, isScheduled, scheduleLabel } from "@/lib/schedule";
import { isDone, protects } from "@/lib/stats";
import {
  MAX_HABITS,
  activeHabits,
  addHabit,
  deleteHabit,
  updateHabit,
  useApp,
  type AppState,
  type Habit,
} from "@/lib/store";
import { lastDays, today } from "@/lib/time";
import { Plant } from "@/components/app/fx";
import { plantStage, bestStreak, streakOf } from "@/lib/streaks";

export const Route = createFileRoute("/habits")({
  head: () => ({
    meta: [
      { title: "Habits · One Step" },
      { name: "description", content: "The habits that protect your goals." },
      { property: "og:title", content: "Habits · One Step" },
      { property: "og:description", content: "The habits that protect your goals." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: HabitsPage,
});

function HabitsPage() {
  const { s, ready } = useApp();
  return <Shell>{ready ? <Habits s={s} /> : <Loading />}</Shell>;
}

function Habits({ s }: { s: AppState }) {
  const active = activeHabits(s);
  const stopped = s.habits.filter((h) => !h.active);
  const full = active.length >= MAX_HABITS;
  const [name, setName] = useState("");
  const [small, setSmall] = useState("");
  const [days, setDays] = useState<number[]>(ALL_DAYS);

  const add = () => {
    if (!name.trim() || !small.trim() || full) return;
    addHabit(name, small, days);
    setName("");
    setSmall("");
    setDays(ALL_DAYS);
  };

  return (
    <div className="max-w-3xl">
      <PageHead title="Habits">
        <p className="text-muted-foreground">
          {active.length} of {MAX_HABITS}
        </p>
      </PageHead>
      <p className="-mt-4 mb-10 max-w-xl text-lg text-muted-foreground">
        A habit is something you will or won’t do. The same habit can protect more than one goal.
      </p>

      {full ? (
        <p className="rounded-2xl bg-sand px-4 py-3 text-[0.95rem]">
          You’re tracking {MAX_HABITS} habits. Stop one to add another. Fewer habits are easier to
          keep.
        </p>
      ) : (
        <div className="grid gap-3 md:grid-cols-[1fr_1fr_auto]">
          <Input
            value={name}
            aria-label="New habit"
            placeholder="e.g. I will sleep 8 hours"
            className={fieldClass + " h-12"}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && add()}
          />
          <Input
            value={small}
            aria-label="When you’re down"
            placeholder="When I’m down, I will… (a tiny version)"
            className={fieldClass + " h-12"}
            onChange={(e) => setSmall(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && add()}
          />
          <Button
            onClick={add}
            disabled={!name.trim() || !small.trim()}
            className="h-12 rounded-xl px-6"
          >
            Add habit
          </Button>
          <div className="md:col-span-3">
            <SchedulePicker value={days} onChange={setDays} />
          </div>
        </div>
      )}

      {active.length === 0 ? (
        <p className="mt-10 text-muted-foreground">No habits yet.</p>
      ) : (
        <ul className="mt-10 space-y-4">
          {active.map((h, i) => (
            <HabitRow key={h.id} s={s} h={h} i={i} />
          ))}
        </ul>
      )}

      {stopped.length > 0 && (
        <section className="mt-14">
          <h2 className="font-display text-2xl font-semibold">Stopped</h2>
          <ul className="mt-4 divide-y divide-border border-y border-border">
            {stopped.map((h) => (
              <li key={h.id} className="flex items-center justify-between py-4">
                <span className="text-muted-foreground">{h.name}</span>
                <div className="flex gap-1">
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={full}
                    onClick={() => updateHabit(h.id, (x) => void (x.active = true))}
                  >
                    Start again
                  </Button>
                  <ConfirmDelete
                    title="Delete this habit?"
                    body="It is removed for good, from every goal it protects and from your history. To keep your history, stop tracking it instead."
                    action="Delete habit"
                    onConfirm={() => deleteHabit(h.id)}
                    trigger={
                      <Button variant="ghost" size="sm" className="text-muted-foreground">
                        Delete
                      </Button>
                    }
                  />
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function HabitRow({ s, h, i }: { s: AppState; h: Habit; i: number }) {
  const [editing, setEditing] = useState(false);
  const days = lastDays(28);
  const kept = days.filter((d) => isDone(s, h.id, d)).length;
  const covers = protects(s, h.id);
  const streak = streakOf(s, h, today());
  const best = bestStreak(s, h, today());
  return (
    <li
      className="rise lift grid gap-5 rounded-3xl border border-border bg-card p-6 hover:border-primary/30 hover:shadow-[0_18px_50px_-24px_oklch(0.4_0.06_200/0.45)] md:grid-cols-[auto_1fr_auto] md:gap-8 md:p-7"
      style={{ ["--i" as string]: i }}
    >
      <Plant stage={plantStage(streak)} className="hidden size-20 self-center md:block" />
      <div className="min-w-0">
        {editing ? (
          <div className="space-y-3">
            <Input
              aria-label="Habit"
              value={h.name}
              className={fieldClass + " h-11"}
              onChange={(e) => updateHabit(h.id, (x) => void (x.name = e.target.value))}
            />
            <Input
              aria-label="Small version"
              value={h.small}
              placeholder="When I’m down, I will…"
              className={fieldClass + " h-11"}
              onChange={(e) => updateHabit(h.id, (x) => void (x.small = e.target.value))}
            />
            <SchedulePicker
              value={daysOf(h)}
              onChange={(d) => updateHabit(h.id, (x) => void (x.days = d))}
            />
            <Button
              variant="secondary"
              size="sm"
              disabled={!h.name.trim() || !h.small.trim()}
              onClick={() => setEditing(false)}
            >
              Done
            </Button>
          </div>
        ) : (
          <>
            <h2 className="font-display text-3xl font-semibold leading-tight">{h.name}</h2>
            <p className="mt-1 text-muted-foreground">
              {h.small.trim()
                ? `When I’m down: ${h.small}`
                : "No small version yet. Edit to add one."}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">{scheduleLabel(daysOf(h))}</p>
            <p className="mt-3 text-sm text-muted-foreground">
              {covers.length
                ? "Protects: " + covers.map((c) => `${c.risk} (${c.goal.title})`).join("; ")
                : "Not linked to a goal yet."}
            </p>
            <div className="-ml-3 mt-3 flex gap-1">
              <Button
                variant="ghost"
                size="sm"
                className="text-muted-foreground"
                onClick={() => setEditing(true)}
              >
                Edit
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="text-muted-foreground"
                onClick={() => updateHabit(h.id, (x) => void (x.active = false))}
              >
                Stop tracking
              </Button>
              <ConfirmDelete
                title="Delete this habit?"
                body="It is removed for good, from every goal it protects and from your history. To keep your history, stop tracking it instead."
                action="Delete habit"
                onConfirm={() => deleteHabit(h.id)}
                trigger={
                  <Button variant="ghost" size="sm" className="text-muted-foreground">
                    Delete
                  </Button>
                }
              />
            </div>
          </>
        )}
      </div>
      <div>
        <div
          className="grid grid-cols-14 gap-1"
          style={{ gridTemplateColumns: "repeat(14, 0.7rem)" }}
          role="img"
          aria-label={`Kept on ${kept} of the last 28 days`}
        >
          {days.map((d, idx) => (
            <span
              key={d}
              style={{ ["--i" as string]: idx }}
              className={
                "pop size-[0.7rem] rounded-full [animation-delay:calc(var(--i)*18ms)] " +
                (isDone(s, h.id, d)
                  ? "bg-primary"
                  : isScheduled(h, d)
                    ? "bg-primary/12"
                    : "border border-dashed border-primary/25")
              }
            />
          ))}
        </div>
        <p className="mt-2 text-sm text-muted-foreground">{kept} of the last 28 days</p>
        {best >= 2 && (
          <p className="mt-0.5 text-sm text-primary">
            {streak >= 2 ? `${streak} days in a row` : "Not in a run right now"} · best {best}
          </p>
        )}
      </div>
    </li>
  );
}
