import { cn } from "@/lib/utils";

/**
 * Earl, the Shino IELTS mascot.
 *
 * An original character: a slightly dramatic English teacup with a
 * Rose Quartz band, sitting on a Serenity saucer. He boils over when a goal is
 * reached and goes cold when a day is skipped. Colours are fixed (not theme
 * tokens) so the character looks the same in light and dark mode.
 * Artwork follows the approved design canvas (Earl: six moods).
 */
export type MascotMood = "idle" | "happy" | "cheer" | "thinking" | "oops" | "sleepy" | "surprised" | "cold";

export const mascotMoodLabels: Record<MascotMood, string> = {
  idle: "Earl, relaxed",
  happy: "Earl, smiling",
  cheer: "Earl, boiling over with joy",
  thinking: "Earl, thinking",
  oops: "Earl, spilling a little tea",
  sleepy: "Earl, sleepy",
  surprised: "Earl, surprised",
  cold: "Earl, gone cold",
};

const INK = "#8a5a78";
const EYE = "#3b3550";
const CUP = "#ffffff";
const CUP_COLD = "#eef4fb";
const BAND = "#f7cac9"; /* Rose Quartz */
const TEA = "#c98b5e";
const SAUCER = "#e1e8f5";
const SAUCER_INK = "#4b5f8e";
const STEAM = "#92a8d1"; /* Serenity */
const BLUSH = "#ff9fb8";
const MOUTH = "#f48ba8";
const ICE = "#7fb3d1";

interface MascotProps {
  mood?: MascotMood;
  size?: number;
  /** Set when the mascot is decoration next to text that already says the same thing. */
  decorative?: boolean;
  animated?: boolean;
  className?: string;
}

export function Mascot({ mood = "idle", size = 120, decorative = false, animated = true, className }: MascotProps) {
  const motion = animated
    ? ({ idle: "animate-bob", happy: "animate-bob", cheer: "animate-pop", thinking: "", oops: "animate-shake", sleepy: "", surprised: "animate-pop", cold: "" } as const)[mood]
    : "";
  return (
    <svg
      viewBox="0 0 140 140"
      width={size}
      height={size}
      role={decorative ? undefined : "img"}
      aria-hidden={decorative ? true : undefined}
      aria-label={decorative ? undefined : mascotMoodLabels[mood]}
      className={cn("shrink-0 motion-reduce:animate-none", motion, className)}
    >
      <Above mood={mood} />
      <ellipse cx="70" cy="128" rx="56" ry="8" fill={SAUCER} stroke={SAUCER_INK} strokeWidth="3" />
      <path
        d="M24 44 H116 C116 92 100 122 70 122 C40 122 24 92 24 44 Z"
        fill={mood === "cold" ? CUP_COLD : CUP}
        stroke={INK}
        strokeWidth="4"
        strokeLinejoin="round"
      />
      <path d="M116 56 C140 56 140 92 112 92" fill="none" stroke={INK} strokeWidth="5" strokeLinecap="round" />
      <path d="M26 58 H114" stroke={BAND} strokeWidth="8" />
      <ellipse cx="70" cy="44" rx="46" ry="8" fill={TEA} stroke={INK} strokeWidth="4" />
      <Face mood={mood} />
    </svg>
  );
}

/** Steam, sparks, ice and other things above the cup. */
function Above({ mood }: { mood: MascotMood }) {
  const steam = (d: string) => <path d={d} fill="none" stroke={STEAM} strokeWidth="5" strokeLinecap="round" />;
  switch (mood) {
    case "cheer":
      return (
        <g>
          {steam("M50 30 C38 18 60 12 50 2 M70 28 C60 16 80 10 70 0 M90 30 C80 18 100 12 90 2")}
          <path d="M14 30 L22 38 M126 30 L118 38" stroke="#e0a23a" strokeWidth="4" strokeLinecap="round" />
        </g>
      );
    case "cold":
      return <rect x="94" y="22" width="20" height="20" rx="4" fill="#e1f2fb" stroke={ICE} strokeWidth="3" transform="rotate(15 104 32)" />;
    case "thinking":
      return (
        <g>
          {steam("M64 30 C54 22 68 16 62 10")}
          <text x="76" y="20" fontFamily="Nunito, sans-serif" fontWeight="800" fontSize="22" fill="#3f5b91">?</text>
        </g>
      );
    case "oops":
      return (
        <g>
          {steam("M64 30 C54 20 70 14 64 4")}
          <path d="M116 50 C128 60 126 72 120 80 C114 72 112 60 116 50 Z" fill={TEA} />
        </g>
      );
    case "sleepy":
      return (
        <g fontFamily="Nunito, sans-serif" fontWeight="800" fill={STEAM}>
          <text x="90" y="24" fontSize="18">z</text>
          <text x="104" y="12" fontSize="14">z</text>
        </g>
      );
    case "surprised":
      return (
        <g>
          {steam("M56 30 C46 20 62 14 56 4 M84 30 C74 20 90 14 84 4")}
          <path d="M70 6 V16 M70 22 V24" stroke="#e0a23a" strokeWidth="4" strokeLinecap="round" />
        </g>
      );
    default:
      return steam("M64 30 C54 20 70 14 64 4");
  }
}

function Blush() {
  return (
    <g>
      <ellipse cx="44" cy="92" rx="7" ry="4" fill={BLUSH} opacity="0.8" />
      <ellipse cx="96" cy="92" rx="7" ry="4" fill={BLUSH} opacity="0.8" />
    </g>
  );
}

function Face({ mood }: { mood: MascotMood }) {
  const line = { fill: "none", stroke: EYE, strokeWidth: 4, strokeLinecap: "round" as const };
  const mouth = { fill: "none", stroke: INK, strokeWidth: 3.5, strokeLinecap: "round" as const };
  switch (mood) {
    case "cheer":
      return (
        <g>
          <path d="M48 74 L60 80 L48 86 M92 74 L80 80 L92 86" {...line} strokeLinejoin="round" />
          <Blush />
          <path d="M58 92 Q70 114 82 92 Z" fill={MOUTH} stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />
        </g>
      );
    case "cold":
      return (
        <g>
          <circle cx="56" cy="80" r="5" fill={EYE} />
          <circle cx="84" cy="80" r="5" fill={EYE} />
          <path d="M62 100 Q70 94 78 100" {...mouth} />
          <path d="M38 104 Q42 98 44 104" fill="none" stroke={ICE} strokeWidth="3" strokeLinecap="round" />
        </g>
      );
    case "thinking":
      return (
        <g>
          <path d="M50 80 H60" {...line} />
          <circle cx="84" cy="80" r="6" fill={EYE} />
          <circle cx="86" cy="78" r="2" fill="#fff" />
          <Blush />
          <path d="M64 96 H78" {...mouth} />
        </g>
      );
    case "oops":
      return (
        <g>
          <circle cx="54" cy="78" r="7" fill={EYE} />
          <circle cx="86" cy="78" r="7" fill={EYE} />
          <circle cx="56" cy="75" r="2.5" fill="#fff" />
          <circle cx="88" cy="75" r="2.5" fill="#fff" />
          <path d="M44 86 C42 94 46 98 42 104 L48 104 C46 98 48 94 46 86 Z" fill="#bfe3f7" />
          <path d="M60 100 Q66 94 70 100 Q74 106 80 100" {...mouth} />
        </g>
      );
    case "sleepy":
      return (
        <g>
          <path d="M50 80 Q56 86 62 80 M78 80 Q84 86 90 80" {...line} />
          <Blush />
          <ellipse cx="70" cy="98" rx="5" ry="4" fill={MOUTH} stroke={INK} strokeWidth="3" />
        </g>
      );
    case "surprised":
      return (
        <g>
          <circle cx="55" cy="79" r="7" fill={EYE} />
          <circle cx="85" cy="79" r="7" fill={EYE} />
          <circle cx="57" cy="76" r="2.5" fill="#fff" />
          <circle cx="87" cy="76" r="2.5" fill="#fff" />
          <Blush />
          <ellipse cx="70" cy="99" rx="6" ry="7" fill={MOUTH} stroke={INK} strokeWidth="3" />
        </g>
      );
    case "happy":
      return (
        <g>
          <path d="M52 80 Q56 74 60 80 M80 80 Q84 74 88 80" {...line} />
          <Blush />
          <path d="M60 92 Q70 104 80 92" {...mouth} />
        </g>
      );
    default:
      return (
        <g>
          <path d="M52 80 Q56 74 60 80 M80 80 Q84 74 88 80" {...line} />
          <Blush />
          <path d="M62 94 Q70 100 78 94" {...mouth} />
        </g>
      );
  }
}
