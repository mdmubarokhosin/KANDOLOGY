import type { ThemeModeControl } from "./types";

/**
 * Central, JSON-driven Light/Dark mode resolution.
 *
 * Administrators control everything from data/kandology.json
 * (theme.modeControl). This module turns that configuration into
 * next-themes provider props — a single source of truth shared by the
 * provider and the header toggle. No theme settings are hardcoded in
 * individual pages.
 */

export interface ResolvedThemeControl {
  /** Set when the visitor must not choose (config disabled, single mode, or preference disallowed). */
  forcedTheme?: "light" | "dark";
  defaultTheme: "light" | "dark" | "system";
  enableSystem: boolean;
  /** Whether the header should render the toggle button. */
  showToggle: boolean;
}

export const THEME_STORAGE_KEY = "theme";

export const DEFAULT_THEME_MODE_CONTROL: Required<ThemeModeControl> = {
  enabled: true,
  defaultMode: "light",
  availableModes: ["light", "dark"],
  showToggle: true,
  allowUserPreference: true,
  respectSystemPreference: true,
};

/**
 * Resolve provider/toggle behaviour from the JSON configuration with
 * safe fallbacks for missing or contradictory values:
 * - disabled config, a single available mode, or disallowed user
 *   preference → the configured default mode is forced everywhere.
 * - system detection only applies when user preference is allowed and
 *   more than one mode is available.
 */
export function resolveThemeControl(input?: Partial<ThemeModeControl> | null): ResolvedThemeControl {
  const mc: Required<ThemeModeControl> = { ...DEFAULT_THEME_MODE_CONTROL, ...(input ?? {}) };
  const defaultMode: "light" | "dark" = mc.defaultMode === "dark" ? "dark" : "light";

  // Theme system disabled → always the configured default, no toggle.
  if (!mc.enabled) {
    return { forcedTheme: defaultMode, defaultTheme: defaultMode, enableSystem: false, showToggle: false };
  }

  // Validate available modes; an empty list falls back to [defaultMode].
  const modes: Array<"light" | "dark"> = (mc.availableModes ?? []).filter(
    (m): m is "light" | "dark" => m === "light" || m === "dark",
  );
  const effectiveModes: Array<"light" | "dark"> = modes.length > 0 ? [...new Set(modes)] : [defaultMode];

  // Only one mode exists → force it and hide the (unnecessary) toggle.
  if (effectiveModes.length === 1) {
    const only = effectiveModes[0]!;
    return { forcedTheme: only, defaultTheme: only, enableSystem: false, showToggle: false };
  }

  // Users may not change the theme → force the default everywhere.
  if (!mc.allowUserPreference) {
    return { forcedTheme: defaultMode, defaultTheme: defaultMode, enableSystem: false, showToggle: false };
  }

  const useSystem = mc.respectSystemPreference === true;
  return {
    forcedTheme: undefined,
    defaultTheme: useSystem ? "system" : defaultMode,
    enableSystem: useSystem,
    showToggle: mc.showToggle !== false,
  };
}
