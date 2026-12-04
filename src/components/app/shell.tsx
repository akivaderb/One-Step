import { useRef, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ChartLine, Mountain, Sprout, Sun } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { AccountLink, SaveNote } from "@/components/app/account-ui";
import { replaceAll, useApp, type AppState } from "@/lib/store";

const NAV = [
  { to: "/", label: "Today", icon: Sun, exact: true },
  { to: "/goals", label: "Goals", icon: Mountain, exact: false },
  { to: "/habits", label: "Habits", icon: Sprout, exact: false },
  { to: "/review", label: "Review", icon: ChartLine, exact: false },
] as const;

export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <Link
      to="/"
      className={"inline-flex items-baseline gap-2 " + className}
      aria-label="One Step, home"
    >
      <span className="size-2.5 translate-y-px rounded-full bg-primary" aria-hidden="true" />
      <span className="font-display text-2xl font-semibold tracking-tight">One Step</span>
    </Link>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  return (
    <div className="relative min-h-screen pb-28 md:pb-16">
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="drift absolute -left-32 top-1/3 size-[26rem] rounded-full bg-[radial-gradient(circle,var(--accent),transparent_68%)] opacity-40" />
        <div className="drift absolute -right-24 bottom-0 size-[30rem] rounded-full bg-[radial-gradient(circle,var(--sand),transparent_68%)] opacity-40 [animation-delay:-7s]" />
      </div>
      <header className="mx-auto flex max-w-5xl items-center justify-between px-5 pt-6 md:px-8 md:pt-8">
        <Wordmark />
        <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
          {NAV.map((n) => (
            <Link
              key={n.to}
              to={n.to}
              activeOptions={{ exact: n.exact }}
              className="rounded-full px-4 py-2 text-[0.95rem] text-muted-foreground transition-colors hover:text-foreground"
              activeProps={{ className: "bg-secondary text-secondary-foreground font-medium" }}
            >
              {n.label}
            </Link>
          ))}
          <AccountLink />
        </nav>
        <span className="md:hidden">
          <AccountLink />
        </span>
      </header>
      <main className="mx-auto max-w-5xl px-5 pt-10 md:px-8 md:pt-14">{children}</main>
      <footer className="mx-auto mt-20 flex max-w-5xl items-center justify-between px-5 text-sm text-muted-foreground md:px-8">
        <SaveNote />
        <BackupDialog />
      </footer>
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
      >
        <ul className="mx-auto flex max-w-md">
          {NAV.map((n) => (
            <li key={n.to} className="flex-1">
              <Link
                to={n.to}
                activeOptions={{ exact: n.exact }}
                className="flex flex-col items-center gap-1 py-3 text-xs text-muted-foreground"
                activeProps={{ className: "text-primary font-medium" }}
              >
                <n.icon className="size-5" aria-hidden="true" />
                {n.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}

function BackupDialog() {
  const { s } = useApp();
  const [text, setText] = useState("");
  const [msg, setMsg] = useState("");
  const area = useRef<HTMLTextAreaElement>(null);

  const open = (o: boolean) => {
    if (o) {
      setText(JSON.stringify(s));
      setMsg("");
    }
  };
  const restore = () => {
    try {
      const parsed = JSON.parse(text) as Partial<AppState>;
      if (!Array.isArray(parsed.goals) || !Array.isArray(parsed.habits)) throw new Error("shape");
      replaceAll(parsed);
      setMsg("Backup restored.");
    } catch {
      setMsg("That text isn’t a backup from One Step.");
    }
  };

  return (
    <Dialog onOpenChange={open}>
      <DialogTrigger asChild>
        <button className="underline-offset-4 hover:text-foreground hover:underline">
          Back up your data
        </button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">Back up your data</DialogTitle>
          <DialogDescription>
            Everything lives in this browser. Copy the text below somewhere safe. To restore, paste
            a backup here and choose Restore.
          </DialogDescription>
        </DialogHeader>
        <Textarea
          ref={area}
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={8}
          className="font-mono text-xs"
        />
        <div className="flex items-center gap-3">
          <Button
            variant="secondary"
            onClick={() => {
              void navigator.clipboard?.writeText(text).then(() => setMsg("Copied."));
            }}
          >
            Copy
          </Button>
          <Button onClick={restore}>Restore</Button>
          <span role="status" className="text-sm text-muted-foreground">
            {msg}
          </span>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function PageHead({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
      <h1 className="font-display text-5xl font-semibold leading-none tracking-tight md:text-6xl">
        {title}
      </h1>
      {children}
    </div>
  );
}

export function Loading() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading">
      <div className="h-40 animate-pulse rounded-3xl bg-secondary/60" />
      <div className="h-20 animate-pulse rounded-2xl bg-secondary/40" />
    </div>
  );
}
