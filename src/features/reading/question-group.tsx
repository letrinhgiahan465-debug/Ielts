"use client";

import type { ReadingGroup, ReadingOption } from "@/domain/reading/schema";
import { fixedChoices } from "@/domain/reading/schema";
import { cn } from "@/lib/utils";

interface QuestionGroupProps {
  group: ReadingGroup;
  answers: Record<string, string>;
  onAnswer: (key: string, value: string, immediate: boolean) => void;
  onBlur: (key: string) => void;
  disabled?: boolean;
}

const BLANK = /_{3,}/;

/** One group of questions in the player. Every control has a visible label and works with the keyboard. */
export function QuestionGroup({ group, answers, onAnswer, onBlur, disabled }: QuestionGroupProps) {
  const fixed = fixedChoices(group.type);
  return (
    <section aria-labelledby={`${group.key}-title`} className="rounded-card border border-line bg-surface p-4 sm:p-5">
      <h3 id={`${group.key}-title`} className="font-heading text-base font-extrabold">{group.instructions.split(".")[0]}</h3>
      <p className="mt-1 text-sm text-ink-muted">{group.instructions.split(".").slice(1).join(".").trim()}</p>
      {group.word_limit && <p className="mt-1 text-sm font-bold text-honey">Write no more than {group.word_limit === 1 ? "ONE WORD" : `${["", "ONE", "TWO", "THREE", "FOUR", "FIVE"][group.word_limit]} WORDS`}.</p>}

      {group.type === "matching" && group.options && (
        <div className="mt-3 rounded-control bg-sunken p-3">
          <p className="text-sm font-bold">List of options</p>
          <ul className="mt-1 space-y-0.5 text-sm">
            {group.options.map((o) => (
              <li key={o.id} className="flex gap-2"><span className="w-8 shrink-0 font-bold">{o.id}</span><span>{o.text}</span></li>
            ))}
          </ul>
        </div>
      )}

      <ol className="mt-4 space-y-5">
        {group.questions.map((q) => {
          const value = answers[q.key] ?? "";
          const options: ReadingOption[] = q.options ?? group.options ?? [];
          const id = `q-${q.key}`;
          return (
            <li key={q.key} id={id} className="scroll-mt-24">
              {group.type === "completion" ? (
                <CompletionPrompt number={q.number} prompt={q.prompt} value={value} disabled={disabled}
                  onChange={(v) => onAnswer(q.key, v, false)} onBlur={() => onBlur(q.key)} />
              ) : group.type === "matching" ? (
                <label className="flex flex-wrap items-center gap-3">
                  <Num n={q.number} />
                  <span className="font-bold">{q.prompt}</span>
                  <select value={value} disabled={disabled} onChange={(e) => onAnswer(q.key, e.target.value, true)}
                    className="h-11 min-w-28 rounded-control border-2 border-line bg-surface px-3 font-bold focus-visible:border-blue focus-visible:outline-none">
                    <option value="">Choose…</option>
                    {options.map((o) => <option key={o.id} value={o.id}>{o.id}</option>)}
                  </select>
                </label>
              ) : (
                <fieldset>
                  <legend className="flex gap-3"><Num n={q.number} /><span className="pt-0.5">{q.prompt}</span></legend>
                  <div className={cn("mt-2 pl-10", fixed ? "flex flex-wrap gap-2" : "space-y-2")}>
                    {(fixed ? fixed.map((c) => ({ id: c, text: c })) : options).map((o) => {
                      const checked = value.toUpperCase() === o.id.toUpperCase();
                      return (
                        <label key={o.id} className={cn(
                          "flex cursor-pointer items-start gap-2 rounded-control border-2 px-3 py-2 text-sm transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-focus",
                          checked ? "border-blue bg-sky font-bold text-ink" : "border-line hover:border-line-strong",
                          fixed && "min-h-11 items-center font-bold",
                          disabled && "cursor-default opacity-70",
                        )}>
                          <input type="radio" name={id} value={o.id} checked={checked} disabled={disabled}
                            onChange={() => onAnswer(q.key, o.id, true)} className="sr-only" />
                          {!fixed && <span className="w-5 shrink-0 font-black">{o.id}</span>}
                          <span>{o.text}</span>
                        </label>
                      );
                    })}
                  </div>
                </fieldset>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function Num({ n }: { n: number }) {
  return <span className="grid size-7 shrink-0 place-items-center rounded-full bg-ink text-xs font-black text-ink-inverse">{n}</span>;
}

function CompletionPrompt({ number, prompt, value, onChange, onBlur, disabled }: {
  number: number; prompt: string; value: string; disabled?: boolean;
  onChange: (v: string) => void; onBlur: () => void;
}) {
  const [before, after = ""] = prompt.split(BLANK);
  return (
    <div className="flex gap-3">
      <Num n={number} />
      <p className="leading-10">
        {before}
        <input type="text" value={value} disabled={disabled} maxLength={80} autoComplete="off" spellCheck={false}
          aria-label={`Answer to question ${number}`} onChange={(e) => onChange(e.target.value)} onBlur={onBlur}
          className="mx-1 h-10 w-40 rounded-control border-2 border-line bg-surface px-2 font-bold focus-visible:border-blue focus-visible:outline-none" />
        {after}
      </p>
    </div>
  );
}
