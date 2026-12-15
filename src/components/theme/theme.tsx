"use client";

import { Moon, Sun } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { cn } from "@/lib/utils";

export type ThemePreference = "light" | "dark" | "system";
const STORAGE_KEY = "shino-theme";

/**
 * Inline script for <head>: applies the saved theme before first paint so
 * dark-mode users never see a cream flash.
 */
export const themeInitScript = `(function(){try{var p=localStorage.getItem('${STORAGE_KEY}')||'system';var d=p==='dark'||(p==='system'&&matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.classList.toggle('dark',d);}catch(e){}})();`;

function apply(preference: ThemePreference) {
  const dark =
    preference === "dark" || (preference === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", dark);
}

export function useTheme() {
  const [preference, setPreference] = useState<ThemePreference>("system");

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY) as ThemePreference | null;
      if (saved) setPreference(saved);
    } catch {
      /* storage blocked: keep system default */
    }
  }, []);

  const update = useCallback((next: ThemePreference) => {
    setPreference(next);
    apply(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      /* ignore */
    }
  }, []);

  return { preference, setPreference: update };
}

export function ThemeToggle({ className }: { className?: string }) {
  const { setPreference } = useTheme();
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    setIsDark(document.documentElement.classList.contains("dark"));
  }, []);

  return (
    <button
      type="button"
      onClick={() => {
        setPreference(isDark ? "light" : "dark");
        setIsDark(!isDark);
      }}
      aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
      className={cn("grid size-11 place-items-center rounded-full text-ink-muted hover:bg-sunken hover:text-ink", className)}
    >
      {isDark ? <Sun className="size-5" aria-hidden="true" /> : <Moon className="size-5" aria-hidden="true" />}
    </button>
  );
}
