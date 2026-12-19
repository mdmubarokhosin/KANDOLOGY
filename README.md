# KANDOLOGY — কাণ্ডোলজি

**দুনিয়ার যত কাণ্ড, সব একখানে!** · The world's happenings, all in one place.

A premium, animated, multi-page **brand identity & landing website** for KANDOLOGY — built with Next.js App Router, TypeScript, official shadcn/ui, Tailwind CSS, Motion for React, Bootstrap Icons and self-hosted Noto Serif Bengali / Inter fonts.

> **Scope note:** This is deliberately **not** a news portal, blog or article platform. There are no news listings, article pages, RSS feeds or news APIs anywhere in the codebase. Content Categories introduce the brand's content *themes* only.

Everything editable lives in **one central file**: `data/kandology.json` (kept outside `public/` and loaded server-side). You never touch React/TypeScript code to edit pages, categories, popups or maintenance mode.

## Quick start

```bash
npm install          # Node.js 20/22 LTS
npm run dev          # develop at http://localhost:3000
npm run validate     # Zod-validate data/kandology.json before committing
npm test             # 29 automated tests (popup rules, validation, maintenance, i18n)
npm run build        # production build
npm start            # serve the build (or: node server.js — Hostinger friendly)
```

## What's inside

| Area | Details |
| --- | --- |
| **Pages** | Home (14 animated sections), About, Our Story (timeline), Our Purpose, Mission, Vision, What We Cover (content themes), Philosophy, Values, Community, FAQ (grouped accordion), Contact, Privacy Policy, Terms & Conditions — all bilingual (`/bn` default, `/en`) |
| **Themes** | Light & Dark via `next-themes`, **fully controlled from `data/kandology.json` (`theme.modeControl`)** — default mode, available modes, toggle visibility, user-preference and system-detection switches; persisted choice, no flash on load |
| **Popups** | JSON-controlled notice system: frequency (`once`/`session`/`every-visit`/`daily`/`interval`), `maxShowCount`, route targeting + **`excludeRoutes`**, schedule windows, priority — one popup at a time, dismissal memory in browser storage only |
| **Maintenance** | Server-enforced by Node.js middleware: HTTP **503** + branded page on every public route, `noindex` headers, `Disallow: /` robots, scheduled windows (`startAt`/`endAt`), limited mode (contact/legal stay reachable), owner bypass via env secret |
| **Validation** | Zod schema validation server-side; malformed popups/categories are quarantined with diagnostics; broken JSON → last known good copy keeps serving |
| **Contact** | Honest form: server-side validation, honeypot + per-IP rate limit, 501 + direct email fallback when no backend is configured — never fakes success |
| **Polish** | Branded bilingual 404 + error pages, route-level loading UI, scroll-to-top button, breadcrumbs + JSON-LD on every page, FAQPage structured data, apple touch icon |
| **SEO** | Per-page metadata, canonical + hreflang, OG/Twitter cards, JSON-LD (Organization, WebSite, FAQPage, BreadcrumbList), sitemap, robots.txt, noindex for maintenance/404 |
| **Security** | JSON outside `public/`, slim client props (no private content in bundles), timing-safe secret comparison, security headers |
| **i18n** | Language switcher preserves the current page, remembers preference (cookie), correct `lang`/hreflang, Bangla body font per language |

## Brand pages

`/bn` (default) and `/en`:

`/` · `/about` · `/story` · `/purpose` · `/mission` · `/vision` · `/categories` · `/philosophy` · `/values` · `/community` · `/faq` · `/contact` · `/privacy` · `/terms`

## Environment variables

Copy `.env.example` → `.env.local` (dev) or configure in the Hostinger panel:

```
NEXT_PUBLIC_SITE_URL=https://kandology.mdmubarok.com   # canonical URLs, OG, sitemap
MAINTENANCE_BYPASS_SECRET=<long random string>          # owner maintenance bypass
CONTACT_WEBHOOK_URL=                                    # optional contact delivery
```

## Documentation

| Document | Contents |
| --- | --- |
| [docs/JSON_CONTENT_GUIDE.md](docs/JSON_CONTENT_GUIDE.md) | Every editable section of `data/kandology.json` |
| [docs/NOTICE_MANAGEMENT.md](docs/NOTICE_MANAGEMENT.md) | Popup configuration (frequency, targeting, exclusions) |
| [docs/MAINTENANCE_MODE.md](docs/MAINTENANCE_MODE.md) | Maintenance switch, windows, limited mode, owner bypass |
| [docs/CUSTOMIZATION_GUIDE.md](docs/CUSTOMIZATION_GUIDE.md) | Colors, fonts, themes, animations, categories |
| [docs/HOSTINGER_GUIDE.md](docs/HOSTINGER_GUIDE.md) | Hosting compatibility findings + deployment steps |
| [docs/HOSTINGER_DEPLOYMENT_GUIDE.md](docs/HOSTINGER_DEPLOYMENT_GUIDE.md) | **Combined** hosting + deployment guide (requirements, env vars, commands, troubleshooting) |
| [docs/DEPLOYMENT_GUIDE.md](docs/DEPLOYMENT_GUIDE.md) | Build, start commands, env vars, redeploy workflow |
| [docs/PROJECT_ARCHITECTURE.md](docs/PROJECT_ARCHITECTURE.md) | Source structure and design decisions |
| [docs/TESTING_REPORT.md](docs/TESTING_REPORT.md) | Executed tests and results |

## Content workflow

1. Edit `data/kandology.json`
2. `npm run validate` (and `npm test`)
3. Commit → push to GitHub → Hostinger builds & deploys
4. Changes go live after a successful deployment (JSON edits made directly on the server apply on the next request thanks to the runtime loader)

**Placeholders to replace before launch** (clearly editable, no fake claims shipped): the social media URLs, the contact email, and the story chapter labels — all in `data/kandology.json`.
