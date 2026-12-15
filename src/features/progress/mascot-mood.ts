import type { MascotMood as ReactionMood } from "@/domain/progress/mascot";
import type { MascotMood as ArtMood } from "@/components/mascot/mascot";

/** Maps progress reactions to the design system's mascot expressions. */
export const MASCOT_ART_MOOD: Record<ReactionMood, ArtMood> = {
  welcome: "happy",
  celebrate: "cheer",
  proud: "happy",
  happy: "idle",
  worried: "cold",
  encourage: "thinking",
  sleepy: "sleepy",
};
