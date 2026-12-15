import { ExternalLink } from "lucide-react";
import type { OfficialPracticeLink } from "@/content/reading/official-practice";

export function OfficialPractice({ links }: { links: readonly OfficialPracticeLink[] }) {
  return (
    <section aria-labelledby="official-practice" className="rounded-card border border-line bg-surface p-5">
      <h2 id="official-practice" className="font-heading text-xl font-black">Free official practice</h2>
      <p className="mt-1 max-w-2xl text-sm text-ink-muted">
        The IELTS test partners publish free practice tests. They open on their own websites, and your scores there are not saved in Shino.
      </p>
      <ul className="mt-4 grid gap-3 md:grid-cols-2">
        {links.map((l) => (
          <li key={l.url}>
            <a
              href={l.url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex h-full items-start justify-between gap-3 rounded-control border-2 border-line p-4 hover:border-line-strong focus-visible:border-blue focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-sky"
            >
              <span>
                <span className="block text-xs font-bold uppercase tracking-wide text-ink-muted">{l.provider}</span>
                <span className="mt-0.5 block font-heading font-extrabold">{l.title}</span>
                <span className="mt-1 block text-sm text-ink">{l.description}</span>
              </span>
              <ExternalLink className="mt-1 size-4 shrink-0 text-ink-muted" aria-hidden="true" />
              <span className="sr-only">(opens in a new tab)</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
