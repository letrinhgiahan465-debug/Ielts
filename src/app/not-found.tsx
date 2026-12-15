import Link from "next/link";
import { Mascot } from "@/components/mascot/mascot";
import { buttonVariants } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 px-4 text-center">
      <Mascot mood="thinking" size={140} decorative />
      <h1 className="font-heading text-2xl font-black">Page not found</h1>
      <p className="text-ink-muted">The link may have changed.</p>
      <Link href="/dashboard" className={buttonVariants()}>Go to your dashboard</Link>
    </main>
  );
}
