import Link from "next/link";
import { Check, RotateCcw, X } from "lucide-react";
import type { AttemptResult, QuestionType } from "@/domain/reading/schema";
import { QUESTION_TYPE_LABEL, formatBandEstimate, questionsOf } from "@/domain/reading/schema";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { ProgressBar } from "@/components/ui/progress";
import { MascotSays } from "@/components/mascot/mascot-says";
import type { MascotMood } from "@/components/mascot/mascot";
import { cn } from "@/lib/utils";
import { ESTIMATE_NOTE } from "./labels";

export function ReadingReview({ result, targetBand }: { result: AttemptResult; targetBand: number }) {
  const { attempt, test, review } = result;
  const ratio = attempt.raw_score / attempt.question_count;
  const band = attempt.band_estimate;
  const mood: MascotMood = band !== null && band >= targetBand ? "cheer" : ratio >= 0.6 ? "happy" : "oops";
  const line =
    band !== null && band >= targetBand ? `That is at your target of ${targetBand.toFixed(1)}. Earl is boiling over!`
      : ratio >= 0.6 ? "Solid work. Read the explanations for the ones you missed: that is where the band goes up."
        : "Every wrong answer below has an explanation. Go through them, then try again tomorrow.";

  return (
    <div className="space-y-6">
      <header>
        <Link href="/reading" className="text-sm font-bold text-ink-muted hover:text-ink">← Reading</Link>
        <h1 className="mt-2 font-heading text-3xl font-black">{test.title}</h1>
      </header>

      {attempt.finish_reason === "time_up" && <Alert tone="warning" title="Time ran out">Your saved answers were marked when the timer reached zero.</Alert>}
      {attempt.test_changed && <Alert tone="info" title="This test has been edited since you took it">The review shows the answers that were used to mark your attempt.</Alert>}

      <div className="grid gap-5 md:grid-cols-[1.2fr_1fr]">
        <Card tone="mint">
          <dl className="grid grid-cols-3 gap-4 text-center">
            <div><dt className="text-sm font-bold text-ink-muted">Score</dt><dd className="font-heading text-4xl font-black tabular-nums">{attempt.raw_score}<span className="text-xl text-ink-muted">/{attempt.question_count}</span></dd></div>
            <div><dt className="text-sm font-bold text-ink-muted">Band estimate</dt><dd className="font-heading text-4xl font-black tabular-nums">{formatBandEstimate(band)}</dd></div>
            <div><dt className="text-sm font-bold text-ink-muted">XP earned</dt><dd className="font-heading text-4xl font-black tabular-nums">+{attempt.xp_awarded}</dd></div>
          </dl>
          {attempt.xp_awarded === 0 && <p className="mt-3 text-center text-sm text-ink-muted">XP for this passage is paid once a day.</p>}
          <MascotSays mood={mood} size={72} className="mt-5">{line}</MascotSays>
        </Card>
        <Card>
          <CardTitle>By question type</CardTitle>
          <ul className="mt-4 space-y-3">
            {Object.entries(attempt.breakdown ?? {}).map(([type, b]) => (
              <li key={type}>
                <div className="flex justify-between text-sm"><span className="font-bold">{QUESTION_TYPE_LABEL[type as QuestionType] ?? type}</span><span className="tabular-nums">{b.correct}/{b.total}</span></div>
                <ProgressBar value={b.correct} max={b.total} label={`${type} correct`} className="mt-1" />
              </li>
            ))}
          </ul>
        </Card>
      </div>
      <p className="text-xs text-ink-muted">{ESTIMATE_NOTE}</p>

      <section aria-labelledby="answers-heading">
        <h2 id="answers-heading" className="font-heading text-xl font-black">Answers and explanations</h2>
        <ol className="mt-3 space-y-3">
          {questionsOf(test.body).map(({ group, question, options }) => {
            const r = review[question.key];
            const correct = r?.correct ?? false;
            const show = (v: string) => {
              const o = options.find((x) => x.id.toUpperCase() === v.toUpperCase());
              return o ? `${o.id}. ${o.text}` : v;
            };
            return (
              <li key={question.key}>
                <Card className={cn("border-l-4", correct ? "border-l-leaf" : "border-l-danger")}>
                  <div className="flex items-start gap-3">
                    <span className={cn("grid size-8 shrink-0 place-items-center rounded-full", correct ? "bg-success-bg text-success" : "bg-danger-bg text-danger")}>
                      {correct ? <Check className="size-4" strokeWidth={3} aria-label="Correct" /> : <X className="size-4" strokeWidth={3} aria-label="Wrong" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm text-ink-muted">Question {question.number} · <Badge tone="outline">{QUESTION_TYPE_LABEL[group.type]}</Badge></p>
                      <p className="mt-1 font-bold">{question.prompt}</p>
                      <dl className="mt-2 grid gap-1 text-sm sm:grid-cols-[auto_1fr] sm:gap-x-3">
                        <dt className="text-ink-muted">Your answer</dt><dd className={cn("font-bold", !correct && "text-danger")}>{r?.response ? show(r.response) : "No answer"}</dd>
                        <dt className="text-ink-muted">Correct answer</dt><dd className="font-bold text-success">{(r?.accept ?? []).map(show).join(" / ")}</dd>
                      </dl>
                      {r?.explanation && <p className="mt-2 rounded-control bg-sunken p-3 text-sm">{r.explanation}</p>}
                    </div>
                  </div>
                </Card>
              </li>
            );
          })}
        </ol>
      </section>

      <div className="flex flex-wrap gap-3">
        <Link href={`/reading/${test.slug}`} className={buttonVariants()}><RotateCcw aria-hidden="true" /> Try again</Link>
        <Link href="/reading" className={buttonVariants({ variant: "secondary" })}>All reading tests</Link>
      </div>
    </div>
  );
}
