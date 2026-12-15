"use client";

import { Copy } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { createInviteAction, revokeInviteAction } from "@/server/admin/user-actions";
import type { InviteRow } from "@/server/admin/queries";
import { formatDateTime } from "../i18n/labels";

function inviteState(i: InviteRow, now: number): { label: string; tone: "mint" | "outline" | "butter" | "danger" } {
  if (i.revoked_at) return { label: "Revoked", tone: "danger" };
  if (i.use_count >= i.max_uses) return { label: "Used up", tone: "outline" };
  if (i.expires_at && new Date(i.expires_at).getTime() <= now) return { label: "Expired", tone: "butter" };
  return { label: "Active", tone: "mint" };
}

export function InviteManager({ invites, now }: { invites: InviteRow[]; now: number }) {
  const router = useRouter();
  const [label, setLabel] = useState("");
  const [maxUses, setMaxUses] = useState("1");
  const [days, setDays] = useState("14");
  const [code, setCode] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <div className="space-y-6">
      <form
        className="grid gap-4 sm:grid-cols-[2fr_1fr_1fr_auto] sm:items-end"
        onSubmit={(e) => {
          e.preventDefault();
          setError(null);
          setCode(null);
          startTransition(async () => {
            const res = await createInviteAction({ label, max_uses: maxUses, expires_in_days: days || null });
            if (!res.ok) return setError(res.error.fieldErrors?.label ?? res.error.message);
            setCode(res.data.code);
            setCopied(false);
            setLabel("");
            router.refresh();
          });
        }}
      >
        <Field label="Who it is for / note" required>{(p) => <Input {...p} value={label} onChange={(e) => setLabel(e.target.value)} maxLength={120} />}</Field>
        <Field label="Number of uses">{(p) => <Input {...p} type="number" min={1} max={500} value={maxUses} onChange={(e) => setMaxUses(e.target.value)} />}</Field>
        <Field label="Expires after (days)">{(p) => <Input {...p} type="number" min={1} max={365} value={days} onChange={(e) => setDays(e.target.value)} />}</Field>
        <Button type="submit" disabled={pending || !label.trim()}>{pending ? "Creating…" : "Create invite code"}</Button>
      </form>
      {error && <Alert tone="danger" title={error} />}
      {code && (
        <Alert
          tone="success"
          title="New invite code (shown only once)"
          action={
            <Button size="sm" variant="secondary" onClick={() => navigator.clipboard.writeText(code).then(() => setCopied(true))}>
              <Copy aria-hidden="true" /> {copied ? "Copied" : "Copy"}
            </Button>
          }
        >
          <span className="font-mono text-lg font-bold tracking-wider">{code}</span>
          <p className="text-sm">Only a hash is stored, so send this code to the invited person now.</p>
        </Alert>
      )}
      <ul className="divide-y divide-line rounded-card border border-line">
        {invites.length === 0 && <li className="p-6 text-center text-ink-muted">No invite codes yet.</li>}
        {invites.map((i) => {
          const st = inviteState(i, now);
          return (
            <li key={i.id} className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="font-bold">{i.label}</div>
                <div className="text-sm text-ink-muted">
                  …{i.code_hint} · used {i.use_count}/{i.max_uses} · created {formatDateTime(i.created_at)}
                  {i.expires_at && ` · expires ${formatDateTime(i.expires_at)}`}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Badge tone={st.tone}>{st.label}</Badge>
                {st.label === "Active" && (
                  <Button size="sm" variant="ghost" disabled={pending} onClick={() => startTransition(async () => {
                    const res = await revokeInviteAction(i.id);
                    if (!res.ok) setError(res.error.message);
                    else router.refresh();
                  })}>
                    Revoke
                  </Button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
