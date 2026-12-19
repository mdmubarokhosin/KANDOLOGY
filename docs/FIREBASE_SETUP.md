# Firebase Setup Guide — MadrasahBD (ধাপে ধাপে সহজ বাংলা নির্দেশনা)

এই গাইড অনুসরণ করে আপনি Development/প্রাথমিক hosting-এর জন্য MadrasahBD অ্যাপ্লিকেশন Firebase-এর সঙ্গে যুক্ত করতে পারবেন — **Android ফোন থেকেও**।

---

## ০. এক নজরে: কোন ফাইলে কী থাকবে

| ফাইল | কোথায় | কাজ |
| --- | --- | --- |
| `.env.development` | প্রজেক্টের মূল ফোল্ডারে (root) | **Development configuration এখানেই বসবে** (Firebase-এর সব মান) |
| `database.rules.json` | প্রজেক্টের root-এ | RTDB Security Rules — Firebase Console-এ কপি-পেস্ট করবেন |
| `docs/FIREBASE_SETUP.md` | `docs/` ফোল্ডারে | এই গাইড |
| `docs/PRODUCTION_CONFIGURATION.md` | `docs/` ফোল্ডারে | Production সেটআপ গাইড |

> ⚠️ Configuration-এর **একমাত্র authoritative source** হলো environment variables, যা `src/lib/firebase/config.ts` পড়ে। সোর্স কোডে কোনো Firebase project-এর মান হার্ডকোড করা হয়নি — তাই কখনো কোড এডিট করে configuration বসাবেন না।

---

## ১. প্রয়োজনীয় জিনিস

- Node.js 18+ ও npm (কম্পিউটারে; Android-এ Termux হলেও চলবে — নিচে দেখুন)
- আপনার Firebase project (এই Development setup-এ: **madrasahbd**)
- ইন্টারনেট সংযোগ

**Android ফোন থেকে?** এই গাইডের ধাপ ৩, ৪, ৫, ৬ (Firebase Console-এর কাজ) পুরোপুরি Chrome ব্রাউজার দিয়ে হবে। কম্পিউটারের কাজ (npm install, অ্যাপ চালু) Android-এ করতে চাইলে Play Store থেকে **Termux** ইনস্টল করুন, তারপর:

```bash
pkg update && pkg install nodejs-lts git
cd ~/madrasahbd
npm install
```

---

## ২. Firebase configuration কোথায় পাবেন (Console)

১. ফোন/কম্পিউটারের ব্রাউজারে যান: **https://console.firebase.google.com**
২. আপনার project (**madrasahbd**)-এ ক্লিক করুন।
৩. উপরের বাম কোণায় **⚙️ Project settings** ক্লিক করুন।
৪. **General** ট্যাবে নিচে স্ক্রল করুন — **"Your apps"** সেকশন।
৫. Web অ্যাপ (আইকন `</>`)-এর নিচে **"SDK setup and configuration"** → **Config** দেখুন। সেখানে এমন একটা ব্লক আছে:

```js
const firebaseConfig = {
  apiKey: "AIza…",
  authDomain: "…firebaseapp.com",
  databaseURL: "https://…firebasedatabase.app",
  projectId: "…",
  messagingSenderId: "…",
  appId: "1:…:web:…",
  measurementId: "G-…"   // ঐচ্ছিক
};
```

৬. প্রতিটি মান কপি করে নিচের টেবিল অনুযায়ী ফাইলে বসাবেন:

| firebaseConfig-এর মান | কোন env variable-এ বসবে |
| --- | --- |
| `apiKey` | `NEXT_PUBLIC_FIREBASE_API_KEY` |
| `authDomain` | `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` |
| `databaseURL` | `NEXT_PUBLIC_FIREBASE_DATABASE_URL` |
| `projectId` | `NEXT_PUBLIC_FIREBASE_PROJECT_ID` |
| `messagingSenderId` | `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` |
| `appId` | `NEXT_PUBLIC_FIREBASE_APP_ID` |
| `measurementId` | `NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID` |

> কোনো web app না থাকলে একই পেজে **"Add app" → Web (`</>`)** ক্লিক করে নাম দিয়ে Register করুন — তখন এই config পাওয়া যাবে।
> নমুনা টেমপ্লেট: `config/firebase.config.example.ts` (শুধু দেখার জন্য — এই ফাইল import হয় না)।

---

## ৩. `.env.development` ফাইলে মান বসানো

১. প্রজেক্টের **root ফোল্ডারে** ফাইলটি খুলুন: `.env.development`
   (ফাইলের নাম dot দিয়ে শুরু — ফাইল ম্যানেজারে "hidden files" দেখানো চালু রাখুন।)
২. ধাপ ২-এ কপি করা মানগুলো এই ফরম্যাটে বসান (সমান চিহ্ন `=` এর পরে স্পেস নয়):

```
NEXT_PUBLIC_FIREBASE_API_KEY=AIzaSy...
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=madrasahbd.firebaseapp.com
NEXT_PUBLIC_FIREBASE_DATABASE_URL=https://madrasahbd-default-rtdb.asia-southeast1.firebasedatabase.app
NEXT_PUBLIC_FIREBASE_PROJECT_ID=madrasahbd
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=519177169756
NEXT_PUBLIC_FIREBASE_APP_ID=1:519177169756:web:...
NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID=G-...
```

৩. এই দুটিও দিন (নিজের পছন্দের লম্বা এলোমেলো মান):

```
ADMIN_SETUP_TOKEN=আপনার-লম্বা-গোপন-টোকেন
SESSION_SECRET=কমপক্ষে-১৬-অক্ষরের-গোপন-স্ট্রিং
```

   - `ADMIN_SETUP_TOKEN` = প্রথম admin রেজিস্ট্রেশনের সময় `/admin/register` পেজে এই টোকেন লাগবে। কেউ এটি না জানলে প্রথম admin বানাতে পারবে না।

> এই ফাইল কখনো git-এ public push করবেন না (`.gitignore` ইতিমধ্যে বাদ দেয়)।

---

## ৪. Firebase Authentication enable করা (Email/Password)

১. Firebase Console → বাম মেনু থেকে **Build → Authentication** ক্লিক করুন।
২. প্রথমবার হলে **"Get started"** বোতামে ক্লিক করুন।
৩. **Sign-in method** ট্যাবে যান।
৪. তালিকা থেকে **Email/Password** ক্লিক করুন।
৫. **Enable** টগল চালু করে **Save** চাপুন।
   (Email link — দরকার নেই, বন্ধই থাকুক।)
৬. ঐচ্ছিক: **Settings → User actions**-এ "Email enumeration protection" ইত্যাদি ডিফল্ট রাখুন।

---

## ৫. Realtime Database তৈরি ও RTDB URL নেওয়া

১. Firebase Console → **Build → Realtime Database**।
২. **"Create database"** ক্লিক করুন।
৩. Location: **asia-southeast1** (Singapore) বাছুন — বাংলাদেশ থেকে সবচেয়ে কাছের।
৪. Security rules: আপাতত যেকোনো একটি বাছুন — ধাপ ৬-এ সঠিক rules বসাবেনই।
৫. **Enable** চাপুন।
৬. ডেটাবেস পেজের উপরে এমন URL দেখবেন:

```
https://madrasahbd-default-rtdb.asia-southeast1.firebasedatabase.app
```

এটিই আপনার **RTDB URL** — এটি কপি করে `NEXT_PUBLIC_FIREBASE_DATABASE_URL`-এ বসান।
(ওই URL একইভাবে Project settings → Realtime Database URL-এও দেখা যায়।)

---

## ৬. Security Rules publish করা (অত্যন্ত গুরুত্বপূর্ণ)

> 🔴 **সতর্কতা:** পরীক্ষার সময় দেখা গেছে এই project-এর rules **এখনো খোলা** — ইন্টারনেটের যে কেউ পড়া/লেখা করতে পারে! নিচের ধাপটি দ্রুত সম্পন্ন করুন।

১. প্রজেক্টের root-এর `database.rules.json` ফাইলটি খুলুন, পুরো বিষয়বস্তু কপি করুন।
২. Firebase Console → **Realtime Database → Rules** ট্যাব।
৩. এডিটরে সবকিছু মুছে কপি করা rules paste করুন।
৪. **Publish** চাপুন।

এই rules যা নিশ্চিত করে:
- ডিফল্টে সবকিছু বন্ধ (আপনি যা অনুমোদন করবেন সেটাই চলবে);
- `admins/<uid>` — কেবল প্রথম admin-ই নিজের রেকর্ড লিখতে পারে; এরপর নতুন কেউ লিখতে পারবে না;
- প্রতিটি admin কেবল **নিজের** রেকর্ড পড়তে পারে (অন্যের ইমেইল তালিকা ফাঁস করে না);
- `_meta/...` — connection পরীক্ষার নিরাপদ পাথ (সাইন-ইন করা user লাগবে)।

পরে অ্যাপ্লিকেশন ডেটার (users, classes, fees ইত্যাদি) নিয়ম এই ফাইলেই যোগ হবে।

---

## ৭. Firebase Admin SDK service-account (Backend-এর জন্য)

> ⚠️ Web API key দিয়ে Admin SDK চলে না — এর জন্য **আলাদা service-account credentials** লাগে। এই গাইডের Development ধাপে এটি **না থাকলেও অ্যাপ চলবে** (client-bootstrap mode); কিন্তু backend token verification ও Admin SDK RTDB access চালু হবে এটি বসালে। কোনো key **বানিয়ে বসাবেন না**।

**JSON ফাইল তৈরি:**
১. Firebase Console → ⚙️ **Project settings → Service accounts**।
২. **"Generate new private key"** ক্লিক → সতর্কবার্তা মেনে **Generate key**।
৩. একটি `.json` ফাইল ডাউনলোড হবে (নাম যেমন: `madrasahbd-firebase-adminsdk-xxxxx.json`)।

**নিরাপদে সংরক্ষণ (এই ৪টি নিয়ম কঠোরভাবে মানুন):**
- ফাইলটি রাখুন প্রজেক্ট ফোল্ডারের **বাইরে** একটি private জায়গায় (যেমন আপনার user-এর secure ফোল্ডার)।
- **কখনোই** git-এ commit, public repo, ZIP, email, chat বা frontend bundle-এ যাবে না।
- ফাইল হারালে/ফাঁস হলে সাথে সাথে Console-এ গিয়ে ওই key **revoke** করে নতুন বানান।
- পুরনো key নিয়মিত ঘুরিয়ে নিন।

**অ্যাপে যুক্ত করা — যেকোনো এক পদ্ধতি:**

পদ্ধতি ক (env ত্রয়ী) — `.env.development`-এ JSON-এর ভেতরের মানগুলো বসান:

```
FIREBASE_ADMIN_PROJECT_ID=madrasahbd
FIREBASE_ADMIN_CLIENT_EMAIL=firebase-adminsdk-xxxxx@madrasahbd.iam.gserviceaccount.com
FIREBASE_ADMIN_PRIVATE_KEY=-----BEGIN PRIVATE KEY-----\nMIIEvQ...\n-----END PRIVATE KEY-----\n
```

> `private_key`-এর সব newline-কে `\n` (ব্যাকস্ল্যাশ-n) লিখুন — এক লাইনে। header/footer সহ পুরো key হুবহু দিন।

পদ্ধতি খ (ফাইল পাথ):

```
FIREBASE_SERVICE_ACCOUNT_PATH=/absolute/path/to/service-account.json
```

---

## ৮. অ্যাপ চালু ও প্রথম Admin রেজিস্ট্রেশন

```bash
npm install
npm run dev
```

ব্রাউজারে: **http://localhost:3000**

১. হোম পেজে configuration status দেখুন (সব ✅ হওয়া উচিত)।
২. **প্রথম Admin রেজিস্ট্রেশন** লিংকে যান (`/admin/register`)।
৩. ফর্মে দিন: admin-এর ইমেইল, পাসওয়ার্ড (৬+ অক্ষর), এবং **Admin Setup Token** (ধাপ ৩-এ যেটি বসিয়েছিলেন — `.env.development`-এর `ADMIN_SETUP_TOKEN`-এর মান)।
৪. সফল হলে **Admin লগইন** করে `/admin/dashboard`-এ প্রবেশ করুন।

> একবার প্রথম admin হয়ে গেলে register পেজ নতুন admin গ্রহণ করবে না — এটিই নিরাপত্তা।

---

## ৯. Firebase connection test করা

তিনভাবে পরীক্ষা করা যায়:

**১) সম্পূর্ণ verification suite (সবচেয়ে ভালো):**

```bash
npm run verify:firebase
```

১২টি পরীক্ষা চলবে: configuration load, client init, Authentication, RTDB read/write, Admin SDK, ভুল/অনুপস্থিত configuration শনাক্তকরণ, dev/prod separation, production build leak পরীক্ষা, secret scan, fresh-install পরীক্ষা, rules test। রিপোর্ট: `npm run verify:firebase:report` → `docs/VERIFICATION_REPORT.md`।

**২) ব্রাউজার থেকে:** `http://localhost:3000/firebase-status` — Configuration, Authentication, Realtime Database — প্রতিটির status দেখায়।

**৩) API থেকে:** `http://localhost:3000/api/health` — JSON status (কোন project, RTDB reachable, Admin SDK সেট কি না)। Admin SDK বসানোর পর `http://localhost:3000/api/firebase/test` খুললে backend RTDB write/read/delete পরীক্ষা হবে।

---

## ১০. সঠিক Firebase Project ব্যবহার হচ্ছে কি না নিশ্চিত করা

- `/firebase-status` পেজ বা `/api/health` খুলুন — যে project-এ সংযুক্ত তার **Project ID** ও **RTDB URL** সরাসরি দেখায়। এটি Firebase Console-এর মানের সঙ্গে মিলিয়ে নিন।
- mismatch থাকলে অ্যাপ নিজেই **সতর্কবাণী** দেখাবে (যেমন databaseURL ও projectId ভিন্ন project-এর)।
- ভুল RTDB URL হলে `INVALID_RTDB_URL` কোড আসবে; API key ভুল হলে `API_KEY_INVALID`।

---

## ১১. Configuration পরিবর্তনের পর rebuild/restart

`NEXT_PUBLIC_*` মানগুলো **build-এর সময়** bundle-এ ঢোকে। তাই env ফাইল বদলালে:

- Development: `Ctrl+C` দিয়ে dev server বন্ধ → আবার `npm run dev`।
- Production: `npm run build` আবার চালান → তারপর server restart (দেখুন `docs/PRODUCTION_CONFIGURATION.md`)।

শুধু পেজ refresh করলে নতুন মান কাজ করবে না।

---

## ১২. সমস্যা ও সমাধান

| সমস্যা / কোড | কারণ | সমাধান |
| --- | --- | --- |
| `MISSING_CONFIG` (variable-এর তালিকা সহ) | env ফাইলে মান খালি/নেই | `.env.development` পূরণ করে server restart |
| `INVALID_CONFIG` (databaseURL/appId) | মান কপি ভুল | Firebase Console থেকে হুবহু কপি করুন |
| `INVALID_RTDB_URL` / HTTP 404 | ভুল RTDB URL বা DB তৈরি নেই | ধাপ ৫ দেখুন; URL মিলিয়ে নিন |
| `API_KEY_INVALID` | ভুল API key | Project settings → General থেকে আবার কপি |
| `INVALID_LOGIN_CREDENTIALS` (লগইনে) | ইমেইল/পাসওয়ার্ড ভুল | সঠিক credential দিন |
| লগইনে "এই অ্যাকাউন্ট admin নয়" | RTDB-তে `admins/<uid>` নেই | প্রথম admin হিসেবে register করুন (ধাপ ৮) |
| Register-এ "Setup Token সঠিক নয়" | টোকেন মিলছে না | `.env.development`-এর `ADMIN_SETUP_TOKEN`-এর হুবহু মান দিন |
| Register-এ "রেজিস্ট্রেশন বন্ধ" | প্রথম admin ইতিমধ্যে আছে | লগইন করুন |
| RTDB-তে write ব্যর্থ (permission_denied) | Rules-এ সেই পাথে অনুমোদন নেই | Rules পর্যালোচনা করুন (ধাপ ৬) |
| `ADMIN_SDK_NOT_CONFIGURED` | service-account বসানো হয়নি | ধাপ ৭ — credentials বসিয়ে restart |
| `PROJECT_MISMATCH` সতর্কবাণী | databaseURL ও projectId ভিন্ন project-এর | উভয় মান একই project থেকে কপি করুন |
| `/api/health`-এ configured=false (production) | `.env.production`/platform env খালি | Production গাইড অনুসরণ করুন |

---

## ১৩. Android ফোন থেকে সম্পূর্ণ সেটআপ (সংক্ষেপ)

1. **Chrome** → firebase.google.com console → উপরের ধাপ ২, ৪, ৫, ৬ করুন (সব ক্লিক-ভিত্তিক; ফোনে হাতে-কলমে হয়)।
2. Project settings থেকে config মানগুলো কপি করে নোট অ্যাপে রাখুন।
3. **Termux**-এ প্রজেক্ট ফোল্ডারে গিয়ে (Git clone বা ফাইল কপি) `.env.development` এডিট করুন:
   ```bash
   nano .env.development   # মান বসিয়ে Ctrl+O, Enter, Ctrl+X
   npm install && npm run dev
   ```
4. ফোনের Chrome-এ `http://localhost:3000` খুলে ধাপ ৮ ও ৯ সম্পন্ন করুন।
5. Service-account JSON ফোনে ডাউনলোড হলে সাথে সাথে সরিয়ে রাখুন — কখনো share/upload করবেন না।

---

পরবর্তী ধাপ: **Production সেটআপ** — `docs/PRODUCTION_CONFIGURATION.md`
