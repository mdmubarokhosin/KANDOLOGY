# Production Configuration Handover — MadrasahBD (ধাপে ধাপে সহজ বাংলা)

এই গাইড ব্যাখ্যা করে: Commercial Production release-এ কীভাবে **Customer-এর নিজস্ব Firebase project** ব্যবহার করা হবে, Development configuration কীভাবে সম্পূর্ণ সরিয়ে ফেলা হবে, এবং Hostinger-সহ যেকোনো platform-এ configuration কোথায় কীভাবে বসাতে হবে।

---

## ১. মূলনীতি (কেন ও কী)

- Development configuration (project: **madrasahbd**) শুধু এখনকার Development/প্রাথমিক hosting-এর জন্য। Production-এ এটি **একদম ব্যবহার হবে না**।
- কোডে কোনো Firebase project হার্ডকোড করা নেই — সব মান environment variables থেকে আসে। তাই Customer-এর project ব্যবহার করতে **শুধু env ফাইল/প্ল্যাটফর্ম settings বদলালেই হবে**, কোড ছোঁয়ার দরকার নেই।
- **Production-এ configuration না থাকলে অ্যাপ চালু হবে না** — এটি ইচ্ছাকৃত। Development project-এ সাইলেন্ট fallback সম্পূর্ণ নিষিদ্ধ (verification suite-এ T8a/T9b/T9c পরীক্ষায় প্রমাণিত)।
- প্রকৃত নিরাপত্তা আসে: Firebase Authentication + RTDB Security Rules + backend authorization (Admin SDK) — কোনো "লুকানো API key" থেকে নয়।

### কোন ফাইল কোথায় থাকবে

| ফাইল | Git-এ | Production ZIP-এ | উদ্দেশ্য |
| --- | --- | --- | --- |
| `.env.development` | ✗ (ignored) | **✗ থাকবে না** | Development project-এর মান |
| `.env.production` | ✗ (ignored) | ✗ (Customer নিজে বানাবেন) | **Customer-এর বাস্তব secrets** |
| `.env.example` | ✓ | ✓ | সব variable-এর নাম ও ব্যাখ্যা |
| `.env.production.example` | ✓ | ✓ | Production-এর নমুনা (placeholder) |
| `config/firebase.config.example.ts` | ✓ | ✓ | নমুনা/ম্যাপিং (import হয় না) |
| `database.rules.json` | ✓ | ✓ | Rules — Customer-এর Console-এ paste হবে |
| service-account JSON | ✗ | **✗ কখনোই না** | Customer-এর secure storage-এ |

---

## ২. Production-এ যা যা নতুন করতে হবে

1. **Customer-এর নিজস্ব Firebase project** খুলুন (Console → Add project)।
2. সেই project-এ: Web app register করুন → নতুন config মান (ধাপ ৩)।
3. **Authentication → Sign-in method → Email/Password** enable।
4. **Realtime Database** তৈরি (region asia-southeast1) → নতুন RTDB URL।
5. `database.rules.json` এর বিষয়বস্তু নতুন project-এর **Rules**-এ paste → Publish।
6. **Service account** private key তৈরি (Project settings → Service accounts) → Customer-এর secure storage।
7. নতুন, শক্তিশালী `ADMIN_SETUP_TOKEN` ও `SESSION_SECRET` তৈরি:
   ```bash
   openssl rand -hex 24    # ADMIN_SETUP_TOKEN
   openssl rand -hex 32    # SESSION_SECRET
   ```
8. Profess0rPay ব্যবহার হলে: Brand API Key + Webhook Signing Secret (server env-এই থাকবে)।

> 🔑 মনে রাখুন: Development project-এর **কোনো** মান (API key, appId, measurementId, setup token, session secret) Production-এ কপি করা যাবে না — সব মান Customer-এর project থেকে নতুন করে নিতে হবে।

---

## ৩. কোন ফাইল খুলবেন, কোন variable-এ কী বসবে

**ফাইল:** `.env.production` — প্রজেক্টের **root ফোল্ডারে**। শুরু করতে:

```bash
cp .env.production.example .env.production
```

তারপর প্রতিটি মান Customer-এর Firebase Console (Project settings → General → Your apps → SDK setup and configuration → Config) থেকে বসান:

| Variable | মান কোথায় পাবেন |
| --- | --- |
| `NEXT_PUBLIC_FIREBASE_API_KEY` | Web app config → `apiKey` |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | Web app config → `authDomain` |
| `NEXT_PUBLIC_FIREBASE_DATABASE_URL` | Realtime Database পেজের URL (অথবা config → `databaseURL`) |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | Web app config → `projectId` |
| `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` | Web app config → `messagingSenderId` |
| `NEXT_PUBLIC_FIREBASE_APP_ID` | Web app config → `appId` |
| `NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID` | ঐচ্ছিক; Analytics না চালালে খালি রাখুন |
| `NEXT_PUBLIC_FIREBASE_ANALYTICS_ENABLED` | `false` (ডিফল্ট) |
| `ADMIN_SETUP_TOKEN` | নতুন তৈরি করা শক্তিশালী token (openssl) |
| `SESSION_SECRET` | নতুন তৈরি করা secret (openssl) |
| `FIREBASE_ADMIN_PROJECT_ID` | Customer-এর project ID |
| `FIREBASE_ADMIN_CLIENT_EMAIL` | Service-account JSON → `client_email` |
| `FIREBASE_ADMIN_PRIVATE_KEY` | Service-account JSON → `private_key` (newline = `\n`, এক লাইনে) |
| `FIREBASE_ADMIN_DATABASE_URL` | ঐচ্ছিক — না দিলে `NEXT_PUBLIC_FIREBASE_DATABASE_URL` ব্যবহার হবে |
| `FIREBASE_SERVICE_ACCOUNT_PATH` | বিকল্প পদ্ধতি: JSON ফাইলের absolute path |
| `PROFESS0RPAY_BASE_URL` / `PROFESS0RPAY_API_KEY` / `PROFESS0RPAY_WEBHOOK_SIGNING_SECRET` | Profess0rPay gateway credentials (server-side only) |

**বিকল্প:** `.env.production` না লিখে deployment platform-এর **secure environment-variable settings**-এ একই নামের variables সেট করলেও হবে (Hostinger/cPanel/VPS দেখুন ধাপ ৫)। সিক্রেট-সমৃদ্ধ ফাইল সার্ভারে রাখার চেয়ে platform env settings প্রায়ই বেশি নিরাপদ।

---

## ৪. Production ZIP তৈরির নিয়ম (Development configuration সরিয়ে ফেলা)

ZIP বানানোর আগে এই তালিকা মিলিয়ে নিন — এগুলো ZIP-এ **থাকবে না**:

- [ ] `.env.development` (Development project-এর মান)
- [ ] `.env.production` (বাস্তব secret — Customer নিজে বসাবেন)
- [ ] `.env` / `.env.local` / যেকোনো `.env.*.local`
- [ ] যেকোনো service-account JSON (`*-firebase-adminsdk-*.json`)
- [ ] `node_modules/`, `.next/` (Customer নিজে build করবেন)

ZIP-এ **থাকবে**: সোর্স কোড, `.env.example`, `.env.development.example`, `.env.production.example`, `config/firebase.config.example.ts`, `database.rules.json`, `docs/`।

**ZIP করার আগে স্বয়ংক্রিয় পরীক্ষা (মালিকানা-নিরাপত্তা):**

```bash
npm run verify:firebase
```

- T9b: production bundle-এ Development project-এর কোনো মান আছে কি না — নিশ্চিত করে।
- T10: frontend/server bundle-এ private key বা secret আছে কি না স্ক্যান করে।
- T11: fresh installation-এ Customer-এর নিজস্ব configuration বসিয়ে connection পরীক্ষা।

ম্যানুয়াল দ্বিতীয় চেক (ZIP তৈরির আগে):

```bash
grep -rn "madrasahbd" src/ ; grep -rn "AIza" src/
# দুটির কোনো ফলাফল আসা উচিত নয় (product নাম "MadrasahBD" আলাদা)
```

---

## ৫. Hostinger ও অন্যান্য platform-এ environment variables কোথায় বসাবেন

### (ক) Hostinger VPS (Node.js + pm2 — প্রস্তাবিত)

1. VPS-এ প্রজেক্ট upload করুন (ZIP/Git)। `npm install` চালান।
2. **Environment variables বসানোর দুটি জায়গা** — যেকোনো একটি:
   - **`.env.production` ফাইল:** প্রজেক্ট root-এ বানিয়ে মান বসান (Nano দিয়ে: `nano .env.production`)। Next.js production-এ এটি স্বয়ংক্রিয়ভাবে পড়ে। ফাইলের অনুমতি ঠিক করুন: `chmod 600 .env.production`
   - **pm2 ecosystem ফাইল:** `ecosystem.config.js` বানিয়ে `env_production` block-এ variables দিন:
     ```js
     module.exports = {
       apps: [{
         name: 'madrasahbd',
         script: 'node_modules/next/dist/bin/next',
         args: 'start -p 3000',
         env_production: { NODE_ENV: 'production', NEXT_PUBLIC_FIREBASE_API_KEY: '...', /* বাকি সব */ }
       }]
     };
     ```
3. Build ও চালু:
   ```bash
   npm run build
   pm2 start ecosystem.config.js --env production   # অথবা: pm2 start "npm run start" --name madrasahbd
   pm2 save && pm2 startup   # server restart-এ auto-start
   ```
4. Nginx reverse proxy → `http://localhost:3000` → আপনার ডোমেইন + SSL (Certbot)।

### (খ) Hostinger hPanel / cPanel "Setup Node.js App"

1. hPanel → **Advanced → Node.js** (অথবা cPanel → Setup Node.js App)।
2. Application root: প্রজেক্ট ফোল্ডার; Application startup file: `node_modules/next/dist/bin/next` বা custom start script; Node version 18+।
3. **Environment variables** সেকশনে প্রতিটি variable-এর নাম ও মান একটি একটি করে যোগ করুন (উপরের টেবিল অনুযায়ী) — এখানে বসালে `.env.production` ফাইলের দরকার নেই।
4. **Run NPM Install** চাপুন → তারপর terminal-এ (বা "Run JS script" দিয়ে) `npm run build`।
5. **Restart** বোতাম চাপুন — অ্যাপ চালু হবে।

### (গ) Docker / standalone (ঐচ্ছিক)

`next.config.mjs`-এ `output: 'standalone'` আনকমেন্ট করে build করুন; container-এ variables `-e` flag / compose `environment` block দিয়ে দিন। Secrets কখনো image-এ বেক করবেন না।

---

## ৬. Configuration পরিবর্তনের পর rebuild/restart (Production)

`NEXT_PUBLIC_*` মান build-এর সময় ঢোকে — তাই **env বদলালে সবসময়**:

```bash
npm run build
pm2 restart madrasahbd     # বা platform-এর Restart বোতাম
```

শুধু restart করলে নতুন `NEXT_PUBLIC_*` মান কাজ করবে না — **build আবশ্যক**। Server-only secrets (FIREBASE_ADMIN_* ইত্যাদি) বদলালেও build করা নিরাপদ অভ্যাস; restart কমপক্ষে দরকার।

---

## ৭. Production-এ connection test ও সঠিক project যাচাই

1. **সঠিক project যাচাই:** আপনার ডোমেইনের `/api/health` খুলুন — JSON-এ `firebaseClient.projectId` Customer-এর project-এর ID হওয়া চাই; `nodeEnv: "production"`। এছাড়া `/firebase-status` পেজও একই তথ্য সুন্দরভাবে দেখায়।
2. **Backend পরীক্ষা (Admin SDK বসানোর পর):** `/api/firebase/test` — ২০০ আসলে backend RTDB write/read/delete কাজ করছে।
3. **সম্পূর্ণ suite:** server-এ `npm run verify:firebase` চালান — ১২টি পরীক্ষা, যার মধ্যে production-build leak ও secret scan আছে।
4. **প্রথম admin:** আপনার ডোমেইনের `/admin/register` — নতুন `ADMIN_SETUP_TOKEN` দিয়ে রেজিস্ট্রেশন। Production-এ service-account থাকায় রেজিস্ট্রেশন **server-side (admin-sdk mode)** হবে — আরও নিরাপদ।
5. **রেজিস্ট্রেশন বন্ধ করা:** প্রথম admin হয়ে গেলে `ADMIN_SETUP_TOKEN` মান বদলে দিন + rebuild/restart (পুরনো token নিষ্ক্রিয় হয়ে যাবে)।

---

## ৮. Pre-release checklist (সংক্ষিপ্ত)

- [ ] `.env.production`-এ Customer-এর project-এর সব মান বসানো (Development-এর কোনো মান নেই)
- [ ] `npm run build` সফল
- [ ] `/api/health` → configured=true, projectId=Customer-এর
- [ ] `/firebase-status` → সব ✅
- [ ] `/api/firebase/test` → 200 (Admin SDK)
- [ ] RTDB Rules published (database.rules.json)
- [ ] `npm run verify:firebase` → FAIL 0
- [ ] Production ZIP-এ কোনো `.env.development` / service-account JSON / বাস্তব secret নেই
- [ ] Service-account key নিরাপদ জায়গায়; repo/ZIP/frontend-এ নেই
- [ ] Profess0rPay secrets (যদি থাকে) server env-এ; frontend bundle-এ নেই

---

## ৯. Production সমস্যা নির্ণয়

| লক্ষণ | সম্ভাব্য কারণ | সমাধান |
| --- | --- | --- |
| `/api/health` → configured=false | `.env.production`/platform env বসানো হয়নি | ধাপ ৩ ও ৫; তারপর rebuild+restart |
| পেজে "configuration পাওয়া যায়নি" কার্ড | একই — এটি ইচ্ছাকৃত সুরক্ষা | মান বসিয়ে rebuild |
| `ADMIN_SDK_NOT_CONFIGURED` | service-account credentials নেই | ধাপ ৩-এর FIREBASE_ADMIN_* বসান |
| Admin SDK error: invalid JWT | `private_key`-এর `\n` ঠিক নয় | পুরো key এক লাইনে, newline হিসেবে `\n` |
| RTDB permission_denied | Rules publish করা হয়নি/ভুল | database.rules.json paste → Publish |
| projectId অন্যরকম দেখাচ্ছে | পুরনো build চলছে | `npm run build` + restart (ধাপ ৬) |
| লগইন হয় কিন্তু dashboard বন্ধ | ওই user এর `admins/<uid>` নেই | Admin-ই হিসেবে register হয়েছে কি না দেখুন |

---

## ১০. Development ↔ Production পার্থক্য এক নজরে

| বিষয় | Development (এখন) | Production (Customer) |
| --- | --- | --- |
| Firebase project | madrasahbd | Customer-এর নিজস্ব |
| Configuration ফাইল | `.env.development` | `.env.production` বা platform env settings |
| Admin SDK | নেই (client-bootstrap mode; স্পষ্ট 503 বার্তা) | বাধ্যতামূলক (admin-sdk mode) |
| Admin Setup Token | দেওয়া আছে (.env.development) | নতুন শক্তিশালী token |
| Fallback | কোনো হার্ডকোড fallback নেই (env-ই সব) | configuration না থাকলে অ্যাপ চালুই হবে না |
| ZIP | এই handover ZIP-এ `.env.development` আছে | Production ZIP-এ থাকবে না |
