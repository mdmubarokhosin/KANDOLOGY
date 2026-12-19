/**
 * POST /api/admin/bootstrap — First Admin Registration-এর server-side গেট।
 *
 * Body: { email, password, setupToken }
 *
 * ব্যবহার:
 *   - ADMIN_SETUP_TOKEN যাচাই হয় server-এ (env) — ইচ্ছাকৃত প্রথম admin রেজিস্ট্রেশন
 *     ছাড়া কেউ এই প্রবাহ ব্যবহার করতে পারবে না।
 *   - Admin SDK configured থাকলে (service-account credentials) server নিজেই Auth
 *     user তৈরি করে ও RTDB-তে admins/<uid> লেখে → mode: "admin-sdk"।
 *   - Admin SDK না থাকলে (যেমন বর্তমান Development setup) token যাচাই করে
 *     mode: "client-bootstrap" ফেরত দেয় — client তখন Firebase Auth SDK দিয়ে
 *     user তৈরি করে; RTDB rules (database.rules.json) প্রথম admin ছাড়া লেখা
 *     আটকে দেয়।
 */

import { NextResponse } from 'next/server';
import { createHash, timingSafeEqual } from 'node:crypto';
import { isFirebaseAdminConfigured, readFirebaseAdminConfig, getFirebaseAdminAuth, getFirebaseAdminDatabase } from '@/lib/firebase/admin';

export const dynamic = 'force-dynamic';

const SETUP_DOC_HINT =
  'ADMIN_SETUP_TOKEN env variable-এর মান এখানে বসান (development: .env.development, ' +
  'production: .env.production বা platform environment settings)। নির্দেশনা: docs/FIREBASE_SETUP.md সেকশন ৫।';

function constantTimeEquals(a: string, b: string): boolean {
  const ha = createHash('sha256').update(a).digest();
  const hb = createHash('sha256').update(b).digest();
  return timingSafeEqual(ha, hb);
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export async function POST(request: Request) {
  let body: { email?: string; password?: string; setupToken?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: 'BAD_REQUEST', message: 'বৈধ JSON body পাওয়া যায়নি।' }, { status: 400 });
  }

  const email = String(body.email ?? '').trim();
  const password = String(body.password ?? '');
  const setupToken = String(body.setupToken ?? '');

  if (!isValidEmail(email)) {
    return NextResponse.json({ ok: false, error: 'BAD_REQUEST', message: 'বৈধ ইমেইল দিন।' }, { status: 400 });
  }
  if (password.length < 6) {
    return NextResponse.json({ ok: false, error: 'WEAK_PASSWORD', message: 'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।' }, { status: 400 });
  }

  const expectedToken = (process.env.ADMIN_SETUP_TOKEN ?? '').trim();
  if (expectedToken === '') {
    return NextResponse.json(
      { ok: false, error: 'SETUP_TOKEN_NOT_CONFIGURED', message: 'Server-এ ADMIN_SETUP_TOKEN সেট করা হয়নি। ' + SETUP_DOC_HINT },
      { status: 503 }
    );
  }
  if (setupToken.length === 0 || !constantTimeEquals(setupToken, expectedToken)) {
    return NextResponse.json(
      { ok: false, error: 'SETUP_TOKEN_INVALID', message: 'Admin Setup Token সঠিক নয়। ' + SETUP_DOC_HINT },
      { status: 403 }
    );
  }

  // ---- Admin SDK configured থাকলে: সম্পূর্ণ কাজ server-এ ----
  if (isFirebaseAdminConfigured()) {
    try {
      readFirebaseAdminConfig(process.env as Record<string, string | undefined>); // গঠন যাচাই
      const db = getFirebaseAdminDatabase();
      const adminsSnap = await db.ref('admins').get();
      if (adminsSnap.exists()) {
        return NextResponse.json(
          { ok: false, error: 'ALREADY_REGISTERED', message: 'প্রথম admin ইতিমধ্যে রেজিস্টার হয়ে গেছে — এখন লগইন করুন।' },
          { status: 409 }
        );
      }

      const auth = getFirebaseAdminAuth();
      const user = await auth.createUser({ email, password, emailVerified: false, disabled: false });
      await db.ref(`admins/${user.uid}`).set({
        email,
        role: 'super-admin',
        createdAt: new Date().toISOString(),
      });

      return NextResponse.json(
        { ok: true, mode: 'admin-sdk', uid: user.uid, message: 'প্রথম admin সফলভাবে তৈরি হয়েছে। এখন লগইন করুন।' },
        { status: 201 }
      );
    } catch (e) {
      const msg = (e as Error)?.message ?? '';
      if (/email-already-exists|EMAIL_EXISTS/i.test(msg)) {
        return NextResponse.json(
          { ok: false, error: 'EMAIL_IN_USE', message: 'এই ইমেইলে অ্যাকাউন্ট আছে। প্রথম admin হলে লগইন করে দেখুন; নইলে ভিন্ন ইমেইল ব্যবহার করুন।' },
          { status: 409 }
        );
      }
      return NextResponse.json(
        { ok: false, error: 'ADMIN_SDK_ERROR', message: `Admin SDK দিয়ে রেজিস্ট্রেশন ব্যর্থ: ${msg}` },
        { status: 500 }
      );
    }
  }

  // ---- Admin SDK নেই: client-bootstrap mode (Development প্রবাহ) ----
  return NextResponse.json(
    {
      ok: true,
      mode: 'client-bootstrap',
      message:
        'Setup token যাচাই সফল। Admin SDK credentials নেই, তাই অ্যাকাউন্ট তৈরি হবে client-এ Firebase Auth SDK দিয়ে; ' +
        'RTDB Security Rules নিশ্চিত করবে যে কেবল প্রথম admin-ই admins/<uid> লিখতে পারে। ' +
        'Production-এ service-account বসিয়ে server-side রেজিস্ট্রেশন চালু করুন (docs/PRODUCTION_CONFIGURATION.md)।',
    },
    { status: 200, headers: { 'Cache-Control': 'no-store' } }
  );
}
