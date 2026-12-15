import Link from "next/link";
import { ArrowLeft, Layers } from "lucide-react";
import type { MasteryLevel } from "@/domain/srs";
import { TOPIC_SKILL_LABEL } from "@/domain/vocabulary/schema";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { ProgressBar } from "@/components/ui/progress";
import { Mascot } from "@/components/mascot/mascot";
import type { TopicSummary, TopicWord } from "./queries";
import { MASTERY_LABEL } from "./labels";
import { AddTopicButton, AddWordButton } from "./add-buttons";
import { SpeakButton } from "./speak-button";

const skillLabel = (s: string) => TOPIC_SKILL_LABEL[s as keyof typeof TOPIC_SKILL_LABEL] ?? s;

export function VocabularyHome({ topics, due, mastery }: { topics: TopicSummary[]; due: number; mastery: Record<MasteryLevel, number> | null }) {
  const started = mastery ? Object.entries(mastery).filter(([k]) => k !== "not_started").reduce((s, [, n]) => s + n, 0) : 0;
  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-heading text-3xl font-black">Vocabulary</h1>
          <p className="mt-2 max-w-2xl text-ink-muted">Academic words with British IPA, Vietnamese meanings and examples. Add a set, then review a few minutes a day: the schedule (FSRS) brings each word back just before you would forget it.</p>
        </div>
        <Link href="/review" className={buttonVariants({ size: "lg", variant: due > 0 ? "primary" : "secondary" })}>
          <Layers aria-hidden="true" /> Review{due > 0 ? ` (${due})` : ""}
        </Link>
      </header>

      {mastery && started > 0 && (
        <Card>
          <h2 className="font-heading text-lg font-extrabold">Your words</h2>
          <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {(["learning", "familiar", "known", "mastered"] as const).map((m) => (
              <div key={m} className="rounded-control bg-sunken p-3 text-center">
                <dt className="text-sm font-bold text-ink-muted">{MASTERY_LABEL[m].text}</dt>
                <dd className="font-heading text-2xl font-black tabular-nums">{mastery[m]}</dd>
              </div>
            ))}
          </dl>
        </Card>
      )}

      {topics.length === 0 ? (
        <EmptyState art={<Mascot mood="sleepy" size={96} decorative />} title="No word sets yet" description="The first sets are being written." />
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {topics.map((t) => (
            <li key={t.key}>
              <Card interactive className="relative h-full">
                <Badge tone="butter">{skillLabel(t.skill)}</Badge>
                <h2 className="mt-3 font-heading text-xl font-extrabold">
                  <Link href={`/vocabulary/${t.key}`} className="after:absolute after:inset-0 after:rounded-card focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-focus">{t.title}</Link>
                </h2>
                <p className="mt-1 text-sm">{t.description}</p>
                <div className="mt-4 flex justify-between text-sm"><span className="text-ink-muted">{t.words} words · {t.queued} added</span><span className="font-bold">{t.learned} studied</span></div>
                <ProgressBar value={t.learned} max={t.words} label={`${t.title}: words studied`} fill="leaf" className="mt-1" />
              </Card>
            </li>
          ))}
        </ul>
      )}
      <p className="text-xs text-ink-muted">Shino original sets: examples and Vietnamese meanings are written for this site and not yet reviewed by an IELTS teacher. The listen button uses your device&apos;s voice.</p>
    </div>
  );
}

export function TopicScreen({ topic, words }: { topic: TopicSummary; words: TopicWord[] }) {
  const remaining = words.filter((w) => !w.queued).length;
  return (
    <div className="space-y-6">
      <header>
        <Link href="/vocabulary" className="inline-flex items-center gap-1 text-sm font-bold text-ink-muted hover:text-ink"><ArrowLeft className="size-4" aria-hidden="true" /> Vocabulary</Link>
        <h1 className="mt-2 font-heading text-3xl font-black">{topic.title}</h1>
        <p className="mt-1 text-ink-muted">{topic.description}</p>
        <div className="mt-4"><AddTopicButton topicKey={topic.key} remaining={remaining} /></div>
      </header>
      <ul className="space-y-3">
        {words.map((w) => (
          <li key={w.id}>
            <Card>
              <div className="flex flex-wrap items-start gap-3">
                <SpeakButton text={w.headword} />
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <span className="font-heading text-xl font-black">{w.headword}</span>
                    <span className="font-ipa text-lg text-blue">{w.ipa}</span>
                    <span className="text-sm italic text-ink-muted">{w.part_of_speech}</span>
                    <Badge tone="outline">Band {w.band}+</Badge>
                  </p>
                  <p className="mt-1 font-bold">{w.meaning_vi}</p>
                  <p className="text-sm text-ink-muted">{w.definition_en}</p>
                  <p className="mt-2 rounded-control bg-sunken p-3 text-sm"><span className="block">{w.example_en}</span>{w.example_vi && <span className="block text-ink-muted">{w.example_vi}</span>}</p>
                  {w.collocations && w.collocations.length > 0 && <p className="mt-2 text-sm"><span className="font-bold">Collocations: </span>{w.collocations.join(" · ")}</p>}
                </div>
                <div className="flex flex-col items-end gap-1">
                  {w.queued ? <Badge tone={MASTERY_LABEL[w.mastery].tone}>{MASTERY_LABEL[w.mastery].text}</Badge> : <AddWordButton id={w.id} topicKey={topic.key} />}
                  {w.is_difficult && <Badge tone="danger">Difficult</Badge>}
                </div>
              </div>
            </Card>
          </li>
        ))}
      </ul>
    </div>
  );
}
