/**
 * KANDOLOGY test suite — runs with `npm test` (tsx).
 * Covers: popup frequency + targeting rules (incl. excludeRoutes),
 * Zod-backed content validation, content-category rules, maintenance
 * windows and bilingual fallbacks.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import {
  shouldShowPopup,
  emptyPopupState,
  sortPopups,
  popupMatchesPath,
  isPopupWithinSchedule,
} from "../lib/notices";
import { validateContent } from "../lib/validation";
import { getActiveCategories } from "../lib/categories";
import {
  isMaintenanceActive,
  maintenanceBlocksPath,
} from "../lib/maintenance";
import { pickText, getUiStrings } from "../lib/localization";
import { resolveThemeControl } from "../lib/theme";
import type { MaintenanceConfig, PopupNotice, Content } from "../lib/types";
import type { ValidationIssue } from "../lib/validation";

let passed = 0;
let failed = 0;

function test(name: string, fn: () => void) {
  try {
    fn();
    passed++;
    console.log(`  ✓ ${name}`);
  } catch (err) {
    failed++;
    console.error(`  ✗ ${name}`);
    console.error(`    ${err instanceof Error ? err.message : String(err)}`);
  }
}

/* ------------------------------------------------------------------ */
/* Popup frequency logic                                               */
/* ------------------------------------------------------------------ */

function makeNotice(overrides: Partial<PopupNotice> = {}): PopupNotice {
  return {
    id: "test-notice",
    enabled: true,
    type: "announcement",
    priority: 1,
    startAt: null,
    endAt: null,
    displayFrequency: "once",
    intervalHours: undefined,
    maxShowCount: null,
    showOn: ["all"],
    excludeRoutes: [],
    dismissible: true,
    delaySeconds: 0,
    autoCloseSeconds: null,
    title: { bn: "শিরোনাম", en: "Title" },
    message: { bn: "বার্তা", en: "Message" },
    image: null,
    button: null,
    ...overrides,
  };
}

const NOW = 1_800_000_000_000;
const HOUR = 3600_000;
const DAY = 24 * HOUR;

console.log("\nPopup frequency rules:");

test("once: shows first time, never again", () => {
  const n = makeNotice({ displayFrequency: "once" });
  assert.equal(shouldShowPopup(n, emptyPopupState(), NOW), true);
  const afterShow = { ...emptyPopupState(), shownCount: 1, lastShownAt: NOW };
  assert.equal(shouldShowPopup(n, afterShow, NOW + 10 * DAY), false);
});

test("once: never re-shows after dismissal", () => {
  const n = makeNotice({ displayFrequency: "once" });
  const dismissed = { ...emptyPopupState(), lastDismissedAt: NOW };
  assert.equal(shouldShowPopup(n, dismissed, NOW + 365 * DAY), false);
});

test("session: re-shows in a new session unless maxShowCount reached", () => {
  const n = makeNotice({ displayFrequency: "session" });
  assert.equal(shouldShowPopup(n, emptyPopupState(), NOW), true);
  const shownThisSession = { ...emptyPopupState(), sessionShown: true, shownCount: 1, lastShownAt: NOW };
  assert.equal(shouldShowPopup(n, shownThisSession, NOW + HOUR), false);
  const newSession = { ...shownThisSession, sessionShown: false, sessionDismissed: false };
  assert.equal(shouldShowPopup(n, newSession, NOW + 2 * HOUR), true);
});

test("session: dismissal blocks for rest of session + 24h", () => {
  const n = makeNotice({ displayFrequency: "session" });
  const dismissed = { ...emptyPopupState(), sessionDismissed: true, lastDismissedAt: NOW, shownCount: 1 };
  assert.equal(shouldShowPopup(n, dismissed, NOW + 2 * HOUR), false);
  const later = { ...dismissed, sessionDismissed: false };
  assert.equal(shouldShowPopup(n, later, NOW + 25 * HOUR), true);
});

test("every-visit: re-shows next session even if dismissed before", () => {
  const n = makeNotice({ displayFrequency: "every-visit" });
  const dismissedLastSession = {
    ...emptyPopupState(),
    shownCount: 3,
    lastShownAt: NOW - DAY,
    lastDismissedAt: NOW - DAY,
    sessionShown: false,
    sessionDismissed: false,
  };
  assert.equal(shouldShowPopup(n, dismissedLastSession, NOW), true);
});

test("daily: blocks within 24h of last show, allows after", () => {
  const n = makeNotice({ displayFrequency: "daily" });
  const shown = { ...emptyPopupState(), shownCount: 1, lastShownAt: NOW };
  assert.equal(shouldShowPopup(n, shown, NOW + 23 * HOUR), false);
  assert.equal(shouldShowPopup(n, shown, NOW + 25 * HOUR), true);
});

test("interval: respects intervalHours", () => {
  const n = makeNotice({ displayFrequency: "interval", intervalHours: 6 });
  const shown = { ...emptyPopupState(), shownCount: 1, lastShownAt: NOW };
  assert.equal(shouldShowPopup(n, shown, NOW + 5 * HOUR), false);
  assert.equal(shouldShowPopup(n, shown, NOW + 7 * HOUR), true);
});

test("maxShowCount caps total shows per browser", () => {
  const n = makeNotice({ displayFrequency: "every-visit", maxShowCount: 3 });
  const capped = { ...emptyPopupState(), shownCount: 3 };
  assert.equal(shouldShowPopup(n, capped, NOW), false);
  const underCap = { ...emptyPopupState(), shownCount: 2 };
  assert.equal(shouldShowPopup(n, underCap, NOW), true);
});

test("schedule: hidden before startAt and after endAt", () => {
  const n = makeNotice({
    displayFrequency: "every-visit",
    startAt: new Date(NOW + DAY).toISOString(),
    endAt: new Date(NOW + 7 * DAY).toISOString(),
  });
  assert.equal(isPopupWithinSchedule(n, NOW), false);
  assert.equal(isPopupWithinSchedule(n, NOW + 2 * DAY), true);
  assert.equal(isPopupWithinSchedule(n, NOW + 8 * DAY), false);
});

console.log("\nPopup route targeting:");

test("page aliases: about / categories / community match their routes", () => {
  const about = makeNotice({ showOn: ["about"] });
  assert.equal(popupMatchesPath(about, "/bn/about", "bn"), true);
  assert.equal(popupMatchesPath(about, "/en/about", "en"), true);
  assert.equal(popupMatchesPath(about, "/bn/categories", "bn"), false);

  const cats = makeNotice({ showOn: ["categories"] });
  assert.equal(popupMatchesPath(cats, "/bn/categories", "bn"), true);
  assert.equal(popupMatchesPath(cats, "/bn", "bn"), false);
});

test("home alias matches only the homepage", () => {
  const home = makeNotice({ showOn: ["home"] });
  assert.equal(popupMatchesPath(home, "/bn", "bn"), true);
  assert.equal(popupMatchesPath(home, "/bn/about", "bn"), false);
});

test("excludeRoutes: excluded routes never match even when showOn=all", () => {
  const n = makeNotice({ showOn: ["all"], excludeRoutes: ["/contact", "/privacy", "/terms"] });
  assert.equal(popupMatchesPath(n, "/bn", "bn"), true);
  assert.equal(popupMatchesPath(n, "/bn/about", "bn"), true);
  assert.equal(popupMatchesPath(n, "/bn/contact", "bn"), false);
  assert.equal(popupMatchesPath(n, "/en/privacy", "en"), false);
  assert.equal(popupMatchesPath(n, "/en/terms", "en"), false);
});

test("excludeRoutes supports language-prefixed prefixes", () => {
  const n = makeNotice({ showOn: ["all"], excludeRoutes: ["/en/about"] });
  assert.equal(popupMatchesPath(n, "/en/about", "en"), false);
  assert.equal(popupMatchesPath(n, "/bn/about", "bn"), true);
});

test("priority sorting: lower number first", () => {
  const sorted = sortPopups([
    makeNotice({ id: "b", priority: 10 }),
    makeNotice({ id: "a", priority: 1 }),
    makeNotice({ id: "c", priority: 5 }),
  ]);
  assert.deepEqual(sorted.map((n) => n.id), ["a", "c", "b"]);
});

/* ------------------------------------------------------------------ */
/* Content validation (Zod) & brand rules                              */
/* ------------------------------------------------------------------ */

console.log("\nContent validation & brand rules:");

const raw = JSON.parse(readFileSync(join(process.cwd(), "data", "kandology.json"), "utf8"));
const { content, issues } = validateContent(raw) as { content: Content | null; issues: ValidationIssue[] };

test("kandology.json validates with zero errors (Zod + post-checks)", () => {
  assert.ok(content, "content must be produced");
  const errors = issues.filter((i) => i.severity === "error");
  assert.deepEqual(errors, [], `validation errors: ${errors.map((e) => `${e.path}: ${e.message}`).join("; ")}`);
});

test("popup notices actually load (3 shipped, nulls tolerated)", () => {
  assert.equal(content!.popupNotices.items.length, 3, "all shipped popups must survive validation");
  assert.ok(content!.popupNotices.items.some((p) => p.id === "welcome-notice"));
  assert.ok(content!.popupNotices.items.some((p) => p.excludeRoutes && p.excludeRoutes.length > 0));
});

test("NO news structures exist anywhere in the content (scope restriction)", () => {
  const serialized = JSON.stringify(content).toLowerCase();
  for (const forbidden of ['"news', '"articles"', "breakingnews", "trendingnews", "/news", "rss"]) {
    assert.ok(!serialized.includes(forbidden), `forbidden news marker found: ${forbidden}`);
  }
});

test("all 11 brand pages + 2 policy pages exist with titles", () => {
  const expectedPages = ["about", "story", "purpose", "mission", "vision", "categories", "philosophy", "values", "community", "faq", "contact"];
  for (const key of expectedPages) {
    const page = content!.pages[key as keyof Content["pages"]];
    assert.ok(page, `missing page: ${key}`);
    assert.ok(pickText(page.title, "bn"), `page ${key} missing Bangla title`);
  }
  assert.ok(content!.policies.privacy.sections.length > 0);
  assert.ok(content!.policies.terms.sections.length > 0);
});

test("content categories: 9 shipped, 8 active, order respected, inactive hidden", () => {
  assert.equal(content!.categories.length, 9);
  const active = getActiveCategories(content!);
  assert.equal(active.length, 8);
  assert.equal(active.some((c) => c.id === "new-ideas"), false, "inactive category must be hidden");
  const orders = active.map((c) => c.order);
  assert.deepEqual(orders, [...orders].sort((a, b) => a - b));
});

test("invalid popup frequency is quarantined with a diagnostic", () => {
  const bad = {
    ...raw,
    popupNotices: {
      enabled: true,
      items: [{ id: "bad-freq", displayFrequency: "whenever-i-feel-like-it", title: { bn: "x" } }, ...raw.popupNotices.items],
    },
  };
  const result = validateContent(bad);
  assert.ok(result.content);
  const error = result.issues.find((i) => i.path.includes("bad-freq") || i.message.includes("bad-freq"));
  assert.ok(error, "expected a diagnostic for the malformed popup");
  assert.equal(result.content!.popupNotices.items.some((p) => p.id === "bad-freq"), false);
});

test("missing optional top-level sections fall back to defaults (no crash)", () => {
  const stripped = { site: raw.site, branding: raw.branding };
  const result = validateContent(stripped);
  assert.ok(result.content, "content should still build from site+branding alone");
  assert.equal(result.content!.maintenance.enabled, false);
  assert.deepEqual(result.content!.categories, []);
});

test("a structurally broken root fails safely with diagnostics", () => {
  const result = validateContent({ site: "not-an-object" });
  assert.equal(result.content, null);
  assert.ok(result.issues.length > 0);
});

test("unknown homepage section type is skipped with a warning", () => {
  const withBad = {
    ...raw,
    homepage: {
      sections: [{ id: "broken", type: "newsTicker", enabled: true }, ...raw.homepage.sections],
    },
  };
  const result = validateContent(withBad);
  assert.ok(result.content);
  assert.equal(result.content!.homepage.sections.some((s) => (s.type as string) === "newsTicker"), false);
  assert.ok(result.issues.some((i) => i.message.includes("newsTicker")));
});

test("faq items ship grouped categories and bilingual text", () => {
  const faq = content!.pages.faq as { items?: { id: string; category?: { bn?: string | null }; question: { bn?: string | null } }[] };
  assert.ok((faq.items ?? []).length >= 8);
  assert.ok((faq.items ?? []).every((i) => Boolean(i.question.bn)));
});

console.log("\nMaintenance rules:");

function makeMaintenance(overrides: Partial<MaintenanceConfig> = {}): MaintenanceConfig {
  return {
    enabled: true,
    mode: "full",
    showToVisitors: true,
    allowSearchEngines: false,
    startAt: null,
    endAt: null,
    title: {},
    message: {},
    logo: "",
    coverImage: "",
    showCountdown: false,
    estimatedEndTime: null,
    showSocialLinks: true,
    showContact: true,
    ...overrides,
  };
}

test("maintenance disabled → not active", () => {
  assert.equal(isMaintenanceActive(makeMaintenance({ enabled: false }), new Date(NOW)), false);
});

test("maintenance window: activates after startAt, ends after endAt", () => {
  const m = makeMaintenance({
    startAt: new Date(NOW + DAY).toISOString(),
    endAt: new Date(NOW + 7 * DAY).toISOString(),
  });
  assert.equal(isMaintenanceActive(m, new Date(NOW)), false);
  assert.equal(isMaintenanceActive(m, new Date(NOW + 2 * DAY)), true);
  assert.equal(isMaintenanceActive(m, new Date(NOW + 8 * DAY)), false);
});

test("full mode blocks every route; limited mode keeps home/contact/legal reachable", () => {
  const full = makeMaintenance({ mode: "full" });
  assert.equal(maintenanceBlocksPath(full, "/bn"), true);
  assert.equal(maintenanceBlocksPath(full, "/bn/about"), true);
  const limited = makeMaintenance({ mode: "limited" });
  assert.equal(maintenanceBlocksPath(limited, "/bn"), false);
  assert.equal(maintenanceBlocksPath(limited, "/bn/contact"), false);
  assert.equal(maintenanceBlocksPath(limited, "/en/privacy"), false);
  assert.equal(maintenanceBlocksPath(limited, "/bn/about"), true);
});

console.log("\nBilingual fallbacks:");

test("pickText falls back to the other language", () => {
  assert.equal(pickText({ bn: "বাংলা", en: null }, "bn"), "বাংলা");
  assert.equal(pickText({ bn: null, en: "English" }, "bn"), "English");
  assert.equal(pickText(null, "bn"), "");
});

test("ui strings merged with fallback so no key is missing", () => {
  const bn = getUiStrings(content!, "bn");
  assert.equal(bn.readMore, "আরও পড়ুন");
  const en = getUiStrings(content!, "en");
  assert.equal(en.readMore, "Read more");
  assert.ok(en.switchTheme && bn.switchTheme, "theme toggle labels must exist");
});

/* ------------------------------------------------------------------
 * JSON-driven Light/Dark mode control (theme.modeControl)
 * ------------------------------------------------------------------ */
console.log("\n— Theme mode control —");

test("missing config → safe defaults (system-aware, toggle on)", () => {
  const r = resolveThemeControl(undefined);
  assert.equal(r.forcedTheme, undefined);
  assert.equal(r.defaultTheme, "system");
  assert.equal(r.enableSystem, true);
  assert.equal(r.showToggle, true);
});

test("enabled:false → default mode forced, toggle hidden", () => {
  const r = resolveThemeControl({ enabled: false, defaultMode: "dark" });
  assert.equal(r.forcedTheme, "dark");
  assert.equal(r.defaultTheme, "dark");
  assert.equal(r.enableSystem, false);
  assert.equal(r.showToggle, false);
});

test("single available mode → forced, no unnecessary toggle", () => {
  const r = resolveThemeControl({ availableModes: ["light"], defaultMode: "dark" });
  assert.equal(r.forcedTheme, "light");
  assert.equal(r.showToggle, false);
});

test("empty availableModes → falls back to defaultMode", () => {
  const r = resolveThemeControl({ availableModes: [], defaultMode: "dark" });
  assert.equal(r.forcedTheme, "dark");
  assert.equal(r.showToggle, false);
});

test("showToggle:false hides toggle but keeps both modes + system", () => {
  const r = resolveThemeControl({ showToggle: false });
  assert.equal(r.showToggle, false);
  assert.equal(r.forcedTheme, undefined);
  assert.equal(r.defaultTheme, "system");
});

test("allowUserPreference:false → default forced, system ignored", () => {
  const r = resolveThemeControl({ allowUserPreference: false, defaultMode: "dark", respectSystemPreference: true });
  assert.equal(r.forcedTheme, "dark");
  assert.equal(r.enableSystem, false);
  assert.equal(r.showToggle, false);
});

test("respectSystemPreference:false → fixed default, both modes, toggle on", () => {
  const r = resolveThemeControl({ respectSystemPreference: false, defaultMode: "light" });
  assert.equal(r.forcedTheme, undefined);
  assert.equal(r.defaultTheme, "light");
  assert.equal(r.enableSystem, false);
  assert.equal(r.showToggle, true);
});

test("contradictory/invalid mode values are sanitised", () => {
  const r = resolveThemeControl({
    defaultMode: "bogus" as unknown as "light",
    availableModes: ["dark", "bogus", "light"] as never,
    respectSystemPreference: false,
  });
  assert.equal(r.defaultTheme, "light"); // bogus defaultMode → light fallback
  assert.equal(r.enableSystem, false);
  const r2 = resolveThemeControl({ availableModes: ["dark", "bogus"] as never });
  assert.equal(r2.forcedTheme, "dark"); // only one valid mode remains
  assert.equal(r2.showToggle, false);
});

test("shipped kandology.json parses with theme defaults intact", () => {
  const raw = JSON.parse(readFileSync(join(process.cwd(), "data/kandology.json"), "utf-8"));
  const mc = raw.theme?.modeControl;
  assert.equal(mc.enabled, true);
  assert.ok(["light", "dark"].includes(mc.defaultMode));
  const r = resolveThemeControl(mc);
  assert.equal(r.showToggle, true);
});

console.log(`\nResults: ${passed} passed, ${failed} failed`);
process.exit(failed > 0 ? 1 : 0);
