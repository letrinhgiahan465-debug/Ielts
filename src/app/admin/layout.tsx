import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AdminShell } from "@/features/admin/components/admin-shell";
import { requirePagePermission } from "@/server/admin/session";

export const metadata: Metadata = { title: { default: "Admin", template: "%s · Shino IELTS Admin" }, robots: { index: false } };
// Every admin page reads the signed-in user's role; never cache across users.
export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const session = await requirePagePermission("admin.access");
  return (
    <AdminShell role={session.role} name={session.displayName ?? session.email ?? ""}>
      {children}
    </AdminShell>
  );
}
