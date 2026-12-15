/**
 * The device's own text-to-speech voice (British English when the device has one).
 * Anything played this way is labelled as a device voice: it is not a recording,
 * and it cannot pronounce an isolated IPA sound, only whole words.
 */
export function speechSupported(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

export function britishVoice(): SpeechSynthesisVoice | null {
  if (!speechSupported()) return null;
  const voices = window.speechSynthesis.getVoices();
  return voices.find((v) => v.lang === "en-GB") ?? voices.find((v) => v.lang.startsWith("en")) ?? null;
}

export function speak(text: string, rate = 0.9): void {
  if (!speechSupported()) return;
  const synth = window.speechSynthesis;
  synth.cancel();
  const u = new SpeechSynthesisUtterance(text);
  const voice = britishVoice();
  u.voice = voice;
  u.lang = voice?.lang ?? "en-GB";
  u.rate = rate;
  synth.speak(u);
}
