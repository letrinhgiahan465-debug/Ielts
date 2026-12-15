"use client";

import { useEffect } from "react";
import { Mascot } from "@/components/mascot/mascot";
import { Button } from "@/components/ui/button";

export default function PronunciationError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("[pronunciation] page failed", error.digest ?? error.message);
  }, [error]);
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center gap-4 py-16 text-center">
      <Mascot mood="oops" size={96} decorative />
      <p role="alert" className="font-heading text-lg font-bold">Couldn&apos;t load this page. Please try again.</p>
      <Button onClick={reset}>Try again</Button>
    </div>
  );
}
