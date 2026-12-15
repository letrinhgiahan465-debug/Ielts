"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, Check, RotateCcw, Snail, Volume2, X } from "lucide-react";
import type { MinimalPairSet } from "@/domain/pronunciation/schema";
import { speak } from "@/lib/device-speech";
import { Alert } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { ProgressBar } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Mascot } from "@/components/mascot/mascot";
import { cn } from "@/lib/utils";
import { shuffle, useSpeechSupported } from "./use-speech";

const ROUNDS = 10;

interface Round {
  pair: MinimalPairSet["pairs"][number];
  /** Which word of the pair is played. */
  target: 0 | 1;
  /** Display order of the two choices. */
  order: [0 | 1, 0 | 1];
}

function makeRounds(set: MinimalPairSet): Round[] {
  const rounds: Round[] = [];
  while (rounds.length < ROUNDS) {
    for (const pair of shuffle(set.pairs)) {
      if (rounds.length >= ROUNDS) break;
      rounds.push({ pair, target: Math.random() < 0.5 ? 0 : 1, order: Math.random() < 0.5 ? [0, 1] : [1, 0] });
    }
  }
  return rounds;
}

/** Listening practice: the device says one word of a minimal pair and the learner picks it. Not saved. */
export function PairsQuiz({ set }: { set: MinimalPairSet }) {
  const supported = useSpeechSupported();
  const [rounds, setRounds] = useState<Round[] | null>(null);
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<0 | 1 | null>(null);
  const [correct, setCorrect] = useState(0);

  useEffect(() => setRounds(makeRounds(set)), [set]);
  const round = rounds?.[index];
  const play = useCallback((slow = false) => { if (round) speak(round.pair[round.target].word, slow ? 0.6 : 0.9); }, [round]);

  const restart = () => { setRounds(makeRounds(set)); setIndex(0); setPicked(null); setCorrect(0); };
  const choose = (side: 0 | 1) => {
    if (picked !== null || !round) return;
    setPicked(side);
    if (side === round.target) setCorrect((c) => c + 1);
  };
  const next = () => { setPicked(null); setIndex((i) => i + 1); };

  const back = (
    <Link href="/pronunciation" className={buttonVariants({ variant: "ghost", size: "sm" })}><ArrowLeft aria-hidden="true" /> Pronunciation</Link>
  );

  if (supported === false) {
    return (
      <div className="space-y-4">{back}
        <Alert tone="warning" title="Your browser can't play speech">This practice uses your device&apos;s voice. Try another browser, such as Chrome, Edge or Safari.</Alert>
      </div>
    );
  }
  if (!rounds || supported === null) return <div className="space-y-4">{back}<Skeleton className="h-64 w-full" /></div>;

  if (index >= rounds.length) {
    return (
      <div className="space-y-6">
        {back}
        <div className="mx-auto flex max-w-md flex-col items-center gap-3 text-center">
          <Mascot mood={correct >= 8 ? "cheer" : "thinking"} size={110} decorative />
          <h1 className="font-heading text-2xl font-black">{correct} / {rounds.length}</h1>
          <p className="text-ink-muted">{correct >= 8 ? "Your ear is tuned to this contrast. Try saying each pair aloud too." : "This contrast takes practice. Listen again slowly and look at the mouth shapes in the sound chart."}</p>
          <Button onClick={restart}><RotateCcw aria-hidden="true" /> Practise again</Button>
        </div>
      </div>
    );
  }

  const r = round!;
  return (
    <div className="space-y-6">
      {back}
      <header>
        <h1 className="font-heading text-2xl font-black">{set.title}</h1>
        <p lang="vi" className="mt-1 max-w-2xl text-sm text-ink-muted">{set.whyVi}</p>
      </header>
      <ProgressBar value={index} max={rounds.length} label={`Question ${index + 1} of ${rounds.length}`} />
      <div className="mx-auto max-w-lg rounded-card border border-line bg-surface p-6 text-center">
        <p className="font-heading font-bold">Which word do you hear?</p>
        <div className="mt-4 flex justify-center gap-3">
          <Button size="lg" onClick={() => play(false)}><Volume2 aria-hidden="true" /> Play</Button>
          <Button size="lg" variant="secondary" onClick={() => play(true)}><Snail aria-hidden="true" /> Slowly</Button>
        </div>
        <div className="mt-6 grid grid-cols-2 gap-3">
          {r.order.map((side) => {
            const w = r.pair[side];
            const isTarget = side === r.target;
            const state = picked === null ? "idle" : isTarget ? "right" : side === picked ? "wrong" : "idle";
            return (
              <button key={w.word} type="button" onClick={() => choose(side)} disabled={picked !== null}
                className={cn(
                  "flex min-h-20 flex-col items-center justify-center rounded-control border-2 p-3 font-heading text-xl font-extrabold transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-sky",
                  state === "right" && "border-leaf bg-mint",
                  state === "wrong" && "border-danger bg-danger-bg",
                  state === "idle" && "border-line bg-surface hover:border-line-strong disabled:opacity-60",
                )}>
                <span className="flex items-center gap-1.5">
                  {state === "right" && <Check className="size-5 text-leaf" aria-hidden="true" />}
                  {state === "wrong" && <X className="size-5 text-danger" aria-hidden="true" />}
                  {w.word}
                </span>
                {picked !== null && <span className="ipa mt-1 text-sm font-normal text-ink-muted">{w.ipa}</span>}
              </button>
            );
          })}
        </div>
        <div aria-live="polite" className="mt-4 min-h-6 text-sm font-bold">
          {picked !== null && (picked === r.target ? "Correct." : `It was "${r.pair[r.target].word}".`)}
        </div>
        {picked !== null && (
          <div className="mt-3 flex justify-center gap-3">
            <Button variant="soft" size="sm" onClick={() => speak(r.pair[0].word)}>{r.pair[0].word}</Button>
            <Button variant="soft" size="sm" onClick={() => speak(r.pair[1].word)}>{r.pair[1].word}</Button>
            <Button size="sm" onClick={next}>{index + 1 === rounds.length ? "See result" : "Next"}</Button>
          </div>
        )}
      </div>
      <p className="text-center text-xs text-ink-muted">Device voice, not a recording. Practice only: results here are not saved and are not a pronunciation score.</p>
    </div>
  );
}
