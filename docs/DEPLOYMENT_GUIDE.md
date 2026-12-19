# DEPLOYMENT_GUIDE.md — বিল্ড ও ডিপ্লয় নির্দেশিকা

## 1. Local development

```bash
npm install
cp .env.example .env.local      # fill values
npm run dev                     # http://localhost:3000
```

## 2. Pre-deploy checks (all executed during development — see TESTING_REPORT)

```bash
npx tsc --noEmit    # TypeScript
npm run lint        # ESLint (0 errors, 0 warnings)
npm test            # 29 automated tests
npm run validate    # Zod content validation
npm run build       # production build
```

## 3. Production start

```bash
npm run build
npm start           # next start — honours PORT
# or
node server.js      # Hostinger-friendly custom server (PORT, HOSTNAME)
```

## 4. Memory-safe deployment (small plans)

If `next build` is killed on the server:

```bash
# locally
npm ci && npm run build
# upload everything EXCEPT node_modules, .env, .git via SFTP/rsync
rsync -av --exclude node_modules --exclude .env --exclude .git . user@host:~/app-path/
# on the server
npm ci --omit=dev && npm start
```

## 5. Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | recommended | canonical URLs, OG images, sitemap, share links |
| `MAINTENANCE_BYPASS_SECRET` | recommended | owner maintenance bypass (empty = bypass endpoint disabled) |
| `CONTACT_WEBHOOK_URL` | optional | contact form delivery; empty = form honestly reports "not configured" |

Never commit `.env` files. The bypass secret must never live in JSON, public files or client code.

## 6. Redeployment workflow

```
edit data/kandology.json
→ npm run validate && npm test
→ git commit -m "content: update" && git push
→ Hostinger pulls & rebuilds → restart → live
```

Runtime content loading means: if you edit `data/kandology.json` **directly on the server**, the change applies on the next request without a restart. Changes pushed to GitHub go live after the deployment completes.

## 7. Rollback

`git revert` the content commit and redeploy — or restore the previous `data/kandology.json` directly on the server for an instant content rollback.

## 8. Post-deploy checklist

- [ ] `/api/health` returns `ok: true`
- [ ] `/bn` renders (logo, hero animation, footer)
- [ ] `/en` renders with Inter typography
- [ ] Theme toggle persists after reload
- [ ] Language switch remembers preference (`/` redirects to the saved language)
- [ ] Maintenance tested once (enable → 503 → bypass → disable)
- [ ] Sitemap `https://kandology.mdmubarok.com/sitemap.xml` lists all 28 URLs
- [ ] Contact form shows the honest "not configured" state (until a webhook is set)
