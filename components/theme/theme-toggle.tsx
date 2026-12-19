"use client";

import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";

interface ThemeToggleProps {
  label: string;
}

/** Light/Dark theme switcher. Icons swap via CSS (no hydration mismatch). */
export function ThemeToggle({ label }: ThemeToggleProps) {
  const { resolvedTheme, setTheme } = useTheme();

  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={label}
      title={label}
      onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
    >
      {/* Dark theme active → offer light (sun). Light active → offer dark (moon). */}
      <i className="bi bi-sun hidden text-base dark:inline" aria-hidden="true" />
      <i className="bi bi-moon-stars inline text-base dark:hidden" aria-hidden="true" />
    </Button>
  );
}
