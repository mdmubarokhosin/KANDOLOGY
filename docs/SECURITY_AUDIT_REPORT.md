# SECURITY_AUDIT_REPORT.md — KANDOLOGY

**Audit date:** 2026-12-16 · **Environment:** Node.js v24.23.0, npm 11.21.3, linux x64
**Scope:** complete dependency audit + application security review of the KANDOLOGY Next.js repository (Hostinger Node.js hosting target).
**Outcome:** all 4 locally reproducible vulnerabilities fixed → `npm audit` reports **0 vulnerabilities**. Application-level audit found no exploitable code issues; two hardening improvements were applied.

---

## 1. Reproduced findings (before fixes)

`npm audit` reproduced **exactly** the build-log report: **4 vulnerabilities (3 high, 1 critical)**.

| # | Package | Installed | Severity | Advisories | Type | Introduced by | Fixed by |
|---|---------|-----------|----------|-----------|------|---------------|----------|
| 1 | `next` | 15.5.4 | **Critical (+high/moderate/low set, 38 published advisories)** | Incl. GHSA-9qr9-h5gf-34mp (RCE, React flight protocol), GHSA-2xp9-vwfh-vxw4 (unauth. RCE, image optimizer AVIF), GHSA-2464-fhr4-w9xw (unauth. RCE, image optimizer SVG), GHSA-p293-qw3h-jr36 (unauth. RCE, Windows hosts), GHSA-492v-c6pp-mqqv / GHSA-267c-6grr-h53f / GHSA-36qx-fr4f-26g5 (middleware/proxy bypass), multiple DoS (Server Components / Server Actions / Cache Components), SSRF (rewrites GHSA-p9j2-gv94-2wf4, WebSocket GHSA-c4j6-fc7j-m34r), cache-poisoning & request-smuggling set | Direct | `package.json` pin `"next": "15.5.4"` | `next@15.5.31` (latest 15.x patched release, same minor — no major jump) |
| 2 | `postcss` (vendored inside `next` at `node_modules/next/node_modules/postcss`) | ≤8.5.22 | **High** | GHSA-r28c-9q8g-f849 (path traversal → arbitrary `.map` disclosure), GHSA-6g55-p6wh-862q (arbitrary file read via `sourceMappingURL`), GHSA-fxqj-rqcc-2cmp (incomplete-fix follow-up), GHSA-qx2v-qp2m-jg93 (XSS via unescaped `</style>`) | Transitive | bundled dependency of next@15.x | root postcss resolution `8.5.35` via npm override reference `"postcss": "$postcss"` (no Next 15.x vendors the patched 8.5.x; patched vendoring appears only in Next 16.5.2) |
| 3 | `sharp` | 0.34.5 | **High** | GHSA-f88m-g3jw-g9cj (inherited libvips CVE-2026-33327, CVE-2026-33328, CVE-2026-35590, CVE-2026-35591), GHSA-rgj7-g3m4-5g8c (libheif), GHSA-wq5f-xc86-pv6w (librsvg CVE-2026-96889) | Direct | `"sharp": "^0.34.3"` (used by next/image optimizer) | `sharp@0.35.6` |
| 4 | `zod` | 3.25.76 | **High** | GHSA-mrhx-c7xc-m3w5 (memory exhaustion validating oversized constrained collections) | Direct | `"zod": "^3.25.76"` (no patched v3 release exists) | `zod@4.6.7` (major → migration section in changelog) |

**Why #1 matters here specifically:** the site is **self-hosted** (Hostinger) with the built-in image optimizer active (`/_next/image`, `remotePatterns: cdn.jsdelivr.net`) — exactly the configuration the two image-optimizer RCE advisories target. This was the highest-priority fix.

## 2. Hostinger hPanel "54 vulnerabilities" — discrepancy analysis

- The **build log figure (4 = 3 high + 1 critical)** is fully reproduced by `npm audit` — see table above.
- hPanel's scanner counts **individual CVE IDs / advisory entries**, not `npm audit` results. The `next` block alone contains 38 published advisories, several of which bundle multiple CVEs (e.g. the sharp-linked libvips advisory lists 4 CVEs). Counting that way yields a number in the same range as 54.
- hPanel may additionally scan a **stale `node_modules` from an earlier deployment** (installed before the lockfile was refreshed) or other components of the hosting account unrelated to this repository.
- **Conclusion:** nothing in the application tree is hidden; every locally verifiable vulnerability is fixed. After redeploying with the updated `package-lock.json` and re-running the hPanel scan, the application-attributable count should drop to zero. hPanel's own OS/hosting-layer findings (if any) are outside this repository's control.

## 3. Application security audit (code review results)

Checked against: XSS, injection (SQL/command), path traversal, file uploads, insecure endpoints, auth/authz gaps, exposed secrets, env handling, open redirects, CSRF, SSRF, `eval`/dynamic execution, error handling, log hygiene, security headers, cookie flags, CORS.

| Area | Result |
|------|--------|
| `dangerouslySetInnerHTML` / `eval` / `new Function` / `child_process` | **None** anywhere in app code |
| `middleware.ts` (maintenance 503 + language routing) | Server-side block, noindex headers, `Cache-Control: no-store`; redirects derive from fixed prefixes — **no open redirect**; bypass only via signed HttpOnly cookie or header secret |
| `app/api/maintenance/bypass/route.ts` | Secret compared via SHA-256 digests + `crypto.timingSafeEqual` (timing-safe, length-safe); cookie `HttpOnly`/`SameSite=Lax`/`Secure` in production; endpoint disabled (501) without configured secret |
| `app/api/contact/route.ts` | Per-IP in-memory rate limit (5/h), honeypot, length caps on all fields, email regex validation; webhook URL is **env-configured only** (not user-supplied → no user-driven SSRF); errors logged without credentials. **Hardened in this audit:** webhook must now be `https://` (live-tested, rejects `http://` with 500) |
| Security headers (`next.config.ts`) | `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: SAMEORIGIN`, `Permissions-Policy`, `poweredByHeader: false`. **Hardened:** added `Strict-Transport-Security: max-age=31536000; includeSubDomains` |
| Secrets | `.gitignore` excludes `.env`, `.env.local`; `.env.example` contains **placeholders only** (empty `MAINTENANCE_BYPASS_SECRET`, empty `CONTACT_WEBHOOK_URL`); no credentials committed; bypass secret never enters JSON/client bundle |
| Cookies | Theme preference in `localStorage` (client-side); language preference cookie `kdl_lang` read-only server-side; bypass cookie fully flagged (above) |
| CSP | Deliberately not added: `next-themes` requires an inline blocking script (no-flash theme init); a strict CSP would break it or force `unsafe-inline` (no net gain). Revisit when moving to nonce-based CSP |
| CORS | No custom CORS surface; APIs are same-origin by default |
| Input → output | JSON-driven content is rendered as React text nodes (auto-escaped); no raw HTML injection path |

## 4. Applied fixes (summary)

1. `next` 15.5.4 → **15.5.31** and `eslint-config-next` → **15.5.31** (pinned, exact) — closes the critical RCE set and all 38 next advisories within the same major.minor.
2. `sharp` ^0.34.3 → **^0.35.6** — clears libvips/libheif/librsvg advisories; runtime image optimization re-verified (valid PNG output).
3. `zod` ^3.25.76 → **^4.6.7** — clears memory-exhaustion advisory; code migrated (see changelog); full test suite passes.
4. npm override `"postcss": "$postcss"` — forces next's vendored postcss to the root resolution (8.5.35, patched). Justified: no Next 15.x release vendors patched postcss; it is an in-line patch-bump of the same library, not a warning suppressor. Build + runtime verified.
5. `postcss` (direct devDep) updated within range to 8.5.35.
6. Hardening: HSTS header; HTTPS-only contact webhook (documented in `.env.example`).

## 5. Remaining risks & recommended next actions

| Item | Status | Reason | Affects production? | Mitigation / next action |
|------|--------|--------|--------------------|--------------------------|
| ESLint 9.39.5 | Kept (deliberate) | v9 line reached EOL 2026-08-06; ESLint 10.17.0 is current, but `eslint-config-next@15.5.x` declares peers `^7 \|\| ^8 \|| ^9` only — ESLint 10 cannot be used without the Next 16 migration or replacing the shared config | No (dev-only tool; production build unaffected) | Plan the Next 16 + ESLint 10 + React 19.3 upgrade as a dedicated maintenance window |
| Next 16.5.2 / React 19.3.1 / TS 7 / Tailwind 4 majors | Not taken (deliberate) | Audit-clean on current stable versions; major upgrades carry breaking changes contrary to this audit's preservation mandate | No | Same future maintenance window |
| In-memory contact rate limiter | Known limitation | Single-instance Node host (Hostinger) — counts reset on restart and are per-process | Low (honeypot + validation also active) | Move to a persistent store if the app ever scales to multiple instances |
| hPanel host-level findings | Outside repo scope | Scanner may include OS/hosting-layer items | See hosting panel | Redeploy with new lockfile, re-scan; address host-layer findings in hPanel |
