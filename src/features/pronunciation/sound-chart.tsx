"use client";

import { useState } from "react";
import { SOUND_GROUPS, SOUND_GROUP_LABEL, type Sound } from "@/domain/pronunciation/schema";
import { Badge } from "@/components/ui/badge";
import { SpeakButton } from "@/features/vocabulary/speak-button";
import { cn } from "@/lib/utils";

/** The 44-sound chart. Selecting a sound shows how to make it, example words and a tip. */
export function SoundChart({ sounds }: { sounds: Sound[] }) {
  const [selected, setSelected] = useState<string>(sounds[0]?.slug ?? "");
  const current = sounds.find((s) => s.slug === selected) ?? sounds[0];

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
      <div className="space-y-5">
        {SOUND_GROUPS.map((group) => (
          <section key={group} aria-labelledby={`group-${group}`}>
            <h3 id={`group-${group}`} className="font-heading text-sm font-extrabold uppercase tracking-wide text-ink-muted">{SOUND_GROUP_LABEL[group]}</h3>
            <ul className="mt-2 grid grid-cols-4 gap-2 sm:grid-cols-6 md:grid-cols-8">
              {sounds.filter((s) => s.group === group).map((s) => (
                <li key={s.slug}>
                  <button
                    type="button"
                    onClick={() => setSelected(s.slug)}
                    aria-pressed={s.slug === current?.slug}
                    aria-label={`/${s.symbol}/ as in ${s.examples[0]?.word}`}
                    className={cn(
                      "flex h-16 w-full flex-col items-center justify-center rounded-control border-2 transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-sky",
                      s.slug === current?.slug ? "border-blue bg-sky" : "border-line bg-surface hover:border-line-strong",
                    )}
                  >
                    <span className="ipa text-xl font-bold leading-none">{s.symbol}</span>
                    <span className="mt-1 text-xs text-ink-muted">{s.examples[0]?.word}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      {current && (
        <aside aria-live="polite" className="h-fit rounded-card border border-line bg-surface p-5 lg:sticky lg:top-6">
          <div className="flex items-center gap-3">
            <span className="ipa grid size-16 place-items-center rounded-card bg-sky text-4xl font-bold text-blue">{current.symbol}</span>
            <div>
              <p className="font-heading text-lg font-extrabold">{SOUND_GROUP_LABEL[current.group].replace(/s$/, "")}</p>
              {current.voicing && <Badge tone="outline">{current.voicing}</Badge>}
            </div>
          </div>
          <p className="mt-4 text-sm">{current.how}</p>
          <ul className="mt-4 space-y-2">
            {current.examples.map((e) => (
              <li key={e.word} className="flex items-center justify-between gap-3 rounded-control bg-sunken px-3 py-2">
                <span>
                  <span className="font-bold">{e.word}</span> <span className="ipa text-ink-muted">{e.ipa}</span>
                </span>
                <SpeakButton text={e.word} className="size-10" />
              </li>
            ))}
          </ul>
          {current.tipVi && (
            <div className="mt-4 rounded-control bg-butter p-3 text-sm">
              <p className="font-bold">Tip for Vietnamese speakers</p>
              <p lang="vi" className="mt-1">{current.tipVi}</p>
            </div>
          )}
          <p className="mt-4 text-xs text-ink-muted">Audio uses your device&apos;s voice, so it plays whole words, not single sounds.</p>
        </aside>
      )}
    </div>
  );
}
