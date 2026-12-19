"use client";

import type { Lang } from "@/lib/types";

/**
 * Resolve the URL for switching languages: every brand route mirrors
 * 1:1 across /bn and /en, so a simple prefix swap always lands on the
 * equivalent page.
 */
export function languageSwitchHref(lang: Lang, currentPathname: string): string {
  return currentPathname.replace(/^\/(bn|en)(?=\/|$)/, `/${lang}`) || `/${lang}`;
}
