export default function Loading() {
  return (
    <div className="space-y-5" aria-busy="true" aria-live="polite">
      <p className="sr-only">Loading reading tests…</p>
      <div className="h-9 w-48 animate-pulse rounded-xl bg-mint motion-reduce:animate-none" />
      <div className="grid gap-4 md:grid-cols-2">
        {[0, 1].map((i) => <div key={i} className="h-56 animate-pulse rounded-card bg-surface motion-reduce:animate-none" />)}
      </div>
    </div>
  );
}
