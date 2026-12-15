"use client";

import { useEffect } from "react";
import { Mascot } from "@/components/mascot/mascot";

export default function ProgressError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("[progress] dashboard failed", error.digest ?? error.message);
  }, [error]);

  return (
    <main className="mx-auto flex max-w-xl flex-col items-center gap-4 px-4 py-16 text-center">
      <Mascot mood="oops" size={96} decorative />
      <p role="alert" className="font-heading text-lg font-bold">
        Couldn&apos;t load your progress. Please try again.
      </p>
      <button
        type="button"
        onClick={reset}
        className="min-h-11 rounded-full bg-accent px-6 font-bold text-on-accent hover:bg-accent-hover"
      >
        Try again
      </button>
    </main>
  );
}
