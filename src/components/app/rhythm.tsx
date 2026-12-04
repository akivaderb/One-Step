import { cn } from "@/lib/utils";

export type Stop = { name: string; line: string; here?: boolean };

/** The five horizons the system works on, from farthest to nearest. */
export function Rhythm({ stops }: { stops: Stop[] }) {
  return (
    <ol className="grid gap-6 md:grid-cols-5 md:gap-4" aria-label="Your five horizons">
      {stops.map((s, i) => (
        <li
          key={s.name}
          className={cn(
            "relative border-l border-border pl-6 md:border-l-0 md:border-t md:pl-0 md:pt-6",
            i === stops.length - 1 && "md:border-t-transparent",
          )}
        >
          <span
            aria-hidden="true"
            className={cn(
              "absolute -left-[5px] top-1.5 size-2.5 rounded-full md:-top-[5px] md:left-0",
              s.here ? "bg-primary ring-4 ring-primary/20" : "bg-border",
            )}
          />
          <p className="font-display text-2xl font-semibold leading-none">{s.name}</p>
          <p className="mt-2 text-[0.95rem] text-muted-foreground">{s.line}</p>
        </li>
      ))}
    </ol>
  );
}
