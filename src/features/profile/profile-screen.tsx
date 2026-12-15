"use client";

import Link from "next/link";
import { LoaderCircle, LogOut, Moon, Sun, SunMoon } from "lucide-react";
import { useState, useTransition, type FormEvent } from "react";
import type { LearnerSummary } from "@/types/domain";
import { useTheme, type ThemePreference } from "@/components/theme/theme";
import { Mascot } from "@/components/mascot/mascot";
import { Alert } from "@/components/ui/alert";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { ChoiceGroup } from "@/components/ui/choice-card";
import { Field } from "@/components/ui/field";
import { Input, Select } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { CURRENT_BANDS, DAILY_GOALS, EXAM_TYPES, EXAM_TYPE_LABEL, TARGET_BANDS, TIME_ZONES, formatBand, isExamType, type ExamType } from "@/domain/learner/goals";

export interface ProfileSettings {
  displayName: string;
  email: string | null;
  minutes: number;
  examType: ExamType;
  targetBand: number;
  currentBand: number | null;
  examDate: string | null;
  timeZone: string;
  joinedAt: string;
  isStaff: boolean;
}

export interface ProfileAchievement {
  code: string;
  title: string;
  description: string;
  icon: string;
  unlockedAt: string | null;
}

type Result = { error?: string; info?: string } | undefined;

export interface ProfileFormValues {
  displayName: string;
  minutes: number;
  examType: ExamType;
  targetBand: number;
  currentBand: number | null;
  examDate: string | null;
  timeZone: string;
}

interface ProfileScreenProps {
  learner: LearnerSummary;
  settings: ProfileSettings;
  achievements: ProfileAchievement[];
  onSave: (values: ProfileFormValues) => Promise<Result>;
  onSignOut: () => Promise<void>;
  onDeleteAccount: (values: { confirmation: string }) => Promise<Result>;
}

const joined = (iso: string) => new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric" }).format(new Date(iso));

export function ProfileScreen({ learner, settings, achievements, onSave, onSignOut, onDeleteAccount }: ProfileScreenProps) {
  const { preference, setPreference } = useTheme();
  const [form, setForm] = useState<ProfileFormValues>({
    displayName: settings.displayName,
    minutes: settings.minutes,
    examType: settings.examType,
    targetBand: settings.targetBand,
    currentBand: settings.currentBand,
    examDate: settings.examDate,
    timeZone: settings.timeZone,
  });
  const [saveResult, setSaveResult] = useState<Result>(undefined);
  const [saving, startSave] = useTransition();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmation, setConfirmation] = useState("");
  const [deleteResult, setDeleteResult] = useState<Result>(undefined);
  const [deleting, startDelete] = useTransition();
  const zones: readonly string[] = TIME_ZONES.includes(settings.timeZone as (typeof TIME_ZONES)[number]) ? TIME_ZONES : [settings.timeZone, ...TIME_ZONES];

  function save(e: FormEvent) {
    e.preventDefault();
    setSaveResult(undefined);
    startSave(async () => setSaveResult(await onSave(form)));
  }

  return (
    <div className="space-y-6">
      <Card className="flex flex-col gap-5 sm:flex-row sm:items-center">
        <Avatar initial={learner.avatarInitial} label={`Avatar of ${learner.displayName}`} size="lg" tone="sky" />
        <div>
          <h1 className="text-3xl font-black">{learner.displayName}</h1>
          <p className="mt-1">
            IELTS {EXAM_TYPE_LABEL[settings.examType]} · aiming for band {formatBand(settings.targetBand)} · joined {joined(settings.joinedAt)}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Badge tone="butter">{learner.streakDays}-day streak</Badge>
            <Badge tone="sky">{learner.xp.toLocaleString("en-GB")} XP</Badge>
            <Badge tone="mint">{learner.wordsLearned} words known</Badge>
          </div>
        </div>
        <Mascot mood="happy" size={96} decorative className="hidden sm:ml-auto sm:block" />
      </Card>

      <section aria-labelledby="ach">
        <div className="flex items-end justify-between gap-2">
          <h2 id="ach" className="font-heading text-xl font-black">Achievements</h2>
          <Link href="/progress" className="text-sm font-bold text-blue underline-offset-4 hover:underline">See all</Link>
        </div>
        {achievements.length === 0 ? (
          <p className="mt-3 text-sm text-ink-muted">No achievements yet. Finish your first practice section to unlock the first badge!</p>
        ) : (
          <ul className="mt-3 grid grid-cols-3 gap-3 sm:grid-cols-6">
            {achievements.map((a) => (
              <li key={a.code} className="flex flex-col items-center gap-2 rounded-card p-2 text-center" title={a.description}>
                <span
                  aria-hidden="true"
                  className={a.unlockedAt ? "grid size-16 place-items-center rounded-[22px] border-4 border-surface bg-butter text-3xl shadow-sticker" : "grid size-16 place-items-center rounded-[22px] border-4 border-surface bg-sunken text-3xl opacity-50 grayscale"}
                >
                  {a.icon}
                </span>
                <span className={a.unlockedAt ? "text-xs leading-tight font-bold" : "text-xs leading-tight font-bold text-ink-muted"}>
                  {a.title}
                  <span className="sr-only">{a.unlockedAt ? " (unlocked)" : " (locked)"}: {a.description}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardTitle>Study goals</CardTitle>
          <form className="mt-5 space-y-4" onSubmit={save} noValidate>
            <Field label="Display name" required>
              {(p) => <Input {...p} value={form.displayName} maxLength={60} autoComplete="nickname" onChange={(e) => setForm({ ...form, displayName: e.target.value })} />}
            </Field>
            <Field label="Daily goal">
              {(p) => (
                <Select {...p} value={String(form.minutes)} onChange={(e) => setForm({ ...form, minutes: Number(e.target.value) })}>
                  {DAILY_GOALS.map((g) => (
                    <option key={g.minutes} value={g.minutes}>{g.label} ({g.xp} XP)</option>
                  ))}
                </Select>
              )}
            </Field>
            <Field label="IELTS module">
              {(p) => (
                <Select {...p} value={form.examType} onChange={(e) => isExamType(e.target.value) && setForm({ ...form, examType: e.target.value })}>
                  {EXAM_TYPES.map((t) => (
                    <option key={t.value} value={t.value}>{t.label}</option>
                  ))}
                </Select>
              )}
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Target band">
                {(p) => (
                  <Select {...p} value={String(form.targetBand)} onChange={(e) => setForm({ ...form, targetBand: Number(e.target.value) })}>
                    {TARGET_BANDS.map((b) => (
                      <option key={b} value={b}>{formatBand(b)}</option>
                    ))}
                  </Select>
                )}
              </Field>
              <Field label="Current band">
                {(p) => (
                  <Select
                    {...p}
                    value={form.currentBand === null ? "" : String(form.currentBand)}
                    onChange={(e) => setForm({ ...form, currentBand: e.target.value === "" ? null : Number(e.target.value) })}
                  >
                    <option value="">Not sure</option>
                    {CURRENT_BANDS.map((b) => (
                      <option key={b} value={b}>{formatBand(b)}</option>
                    ))}
                  </Select>
                )}
              </Field>
            </div>
            <Field label="Exam date" hint="Optional. Clear it if you have not booked yet.">
              {(p) => <Input {...p} type="date" value={form.examDate ?? ""} onChange={(e) => setForm({ ...form, examDate: e.target.value || null })} />}
            </Field>
            <Field label="Time zone" hint="Used to work out your study days and streak.">
              {(p) => (
                <Select {...p} value={form.timeZone} onChange={(e) => setForm({ ...form, timeZone: e.target.value })}>
                  {zones.map((z) => (
                    <option key={z} value={z}>{z}</option>
                  ))}
                </Select>
              )}
            </Field>
            {saveResult?.error && <Alert tone="danger" title={saveResult.error} />}
            {saveResult?.info && <Alert tone="success" title={saveResult.info} />}
            <Button type="submit" disabled={saving}>
              {saving && <LoaderCircle className="animate-spin" aria-hidden="true" />}
              {saving ? "Saving…" : "Save changes"}
            </Button>
          </form>
        </Card>

        <div className="space-y-5">
          <Card>
            <CardTitle>Appearance</CardTitle>
            <p className="mt-1 text-sm text-ink-muted">Saved on this device.</p>
            <div className="mt-4">
              <ChoiceGroup<ThemePreference>
                label="Colour mode"
                columns={3}
                value={preference}
                onChange={setPreference}
                choices={[
                  { value: "light", label: "Light", icon: <Sun className="size-5 text-honey" /> },
                  { value: "dark", label: "Dark", icon: <Moon className="size-5 text-blue" /> },
                  { value: "system", label: "System", icon: <SunMoon className="size-5 text-leaf" /> },
                ]}
              />
            </div>
          </Card>

          <Card tone="sunken">
            <CardTitle>Account</CardTitle>
            {settings.email && <p className="mt-1 text-sm text-ink-muted">{settings.email}</p>}
            <div className="mt-4 flex flex-col gap-3 sm:flex-row">
              <form action={onSignOut}>
                <Button type="submit" variant="secondary">
                  <LogOut aria-hidden="true" /> Sign out
                </Button>
              </form>
              <Link href="/forgot-password" className="inline-flex min-h-11 items-center px-3 text-sm font-bold text-ink-muted hover:text-ink">
                Change password
              </Link>
              {!settings.isStaff && (
                <Button variant="ghost" className="text-danger" onClick={() => setConfirmDelete(true)}>
                  Delete account
                </Button>
              )}
            </div>
          </Card>
        </div>
      </div>

      <Modal
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        art={<Mascot mood="oops" size={110} decorative />}
        title="Delete your account for good?"
        description="All your progress, review schedule, essays, feedback and saved recordings will be deleted. This cannot be undone."
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmDelete(false)}>Keep my account</Button>
            <Button
              variant="danger"
              disabled={deleting || !/^DELETE$/i.test(confirmation.trim())}
              onClick={() => startDelete(async () => setDeleteResult(await onDeleteAccount({ confirmation })))}
            >
              {deleting ? "Deleting…" : "Delete for good"}
            </Button>
          </>
        }
      >
        <Field label="Type DELETE to confirm">
          {(p) => <Input {...p} value={confirmation} autoComplete="off" onChange={(e) => setConfirmation(e.target.value)} />}
        </Field>
        {deleteResult?.error && <Alert tone="danger" title={deleteResult.error} className="mt-3" />}
      </Modal>
    </div>
  );
}
