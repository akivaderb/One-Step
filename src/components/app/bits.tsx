import type { ReactNode, SelectHTMLAttributes } from "react";

import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import type { Category, Decision, Difficulty, Status } from "@/lib/store";

export const CATEGORIES: { value: Category; label: string }[] = [
  { value: "personal", label: "Personal" },
  { value: "business", label: "Business" },
  { value: "educational", label: "Educational" },
];

export const DIFFICULTIES: { value: Difficulty; label: string }[] = [
  { value: "hard", label: "Hard" },
  { value: "easy", label: "Easy" },
  { value: "impossible", label: "Out of reach" },
];

export const DIFFICULTY_HINT: Record<Difficulty, string> = {
  hard: "Good. It asks for a real change, so it will move you.",
  easy: "You would likely reach this anyway. Raise it until it asks something of you.",
  impossible: "Part of this is out of your hands. Try a first milestone you can reach this year.",
};

export const STATUSES: { value: Status; label: string }[] = [
  { value: "ontrack", label: "On track" },
  { value: "behind", label: "Behind" },
  { value: "stalled", label: "Stalled" },
];

export const DECISIONS: { value: Decision; label: string }[] = [
  { value: "continue", label: "Continue" },
  { value: "adjust", label: "Adjust" },
  { value: "archive", label: "Let it go" },
];

export const categoryLabel = (c: Category) => CATEGORIES.find((x) => x.value === c)?.label ?? c;

const pill =
  "h-auto rounded-full border border-input bg-card px-4 py-2 text-[0.95rem] font-normal text-foreground shadow-none hover:bg-secondary data-[state=on]:border-primary data-[state=on]:bg-primary data-[state=on]:text-primary-foreground";

export function Pills<T extends string>({
  value,
  onChange,
  options,
  label,
  allowEmpty = false,
}: {
  value: T | "";
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
  label: string;
  allowEmpty?: boolean;
}) {
  return (
    <ToggleGroup
      type="single"
      value={value}
      aria-label={label}
      className="flex-wrap justify-start gap-2"
      onValueChange={(v) => {
        if (v) onChange(v as T);
        else if (allowEmpty) onChange("" as T);
      }}
    >
      {options.map((o) => (
        <ToggleGroupItem key={o.value} value={o.value} className={pill}>
          {o.label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}

export function Field({
  label,
  hint,
  htmlFor,
  children,
}: {
  label: string;
  hint?: string;
  htmlFor?: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={htmlFor} className="text-base font-medium">
        {label}
      </Label>
      {hint ? <p className="text-sm text-muted-foreground">{hint}</p> : null}
      {children}
    </div>
  );
}

export function NativeSelect({ className, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      {...props}
      className={cn(
        "h-11 w-full rounded-xl border border-input bg-card px-3 text-base text-foreground outline-none transition focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30",
        className,
      )}
    />
  );
}

export const fieldClass =
  "rounded-xl border-input bg-card text-base shadow-none focus-visible:ring-2 focus-visible:ring-ring/30 md:text-base";

/** Soft panel used for the few grouped surfaces. */
export function Panel({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <section className={cn("rounded-3xl border border-border bg-card p-6 md:p-8", className)}>
      {children}
    </section>
  );
}

export function DayRing({ done, total }: { done: number; total: number }) {
  const r = 54;
  const c = 2 * Math.PI * r;
  const pct = total ? done / total : 0;
  return (
    <svg
      viewBox="0 0 128 128"
      className="size-36 md:size-44"
      role="img"
      aria-label={total ? `${done} of ${total} habits done today` : "No habits yet"}
    >
      <circle cx="64" cy="64" r={r} fill="none" className="stroke-primary/15" strokeWidth="9" />
      <circle
        cx="64"
        cy="64"
        r={r}
        fill="none"
        className="stroke-primary transition-[stroke-dashoffset] duration-700 ease-out"
        strokeWidth="9"
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={c * (1 - pct)}
        transform="rotate(-90 64 64)"
      />
      <text
        x="64"
        y="62"
        textAnchor="middle"
        dominantBaseline="central"
        className="fill-foreground font-display"
        fontSize="38"
        fontWeight="600"
      >
        {total ? done : "–"}
      </text>
      <text x="64" y="90" textAnchor="middle" className="fill-muted-foreground" fontSize="11">
        {total ? `of ${total} today` : "no habits yet"}
      </text>
    </svg>
  );
}
