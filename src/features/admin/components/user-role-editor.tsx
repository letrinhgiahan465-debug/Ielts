"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field } from "@/components/ui/field";
import { Input, Select } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { APP_ROLES, type AppRole } from "@/domain/admin/roles";
import { setQualificationAction, setUserRoleAction } from "@/server/admin/user-actions";
import { QUALIFICATION_LABEL, ROLE_LABEL } from "../i18n/labels";

type Qualification = keyof typeof QUALIFICATION_LABEL;

export function UserRoleEditor({ user, isSelf }: { user: { id: string; email: string; role: AppRole; qualifications: Qualification[] }; isSelf: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [role, setRole] = useState<AppRole>(user.role);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const staff = user.role !== "learner";

  return (
    <>
      <Button size="sm" variant="secondary" onClick={() => setOpen(true)} aria-label={`Change access for ${user.email}`}>
        Change access
      </Button>
      <Modal
        open={open}
        onClose={() => { setOpen(false); setError(null); }}
        title={`Access for ${user.email}`}
        description="Every change is written to the audit log with its reason."
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>Close</Button>
            <Button
              disabled={pending || role === user.role || reason.trim().length < 5}
              onClick={() =>
                startTransition(async () => {
                  const res = await setUserRoleAction({ user_id: user.id, role, reason }, user.role);
                  if (!res.ok) return setError(res.error.fieldErrors?.reason ?? res.error.message);
                  setOpen(false);
                  setReason("");
                  router.refresh();
                })
              }
            >
              {pending ? "Saving…" : "Save role"}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          {isSelf && <Alert tone="warning" title="This is your own account. You cannot remove your own admin access." />}
          <Field label="Role">
            {(p) => (
              <Select {...p} value={role} onChange={(e) => setRole(e.target.value as AppRole)}>
                {APP_ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
              </Select>
            )}
          </Field>
          <Field label="Reason" required hint="At least 5 characters, for example “IELTS teacher joining as reviewer”">
            {(p) => <Input {...p} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} />}
          </Field>
          <fieldset className="space-y-2">
            <legend className="font-heading text-sm font-bold">Verification qualifications</legend>
            {!staff && <p className="text-sm text-ink-muted">Give an editor or reviewer role first.</p>}
            {(Object.keys(QUALIFICATION_LABEL) as Qualification[]).map((q) => (
              <Checkbox
                key={q}
                label={QUALIFICATION_LABEL[q]}
                disabled={!staff || pending}
                checked={user.qualifications.includes(q)}
                onChange={(e) =>
                  startTransition(async () => {
                    const res = await setQualificationAction({ user_id: user.id, qualification: q, granted: e.target.checked });
                    if (!res.ok) setError(res.error.message);
                    else router.refresh();
                  })
                }
              />
            ))}
          </fieldset>
          {error && <Alert tone="danger" title={error} />}
        </div>
      </Modal>
    </>
  );
}
