# PROJECT_ARCHITECTURE.md — সোর্স আর্কিটেকচার

```
kandology/
├── middleware.ts                  ← SERVER-SIDE route control: maintenance 503 enforcement
│                                    (full/limited), owner bypass check, "/" language-preference
│                                    redirect, unprefixed-path redirect
├── server.js                      ← Hostinger-friendly custom server (PORT env)
├── data/
│   └── kandology.json             ← THE single source of truth (outside public/, server-only)
├── app/
│   ├── [lang]/                    ← bilingual segment (bn default, en)
│   │   ├── layout.tsx             ← root layout: fonts (self-hosted), ThemeProvider, header,
│   │   │                            footer, popup manager, page-level maintenance guard,
│   │   │                            slim client props
│   │   ├── page.tsx               ← homepage (14 JSON-driven sections + Organization/WebSite JSON-LD)
│   │   ├── about | story | purpose | mission | vision | categories | philosophy |
│   │   │   values | community | faq | contact          ← brand pages (lib/brand-pages factory)
│   │   ├── privacy | terms        ← legal pages (lib/policy-pages factory)
│   │   ├── maintenance/page.tsx   ← design preview + fallback screen (noindex)
│   │   └── not-found.tsx          ← bilingual 404
│   ├── api/
│   │   ├── health/route.ts        ← monitoring endpoint (exempt from maintenance)
│   │   ├── maintenance/bypass/…   ← owner bypass: secret → HttpOnly HMAC cookie
│   │   └── contact/route.ts       ← validation + honeypot + rate limit + honest 501
│   ├── sitemap.ts                 ← 28 URLs (14 pages × 2 languages), hreflang alternates
│   ├── robots.ts                  ← maintenance-aware (Disallow: / when active)
│   ├── icon.png                   ← official logo as favicon
│   ├── globals.css                ← Tailwind + brand tokens (dark :root, light .light)
│   └── fonts/                     ← self-hosted Noto Serif Bengali + Inter (variable TTF)
├── components/
│   ├── ui/                        ← official shadcn/ui sources (15 components)
│   ├── layout/                    ← site-header (nav, language + theme switchers, mobile sheet),
│   │                                site-footer (fixed dark identity), language-switcher,
│   │                                alternate-url-context, slim-content.ts
│   ├── brand/                     ← home-hero (Motion), homepage-sections, landing-sections
│   │                                (incl. timeline, category grid, grouped FAQ)
│   ├── theme/                     ← theme-provider (next-themes), theme-toggle
│   ├── notices/                   ← popup-notice-manager (frequency/targeting/caps)
│   ├── maintenance/               ← maintenance-screen, countdown-timer
│   ├── animations/                ← reveal (Motion, reduced-motion aware)
│   └── shared/                    ← section-heading, contact-form (honeypot), brand-logo (fallback)
├── lib/
│   ├── types.ts                   ← full central content model (NO news/article types)
│   ├── schema.ts                  ← Zod schema for data/kandology.json
│   ├── validation.ts              ← Zod-backed validation + per-item quarantine + diagnostics
│   ├── content.ts                 ← request-time JSON loader, mtime cache, last-good fallback
│   ├── categories.ts              ← active theme helpers
│   ├── notices.ts                 ← popup decision logic (pure, unit-tested) + storage helpers
│   ├── maintenance.ts             ← activation windows, full/limited modes, HMAC bypass
│   ├── maintenance-html.ts        ← self-contained 503 page served by middleware
│   ├── seo.tsx / seo-url.ts       ← metadata builder, hreflang, JSON-LD generators
│   ├── brand-pages.tsx            ← shared factory for the 11 brand pages
│   ├── policy-pages.tsx           ← shared factory for privacy/terms
│   ├── localization.ts            ← bilingual pick/fallback, Dhaka dates, ui strings
│   └── utils.ts                   ← cn, dates, text helpers, XML escaping
├── docs/                          ← JSON_CONTENT_GUIDE, NOTICE_MANAGEMENT, MAINTENANCE_MODE,
│                                    CUSTOMIZATION_GUIDE, HOSTINGER_GUIDE, DEPLOYMENT_GUIDE,
│                                    PROJECT_ARCHITECTURE, TESTING_REPORT
├── scripts/validate-content.ts    ← npm run validate (CLI diagnostics)
├── tests/run-all.ts               ← npm test (29 tests)
└── package.json · tsconfig.json · next.config.ts · tailwind.config.ts · components.json
```

## Key architecture decisions

1. **Request-time content, never hardcoded.** Every page reads `getContent()` (mtime-cached, last-good fallback). Content edits require no code changes.
2. **Middleware is the real maintenance switch.** Node.js runtime middleware reads the JSON and returns 503 for all public routes; a layout-level guard is defense in depth.
3. **Zod validation with quarantine.** Structural root mistakes fail safely (last-good copy + precise CLI diagnostics); malformed popups/categories are dropped individually with warnings.
4. **Client components get slim props.** Header/footer/popup receive pre-shaped objects — no private or extraneous content is serialised into HTML.
5. **Theme via next-themes (class strategy).** `:root` = dark brand tokens; `.light` overrides. Blocking script prevents theme flash; system preference respected first, then persisted choice.
6. **Scope discipline.** No news/article structures exist in types, schema, JSON, routes or components — asserted by a dedicated test (`NO news structures exist anywhere`).
