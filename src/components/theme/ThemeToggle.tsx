"use client";

import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";

type Theme = "light" | "dark";

const STORAGE_KEY = "filesdad-theme";

function applyTheme(theme: Theme) {
  const root = document.documentElement;
  root.dataset.theme = theme;
  root.classList.toggle("dark", theme === "dark");
}

export function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>("light");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const current = document.documentElement.dataset.theme === "dark" ? "dark" : "light";
    setTheme(current);
    setMounted(true);
  }, []);

  const nextTheme: Theme = theme === "dark" ? "light" : "dark";

  function handleToggle() {
    applyTheme(nextTheme);
    setTheme(nextTheme);
    try {
      window.localStorage.setItem(STORAGE_KEY, nextTheme);
    } catch {
      // Ignore storage access errors in private browsing
    }
  }

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-label={
        mounted
          ? theme === "dark"
            ? "Switch to light mode"
            : "Switch to dark mode"
          : "Toggle color theme"
      }
      aria-pressed={mounted ? theme === "dark" : undefined}
      title={mounted && theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
      className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/20 bg-[#14162c]/85 text-white shadow-xs backdrop-blur-md transition-colors hover:bg-[#1e2140]"
    >
      {mounted && theme === "dark" ? (
        <Moon className="h-4 w-4 text-indigo-200" aria-hidden="true" />
      ) : (
        <Sun className="h-4 w-4 text-amber-200" aria-hidden="true" />
      )}
    </button>
  );
}
