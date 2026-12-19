# JSON_CONTENT_GUIDE.md — কেন্দ্রীয় JSON কনটেন্ট গাইড

Everything visible on the website is edited in **one file**: `data/kandology.json`.
Open it in any editor, change values, run `npm run validate`, commit and push. Hostinger deploys — the site updates. You never edit React/TypeScript code for content.

**Golden rules**

1. Keep the JSON valid — after every edit run `npm run validate` (Zod-based). If the JSON breaks, the server keeps serving the last good copy and logs the problem (the site never goes blank).
2. All text is bilingual: `{ "bn": "বাংলা লেখা", "en": "English text" }`. Bangla is the default. If one language is missing, the site falls back to the other — but always fill both.
3. Dates are ISO 8601 with the Dhaka offset: `"2026-12-15T10:00:00+06:00"`.
4. Icons are Bootstrap Icons classes: `"bi bi-cpu"`.
5. Internal links start with `/` and are language-relative: `"/about"`, `"/categories"` — the site adds `/bn` or `/en` automatically. External links use full `https://…` URLs.
6. Unknown/extra keys are ignored safely; one malformed popup or category is quarantined with a diagnostic instead of breaking the site.

---

## 1. Site, branding and languages

```json
"site": {
  "name": "KANDOLOGY",
  "nameBn": "কাণ্ডোলজি",
  "url": "https://kandology.mdmubarok.com",
  "tagline": { "bn": "দুনিয়ার যত কাণ্ড, সব একখানে!", "en": "The world's happenings, all in one place!" },
  "defaultLanguage": "bn",
  "languages": ["bn", "en"],
  "contactEmail": "hello@kandology.mdmubarok.com"
},
"branding": {
  "logo": "https://…/Kandology_Logo.png",
  "logoAlt": { "bn": "কাণ্ডোলজি লোগো", "en": "KANDOLOGY logo" },
  "coverImages": ["https://…/Cover_Photo_1.jpg", "https://…/Cover_Photo_2.jpg"],
  "colors": { "primaryYellow": "#F5B82E", "deepNavy": "#101D35", … }
}
```

- `site.url` is the fallback for canonical URLs; `NEXT_PUBLIC_SITE_URL` (env) overrides it.
- If the logo image ever fails to load, the site automatically shows a typographic fallback (`nameBn`) instead of a broken image.
- Brand colors are also design tokens in `app/globals.css` (see CUSTOMIZATION_GUIDE).

## 2. Navigation

`navigation.main` is an ordered list. An item with `href` is a link; an item with `children` becomes a dropdown.

```json
{ "id": "nav-contact", "label": { "bn": "যোগাযোগ", "en": "Contact" }, "href": "/contact" },
{ "id": "nav-identity", "label": { "bn": "মূলনীতি", "en": "Identity" }, "children": [
    { "id": "nav-mission", "label": {…}, "href": "/mission" } ] }
```

## 3. Homepage sections

`homepage.sections` is an ordered list; `"enabled": false` hides a section without deleting it. Section `type` values:

| type | renders |
| --- | --- |
| `hero` | full-screen cinematic hero (logo, animated headline, taglines, 2 CTAs, cover image) |
| `intro` | centered brand introduction |
| `whatIs` | "What is KANDOLOGY?" text + image block |
| `storyPreview` | first N chapters of the story timeline (`limit`) |
| `purposeVision` | two link-cards (Purpose, Vision) |
| `missionHighlights` | mission feature grid + optional closing text |
| `coverage` | active content-theme cards |
| `why` / `philosophy` | principle grids |
| `values` | values grid |
| `community` | highlighted community card |
| `social` | social link chips |
| `faqPreview` | first N FAQ items in an accordion (`limit`) |
| `finalCta` | closing call-to-action band |

Common fields: `title`, `subtitle`, `body` (bilingual), `image`, `cta` (`{ "label": {…}, "href": "/news" }`), `ctaSecondary` (hero only), `items` (grids; items may carry `href` to become link cards), `limit`.

## 4. Brand pages

`pages` holds the 11 landing pages: `about`, `story`, `purpose`, `mission`, `vision`, `categories`, `philosophy`, `values`, `community`, `faq`, `contact`. Each page has `title`, `subtitle`, `description` (SEO) and `sections`. Section types: `hero`, `richText` (uses `paragraphs`), `features` (items, optional `href`), `imageText`, `values`, `quote`, `steps`, **`timeline`** (uses `timelineItems` with editable `label` — e.g. "অধ্যায় ০১" — deliberately not dates), `categories` (renders the active content themes), `faq` (renders `pages.faq.items` grouped by their `category` label), `contact` (details + form), `social`, `cta`.

## 5. Content categories (themes — NOT articles)

`categories` introduces what KANDOLOGY covers. **This is brand information, not a publishing system** — there are no article/news structures anywhere in the project.

```json
{
  "id": "science-discovery",
  "name": { "bn": "বিজ্ঞান ও আবিষ্কার", "en": "Science & Discovery" },
  "description": { "bn": "…", "en": "…" },
  "icon": "bi bi-moon-stars",
  "color": "#4C8DFF",
  "image": null,
  "order": 2,
  "active": true
}
```

- `active: false` hides a theme without deleting it (the shipped `new-ideas` theme demonstrates this).
- `image` is optional; cards show the colored icon when absent.

## 6. FAQ

`pages.faq` holds `items`: `{ "id", "category": { "bn": "সাধারণ", "en": "General" }, "question": {…}, "answer": {…} }`. The FAQ page groups items under their bilingual `category` headings (order of first appearance). `homepage.sections` with `type: "faqPreview"` shows the first N items.

## 7. Legal pages

`policies.privacy` and `policies.terms`: `{ "title", "updated": "2026-12-15", "description", "sections": [{ "heading", "body" }] }`. Routes: `/[lang]/privacy` and `/[lang]/terms`. Do not claim data collection or services that are not actually implemented.

## 8. UI strings

`ui.bn` / `ui.en` hold interface labels (buttons, empty states, form messages, theme-toggle labels…). Both maps are merged at render time — a missing key falls back to the other language, so nothing is ever untranslated.

## 9. Footer, social, contact, SEO

- `footer`: `about`, `columns` (title + links), `copyright`, `note`. The `© 2026` year auto-updates at render time. The footer keeps its dark navy identity in both themes.
- `socialLinks`: `{ "id", "platform", "url", "icon" }` — header/footer/social sections and the maintenance page.
- `contact`: email, address, response time, Facebook page.
- `seo`: default title/description, `titleTemplate` (`"%s | KANDOLOGY"`), `keywords`, `ogImage`, `organization` (JSON-LD), `twitterHandle`.

> **Placeholders to replace before launch:** social URLs, contact email — clearly marked, no invented facts are shipped.

## 10. Popup notices & maintenance

See [NOTICE_MANAGEMENT.md](NOTICE_MANAGEMENT.md) and [MAINTENANCE_MODE.md](MAINTENANCE_MODE.md) — both are edited in the same central JSON.

## 11. Light/Dark Mode control (theme.modeControl)

`data/kandology.json` এর শীর্ষ-স্তরের `theme` ব্লক থেকে সম্পূর্ণ লাইট/ডার্ক ব্যবস্থা নিয়ন্ত্রিত হয়। মানগুলো সার্ভার-সাইডে Zod দিয়ে ভ্যালিডেট হয়; ভুল বা অনুপস্থিত মানে নিরাপদ ডিফল্ট প্রয়োগ হয় (উদা: `availableModes: []` → `defaultMode` প্রযোজ্য হয়)।

```json
"theme": {
  "modeControl": {
    "enabled": true,
    "defaultMode": "light",
    "availableModes": ["light", "dark"],
    "showToggle": true,
    "allowUserPreference": true,
    "respectSystemPreference": true
  }
}
```

| Field | Effect |
| --- | --- |
| `enabled` | `false` হলে থিম ব্যবস্থা বন্ধ — সাইট সবসময় `defaultMode` দেখায়, টগল লুকায় |
| `defaultMode` | যেখানে কোনো পছন্দ নেই সেখানে এই মোড (`"light"` বা `"dark"`) প্রযোজ্য হয় |
| `availableModes` | কোন কোন মোড দেওয়া আছে; **একটি মাত্র মোড থাকলে টগল দেখানো হয় না** ও সেটি forced হয় |
| `showToggle` | `false` হলে হেডারের থিম টগল বাটন লুকায় (মোড দুটিই থাকে) |
| `allowUserPreference` | `false` হলে ব্যবহারকারী থিম বদলাতে পারে না — `defaultMode` forced হয়, localStorage উপেক্ষিত |
| `respectSystemPreference` | `true` হলে প্রথম ভিজিটে ডিভাইসের সিস্টেম থিম অনুসরণ হয় (তখন `defaultMode` শুধু fallback) |

**ব্যবহারকারীর পছন্দ:** `allowUserPreference: true` থাকলে ব্যবহারকারীর নির্বাচন **localStorage**-এ (`key: "theme"`) সংরক্ষিত হয় — পেজ বদলালে/রিফ্রেশেও থাকে, এবং next-themes এর blocking script ফলে লোডের সময় ভুল থিমের ফ্ল্যাশ (FOUC) হয় না। SSR/hydration নিরাপদ।

উদাহরণ কম্বিনেশন:
- শুধু ডার্ক সাইট: `availableModes: ["dark"]` (বা `enabled: false` + `defaultMode: "dark"`)
- টগল লুকিয়ে fixed লাইট: `showToggle: false` + `respectSystemPreference: false` + `defaultMode: "light"`
- ব্যবহারকারী বদলাতে পারবে না: `allowUserPreference: false`

## 12. Caching behaviour

Content is loaded at request time with an mtime-based cache:

- Deploying new JSON (or editing it directly on the server) takes effect on the **next request** — no rebuild of React code needed.
- If the new JSON is broken, the **last good copy keeps serving** and the problem is logged server-side (`npm run validate` shows details).
- Content lives **outside `public/`** and is loaded server-side only; client components receive slim prop shapes so unpublished/private settings never enter the browser bundle.
