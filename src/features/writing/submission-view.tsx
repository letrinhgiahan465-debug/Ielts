import Link from "next/link";
import { ArrowLeft, Check, Lightbulb, PenLine } from "lucide-react";
import { CRITERIA, criterionLabel } from "@/domain/writing/schema";
import type { Submission } from "@/server/writing/queries";
import { Alert } from "@/components/ui/alert";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Mascot } from "@/components/mascot/mascot";

export function SubmissionView({ s, targetBand }: { s: Submission; targetBand: number }) {
  const p = s.writing_prompts;
  const back = <Link href="/writing" className={buttonVariants({ variant: "ghost", size: "sm" })}><ArrowLeft aria-hidden="true" /> Writing</Link>;
  if (s.status !== "scored" || !s.feedback) {
    return (
      <div className="space-y-4">{back}
        <Alert tone={s.status === "failed" ? "danger" : "info"} title={s.status === "failed" ? "This essay was not marked" : "Still marking"}>
          {s.status === "failed" ? "The AI marker could not finish. It did not count against your daily limit; you can submit again." : "Refresh this page in a minute."}
        </Alert>
      </div>
    );
  }
  const f = s.feedback;
  const bands = { task: s.band_task, coherence: s.band_coherence, lexical: s.band_lexical, grammar: s.band_grammar };
  const overall = s.band_overall ?? 0;
  return (
    <div className="space-y-8">
      {back}
      <header className="flex flex-wrap items-center gap-5">
        <Mascot mood={overall >= targetBand ? "cheer" : overall >= targetBand - 1 ? "happy" : "thinking"} size={88} decorative />
        <div>
          <p className="text-sm font-bold text-ink-muted">Task {p.task} · {p.title}</p>
          <h1 className="font-heading text-3xl font-black">Estimated band {overall.toFixed(1)}</h1>
          <p className="text-sm text-ink-muted">Your target: {targetBand.toFixed(1)} · {s.word_count} words{s.word_count < p.min_words ? ` (below the ${p.min_words}-word minimum)` : ""}{s.xp_awarded > 0 ? ` · +${s.xp_awarded} XP` : ""}</p>
        </div>
      </header>

      {f.off_topic && <Alert tone="warning" title="Off topic">The marker thinks this response does not answer the task, which limits the Task {p.task === 1 ? "Achievement" : "Response"} band.</Alert>}

      <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {CRITERIA.map((c) => (
          <div key={c} className="rounded-card bg-sky p-4 text-center">
            <dt className="text-sm font-bold text-ink-muted">{criterionLabel(c, p.task)}</dt>
            <dd className="font-heading text-3xl font-black tabular-nums">{bands[c]?.toFixed(0) ?? "–"}</dd>
          </div>
        ))}
      </dl>

      <Card><p>{f.overall_comment}</p></Card>

      <div className="grid gap-4 md:grid-cols-2">
        {CRITERIA.map((c) => (
          <Card key={c}>
            <h2 className="font-heading text-lg font-extrabold">{criterionLabel(c, p.task)} <span className="tabular-nums text-ink-muted">· {bands[c]?.toFixed(0)}</span></h2>
            <p className="mt-2 text-sm">{f[c].summary}</p>
            {f[c].strengths.length > 0 && (
              <ul className="mt-3 space-y-1.5 text-sm">{f[c].strengths.map((x, i) => <li key={i} className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-leaf" aria-hidden="true" /><span>{x}</span></li>)}</ul>
            )}
            {f[c].improvements.length > 0 && (
              <ul className="mt-3 space-y-1.5 text-sm">{f[c].improvements.map((x, i) => <li key={i} className="flex gap-2"><Lightbulb className="mt-0.5 size-4 shrink-0 text-honey" aria-hidden="true" /><span>{x}</span></li>)}</ul>
            )}
          </Card>
        ))}
      </div>

      {f.corrections.length > 0 && (
        <section aria-labelledby="corrections">
          <h2 id="corrections" className="font-heading text-xl font-black">Corrections</h2>
          <ul className="mt-3 space-y-3">
            {f.corrections.map((c, i) => (
              <li key={i} className="rounded-card border border-line bg-surface p-4 text-sm">
                <p><span className="font-bold text-danger">Yours:</span> <span className="line-through decoration-danger/60">{c.original}</span></p>
                <p className="mt-1"><span className="font-bold text-leaf">Better:</span> {c.improved}</p>
                <p className="mt-1 text-ink-muted">{c.reason}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {f.next_steps.length > 0 && (
        <Card tone="butter">
          <h2 className="font-heading text-lg font-extrabold">Next steps towards band {targetBand.toFixed(1)}</h2>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm">{f.next_steps.map((x, i) => <li key={i}>{x}</li>)}</ol>
        </Card>
      )}

      <details className="rounded-card border border-line bg-surface p-4">
        <summary className="cursor-pointer font-heading font-extrabold">Your response</summary>
        <p className="mt-3 whitespace-pre-line text-sm leading-relaxed">{s.essay}</p>
      </details>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-2xl text-xs text-ink-muted">Feedback and bands are written by AI (Claude) using the four public IELTS criteria. They are estimates to guide practice, not official IELTS scores, and have not yet been checked against examiner-marked samples.</p>
        <Link href={`/writing/${p.slug}`} className={buttonVariants({ variant: "secondary" })}><PenLine aria-hidden="true" /> Write again</Link>
      </div>
    </div>
  );
}
