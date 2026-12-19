/**
 * GET /api/firebase/test — Backend Firebase Admin SDK-র মাধ্যমে RTDB access পরীক্ষা।
 *
 *   - Admin SDK configured হলে: _meta/server-test/<timestamp> পাথে লেখে → পড়ে →
 *     যাচাই করে → মুছে ফেলে (কোনো ডেটা রেখে যায় না)।
 *   - Credentials না থাকলে: 503 + স্পষ্ট নির্দেশনা (কোনো fake key বসানো হয় না)।
 */

import { NextResponse } from 'next/server';
import { isFirebaseAdminConfigured, getFirebaseAdminDatabase } from '@/lib/firebase/admin';

export const dynamic = 'force-dynamic';

export async function GET() {
  if (!isFirebaseAdminConfigured()) {
    return NextResponse.json(
      {
        ok: false,
        error: 'ADMIN_SDK_NOT_CONFIGURED',
        message:
          'Backend RTDB access পরীক্ষার জন্য Firebase Admin SDK service-account credentials দরকার। ' +
          'FIREBASE_ADMIN_* env variables অথবা FIREBASE_SERVICE_ACCOUNT_PATH সেট করুন — ' +
          'ধাপে ধাপে নির্দেশনা: docs/FIREBASE_SETUP.md সেকশন ৬।',
      },
      { status: 503, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const testId = `t-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const path = `_meta/server-test/${testId}`;
  const payload = { ok: true, source: 'admin-sdk', timestamp: new Date().toISOString() };

  try {
    const db = getFirebaseAdminDatabase();
    await db.ref(path).set(payload);
    const snap = await db.ref(path).get();
    const readBack = snap.val();
    await db.ref(path).remove();

    const verified = !!readBack && (readBack as { ok?: boolean }).ok === true;
    return NextResponse.json(
      {
        ok: verified,
        mode: 'admin-sdk',
        path,
        written: payload,
        readBack: readBack ?? null,
        cleanedUp: true,
        message: verified
          ? 'Backend Admin SDK দিয়ে RTDB write/read/delete সফল — test data মুছে ফেলা হয়েছে।'
          : 'Write সফল হলেও read-back মিলেনি — যাচাই করুন।',
      },
      { status: verified ? 200 : 500, headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (e) {
    return NextResponse.json(
      { ok: false, error: 'ADMIN_RTDB_ERROR', path, message: `Admin SDK RTDB পরীক্ষা ব্যর্থ: ${(e as Error).message}` },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
