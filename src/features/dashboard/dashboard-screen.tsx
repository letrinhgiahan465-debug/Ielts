import Link from "next/link";
import { AudioLines, BookOpenText, CalendarClock, CalendarDays, Check, Gem, Headphones, Mic, PenLine, Swords, Target, type LucideIcon } from "lucide-react";
import type { DailyMission, LearnerSummary } from "@/types/domain";
import { MascotSays } from "@/components/mascot/mascot-says";
import type { MascotMood } from "@/components/mascot/mascot";
import { Card, CardDescription, CardHeader, CardTitle, type CardTone } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ProgressBar, ProgressRing } from "@/components/ui/progress";
import { formatBand } from "@/domain/learner/goals";
import { LearningCalendar } from "./learning-calendar";
import { cn } from "@/lib/utils";

export interface DashboardData {
  learner: LearnerSummary;
  missions: DailyMission[];
  week: Array<{ day: string; minutes: number; xp: number }>;
  calendar: number[];
  calendarTodayIndex: number;
}

/**
 * The practice areas of the site. Areas with published content link to their
 * page (href); the others say so instead of linking to an empty page.
 */
const PRACTICE: { id: string; title: string; text: string; icon: LucideIcon; tone: CardTone; iconClass: string; href?: string }[] = [
  { id: "listening", title: "Listening", text: "Four parts, 40 questions, 30 minutes. Scored instantly.", icon: Headphones, tone: "sky", iconClass: "text-blue" },
  { id: "reading", title: "Reading", text: "Academic passages in the IELTS format, timed and marked instantly with explanations.", icon: BookOpenText, tone: "mint", iconClass: "text-leaf", href: "/reading" },
  { id: "writing", title: "Writing", text: "Task 1 and Task 2 with AI feedback on the four public criteria.", icon: PenLine, tone: "butter", iconClass: "text-honey", href: "/writing" },
  { id: "speaking", title: "Speaking", text: "Parts 1 to 3 with a transcript, AI feedback and pronunciation scores.", icon: Mic, tone: "pink", iconClass: "text-rose" },
  { id: "ipa", title: "IPA pronunciation", text: "All 44 English sounds, minimal pairs, word stress and common slips for Vietnamese speakers.", icon: AudioLines, tone: "sky", iconClass: "text-blue", href: "/pronunciation" },
  { id: "vocabulary", title: "Vocabulary", text: "Academic words with IPA and Vietnamese meanings, reviewed with spaced repetition.", icon: Gem, tone: "mint", iconClass: "text-leaf", href: "/vocabulary" },
];

export function DashboardScreen({ learner, missions, week, calendar, calendarTodayIndex }: DashboardData) {
  const goalDone = learner.xpToday >= learner.dailyGoalXp;
  const remaining = Math.max(0, learner.dailyGoalXp - learner.xpToday);
  const maxXp = Math.max(...week.map((d) => d.xp), 1);
  const weekXp = week.reduce((sum, d) => sum + d.xp, 0);
  const mood: MascotMood = goalDone ? "cheer" : learner.streakDays === 0 && learner.xp > 0 ? "cold" : "idle";

  return (
    <div className="space-y-6">
      <MascotSays mood={mood} size={84}>
        <h1 className="font-heading text-xl font-black sm:text-2xl">
          {goalDone
            ? `Splendid, ${learner.displayName}! Today's goal is done and I'm boiling over.`
            : `Cup of practice, ${learner.displayName}? ${remaining} XP to today's goal.`}
        </h1>
      </MascotSays>

      <div className="grid gap-5 lg:grid-cols-3">
        <Card tone="sky" className="lg:col-span-2">
          <CardHeader>
            <div>
              <CardTitle>Your IELTS goal</CardTitle>
              <CardDescription className="text-ink">{learner.examLabel}</CardDescription>
            </div>
            <Target className="size-6 text-blue" aria-hidden="true" />
          </CardHeader>
          <dl className="grid gap-4 sm:grid-cols-3">
            <div>
              <dt className="text-sm font-bold text-ink-muted">Target band</dt>
              <dd className="font-heading text-5xl font-black text-blue tabular-nums">{formatBand(learner.targetBand)}</dd>
            </div>
            <div>
              <dt className="text-sm font-bold text-ink-muted">Current band</dt>
              <dd className="font-heading text-5xl font-black tabular-nums">{learner.currentBand === null ? "–" : formatBand(learner.currentBand)}</dd>
              <dd className="text-xs text-ink-muted">{learner.currentBand === null ? "Not set. Add it in your profile." : "Your own estimate"}</dd>
            </div>
            <div>
              <dt className="flex items-center gap-1.5 text-sm font-bold text-ink-muted">
                <CalendarClock className="size-4" aria-hidden="true" /> Exam
              </dt>
              <dd className="font-heading text-5xl font-black tabular-nums">{learner.daysToExam ?? "–"}</dd>
              <dd className="text-xs text-ink-muted">{learner.daysToExam === null ? "No date set" : learner.daysToExam === 1 ? "day to go" : "days to go"}</dd>
            </div>
          </dl>
          <p className="mt-5 text-sm text-ink-muted">
            Practice scores are estimates from original Shino tests, not official IELTS results.
          </p>
        </Card>

        <Card className="flex flex-col items-center text-center">
          <CardTitle>Today&apos;s goal</CardTitle>
          <ProgressRing value={learner.xpToday} max={learner.dailyGoalXp} size={136} label="XP today compared with your goal" fill={goalDone ? "leaf" : "blue"} className="my-4">
            <span>
              <span className="block font-heading text-3xl font-black tabular-nums">{learner.xpToday}</span>
              <span className="text-sm font-bold text-ink-muted">/ {learner.dailyGoalXp} XP</span>
            </span>
          </ProgressRing>
          <p className="text-sm text-ink-muted">XP is added only after the server checks your work.</p>
        </Card>
      </div>

      <section aria-labelledby="practice-heading">
        <h2 id="practice-heading" className="font-heading text-xl font-black">Practice</h2>
        <p className="mt-1 text-sm text-ink-muted">Each area opens as soon as its first original set is published.</p>
        <ul className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {PRACTICE.map((p) => (
            <li key={p.id} id={p.id}>
              <Card tone={p.tone} interactive={Boolean(p.href)} className="relative h-full">
                <div className="flex items-start justify-between gap-3">
                  <p.icon className={cn("size-7", p.iconClass)} aria-hidden="true" />
                  {p.href ? <Badge tone="mint" className="bg-surface/70">Open</Badge> : <Badge tone="outline" className="bg-surface/70">Opening soon</Badge>}
                </div>
                <h3 className="mt-3 font-heading text-lg font-extrabold">
                  {p.href ? <Link href={p.href} className="after:absolute after:inset-0 after:rounded-card focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-focus">{p.title}</Link> : p.title}
                </h3>
                <p className="mt-1 text-sm text-ink">{p.text}</p>
              </Card>
            </li>
          ))}
        </ul>
      </section>

      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Daily quests</CardTitle>
              <CardDescription>New quests at midnight</CardDescription>
            </div>
            <Swords className="size-6 text-blue" aria-hidden="true" />
          </CardHeader>
          {missions.length === 0 && <p className="text-sm text-ink-muted">Today&apos;s quests are not assigned yet. Reload the page in a few minutes.</p>}
          <ul className="space-y-4">
            {missions.map((m) => {
              const done = m.progress >= m.target;
              return (
                <li key={m.id} className="flex items-center gap-3">
                  <span className={cn("grid size-10 shrink-0 place-items-center rounded-full", done ? "bg-mint text-leaf" : "bg-sunken text-ink-muted")}>
                    {done ? <Check className="size-5" strokeWidth={3} aria-hidden="true" /> : <span className="text-xs font-black">{m.rewardXp}</span>}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex justify-between gap-2 text-sm font-bold">
                      <span className={cn(done && "text-ink-muted line-through")}>{m.label}</span>
                      <span className="tabular-nums text-ink-muted">{m.progress}/{m.target}</span>
                    </div>
                    <ProgressBar value={m.progress} max={m.target} label={m.label} size="sm" fill={done ? "leaf" : "blue"} className="mt-1.5" />
                  </div>
                </li>
              );
            })}
          </ul>
        </Card>

        <Card tone="mint">
          <CardHeader>
            <div>
              <CardTitle>Vocabulary review</CardTitle>
              <CardDescription className="text-ink">Reviewing just before you forget makes words stick.</CardDescription>
            </div>
            <Gem className="size-6 text-leaf" aria-hidden="true" />
          </CardHeader>
          <p className="font-heading text-5xl font-black text-leaf tabular-nums">{learner.reviewsDue}</p>
          <p className="font-semibold">
            {learner.reviewsDue > 0 ? `words due · about ${Math.max(1, Math.ceil(learner.reviewsDue / 3))} min` : "words due. Nothing to review right now."}
          </p>
          <p className="mt-3 text-sm text-ink-muted">{learner.wordsLearned} words known so far.</p>
        </Card>

        <Card className="md:col-span-2 xl:col-span-1">
          <CardHeader>
            <div>
              <CardTitle>This week</CardTitle>
              <CardDescription>{weekXp} XP · {week.reduce((s, d) => s + d.minutes, 0)} min of study</CardDescription>
            </div>
          </CardHeader>
          <ol className="flex h-36 items-end gap-2" aria-label="XP per day this week">
            {week.map((d, i) => {
              const today = i === week.length - 1;
              return (
                <li key={`${d.day}-${i}`} className="flex flex-1 flex-col items-center gap-1.5">
                  <span className="text-xs font-bold text-ink-muted tabular-nums">{d.xp}</span>
                  <span
                    className={cn("w-full max-w-9 rounded-t-chip rounded-b-md", today ? "bg-blue" : "bg-serenity/60")}
                    style={{ height: `${Math.max(6, (d.xp / maxXp) * 88)}px` }}
                    aria-label={`${d.day}: ${d.xp} XP, ${d.minutes} min`}
                    role="img"
                  />
                  <span className={cn("text-xs font-bold", today ? "text-blue" : "text-ink-muted")}>{d.day}</span>
                </li>
              );
            })}
          </ol>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <div>
            <CardTitle>Study calendar</CardTitle>
            <CardDescription>{learner.streakDays}-day streak. Darker squares mean longer sessions.</CardDescription>
          </div>
          <CalendarDays className="size-6 text-honey" aria-hidden="true" />
        </CardHeader>
        <LearningCalendar days={calendar} todayIndex={calendarTodayIndex} />
      </Card>
    </div>
  );
}
