/**
 * Popup notice logic.
 *
 * Pure decision functions (unit-testable, shared server/client) + browser
 * storage helpers. Only DISPLAY PREFERENCES live in browser storage —
 * popup content itself always comes from kandology.json via the server.
 *
 * Frequency semantics (documented in docs/NOTICE_MANAGEMENT.md):
 * | frequency    | shows again                      | dismissal window     |
 * |--------------|----------------------------------|----------------------|
 * | once         | never (per browser)              | forever              |
 * | session      | next browser session             | current session only |
 * | every-visit  | every new session                | current session only |
 * | daily        | 24h after the last show          | 24h                  |
 * | interval     | intervalHours after the last show| intervalHours        |
 * maxShowCount caps total shows per browser for every frequency.
 */
import type { Lang, PopupNotice } from "./types";
import { safeParseDate } from "./utils";

export interface PopupRuntimeState {
  shownCount: number;
  lastShownAt: number | null;
  lastDismissedAt: number | null;
  /** sessionStorage — reset when every tab of the site is closed. */
  sessionShown: boolean;
  sessionDismissed: boolean;
}

export function emptyPopupState(): PopupRuntimeState {
  return {
    shownCount: 0,
    lastShownAt: null,
    lastDismissedAt: null,
    sessionShown: false,
    sessionDismissed: false,
  };
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** Start/end schedule window check (server clock may differ; both sides check). */
export function isPopupWithinSchedule(notice: PopupNotice, now: number = Date.now()): boolean {
  const start = safeParseDate(notice.startAt);
  if (start !== null && now < start) return false;
  const end = safeParseDate(notice.endAt);
  if (end !== null && now > end) return false;
  return true;
}

/** Page aliases usable in showOn / excludeRoutes. */
const PAGE_ALIASES: Record<string, string> = {
  home: "/",
  about: "/about",
  story: "/story",
  purpose: "/purpose",
  mission: "/mission",
  vision: "/vision",
  categories: "/categories",
  philosophy: "/philosophy",
  values: "/values",
  community: "/community",
  faq: "/faq",
  contact: "/contact",
  privacy: "/privacy",
  terms: "/terms",
};

const startsWithSegment = (candidate: string, target: string): boolean => {
  if (candidate === target) return true;
  return candidate.startsWith(target.endsWith("/") ? target : `${target}/`);
};

/** Does a single targeting token match the given pathname? */
function targetMatches(token: string, pathname: string, lang: Lang): boolean {
  const trimmed = token.trim().toLowerCase();
  if (!trimmed) return false;
  const path = pathname.replace(/^\/(bn|en)(?=\/|$)/, "") || "/";
  const isHome = path === "/";

  if (trimmed === "all") return true;
  if (trimmed === "home") return isHome;

  const alias = PAGE_ALIASES[trimmed];
  if (alias) {
    return startsWithSegment(path, alias);
  }

  if (trimmed.startsWith("/")) {
    const hasLangPrefix = /^\/(bn|en)(\/|$)/.test(trimmed);
    const prefix = trimmed.replace(/^\/(bn|en)(?=\/|$)/, "");
    if (hasLangPrefix) {
      // Language-specific target: compare against the FULL pathname.
      if (startsWithSegment(pathname.toLowerCase(), trimmed)) return true;
      if (isHome && startsWithSegment(`/${lang}`, trimmed)) return true;
    } else {
      // Language-agnostic prefix: compare against the stripped path.
      if (startsWithSegment(path, prefix)) return true;
      if (isHome && startsWithSegment(`/${lang}`, trimmed)) return true;
    }
  }
  return false;
}

/** Route targeting: "all" | "home" | page alias | "/prefix", minus excludeRoutes. */
export function popupMatchesPath(notice: PopupNotice, pathname: string, lang: Lang): boolean {
  const targets = notice.showOn.length ? notice.showOn : ["all"];
  const excludes = notice.excludeRoutes ?? [];
  return targets.some((target) => targetMatches(target, pathname, lang)) && !excludes.some((token) => targetMatches(token, pathname, lang));
}

/**
 * Decide whether a popup may be shown right now.
 * Callers must additionally ensure only ONE popup is displayed at a time
 * (pick the first eligible by priority — see sortPopups).
 */
export function shouldShowPopup(notice: PopupNotice, state: PopupRuntimeState, now: number = Date.now()): boolean {
  if (notice.maxShowCount && notice.maxShowCount > 0 && state.shownCount >= notice.maxShowCount) {
    return false;
  }

  switch (notice.displayFrequency) {
    case "once":
      return state.shownCount === 0 && state.lastDismissedAt === null;
    case "session":
      if (state.sessionShown || state.sessionDismissed) return false;
      if (state.lastDismissedAt !== null && now - state.lastDismissedAt < DAY_MS) return false;
      return true;
    case "every-visit":
      return !state.sessionShown && !state.sessionDismissed;
    case "daily":
      if (state.lastShownAt !== null && now - state.lastShownAt < DAY_MS) return false;
      if (state.lastDismissedAt !== null && now - state.lastDismissedAt < DAY_MS) return false;
      return true;
    case "interval": {
      const interval = (notice.intervalHours && notice.intervalHours > 0 ? notice.intervalHours : 24) * 60 * 60 * 1000;
      if (state.lastShownAt !== null && now - state.lastShownAt < interval) return false;
      if (state.lastDismissedAt !== null && now - state.lastDismissedAt < interval) return false;
      return true;
    }
    default:
      return false;
  }
}

/** Lower priority number = shown first. */
export function sortPopups(items: PopupNotice[]): PopupNotice[] {
  return [...items].sort((a, b) => a.priority - b.priority);
}

/* ------------------------------------------------------------------ */
/* Browser storage helpers (client components only)                    */
/* ------------------------------------------------------------------ */

export const POPUP_STORAGE_PREFIX = "kdl:popup:";

export function popupStorageKey(id: string): string {
  return `${POPUP_STORAGE_PREFIX}${id}`;
}

/** Safe no-op fallbacks for SSR and storage-disabled browsers. */
function safeGet(storage: Storage | null, key: string): string | null {
  try {
    return storage?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

function safeSet(storage: Storage | null, key: string, value: string) {
  try {
    storage?.setItem(key, value);
  } catch {
    /* private mode / quota — display prefs are optional */
  }
}

function safeRemove(storage: Storage | null, key: string) {
  try {
    storage?.removeItem(key);
  } catch {
    /* ignore */
  }
}

function readState(id: string): PopupRuntimeState {
  if (typeof window === "undefined") return emptyPopupState();
  const base = emptyPopupState();
  const persistedRaw = safeGet(window.localStorage, popupStorageKey(id));
  if (persistedRaw) {
    try {
      const parsed = JSON.parse(persistedRaw) as Partial<PopupRuntimeState>;
      base.shownCount = typeof parsed.shownCount === "number" ? parsed.shownCount : 0;
      base.lastShownAt = typeof parsed.lastShownAt === "number" ? parsed.lastShownAt : null;
      base.lastDismissedAt = typeof parsed.lastDismissedAt === "number" ? parsed.lastDismissedAt : null;
    } catch {
      /* corrupted entry — treat as fresh */
    }
  }
  const sessionRaw = safeGet(window.sessionStorage, popupStorageKey(id));
  if (sessionRaw) {
    try {
      const parsed = JSON.parse(sessionRaw) as Partial<PopupRuntimeState>;
      base.sessionShown = parsed.sessionShown === true;
      base.sessionDismissed = parsed.sessionDismissed === true;
    } catch {
      /* ignore */
    }
  }
  return base;
}

export function loadPopupState(id: string): PopupRuntimeState {
  return readState(id);
}

export function markPopupShown(id: string): PopupRuntimeState {
  const state = readState(id);
  const next: PopupRuntimeState = {
    ...state,
    shownCount: state.shownCount + 1,
    lastShownAt: Date.now(),
    sessionShown: true,
  };
  safeSet(window.localStorage, popupStorageKey(id), JSON.stringify({
    shownCount: next.shownCount,
    lastShownAt: next.lastShownAt,
    lastDismissedAt: next.lastDismissedAt,
  }));
  safeSet(window.sessionStorage, popupStorageKey(id), JSON.stringify({
    sessionShown: next.sessionShown,
    sessionDismissed: next.sessionDismissed,
  }));
  return next;
}

export function markPopupDismissed(id: string): PopupRuntimeState {
  const state = readState(id);
  const next: PopupRuntimeState = {
    ...state,
    lastDismissedAt: Date.now(),
    sessionDismissed: true,
  };
  safeSet(window.localStorage, popupStorageKey(id), JSON.stringify({
    shownCount: next.shownCount,
    lastShownAt: next.lastShownAt,
    lastDismissedAt: next.lastDismissedAt,
  }));
  safeSet(window.sessionStorage, popupStorageKey(id), JSON.stringify({
    sessionShown: next.sessionShown,
    sessionDismissed: next.sessionDismissed,
  }));
  return next;
}

/** Test helper / "reset my popup memory" utility. */
export function clearPopupState(id: string) {
  if (typeof window === "undefined") return;
  safeRemove(window.localStorage, popupStorageKey(id));
  safeRemove(window.sessionStorage, popupStorageKey(id));
}
