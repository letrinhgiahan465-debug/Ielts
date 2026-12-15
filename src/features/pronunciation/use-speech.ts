"use client";

import { useEffect, useState } from "react";
import { speechSupported } from "@/lib/device-speech";

/** null until checked on the client, then whether the device can speak. */
export function useSpeechSupported(): boolean | null {
  const [supported, setSupported] = useState<boolean | null>(null);
  useEffect(() => setSupported(speechSupported()), []);
  return supported;
}

export function shuffle<T>(items: readonly T[]): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}
