import type { ReadingPassage } from "@/domain/reading/schema";

export function PassageView({ passage }: { passage: ReadingPassage }) {
  return (
    <article aria-label={`Reading passage: ${passage.title}`} className="mx-auto max-w-[68ch]">
      <h2 className="font-heading text-2xl font-black">{passage.title}</h2>
      <div className="mt-4 space-y-4 text-[17px] leading-8">
        {passage.paragraphs.map((p, i) => (
          <p key={i} className="flex gap-3">
            {p.label && <span className="w-5 shrink-0 font-heading font-black text-blue" aria-label={`Paragraph ${p.label}`}>{p.label}</span>}
            <span>{p.text}</span>
          </p>
        ))}
      </div>
    </article>
  );
}
