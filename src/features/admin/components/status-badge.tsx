import { Badge } from "@/components/ui/badge";
import type { ContentStatus } from "@/domain/admin/workflow";
import { STATUS_META } from "../i18n/labels";

export function StatusBadge({ status, pendingEdits }: { status: ContentStatus; pendingEdits?: boolean }) {
  const meta = STATUS_META[status];
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      <Badge tone={meta.tone}>{meta.label}</Badge>
      {pendingEdits && <Badge tone="sky">Edits waiting for review</Badge>}
    </span>
  );
}
