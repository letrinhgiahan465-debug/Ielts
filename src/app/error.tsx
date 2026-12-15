"use client";

import { Mascot } from "@/components/mascot/mascot";
import { Button } from "@/components/ui/button";

/** Last-resort error screen. Details go to the server log, never to the learner. */
export default function AppError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 px-4 text-center">
      <Mascot mood="oops" size={140} decorative />
      <h1 className="font-heading text-2xl font-black">Oops, something spilled.</h1>
      <p className="text-ink-muted">This page did not load. Please try again; if it still fails, come back in a few minutes.</p>
      <Button onClick={reset}>Try again</Button>
    </main>
  );
}
