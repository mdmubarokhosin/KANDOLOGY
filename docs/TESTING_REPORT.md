# TESTING_REPORT.md — পরীক্ষা রিপোর্ট

All results below were **actually executed** during development (sandbox: Node 24, Next 15.5.4, production build + `next start`). The final full audit pass (responsive sweep 320→1920, functional audit, cleanup) ran on the **final production build**.

## 0. Full audit pass (final build)

| Check | Result |
| --- | --- |
| Responsive sweep: **10 widths (320/360/375/390/430/768/1024/1280/1440/1920) × 7 pages** — horizontal overflow + protruding-element detection | ✅ **70/70 clean, 0 issues** |
| Visual spot checks (screenshots): mobile menu 375px (grouped nav, scroll-lock, theme+lang row), contact form LIGHT theme, tablet 768 hero, 1920 desktop values+footer | ✅ professional rendering |
| Footer layout bug found & fixed: 5 columns in a 4-col grid wrapped "Legal" under the brand column at 1920px → grid now includes `xl:grid-cols-[1.4fr_1fr_1fr_1fr_1fr]`, verified single row at 1280/1920, stacked at 360 | ✅ fixed |
| Custom 404 bug found & fixed: unknown routes (`/bn/xxx`) never entered the `[lang]` tree and rendered Next's default 404 → added root `app/not-found.tsx` (bilingual, status 404 kept) | ✅ fixed |
| Console errors | ✅ none captured |
| Dead code removed: `ui/command.tsx` + `ui/carousel.tsx` (referenced uninstalled packages), `ui/pagination.tsx`, `ui/tooltip.tsx` (+ `@radix-ui/react-tooltip` dependency), `truncate`/`slugifyHeading` utils, `heroLink`, unused alternate-URL registry | ✅ removed |

## 0.5 UI refinement round (breadcrumbs, card centering, JSON theme control)

| Check | Result |
| --- | --- |
| Theme JSON combos (live-tested): shipped / fixed-dark / showToggle:false / single-mode / allowUserPreference:false / enabled:false / empty availableModes | ✅ **7/7 behave per spec** (forced modes, hidden toggles, fallbacks) |
| Theme persistence (localStorage `theme`) across pages, language switch and refresh | ✅ verified; no hydration errors, no console errors |
| Toggle visibility rules (hidden when disabled / single mode / preference off) | ✅ verified live |
| Breadcrumbs: branded chip redesign, Bootstrap-Icon separators, current-page chip, truncation + wrap, both languages, light & dark | ✅ screenshots verified (desktop + 375px) |
| Card content centering (15 patches: features, values, steps, timeline boxes, categories, story preview, purposeVision, missionHighlights, coverage, why/philosophy, contact info) | ✅ centered; **non-card sections (richText, header, footer, breadcrumbs, forms) retain original alignment** |
| New overflow found & fixed: 320px contact — long email forced min-content overflow → rows now wrap (`flex-wrap`, `min-w-0`) + `break-all` on email | ✅ fixed |
| Responsive sweep re-run after all changes | ✅ **70/70 clean (320→1920, 7 pages)** |
| Theme resolver unit tests added (9 cases incl. invalid/contradictory values) | ✅ suite: **38 passed, 0 failed** |
| tsc / eslint / production build / runtime battery / popup once-rule | ✅ all clean (35 routes) |

## 1. Technical checks

| Check | Command | Result |
| --- | --- | --- |
| TypeScript | `npx tsc --noEmit` | ✅ 0 errors |
| ESLint | `npx eslint .` | ✅ 0 errors, 0 warnings |
| Production build | `npm run build` | ✅ 34 routes compiled |
| JSON validation | `npm run validate` | ✅ 0 errors — 11 pages, 2 policies, 9 themes (8 active), 3 popups, 14 homepage sections, 8 FAQ items |
| Unit/integration tests | `npm test` | ✅ **29 passed, 0 failed** |

## 2. Automated test suite (`npm test`)

**Popup frequency rules (9)** — once never re-shows; session re-shows next session unless capped; every-visit re-shows despite dismissal; daily 24h window; interval hours; maxShowCount cap; schedule windows.

**Popup route targeting (5)** — page aliases (`about`, `categories`…) match their routes; `home` matches only the homepage; **`excludeRoutes`** blocks contact/privacy/terms even with `showOn: ["all"]`; language-prefixed exclusions; priority sorting.

**Content validation (8)** — Zod parse of the shipped JSON yields 0 errors; **a dedicated test asserts NO news structures exist anywhere** (scope restriction); 11 pages + 2 policies present with bilingual titles; 9 themes with 8 active, order respected, inactive hidden; malformed popup frequency quarantined with a diagnostic; missing optional sections fall back to defaults without crashing; broken root fails safely; unknown homepage section types skipped with warnings; FAQ items bilingual.

**Maintenance rules (3)** — disabled → inactive; scheduled window activates/ends correctly; full mode blocks every route while limited mode keeps home/contact/legal reachable.

**Bilingual fallbacks (2)** — `pickText` cross-language fallback; merged UI strings (incl. theme-toggle labels).

**Regression caught & fixed during development:** a `null` `intervalHours` in the shipped JSON failed the Zod schema and silently emptied the popup list — the new test "popup notices actually load (3 shipped, nulls tolerated)" now guards against it.

## 3. Runtime verification (production server, `next start`)

| Check | Result |
| --- | --- |
| All 14 brand pages, both languages (`/bn`, `/en`) | ✅ 28 × HTTP 200 |
| News routes removed (`/bn/news`, `/bn/rss.xml`, old article URLs) | ✅ HTTP 404 |
| Root redirect `/` → default language | ✅ 307 → `/bn` |
| Language preference cookie (`kdl_lang=en`) | ✅ 307 → `/en` |
| Unprefixed path redirect | ✅ 307 → `/bn/categories` |
| Sitemap | ✅ 28 URLs, 0 news/RSS entries, hreflang alternates |
| Custom 404 page | ✅ bilingual (root + `[lang]` boundaries), status 404, branded links |
| Back/forward navigation, page refresh | ✅ verified in headless browser |
| Custom error page (`app/error.tsx` + `app/[lang]/error.tsx`) | ✅ compiled; bilingual retry/home actions |
| Route-level loading UI (`app/[lang]/loading.tsx`) | ✅ compiled; branded spinner, reduced-motion safe |
| Scroll-to-top button | ✅ appears after one viewport of scrolling (opacity verified), hidden at top, reduced-motion aware |
| Breadcrumbs + BreadcrumbList JSON-LD on all brand & policy pages | ✅ rendered + parsed in raw HTML |
| FAQPage JSON-LD (8 questions) | ✅ parsed in raw HTML |
| Apple touch icon (`/apple-icon.png`) | ✅ 200 |
| Mobile menu: Escape close, body scroll-lock, closes on link click, closes on trusted outside click | ✅ all verified live |
| Contact form field validation | ✅ 3 field errors on empty submit (`aria-invalid` + focused feedback), per-field email rule, honest 501 state with direct email |
| robots.txt | ✅ allow rules + sitemap link (Disallow: / when maintenance) |
| `/api/health` | ✅ 200 |
| Contact form (no backend) | ✅ 501 `configured:false` + honest UI state |
| Contact validation | ✅ 400 on missing/invalid fields |
| Contact honeypot | ✅ bot payload silently accepted, never forwarded |
| Contact rate limit | ✅ 429 on the 6th submission within an hour |
| Maintenance (limited) | ✅ `/bn/about`, `/bn/story` → 503; `/bn`, `/bn/privacy`, `/bn/terms` → 200 |
| Maintenance (full) | ✅ every route → 503 + `X-Robots-Tag: noindex` + branded page |
| Maintenance restore | ✅ back to 200 after JSON revert |

## 4. Browser checks (headless Chromium)

| Check | Result |
| --- | --- |
| Dark homepage: logo, animated gradient headline, hero CTAs, glowing accents | ✅ screenshot verified |
| Light homepage (system preference respected): warm palette, readable amber display text, moon/sun toggle icons swap | ✅ screenshot verified |
| Theme persistence: `localStorage.theme=dark` → reload → `dark` class on `<html>` | ✅ `DARK_OK` |
| Story timeline: chapter labels (no invented dates), icon nodes, vertical line | ✅ screenshot verified |
| What We Cover: 8 active theme cards, inactive theme hidden, bilingual names | ✅ screenshot verified |
| Welcome popup: shown after delay, official logo, close button | ✅ screenshot verified |
| Popup `once` rule: reload → not shown again, `localStorage` shows `shownCount:1` | ✅ live-verified |
| Mobile 360px: stacked hero, compact header, **no horizontal overflow** (`scrollWidth ≤ 370`) | ✅ verified |

## 5. Not covered / honest limitations

- Lighthouse scores not captured in the sandbox (no throttled-network profiles guaranteed); performance is addressed structurally: server components by default, next/image, self-hosted fonts, slim client payloads, minimal client JS.
- Real email delivery untested (no credentials provided) — the form honestly reports its unconfigured state by design.
- Cross-browser testing limited to headless Chromium; layout uses standard Tailwind/Radix primitives (broad compatibility expected).
