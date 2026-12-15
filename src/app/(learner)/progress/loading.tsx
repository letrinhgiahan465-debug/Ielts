export default function Loading() {
  return (
    <main className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6" aria-busy="true" aria-live="polite">
      <p className="sr-only">Loading progress…</p>
      <div className="h-9 w-64 animate-pulse rounded-xl bg-sky motion-reduce:animate-none" />
      <div className="h-32 animate-pulse rounded-card bg-sky/70 motion-reduce:animate-none" />
      <div className="grid gap-5 md:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-44 animate-pulse rounded-card bg-surface motion-reduce:animate-none" />
        ))}
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        {[0, 1].map((i) => (
          <div key={i} className="h-64 animate-pulse rounded-card bg-surface motion-reduce:animate-none" />
        ))}
      </div>
    </main>
  );
}
