import Link from "next/link";
import { PenLine } from "lucide-react";
import type { PromptListItem, WritingHistoryRow } from "@/server/writing/queries";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export function WritingList({ prompts, history, quotaLeft, configured, timeZone }: {
  prompts: PromptListItem[]; history: WritingHistoryRow[]; quotaLeft: number; configured: boolean; timeZone: string;
}) {
  return (
    <div className="space-y-8">
      <header>
        <h1 className="font-heading text-3xl font-black">Writing</h1>
        <p className="mt-2 max-w-2xl text-ink-muted">
          Academic Task 1 and Task 2 practice. Write your response, then get AI feedback on the four public criteria with corrections and next steps towards your target band.
        </p>
      </header>
      {!configured && <Alert tone="info" title="AI feedback is not switched on yet">You can already practise writing; feedback opens once the Claude API key is added.</Alert>}

      {([1, 2] as const).map((task) => (
        <section key={task} aria-labelledby={`task-${task}`}>
          <h2 id={`task-${task}`} className="font-heading text-xl font-black">Task {task}</h2>
          <p className="mt-1 text-sm text-ink-muted">{task === 1 ? "Describe a chart in at least 150 words (about 20 minutes)." : "Write an essay of at least 250 words (about 40 minutes). Task 2 counts twice as much as Task 1."}</p>
          <ul className="mt-3 grid gap-4 md:grid-cols-2">
            {prompts.filter((p) => p.task === task).map((p) => (
              <li key={p.slug}>
                <Card className="flex h-full flex-col">
                  <div className="flex flex-wrap gap-2"><Badge tone="pink">Task {p.task}</Badge><Badge tone="outline">{p.topic}</Badge></div>
                  <h3 className="mt-3 font-heading text-lg font-extrabold">{p.title}</h3>
                  <p className="mt-1 text-sm text-ink-muted">{p.suggested_minutes} min · at least {p.min_words} words{p.attempts > 0 && p.best_overall !== null ? ` · best ≈ ${p.best_overall.toFixed(1)}` : ""}</p>
                  <div className="mt-auto pt-4">
                    <Link href={`/writing/${p.slug}`} className={buttonVariants()}><PenLine aria-hidden="true" /> {p.attempts > 0 ? "Write again" : "Start writing"}</Link>
                  </div>
                </Card>
              </li>
            ))}
          </ul>
        </section>
      ))}

      <section aria-labelledby="writing-history">
        <h2 id="writing-history" className="font-heading text-xl font-black">Your feedback</h2>
        {history.length === 0 ? (
          <p className="mt-2 text-sm text-ink-muted">Marked essays will appear here.</p>
        ) : (
          <ul className="mt-3 divide-y divide-line rounded-card border border-line bg-surface">
            {history.map((h) => (
              <li key={h.id}>
                <Link href={`/writing/submissions/${h.id}`} className="flex items-center justify-between gap-4 px-4 py-3 hover:bg-sunken focus-visible:bg-sunken">
                  <span>
                    <span className="block font-bold">Task {h.writing_prompts.task}: {h.writing_prompts.title}</span>
                    <span className="text-sm text-ink-muted">{new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone }).format(new Date(h.created_at))} · {h.word_count} words</span>
                  </span>
                  <span className="font-heading font-black tabular-nums">≈ {h.band_overall?.toFixed(1) ?? "–"}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3 text-xs text-ink-muted">AI marking left today: {quotaLeft}. Band estimates come from AI and are not official IELTS scores.</p>
      </section>
    </div>
  );
}
