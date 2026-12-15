"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, RotateCcw } from "lucide-react";
import type { StressWord } from "@/domain/pronunciation/schema";
import { Button, buttonVariants } from "@/components/ui/button";
import { ProgressBar } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Mascot } from "@/components/mascot/mascot";
import { SpeakButton } from "@/features/vocabulary/speak-button";
import { cn } from "@/lib/utils";
import { shuffle } from "./use-speech";

const ROUNDS = 12;

/** Word stress practice: pick the syllable with the main stress. Not saved. */
export function StressQuiz({ words }: { words: StressWord[] }) {
  const [order, setOrder] = useState<StressWord[] | null>(null);
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [correct, setCorrect] = useState(0);

  useEffect(() => setOrder(shuffle(words).slice(0, ROUNDS)), [words]);
  const restart = () => { setOrder(shuffle(words).slice(0, ROUNDS)); setIndex(0); setPicked(null); setCorrect(0); };

  const back = <Link href="/pronunciation" className={buttonVariants({ variant: "ghost", size: "sm" })}><ArrowLeft aria-hidden="true" /> Pronunciation</Link>;
  if (!order) return <div className="space-y-4">{back}<Skeleton className="h-64 w-full" /></div>;

  if (index >= order.length) {
    return (
      <div className="space-y-6">
        {back}
        <div className="mx-auto flex max-w-md flex-col items-center gap-3 text-center">
          <Mascot mood={correct >= 10 ? "cheer" : "thinking"} size={110} decorative />
          <h1 className="font-heading text-2xl font-black">{correct} / {order.length}</h1>
          <p className="text-ink-muted">Say each word aloud with the stressed syllable louder, longer and higher, and the others short and weak.</p>
          <Button onClick={restart}><RotateCcw aria-hidden="true" /> Practise again</Button>
        </div>
      </div>
    );
  }

  const w = order[index]!;
  const choose = (i: number) => {
    if (picked !== null) return;
    setPicked(i);
    if (i === w.stress) setCorrect((c) => c + 1);
  };

  return (
    <div className="space-y-6">
      {back}
      <header>
        <h1 className="font-heading text-2xl font-black">Word stress</h1>
        <p lang="vi" className="mt-1 max-w-2xl text-sm text-ink-muted">
          Tiếng Việt đọc mỗi âm tiết đều nhau, còn tiếng Anh nhấn mạnh một âm tiết và đọc lướt các âm còn lại. Nhấn sai chỗ có thể khiến người nghe không nhận ra từ.
        </p>
      </header>
      <ProgressBar value={index} max={order.length} label={`Word ${index + 1} of ${order.length}`} />
      <div className="mx-auto max-w-lg rounded-card border border-line bg-surface p-6 text-center">
        <p className="font-heading font-bold">Which syllable is stressed?</p>
        {w.note && <p className="mt-1 text-sm text-ink-muted">{w.note}</p>}
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          {w.syllables.map((s, i) => {
            const state = picked === null ? "idle" : i === w.stress ? "right" : i === picked ? "wrong" : "idle";
            return (
              <button key={`${s}-${i}`} type="button" onClick={() => choose(i)} disabled={picked !== null}
                aria-label={`Syllable ${i + 1}: ${s}`}
                className={cn(
                  "min-h-14 min-w-14 rounded-control border-2 px-4 font-heading text-2xl font-extrabold transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-sky",
                  state === "right" && "border-leaf bg-mint",
                  state === "wrong" && "border-danger bg-danger-bg",
                  state === "idle" && "border-line bg-surface hover:border-line-strong",
                )}>
                {s}
              </button>
            );
          })}
        </div>
        <div aria-live="polite" className="mt-5 min-h-6">
          {picked !== null && (
            <div className="flex items-center justify-center gap-3">
              <p className="font-bold">
                {picked === w.stress ? "Correct: " : "Stress falls on "}
                <span className="uppercase">{w.syllables[w.stress]}</span> <span className="ipa font-normal text-ink-muted">{w.ipa}</span>
              </p>
              <SpeakButton text={w.word} className="size-10" />
            </div>
          )}
        </div>
        {picked !== null && <Button className="mt-4" onClick={() => { setPicked(null); setIndex((i) => i + 1); }}>{index + 1 === order.length ? "See result" : "Next"}</Button>}
      </div>
      <p className="text-center text-xs text-ink-muted">In IPA, the mark ˈ comes before the stressed syllable. Practice only: results are not saved. The device voice may not always stress noun and verb pairs differently.</p>
    </div>
  );
}
