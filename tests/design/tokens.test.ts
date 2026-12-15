import { describe, expect, it } from "vitest";
import { contrastRatio, palette, type ThemeName } from "@/lib/design-tokens";

/** Every pair below appears in the UI as text on a background. */
const textPairs: Array<[keyof (typeof palette)["light"], keyof (typeof palette)["light"]]> = [
  ["ink", "bg"],
  ["inkMuted", "sunken"],
  ["inkMuted", "pink"],
  ["inkMuted", "sky"],
  ["rose", "bg"],
  ["blue", "bg"],
  ["ink", "surface"],
  ["ink", "sunken"],
  ["ink", "pink"],
  ["ink", "mint"],
  ["ink", "sky"],
  ["ink", "butter"],
  ["inkMuted", "bg"],
  ["inkMuted", "surface"],
  ["rose", "surface"],
  ["rose", "pink"],
  ["leaf", "mint"],
  ["leaf", "surface"],
  ["blue", "sky"],
  ["blue", "surface"],
  ["honey", "butter"],
  ["honey", "surface"],
  ["onAccent", "rose"],
  ["danger", "dangerBg"],
  ["danger", "surface"],
  ["onAccent", "blue"],
];

describe.each(["light", "dark"] as ThemeName[])("%s theme contrast", (theme) => {
  it.each(textPairs)("%s on %s meets WCAG AA (4.5:1)", (fg, bg) => {
    const colours = palette[theme];
    expect(contrastRatio(colours[fg], colours[bg])).toBeGreaterThanOrEqual(4.5);
  });
});

describe("brand swatches", () => {
  it("light ink is readable on full-strength Rose Quartz (used for sticker labels)", () => {
    expect(contrastRatio(palette.light.ink, palette.light.roseQuartz)).toBeGreaterThanOrEqual(4.5);
  });
});
