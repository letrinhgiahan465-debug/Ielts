import Link from "next/link";
import { BookOpenText, Clock, ListChecks, RotateCcw } from "lucide-react";
import type { TestListItem } from "@/domain/reading/schema";
import { formatBandEstimate } from "@/domain/reading/schema";
import type { ReadingHistoryRow } from "@/server/reading/queries";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Mascot } from "@/components/mascot/mascot";
import { OFFICIAL_PRACTICE_LINKS } from "@/content/reading/official-practice";
import { ESTIMATE_NOTE, SOURCE_LABEL, minutes } from "./labels";
import { OfficialPractice } from "./official-practice";

interface ReadingListProps {
  tests: TestListItem[];
  history: ReadingHistoryRow[];
  timeZone: string;
}

export function ReadingList({ tests, history, timeZone }: ReadingListProps) {
  return (
    <div className="space-y-8">
      <header>
        <h1 className="font-heading text-3xl font-black">Reading</h1>
        <p className="mt-2 max-w-2xl text-ink-muted">
          Academic passages in the IELTS format. The timer starts when you press Start, your answers are saved as you go, and the server marks your work when you submit.
        </p>
      </header>

      {tests.length === 0 ? (
        <EmptyState art={<Mascot mood="sleepy" size={96} decorative />} title="No reading tests yet" description="The first passages are being written. Check back soon." />
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {tests.map((t) => (
            <li key={t.slug}>
              <Card className="flex h-full flex-col">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone="mint">{t.kind === "full_test" ? "Full test" : "Practice passage"}</Badge>
                  {t.topic && <Badge tone="outline">{t.topic}</Badge>}
                </div>
                <h2 className="mt-3 font-heading text-xl font-extrabold">{t.title}</h2>
                <p className="mt-1 text-sm text-ink">{t.description}</p>
                <dl className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm text-ink-muted">
                  <div className="flex items-center gap-1.5"><dt className="sr-only">Passages</dt><BookOpenText className="size-4" aria-hidden="true" /><dd>{t.passage_count} passage{t.passage_count === 1 ? "" : "s"}</dd></div>
                  <div className="flex items-center gap-1.5"><dt className="sr-only">Questions</dt><ListChecks className="size-4" aria-hidden="true" /><dd>{t.question_count} questions</dd></div>
                  <div className="flex items-center gap-1.5"><dt className="sr-only">Time</dt><Clock className="size-4" aria-hidden="true" /><dd>{minutes(t.duration_seconds)}</dd></div>
                  {t.attempts > 0 && (
                    <div className="flex items-center gap-1.5"><dt>Best:</dt><dd className="font-bold text-ink">{t.best_raw}/{t.question_count} · band {formatBandEstimate(t.best_band)}</dd></div>
                  )}
                </dl>
                <p className="mt-3 text-xs text-ink-muted">{SOURCE_LABEL[t.source_type] ?? "Practice"} · not yet reviewed by an IELTS teacher</p>
                <div className="mt-auto pt-5">
                  <Link href={`/reading/${t.slug}`} className={buttonVariants({ variant: t.open_attempt ? "success" : "primary" })}>
                    {t.open_attempt ? "Continue" : t.attempts > 0 ? <><RotateCcw aria-hidden="true" /> Try again</> : "Start"}
                  </Link>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}

      <OfficialPractice links={OFFICIAL_PRACTICE_LINKS} />

      <section aria-labelledby="reading-history">
        <h2 id="reading-history" className="font-heading text-xl font-black">Your results</h2>
        {history.length === 0 ? (
          <p className="mt-2 text-sm text-ink-muted">Finished tests will appear here with their answers and explanations.</p>
        ) : (
          <ul className="mt-3 divide-y divide-line rounded-card border border-line bg-surface">
            {history.map((h) => (
              <li key={h.attempt_id}>
                <Link href={`/reading/attempts/${h.attempt_id}`} className="flex items-center justify-between gap-4 px-4 py-3 hover:bg-sunken focus-visible:bg-sunken">
                  <span>
                    <span className="block font-bold">{h.title}</span>
                    <span className="text-sm text-ink-muted">
                      {new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone }).format(new Date(h.finished_at))}
                    </span>
                  </span>
                  <span className="text-right">
                    <span className="block font-heading font-black tabular-nums">{h.raw_score}/{h.question_count}</span>
                    <span className="text-sm text-ink-muted">band ≈ {formatBandEstimate(h.band_estimate)}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3 text-xs text-ink-muted">{ESTIMATE_NOTE}</p>
      </section>
    </div>
  );
}
