import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { Lang } from "./types";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Parse an ISO date string into a timestamp. Returns null for invalid input. */
export function safeParseDate(value: string | null | undefined): number | null {
  if (!value) return null;
  const t = Date.parse(value);
  return Number.isNaN(t) ? null : t;
}

export function isExternalUrl(url: string | undefined | null): boolean {
  if (!url) return false;
  return /^https?:\/\//i.test(url) || url.startsWith("//");
}

export function langLocale(lang: Lang): string {
  return lang === "bn" ? "bn-BD" : "en-GB";
}

export function langOgLocale(lang: Lang): string {
  return lang === "bn" ? "bn_BD" : "en_US";
}
