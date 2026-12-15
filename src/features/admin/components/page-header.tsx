import type { ReactNode } from "react";

export function PageHeader({ title, description, actions, crumbs }: { title: string; description?: string; actions?: ReactNode; crumbs?: ReactNode }) {
  return (
    <div className="mb-6">
      {crumbs && <nav aria-label="Breadcrumb" className="mb-2 text-sm text-ink-muted">{crumbs}</nav>}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-black sm:text-3xl">{title}</h1>
          {description && <p className="mt-1 text-ink-muted">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
    </div>
  );
}
