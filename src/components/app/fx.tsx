import { useEffect, useRef, useState } from "react";

import { cn } from "@/lib/utils";

const reduced = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------- Confetti: a short burst when something good happens ---------- */

type Burst = { x: number; y: number; big: boolean };
const EVENT = "one-step:celebrate";

/** Fires a confetti burst. `x`/`y` are screen coordinates; omitted means the middle, upper part of the screen. */
export function celebrate(opts: { x?: number; y?: number; big?: boolean } = {}) {
  if (typeof window === "undefined") return;
  const detail: Burst = {
    x: opts.x ?? window.innerWidth / 2,
    y: opts.y ?? window.innerHeight * 0.35,
    big: opts.big ?? false,
  };
  window.dispatchEvent(new CustomEvent<Burst>(EVENT, { detail }));
}

/** Screen position of an element's centre, for aiming a burst at what was just tapped. */
export function centreOf(el: Element | null): { x?: number; y?: number } {
  const r = el?.getBoundingClientRect();
  return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : {};
}

const COLORS = ["#1d6068", "#4aa59d", "#9fd6cc", "#b9a8ee", "#f2cf9a", "#e7f3f0"];

type Piece = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  vr: number;
  w: number;
  h: number;
  c: string;
  round: boolean;
};

export function ConfettiLayer() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let pieces: Piece[] = [];
    let raf = 0;
    const size = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    size();
    const tick = () => {
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      pieces = pieces.filter((p) => p.y < window.innerHeight + 30 && p.vy > -50);
      for (const p of pieces) {
        p.vy += 0.16;
        p.vx *= 0.992;
        p.x += p.vx;
        p.y += p.vy;
        p.r += p.vr;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.r);
        ctx.fillStyle = p.c;
        if (p.round) {
          ctx.beginPath();
          ctx.arc(0, 0, p.w / 2, 0, Math.PI * 2);
          ctx.fill();
        } else ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      }
      raf = pieces.length ? requestAnimationFrame(tick) : 0;
      if (!pieces.length) ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    };
    const onBurst = (e: Event) => {
      if (reduced()) return;
      const { x, y, big } = (e as CustomEvent<Burst>).detail;
      const n = big ? 120 : 34;
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const v = (big ? 5 : 3) + Math.random() * (big ? 8 : 5);
        pieces.push({
          x,
          y,
          vx: Math.cos(a) * v,
          vy: Math.sin(a) * v - (big ? 5 : 3),
          r: Math.random() * 6,
          vr: (Math.random() - 0.5) * 0.4,
          w: 6 + Math.random() * 6,
          h: 4 + Math.random() * 5,
          c: COLORS[Math.floor(Math.random() * COLORS.length)] ?? "#4aa59d",
          round: Math.random() < 0.35,
        });
      }
      if (!raf) raf = requestAnimationFrame(tick);
    };
    window.addEventListener(EVENT, onBurst);
    window.addEventListener("resize", size);
    return () => {
      window.removeEventListener(EVENT, onBurst);
      window.removeEventListener("resize", size);
      cancelAnimationFrame(raf);
    };
  }, []);
  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[60] size-full"
    />
  );
}

/* ---------- Count-up number ---------- */

/** A number that eases toward its new value, for stats that change as you act. */
export function useCounted(value: number, start?: number): number {
  const [shown, setShown] = useState(start ?? value);
  const from = useRef(start ?? value);
  useEffect(() => {
    if (reduced() || from.current === value) {
      setShown(value);
      from.current = value;
      return;
    }
    const t0 = performance.now();
    const a = from.current;
    let raf = 0;
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / 700);
      const e = 1 - Math.pow(1 - k, 3);
      setShown(Math.round(a + (value - a) * e));
      if (k < 1) raf = requestAnimationFrame(step);
      else from.current = value;
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return shown;
}

export function CountUp({ value, className }: { value: number; className?: string }) {
  return <span className={className}>{useCounted(value)}</span>;
}

/* ---------- Pip, the small companion ---------- */

export type Mood = "happy" | "calm" | "cozy" | "cheer";

export function Pip({ mood = "calm", className }: { mood?: Mood; className?: string }) {
  const mouth =
    mood === "cheer" || mood === "happy"
      ? "M46 72 Q60 88 74 72 Q60 78 46 72 Z"
      : mood === "cozy"
        ? "M52 76 Q60 80 68 76"
        : "M50 74 Q60 82 70 74";
  return (
    <svg
      viewBox="0 0 120 120"
      className={cn("size-28 overflow-visible", className)}
      role="img"
      aria-label={`Pip, feeling ${mood}`}
    >
      <ellipse cx="60" cy="108" rx="30" ry="5" className="fill-primary/10" />
      <g className="bob">
        <g className="sway" style={{ transformOrigin: "60px 22px" }}>
          <path d="M60 24 C60 12 66 8 74 8 C74 18 68 24 60 24Z" className="fill-primary/70" />
          <path d="M60 24 C60 14 54 12 48 14 C49 21 54 24 60 24Z" className="fill-primary/45" />
        </g>
        <path
          d="M60 22 C92 22 100 50 98 72 C96 94 80 104 60 104 C40 104 24 94 22 72 C20 50 28 22 60 22Z"
          className="fill-secondary stroke-primary/25"
          strokeWidth="2"
        />
        <ellipse cx="38" cy="76" rx="7" ry="5" className="fill-accent" opacity="0.8" />
        <ellipse cx="82" cy="76" rx="7" ry="5" className="fill-accent" opacity="0.8" />
        {mood === "cozy" ? (
          <>
            <path
              d="M41 62 Q47 67 53 62"
              className="stroke-primary"
              fill="none"
              strokeWidth="3"
              strokeLinecap="round"
            />
            <path
              d="M67 62 Q73 67 79 62"
              className="stroke-primary"
              fill="none"
              strokeWidth="3"
              strokeLinecap="round"
            />
          </>
        ) : (
          <>
            <ellipse cx="47" cy="60" rx="4.5" ry="6" className="fill-primary blink" />
            <ellipse cx="73" cy="60" rx="4.5" ry="6" className="fill-primary blink" />
          </>
        )}
        <path
          d={mouth}
          className={mood === "cheer" || mood === "happy" ? "fill-primary" : "stroke-primary"}
          fill={mood === "cheer" || mood === "happy" ? undefined : "none"}
          strokeWidth="3"
          strokeLinecap="round"
        />
      </g>
      {mood === "cheer" && (
        <g className="fill-primary/60">
          {[
            [18, 30],
            [104, 24],
            [108, 66],
            [10, 70],
          ].map(([x, y], i) => (
            <path
              key={i}
              className="twinkle"
              style={{ ["--i" as string]: i, transformOrigin: `${x}px ${y}px` }}
              d={`M${x} ${(y ?? 0) - 7} L${(x ?? 0) + 2} ${(y ?? 0) - 2} L${(x ?? 0) + 7} ${y} L${(x ?? 0) + 2} ${(y ?? 0) + 2} L${x} ${(y ?? 0) + 7} L${(x ?? 0) - 2} ${(y ?? 0) + 2} L${(x ?? 0) - 7} ${y} L${(x ?? 0) - 2} ${(y ?? 0) - 2}Z`}
            />
          ))}
        </g>
      )}
    </svg>
  );
}

/* ---------- A habit's plant: grows with its streak ---------- */

export function Plant({ stage, className }: { stage: 0 | 1 | 2 | 3 | 4; className?: string }) {
  const label = ["a seed", "a sprout", "a young plant", "a leafy plant", "a plant in bloom"][stage];
  return (
    <svg viewBox="0 0 48 56" className={cn("size-12", className)} role="img" aria-label={label}>
      <path d="M12 42 H36 L33 54 H15 Z" className="fill-sand stroke-primary/20" strokeWidth="1.5" />
      <path d="M10 40 H38 V44 H10 Z" className="fill-sand stroke-primary/20" strokeWidth="1.5" />
      <g className={stage > 0 ? "sway" : undefined} style={{ transformOrigin: "24px 40px" }}>
        {stage === 0 && <ellipse cx="24" cy="38" rx="3.2" ry="2" className="fill-primary/40" />}
        {stage >= 1 && (
          <path
            d={stage === 1 ? "M24 40 V32" : stage === 2 ? "M24 40 V24" : "M24 40 V14"}
            className="stroke-primary"
            strokeWidth="2.5"
            strokeLinecap="round"
            fill="none"
          />
        )}
        {stage >= 1 && (
          <>
            <path d="M24 33 C18 33 16 28 17 25 C22 25 24 29 24 33Z" className="fill-primary/60" />
            <path d="M24 33 C30 33 32 28 31 25 C26 25 24 29 24 33Z" className="fill-primary/80" />
          </>
        )}
        {stage >= 2 && (
          <>
            <path d="M24 25 C17 25 15 19 16 16 C22 16 24 21 24 25Z" className="fill-primary/70" />
            <path d="M24 25 C31 25 33 19 32 16 C26 16 24 21 24 25Z" className="fill-primary/55" />
          </>
        )}
        {stage >= 3 && (
          <>
            <path d="M24 18 C18 18 16 13 17 10 C22 10 24 14 24 18Z" className="fill-primary/85" />
            <path d="M24 18 C30 18 32 13 31 10 C26 10 24 14 24 18Z" className="fill-primary/65" />
          </>
        )}
        {stage === 4 && (
          <g>
            {[0, 72, 144, 216, 288].map((a) => (
              <ellipse
                key={a}
                cx="24"
                cy="7"
                rx="3.4"
                ry="5"
                transform={`rotate(${a} 24 12)`}
                className="fill-accent stroke-primary/30"
                strokeWidth="1"
              />
            ))}
            <circle cx="24" cy="12" r="3" className="fill-sand" />
          </g>
        )}
      </g>
    </svg>
  );
}
