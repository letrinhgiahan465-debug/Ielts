import { Card } from "@/components/ui/card";
import { AdminEmpty } from "@/features/admin/components/admin-empty";
import { PageHeader } from "@/features/admin/components/page-header";
import { Pagination } from "@/features/admin/components/pagination";
import { formatDateTime, ROLE_LABEL } from "@/features/admin/i18n/labels";
import { listAudit, staffNames } from "@/server/admin/queries";
import { requirePagePermission } from "@/server/admin/session";
import type { AppRole } from "@/domain/admin/roles";

export const metadata = { title: "Audit log" };

export default async function AuditPage({ searchParams }: { searchParams: Promise<{ page?: string; action?: string }> }) {
  await requirePagePermission("audit.read");
  const sp = await searchParams;
  const page = Math.max(1, Number.parseInt(sp.page ?? "1", 10) || 1);
  const { rows, total } = await listAudit({ page, action: sp.action });
  const names = await staffNames(rows.map((r) => r.actor_id));
  return (
    <>
      <PageHeader title="Audit log" description="Every content change, review, publish and role change. Nobody can edit or delete this log." />
      <form method="get" className="mb-4 flex flex-wrap gap-2 text-sm" aria-label="Filter the log">
        {[["", "All"], ["workflow", "Review and publish"], ["revision", "Pending edits"], ["role", "Roles"], ["content.verify", "Verification"], ["delete", "Deletes"]].map(([v, l]) => (
          <button key={v} name="action" value={v} className={`h-11 rounded-chip border px-3 font-bold ${sp.action === v || (!sp.action && !v) ? "border-blue bg-sky text-blue" : "border-line"}`}>{l}</button>
        ))}
      </form>
      <Card className="p-0 sm:p-0">
        {rows.length === 0 ? (
          <AdminEmpty title="No activity yet"/>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">Audit log, newest first</caption>
              <thead className="text-ink-muted">
                <tr className="border-b border-line">
                  <th scope="col" className="px-4 py-3">Time</th>
                  <th scope="col" className="px-4 py-3">By</th>
                  <th scope="col" className="px-4 py-3">Action</th>
                  <th scope="col" className="px-4 py-3">Item</th>
                  <th scope="col" className="px-4 py-3">Details</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className="border-b border-line align-top last:border-0">
                    <td className="px-4 py-3 whitespace-nowrap tabular-nums">{formatDateTime(r.occurred_at)}</td>
                    <td className="px-4 py-3">
                      {(r.actor_id && names.get(r.actor_id)) || "System"}
                      {r.actor_role && <div className="text-xs text-ink-muted">{ROLE_LABEL[r.actor_role as AppRole] ?? r.actor_role}</div>}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs">{r.action}{r.context && <div className="text-ink-muted">{r.context}</div>}</td>
                    <td className="px-4 py-3 text-xs">{r.entity_type}<div className="font-mono text-ink-muted">{r.entity_id?.slice(0, 13)}</div></td>
                    <td className="max-w-md px-4 py-3">
                      {r.note && <p className="mb-1">{r.note}</p>}
                      {r.changes && (
                        <details>
                          <summary className="cursor-pointer text-blue">Show changes</summary>
                          <pre className="mt-1 max-h-60 overflow-auto rounded-control bg-sunken p-2 text-xs whitespace-pre-wrap">{JSON.stringify(r.changes, null, 2)}</pre>
                        </details>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pagination page={page} total={total} pageSize={50} href={(p) => `?${new URLSearchParams({ ...(sp.action ? { action: sp.action } : {}), page: String(p) })}`} />
      </Card>
    </>
  );
}
