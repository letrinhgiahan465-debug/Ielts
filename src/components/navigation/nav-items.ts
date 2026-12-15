import { AudioLines, BarChart3, PenLine, BookOpenText, Gem, Home, Shield, UserRound, type LucideIcon } from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Shown in the phone bottom bar (max 5 items). */
  mobile: boolean;
}

/**
 * Single source of truth for learner navigation across all breakpoints.
 * Listening and Speaking join this list
 * when their pages ship; nothing links to a page that does not exist yet.
 */
export const learnerNav: NavItem[] = [
  { href: "/dashboard", label: "Home", icon: Home, mobile: true },
  { href: "/reading", label: "Reading", icon: BookOpenText, mobile: true },
  { href: "/writing", label: "Writing", icon: PenLine, mobile: false },
  { href: "/vocabulary", label: "Vocabulary", icon: Gem, mobile: true },
  { href: "/pronunciation", label: "Pronunciation", icon: AudioLines, mobile: false },
  { href: "/progress", label: "Progress", icon: BarChart3, mobile: true },
  { href: "/profile", label: "Profile", icon: UserRound, mobile: true },
];

export const adminNavItem: NavItem = { href: "/admin", label: "Admin", icon: Shield, mobile: false };

export function isActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}
