import { Wind } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

/** A one-minute pause. The circle only moves once the person opens it. */
export function BreatheDialog() {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button
          variant="ghost"
          className="-ml-4 gap-2 text-muted-foreground hover:text-foreground sm:ml-0"
        >
          <Wind aria-hidden="true" />
          Take a minute to breathe
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md rounded-3xl text-center">
        <DialogHeader className="items-center text-center sm:text-center">
          <DialogTitle className="font-display text-3xl">Just breathe</DialogTitle>
          <DialogDescription>
            Follow the circle for a minute. Nothing else needs doing right now.
          </DialogDescription>
        </DialogHeader>
        <div className="relative mx-auto my-6 grid size-56 place-items-center" aria-hidden="true">
          <div className="breathe-orb absolute inset-0 rounded-full bg-gradient-to-b from-accent to-secondary" />
          <p className="relative size-full font-display text-2xl text-secondary-foreground">
            <span className="breathe-in absolute inset-0 grid place-items-center">Breathe in</span>
            <span className="breathe-out absolute inset-0 grid place-items-center">
              Breathe out
            </span>
          </p>
        </div>
        <p className="sr-only">Breathe in slowly for five seconds, then out for five seconds.</p>
      </DialogContent>
    </Dialog>
  );
}
