import { useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";

import { Field, Panel, Pills, fieldClass } from "@/components/app/bits";
import { ConfirmDelete } from "@/components/app/confirm";
import { Loading, PageHead, Shell } from "@/components/app/shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  retrySync,
  sendReset,
  signIn,
  signInWithGoogle,
  signOut,
  signUp,
  useAccount,
  type AuthResult,
} from "@/lib/account";

export const Route = createFileRoute("/account")({
  head: () => ({
    meta: [
      { title: "Account · One Step" },
      {
        name: "description",
        content: "Sign in to keep your goals safe and the same on every device.",
      },
      { property: "og:title", content: "Account · One Step" },
      { property: "og:description", content: "Sign in to keep your goals safe and the same on every device." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AccountPage,
});

function AccountPage() {
  const a = useAccount();
  return (
    <Shell>
      <PageHead title="Account" />
      {!a.ready ? <Loading /> : a.user ? <SignedIn /> : <SignedOut />}
    </Shell>
  );
}

function SignedOut() {
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const run = async (task: () => Promise<AuthResult>) => {
    setBusy(true);
    setMsg("");
    const r = await task();
    setBusy(false);
    if (!r.ok) setMsg(r.message);
    else if (r.note) setMsg(r.note);
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim() || password.length < 8) {
      return setMsg(
        !email.trim() ? "Enter your email." : "Use a password with at least 8 characters.",
      );
    }
    void run(() => (mode === "in" ? signIn(email, password) : signUp(email, password)));
  };

  return (
    <div className="grid max-w-4xl gap-12 md:grid-cols-[1fr_1.1fr]">
      <div>
        <h2 className="font-display text-3xl font-semibold leading-tight">
          Keep your goals safe, and the same on every device.
        </h2>
        <p className="mt-4 text-lg text-muted-foreground">
          One Step works without an account. Your goals are saved in this browser. An account adds a
          private copy that follows you to your phone and laptop. Only you can read it.
        </p>
      </div>
      <Panel>
        <Pills
          value={mode}
          label="Sign in or create an account"
          options={[
            { value: "in", label: "Sign in" },
            { value: "up", label: "Create account" },
          ]}
          onChange={(m) => {
            setMode(m);
            setMsg("");
          }}
        />
        <form onSubmit={submit} className="mt-8 space-y-5" noValidate>
          <Field label="Email" htmlFor="email">
            <Input
              id="email"
              type="email"
              autoComplete="email"
              value={email}
              className={fieldClass + " h-12"}
              onChange={(e) => setEmail(e.target.value)}
            />
          </Field>
          <Field
            label="Password"
            htmlFor="password"
            {...(mode === "up" ? { hint: "At least 8 characters." } : {})}
          >
            <Input
              id="password"
              type="password"
              autoComplete={mode === "in" ? "current-password" : "new-password"}
              value={password}
              className={fieldClass + " h-12"}
              onChange={(e) => setPassword(e.target.value)}
            />
          </Field>
          {msg && (
            <p role="alert" className="rounded-2xl bg-sand px-4 py-3 text-[0.95rem]">
              {msg}
            </p>
          )}
          <Button type="submit" disabled={busy} className="h-12 w-full rounded-full text-base">
            {mode === "in" ? "Sign in" : "Create account"}
          </Button>
          {mode === "in" && (
            <button
              type="button"
              className="text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground"
              onClick={() =>
                email.trim()
                  ? void run(() => sendReset(email))
                  : setMsg("Enter your email above, then choose this again.")
              }
            >
              Forgot your password?
            </button>
          )}
        </form>
        <div className="my-6 flex items-center gap-4 text-sm text-muted-foreground">
          <span className="h-px flex-1 bg-border" />
          or
          <span className="h-px flex-1 bg-border" />
        </div>
        <Button
          type="button"
          variant="outline"
          disabled={busy}
          className="h-12 w-full rounded-full text-base"
          onClick={() => void run(signInWithGoogle)}
        >
          Continue with Google
        </Button>
      </Panel>
    </div>
  );
}

function SignedIn() {
  const a = useAccount();
  const [out, setOut] = useState("");
  const status =
    a.status === "saved"
      ? "Everything is saved to your account."
      : a.status === "error"
        ? "We couldn’t reach your account just now. Your goals are safe on this device, and we’ll keep trying."
        : a.status === "conflict"
          ? "Choose which version to keep."
          : "Saving your latest changes…";

  return (
    <div className="max-w-xl">
      <Panel>
        <p className="text-sm text-muted-foreground">Signed in as</p>
        <p className="mt-1 font-display text-3xl font-semibold">{a.user?.email}</p>
        <p role="status" className="mt-6 text-lg">
          {status}
        </p>
        {a.status === "error" && (
          <Button variant="secondary" className="mt-4 rounded-full" onClick={retrySync}>
            Try again
          </Button>
        )}
        <p className="mt-6 text-sm text-muted-foreground">
          Your goals load automatically when you sign in on another device.
        </p>
      </Panel>
      <div className="mt-8">
        <ConfirmDelete
          title="Sign out of this device?"
          body={
            a.status === "saved"
              ? "Your goals stay safe in your account. They’ll be cleared from this device, and come back when you sign in again."
              : "Your latest changes aren’t in your account yet, so they will stay on this device until they’re saved."
          }
          action="Sign out"
          onConfirm={() =>
            void signOut().then((r) =>
              setOut(
                r.cleared
                  ? ""
                  : "Signed out. Your goals stayed on this device because the last changes weren’t saved to your account yet.",
              ),
            )
          }
          trigger={
            <Button variant="ghost" className="-ml-4 text-muted-foreground">
              Sign out
            </Button>
          }
        />
        {out && <p className="mt-3 text-sm text-muted-foreground">{out}</p>}
      </div>
    </div>
  );
}
