# MAINTENANCE_MODE.md — রক্ষণাবেক্ষণ মোড গাইড

Maintenance mode is switched from `maintenance` in `data/kandology.json` — and it is **enforced on the server** by Next.js Node.js middleware (`middleware.ts`), not by hiding content with CSS.

When enabled (`"mode": "full"`), **every public route** — homepage, `/bn` & `/en`, About, Story, Purpose, Mission, Vision, Categories, Philosophy, Values, Community, FAQ, Contact, Privacy, Terms — is answered by the server with:

- HTTP **503 Service Unavailable** + a full branded maintenance page (logo, bilingual title/message, optional countdown, social links, contact),
- `X-Robots-Tag: noindex, nofollow`,
- `Retry-After` header, `Cache-Control: no-store`,
- `robots.txt` automatically switches to `Disallow: /` (unless `allowSearchEngines` is `true`).

Only `/api/health`, `robots.txt`, static assets and the bypass endpoint stay reachable.

---

## 1. The switch

```json
"maintenance": {
  "enabled": true,
  "mode": "full",
  "showToVisitors": true,
  "allowSearchEngines": false,
  "startAt": null,
  "endAt": null,
  "title":   { "bn": "আমরা সাময়িকভাবে রক্ষণাবেক্ষণে আছি", "en": "We'll Be Back Soon!" },
  "message": { "bn": "কাণ্ডোলজি আরও সুন্দর করতে কাজ চলছে…", "en": "We're working on the website…" },
  "logo": "https://cdn.jsdelivr.net/…/Kandology_Logo.png",
  "coverImage": "https://cdn.jsdelivr.net/…/Kandology_Cover_Photo_1.jpg",
  "showCountdown": true,
  "estimatedEndTime": "2026-12-16T02:00:00+06:00",
  "showSocialLinks": true,
  "showContact": true
}
```

**Scheduled window:** set `startAt`/`endAt` — the mode auto-activates after `startAt` and auto-deactivates after `endAt`. Set `enabled: true` in advance.

**Limited mode:** `"mode": "limited"` blocks content pages but keeps the **homepage, contact and legal pages** (`/contact`, `/privacy`, `/terms`) reachable — useful when visitors still need a way to reach the owner.

**Search engines:** `allowSearchEngines: false` (default) → `Disallow: /` + noindex everywhere. `true` → robots.txt keeps crawling rules, 503 responses still carry noindex.

**`showToVisitors: false`:** quiet mode — the site stays browsable, but every response carries `X-Robots-Tag: noindex` (hide from search without a full outage).

## 2. Owner bypass (authorized access only)

Visitors can never bypass. The owner uses a server-side secret:

**Setup (once):** in the Hostinger panel / `.env`:

```
MAINTENANCE_BYPASS_SECRET=<node -e "console.log(require('crypto').randomBytes(32).toString('hex'))">
```

If the variable is empty, the bypass endpoint is **disabled entirely** (501).

**Open a bypass window (12 h):**

```
GET https://kandology.mdmubarok.com/api/maintenance/bypass?secret=<YOUR_SECRET>
```

→ sets an HttpOnly, Secure, SameSite=Lax cookie holding an HMAC token (the secret itself is never stored or sent again), then redirects to the homepage. Or call APIs with the header `x-maintenance-secret: <YOUR_SECRET>`.

**Close the bypass:** `DELETE /api/maintenance/bypass` (clears the cookie) or let it expire after 12 h. Wrong secrets get HTTP 401 with timing-safe comparison. The secret lives only in environment variables — never in JSON, never in client code.

## 3. Design preview

When maintenance is **off**, visit `/bn/maintenance` or `/en/maintenance` to preview the exact maintenance screen (labelled "Preview mode"). It is always `noindex`.

## 4. Behaviour verified during development

Executed checks in the sandbox, without any rebuild/restart:

- limited mode → `/bn/about`, `/bn/story` → 503 while `/bn`, `/bn/privacy`, `/bn/terms` → 200;
- full mode → homepage and all brand pages → 503 with `X-Robots-Tag: noindex` and the branded maintenance page;
- `robots.txt` served `Disallow: /`; `/api/health` stayed reachable;
- bypass: wrong secret 401; correct secret via header 200; bypass endpoint 307 + signed cookie; cookie → 200 on all routes;
- disabled again → normal 200 responses.
