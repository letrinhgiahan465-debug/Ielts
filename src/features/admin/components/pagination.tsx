import Link from "next/link";

export function Pagination({ page, total, pageSize, href }: { page: number; total: number; pageSize: number; href: (page: number) => string }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages <= 1) return null;
  const linkClass = "inline-flex h-11 min-w-11 items-center justify-center rounded-control px-3 font-bold hover:bg-sunken";
  return (
    <nav aria-label="Pagination" className="flex items-center justify-between gap-3 p-4 text-sm">
      <span className="text-ink-muted">
        Page {page}/{pages} · {total} items
      </span>
      <div className="flex gap-1">
        {page > 1 && <Link className={linkClass} href={href(page - 1)}>← Previous</Link>}
        {page < pages && <Link className={linkClass} href={href(page + 1)}>Sau →</Link>}
      </div>
    </nav>
  );
}
