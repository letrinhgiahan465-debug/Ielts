/**
 * TypeScript mirror of the colour tokens in src/app/globals.css.
 * Used by tests (contrast checks) and by places that need a resolved colour,
 * such as chart libraries. Keep both files in sync.
 */
export const palette = {
  light: {
    bg: "#f6f8fc",
    surface: "#ffffff",
    sunken: "#eef2f9",
    ink: "#3f3c4a",
    inkMuted: "#625e6e",
    roseQuartz: "#f7cac9",
    serenity: "#92a8d1",
    pink: "#fbe0df",
    mint: "#e2f0df",
    sky: "#e1e8f5",
    butter: "#fff0d8",
    rose: "#a5435a",
    leaf: "#2d7149",
    blue: "#3f5b91",
    honey: "#8a5a08",
    onAccent: "#ffffff",
    danger: "#b4322a",
    dangerBg: "#fde3df",
  },
  dark: {
    bg: "#1b1a26",
    surface: "#262535",
    sunken: "#21202e",
    ink: "#f2eef6",
    inkMuted: "#c3bdcf",
    roseQuartz: "#f7cac9",
    serenity: "#92a8d1",
    pink: "#47293a",
    mint: "#22392b",
    sky: "#26314d",
    butter: "#433420",
    rose: "#f7b5bf",
    leaf: "#93d6ab",
    blue: "#aec2ea",
    honey: "#f1cb86",
    onAccent: "#2a1620",
    danger: "#ff9f95",
    dangerBg: "#4a2523",
  },
} as const;

export type ThemeName = keyof typeof palette;

/** WCAG 2.x relative luminance of a #rrggbb colour. */
export function luminance(hex: string): number {
  const value = hex.replace("#", "");
  const channels = [0, 2, 4].map((i) => parseInt(value.slice(i, i + 2), 16) / 255);
  const [r, g, b] = channels.map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)) as [
    number,
    number,
    number,
  ];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio between two #rrggbb colours (1 to 21). */
export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}
