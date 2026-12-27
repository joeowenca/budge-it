"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { getMyTheme, type ThemePreference } from "@/app/actions/theme";

/**
 * Applies a theme preference to the DOM and localStorage.
 * "system" removes the stored preference so the OS setting wins.
 */
export function applyThemePreference(theme: ThemePreference) {
  const root = document.documentElement;
  try {
    if (theme === "system") {
      localStorage.removeItem("theme");
      root.classList.toggle(
        "dark",
        window.matchMedia("(prefers-color-scheme: dark)").matches
      );
    } else {
      localStorage.setItem("theme", theme);
      root.classList.toggle("dark", theme === "dark");
    }
  } catch {
    // localStorage unavailable — theme still applies for this session.
    root.classList.toggle("dark", theme === "dark");
  }
}

/**
 * Pulls the logged-in user's theme from the users table and makes it the
 * browser's current theme. This ensures logging into a different account
 * overrides whatever theme was left in localStorage, while logging out leaves
 * localStorage intact for the login/signup pages.
 *
 * Syncs on mount AND on every route change: signIn/signOut redirect via the
 * client-side router (soft navigation), so the root layout — and this
 * component — is never remounted by those redirects. Re-running on pathname
 * change is what picks up the new session after login (and correctly no-ops
 * after logout, preserving the last theme for the auth pages).
 */
export default function ThemeSync() {
  const pathname = usePathname();

  useEffect(() => {
    let cancelled = false;
    getMyTheme()
      .then((theme) => {
        if (!cancelled && theme) {
          applyThemePreference(theme);
        }
      })
      .catch(() => {
        // Not authenticated or DB error — leave the current theme alone.
      });
    return () => {
      cancelled = true;
    };
  }, [pathname]);

  return null;
}
