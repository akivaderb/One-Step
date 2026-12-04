import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { UserRound } from "lucide-react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { resolveConflict, startAccount, useAccount } from "@/lib/account";

/** Starts account sync once and shows the one question sync may ever ask. */
export function AccountRunner() {
  const a = useAccount();
  useEffect(() => startAccount(), []);
  const c = a.conflict;
  return (
    <AlertDialog open={Boolean(c)}>
      <AlertDialogContent className="rounded-3xl">
        <AlertDialogHeader>
          <AlertDialogTitle className="font-display text-2xl">
            Which version should we keep?
          </AlertDialogTitle>
          <AlertDialogDescription className="space-y-2 text-base">
            <span className="block">
              This device has {c?.here}. Your account has {c?.there}.
            </span>
            <span className="block">
              The one you don’t pick is replaced, but a backup of it is kept in this browser.
            </span>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="gap-2">
          <AlertDialogCancel
            className="rounded-full"
            onClick={() => void resolveConflict("device")}
          >
            Keep this device’s goals
          </AlertDialogCancel>
          <AlertDialogAction
            className="rounded-full"
            onClick={() => void resolveConflict("account")}
          >
            Keep my account’s goals
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

const ago = (t: number) => {
  const m = Math.round((Date.now() - t) / 60000);
  return m < 1 ? "just now" : m < 60 ? `${m} min ago` : `${Math.round(m / 60)} h ago`;
};

/** Footer line: where the goals are saved. */
export function SaveNote() {
  const a = useAccount();
  const [, tick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => tick((n) => n + 1), 60000);
    return () => clearInterval(id);
  }, []);
  if (!a.ready || !a.user) {
    return (
      <span>
        Saved on this device.{" "}
        <Link to="/account" reloadDocument className="underline underline-offset-4 hover:text-foreground">
          Sign in to keep it safe
        </Link>
      </span>
    );
  }
  const text =
    a.status === "saved"
      ? `Saved to your account${a.savedAt ? ` · ${ago(a.savedAt)}` : ""}`
      : a.status === "error"
        ? "Couldn’t reach your account. Saved on this device for now."
        : a.status === "conflict"
          ? "Waiting for your choice"
          : "Saving…";
  return (
    <span>
      <span role="status">{text}</span>{" "}
      <Link to="/account" reloadDocument className="underline underline-offset-4 hover:text-foreground">
        Account
      </Link>
    </span>
  );
}

export function AccountLink() {
  const a = useAccount();
  return (
    <Link
      to="/account"
      reloadDocument
      aria-label={a.user ? `Account, ${a.user.email}` : "Sign in"}
      className="grid size-10 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
      activeProps={{ className: "bg-secondary text-secondary-foreground" }}
    >
      <UserRound className="size-5" aria-hidden="true" />
    </Link>
  );
}
