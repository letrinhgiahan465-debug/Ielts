"use client";

import { Volume2 } from "lucide-react";
import { useEffect, useState } from "react";
import { speak, speechSupported } from "@/lib/device-speech";
import { cn } from "@/lib/utils";

/**
 * Plays a word with the device's own text-to-speech voice (British English
 * when available). Labelled as a device voice: it is not a recording.
 */
export function SpeakButton({ text, className, label, rate }: { text: string; className?: string; label?: string; rate?: number }) {
  const [supported, setSupported] = useState(false);
  useEffect(() => setSupported(speechSupported()), []);
  if (!supported) return null;
  return (
    <button type="button" onClick={() => speak(text, rate)} title="Device voice, not a recording"
      aria-label={label ?? `Listen to "${text}" (device voice)`}
      className={cn("grid size-11 shrink-0 place-items-center rounded-full bg-sky text-blue hover:brightness-95", className)}>
      <Volume2 className="size-5" aria-hidden="true" />
    </button>
  );
}
