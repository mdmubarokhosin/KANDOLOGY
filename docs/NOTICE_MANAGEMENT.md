# NOTICE_MANAGEMENT.md — পপআপ নোটিশ পরিচালনার গাইড

Popup notices are fully controlled from `popupNotices` in `data/kandology.json`.
Only **display preferences** live in the visitor's browser storage — the content always comes from the JSON.

---

## 1. Full schema

```json
"popupNotices": {
  "enabled": true,
  "items": [
    {
      "id": "welcome-notice",
      "enabled": true,
      "type": "announcement",
      "priority": 1,
      "startAt": null,
      "endAt": null,
      "displayFrequency": "once",
      "intervalHours": null,
      "maxShowCount": null,
      "showOn": ["all"],
      "excludeRoutes": [],
      "dismissible": true,
      "delaySeconds": 2.5,
      "autoCloseSeconds": null,
      "title":   { "bn": "কাণ্ডোলজিতে স্বাগতম!", "en": "Welcome to KANDOLOGY!" },
      "message": { "bn": "দুনিয়ার যত কাণ্ড, সব একখানে!", "en": "The world's happenings, all in one place!" },
      "image":   "https://…/Kandology_Logo.png",
      "button":  { "enabled": true, "label": { "bn": "আরও জানুন", "en": "Learn More" }, "url": "/bn/about" }
    }
  ]
}
```

| Field | Meaning |
| --- | --- |
| `enabled` (global + per item) | master switch / per-notice switch — disabled items never render |
| `type` | `announcement` (yellow), `important` (red), `promotional` (star), `maintenance` (red tools) — styling + icon |
| `priority` | lower number wins. Only ONE popup shows at a time; the first eligible notice by priority is picked |
| `startAt` / `endAt` | ISO dates — outside the window the notice is skipped (both server & client check) |
| `displayFrequency` | see the table below |
| `intervalHours` | required for `interval` frequency (default 24) |
| `maxShowCount` | hard cap on total shows per browser (e.g. `10` → after 10 shows it never appears again) |
| `showOn` | route targeting: `"all"`, `"home"`, page aliases (`about`, `story`, `purpose`, `mission`, `vision`, `categories`, `philosophy`, `values`, `community`, `faq`, `contact`, `privacy`, `terms`), or path prefixes like `["/en/categories"]` |
| `excludeRoutes` | same vocabulary — routes where the popup must **never** appear, even if `showOn` matches |
| `dismissible` | `false` removes the close button, ESC and outside-click (visitor must use the button — use sparingly) |
| `delaySeconds` | wait before opening (2–4s recommended; never interrupt instantly) |
| `autoCloseSeconds` | optional auto-dismiss after N seconds (counts as a dismissal) |
| `image` | optional small image (e.g. the logo) |
| `button` | optional CTA; internal URLs are language-prefixed automatically |

## 2. Display frequencies — the anti-annoyance rules

| `displayFrequency` | Shows again | After dismissal | After `maxShowCount` |
| --- | --- | --- | --- |
| `once` | never (per browser) | never | capped anyway |
| `session` | next browser session | rest of session **+ 24 h** | capped |
| `every-visit` | every new session | rest of the current session only | capped |
| `daily` | ≥ 24 h after the last show | 24 h | capped |
| `interval` | ≥ `intervalHours` after the last show | `intervalHours` | capped |

Implementation notes:

- `once` / `daily` / `interval` / `maxShowCount` / `lastDismissedAt` use `localStorage` (`kdl:popup:<id>`).
- `session` / `every-visit` session gates use `sessionStorage` (cleared when every tab is closed).
- A popup shown once on a page never re-opens on navigation within the same visit.
- All decisions are unit-tested in `tests/run-all.ts` (`npm test`) — the exact table above is asserted.

## 3. Recipes

**Welcome popup (first visit only):**

```json
{ "id": "welcome-notice", "displayFrequency": "once", "showOn": ["all"], "priority": 1, "delaySeconds": 2.5 }
```

**Daily promo everywhere EXCEPT legal/contact pages, capped at 10 shows:**

```json
{ "id": "explore-notice", "displayFrequency": "daily", "maxShowCount": 10,
  "showOn": ["all"], "excludeRoutes": ["/contact", "/privacy", "/terms"],
  "autoCloseSeconds": 20 }
```

**Scheduled campaign (shows only during the window):**

```json
{ "id": "eid-greeting", "startAt": "2027-03-20T00:00:00+06:00",
  "endAt": "2027-03-25T23:59:59+06:00", "displayFrequency": "session" }
```

**English-only notice:**

```json
{ "id": "en-only", "showOn": ["/en"], "displayFrequency": "session" }
```

## 4. Do / Don't

- **Do** give every notice a `delaySeconds` ≥ 2 and prefer `dismissible: true`.
- **Do** use `priority` so only the most important notice appears when several would match.
- **Don't** stack many `every-visit` popups — `session`/`daily` is usually right.
- **Don't** put secrets in popup content — it ships to every visitor.
- The expired example in the shipped JSON (`event-expired-example`, `endAt` in the past) demonstrates that expired notices never render — delete or repurpose it freely.
