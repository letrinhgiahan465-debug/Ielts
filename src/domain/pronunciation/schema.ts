import { z } from "zod";

/** Shapes for the IPA course content in src/content/pronunciation. */

export const SOUND_GROUPS = ["short_vowel", "long_vowel", "diphthong", "consonant"] as const;
export type SoundGroup = (typeof SOUND_GROUPS)[number];

export const SOUND_GROUP_LABEL: Record<SoundGroup, string> = {
  short_vowel: "Short vowels",
  long_vowel: "Long vowels",
  diphthong: "Diphthongs",
  consonant: "Consonants",
};

const slug = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/);
const ipaWord = z.object({ word: z.string().min(1).max(40), ipa: z.string().regex(/^\/.+\/$/) });

export const soundSchema = z.object({
  slug,
  symbol: z.string().min(1).max(4),
  group: z.enum(SOUND_GROUPS),
  /** For consonants: voiced or voiceless. */
  voicing: z.enum(["voiced", "voiceless"]).optional(),
  /** Short description of how the sound is made, in English. */
  how: z.string().min(1).max(300),
  examples: z.array(ipaWord).min(2).max(4),
  /** A common difficulty for Vietnamese speakers, in Vietnamese. Empty when there is no common one. */
  tipVi: z.string().max(400),
});
export type Sound = z.infer<typeof soundSchema>;

export const minimalPairSetSchema = z.object({
  slug,
  title: z.string().min(1).max(80),
  /** The two sounds being contrasted, as IPA symbols. */
  contrast: z.tuple([z.string().min(1).max(6), z.string().min(1).max(6)]),
  whyVi: z.string().min(1).max(400),
  pairs: z.array(z.tuple([ipaWord, ipaWord])).min(4).max(12),
});
export type MinimalPairSet = z.infer<typeof minimalPairSetSchema>;

export const stressWordSchema = z.object({
  word: z.string().min(1).max(40),
  ipa: z.string().regex(/^\/.+\/$/),
  /** The word split into spoken syllables, for the quiz buttons. */
  syllables: z.array(z.string().min(1)).min(2).max(6),
  /** Index into syllables of the syllable with primary stress. */
  stress: z.number().int().min(0),
  note: z.string().max(200).optional(),
});
export type StressWord = z.infer<typeof stressWordSchema>;

/** Checks the course content. Returns problems found (empty when valid). */
export function validatePronunciation(sounds: Sound[], pairSets: MinimalPairSet[], stress: StressWord[]): string[] {
  const problems: string[] = [];
  const seen = new Set<string>();
  for (const s of sounds) {
    const r = soundSchema.safeParse(s);
    if (!r.success) problems.push(`sound ${s.slug}: ${r.error.issues[0]?.message}`);
    if (seen.has(s.slug)) problems.push(`duplicate sound ${s.slug}`);
    seen.add(s.slug);
    if ((s.group === "consonant") !== (s.voicing !== undefined)) problems.push(`sound ${s.slug}: voicing is for consonants only`);
    for (const e of s.examples) {
      if (!e.ipa.includes(s.symbol)) problems.push(`sound ${s.slug}: example ${e.word} ${e.ipa} lacks /${s.symbol}/`);
    }
  }
  for (const set of pairSets) {
    const r = minimalPairSetSchema.safeParse(set);
    if (!r.success) problems.push(`pairs ${set.slug}: ${r.error.issues[0]?.message}`);
    for (const [a, b] of set.pairs) {
      if (a.word === b.word) problems.push(`pairs ${set.slug}: ${a.word} paired with itself`);
      if (!a.ipa.includes(set.contrast[0])) problems.push(`pairs ${set.slug}: ${a.word} ${a.ipa} lacks /${set.contrast[0]}/`);
      if (set.contrast[1] !== "∅" && !b.ipa.includes(set.contrast[1])) problems.push(`pairs ${set.slug}: ${b.word} ${b.ipa} lacks /${set.contrast[1]}/`);
    }
  }
  for (const w of stress) {
    const r = stressWordSchema.safeParse(w);
    if (!r.success) problems.push(`stress ${w.word}: ${r.error.issues[0]?.message}`);
    if (w.stress >= w.syllables.length) problems.push(`stress ${w.word}: stress index out of range`);
    if (w.syllables.join("").replace(/[^a-z]/gi, "").toLowerCase() !== w.word.replace(/[^a-z]/gi, "").toLowerCase()) {
      problems.push(`stress ${w.word}: syllables do not spell the word`);
    }
    if ((w.ipa.match(/ˈ/g) ?? []).length !== 1) problems.push(`stress ${w.word}: IPA needs exactly one primary stress mark`);
  }
  return problems;
}
