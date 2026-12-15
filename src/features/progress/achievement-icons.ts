/** Emoji shown for each achievement icon code stored in public.achievements.icon. */
export const ACHIEVEMENT_ICONS: Record<string, string> = {
  footprints: "👣", star: "⭐", flag: "🚩", trophy: "🏆", book: "📗", books: "📚", flame: "🔥", clock: "⏰",
  scroll: "📜", sparkles: "✨", medal: "🏅", zap: "⚡", repeat: "🔁", headphones: "🎧", "book-open": "📖",
  puzzle: "🧩", mic: "🎤", "pen-line": "✍️", "audio-lines": "🗣️",
};

export const achievementIcon = (code: string, fallback = "🎖️") => ACHIEVEMENT_ICONS[code] ?? fallback;
