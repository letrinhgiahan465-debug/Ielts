"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { ArrowLeft, Check, Clock, CloudOff, Loader2 } from "lucide-react";
import type { TestGet } from "@/domain/reading/schema";
import { questionsOf } from "@/domain/reading/schema";
import { finishReadingAttemptAction, saveReadingAnswerAction, startReadingAttemptAction } from "@/server/reading/actions";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Modal } from "@/components/ui/modal";
import { Tabs } from "@/components/ui/tabs";
import { MascotSays } from "@/components/mascot/mascot-says";
import { cn } from "@/lib/utils";
import { PassageView } from "./passage-view";
import { QuestionGroup } from "./question-group";
import { SOURCE_LABEL, formatClock, minutes } from "./labels";

interface ReadingPlayerProps {
  data: TestGet;
  /** Server time when the page was rendered, used to correct the browser clock. */
  serverNow: number;
}

type SaveState = "idle" | "saving" | "saved" | "error";

export function ReadingPlayer({ data, serverNow }: ReadingPlayerProps) {
  const { test, attempt } = data;
  const router = useRouter();
  const [starting, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  if (!attempt) {
    const questionCount = questionsOf(test.body).length;
    return (
      <main className="mx-auto max-w-2xl px-4 py-10">
        <Link href="/reading" className="inline-flex items-center gap-1 text-sm font-bold text-ink-muted hover:text-ink"><ArrowLeft className="size-4" aria-hidden="true" /> Reading</Link>
        <Card className="mt-4">
          <p className="text-sm font-bold text-leaf">{SOURCE_LABEL[test.source_type] ?? "Practice"}</p>
          <h1 className="mt-1 font-heading text-3xl font-black">{test.title}</h1>
          <p className="mt-2 text-ink">{test.description}</p>
          <ul className="mt-5 space-y-2 text-sm">
            <li>• {questionCount} questions, {minutes(test.duration_seconds)}. The timer starts when you press Start and keeps running if you leave the page.</li>
            <li>• Answers are saved as you go. When time runs out, what you have saved is marked.</li>
            <li>• Spelling counts in completion questions. Capital letters do not.</li>
          </ul>
          <MascotSays mood="thinking" size={72} className="mt-6">Read the questions first, then skim for the paragraph that answers each one. You have got this.</MascotSays>
          {error && <Alert tone="danger" title={error} className="mt-4" />}
          <Button size="lg" className="mt-6" disabled={starting} onClick={() => startTransition(async () => {
            const res = await startReadingAttemptAction(test.slug);
            if (!res.ok) setError(res.error);
            else router.refresh();
          })}>
            {starting && <Loader2 className="animate-spin" aria-hidden="true" />} Start the timer
          </Button>
        </Card>
      </main>
    );
  }

  return <ActivePlayer key={attempt.id} data={data} attemptId={attempt.id} serverNow={serverNow} />;
}

function ActivePlayer({ data, attemptId, serverNow }: ReadingPlayerProps & { attemptId: string }) {
  const { test, attempt } = data;
  const router = useRouter();
  const all = useMemo(() => questionsOf(test.body), [test.body]);
  const [answers, setAnswers] = useState<Record<string, string>>(attempt?.answers ?? {});
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [error, setError] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [view, setView] = useState<"passage" | "questions">("passage");
  const [passageKey, setPassageKey] = useState(test.body.passages[0]!.key);

  // Clock: correct the browser time with the server time at render.
  const offset = useRef(0);
  const deadline = useMemo(() => Date.parse(attempt!.deadline_at), [attempt]);
  const [left, setLeft] = useState(() => (deadline - serverNow) / 1000);

  const pending = useRef(new Map<string, string>());
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const inflight = useRef(new Set<Promise<void>>());
  const finished = useRef(false);

  const send = useCallback((key: string) => {
    const t = timers.current.get(key);
    if (t) clearTimeout(t);
    timers.current.delete(key);
    if (!pending.current.has(key)) return Promise.resolve();
    const value = pending.current.get(key)!;
    pending.current.delete(key);
    setSaveState("saving");
    const p = saveReadingAnswerAction(attemptId, key, value).then((res) => {
      if (res.ok) setSaveState(pending.current.size ? "saving" : "saved");
      else {
        setSaveState("error");
        setError(res.error);
      }
    }).catch(() => {
      pending.current.set(key, value); // retry on the next flush
      setSaveState("error");
      setError("You seem to be offline. Your answer will be saved when the connection returns.");
    }).finally(() => inflight.current.delete(p));
    inflight.current.add(p);
    return p;
  }, [attemptId]);

  const flushAll = useCallback(async () => {
    await Promise.all([...pending.current.keys()].map(send));
    await Promise.all([...inflight.current]);
  }, [send]);

  const onAnswer = useCallback((key: string, value: string, immediate: boolean) => {
    setAnswers((a) => ({ ...a, [key]: value }));
    pending.current.set(key, value);
    const t = timers.current.get(key);
    if (t) clearTimeout(t);
    if (immediate) void send(key);
    else timers.current.set(key, setTimeout(() => void send(key), 700));
  }, [send]);

  const finish = useCallback(async () => {
    if (finished.current) return;
    finished.current = true;
    setFinishing(true);
    await flushAll().catch(() => undefined);
    const res = await finishReadingAttemptAction(attemptId);
    if (!res.ok) {
      finished.current = false;
      setFinishing(false);
      setError(res.error);
      return;
    }
    router.push(`/reading/attempts/${attemptId}`);
  }, [attemptId, flushAll, router]);

  useEffect(() => {
    offset.current = serverNow - Date.now();
    const tick = () => {
      const s = (deadline - (Date.now() + offset.current)) / 1000;
      setLeft(s);
      if (s <= 0) void finish();
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [deadline, serverNow, finish]);

  // Warn before closing the tab while answers are unsaved.
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (pending.current.size || inflight.current.size) e.preventDefault();
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, []);

  const answered = all.filter(({ question }) => (answers[question.key] ?? "").trim() !== "").length;
  const lowTime = left <= 5 * 60;
  const passage = test.body.passages.find((p) => p.key === passageKey) ?? test.body.passages[0]!;
  const groups = test.body.groups.filter((g) => g.passage === passage.key);

  const jump = (key: string) => {
    setView("questions");
    requestAnimationFrame(() => document.getElementById(`q-${key}`)?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };

  return (
    <div className="flex h-dvh flex-col bg-bg">
      <header className="flex flex-wrap items-center gap-3 border-b border-line bg-surface px-3 py-2 sm:px-5">
        <Link href="/reading" className="inline-flex h-11 items-center gap-1 rounded-control px-2 text-sm font-bold text-ink-muted hover:bg-sunken hover:text-ink">
          <ArrowLeft className="size-4" aria-hidden="true" /> <span className="hidden sm:inline">Exit</span>
        </Link>
        <h1 className="min-w-0 flex-1 truncate font-heading text-base font-extrabold sm:text-lg">{test.title}</h1>
        <SaveIndicator state={saveState} />
        <div role="timer" aria-live={lowTime ? "polite" : "off"} aria-label={`Time left ${formatClock(left)}`}
          className={cn("flex items-center gap-1.5 rounded-full px-3 py-1.5 font-heading font-black tabular-nums", lowTime ? "bg-danger-bg text-danger" : "bg-sky text-blue")}>
          <Clock className="size-4" aria-hidden="true" /> {formatClock(left)}
        </div>
        <Button size="sm" variant="success" disabled={finishing} onClick={() => setConfirmOpen(true)}>Submit</Button>
      </header>

      {error && (
        <div className="px-3 pt-2 sm:px-5">
          <Alert tone="danger" title={error} action={<Button size="sm" variant="secondary" onClick={() => { setError(null); void flushAll(); }}>Retry</Button>} />
        </div>
      )}

      <div className="flex items-center justify-between gap-2 px-3 pt-2 lg:hidden">
        <Tabs label="Show" value={view} onChange={setView} tabs={[{ value: "passage", label: "Passage" }, { value: "questions", label: "Questions", count: all.length - answered }]} />
      </div>
      {test.body.passages.length > 1 && (
        <div className="px-3 pt-2 sm:px-5">
          <Tabs label="Passage" value={passageKey} onChange={setPassageKey} tabs={test.body.passages.map((p, i) => ({ value: p.key, label: `Passage ${i + 1}` }))} />
        </div>
      )}

      <div className="grid min-h-0 flex-1 lg:grid-cols-2">
        <div className={cn("min-h-0 overflow-y-auto px-4 py-6 sm:px-8 lg:block lg:border-r lg:border-line", view === "passage" ? "block" : "hidden")}>
          <PassageView passage={passage} />
        </div>
        <div className={cn("min-h-0 overflow-y-auto bg-sunken/40 px-3 py-6 sm:px-6 lg:block", view === "questions" ? "block" : "hidden")}>
          <div className="mx-auto max-w-2xl space-y-5">
            {groups.map((g) => (
              <QuestionGroup key={g.key} group={g} answers={answers} onAnswer={onAnswer} onBlur={(k) => void send(k)} disabled={finishing} />
            ))}
            <div className="flex justify-end pb-6">
              <Button variant="success" disabled={finishing} onClick={() => setConfirmOpen(true)}>Submit answers</Button>
            </div>
          </div>
        </div>
      </div>

      <nav aria-label="Questions" className="flex gap-1.5 overflow-x-auto border-t border-line bg-surface px-3 py-2 sm:px-5">
        {all.map(({ question }) => {
          const done = (answers[question.key] ?? "").trim() !== "";
          return (
            <button key={question.key} type="button" onClick={() => jump(question.key)}
              aria-label={`Question ${question.number}${done ? ", answered" : ", not answered"}`}
              className={cn("grid size-9 shrink-0 place-items-center rounded-full text-sm font-black", done ? "bg-blue text-ink-inverse" : "bg-sunken text-ink-muted hover:text-ink")}>
              {question.number}
            </button>
          );
        })}
      </nav>

      <Modal open={confirmOpen} onClose={() => setConfirmOpen(false)} title="Submit your answers?"
        description={answered === all.length ? "You have answered every question." : `You have ${all.length - answered} unanswered question${all.length - answered === 1 ? "" : "s"}. They will be marked wrong.`}
        footer={<>
          <Button variant="secondary" onClick={() => setConfirmOpen(false)}>Keep working</Button>
          <Button variant="success" disabled={finishing} onClick={() => { setConfirmOpen(false); void finish(); }}>
            {finishing && <Loader2 className="animate-spin" aria-hidden="true" />} Submit
          </Button>
        </>} />

      {finishing && (
        <div role="status" className="fixed inset-0 z-50 grid place-items-center bg-bg/80 backdrop-blur-sm">
          <MascotSays mood="thinking" size={88}>{left <= 0 ? "Time is up! Marking your answers…" : "Marking your answers…"}</MascotSays>
        </div>
      )}
    </div>
  );
}

function SaveIndicator({ state }: { state: SaveState }) {
  if (state === "idle") return null;
  const map = {
    saving: { icon: <Loader2 className="size-4 animate-spin" aria-hidden="true" />, text: "Saving" },
    saved: { icon: <Check className="size-4" aria-hidden="true" />, text: "Saved" },
    error: { icon: <CloudOff className="size-4" aria-hidden="true" />, text: "Not saved" },
  } as const;
  const s = map[state];
  return <span role="status" className={cn("hidden items-center gap-1 text-xs font-bold sm:flex", state === "error" ? "text-danger" : "text-ink-muted")}>{s.icon}{s.text}</span>;
}
