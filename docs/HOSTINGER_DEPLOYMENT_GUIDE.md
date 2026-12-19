# HOSTINGER_DEPLOYMENT_GUIDE.md — হোস্টিং ও ডিপ্লয় একত্রিত নির্দেশিকা

Target: **https://kandology.mdmubarok.com** on Hostinger Node.js Web Hosting.
(This guide merges hosting compatibility + deployment steps; DEPLOYMENT_GUIDE.md and HOSTINGER_GUIDE.md cover the same material in shorter form.)

## 1. Hosting requirements & compatibility findings

| Requirement | Finding (verified in development) | How the project satisfies it |
| --- | --- | --- |
| Node.js ≥ 20.9 | Panel offers Node 22 LTS (verified dev on Node 24) | `engines: >=20.9.0` in package.json |
| Next.js SSR / App Router | `next start` and custom `server.js` both work on a Node app | App Router throughout, `server.js` included |
| Middleware (Node runtime) | Next 15.5 Node.js middleware runs in-process — 503 enforcement verified live | maintenance mode enforced here |
| Runtime file access | App reads its own files at request time | `data/kandology.json` mtime-cached loader |
| API routes | Supported | `/api/health`, `/api/contact`, `/api/maintenance/bypass` |
| Environment variables | Panel env vars / `.env` supported | 3 documented variables (below) |
| Build memory | Shared plans can be RAM-limited | fallback: build locally, upload built output (§5) |
| Image optimization | Bundled `sharp`, works in-process | `next/image` for all brand imagery |
| Long processes / cron | Not needed | none used |

**Do not assume every plan supports every feature** — if the plan lacks SSH, use hPanel's Git deployment or upload the built output via File Manager.

## 2. Create the application (hPanel)

1. *Websites* → your domain → **Node.js** → *Create application*
2. Application root: `domains/kandology.mdmubarok.com/app`
3. Node.js version: **22.x**
4. Application URL: `kandology.mdmubarok.com`, SSL: Let's Encrypt, force HTTPS
5. Startup: command `npm start` or startup file `node server.js` (both included; both honour the panel-provided `PORT`)

## 3. Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | recommended | canonical URLs, OG images, sitemap, share links |
| `MAINTENANCE_BYPASS_SECRET` | recommended | owner maintenance bypass (empty = bypass endpoint disabled) |
| `CONTACT_WEBHOOK_URL` | optional | contact delivery; empty = form honestly reports "not configured" |

Generate the secret: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.
Never commit `.env` files; secrets live only in the panel/server.

## 4. First deployment (with SSH)

```bash
cd ~/domains/kandology.mdmubarok.com/app   # upload source here
npm ci
npm run build
npm start                                   # or restart from hPanel
```

Build command: `npm run build` · Start command: `npm start` (or `node server.js`).

## 5. Memory-safe deployment (small plans)

```bash
# locally
npm ci && npm run build
rsync -av --exclude node_modules --exclude .env --exclude .git . user@host:~/…/app/
# on the server
npm ci --omit=dev && npm start
```

## 6. Domain configuration

Point `kandology.mdmubarok.com` at the Node application (hPanel proxies; the app honours `PORT`), enable SSL, force HTTPS. Set `NEXT_PUBLIC_SITE_URL` to the final domain so canonical/OG/sitemap URLs are correct.

## 7. Redeployment / content update workflow

```
edit data/kandology.json
→ npm run validate && npm test
→ git commit && git push
→ Hostinger pulls & rebuilds → restart → live
```

JSON changes go live **after a successful deployment**. Edits made directly to `data/kandology.json` on the server apply on the next request (runtime loader) — no rebuild needed for pure content changes.

## 8. Troubleshooting

| Symptom | Cause / Fix |
| --- | --- |
| App exits at start | `PORT` not provided by panel; env vars missing; check app logs |
| Build killed (OOM) | build locally and upload built output (§5) |
| Content not updating | JSON at app root? run `npm run validate`; check logs for `[kandology]` warnings |
| 503 everywhere | `maintenance.enabled` is true — flip it or use the owner bypass (MAINTENANCE_MODE.md) |
| Contact form says "not configured" | expected without `CONTACT_WEBHOOK_URL` — honest by design |
| Wrong canonical/OG URLs | set `NEXT_PUBLIC_SITE_URL` |

## 9. Post-deploy checklist

- [ ] `GET /api/health` → `{"ok":true,…}` (works even during maintenance)
- [ ] `/bn` renders with logo + animations; `/en` renders with Inter
- [ ] Theme toggle persists; language switch remembers preference
- [ ] Popup shows once on first visit and never again after dismissal
- [ ] Maintenance tested once: enable → 503 → bypass → disable
- [ ] `https://kandology.mdmubarok.com/sitemap.xml` lists all 28 URLs
- [ ] Contact form shows the honest "not configured" state (until webhook set)
