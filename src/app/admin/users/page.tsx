import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AdminEmpty } from "@/features/admin/components/admin-empty";
import { Input, Select } from "@/components/ui/input";
import { APP_ROLES } from "@/domain/admin/roles";
import { PageHeader } from "@/features/admin/components/page-header";
import { Pagination } from "@/features/admin/components/pagination";
import { UserRoleEditor } from "@/features/admin/components/user-role-editor";
import { formatDateTime, QUALIFICATION_LABEL, ROLE_LABEL } from "@/features/admin/i18n/labels";
import { listUsers, PAGE_SIZE } from "@/server/admin/queries";
import { requirePagePermission } from "@/server/admin/session";

export const metadata = { title: "Users" };

export default async function UsersPage({ searchParams }: { searchParams: Promise<{ q?: string; role?: string; page?: string }> }) {
  const session = await requirePagePermission("users.manage_roles");
  const sp = await searchParams;
  const page = Math.max(1, Number.parseInt(sp.page ?? "1", 10) || 1);
  const role = (APP_ROLES as readonly string[]).includes(sp.role ?? "") ? sp.role : "all";
  const { rows, total } = await listUsers({ q: sp.q?.slice(0, 60), role, page });
  return (
    <>
      <PageHeader title="Users and roles" description="Content editors write, reviewers publish, administrators manage roles. Only give access to people you trust." />
      <Card className="p-0 sm:p-0">
        <form role="search" method="get" className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row">
          <Input type="search" name="q" defaultValue={sp.q} placeholder="Search by email or name" aria-label="Search users" className="flex-1" maxLength={60} />
          <Select name="role" defaultValue={role} aria-label="Role" className="sm:w-52">
            <option value="all">All roles</option>
            {APP_ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
          </Select>
          <Button type="submit" variant="secondary">Filter</Button>
        </form>
        {rows.length === 0 ? (
          <AdminEmpty title="No users found"/>
        ) : (
          <ul className="divide-y divide-line">
            {rows.map((u) => (
              <li key={u.id} className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <div className="truncate font-bold">{u.display_name ?? u.email}</div>
                  <div className="truncate text-sm text-ink-muted">{u.email} · last sign-in {formatDateTime(u.last_sign_in_at)}</div>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    <Badge tone={u.role === "admin" ? "pink" : u.role === "learner" ? "neutral" : "sky"}>{ROLE_LABEL[u.role]}</Badge>
                    {u.qualifications.map((q) => <Badge key={q} tone="mint">{QUALIFICATION_LABEL[q]}</Badge>)}
                  </div>
                </div>
                <UserRoleEditor user={u} isSelf={u.id === session.userId} />
              </li>
            ))}
          </ul>
        )}
        <Pagination page={page} total={total} pageSize={PAGE_SIZE} href={(p) => `?${new URLSearchParams({ ...(sp.q ? { q: sp.q } : {}), ...(role !== "all" ? { role } : {}), page: String(p) })}`} />
      </Card>
    </>
  );
}
