"use client";

import { MascotSays } from "@/components/mascot/mascot-says";
import type { MascotReaction } from "@/domain/progress/mascot";

import type { Translate } from "../i18n";
import { MASCOT_ART_MOOD } from "../mascot-mood";

/** Earl (teacup mascot from the design system) reacting to real progress. */
export function MascotBubble({ reaction, t }: { reaction: MascotReaction; t: Translate }) {
  return (
    <section aria-label="Earl" className="rounded-panel bg-sky bg-paper p-5 shadow-sticker">
      <div role="status">
        <MascotSays mood={MASCOT_ART_MOOD[reaction.mood]} size={104}>
          <span className="font-heading text-base font-bold">{t(reaction.messageKey, reaction.params)}</span>
        </MascotSays>
      </div>
    </section>
  );
}
