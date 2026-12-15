"use client";

import { Check, Loader2, Plus } from "lucide-react";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { addTopicToReviewAction, addWordToReviewAction } from "./actions";

export function AddTopicButton({ topicKey, remaining }: { topicKey: string; remaining: number }) {
  const [pending, start] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  if (remaining === 0) return <p className="flex items-center gap-1.5 text-sm font-bold text-leaf"><Check className="size-4" aria-hidden="true" /> Every word is in your review queue</p>;
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button disabled={pending} onClick={() => start(async () => {
        const r = await addTopicToReviewAction(topicKey);
        setMessage(r.ok ? `${r.added} word${r.added === 1 ? "" : "s"} added. New words appear in Review, up to 10 a day.` : r.error);
      })}>
        {pending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Plus aria-hidden="true" />} Add {remaining} word{remaining === 1 ? "" : "s"} to review
      </Button>
      {message && <p role="status" className="text-sm text-ink-muted">{message}</p>}
    </div>
  );
}

export function AddWordButton({ id, topicKey }: { id: string; topicKey: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <>
      <Button size="sm" variant="secondary" disabled={pending} onClick={() => start(async () => {
        const r = await addWordToReviewAction(id, topicKey);
        if (!r.ok) setError(r.error);
      })}>
        {pending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Plus aria-hidden="true" />} Review
      </Button>
      {error && <span role="alert" className="text-xs text-danger">{error}</span>}
    </>
  );
}
