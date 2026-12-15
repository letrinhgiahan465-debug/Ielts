"use client";

import { KeyRound, LayoutDashboard, ScrollText, Users } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Logo } from "@/components/navigation/logo";
import { ThemeToggle } from "@/components/theme/theme";
import { Badge } from "@/components/ui/badge";
import { can, type AppRole, type Permission } from "@/domain/admin/roles";
import { cn } from "@/lib/utils";
import { ROLE_LABEL } from "../i18n/labels";

const NAV: { href: string; label: string; icon: typeof Users; permission: Permission; exact?: boolean }[] = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard, permission: "admin.access", exact: true },
  { href: "/admin/users", label: "Users", icon: Users, permission: "users.manage_roles" },
  { href: "/admin/invites", label: "Invite codes", icon: KeyRound, permission: "users.manage_roles" },
  { href: "/admin/audit", label: "Audit log", icon: ScrollText, permission: "audit.read" },
];

export function AdminShell({ role, name, children }: { role: AppRole; name: string; children: ReactNode }) {
  const pathname = usePathname() ?? "/admin";
  return (
    <div className="min-h-dvh bg-bg lg:flex">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-control focus:bg-surface focus:p-3">
        Skip to main content
      </a>
      <aside className="border-b border-line bg-surface lg:sticky lg:top-0 lg:h-dvh lg:w-60 lg:shrink-0 lg:overflow-y-auto lg:border-r lg:border-b-0">
        <div className="flex items-center justify-between gap-2 px-4 py-3 lg:block lg:px-5 lg:py-5">
          <Logo href="/admin" />
          <div className="flex items-center gap-2 lg:mt-3">
            <Badge tone="sky">{ROLE_LABEL[role]}</Badge>
            <span className="hidden truncate text-sm text-ink-muted lg:inline">{name}</span>
          </div>
        </div>
        <nav aria-label="Admin" className="overflow-x-auto px-3 pb-3">
          <ul className="flex gap-1 lg:flex-col">
            {NAV.filter((n) => can(role, n.permission)).map((item) => {
              const active = item.exact ? pathname === item.href : pathname.startsWith(item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex h-11 items-center gap-2.5 rounded-control px-3 text-sm font-bold whitespace-nowrap",
                      active ? "bg-sky text-blue" : "text-ink-muted hover:bg-sunken hover:text-ink",
                    )}
                  >
                    <item.icon className="size-5" aria-hidden="true" /> {item.label}
                  </Link>
                </li>
              );
            })}
            <li className="lg:mt-4">
              <Link href="/dashboard" className="flex h-11 items-center px-3 text-sm font-bold whitespace-nowrap text-ink-muted hover:text-ink">
                ← Back to learning
              </Link>
            </li>
          </ul>
        </nav>
      </aside>
      <main id="main" className="mx-auto w-full max-w-6xl min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-10">
        <div className="mb-4 flex justify-end">
          <ThemeToggle />
        </div>
        {children}
      </main>
    </div>
  );
}
