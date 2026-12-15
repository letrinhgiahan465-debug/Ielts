import { CircleAlert, CircleCheck, Info, TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

const styles = {
  success: { box: "bg-success-bg text-success", icon: CircleCheck },
  danger: { box: "bg-danger-bg text-danger", icon: CircleAlert },
  warning: { box: "bg-warning-bg text-warning", icon: TriangleAlert },
  info: { box: "bg-info-bg text-info", icon: Info },
} as const;

interface AlertProps {
  tone: keyof typeof styles;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
  className?: string;
}

/** Inline message for form results, warnings and empty data. Errors use role="alert". */
export function Alert({ tone, title, children, action, className }: AlertProps) {
  const { box, icon: Icon } = styles[tone];
  return (
    <div
      role={tone === "danger" ? "alert" : "status"}
      className={cn("flex items-start gap-3 rounded-control p-4", box, className)}
    >
      <Icon className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="font-heading font-extrabold">{title}</p>
        {children && <div className="mt-0.5 text-sm text-ink">{children}</div>}
      </div>
      {action}
    </div>
  );
}
