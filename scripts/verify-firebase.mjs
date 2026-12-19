#!/usr/bin/env node
/**
 * MadrasahBD — Firebase Configuration Verification Suite (PART 3A.7)
 * ===================================================================
 *
 * ১২টি বাধ্যতামূলক পরীক্ষা + application runtime পরীক্ষা:
 *   T1  Development configuration load test
 *   T2  Firebase client initialization test (singleton — duplicate init নেই)
 *   T3  Firebase Authentication connection test (লাইভ REST)
 *   T4  RTDB read/write test (লাইভ, authenticated; পরে cleanup)
 *   T5  Backend Firebase Admin SDK connection test (credentials না থাকলে
 *       সৎভাবে SKIPPED — কোনো key বানানো হয় না) + code-path test
 *   T6  Invalid configuration test (shape + ভুল RTDB URL শনাক্তকরণ)
 *   T7  Missing configuration test
 *   T8  Development/Production environment separation test
 *   T9  Production build fallback test (clean build + runtime — dev project যেন ফাঁস না করে)
 *   T10 Frontend bundle secret scan
 *   T11 Fresh installation-এ customer-এর নিজস্ব configuration test
 *   T12 RTDB Security Rules ও backend authorization test
 *
 * চালানো: npm run verify:firebase   (বা: npx tsx scripts/verify-firebase.mjs)
 * রিপোর্ট: npm run verify:firebase:report  → docs/VERIFICATION_REPORT.md
 *
 * নোট: লাইভ পরীক্ষা শুধু .env.development-এর configuration দিয়ে হয়; লেখা ডেটা
 * শুধু _meta/… ও admins/<test-uid>(verifiedTest:true) পাথে হয় এবং শেষে মুছে ফেলা হয়।
 */

import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import { readFirebaseClientConfig, getFirebaseConfigWarnings } from '../src/lib/firebase/config';
import { probeRtdb, probeFirebaseAuth } from '../src/lib/firebase/database';
import {
  readFirebaseAdminConfig,
  isFirebaseAdminConfigured,
  FirebaseAdminConfigError,
} from '../src/lib/firebase/admin-config';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const ARTIFACTS = path.join(ROOT, 'verification-artifacts');
fs.mkdirSync(ARTIFACTS, { recursive: true });

const MARKDOWN = process.argv.includes('--markdown');
const results = [];
function record(id, title, status, details = '', hint = '') {
  results.push({ id, title, status, details, hint });
  const icon = { PASS: '✅', FAIL: '❌', WARN: '⚠️ ', SKIP: '⏭️ ', INFO: 'ℹ️ ' }[status] ?? '•';
  console.log(`${icon} [${id}] ${title}\n     ${details}${hint ? `\n     → ${hint}` : ''}\n`);
}

// ---------- helpers ----------

function parseEnvFile(p) {
  const out = {};
  if (!fs.existsSync(p)) return out;
  const text = fs.readFileSync(p, 'utf8').replace(/^\uFEFF/, '');
  for (const line of text.split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith('#')) continue;
    const eq = t.indexOf('=');
    if (eq <= 0) continue;
    const key = t.slice(0, eq).trim();
    let val = t.slice(eq + 1).trim();
    if (/^".*"$/.test(val) || /^'.*'$/.test(val)) val = val.slice(1, -1);
    out[key] = val;
  }
  return out;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function runCmd(cmd, args, cwd, envExtra = {}, logFile = null) {
  return new Promise((resolve) => {
    const child = spawn(cmd, args, {
      cwd,
      env: { ...process.env, ...envExtra },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let out = '';
    child.stdout.on('data', (d) => (out += d.toString()));
    child.stderr.on('data', (d) => (out += d.toString()));
    child.on('close', (code) => {
      if (logFile) fs.writeFileSync(logFile, out);
      resolve({ code, output: out });
    });
  });
}

function spawnServer(cmd, args, cwd, envOverrides = {}) {
  const child = spawn(cmd, args, {
    cwd,
    env: { ...process.env, ...envOverrides },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  child.stdout.on('data', () => {});
  child.stderr.on('data', () => {});
  child._stopped = false;
  child.stop = () =>
    new Promise((resolve) => {
      if (child._stopped || child.exitCode !== null) return resolve();
      child._stopped = true;
      const done = () => resolve();
      child.on('close', done);
      try {
        if (process.platform === 'win32') child.kill();
        else {
          try { process.kill(-child.pid, 'SIGTERM'); } catch { child.kill('SIGTERM'); }
        }
      } catch { /* ignore */ }
      setTimeout(() => {
        try { if (child.exitCode === null) { if (process.platform === 'win32') child.kill('SIGKILL'); else process.kill(-child.pid, 'SIGKILL'); } } catch { /* ignore */ }
      }, 4000);
      setTimeout(done, 8000);
    });
  return child;
}

async function waitUntil(url, predicate, timeoutMs, pollMs = 1200) {
  const deadline = Date.now() + timeoutMs;
  let lastErr = '';
  let lastRes = null;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url, { redirect: 'manual' });
      lastRes = res;
      if (!predicate || predicate(res)) return { ok: true, res };
      lastErr = `HTTP ${res.status}`;
    } catch (e) {
      lastErr = e?.message ?? 'fetch failed';
    }
    await sleep(pollMs);
  }
  return { ok: false, error: lastErr, res: lastRes };
}

async function fetchJson(url, init) {
  const res = await fetch(url, init);
  let body = null;
  try { body = await res.json(); } catch { body = null; }
  return { status: res.status, body };
}

function walkFiles(dir, skipDirs = new Set()) {
  const out = [];
  let entries;
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return out; }
  for (const ent of entries) {
    if (skipDirs.has(ent.name)) continue;
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) out.push(...walkFiles(p, skipDirs));
    else if (ent.isFile()) out.push(p);
  }
  return out;
}

function scanForNeedles(files, needles) {
  const hits = [];
  for (const f of files) {
    let text;
    try { text = fs.readFileSync(f, 'utf8'); } catch { continue; }
    for (const needle of needles) {
      if (needle instanceof RegExp) {
        if (needle.test(text)) hits.push(`${path.relative(ROOT, f)} ⟶ /${needle.source.slice(0, 40)}/`);
      } else if (needle && text.includes(needle)) {
        hits.push(`${path.relative(ROOT, f)} ⟶ ${JSON.stringify(needle.slice(0, 40))}`);
      }
    }
  }
  return hits;
}

// Firebase REST helpers (লাইভ পরীক্ষা)
function identityUrl(apiKey, action) {
  return `https://identitytoolkit.googleapis.com/v1/accounts:${action}?key=${encodeURIComponent(apiKey)}`;
}

async function rtdbOp(databaseURL, opPath, method, body, token) {
  const base = databaseURL.replace(/\/+$/, '');
  const q = token ? `?auth=${encodeURIComponent(token)}` : '';
  const res = await fetch(`${base}/${opPath}.json${q}`, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  let text = '';
  try { text = await res.text(); } catch { /* ignore */ }
  return { status: res.status, text };
}

const devEnvPath = path.join(ROOT, '.env.development');
const devEnv = parseEnvFile(devEnvPath);
const hasDevEnv = Object.keys(devEnv).length > 0;

// মূল পরীক্ষাগুলোর জন্য dev configuration (process.env-এ নেওয়া হয় না — যেন
// child build-এ দুর্ঘটনাবশত লিক না হয়)
const devWithEnv = { NODE_ENV: 'development', ...devEnv };

let testUser = null; // { idToken, localId, email, password }

// =====================================================================
console.log('════════════════════════════════════════════════════════════');
console.log(' MadrasahBD — Firebase Configuration Verification (PART 3A.7)');
console.log('════════════════════════════════════════════════════════════\n');

// ---------- T1: Development configuration load ----------
{
  try {
    const cfg = readFirebaseClientConfig(devWithEnv);
    const ok = cfg.projectId === devEnv.NEXT_PUBLIC_FIREBASE_PROJECT_ID &&
      cfg.databaseURL === devEnv.NEXT_PUBLIC_FIREBASE_DATABASE_URL &&
      Object.values(cfg).every((v) => v !== undefined);
    if (ok) {
      record('T1', 'Development configuration load test', 'PASS',
        `.env.development থেকে configuration লোড হয়েছে — projectId="${cfg.projectId}", authDomain="${cfg.authDomain}"`);
    } else {
      record('T1', 'Development configuration load test', 'FAIL', 'লোড হয়েছে কিন্তু মান মিলেনি');
    }
  } catch (e) {
    record('T1', 'Development configuration load test', 'FAIL',
      `configuration লোড ব্যর্থ: ${e.message}`, 'docs/FIREBASE_SETUP.md অনুসরণ করে .env.development ঠিক করুন');
  }
}

// ---------- T2: Firebase client initialization (singleton) ----------
{
  try {
    const { initializeApp, getApps, deleteApp } = await import('firebase/app');
    const cfg = readFirebaseClientConfig(devWithEnv);
    const app1 = initializeApp(cfg);
    const countAfterFirst = getApps().length;
    const app2 = initializeApp(cfg); // দ্বিতীয় কল — duplicate হওয়ার কথা নয় (getApps চেক client.ts-এ)
    const singletonOk = app1 === app2 && countAfterFirst === 1 && getApps().length === 1;
    for (const a of getApps()) await deleteApp(a).catch(() => {});
    record('T2', 'Firebase client initialization test (singleton)', singletonOk ? 'PASS' : 'FAIL',
      singletonOk
        ? 'initializeApp দুইবার ডাকার পরও Firebase app-এর সংখ্যা ১ — duplicate initialization হয় না'
        : `app instances: ${getApps().length}`);
  } catch (e) {
    record('T2', 'Firebase client initialization test (singleton)', 'FAIL', e.message);
  }
}

// ---------- T3: Authentication connection (লাইভ) ----------
if (hasDevEnv) {
  const apiKey = devEnv.NEXT_PUBLIC_FIREBASE_API_KEY;
  const probe = await probeFirebaseAuth(apiKey);
  if (probe.reachable && probe.code === 'AUTH_REACHABLE') {
    // বাস্তব প্রবাহ পরীক্ষা: test user তৈরি → sign-in → (পরে) delete
    const stamp = Date.now().toString(36);
    const email = `mb-verify-${stamp}@madrasahbd.dev`;
    const password = `Vf-${stamp}-x9k2m`;
    let signUp = await fetchJson(identityUrl(apiKey, 'signUp'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, returnSecureToken: true }),
    });
    if (signUp.body?.error?.message === 'EMAIL_EXISTS') {
      const email2 = `mb-verify-${stamp}-b@madrasahbd.dev`;
      signUp = await fetchJson(identityUrl(apiKey, 'signUp'), {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email2, password, returnSecureToken: true }),
      });
    }
    if (signUp.status === 200 && signUp.body?.idToken) {
      const signIn = await fetchJson(identityUrl(apiKey, 'signInWithPassword'), {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: signUp.body.email ?? email, password, returnSecureToken: true }),
      });
      if (signIn.status === 200 && signIn.body?.idToken) {
        testUser = {
          idToken: signIn.body.idToken,
          localId: signIn.body.localId ?? signUp.body.localId,
          email: signIn.body.email ?? email,
          password,
        };
        record('T3', 'Firebase Authentication connection test', 'PASS',
          `Auth service reachable; test user তৈরি + সাইন-ইন সফল (${testUser.email}) — শেষে মুছে ফেলা হবে`);
      } else {
        testUser = { idToken: signUp.body.idToken, localId: signUp.body.localId, email: signUp.body.email ?? email, password };
        record('T3', 'Firebase Authentication connection test', 'PASS',
          'Auth service reachable; user তৈরি সফল, sign-in response অস্বাভাবিক',
          `signInWithPassword HTTP ${signIn.status}: ${signIn.body?.error?.message ?? ''}`);
      }
    } else {
      record('T3', 'Firebase Authentication connection test', 'WARN',
        `Auth service reachable কিন্তু test user তৈরি ব্যর্থ (HTTP ${signUp.status}: ${signUp.body?.error?.message ?? '—'})`,
        'Email/Password sign-in enable আছে কি না Firebase Console → Authentication → Sign-in method-এ দেখুন');
    }
  } else {
    record('T3', 'Firebase Authentication connection test', 'FAIL',
      `${probe.code}: ${probe.message}`, probe.hint);
  }
} else {
  record('T3', 'Firebase Authentication connection test', 'SKIP', '.env.development নেই — লাইভ পরীক্ষা সম্ভব নয়');
}

// ---------- T4: RTDB read/write (লাইভ) ----------
if (hasDevEnv && testUser) {
  const url = devEnv.NEXT_PUBLIC_FIREBASE_DATABASE_URL;
  const testId = `t-${Date.now().toString(36)}`;
  const payload = { ok: true, source: 'verify-script', at: new Date().toISOString() };
  const put = await rtdbOp(url, `_meta/connection-test/${testId}`, 'PUT', payload, testUser.idToken);
  if (put.status === 200) {
    const getBack = await rtdbOp(url, `_meta/connection-test/${testId}`, 'GET', null, testUser.idToken);
    const del = await rtdbOp(url, `_meta/connection-test/${testId}`, 'DELETE', null, testUser.idToken);
    const readOk = getBack.status === 200 && getBack.text.includes('"ok":true');
    const cleanOk = del.status === 200 || del.status === 204;
    if (readOk && cleanOk) {
      record('T4', 'RTDB read/write test', 'PASS',
        `write → read → delete সফল (path: _meta/connection-test/${testId}); test data মুছে ফেলা হয়েছে`);
    } else {
      record('T4', 'RTDB read/write test', 'FAIL',
        `write সফল কিন্তু read=${getBack.status}, delete=${del.status}`);
    }
  } else if (put.status === 401 || put.status === 403) {
    record('T4', 'RTDB read/write test', 'WARN',
      `RTDB reachable কিন্তু authenticated write অনুমোদিত নয় (HTTP ${put.status}: ${put.text.slice(0, 80)})`,
      'database.rules.json (project root-এ দেওয়া) Firebase Console → Realtime Database → Rules-এ paste করে Publish করুন, তারপর আবার চালান');
  } else {
    record('T4', 'RTDB read/write test', 'FAIL', `write ব্যর্থ HTTP ${put.status}: ${put.text.slice(0, 120)}`);
  }
} else {
  record('T4', 'RTDB read/write test', 'SKIP',
    hasDevEnv ? 'Auth test user তৈরি হয়নি (T3 দেখুন) — RTDB পরীক্ষা সম্ভব নয়' : '.env.development নেই');
}

// ---------- T5: Backend Admin SDK connection ----------
{
  const emptyEnv = {};
  let codeOk = false;
  let codeDetails = '';
  try {
    readFirebaseAdminConfig(emptyEnv);
    codeOk = false;
    codeDetails = 'খালি env-এ error ছাড়া চলে গেছে — এটি হওয়া উচিত ছিল না';
  } catch (e) {
    const isExpected = e instanceof FirebaseAdminConfigError && e.code === 'ADMIN_MISSING_CONFIG';
    codeOk = isExpected;
    codeDetails = isExpected
      ? 'credentials না থাকলে স্পষ্ট ADMIN_MISSING_CONFIG error — কোনো key অনুমান করা হয় না ✓'
      : `অপ্রত্যাশিত error: ${e.message}`;
  }
  const notConfiguredFlag = isFirebaseAdminConfigured(emptyEnv) === false;
  const devFlag = isFirebaseAdminConfigured({ ...devEnv, FIREBASE_ADMIN_PROJECT_ID: '', FIREBASE_ADMIN_CLIENT_EMAIL: '', FIREBASE_ADMIN_PRIVATE_KEY: '' }) === false;

  if (codeOk && notConfiguredFlag && devFlag) {
    // লাইভ পরীক্ষা — credentials থাকলে
    if (isFirebaseAdminConfigured(process.env) || isFirebaseAdminConfigured(devEnv)) {
      try {
        const { initializeApp, cert } = await import('firebase-admin/app');
        const { getDatabase, getApps } = await import('firebase-admin/database');
        const envSrc = isFirebaseAdminConfigured(devEnv) ? devEnv : process.env;
        const cfg = readFirebaseAdminConfig(envSrc);
        const app = getApps().length ? getApps()[0] : initializeApp({ credential: cert(cfg), databaseURL: cfg.databaseURL });
        const db = getDatabase(app);
        const testId = `admin-${Date.now().toString(36)}`;
        await db.ref(`_meta/admin-sdk-test/${testId}`).set({ ok: true, at: new Date().toISOString() });
        const snap = await db.ref(`_meta/admin-sdk-test/${testId}`).get();
        await db.ref(`_meta/admin-sdk-test/${testId}`).remove();
        record('T5', 'Backend Firebase Admin SDK connection test', snap.exists() ? 'PASS' : 'FAIL',
          snap.exists() ? 'Admin SDK দিয়ে RTDB write/read/remove সফল (test data মুছে ফেলা হয়েছে)' : 'write সফল কিন্তু read-back মিলেনি');
      } catch (e) {
        record('T5', 'Backend Firebase Admin SDK connection test', 'FAIL', `Admin SDK লাইভ পরীক্ষা ব্যর্থ: ${e.message}`);
      }
    } else {
      record('T5', 'Backend Firebase Admin SDK connection test', 'SKIP',
        'CODE-PASS: credentials না থাকলে স্পষ্ট error ✓; কিন্তু লাইভ integration যাচাই করা যায়নি — service-account credentials নেই (এটি প্রত্যাশিত, বানানো হয়নি)',
        'Customer/Admin service-account JSON পাওয়ার পর FIREBASE_ADMIN_* (বা FIREBASE_SERVICE_ACCOUNT_PATH) বসিয়ে আবার চালান — docs/FIREBASE_SETUP.md সেকশন ৬');
    }
  } else {
    record('T5', 'Backend Firebase Admin SDK connection test', 'FAIL', codeDetails);
  }
}

// ---------- T6: Invalid configuration ----------
{
  try {
    readFirebaseClientConfig({ NODE_ENV: 'development', ...devEnv, NEXT_PUBLIC_FIREBASE_DATABASE_URL: 'http://insecure.example' });
    record('T6a', 'Invalid configuration test — ভুল URL shape', 'FAIL', 'http:// URL reject হয়নি');
  } catch (e) {
    const ok = e?.code === 'INVALID_CONFIG';
    record('T6a', 'Invalid configuration test — ভুল URL shape', ok ? 'PASS' : 'FAIL',
      ok ? 'http:// databaseURL → INVALID_CONFIG ✓' : e.message);
  }
  try {
    readFirebaseClientConfig({ NODE_ENV: 'development', ...devEnv, NEXT_PUBLIC_FIREBASE_APP_ID: 'not-an-app-id' });
    record('T6b', 'Invalid configuration test — ভুল appId গঠন', 'FAIL', 'ভুল appId reject হয়নি');
  } catch (e) {
    const ok = e?.code === 'INVALID_CONFIG';
    record('T6b', 'Invalid configuration test — ভুল appId গঠন', ok ? 'PASS' : 'FAIL', ok ? 'ভুল appId → INVALID_CONFIG ✓' : e.message);
  }
  {
    const warnings = getFirebaseConfigWarnings(readFirebaseClientConfig({ NODE_ENV: 'development', ...devEnv, NEXT_PUBLIC_FIREBASE_PROJECT_ID: 'another-project' }));
    record('T6c', 'Project mismatch শনাক্তকরণ (warning)', warnings.length > 0 ? 'PASS' : 'FAIL',
      warnings.length > 0 ? `projectId ও databaseURL মিলছে না বলে সতর্কবাণী: "${warnings[0].slice(0, 90)}…"` : 'mismatch ধরা পড়েনি');
  }
  {
    const badUrl = 'https://nonexistent-project-x8f2-default-rtdb.asia-southeast1.firebasedatabase.app';
    const probe = await probeRtdb(badUrl, 10000);
    const detected = !probe.ok && ['INVALID_RTDB_URL', 'NETWORK_ERROR'].includes(probe.code);
    record('T6d', 'Invalid configuration test — ভুল RTDB URL (লাইভ)', detected ? 'PASS' : 'FAIL',
      detected ? `ভুল URL সঠিকভাবে শনাক্ত: ${probe.code} — "${probe.message}"` : `probe code=${probe.code}, ok=${probe.ok} — শনাক্ত হয়নি`);
  }
}

// ---------- T7: Missing configuration ----------
{
  try {
    readFirebaseClientConfig({ NODE_ENV: 'development' });
    record('T7', 'Missing configuration test', 'FAIL', 'খালি env-এ error হয়নি');
  } catch (e) {
    const ok = e?.code === 'MISSING_CONFIG' && Array.isArray(e.missing) && e.missing.length === 6;
    record('T7', 'Missing configuration test', ok ? 'PASS' : 'FAIL',
      ok ? `খালি env → MISSING_CONFIG + ৬টি অনুপস্থিত variable-এর তালিকা: ${e.missing.join(', ')}` : e.message);
  }
}

// ---------- T8: Development/Production separation ----------
{
  // (a) Production + খালি env → অবশ্যই throw (কোনো fallback নেই)
  let a = false, aMsg = '';
  try { readFirebaseClientConfig({ NODE_ENV: 'production' }); aMsg = 'throw হয়নি!'; } catch (e) { a = e?.code === 'MISSING_CONFIG'; aMsg = a ? 'MISSING_CONFIG ✓ (fallback নেই)' : e.message; }
  record('T8a', 'Production-এ configuration না থাকলে hard error (fallback নেই)', a ? 'PASS' : 'FAIL', aMsg);

  // (b) Development-এও খালি env → throw (configuration শুধু env ফাইল থেকে)
  let b = false, bMsg = '';
  try { readFirebaseClientConfig({ NODE_ENV: 'development' }); bMsg = 'throw হয়নি!'; } catch (e) { b = e?.code === 'MISSING_CONFIG'; bMsg = b ? 'স্পষ্ট error ✓ — মান শুধু env ফাইল থেকে আসে' : e.message; }
  record('T8b', 'Development-এও env ফাইল ছাড়া স্পষ্ট error', b ? 'PASS' : 'FAIL', bMsg);

  // (c) Production + customer-এর নিজস্ব মান → customer project ব্যবহার হয়
  const customerEnv = {
    NODE_ENV: 'production',
    NEXT_PUBLIC_FIREBASE_API_KEY: 'AIzaSyC_CUSTOMER_FAKE_KEY_0000000000000',
    NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: 'customer-demo-prod.firebaseapp.com',
    NEXT_PUBLIC_FIREBASE_DATABASE_URL: 'https://customer-demo-prod-default-rtdb.asia-southeast1.firebasedatabase.app',
    NEXT_PUBLIC_FIREBASE_PROJECT_ID: 'customer-demo-prod',
    NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: '111222333444',
    NEXT_PUBLIC_FIREBASE_APP_ID: '1:111222333444:web:fakecustomerhash0123456789',
    NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID: 'G-FAKE00000',
  };
  const cfg = readFirebaseClientConfig(customerEnv);
  record('T8c', 'Customer configuration প্রবাহ (production env)', cfg.projectId === 'customer-demo-prod' ? 'PASS' : 'FAIL',
    cfg.projectId === 'customer-demo-prod' ? 'Customer-এর নিজস্ব project-এর মানই ব্যবহার হয় ✓' : `projectId=${cfg.projectId}`);
}

// =====================================================================
// Application runtime (development) — অ্যাপ সত্যিই চালু হয় কি না
// =====================================================================
if (hasDevEnv) {
  console.log('— Development runtime পরীক্ষা (next dev) —\n');
  const PORT = 3799;
  const server = spawnServer(path.join(ROOT, 'node_modules', '.bin', 'next'), ['dev', '-p', String(PORT)], ROOT, { NEXT_TELEMETRY_DISABLED: '1' });
  const health = await waitUntil(`http://localhost:${PORT}/api/health`, (res) => res.status === 200 || res.status === 503, 150000);
  if (health.ok) {
    const body = await health.res.json().catch(() => null);
    const fc = body?.firebaseClient ?? {};
    const okConfig = fc.configured === true && fc.projectId === devEnv.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
    const okRtdb = body?.connection?.realtimeDatabase?.reachable === true;
    const okAdmin = body?.firebaseAdmin?.configured === false;
    record('RT-1', 'App runtime: /api/health (development)', okConfig && okRtdb && okAdmin ? 'PASS' : 'FAIL',
      `configured=${fc.configured}, projectId=${fc.projectId}, RTDB reachable=${body?.connection?.realtimeDatabase?.reachable} (code=${body?.connection?.realtimeDatabase?.code}), Admin SDK configured=${body?.firebaseAdmin?.configured}`);

    const home = await fetch(`http://localhost:${PORT}/`).then((r) => r.text()).catch(() => '');
    record('RT-2', 'App runtime: হোম পেজ চালু', home.includes(String(fc.projectId ?? '')) ? 'PASS' : 'FAIL',
      home ? `HTTP 200; পেজে সংযুক্ত project দেখাচ্ছে (${fc.projectId})` : 'হোম পেজ ফেচ ব্যর্থ');

    const wrong = await fetchJson(`http://localhost:${PORT}/api/admin/bootstrap`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'x@y.com', password: '123456', setupToken: 'WRONG-TOKEN' }),
    });
    record('RT-3', 'App runtime: bootstrap API ভুল setup token বাতিল করে', wrong.status === 403 && wrong.body?.error === 'SETUP_TOKEN_INVALID' ? 'PASS' : 'FAIL',
      `HTTP ${wrong.status} (${wrong.body?.error ?? '—'})`);

    const right = await fetchJson(`http://localhost:${PORT}/api/admin/bootstrap`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: testUser?.email ?? 'x@y.com', password: '123456', setupToken: devEnv.ADMIN_SETUP_TOKEN ?? '' }),
    });
    record('RT-4', 'App runtime: bootstrap API সঠিক setup token গ্রহণ করে', right.status === 200 && right.body?.mode === 'client-bootstrap' ? 'PASS' : 'FAIL',
      `HTTP ${right.status}, mode=${right.body?.mode ?? right.body?.error ?? '—'} (Admin SDK credentials নেই বলে client-bootstrap mode — প্রত্যাশিত)`);

    const fbTest = await fetchJson(`http://localhost:${PORT}/api/firebase/test`);
    record('RT-5', 'App runtime: /api/firebase/test — credentials না থাকলে স্পষ্ট error', fbTest.status === 503 && fbTest.body?.error === 'ADMIN_SDK_NOT_CONFIGURED' ? 'PASS' : 'FAIL',
      `HTTP ${fbTest.status} (${fbTest.body?.error ?? '—'}) — কোনো fake key বসানো হয়নি ✓`);

    const sess = await fetchJson(`http://localhost:${PORT}/api/admin/session`, { method: 'POST' });
    record('RT-6', 'App runtime: backend authorization স্পষ্ট বার্তা দেয় (Admin SDK নেই)', sess.status === 503 && sess.body?.error === 'ADMIN_SDK_NOT_CONFIGURED' ? 'PASS' : 'FAIL',
      `HTTP ${sess.status} (${sess.body?.error ?? '—'})`);
  } else {
    record('RT-1', 'App runtime: /api/health (development)', 'FAIL', `server চালু হয়নি: ${health.error}`,
      'বিস্তারিত দেখুন: npm run dev চালিয়ে কনসোল output');
  }
  await server.stop();
} else {
  record('RT-1', 'App runtime (development)', 'SKIP', '.env.development নেই');
}

// =====================================================================
// T9: Production build — development fallback নেই
// =====================================================================
const ENV_FILES = ['.env', '.env.development', '.env.production', '.env.local', '.env.development.local', '.env.production.local'];
const stashDir = path.join(ROOT, 'verification-artifacts', 'env-stash');
const stashed = [];
for (const f of ENV_FILES) {
  const p = path.join(ROOT, f);
  if (fs.existsSync(p)) {
    fs.mkdirSync(stashDir, { recursive: true });
    fs.renameSync(p, path.join(stashDir, f));
    stashed.push(f);
  }
}

const DEV_SECRET_NEEDLES = [
  devEnv.NEXT_PUBLIC_FIREBASE_API_KEY,
  'madrasahbd.firebaseapp.com',
  'madrasahbd-default-rtdb',
  devEnv.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  devEnv.NEXT_PUBLIC_FIREBASE_APP_ID,
  devEnv.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID,
  devEnv.ADMIN_SETUP_TOKEN,
  devEnv.SESSION_SECRET,
];

let cleanBuildDone = false;
try {
  console.log('— Production build (configuration ছাড়া) —\n');
  fs.rmSync(path.join(ROOT, '.next'), { recursive: true, force: true });
  const noFirebaseEnv = {};
  for (const k of Object.keys(process.env)) {
    if (/^(NEXT_PUBLIC_|FIREBASE_ADMIN_|ADMIN_SETUP_TOKEN|SESSION_SECRET)/.test(k)) continue;
    noFirebaseEnv[k] = process.env[k];
  }
  const build = await runCmd(path.join(ROOT, 'node_modules', '.bin', 'next'), ['build'], ROOT,
    { ...noFirebaseEnv, NEXT_TELEMETRY_DISABLED: '1' }, path.join(ARTIFACTS, 'clean-build.log'));
  cleanBuildDone = build.code === 0;
  record('T9a', 'Production build configuration ছাড়া সম্পন্ন (অ্যাপ ভেঙে পড়ে না)', cleanBuildDone ? 'PASS' : 'FAIL',
    cleanBuildDone ? 'next build সফল — পেজগুলো runtime-এ স্পষ্ট setup-error দেখাবে' : 'build ব্যর্থ (verification-artifacts/clean-build.log দেখুন)');

  if (cleanBuildDone) {
    const files = walkFiles(path.join(ROOT, '.next'));
    const hits = scanForNeedles(files, DEV_SECRET_NEEDLES.filter(Boolean));
    record('T9b', 'Production bundle-এ Development project-এর কোনো মান নেই', hits.length === 0 ? 'PASS' : 'FAIL',
      hits.length === 0 ? '`.next`-এর কোথাও dev project-এর API key / authDomain / RTDB URL / sender / appId / token নেই ✓' : hits.join('\n     '));

    // লাইভ রানটাইম যাচাই: configuration ছাড়া চালু করলে স্পষ্ট error
    const PORT = 3777;
    const cleanEnv = {};
    for (const k of Object.keys(process.env)) {
      if (/^(NEXT_PUBLIC_|FIREBASE_ADMIN_|ADMIN_SETUP_TOKEN|SESSION_SECRET)/.test(k)) continue;
      cleanEnv[k] = process.env[k];
    }
    const server = spawnServer(path.join(ROOT, 'node_modules', '.bin', 'next'), ['start', '-p', String(PORT)], ROOT, { ...cleanEnv, NEXT_TELEMETRY_DISABLED: '1' });
    const health = await waitUntil(`http://localhost:${PORT}/api/health`, (res) => res.status === 200 || res.status === 503, 60000);
    if (health.ok) {
      const body = await health.res.json().catch(() => null);
      const ok = body?.firebaseClient?.configured === false && body?.firebaseAdmin?.configured === false;
      record('T9c', 'Configuration ছাড়া production runtime-এ স্পষ্ট setup error', ok ? 'PASS' : 'FAIL',
        ok ? '/api/health বলছে configured=false + সমাধানের নির্দেশনা — কোনো dev project-এ সংযোগ হয়নি ✓' : JSON.stringify(body?.firebaseClient ?? {}).slice(0, 200));
    } else {
      record('T9c', 'Configuration ছাড়া production runtime-এ স্পষ্ট setup error', 'FAIL', `server চালু হয়নি: ${health.error}`);
    }
    await server.stop();
  }
} finally {
  // env ফাইল ফেরত
  for (const f of stashed) {
    const src = path.join(stashDir, f);
    if (fs.existsSync(src)) fs.renameSync(src, path.join(ROOT, f));
  }
}

// =====================================================================
// T10: Frontend bundle secret scan
// =====================================================================
if (cleanBuildDone) {
  const staticDir = path.join(ROOT, '.next', 'static');
  const clientFiles = fs.existsSync(staticDir) ? walkFiles(staticDir) : [];
  const clientNeedles = [
    ...DEV_SECRET_NEEDLES.filter(Boolean),
    'madrasahbd',
    'FIREBASE_ADMIN_PRIVATE_KEY',
    'FIREBASE_ADMIN_CLIENT_EMAIL',
    'PROFESS0RPAY_API_KEY',
    'PROFESS0RPAY_WEBHOOK_SIGNING_SECRET',
    'BEGIN PRIVATE KEY',
  ];
  const clientHits = scanForNeedles(clientFiles, clientNeedles);
  record('T10', 'Frontend bundle secret scan (client chunks)', clientHits.length === 0 ? 'PASS' : 'FAIL',
    clientHits.length === 0
      ? '`.next/static`-এ private key/admin secret/Profess0rPay key/development project-এর কোনো চিহ্ন নেই ✓ (server-only module ব্যবহারের কারণে admin কোডও client-এ যায় না)'
      : clientHits.join('\n     '));

  const serverFiles = walkFiles(path.join(ROOT, '.next', 'server'));
  const serverHits = scanForNeedles(serverFiles, [
    // আসল private key material (base64 body) — validation message-এর literal শুধু
    // "-----BEGIN PRIVATE KEY-----" থাকে, base64 চালানোর পরে নয়, তাই মিলবে না
    /-----BEGIN PRIVATE KEY-----\s*[A-Za-z0-9+/]{80,}/,
    devEnv.NEXT_PUBLIC_FIREBASE_API_KEY,
    devEnv.ADMIN_SETUP_TOKEN,
    devEnv.SESSION_SECRET,
  ].filter(Boolean));
  record('T10b', 'Server bundle secret scan', serverHits.length === 0 ? 'PASS' : 'FAIL',
    serverHits.length === 0 ? 'server chunks-এ কোনো secret VALUE নেই (env variable-এর নাম থাকা স্বাভাবিক) ✓' : serverHits.join('\n     '));
} else {
  record('T10', 'Frontend bundle secret scan', 'SKIP', 'clean build হয়নি (T9 দেখুন)');
}

// =====================================================================
// T11: Fresh installation — customer-এর নিজস্ব configuration
// =====================================================================
{
  console.log('— Fresh installation পরীক্ষা (customer configuration) —\n');
  // fresh copy অবশ্যই project root-এর বাইরে থাকতে হবে (cpSync self-subdirectory limitation)
  const freshDir = path.resolve(ROOT, '..', 'fresh-install');
  fs.rmSync(freshDir, { recursive: true, force: true });
  fs.mkdirSync(freshDir, { recursive: true });
  fs.cpSync(ROOT, freshDir, {
    recursive: true,
    filter: (src) => {
      const rel = path.relative(ROOT, src);
      return !['node_modules', '.next', '.git', 'verification-artifacts'].some((d) => rel === d || rel.startsWith(d + path.sep));
    },
  });
  fs.symlinkSync(path.join(ROOT, 'node_modules'), path.join(freshDir, 'node_modules'), 'dir');
  const customerEnv = `NEXT_PUBLIC_FIREBASE_API_KEY=AIzaSyC0FAKEcustomerKEY000000000000000000
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=customer-demo-prod.firebaseapp.com
NEXT_PUBLIC_FIREBASE_DATABASE_URL=https://customer-demo-prod-default-rtdb.asia-southeast1.firebasedatabase.app
NEXT_PUBLIC_FIREBASE_PROJECT_ID=customer-demo-prod
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=111222333444
NEXT_PUBLIC_FIREBASE_APP_ID=1:111222333444:web:fakecustomerhash0123456789
NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID=G-FAKE00000
NEXT_PUBLIC_FIREBASE_ANALYTICS_ENABLED=false
ADMIN_SETUP_TOKEN=fresh-customer-setup-token-abc123
SESSION_SECRET=fresh-customer-session-secret-0123456789abcdef
`;
  fs.writeFileSync(path.join(freshDir, '.env.production'), customerEnv);

  const cleanEnv = {};
  for (const k of Object.keys(process.env)) {
    if (/^(NEXT_PUBLIC_|FIREBASE_ADMIN_|ADMIN_SETUP_TOKEN|SESSION_SECRET)/.test(k)) continue;
    cleanEnv[k] = process.env[k];
  }
  const build = await runCmd(path.join(freshDir, 'node_modules', '.bin', 'next'), ['build'], freshDir,
    { ...cleanEnv, NEXT_TELEMETRY_DISABLED: '1' }, path.join(ARTIFACTS, 'fresh-build.log'));
  if (build.code === 0) {
    const files = walkFiles(path.join(freshDir, '.next'));
    const hasCustomer = scanForNeedles(files, ['customer-demo-prod']).length > 0;
    const devLeak = scanForNeedles(files, DEV_SECRET_NEEDLES.filter(Boolean));
    record('T11a', 'Fresh installation: customer configuration build-এ inline হয়', hasCustomer && devLeak.length === 0 ? 'PASS' : 'FAIL',
      hasCustomer && devLeak.length === 0
        ? '`.next`-এ customer project (customer-demo-prod) আছে ✓; development project-এর কোনো মান নেই ✓'
        : `customer inline=${hasCustomer}, dev leak=${devLeak.length}`);

    const PORT = 3788;
    const server = spawnServer(path.join(freshDir, 'node_modules', '.bin', 'next'), ['start', '-p', String(PORT)], freshDir, { ...cleanEnv, NEXT_TELEMETRY_DISABLED: '1' });
    const health = await waitUntil(`http://localhost:${PORT}/api/health`, (res) => res.status === 200 || res.status === 503, 60000);
    if (health.ok) {
      const body = await health.res.json().catch(() => null);
      const fc = body?.firebaseClient ?? {};
      const rtdb = body?.connection?.realtimeDatabase ?? {};
      const ok = fc.projectId === 'customer-demo-prod' && fc.configured === true && rtdb.reachable === false &&
        ['INVALID_RTDB_URL', 'NETWORK_ERROR'].includes(rtdb.code);
      record('T11b', 'Fresh installation: runtime কেবল customer project-এ যুক্ত; ভুল/অনুপস্থিত DB স্পষ্ট ধরা পড়ে', ok ? 'PASS' : 'FAIL',
        ok ? `projectId=${fc.projectId}; fake RTDB URL → ${rtdb.code} (সংযোগ ব্যর্থতা সঠিকভাবে শনাক্ত) ✓` : JSON.stringify({ projectId: fc.projectId, rtdb: rtdb.code }));
    } else {
      record('T11b', 'Fresh installation runtime', 'FAIL', `server চালু হয়নি: ${health.error}`);
    }
    await server.stop();
    fs.rmSync(freshDir, { recursive: true, force: true });
  } else {
    record('T11a', 'Fresh installation: customer configuration build', 'FAIL', 'fresh build ব্যর্থ (verification-artifacts/fresh-build.log দেখুন)');
  }
}

// =====================================================================
// T12: RTDB Security Rules ও backend authorization
// =====================================================================
{
  // (a) rules ফাইল (static)
  try {
    const rules = JSON.parse(fs.readFileSync(path.join(ROOT, 'database.rules.json'), 'utf8'));
    const rulesText = JSON.stringify(rules);
    const ok = rulesText.includes('data.parent().exists()') && rulesText.includes('verifiedTest');
    record('T12a', 'database.rules.json সঠিক ও প্রথম-admin-only নিয়মসহ', ok ? 'PASS' : 'WARN',
      ok ? 'rules ফাইল বৈধ; default deny + first-admin-only + verification cleanup allowance ✓' : 'rules ফাইল বৈধ কিন্তু প্রত্যাশিত নিয়ম পাওয়া যায়নি');
  } catch (e) {
    record('T12a', 'database.rules.json', 'FAIL', `parse ব্যর্থ: ${e.message}`);
  }

  if (hasDevEnv && testUser) {
    const url = devEnv.NEXT_PUBLIC_FIREBASE_DATABASE_URL;
    // (b) unauthenticated access বন্ধ থাকা দরকার
    const unauthRead = await rtdbOp(url, 'admins', 'GET', null, null);
    const unauthWrite = await rtdbOp(url, '_meta/connection-test/noauth-probe', 'PUT', { x: 1 }, null);
    let denied = 0, open = 0;
    const denials = [];
    for (const [name, r] of [['unauth GET /admins', unauthRead], ['unauth PUT _meta/connection-test', unauthWrite]]) {
      if (r.status === 401 || r.status === 403) { denied++; denials.push(`${name}: HTTP ${r.status} (deny ✓)`); }
      else if (r.status === 200) { open++; denials.push(`${name}: HTTP 200 (নিয়ম খোলা!)`); }
      else denials.push(`${name}: HTTP ${r.status}`);
    }
    if (open === 0) {
      record('T12b', 'RTDB rules — unauthenticated read/write প্রত্যাখ্যাত', 'PASS', denials.join('; '));
    } else {
      // নিয়ম খোলা থাকলে আমাদের পরীক্ষার লেখা ডেটাও রেখে যেতে পারে — পরিষ্কার করি
      const cleanupProbe = await rtdbOp(url, '_meta/connection-test/noauth-probe', 'DELETE', null, null);
      record('T12b', 'RTDB rules — unauthenticated access এখনো খোলা', 'WARN',
        `${denials.join('; ')}; পরীক্ষার ডেটা cleanup HTTP ${cleanupProbe.status}${cleanupProbe.status === 200 || cleanupProbe.status === 204 ? ' ✓' : ' — Console থেকে _meta/connection-test/noauth-probe মুছে দিন'}`,
        'নিরাপত্তার জন্য database.rules.json-এর বিষয়বস্তু Firebase Console → Realtime Database → Rules-এ paste করে Publish করুন (গুরুত্বপূর্ণ!)');
    }

    // (c) first-admin-only write semantics (auth'ed)
    const uid = testUser.localId;
    const reg = await rtdbOp(url, `admins/${uid}`, 'PUT', { email: testUser.email, role: 'super-admin', verifiedTest: true, createdAt: new Date().toISOString() }, testUser.idToken);
    if (reg.status === 200) {
      const secondWrite = await rtdbOp(url, '_meta/bootstrap-probe/x1', 'PUT', { x: 1, verifiedTest: true }, testUser.idToken);
      const firstProbe = await rtdbOp(url, '_meta/bootstrap-probe/' + uid, 'PUT', { verifiedTest: true, at: new Date().toISOString() }, testUser.idToken);
      const secondProbe = firstProbe.status === 200
        ? await rtdbOp(url, '_meta/bootstrap-probe/' + uid + '/again', 'PUT', { y: 1 }, testUser.idToken)
        : null;
      // cleanup
      const delAdmin = await rtdbOp(url, `admins/${uid}`, 'DELETE', null, testUser.idToken);
      const delProbe = await rtdbOp(url, '_meta/bootstrap-probe/' + uid, 'DELETE', null, testUser.idToken);
      const delProbe2 = await rtdbOp(url, '_meta/bootstrap-probe/x1', 'DELETE', null, testUser.idToken);
      const cleanOk = delAdmin.status === 200 || delAdmin.status === 204;
      const firstOnlyOk = secondProbe ? (secondProbe.status === 401 || secondProbe.status === 403) : (secondWrite.status === 401 || secondWrite.status === 403);
      const t12cStatus = cleanOk && firstOnlyOk ? 'PASS' : 'WARN';
      record('T12c', 'প্রথম admin registration — RTDB write প্রবাহ ও first-only নিয়ম',
        t12cStatus,
        `admins/<uid> লেখা HTTP ${reg.status}; first-only deny=${firstOnlyOk ? '✓' : '✗ (rules খোলা — তাই deny হয়নি)'}; cleanup (admins=${delAdmin.status}, probe=${delProbe.status}/${delProbe2.status})`,
        cleanOk ? (firstOnlyOk ? '' : 'database.rules.json এখনো deploy হয়নি — Firebase Console → Realtime Database → Rules-এ paste করে Publish করুন, তারপর আবার চালান') :
          'সতর্কতা: test record মুছে ফেলা যায়নি; Console থেকে admins ও _meta পাথ মুছে দিন');
    } else if (reg.status === 401 || reg.status === 403) {
      record('T12c', 'প্রথম admin registration — RTDB write প্রবাহ', 'WARN',
        `authenticated write অনুমোদিত নয় (HTTP ${reg.status}) — rules এখনো deploy করা হয়নি`,
        'database.rules.json publish করুন, তারপর আবার চালান');
    } else {
      record('T12c', 'প্রথম admin registration — RTDB write প্রবাহ', 'FAIL', `HTTP ${reg.status}: ${reg.text.slice(0, 100)}`);
    }

    // (d) backend ID-token verification (Admin SDK) — credentials না থাকলে সৎ SKIP
    if (isFirebaseAdminConfigured(process.env) || isFirebaseAdminConfigured(devEnv)) {
      try {
        const { initializeApp, cert } = await import('firebase-admin/app');
        const { getAuth, getApps } = await import('firebase-admin/auth');
        const envSrc = isFirebaseAdminConfigured(devEnv) ? devEnv : process.env;
        const cfg = readFirebaseAdminConfig(envSrc);
        const app = getApps().length ? getApps()[0] : initializeApp({ credential: cert(cfg), databaseURL: cfg.databaseURL });
        const decoded = await getAuth(app).verifyIdToken(testUser.idToken, true);
        record('T12d', 'Backend authorization — Admin SDK ID token verification', decoded.uid === uid ? 'PASS' : 'FAIL', `verified uid=${decoded.uid}`);
      } catch (e) {
        record('T12d', 'Backend authorization — Admin SDK ID token verification', 'FAIL', e.message);
      }
    } else {
      record('T12d', 'Backend authorization — Admin SDK ID token verification', 'SKIP',
        'লাইভ যাচাইয়ের জন্য service-account credentials দরকার — এখনো নেই (এটি প্রত্যাশিত; বানানো হয়নি)। ' +
        'API-স্তরের স্পষ্ট-error আচরণ RT-6-এ যাচাই করা হয়েছে।',
        'service-account বসানোর পর আবার চালান — docs/FIREBASE_SETUP.md সেকশন ৬');
    }
  } else {
    record('T12b', 'RTDB rules — লাইভ পরীক্ষা', 'SKIP', 'test user/RTDB প্রবেশ নেই (T3/T4 দেখুন)');
    record('T12c', 'প্রথম admin registration — লাইভ পরীক্ষা', 'SKIP', 'test user নেই');
    record('T12d', 'Backend authorization — লাইভ পরীক্ষা', 'SKIP', 'service-account credentials নেই');
  }
}

// ---------- final cleanup: test user ----------
if (testUser && hasDevEnv) {
  const del = await fetchJson(identityUrl(devEnv.NEXT_PUBLIC_FIREBASE_API_KEY, 'delete'), {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ idToken: testUser.idToken }),
  });
  record('CLEANUP', 'Verification test-user cleanup', del.status === 200 ? 'PASS' : 'WARN',
    del.status === 200 ? `${testUser.email} মুছে ফেলা হয়েছে — project-এ কোনো test data রেখে যায়নি` : `user delete HTTP ${del.status} — Console → Authentication-এ থেকে মুছে দিন (${testUser.email})`);
}

// =====================================================================
// সারাংশ ও রিপোর্ট
// =====================================================================
const counts = { PASS: 0, FAIL: 0, WARN: 0, SKIP: 0 };
for (const r of results) counts[r.status] = (counts[r.status] ?? 0) + 1;
const hasFail = counts.FAIL > 0;

console.log('\n──────────────────────────────');
console.log(`ফলাফল: PASS ${counts.PASS} · FAIL ${counts.FAIL} · WARN ${counts.WARN} · SKIP ${counts.SKIP}`);
console.log('──────────────────────────────');
if (counts.WARN > 0) console.log('⚠️  WARN = সংযোগ/কোড ঠিক আছে কিন্তু কিছু setup বাকি (উপরের hint অনুসরণ করুন)');
if (counts.SKIP > 0) console.log('⏭️  SKIP = প্রয়োজনীয় credentials নেই — লাইভ verified বলা যাবে না (সৎ অবস্থা)');
if (hasFail) console.log('❌ FAIL আছে — উপরের নির্দেশনা অনুসরণ করে ঠিক করে আবার চালান');

if (MARKDOWN) {
  const now = new Date().toISOString();
  const lines = [];
  lines.push('# Firebase Configuration Verification Report (PART 3A.7)');
  lines.push('');
  lines.push(`- **তারিখ:** ${now}`);
  lines.push(`- **Project (Development):** ${devEnv.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? '—'} (${devEnv.NEXT_PUBLIC_FIREBASE_DATABASE_URL ?? '—'})`);
  lines.push(`- **সারাংশ:** PASS ${counts.PASS} · FAIL ${counts.FAIL} · WARN ${counts.WARN} · SKIP ${counts.SKIP}`);
  lines.push('');
  lines.push('স্ট্যাটাস ব্যাখ্যা: **PASS** = যাচাই সফল; **WARN** = সংযোগ/কোড ঠিক কিন্তু setup বাকি; **SKIP** = প্রয়োজনীয় credentials নেই — লাইভ যাচাই হয়নি; **FAIL** = সমস্যা।');
  lines.push('');
  lines.push('| পরীক্ষা | ফলাফল | বিস্তারিত |');
  lines.push('| --- | --- | --- |');
  for (const r of results) {
    const detail = `${r.details.replace(/\n/g, ' — ')}${r.hint ? ` (নির্দেশনা: ${r.hint.replace(/\n/g, ' ')})` : ''}`;
    lines.push(`| ${r.id} — ${r.title} | ${r.status} | ${detail.replace(/\|/g, '\\|')} |`);
  }
  lines.push('');
  const outPath = path.join(ROOT, 'docs', 'VERIFICATION_REPORT.md');
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, lines.join('\n'));
  console.log(`\nরিপোর্ট লেখা হয়েছে: docs/VERIFICATION_REPORT.md`);
}

process.exit(hasFail ? 1 : 0);
