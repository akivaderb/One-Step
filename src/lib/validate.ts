import type { Draft, Habit } from "./store";

/** What is still missing on a wizard step, or null when the step is complete. */
export function stepProblem(step: number, d: Draft, pool: Habit[]): string | null {
  const blank = (t: string) => !t.trim();
  if (step === 1) {
    if (!d.category) return "Choose a category.";
    if (blank(d.title)) return "Write what you want.";
    if (!d.difficulty) return "Choose how hard it is.";
  }
  if (step === 2) {
    if (blank(d.why)) return "Write why you want it.";
    if (blank(d.meaning)) return "Write what you will feel or find meaningful when you get there.";
  }
  if (step === 3 && blank(d.target))
    return "Say what on track looks like by the end of the quarter.";
  if (step === 4 && d.risks.length === 0)
    return "Name at least one thing that could get in the way.";
  if (step === 5) {
    const bare = d.risks.find((r) => r.habitIds.length === 0);
    if (bare) return `Give “${bare.text}” at least one habit.`;
  }
  if (step === 6) {
    const noSmall = d.risks
      .flatMap((r) => r.habitIds)
      .map((id) => pool.find((h) => h.id === id))
      .find((h) => h && blank(h.small));
    if (noSmall)
      return `Add a small version for “${noSmall.name}”: what you will do when you’re down.`;
  }
  return null;
}

/** The first step that is not complete, or 7 when everything before the final step is. */
export function firstOpenStep(d: Draft, pool: Habit[]): number {
  for (let n = 1; n <= 6; n++) if (stepProblem(n, d, pool)) return n;
  return 7;
}
