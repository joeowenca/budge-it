"use client";

import { useSyncExternalStore } from "react";
import { Moon, Sun } from "lucide-react";
import { updateTheme } from "@/app/actions/theme";
import { Button } from "@/components/ui/button";

const THEME_KEY = "theme";

function getSnapshot(): boolean {
  return document.documentElement.classList.contains("dark");
}

function subscribe(callback: () => void) {
  const observer = new MutationObserver(callback);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["class"],
  });
  return () => observer.disconnect();
}

export default function ThemeToggle() {
  const isDark = useSyncExternalStore(subscribe, getSnapshot, () => false);

  const toggle = () => {
    const next = !isDark;
    document.documentElement.classList.toggle("dark", next);
    const theme = next ? "dark" : "light";
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // localStorage unavailable (e.g. private mode) — theme still toggles for this session.
    }
    // Persist to the users table (fire-and-forget; localStorage is the fast path).
    void updateTheme(theme).catch(() => {});
  };

  return (
    <Button
      type="button"
      variant="outline"
      size="icon"
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      aria-pressed={isDark}
      onClick={toggle}
      className="rounded-full border-0 bg-muted hover:bg-primary hover:text-primary-foreground dark:hover:bg-primary"
    >
      {isDark ? <Sun className="size-4" /> : <Moon className="size-4" />}
    </Button>
  );
}
