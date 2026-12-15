import { describe, expect, it } from "vitest";

import { mascotMoodLabels } from "@/components/mascot/mascot";
import { MASCOT_ART_MOOD } from "@/features/progress/mascot-mood";

describe("mascot mood mapping", () => {
  it("maps every progress reaction to an existing mascot expression", () => {
    for (const art of Object.values(MASCOT_ART_MOOD)) expect(mascotMoodLabels).toHaveProperty(art);
  });

  it("never shows the crying 'oops' face for progress reactions (encourage, don't scold)", () => {
    expect(Object.values(MASCOT_ART_MOOD)).not.toContain("oops");
  });
});
