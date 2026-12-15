"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import type { LearnerSummary } from "@/types/domain";
import { Mascot } from "@/components/mascot/mascot";
import { StatChip } from "@/components/learning/stat-chip";
import { ThemeToggle } from "@/components/theme/theme";
import { Tooltip } from "@/components/ui/tooltip";
import { Avatar } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { Logo } from "./logo";
import { adminNavItem, isActive, learnerNav, type NavItem } from "./nav-items";

interface AppShellProps {
  learner: LearnerSummary;
  isAdmin?: boolean;
  children: ReactNode;
}

/**
 * Learner layout across three breakpoints:
 *  - phone (< 768px): sticky top bar with stats + bottom tab bar
 *  - tablet (768–1023px): 88px icon rail with tooltips
 *  - desktop (>= 1024px): 256px sidebar with labels and a daily-goal card
 */
export function AppShell({ learner, isAdmin, children }: AppShellProps) {
  const pathname = usePathname() ?? "";
  const items = isAdmin ? [...learnerNav, adminNavItem] : learnerNav;

  return (
    <div className="min-h-dvh bg-bg md:flex">
      <a href="#main" className="sr-only z-[100] rounded-control bg-surface p-3 font-bold focus:not-sr-only focus:fixed focus:top-3 focus:left-3">
        Skip to main content
      </a>

      {/* Tablet rail + desktop sidebar */}
      <aside className="sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-line bg-surface/70 px-3 py-5 backdrop-blur md:flex md:w-[88px] lg:w-64 lg:px-4">
        <div className="mb-6 flex justify-center lg:justify-start lg:px-2">
          <Logo href="/dashboard" compact className="lg:hidden" />
          <Logo href="/dashboard" className="hidden lg:inline-flex" />
        </div>
        <nav aria-label="Main navigation" className="flex-1">
          <ul className="space-y-1.5">
            {items.map((item) => (
              <li key={item.href}>
                <SideLink item={item} active={isActive(pathname, item.href)} />
              </li>
            ))}
          </ul>
        </nav>
        <div className="hidden rounded-card bg-sky p-4 lg:block">
          <div className="flex items-center gap-3">
            <Mascot mood="happy" size={52} decorative />
            <div className="min-w-0">
              <p className="font-heading font-extrabold">{learner.streakDays}-day streak</p>
              <p className="text-sm text-ink-muted">{learner.xpToday >= learner.dailyGoalXp ? "Today's goal is done." : `${learner.dailyGoalXp - learner.xpToday} XP to today's goal.`}</p>
            </div>
          </div>
        </div>
        <div className="mt-3 flex flex-col items-center gap-1 lg:flex-row lg:justify-between lg:px-1">
          <Link href="/profile" className="flex items-center gap-2 rounded-full p-0.5 hover:bg-sunken lg:pr-3" aria-label={`Profile of ${learner.displayName}`}>
            <Avatar initial={learner.avatarInitial} label="" size="sm" tone="sky" />
            <span className="hidden text-sm font-bold lg:inline">{learner.displayName}</span>
          </Link>
          <ThemeToggle />
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        {/* Phone top bar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-2 border-b border-line bg-bg/90 px-4 backdrop-blur md:hidden">
          <Logo href="/dashboard" compact />
          <div className="flex items-center gap-1.5">
            <StatChip kind="streak" value={learner.streakDays} compact />
            <StatChip kind="xp" value={learner.xp} compact />
            <ThemeToggle />
          </div>
        </header>

        {/* Tablet/desktop top strip */}
        <div className="hidden items-center justify-end gap-2 px-6 pt-5 md:flex lg:px-10">
          <StatChip kind="reviews" value={learner.reviewsDue} />
          <StatChip kind="streak" value={learner.streakDays} />
          <StatChip kind="xp" value={learner.xp} />
        </div>

        <main id="main" tabIndex={-1} className="mx-auto w-full max-w-6xl px-4 pt-5 pb-28 outline-none sm:px-6 md:pb-12 lg:px-10">
          {children}
        </main>
      </div>

      {/* Phone bottom tab bar */}
      <nav aria-label="Main navigation" className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
        <ul className="mx-auto flex max-w-lg">
          {learnerNav
            .filter((i) => i.mobile)
            .map((item) => {
              const active = isActive(pathname, item.href);
              const Icon = item.icon;
              return (
                <li key={item.href} className="flex-1">
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={cn("flex h-16 flex-col items-center justify-center gap-0.5 text-[12px] font-bold", active ? "text-blue" : "text-ink-muted")}
                  >
                    <span className={cn("grid h-7 w-12 place-items-center rounded-full transition-colors", active && "bg-sky")}>
                      <Icon className="size-5" aria-hidden="true" strokeWidth={active ? 2.6 : 2} />
                    </span>
                    {item.label}
                  </Link>
                </li>
              );
            })}
        </ul>
      </nav>
    </div>
  );
}

function SideLink({ item, active }: { item: NavItem; active: boolean }) {
  const Icon = item.icon;
  const link = (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex h-12 items-center justify-center gap-3 rounded-control font-heading font-extrabold transition-colors lg:justify-start lg:px-3",
        active ? "bg-sky text-blue shadow-[inset_0_-3px_0_color-mix(in_srgb,var(--blue)_25%,transparent)]" : "text-ink-muted hover:bg-sunken hover:text-ink",
      )}
    >
      <Icon className="size-6 shrink-0" aria-hidden="true" strokeWidth={active ? 2.5 : 2} />
      <span className="sr-only lg:not-sr-only">{item.label}</span>
    </Link>
  );
  return (
    <>
      <span className="hidden md:block lg:hidden">
        <Tooltip label={item.label} side="right" className="w-full [&>a]:w-full">
          {link}
        </Tooltip>
      </span>
      <span className="md:hidden lg:block">{link}</span>
    </>
  );
}
