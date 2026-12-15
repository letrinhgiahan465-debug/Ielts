import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Mascot, type MascotMood } from "./mascot";

interface MascotSaysProps {
  mood?: MascotMood;
  size?: number;
  children: ReactNode;
  /** Which side the bubble sits on, relative to the mascot. */
  side?: "right" | "top";
  className?: string;
}

/**
 * Mascot plus speech bubble. The text in the bubble carries the meaning, so
 * the mascot itself is decorative here.
 */
export function MascotSays({ mood = "idle", size = 88, children, side = "right", className }: MascotSaysProps) {
  return (
    <div className={cn("flex gap-3", side === "right" ? "items-end" : "flex-col-reverse items-center", className)}>
      <Mascot mood={mood} size={size} decorative />
      <div
        className={cn(
          "relative rounded-card border-2 border-ink/80 bg-surface px-4 py-3 font-semibold text-ink shadow-sticker",
          side === "right" ? "mb-6 rounded-bl-md" : "rounded-b-md",
        )}
      >
        {children}
      </div>
    </div>
  );
}
