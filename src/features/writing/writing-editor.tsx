"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { ArrowLeft, Send } from "lucide-react";
import { countWords, MAX_ESSAY_CHARS, MIN_WORDS_TO_MARK } from "@/domain/writing/schema";
import type { PromptDetail } from "@/server/writing/queries";
import { submitEssayAction } from "@/server/writing/actions";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Mascot } from "@/components/mascot/mascot";
import { cn } from "@/lib/utils";
import { VisualChart } from "./visual-chart";

function clock(s: number) {
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

/** Essay editor with a live word count, a suggested-time clock and a local draft. */
export function WritingEditor({ prompt, configured, quotaLeft }: { prompt: PromptDetail; configured: boolean; quotaLeft: number }) {
  const router = useRouter();
  const draftKey = `shino-writing-draft:${prompt.slug}`;
  const [text, setText] = useState("");
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const loaded = useRef(false);

  useEffect(() => {
    const saved = window.localStorage.getItem(draftKey);
    if (saved) setText(saved);
    loaded.current = true;
    const t = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(t);
  }, [draftKey]);
  useEffect(() => {
    if (!loaded.current) return;
    const t = window.setTimeout(() => window.localStorage.setItem(draftKey, text), 400);
    return () => window.clearTimeout(t);
  }, [text, draftKey]);

  const words = countWords(text);
  const overTime = seconds > prompt.suggested_minutes * 60;
  const canSubmit = configured && quotaLeft > 0 && words >= MIN_WORDS_TO_MARK && !pending;

  const submit = () => {
    setError(null);
    startTransition(async () => {
      const res = await submitEssayAction(prompt.slug, text);
      if (!res.ok) { setError(res.error); return; }
      window.localStorage.removeItem(draftKey);
      router.push(`/writing/submissions/${res.data.submissionId}`);
    });
  };

  return (
    <div className="space-y-5">
      <Link href="/writing" className={buttonVariants({ variant: "ghost", size: "sm" })}><ArrowLeft aria-hidden="true" /> Writing</Link>
      <div className="grid gap-6 lg:grid-cols-2">
        <section aria-labelledby="task-heading" className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="pink">Task {prompt.task}</Badge>
            <Badge tone="outline">{prompt.suggested_minutes} min suggested</Badge>
            <Badge tone="outline">at least {prompt.min_words} words</Badge>
          </div>
          <h1 id="task-heading" className="font-heading text-2xl font-black">{prompt.title}</h1>
          <div className="whitespace-pre-line rounded-card border border-line bg-surface p-4">{prompt.prompt}</div>
          {prompt.visual && <VisualChart visual={prompt.visual} />}
          <p className="text-xs text-ink-muted">Shino original practice task, not an official IELTS question.</p>
        </section>

        <section aria-labelledby="answer-heading" className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <h2 id="answer-heading" className="font-heading text-lg font-extrabold">Your response</h2>
            <span className={cn("rounded-full px-3 py-1 font-heading text-sm font-bold tabular-nums", overTime ? "bg-butter text-honey" : "bg-sunken text-ink-muted")} aria-label={`Time spent ${clock(seconds)}`}>
              {clock(seconds)}
            </span>
          </div>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value.slice(0, MAX_ESSAY_CHARS))}
            disabled={pending}
            spellCheck={false}
            autoCorrect="off"
            autoCapitalize="sentences"
            aria-describedby="word-count"
            className="min-h-[24rem] w-full rounded-card border-2 border-line bg-surface p-4 text-base leading-relaxed text-ink focus-visible:border-blue focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-sky disabled:opacity-70"
            placeholder="Write your answer here. Spell check is off, as in the computer-delivered test."
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p id="word-count" aria-live="polite" className={cn("text-sm font-bold tabular-nums", words >= prompt.min_words ? "text-leaf" : "text-ink-muted")}>
              {words} / {prompt.min_words} words
            </p>
            <Button onClick={submit} disabled={!canSubmit}>
              <Send aria-hidden="true" /> {pending ? "Marking…" : "Get feedback"}
            </Button>
          </div>
          {pending && (
            <div className="flex items-center gap-3 rounded-card bg-sky p-4" role="status">
              <Mascot mood="thinking" size={56} decorative />
              <p className="text-sm">Earl is reading your essay. Careful marking takes up to a minute, so please keep this page open.</p>
            </div>
          )}
          {error && <Alert tone="danger" title="Not marked">{error}</Alert>}
          {!configured && <Alert tone="info" title="AI feedback is not switched on yet">You can write and your draft is saved on this device. Feedback opens once the site owner adds the Claude API key.</Alert>}
          {configured && quotaLeft === 0 && <Alert tone="warning" title="Daily limit reached">You have used today&apos;s AI marking. Your draft is saved on this device.</Alert>}
          <p className="text-xs text-ink-muted">Your draft is saved in this browser as you type. Feedback is written by AI (Claude) on the four public criteria. Bands are estimates, not official IELTS scores. You can mark {quotaLeft} more essay{quotaLeft === 1 ? "" : "s"} today.</p>
        </section>
      </div>
    </div>
  );
}
