import Link from "next/link";
import { AudioLines, ChevronRight } from "lucide-react";
import type { MinimalPairSet, Sound } from "@/domain/pronunciation/schema";
import { Card } from "@/components/ui/card";
import { SoundChart } from "./sound-chart";

export function PronunciationHome({ sounds, pairSets }: { sounds: Sound[]; pairSets: MinimalPairSet[] }) {
  return (
    <div className="space-y-10">
      <header>
        <h1 className="font-heading text-3xl font-black">Pronunciation</h1>
        <p className="mt-2 max-w-2xl text-ink-muted">
          The 44 sounds of British English in IPA, with example words and tips for Vietnamese speakers. Then train your ear with minimal pairs and practise word stress.
        </p>
      </header>

      <section aria-labelledby="chart">
        <h2 id="chart" className="font-heading text-xl font-black">The sound chart</h2>
        <p className="mt-1 text-sm text-ink-muted">Choose a sound to see how to make it.</p>
        <div className="mt-4"><SoundChart sounds={sounds} /></div>
      </section>

      <section aria-labelledby="pairs">
        <h2 id="pairs" className="font-heading text-xl font-black">Minimal pairs</h2>
        <p className="mt-1 text-sm text-ink-muted">Two words that differ by one sound. Listen and choose the word you hear.</p>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {pairSets.map((s) => (
            <li key={s.slug}>
              <Link href={`/pronunciation/pairs/${s.slug}`} className="block h-full rounded-card focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-sky">
                <Card interactive className="flex h-full items-center justify-between gap-3">
                  <span>
                    <span className="block font-heading font-extrabold">{s.title}</span>
                    <span className="mt-0.5 block text-sm text-ink-muted">{s.pairs[0]![0].word} / {s.pairs[0]![1].word} · {s.pairs.length} pairs</span>
                  </span>
                  <ChevronRight className="size-5 shrink-0 text-ink-muted" aria-hidden="true" />
                </Card>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="stress">
        <h2 id="stress" className="font-heading text-xl font-black">Word stress</h2>
        <Link href="/pronunciation/stress" className="mt-4 block rounded-card focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-sky">
          <Card interactive tone="sky" className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-3">
              <AudioLines className="size-6 text-blue" aria-hidden="true" />
              <span>
                <span className="block font-heading font-extrabold">Find the stressed syllable</span>
                <span className="block text-sm text-ink-muted">Academic words and noun / verb pairs such as REcord and reCORD.</span>
              </span>
            </span>
            <ChevronRight className="size-5 shrink-0 text-ink-muted" aria-hidden="true" />
          </Card>
        </Link>
      </section>

      <p className="text-xs text-ink-muted">Pronunciation scoring with a speech assessment service comes with the Speaking module. Until then, this section is practice only and nothing here is scored.</p>
    </div>
  );
}
