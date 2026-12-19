/**
 * MadrasahBD — Firebase Realtime Database connection checks
 * ==========================================================
 *
 * নিয়ম (PART 3A):
 *   - ভুল RTDB URL / ভুল Firebase Project ID হলে connection failure সঠিকভাবে
 *     শনাক্ত ও শ্রেণিবদ্ধ (classify) করা হয়।
 *   - এই মডিউল শুধু REST probe ব্যবহার করে (fetch) — Firebase SDK লাগে না,
 *     তাই server ও browser দুই জায়গাতেই এবং verification script-এও চলে।
 *   - কোনো লেখা probe-এর সময় সাইলেন্টলি ডেটা রাখে না: পরীক্ষার লেখা শুধু
 *     _meta/connection-test পাথে হয় এবং শেষে মুছে ফেলা হয় (verify script দেখুন)।
 */

import { getFirebaseClientConfig, getFirebaseConfigWarnings, type FirebaseClientConfig } from './config';

export type RtdbProbeCode =
  | 'OK' // DB পৌঁছানো যাচ্ছে এবং (shallow) read অনুমোদিত
  | 'RTDB_REACHABLE_AUTH_REQUIRED' // DB পৌঁছানো যাচ্ছে, কিন্তু rules-এ auth লাগবে (নিরাপদ ডিফল্ট)
  | 'INVALID_RTDB_URL' // URL ভুল / DB তৈরি নেই / ভিন্ন project
  | 'PROJECT_MISMATCH' // databaseURL ও projectId ভিন্ন project-এর মনে হচ্ছে
  | 'NETWORK_ERROR' // DNS/offline/timeout
  | 'UNKNOWN'; // অন্য কিছু

export interface RtdbProbeResult {
  ok: boolean;
  reachable: boolean;
  code: RtdbProbeCode;
  httpStatus: number | null;
  message: string;
  hint: string;
}

export interface AuthProbeResult {
  reachable: boolean;
  code: 'AUTH_REACHABLE' | 'API_KEY_INVALID' | 'NETWORK_ERROR' | 'UNKNOWN';
  httpStatus: number | null;
  message: string;
  hint: string;
}

function normalizeDatabaseUrl(url: string): string {
  return url.trim().replace(/\/+$/, '');
}

async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs: number): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

/**
 * RTDB reachability probe: GET {databaseURL}/.json?shallow=true
 *
 * শ্রেণিবিন্যাস:
 *   - 200 → OK (read অনুমোদিত; rules খোলা হলেও এটি শুধু shallow মেটাডেটা)
 *   - 401/403 → RTDB_REACHABLE_AUTH_REQUIRED (rules ভালোভাবে বসা আছে — এটি error নয়)
 *   - 404 → INVALID_RTDB_URL (ভুল URL, ভুল region বা এই project-এ RTDB তৈরি হয়নি)
 *   - DNS/network ব্যর্থ → hostname দেখে INVALID_RTDB_URL না হলে NETWORK_ERROR
 */
export async function probeRtdb(databaseURL: string, timeoutMs = 8000): Promise<RtdbProbeResult> {
  const base = normalizeDatabaseUrl(databaseURL);
  if (!/^https:\/\/.+/i.test(base)) {
    return {
      ok: false,
      reachable: false,
      code: 'INVALID_RTDB_URL',
      httpStatus: null,
      message: 'databaseURL বৈধ https URL নয়।',
      hint: 'Firebase Console → Realtime Database থেকে সঠিক URL নিন।',
    };
  }

  let res: Response;
  try {
    res = await fetchWithTimeout(`${base}/.json?shallow=true`, { method: 'GET', headers: { Accept: 'application/json' } }, timeoutMs);
  } catch (e) {
    const msg = (e as Error)?.message ?? 'network error';
    const looksFirebase = /firebasedatabase\.app|firebaseio\.com/i.test(base);
    return {
      ok: false,
      reachable: false,
      code: looksFirebase ? 'NETWORK_ERROR' : 'INVALID_RTDB_URL',
      httpStatus: null,
      message: looksFirebase
        ? `Realtime Database-এ সংযোগ ব্যর্থ: ${msg} (network/DNS/timeout)`
        : `RTDB URL-এর hostname অজানা বা ভুল: ${msg}`,
      hint: looksFirebase
        ? 'ইন্টারনেট/ফায়ারওয়াল চেক করুন; asia-southeast1-এর URL-এ DNS রেজলভ হচ্ছে কি না দেখুন।'
        : 'databaseURL হুবহু Firebase Console থেকে কপি করা হয়েছে কি না যাচাই করুন।',
    };
  }

  if (res.status === 200) {
    const text = await res.text();
    if (/permission_denied/i.test(text)) {
      return {
        ok: false,
        reachable: true,
        code: 'RTDB_REACHABLE_AUTH_REQUIRED',
        httpStatus: res.status,
        message: 'RTDB পৌঁছানো যাচ্ছে; rules-এ auth প্রয়োজন (নিরাপদ ডিফল্ট)।',
        hint: 'সাইন-ইন করা ব্যবহারকারী হিসেবে read/write করুন বা Admin SDK ব্যবহার করুন।',
      };
    }
    return {
      ok: true,
      reachable: true,
      code: 'OK',
      httpStatus: res.status,
      message: 'Realtime Database-এ সংযোগ সফল (unauthenticated shallow read অনুমোদিত)।',
      hint: 'নিরাপত্তার জন্য database.rules.json deploy করা আছে কি না যাচাই করুন।',
    };
  }

  if (res.status === 401 || res.status === 403) {
    return {
      ok: true, // সংযোগ ঠিক আছে; শুধু অনুমোদন লাগবে — এটি নিরাপদ অবস্থা
      reachable: true,
      code: 'RTDB_REACHABLE_AUTH_REQUIRED',
      httpStatus: res.status,
      message: `Realtime Database পাওয়া যাচ্ছে (HTTP ${res.status}) — rules অনুযায়ী authentication প্রয়োজন।`,
      hint: 'সাইন-ইন করা ব্যবহারকারী/Admin SDK দিয়ে read/write করুন।',
    };
  }

  if (res.status === 404) {
    return {
      ok: false,
      reachable: false,
      code: 'INVALID_RTDB_URL',
      httpStatus: res.status,
      message: 'RTDB URL ভুল অথবা এই project-এ Realtime Database তৈরি করা হয়নি (HTTP 404)।',
      hint: 'Firebase Console → Realtime Database খুলে DB তৈরি আছে কি না এবং URL হুবহু মিলছে কি না দেখুন।',
    };
  }

  return {
    ok: false,
    reachable: false,
    code: 'UNKNOWN',
    httpStatus: res.status,
    message: `অপ্রত্যাশিত সাড়া (HTTP ${res.status})।`,
    hint: 'databaseURL ও RTDB region যাচাই করুন।',
  };
}

/**
 * Firebase Authentication reachability probe (REST):
 * ইচ্ছাকৃত ভুল credential দিয়ে sign-in চেষ্টা —
 *   - 400 + INVALID_LOGIN_CREDENTIALS/EMAIL_NOT_FOUND/INVALID_PASSWORD ⇒ service চলছে, key গ্রহণযোগ্য।
 *   - 400 + API key invalid ⇒ configuration ভুল।
 * কোনো বাস্তব অ্যাকাউন্ট তৈরি বা প্রভাবিত হয় না।
 */
export async function probeFirebaseAuth(apiKey: string, timeoutMs = 8000): Promise<AuthProbeResult> {
  const url = `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${encodeURIComponent(apiKey)}`;
  let res: Response;
  try {
    res = await fetchWithTimeout(
      url,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'connection-probe@invalid.invalid', password: 'invalid-probe-password', returnSecureToken: false }),
      },
      timeoutMs
    );
  } catch (e) {
    const msg = (e as Error)?.message ?? 'network error';
    return { reachable: false, code: 'NETWORK_ERROR', httpStatus: null, message: `Authentication service-এ পৌঁছানো যায়নি: ${msg}`, hint: 'নেটওয়ার্ক/ফায়ারওয়াল চেক করুন।' };
  }

  const body = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
  const errCode = body?.error?.message ?? '';

  if (res.status === 400 && /INVALID_LOGIN_CREDENTIALS|EMAIL_NOT_FOUND|INVALID_PASSWORD|EMAIL_EXISTS/i.test(errCode)) {
    return {
      reachable: true,
      code: 'AUTH_REACHABLE',
      httpStatus: res.status,
      message: 'Firebase Authentication service চলছে এবং API key গ্রহণযোগ্য (ভুল credential-এ স্বাভাবিক rejection পাওয়া গেছে)।',
      hint: 'Email/Password sign-in ব্যবহারের জন্য Console-এ Authentication → Sign-in method → Email/Password enable আছে কি না দেখুন।',
    };
  }

  if (/API_KEY|INVALID_API_KEY|PROJECT_NOT_FOUND/i.test(errCode)) {
    return { reachable: true, code: 'API_KEY_INVALID', httpStatus: res.status, message: `API key অবৈধ বা project পাওয়া যায়নি (${errCode})।`, hint: 'NEXT_PUBLIC_FIREBASE_API_KEY হুবহু Firebase Console থেকে কপি করুন।' };
  }

  return { reachable: false, code: 'UNKNOWN', httpStatus: res.status, message: `Authentication probe ব্যর্থ (HTTP ${res.status}, ${errCode || 'no code'})।`, hint: 'Firebase Console-এ Authentication status দেখুন।' };
}

export interface FullConnectionCheck {
  config: FirebaseClientConfig | null;
  configError: string | null;
  configMissing: string[];
  configHint: string;
  warnings: string[];
  rtdb: RtdbProbeResult | null;
  auth: AuthProbeResult | null;
}

/**
 * সম্পূর্ণ connection check: configuration → RTDB probe → Auth probe।
 * /firebase-status পেজ ও /api/health এবং verify script — সবাই এটি ব্যবহার করে।
 */
export async function checkFirebaseConnection(timeoutMs = 8000): Promise<FullConnectionCheck> {
  const blank: FullConnectionCheck = {
    config: null,
    configError: null,
    configMissing: [],
    configHint: '',
    warnings: [],
    rtdb: null,
    auth: null,
  };
  let config: FirebaseClientConfig;
  try {
    config = getFirebaseClientConfig();
  } catch (e) {
    const err = e as { code?: string; message?: string; missing?: string[]; hint?: string };
    blank.configError = `[${err.code ?? 'CONFIG_ERROR'}] ${err.message ?? (e as Error).message}`;
    blank.configMissing = err.missing ?? [];
    blank.configHint = err.hint ?? '';
    return blank;
  }

  blank.config = config;
  blank.warnings = getFirebaseConfigWarnings(config);

  const mismatch = blank.warnings.find((w) => w.includes('databaseURL-এ'));
  const [rtdb, auth] = await Promise.all([probeRtdb(config.databaseURL, timeoutMs), probeFirebaseAuth(config.apiKey, timeoutMs)]);

  blank.rtdb = mismatch
    ? { ...rtdb, code: rtdb.ok && rtdb.code === 'OK' ? 'PROJECT_MISMATCH' : rtdb.code }
    : rtdb;
  blank.auth = auth;
  return blank;
}
