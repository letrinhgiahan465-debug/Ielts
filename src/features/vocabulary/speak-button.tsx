"use client";

import { Volume2 } from "lucide-react";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

/**
 * Plays a word with the device's own text-to-speech voice (British English
 * when available). Labelled as a device voice: it is not a recording.
 */
export function SpeakButton({ text, className, label }: { text: string; className?: string; label?: string }) {
  const [supported, setSupported] = useState(false);
  useEffect(() => setSupported(typeof window !== "undefined" && "speechSynthesis" in window), []);
  if (!supported) return null;
  const speak = () => {
    const synth = window.speechSynthesis;
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    const voices = synth.getVoices();
    u.voice = voices.find((v) => v.lang === "en-GB") ?? voices.find((v) => v.lang.startsWith("en")) ?? null;
    u.lang = u.voice?.lang ?? "en-GB";
    u.rate = 0.9;
    synth.speak(u);
  };
  return (
    <button type="button" onClick={speak} title="Device voice, not a recording"
      aria-label={label ?? `Listen to "${text}" (device voice)`}
      className={cn("grid size-11 shrink-0 place-items-center rounded-full bg-sky text-blue hover:brightness-95", className)}>
      <Volume2 className="size-5" aria-hidden="true" />
    </button>
  );
}
