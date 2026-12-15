"use client";

import { ArrowLeft, LoaderCircle } from "lucide-react";
import { useState } from "react";
import { MascotSays } from "@/components/mascot/mascot-says";
import { Mascot, type MascotMood } from "@/components/mascot/mascot";
import { ChoiceGroup, type Choice } from "@/components/ui/choice-card";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input, Select } from "@/components/ui/input";
import { ProgressBar } from "@/components/ui/progress";
import { CURRENT_BANDS, DAILY_GOALS, DEFAULT_TARGET_BAND, EXAM_TYPES, TARGET_BANDS, formatBand, type ExamType } from "@/domain/learner/goals";

const examChoices: Choice<ExamType>[] = EXAM_TYPES.map((t) => ({ value: t.value, label: t.label, description: t.hint }));
const minuteChoices: Choice<string>[] = DAILY_GOALS.map((g) => ({ value: String(g.minutes), label: g.label, description: `${g.hint} · ${g.xp} XP` }));
const targetChoices: Choice<string>[] = TARGET_BANDS.filter((b) => b >= 5).map((b) => ({
  value: String(b),
  label: formatBand(b),
  description: b >= 8 ? "Very good user" : b >= 7 ? "Good user" : b >= 6 ? "Competent user" : "Modest user",
}));

const steps = ["exam", "target", "level", "minutes", "done"] as const;

export interface OnboardingValues {
  examType: ExamType;
  targetBand: number;
  currentBand: number | null;
  examDate: string | null;
  minutes: number;
  timeZone: string;
}

interface OnboardingScreenProps {
  displayName: string;
  /** Saves the choices and redirects to the dashboard; returns an error to show otherwise. */
  onComplete: (values: OnboardingValues) => Promise<{ error?: string } | undefined>;
}

export function OnboardingScreen({ displayName, onComplete }: OnboardingScreenProps) {
  const [step, setStep] = useState(0);
  const [examType, setExamType] = useState<ExamType | null>("academic");
  const [target, setTarget] = useState<string | null>(String(DEFAULT_TARGET_BAND));
  const [currentBand, setCurrentBand] = useState<string>("");
  const [examDate, setExamDate] = useState<string>("");
  const [mins, setMins] = useState<string | null>("30");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const current = steps[step];
  const canNext = (current === "exam" && examType) || (current === "target" && target) || current === "level" || (current === "minutes" && mins);

  async function finish() {
    if (!examType || !target || !mins) return;
    setSaving(true);
    setError(null);
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Ho_Chi_Minh";
    const res = await onComplete({
      examType,
      targetBand: Number(target),
      currentBand: currentBand === "" ? null : Number(currentBand),
      examDate: examDate || null,
      minutes: Number(mins),
      timeZone,
    });
    if (res?.error) setError(res.error);
    setSaving(false);
  }

  const today = new Date().toISOString().slice(0, 10);

  return (
    <div className="flex min-h-dvh flex-col bg-bg">
      <header className="mx-auto flex w-full max-w-2xl items-center gap-3 px-4 pt-5 sm:px-6">
        {step > 0 && current !== "done" ? (
          <Button variant="ghost" size="icon" onClick={() => setStep((s) => s - 1)} aria-label="Back">
            <ArrowLeft />
          </Button>
        ) : (
          <span className="size-11" />
        )}
        <ProgressBar value={step} max={steps.length - 1} label={`Setup: step ${step + 1} of ${steps.length}`} className="flex-1" />
      </header>

      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col px-4 py-8 sm:px-6">
        {current === "exam" && (
          <Step mascot="happy" say={`Hello ${displayName}! I'm Earl. Which IELTS are you taking?`}>
            <ChoiceGroup label="IELTS module" choices={examChoices} value={examType} onChange={setExamType} columns={1} />
            {examType === "general_training" && (
              <p className="mt-3 text-sm text-ink-muted">
                Listening and Speaking are the same in both modules. Until General Training sets arrive, Reading and Writing use Academic tasks.
              </p>
            )}
          </Step>
        )}
        {current === "target" && (
          <Step mascot="thinking" say="What overall band are you aiming for? You can change it later in your profile.">
            <ChoiceGroup label="Target band" choices={targetChoices} value={target} onChange={setTarget} columns={3} />
          </Step>
        )}
        {current === "level" && (
          <Step mascot="thinking" say="Where are you now, and when is the test? Both are optional.">
            <div className="space-y-5">
              <Field label="Your current band" hint="From a past test or your best guess. Leave it as Not sure if you don't know.">
                {(p) => (
                  <Select {...p} value={currentBand} onChange={(e) => setCurrentBand(e.target.value)}>
                    <option value="">Not sure</option>
                    {CURRENT_BANDS.filter((b) => b >= 3).map((b) => (
                      <option key={b} value={String(b)}>{formatBand(b)}</option>
                    ))}
                  </Select>
                )}
              </Field>
              <Field label="Exam date" hint="We'll count the days down on your dashboard.">
                {(p) => <Input {...p} type="date" min={today} value={examDate} onChange={(e) => setExamDate(e.target.value)} />}
              </Field>
            </div>
          </Step>
        )}
        {current === "minutes" && (
          <Step mascot="happy" say="How long can you practise each day? Steady beats heroic.">
            <ChoiceGroup label="Daily goal" choices={minuteChoices} value={mins} onChange={setMins} />
          </Step>
        )}
        {current === "done" && (
          <div className="flex flex-1 flex-col items-center justify-center text-center">
            <Mascot mood="cheer" size={180} />
            <h1 className="mt-4 text-3xl font-black">All set. Kettle's on!</h1>
            <p className="mt-2 max-w-md text-ink-muted">
              Aiming for band {target ? formatBand(Number(target)) : "8.0"} with {mins} minutes a day. Practice sets and the IPA course open as they are published.
            </p>
            {error && (
              <div className="mt-6 w-full max-w-md">
                <Alert tone="danger" title={error} />
              </div>
            )}
            <Button size="lg" className="mt-6" onClick={finish} disabled={saving}>
              {saving && <LoaderCircle className="animate-spin" aria-hidden="true" />}
              {saving ? "Saving…" : "Go to my dashboard"}
            </Button>
          </div>
        )}
      </main>

      {current !== "done" && (
        <footer className="border-t border-line bg-surface">
          <div className="mx-auto flex max-w-2xl justify-end px-4 py-4 sm:px-6">
            <Button size="lg" disabled={!canNext} onClick={() => setStep((s) => s + 1)} className="w-full sm:w-auto sm:min-w-40">
              Continue
            </Button>
          </div>
        </footer>
      )}
    </div>
  );
}

function Step({ mascot, say, children }: { mascot: MascotMood; say: string; children: React.ReactNode }) {
  return (
    <div className="animate-pop">
      <MascotSays mood={mascot} size={96}>
        <h1 className="font-heading text-xl font-extrabold sm:text-2xl">{say}</h1>
      </MascotSays>
      <div className="mt-6">{children}</div>
    </div>
  );
}
