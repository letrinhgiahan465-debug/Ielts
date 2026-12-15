import Link from "next/link";
import { Alert } from "@/components/ui/alert";
import { Card, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/features/admin/components/page-header";
import { requirePagePermission } from "@/server/admin/session";

const SECTIONS = [
  { href: "/admin/users", title: "Users", body: "See who has joined and change their roles." },
  { href: "/admin/invites", title: "Invite codes", body: "Sign-up is invite-only. Create and revoke codes here." },
  { href: "/admin/audit", title: "Audit log", body: "Every admin action, newest first." },
];

export default async function AdminOverviewPage({ searchParams }: { searchParams: Promise<{ denied?: string }> }) {
  await requirePagePermission();
  const { denied } = await searchParams;
  return (
    <>
      <PageHeader title="Admin" description="Content management for tests, questions and prompts arrives with the IELTS content phase." />
      {denied && <Alert tone="warning" title="Your role cannot open that page." className="mb-4" />}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {SECTIONS.map((s) => (
          <Card key={s.href}>
            <CardTitle className="text-lg">
              <Link href={s.href} className="hover:underline">{s.title}</Link>
            </CardTitle>
            <p className="mt-2 text-sm text-ink-muted">{s.body}</p>
          </Card>
        ))}
      </div>
    </>
  );
}
