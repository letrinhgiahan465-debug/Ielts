import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface EmptyStateProps {
  art: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({ art, title, description, action, className }: EmptyStateProps) {
  return (
    <div className={cn("flex flex-col items-center px-6 py-10 text-center", className)}>
      {art}
      <h3 className="mt-3 font-heading text-lg font-extrabold">{title}</h3>
      <p className="mt-1 max-w-sm text-ink-muted">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
