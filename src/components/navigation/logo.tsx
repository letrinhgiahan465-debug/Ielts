import Link from "next/link";
import { cn } from "@/lib/utils";

/** Wordmark: a Serenity-blue tile with the IPA schwa next to "Shino IELTS". */
export function Logo({ compact, href = "/", className }: { compact?: boolean; href?: string; className?: string }) {
  return (
    <Link href={href} className={cn("inline-flex items-center gap-2.5 rounded-control", className)} aria-label="Shino IELTS, home">
      <span
        aria-hidden="true"
        className="ipa grid size-10 shrink-0 rotate-[-6deg] place-items-center rounded-[12px] bg-accent text-2xl leading-none font-bold text-on-accent shadow-[var(--shadow-press)]"
      >
        ə
      </span>
      {!compact && (
        <span className="leading-none">
          <span className="block font-heading text-xl font-black tracking-tight text-ink">Shino</span>
          <span className="block text-[13px] font-bold text-ink-muted">IELTS</span>
        </span>
      )}
    </Link>
  );
}
