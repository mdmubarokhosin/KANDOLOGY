"use client";

import { ThemeProvider as NextThemesProvider } from "next-themes";
import type { ReactNode } from "react";
import { THEME_STORAGE_KEY, type ResolvedThemeControl } from "@/lib/theme";

/**
 * Light/Dark theme provider (class strategy → Tailwind dark: variants).
 * - Respects system preference on first visit.
 * - Persists the visitor's choice in localStorage.
 * - Injects a blocking script, so no theme flash on first paint.
 */
export function ThemeProvider({
  children,
  control,
}: {
  children: ReactNode;
  control: ResolvedThemeControl;
}) {
  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme={control.defaultTheme}
      enableSystem={control.enableSystem}
      forcedTheme={control.forcedTheme}
      storageKey={THEME_STORAGE_KEY}
      disableTransitionOnChange
    >
      {children}
    </NextThemesProvider>
  );
}
