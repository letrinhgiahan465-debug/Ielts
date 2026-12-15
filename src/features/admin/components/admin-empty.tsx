import { Inbox } from "lucide-react";
import type { ReactNode } from "react";
import { EmptyState } from "@/components/ui/empty-state";

export function AdminEmpty({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return (
    <EmptyState
      art={<Inbox className="size-10 text-ink-muted" aria-hidden="true" />}
      title={title}
      description={description ?? ""}
      action={action}
      className="p-8"
    />
  );
}
