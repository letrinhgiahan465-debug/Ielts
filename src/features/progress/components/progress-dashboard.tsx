"use client";

import { MotionConfig } from "framer-motion";

import type { ProgressDashboard as Data } from "@/domain/progress/dashboard";

import { createTranslator, type Locale } from "../i18n";
import { AchievementsCard, MilestonesCard } from "./achievement-cards";
import { ActivityCard } from "./activity-chart";
import { CompletionCard, RecommendationsCard, SkillsCard, StudyTimeCard, VocabularyCard, WeakAreasCard } from "./analytics-cards";
import { MascotBubble } from "./mascot";
import { DailyGoalCard, LevelCard, QuestsCard, StreakCard } from "./overview-cards";

export function ProgressDashboard({ data, locale = "en", sample = false }: { data: Data; locale?: Locale; sample?: boolean }) {
  const t = createTranslator(locale);
  return (
    // Respects the OS "reduce motion" setting for every animation below.
    <MotionConfig reducedMotion="user">
      <main className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6 lg:py-10">
        {sample ? (
          <p role="note" className="rounded-2xl border-2 border-dashed border-honey bg-butter px-4 py-2 text-sm font-bold">
            {t("sample.banner")}
          </p>
        ) : null}
        <header>
          <h1 className="font-heading text-3xl font-black">{t("page.title")}</h1>
          <p className="text-sm text-ink-muted">{t("page.subtitle")}</p>
        </header>

        <MascotBubble reaction={data.mascot} t={t} />

        <div className="grid gap-5 [&>*]:min-w-0 md:grid-cols-3">
          <LevelCard data={data} t={t} />
          <StreakCard data={data} t={t} />
          <DailyGoalCard data={data} t={t} />
        </div>

        <div className="grid gap-5 [&>*]:min-w-0 lg:grid-cols-2">
          <QuestsCard data={data} t={t} />
          <RecommendationsCard data={data} t={t} />
        </div>

        <div className="grid gap-5 [&>*]:min-w-0 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <ActivityCard data={data} t={t} locale={locale} />
          </div>
          <StudyTimeCard data={data} t={t} />
        </div>

        <div className="grid gap-5 [&>*]:min-w-0 lg:grid-cols-2">
          <SkillsCard data={data} t={t} />
          <div className="space-y-5">
            <VocabularyCard data={data} t={t} />
            <WeakAreasCard data={data} t={t} />
          </div>
        </div>

        <div className="grid gap-5 [&>*]:min-w-0 lg:grid-cols-3">
          <CompletionCard data={data} t={t} />
          <div className="lg:col-span-2">
            <MilestonesCard data={data} t={t} locale={locale} />
          </div>
        </div>

        <AchievementsCard data={data} t={t} locale={locale} />
      </main>
    </MotionConfig>
  );
}
