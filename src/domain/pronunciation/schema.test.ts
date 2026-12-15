import { describe, expect, it } from "vitest";
import { SOUNDS } from "@/content/pronunciation/sounds";
import { MINIMAL_PAIR_SETS, STRESS_WORDS } from "@/content/pronunciation/practice";
import { validatePronunciation } from "./schema";

describe("IPA course content", () => {
  it("passes validation", () => {
    expect(validatePronunciation(SOUNDS, MINIMAL_PAIR_SETS, STRESS_WORDS)).toEqual([]);
  });

  it("has the 44 phonemes of British English: 12 vowels, 8 diphthongs, 24 consonants", () => {
    const count = (g: string) => SOUNDS.filter((s) => s.group === g).length;
    expect(SOUNDS).toHaveLength(44);
    expect(count("short_vowel") + count("long_vowel")).toBe(12);
    expect(count("diphthong")).toBe(8);
    expect(count("consonant")).toBe(24);
    expect(new Set(SOUNDS.map((s) => s.symbol)).size).toBe(44);
  });

  it("reports a stress mark on the wrong syllable index", () => {
    const bad = [{ word: "hotel", ipa: "/həʊˈtel/", syllables: ["ho", "tel"], stress: 5 }];
    expect(validatePronunciation([], [], bad)).toContain("stress hotel: stress index out of range");
  });

  it("reports an example word that lacks its sound", () => {
    const bad = [{ ...SOUNDS[0]!, examples: [{ word: "cat", ipa: "/kæt/" }, { word: "sit", ipa: "/sɪt/" }] }];
    expect(validatePronunciation(bad, [], []).some((p) => p.includes("cat"))).toBe(true);
  });
});
