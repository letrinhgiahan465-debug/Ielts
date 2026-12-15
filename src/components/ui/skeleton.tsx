import { cn } from "@/lib/utils";

/** Loading placeholder. Pulses gently; motion is removed for reduced-motion users. */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn("animate-pulse rounded-control bg-sunken", className)} />;
}
