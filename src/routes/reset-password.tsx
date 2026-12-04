import { useState, type FormEvent } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";

import { Field, Panel, fieldClass } from "@/components/app/bits";
import { PageHead, Shell } from "@/components/app/shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { setNewPassword } from "@/lib/account";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "New password · One Step" },
      { name: "description", content: "Reset your One Step account password." },
      { property: "og:title", content: "New password · One Step" },
      { property: "og:description", content: "Reset your One Step account password." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ResetPage,
});

function ResetPage() {
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState("");
  const [done, setDone] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (password.length < 8) return setMsg("Use a password with at least 8 characters.");
    const r = await setNewPassword(password);
    if (r.ok) setDone(true);
    else setMsg(r.message);
  };
  return (
    <Shell>
      <PageHead title="New password" />
      <div className="max-w-md">
        <Panel>
          {done ? (
            <>
              <p className="text-lg">Your password is updated.</p>
              <Button asChild className="mt-6 rounded-full">
                <Link to="/">Go to Today</Link>
              </Button>
            </>
          ) : (
            <form onSubmit={(e) => void submit(e)} className="space-y-5" noValidate>
              <Field label="New password" htmlFor="new-password" hint="At least 8 characters.">
                <Input
                  id="new-password"
                  type="password"
                  autoComplete="new-password"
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
              <Button type="submit" className="h-12 w-full rounded-full text-base">
                Save password
              </Button>
            </form>
          )}
        </Panel>
      </div>
    </Shell>
  );
}
