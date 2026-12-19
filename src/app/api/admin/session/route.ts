/**
 * /api/admin/session — Backend authorization (Admin SDK দিয়ে ID token verification)।
 *
 * POST { Authorization: Bearer <Firebase ID token> }
 *   - Admin SDK configured হলে: verifyIdToken() → admins/<uid> চেক →
 *     HMAC-সাইনড httpOnly session cookie সেট → verified তথ্য।
 *   - Admin SDK না থাকলে: 503 + স্পষ্ট ব্যাখ্যা (service-account লাগবে —
 *     এটি প্রত্যাশিত, বানানো credentials বসানো হয় না)।
 *
 * GET  : cookie থেকে session পড়ে (signature যাচাই সহ)।
 * DELETE: লগআউট (cookie মুছে দেয়)।
 */

import { NextResponse } from 'next/server';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { isFirebaseAdminConfigured, getFirebaseAdminAuth, getFirebaseAdminDatabase } from '@/lib/firebase/admin';

export const dynamic = 'force-dynamic';

const COOKIE_NAME = 'mb_admin_session';
const SESSION_TTL_SECONDS = 60 * 60 * 8; // 8 ঘণ্টা

function sessionSecret(): string | null {
  const v = (process.env.SESSION_SECRET ?? '').trim();
  return v.length >= 16 ? v : null;
}

function sign(payload: string, secret: string): string {
  return createHmac('sha256', secret).update(payload).digest('hex');
}

function verifyPayload(payload: string, signature: string, secret: string): boolean {
  const expected = sign(payload, secret);
  try {
    return timingSafeEqual(Buffer.from(signature, 'hex'), Buffer.from(expected, 'hex'));
  } catch {
    return false;
  }
}

function sessionCookie(payload: string, signature: string): string {
  return `${COOKIE_NAME}=${payload}.${signature}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_TTL_SECONDS}`;
}

function clearCookie(): string {
  return `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
}

export async function POST(request: Request) {
  if (!isFirebaseAdminConfigured()) {
    return NextResponse.json(
      {
        ok: false,
        error: 'ADMIN_SDK_NOT_CONFIGURED',
        message:
          'Backend authorization-এর জন্য Firebase Admin SDK service-account credentials দরকার ' +
          '(FIREBASE_ADMIN_PROJECT_ID / FIREBASE_ADMIN_CLIENT_EMAIL / FIREBASE_ADMIN_PRIVATE_KEY অথবা ' +
          'FIREBASE_SERVICE_ACCOUNT_PATH)। এখনো দেওয়া হয়নি — এটি প্রত্যাশিত; কোনো key অনুমান করা হয় না। ' +
          'নির্দেশনা: docs/FIREBASE_SETUP.md সেকশন ৬ ও docs/PRODUCTION_CONFIGURATION.md।',
      },
      { status: 503, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const secret = sessionSecret();
  if (!secret) {
    return NextResponse.json(
      { ok: false, error: 'SESSION_SECRET_MISSING', message: 'SESSION_SECRET env variable (কমপক্ষে 16 অক্ষর) সেট করুন।' },
      { status: 503 }
    );
  }

  const authHeader = request.headers.get('authorization') ?? '';
  const idToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!idToken) {
    return NextResponse.json({ ok: false, error: 'NO_TOKEN', message: 'Authorization: Bearer <ID token> দিন।' }, { status: 401 });
  }

  try {
    const auth = getFirebaseAdminAuth();
    const decoded = await auth.verifyIdToken(idToken, true);
    const uid = decoded.uid;

    const db = getFirebaseAdminDatabase();
    const adminSnap = await db.ref(`admins/${uid}`).get();
    if (!adminSnap.exists()) {
      return NextResponse.json({ ok: false, error: 'NOT_ADMIN', message: 'এই অ্যাকাউন্ট admin নয়।' }, { status: 403 });
    }

    const exp = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;
    const payload = `${uid}.${exp}`;
    const signature = sign(payload, secret);

    const adminRecord = adminSnap.val() as { email?: string; role?: string };
    const res = NextResponse.json(
      { ok: true, verified: true, mode: 'admin-sdk', uid, email: adminRecord.email ?? decoded.email ?? null, role: adminRecord.role ?? 'super-admin' },
      { status: 200 }
    );
    res.headers.set('Set-Cookie', sessionCookie(payload, signature));
    return res;
  } catch (e) {
    return NextResponse.json(
      { ok: false, error: 'TOKEN_INVALID', message: `ID token verification ব্যর্থ: ${(e as Error).message}` },
      { status: 401 }
    );
  }
}

export async function GET(request: Request) {
  const secret = sessionSecret();
  if (!secret) {
    return NextResponse.json({ ok: false, error: 'SESSION_SECRET_MISSING' }, { status: 503 });
  }
  const cookieHeader = request.headers.get('cookie') ?? '';
  const match = new RegExp(`${COOKIE_NAME}=([^;]+)`).exec(cookieHeader);
  if (!match) {
    return NextResponse.json({ ok: false, authenticated: false }, { status: 200 });
  }
  const [payload, signature] = match[1].split('.');
  const parts = payload?.split('.') ?? [];
  if (parts.length !== 2 || !signature || !verifyPayload(payload ?? '', signature, secret)) {
    return NextResponse.json({ ok: false, authenticated: false }, { status: 200 });
  }
  const [uid, expRaw] = parts;
  if (Number(expRaw) < Math.floor(Date.now() / 1000)) {
    return NextResponse.json({ ok: false, authenticated: false, expired: true }, { status: 200 });
  }
  return NextResponse.json({ ok: true, authenticated: true, uid }, { headers: { 'Cache-Control': 'no-store' } });
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true, signedOut: true });
  res.headers.set('Set-Cookie', clearCookie());
  return res;
}
