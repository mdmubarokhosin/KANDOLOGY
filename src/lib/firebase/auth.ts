/**
 * MadrasahBD — Admin Authentication helpers (client)
 * ===================================================
 *
 * Admin Login ও First Admin Registration প্রবাহ (PART 3A.3 #3):
 *
 *   প্রথম admin রেজিস্ট্রেশন (Fresh installation):
 *     1. /admin/register ফর্মে email + password + Admin Setup Token দিয়ে জমা দিলে
 *        server API (/api/admin/bootstrap) প্রথমে ADMIN_SETUP_TOKEN যাচাই করে।
 *     2. তারপর দুইভাবে হতে পারে:
 *        - mode "client-bootstrap" (Admin SDK credentials না থাকলে — যেমন
 *          বর্তমান Development setup): client নিজে createUserWithEmailAndPassword
 *          চালায় এবং RTDB-তে admins/<uid> লেখে। RTDB rules (database.rules.json)
 *          নিশ্চিত করে যে /admins ফাঁকা থাকলেই কেবল প্রথম admin লেখা সম্ভব।
 *        - mode "admin-sdk" (service-account থাকলে): server নিজেই user তৈরি করে
 *          ও admins/<uid> লেখে — client-এর আর কিছু করা লাগে না।
 *
 *   Admin Login:
 *     signInWithEmailAndPassword → admins/<uid> আছে কি না চেক → না থাকলে
 *     সাইনআউট + স্পষ্ট error (যেন সাধারণ user admin panel-এ ঢুকতে না পারে)।
 *
 * নিরাপত্তা: প্রকৃত authorization নিশ্চিত হয় RTDB Security Rules ও (production-এ)
 * backend Admin SDK verification দিয়ে — client-side চেক শুধু UX-এর জন্য।
 */

import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import { get, ref, set } from 'firebase/database';
import { getFirebaseAuth, getFirebaseDatabase } from './client';
import type { User } from 'firebase/auth';

export class AdminAuthError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = 'AdminAuthError';
    this.code = code;
  }
}

/** RTDB-তে এই user-এর admin record আছে কি না (rules: নিজের record পড়া যায়)। */
export async function isAdminUser(uid: string): Promise<boolean> {
  const db = getFirebaseDatabase();
  const snap = await get(ref(db, `admins/${uid}`));
  return snap.exists();
}

/** Admin হিসেবে সাইন-ইন। Admin record না থাকলে সাইনআউট করে error। */
export async function adminSignIn(email: string, password: string): Promise<User> {
  const auth = getFirebaseAuth();
  let user: User;
  try {
    const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
    user = cred.user;
  } catch (e) {
    const code = (e as { code?: string })?.code ?? 'unknown';
    if (/invalid-credential|wrong-password|user-not-found|invalid-email/i.test(code)) {
      throw new AdminAuthError('INVALID_CREDENTIALS', 'ইমেইল অথবা পাসওয়ার্ড সঠিক নয়।');
    }
    if (/too-many-requests/i.test(code)) {
      throw new AdminAuthError('TOO_MANY_ATTEMPTS', 'অনেকবার ভুল চেষ্টা হয়েছে। কিছুক্ষণ পরে আবার চেষ্টা করুন।');
    }
    if (/network/i.test(code)) {
      throw new AdminAuthError('NETWORK', 'নেটওয়ার্ক সমস্যা — ইন্টারনেট সংযোগ পরীক্ষা করুন।');
    }
    throw new AdminAuthError(code, `লগইন ব্যর্থ হয়েছে (${code})।`);
  }

  const admin = await isAdminUser(user.uid);
  if (!admin) {
    await signOut(auth);
    throw new AdminAuthError('NOT_ADMIN', 'এই অ্যাকাউন্টটি admin নয়। প্রথম admin রেজিস্ট্রেশন সম্পন্ন হয়েছে কি না দেখুন।');
  }
  return user;
}

export interface BootstrapCheckResult {
  /** server কী বলল — admin-sdk হলে কাজ সেখানেই শেষ। */
  mode: 'admin-sdk' | 'client-bootstrap';
  message: string;
}

/**
 * First Admin Registration — ধাপ ১: server-এ setup token যাচাই।
 * server যাচাই করে ADMIN_SETUP_TOKEN ও (admin-sdk mode হলে) পুরো রেজিস্ট্রেশন সম্পন্ন করে।
 */
export async function checkAdminBootstrap(email: string, password: string, setupToken: string): Promise<BootstrapCheckResult> {
  let res: Response;
  try {
    res = await fetch('/api/admin/bootstrap', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: email.trim(), password, setupToken: setupToken.trim() }),
    });
  } catch (e) {
    throw new AdminAuthError('NETWORK', `Server-এ সংযোগ ব্যর্থ: ${(e as Error).message}`);
  }

  const body = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    mode?: string;
    error?: string;
    message?: string;
    uid?: string;
  };

  if (!res.ok || !body.ok) {
    const errCode = body.error ?? `HTTP_${res.status}`;
    if (errCode === 'SETUP_TOKEN_INVALID') {
      throw new AdminAuthError(errCode, 'Admin Setup Token সঠিক নয়। এটি server-এর ADMIN_SETUP_TOKEN env variable-এর মান।');
    }
    if (errCode === 'ALREADY_REGISTERED') {
      throw new AdminAuthError(errCode, 'প্রথম admin রেজিস্ট্রেশন ইতিমধ্যে সম্পন্ন। এখন সরাসরি লগইন করুন।');
    }
    if (errCode === 'ADMIN_SDK_NOT_CONFIGURED' && body.mode === 'admin-sdk') {
      throw new AdminAuthError(errCode, body.message ?? 'Admin SDK configured নয় — server-side রেজিস্ট্রেশন সম্ভব নয়।');
    }
    throw new AdminAuthError(errCode, body.message ?? `Bootstrap যাচাই ব্যর্থ (${errCode})।`);
  }

  return {
    mode: body.mode === 'admin-sdk' ? 'admin-sdk' : 'client-bootstrap',
    message: body.message ?? 'Setup token যাচাই সফল।',
  };
}

/**
 * First Admin Registration — ধাপ ২ (client-bootstrap mode):
 * Auth user তৈরি + RTDB-তে admins/<uid> লেখা। rules প্রথম admin ছাড়া লেখা বন্ধ রাখে।
 */
export async function createFirstAdminUser(email: string, password: string): Promise<User> {
  const auth = getFirebaseAuth();
  let user: User;
  try {
    const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
    user = cred.user;
  } catch (e) {
    const code = (e as { code?: string })?.code ?? 'unknown';
    if (/email-already-in-use/i.test(code)) {
      throw new AdminAuthError('EMAIL_IN_USE', 'এই ইমেইল দিয়ে অ্যাকাউন্ট আছে। যদি এটিই প্রথম admin হয়, লগইন করে দেখুন; নইলে ভিন্ন ইমেইল ব্যবহার করুন।');
    }
    if (/weak-password/i.test(code)) {
      throw new AdminAuthError('WEAK_PASSWORD', 'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।');
    }
    if (/network/i.test(code)) {
      throw new AdminAuthError('NETWORK', 'নেটওয়ার্ক সমস্যা — ইন্টারনেট সংযোগ পরীক্ষা করুন।');
    }
    throw new AdminAuthError(code, `অ্যাকাউন্ট তৈরি ব্যর্থ (${code})।`);
  }

  const db = getFirebaseDatabase();
  try {
    await set(ref(db, `admins/${user.uid}`), {
      email: email.trim(),
      role: 'super-admin',
      createdAt: new Date().toISOString(),
    });
  } catch (e) {
    await signOut(auth);
    const msg = (e as Error)?.message ?? '';
    if (/permission_denied|permission/i.test(msg)) {
      throw new AdminAuthError(
        'REGISTRATION_CLOSED',
        'RTDB rules অনুযায়ী নতুন admin যোগ করা বন্ধ — প্রথম admin ইতিমধ্যে রেজিস্টার হয়ে গেছে। লগইন করুন।'
      );
    }
    throw new AdminAuthError('DB_WRITE_FAILED', `admin record লেখা যায়নি: ${msg}`);
  }
  return user;
}

/** সম্পূর্ণ client-bootstrap প্রবাহ: যাচাই → user তৈরি → admins লেখা। */
export async function registerFirstAdmin(email: string, password: string, setupToken: string): Promise<'admin-sdk' | 'client-bootstrap'> {
  const check = await checkAdminBootstrap(email, password, setupToken);
  if (check.mode === 'admin-sdk') {
    return 'admin-sdk';
  }
  await createFirstAdminUser(email, password);
  return 'client-bootstrap';
}

/** সাইনআউট। */
export async function adminSignOut(): Promise<void> {
  await signOut(getFirebaseAuth());
}
