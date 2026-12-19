# MadrasahBD

Next.js (App Router, TypeScript) application — **Profess0rPay** গেটওয়ে সহ মাদ্রাসা ব্যবস্থাপনা প্ল্যাটফর্মের ভিত্তি।
এই অংশে (PART 3A) যোগ হয়েছে: **centralized Firebase configuration system** (Development ব্যবহার শুরু করার জন্য)
এবং **Production configuration handover** (customer-এর নিজস্ব Firebase project বসানোর ব্যবস্থা)।

## দ্রুত শুরু (Development)

```bash
npm install
npm run dev          # http://localhost:3000
```

Configuration আসে `.env.development` থেকে (Development project: `madrasahbd`)।
ধাপে ধাপে বাংলা নির্দেশনা: **[docs/FIREBASE_SETUP.md](docs/FIREBASE_SETUP.md)**

## প্রধান ফাইল/পেজ

| পাথ | কাজ |
| --- | --- |
| `src/lib/firebase/config.ts` | **একমাত্র authoritative source** — env থেকে configuration পড়ে, ভুল/অনুপস্থিত হলে স্পষ্ট error |
| `src/lib/firebase/client.ts` | Client SDK singleton init (Firestore/Storage কখনো initialize হয় না; Analytics শুধু flag থাকলে) |
| `src/lib/firebase/admin.ts` | Admin SDK (server-only) — service-account env বা JSON ফাইল থেকে |
| `src/lib/firebase/database.ts` | RTDB/Auth connection probe ও ভুল configuration শনাক্তকরণ |
| `src/lib/firebase/auth.ts` | Admin লগইন ও প্রথম admin রেজিস্ট্রেশন প্রবাহ |
| `/firebase-status` | ব্রাউজার থেকে সংযোগ পরীক্ষা (কোন project-এ লাগছে তা দেখায়) |
| `/admin/register` | প্রথম admin রেজিস্ট্রেশন (Admin Setup Token লাগে) |
| `/admin/login`, `/admin/dashboard` | Admin লগইন ও ড্যাশবোর্ড |
| `/api/health` | Status JSON — কোন project, RTDB/Auth reachable, Admin SDK সেট কি না |
| `/api/admin/bootstrap` | প্রথম admin রেজিস্ট্রেশনের server-side gate (token যাচাই) |
| `/api/admin/session` | Backend authorization (Admin SDK ID-token verification) |
| `/api/firebase/test` | Backend Admin SDK দিয়ে RTDB write/read/delete পরীক্ষা |
| `scripts/verify-firebase.mjs` | **১২টি বাধ্যতামূলক verification test** (PART 3A.7) |

## Verification চালান

```bash
npm run verify:firebase           # সব পরীক্ষা + লাইভ integration পরীক্ষা
npm run verify:firebase:report    # docs/VERIFICATION_REPORT.md তৈরি করে
```

## Production সেটআপ (Customer)

Customer নিজস্ব Firebase project ব্যবহার করবে — Development project (`madrasahbd`)
production-এ কখনো fallback হয় না। দেখুন: **[docs/PRODUCTION_CONFIGURATION.md](docs/PRODUCTION_CONFIGURATION.md)**,
টেমপ্লেট: `.env.production.example`, `config/firebase.config.example.ts`।

## নিরাপত্তা নীতি (সংক্ষেপ)

- Web API key = public client configuration; প্রকৃত নিরাপত্তা = Firebase Authentication + RTDB Security Rules + backend authorization।
- Firestore ও Firebase Storage কখনো initialize হয় না। Analytics শুধু স্পষ্ট চালু করলে।
- Admin SDK private key, GitHub PAT, Profess0rPay API Key, Webhook Signing Secret — কখনো frontend/repo/ZIP/RTDB-তে নয়।
- Production-এ configuration না থাকলে অ্যাপ চালু হয় না, স্পষ্ট error দেখায়।

## পরীক্ষিত SDK

Profess0rPay Node.js/PHP SDK (v2.0.0) — `integrations/profess0rpay/`। Node client-এর server-only wrapper:
`src/lib/profess0rpay.ts`। Payment flow পরবর্তী অংশে (PART 4) আসবে।
