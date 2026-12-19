# Firebase Configuration Verification Report (PART 3A.7)

- **তারিখ:** 2026-12-19T14:29:25.425Z
- **Project (Development):** madrasahbd (https://madrasahbd-default-rtdb.asia-southeast1.firebasedatabase.app)
- **সারাংশ:** PASS 27 · FAIL 0 · WARN 2 · SKIP 2

স্ট্যাটাস ব্যাখ্যা: **PASS** = যাচাই সফল; **WARN** = সংযোগ/কোড ঠিক কিন্তু setup বাকি; **SKIP** = প্রয়োজনীয় credentials নেই — লাইভ যাচাই হয়নি; **FAIL** = সমস্যা।

| পরীক্ষা | ফলাফল | বিস্তারিত |
| --- | --- | --- |
| T1 — Development configuration load test | PASS | .env.development থেকে configuration লোড হয়েছে — projectId="madrasahbd", authDomain="madrasahbd.firebaseapp.com" |
| T2 — Firebase client initialization test (singleton) | PASS | initializeApp দুইবার ডাকার পরও Firebase app-এর সংখ্যা ১ — duplicate initialization হয় না |
| T3 — Firebase Authentication connection test | PASS | Auth service reachable; test user তৈরি + সাইন-ইন সফল (mb-verify-mxuiilyb@madrasahbd.dev) — শেষে মুছে ফেলা হবে |
| T4 — RTDB read/write test | PASS | write → read → delete সফল (path: _meta/connection-test/t-mxuiimlr); test data মুছে ফেলা হয়েছে |
| T5 — Backend Firebase Admin SDK connection test | SKIP | CODE-PASS: credentials না থাকলে স্পষ্ট error ✓; কিন্তু লাইভ integration যাচাই করা যায়নি — service-account credentials নেই (এটি প্রত্যাশিত, বানানো হয়নি) (নির্দেশনা: Customer/Admin service-account JSON পাওয়ার পর FIREBASE_ADMIN_* (বা FIREBASE_SERVICE_ACCOUNT_PATH) বসিয়ে আবার চালান — docs/FIREBASE_SETUP.md সেকশন ৬) |
| T6a — Invalid configuration test — ভুল URL shape | PASS | http:// databaseURL → INVALID_CONFIG ✓ |
| T6b — Invalid configuration test — ভুল appId গঠন | PASS | ভুল appId → INVALID_CONFIG ✓ |
| T6c — Project mismatch শনাক্তকরণ (warning) | PASS | projectId ও databaseURL মিলছে না বলে সতর্কবাণী: "databaseURL-এ "another-project" পাওয়া যায়নি — databaseURL ও projectId ভিন্ন Firebase pro…" |
| T6d — Invalid configuration test — ভুল RTDB URL (লাইভ) | PASS | ভুল URL সঠিকভাবে শনাক্ত: INVALID_RTDB_URL — "RTDB URL ভুল অথবা এই project-এ Realtime Database তৈরি করা হয়নি (HTTP 404)।" |
| T7 — Missing configuration test | PASS | খালি env → MISSING_CONFIG + ৬টি অনুপস্থিত variable-এর তালিকা: NEXT_PUBLIC_FIREBASE_API_KEY, NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN, NEXT_PUBLIC_FIREBASE_DATABASE_URL, NEXT_PUBLIC_FIREBASE_PROJECT_ID, NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID, NEXT_PUBLIC_FIREBASE_APP_ID |
| T8a — Production-এ configuration না থাকলে hard error (fallback নেই) | PASS | MISSING_CONFIG ✓ (fallback নেই) |
| T8b — Development-এও env ফাইল ছাড়া স্পষ্ট error | PASS | স্পষ্ট error ✓ — মান শুধু env ফাইল থেকে আসে |
| T8c — Customer configuration প্রবাহ (production env) | PASS | Customer-এর নিজস্ব project-এর মানই ব্যবহার হয় ✓ |
| RT-1 — App runtime: /api/health (development) | PASS | configured=true, projectId=madrasahbd, RTDB reachable=true (code=OK), Admin SDK configured=false |
| RT-2 — App runtime: হোম পেজ চালু | PASS | HTTP 200; পেজে সংযুক্ত project দেখাচ্ছে (madrasahbd) |
| RT-3 — App runtime: bootstrap API ভুল setup token বাতিল করে | PASS | HTTP 403 (SETUP_TOKEN_INVALID) |
| RT-4 — App runtime: bootstrap API সঠিক setup token গ্রহণ করে | PASS | HTTP 200, mode=client-bootstrap (Admin SDK credentials নেই বলে client-bootstrap mode — প্রত্যাশিত) |
| RT-5 — App runtime: /api/firebase/test — credentials না থাকলে স্পষ্ট error | PASS | HTTP 503 (ADMIN_SDK_NOT_CONFIGURED) — কোনো fake key বসানো হয়নি ✓ |
| RT-6 — App runtime: backend authorization স্পষ্ট বার্তা দেয় (Admin SDK নেই) | PASS | HTTP 503 (ADMIN_SDK_NOT_CONFIGURED) |
| T9a — Production build configuration ছাড়া সম্পন্ন (অ্যাপ ভেঙে পড়ে না) | PASS | next build সফল — পেজগুলো runtime-এ স্পষ্ট setup-error দেখাবে |
| T9b — Production bundle-এ Development project-এর কোনো মান নেই | PASS | `.next`-এর কোথাও dev project-এর API key / authDomain / RTDB URL / sender / appId / token নেই ✓ |
| T9c — Configuration ছাড়া production runtime-এ স্পষ্ট setup error | PASS | /api/health বলছে configured=false + সমাধানের নির্দেশনা — কোনো dev project-এ সংযোগ হয়নি ✓ |
| T10 — Frontend bundle secret scan (client chunks) | PASS | `.next/static`-এ private key/admin secret/Profess0rPay key/development project-এর কোনো চিহ্ন নেই ✓ (server-only module ব্যবহারের কারণে admin কোডও client-এ যায় না) |
| T10b — Server bundle secret scan | PASS | server chunks-এ কোনো secret VALUE নেই (env variable-এর নাম থাকা স্বাভাবিক) ✓ |
| T11a — Fresh installation: customer configuration build-এ inline হয় | PASS | `.next`-এ customer project (customer-demo-prod) আছে ✓; development project-এর কোনো মান নেই ✓ |
| T11b — Fresh installation: runtime কেবল customer project-এ যুক্ত; ভুল/অনুপস্থিত DB স্পষ্ট ধরা পড়ে | PASS | projectId=customer-demo-prod; fake RTDB URL → INVALID_RTDB_URL (সংযোগ ব্যর্থতা সঠিকভাবে শনাক্ত) ✓ |
| T12a — database.rules.json সঠিক ও প্রথম-admin-only নিয়মসহ | PASS | rules ফাইল বৈধ; default deny + first-admin-only + verification cleanup allowance ✓ |
| T12b — RTDB rules — unauthenticated access এখনো খোলা | WARN | unauth GET /admins: HTTP 200 (নিয়ম খোলা!); unauth PUT _meta/connection-test: HTTP 200 (নিয়ম খোলা!); পরীক্ষার ডেটা cleanup HTTP 200 ✓ (নির্দেশনা: নিরাপত্তার জন্য database.rules.json-এর বিষয়বস্তু Firebase Console → Realtime Database → Rules-এ paste করে Publish করুন (গুরুত্বপূর্ণ!)) |
| T12c — প্রথম admin registration — RTDB write প্রবাহ ও first-only নিয়ম | WARN | admins/<uid> লেখা HTTP 200; first-only deny=✗ (rules খোলা — তাই deny হয়নি); cleanup (admins=200, probe=200/200) (নির্দেশনা: database.rules.json এখনো deploy হয়নি — Firebase Console → Realtime Database → Rules-এ paste করে Publish করুন, তারপর আবার চালান) |
| T12d — Backend authorization — Admin SDK ID token verification | SKIP | লাইভ যাচাইয়ের জন্য service-account credentials দরকার — এখনো নেই (এটি প্রত্যাশিত; বানানো হয়নি)। API-স্তরের স্পষ্ট-error আচরণ RT-6-এ যাচাই করা হয়েছে। (নির্দেশনা: service-account বসানোর পর আবার চালান — docs/FIREBASE_SETUP.md সেকশন ৬) |
| CLEANUP — Verification test-user cleanup | PASS | mb-verify-mxuiilyb@madrasahbd.dev মুছে ফেলা হয়েছে — project-এ কোনো test data রেখে যায়নি |
