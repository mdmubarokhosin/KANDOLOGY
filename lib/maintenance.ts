/**
 * Maintenance mode logic — server-side helpers shared by middleware,
 * route handlers and pages. The SWITCH always comes from
 * data/kandology.json; the owner bypass secret comes from an environment
 * variable and is never stored in JSON or client code.
 */
import crypto from "node:crypto";
import type { MaintenanceConfig } from "./types";
import { safeParseDate } from "./utils";

export const BYPASS_COOKIE_NAME = "kdl_maintenance_bypass";
export const BYPASS_COOKIE_MAX_AGE = 60 * 60 * 12; // 12 hours

export const MAINTENANCE_DEFAULTS = {
  title: { bn: "আমরা সাময়িকভাবে রক্ষণাবেক্ষণে আছি", en: "We Are Under Maintenance" },
  message: {
    bn: "কাণ্ডোলজি আরও উন্নত করতে কাজ চলছে। অনুগ্রহ করে কিছুক্ষণ পর আবার আসুন।",
    en: "We are working to improve KANDOLOGY. Please visit us again soon.",
  },
};

/** True when the JSON switch is on AND the current time is inside the optional window. */
export function isMaintenanceActive(m: MaintenanceConfig | null | undefined, now: Date = new Date()): boolean {
  if (!m || m.enabled !== true) return false;
  const start = safeParseDate(m.startAt);
  if (start !== null && now.getTime() < start) return false;
  const end = safeParseDate(m.endAt);
  if (end !== null && now.getTime() > end) return false;
  return true;
}

/**
 * Does this path fall under the configured maintenance mode?
 * - "full": every public route (middleware applies asset/api exemptions).
 * - "limited": content pages are blocked, but contact & legal pages stay
 *   reachable so visitors can still reach the owner during maintenance.
 */
export function maintenanceBlocksPath(m: MaintenanceConfig, pathname: string): boolean {
  const path = pathname.replace(/^\/(bn|en)(?=\/|$)/, "") || "/";
  if (m.mode === "limited") {
    return !/^(\/(contact|privacy|terms)(\/|$)|\/$)/.test(path);
  }
  return true;
}

/** HMAC token derived from the env secret — the secret itself is never stored or sent. */
export function computeBypassToken(secret: string | undefined): string | null {
  if (!secret || !secret.trim()) return null;
  return crypto.createHmac("sha256", secret.trim()).update("kandology-maintenance-bypass-v1").digest("hex");
}

/** Constant-time comparison of a presented bypass value against the expected token. */
export function isValidBypassValue(presented: string | undefined | null, secret: string | undefined): boolean {
  const expected = computeBypassToken(secret);
  if (!expected || !presented) return false;
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(presented, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/** Constant-time comparison of the RAW secret (used for the x-maintenance-secret header). */
export function isValidBypassSecret(presented: string | undefined | null, secret: string | undefined): boolean {
  if (!secret || !secret.trim() || !presented) return false;
  const a = crypto.createHash("sha256").update(secret.trim()).digest();
  const b = crypto.createHash("sha256").update(presented.trim()).digest();
  return crypto.timingSafeEqual(a, b);
}

export function bypassCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: BYPASS_COOKIE_MAX_AGE,
  };
}
