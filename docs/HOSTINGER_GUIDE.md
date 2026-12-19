# HOSTINGER_GUIDE.md — Hostinger হোস্টিং সামঞ্জস্য ও ডিপ্লয় নির্দেশিকা

Target: **https://kandology.mdmubarok.com** on Hostinger Node.js Web Hosting.

## 1. Compatibility findings (verified during development)

The project was chosen so that **every feature it uses runs on Hostinger's Node.js hosting model** (single Node process, filesystem access, env vars, no root, no Docker):

| Requirement | Finding | Architecture response |
| --- | --- | --- |
| Node.js version | Panel supports Node 22 LTS (project needs ≥ 20.9; verified on Node 24 in the sandbox) | engines field set to `>=20.9.0` |
| Next.js SSR/App Router | `next start` / custom `server.js` both work on a Node app | App Router used throughout |
| Middleware | Next 15.5 Node.js middleware (`runtime: "nodejs"`) runs in-process — **verified in production build + runtime tests** (503 responses served by middleware) | maintenance enforcement uses it |
| Filesystem access | App can read its own files at runtime | `data/kandology.json` read at request time with mtime cache |
| API routes | Supported | `/api/health`, `/api/contact`, `/api/maintenance/bypass` |
| Environment variables | Panel-provided env vars / `.env` file supported | 3 documented variables |
| Build memory | Shared plans can be RAM-limited for `next build` | documented fallback: build locally, deploy the built output (DEPLOYMENT_GUIDE §4) |
| Image optimization | Works in-process via bundled `sharp` | `next/image` used for all brand imagery |
| Cron / long processes | Not needed | none used |

**Do not assume every plan feature** — if your specific plan lacks SSH, use the panel's Git integration or upload the built output via File Manager (both documented).

## 2. Create the application (hPanel)

1. *Websites* → your domain → **Node.js** → *Create application*
2. Application root: e.g. `domains/kandology.mdmubarok.com/app`
3. Node.js version: **22.x**
4. Application URL: `kandology.mdmubarok.com`, SSL: **Let's Encrypt**, force HTTPS
5. Startup command: `npm start` **or** startup file `node server.js` (both included)

## 3. Environment variables

```
NEXT_PUBLIC_SITE_URL=https://kandology.mdmubarok.com
MAINTENANCE_BYPASS_SECRET=<random 64-char hex>
CONTACT_WEBHOOK_URL=
```

## 4. First deployment

```bash
# SSH from the application root (hPanel → SSH access)
npm ci
npm run build
npm start        # or restart the app from hPanel
```

## 5. Domain & SSL

- Point `kandology.mdmubarok.com` at the Node.js application (hPanel does the proxying; the app honours the panel's `PORT`).
- Enable Let's Encrypt and force HTTPS.

## 6. Verify after deploy

- `GET /api/health` → `{ "ok": true, … }` (stays reachable even during maintenance)
- Homepage `/bn` renders with the official logo and animations
- Language switcher, theme toggle, popup (first visit), FAQ accordion all work
- Enable maintenance once during low traffic: JSON switch → 503 everywhere → bypass → disable (see MAINTENANCE_MODE.md)

## 7. Troubleshooting

| Symptom | Fix |
| --- | --- |
| App exits at start | Check `PORT` is provided by the panel (both `npm start` and `server.js` honour it); check env vars |
| Build killed (OOM) | Build locally and upload the built output (DEPLOYMENT_GUIDE §4) |
| Content not updating | Ensure `data/kandology.json` is at the application root; run `npm run validate`; check app logs for `[kandology]` warnings |
| 503 everywhere | `maintenance.enabled` is `true` — flip it or use the owner bypass |
| Contact form shows "not configured" | Expected without `CONTACT_WEBHOOK_URL` — the form is honest about it |

## 8. Content update workflow

```
edit data/kandology.json → npm run validate → git commit → git push
→ Hostinger pulls & rebuilds → site updated
```

JSON changes go live **after a successful deployment** unless you edit the file directly on the server (the runtime loader applies it on the next request). No automatic live-editing mechanism is implemented or promised.
