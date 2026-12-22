"use client";

import { useEffect, useState } from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import { cn } from "@/lib/cn";

type Theme = "light" | "dark" | "system";

const STORAGE_KEY = "orion-theme";

function applyTheme(theme: Theme) {
  const root = document.documentElement;
  const dark =
    theme === "dark" ||
    (theme === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);

  root.classList.toggle("dark", dark);
}

export function ThemeToggle({ className }: { className?: string }) {
  const [theme, setTheme] = useState<Theme>("system");

  useEffect(() => {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === "light" || stored === "dark" || stored === "system") {
      setTheme(stored);
    }
  }, []);

  function choose(next: Theme) {
    setTheme(next);
    localStorage.setItem(STORAGE_KEY, next);
    applyTheme(next);
  }

  const options: Array<{ value: Theme; label: string; icon: React.ReactNode }> = [
    { value: "light", label: "Tema claro", icon: <Sun size={15} aria-hidden /> },
    { value: "dark", label: "Tema escuro", icon: <Moon size={15} aria-hidden /> },
    { value: "system", label: "Seguir o sistema", icon: <Monitor size={15} aria-hidden /> },
  ];

  return (
    <div
      role="group"
      aria-label="Tema da interface"
      className={cn(
        "inline-flex items-center gap-0.5 rounded-[10px] border border-line bg-surface p-0.5",
        className,
      )}
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          onClick={() => choose(option.value)}
          aria-label={option.label}
          aria-pressed={theme === option.value}
          title={option.label}
          className={cn(
            "grid size-7 cursor-pointer place-items-center rounded-[7px] transition-colors",
            theme === option.value
              ? "bg-accent-soft text-accent-hover dark:text-accent"
              : "text-muted hover:bg-surface-2 hover:text-ink",
          )}
        >
          {option.icon}
        </button>
      ))}
    </div>
  );
}
