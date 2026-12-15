"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import type { RatingName } from "@/domain/srs/types";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { MascotSays } from "@/components/mascot/mascot-says";
import { SpeakButton } from "@/features/vocabulary/speak-button";
import { formatInterval } from "@/features/vocabulary/labels";
import { cn } from "@/lib/utils";
import { submitReviewAction } from "../actions";
import type { ReviewErrorCode } from "../schemas";
import type { ReviewCardView } from "../queries";

const RATINGS: { name: RatingName; label: string; help: string; className: string }[] = [
  { name: "again", label: "Again", help: "I forgot it", className: "border-danger/40 bg-danger-bg hover:brightness-95" },
  { name: "hard", label: "Hard", help: "I remembered with effort", className: "border-honey/40 bg-butter hover:brightness-95" },
  { name: "good", label: "Good", help: "I remembered it", className: "border-leaf/40 bg-mint hover:brightness-95" },
  { name: "easy", label: "Easy", help: "Too easy", className: "border-blue/40 bg-sky hover:brightness-95" },
];

const ERRORS: Record<ReviewErrorCode, string> = {
  invalid_input: "That answer could not be saved.",
  not_signed_in: "Your session has ended. Please sign in again.",
  card_not_found: "This word is no longer in your queue.",
  not_due: "This word is not due yet. Skipping it.",
  new_limit_reached: "You have reached today's limit of new words.",
  stale_card: "This word was already reviewed in another tab. Skipping it.",
  rate_limited: "Slow down a little: too many answers in one minute.",
  server_error: "Something went wrong. Please try again.",
};

type Phase = "front" | "back" | "saving";

/**
 * Flashcard session. Only a rating after revealing the answer is sent; the
 * server checks the word is due and computes the next date (FSRS).
 */
export function ReviewSession({ cards }: { cards: ReviewCardView[] }) {
  const router = useRouter();
  const [queue, setQueue] = useState(cards);
  const [phase, setPhase] = useState<Phase>("front");
  const [error, setError] = useState<string | null>(null);
  const [answered, setAnswered] = useState(0);
  const [forgot, setForgot] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const shownAt = useRef(0);
  const revealedAt = useRef<number | null>(null);
  const pendingId = useRef<string | null>(null);
  const skipped = useRef(new Set<string>());
  const current = queue[0];

  useEffect(() => {
    setRefreshing(false);
    setQueue((q) => (q.length === 0 ? cards.filter((c) => !skipped.current.has(c.vocabularyId)) : q));
  }, [cards]);

  useEffect(() => {
    shownAt.current = performance.now();
    revealedAt.current = null;
    pendingId.current = null;
    setPhase("front");
  }, [current?.vocabularyId, current?.reps]);

  const advance = useCallback(() => {
    setQueue((q) => {
      const rest = q.slice(1);
      if (rest.length === 0) {
        setRefreshing(true);
        router.refresh();
      }
      return rest;
    });
  }, [router]);

  const reveal = useCallback(() => {
    if (phase !== "front") return;
    revealedAt.current = performance.now();
    setPhase("back");
  }, [phase]);

  const rate = useCallback(async (rating: RatingName) => {
    if (!current || phase !== "back") return;
    setPhase("saving");
    setError(null);
    pendingId.current ??= crypto.randomUUID();
    const now = performance.now();
    const result = await submitReviewAction({
      reviewId: pendingId.current,
      vocabularyId: current.vocabularyId,
      rating,
      expectedReps: current.reps,
      revealMs: Math.round((revealedAt.current ?? now) - shownAt.current),
      answerMs: Math.round(now - shownAt.current),
    }).catch(() => ({ ok: false as const, error: "server_error" as const }));
    if (result.ok) {
      setAnswered((n) => n + 1);
      if (rating === "again") setForgot((n) => n + 1);
      advance();
      return;
    }
    setError(ERRORS[result.error]);
    if (["stale_card", "not_due", "card_not_found", "new_limit_reached"].includes(result.error)) advance();
    else setPhase("back");
  }, [current, phase, advance]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const t = e.target as HTMLElement | null;
      if (t && ["INPUT", "TEXTAREA", "SELECT", "BUTTON"].includes(t.tagName) && e.key !== " ") return;
      if (phase === "front" && (e.key === " " || e.key === "Enter")) {
        e.preventDefault();
        reveal();
      } else if (phase === "back" && ["1", "2", "3", "4"].includes(e.key)) {
        e.preventDefault();
        void rate(RATINGS[Number(e.key) - 1]!.name);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, reveal, rate]);

  if (!current) {
    if (refreshing) return <Card className="p-8 text-center text-ink-muted" role="status">Checking for more words…</Card>;
    const finished = answered > 0;
    return (
      <Card className="flex flex-col items-center gap-4 p-8 text-center" role="status">
        <MascotSays mood={finished ? "cheer" : "sleepy"} size={88}>
          {finished ? `Done for now! ${answered} answer${answered === 1 ? "" : "s"}, ${forgot} forgotten. See you tomorrow.` : "Nothing to review right now."}
        </MascotSays>
        {!finished && <p className="text-ink-muted">Add a word set in Vocabulary, or come back when words are due.</p>}
        <Link href="/vocabulary" className={buttonVariants({ variant: "secondary" })}>Vocabulary</Link>
      </Card>
    );
  }

  const remaining = {
    learning: queue.filter((c) => c.queue === "learning").length,
    review: queue.filter((c) => c.queue === "review").length,
    new: queue.filter((c) => c.queue === "new").length,
  };

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <dl className="flex justify-center gap-8 text-center" aria-label="Words left">
        {([["new", "New", "text-blue"], ["learning", "Learning", "text-rose"], ["review", "Due", "text-leaf"]] as const).map(([key, label, color]) => (
          <div key={key}>
            <dt className="text-sm text-ink-muted">{label}</dt>
            <dd className={cn("font-heading text-2xl font-black tabular-nums", color, current.queue === key && "underline underline-offset-4")}>{remaining[key]}</dd>
          </div>
        ))}
      </dl>

      <Card className="flex min-h-80 flex-col items-center justify-center gap-3 p-8 text-center" aria-live="polite">
        {current.lapses >= 3 && <Badge tone="danger">Difficult word</Badge>}
        <p className="font-heading text-5xl font-black break-words sm:text-6xl">{current.headword}</p>
        <p className="text-sm italic text-ink-muted">{current.partOfSpeech}</p>
        {phase === "front" ? (
          <>
            <p className="text-ink-muted">Say the meaning and the pronunciation in your head, then check.</p>
            <Button size="lg" onClick={reveal} autoFocus className="min-w-48">Show answer</Button>
          </>
        ) : (
          <div className="w-full space-y-3">
            <div className="flex items-center justify-center gap-3">
              <span className="font-ipa text-2xl text-blue">{current.ipa}</span>
              <SpeakButton text={current.headword} />
            </div>
            <p className="text-2xl font-bold">{current.meaningVi}</p>
            <p className="text-ink-muted">{current.definitionEn}</p>
            <div className="rounded-control bg-sunken p-3 text-left text-sm">
              <div className="flex items-start justify-between gap-2">
                <p>{current.exampleEn}</p>
                <SpeakButton text={current.exampleEn} label="Listen to the example (device voice)" className="size-9" />
              </div>
              {current.exampleVi && <p className="mt-1 text-ink-muted">{current.exampleVi}</p>}
            </div>
            {current.collocations.length > 0 && <p className="text-sm"><span className="font-bold">Collocations: </span>{current.collocations.join(" · ")}</p>}
          </div>
        )}
      </Card>

      {phase !== "front" && (
        <section aria-labelledby="rate-h">
          <h2 id="rate-h" className="text-center font-heading font-extrabold">How well did you remember it?</h2>
          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {RATINGS.map((r, i) => (
              <button key={r.name} type="button" disabled={phase === "saving"} onClick={() => void rate(r.name)}
                aria-keyshortcuts={String(i + 1)} title={r.help}
                className={cn("flex min-h-14 flex-col items-center justify-center rounded-control border-2 px-3 py-2 font-heading font-extrabold disabled:opacity-60", r.className)}>
                <span>{r.label}</span>
                <span className="text-xs font-bold text-ink-muted">{formatInterval(current.intervals[r.name].minutes)}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {error && <Alert tone="warning" title={error} />}

      <div className="flex items-center justify-between gap-2">
        <p className="hidden text-sm text-ink-muted sm:block">Keys: Space shows the answer, 1–4 rate it.</p>
        <Button variant="ghost" disabled={phase === "saving"} onClick={() => { skipped.current.add(current.vocabularyId); advance(); }}>Skip</Button>
      </div>
    </div>
  );
}
