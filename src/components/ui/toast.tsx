"use client";

import { CircleCheck, Info, X } from "lucide-react";
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

interface ToastItem {
  id: number;
  title: string;
  tone: "success" | "info";
}

const ToastContext = createContext<((title: string, tone?: ToastItem["tone"]) => void) | null>(null);

/** Small confirmation messages ("Saved"). Announced politely to screen readers. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: number) => setItems((all) => all.filter((t) => t.id !== id)), []);
  const show = useCallback(
    (title: string, tone: ToastItem["tone"] = "success") => {
      const id = Date.now() + Math.random();
      setItems((all) => [...all.slice(-2), { id, title, tone }]);
      window.setTimeout(() => dismiss(id), 3500);
    },
    [dismiss],
  );
  const value = useMemo(() => show, [show]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-24 z-[60] flex flex-col items-center gap-2 px-4 md:bottom-6"
      >
        {items.map((t) => {
          const Icon = t.tone === "success" ? CircleCheck : Info;
          return (
            <div
              key={t.id}
              className="pointer-events-auto flex animate-pop items-center gap-2 rounded-full bg-ink py-2 pr-2 pl-4 text-sm font-bold text-ink-inverse shadow-lift"
            >
              <Icon className={cn("size-4", t.tone === "success" ? "text-[var(--mint)]" : "text-[var(--sky)]")} aria-hidden="true" />
              {t.title}
              <button type="button" onClick={() => dismiss(t.id)} aria-label="Dismiss notification" className="grid size-8 place-items-center rounded-full hover:bg-white/10">
                <X className="size-4" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used inside <ToastProvider>");
  return ctx;
}
