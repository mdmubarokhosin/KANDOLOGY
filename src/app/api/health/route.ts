/**
 * GET /api/health — Configuration ও connection status (সিক্রেট ছাড়া)।
 *
 * এখানে দেখা যায়:
 *   - অ্যাপ কোন Firebase project-এর সঙ্গে যুক্ত (projectId) — 3A.5-এর
 *     "সঠিক Project ব্যবহার হচ্ছে কি না নিশ্চিত করা" প্রশ্নের উত্তর।
 *   - RTDB ও Authentication reachable কি না।
 *   - Admin SDK configured কি না।
 * কখনোই apiKey/appId/private key-এর মান এখানে আসে না।
 */

import { NextResponse } from 'next/server';
import {
  describeEnvironment,
  getFirebaseClientConfig,
  getFirebaseConfigWarnings,
} from '@/lib/firebase/config';
import { checkFirebaseConnection } from '@/lib/firebase/database';
import { getFirebaseAdminStatusSummary } from '@/lib/firebase/admin';
import { isAnalyticsEnabled } from '@/lib/firebase/client';

export const dynamic = 'force-dynamic';

export async function GET() {
  const envName = describeEnvironment();

  const check = await checkFirebaseConnection();

  let clientSummary: Record<string, unknown>;
  if (check.config) {
    clientSummary = {
      configured: true,
      projectId: check.config.projectId,
      authDomain: check.config.authDomain,
      databaseURL: check.config.databaseURL,
      measurementIdPresent: !!check.config.measurementId,
      analyticsEnabled: isAnalyticsEnabled(),
      warnings: getFirebaseConfigWarnings(check.config),
    };
  } else {
    clientSummary = {
      configured: false,
      configError: check.configError,
      missingVariables: check.configMissing,
      hint: check.configHint,
    };
  }

  const payload = {
    service: 'MadrasahBD',
    nodeEnv: envName,
    timestamp: new Date().toISOString(),
    firebaseClient: clientSummary,
    firebaseAdmin: getFirebaseAdminStatusSummary(),
    connection: {
      realtimeDatabase: check.rtdb,
      authentication: check.auth,
    },
    policy: {
      firestoreUsed: false,
      storageUsed: false,
      analyticsUsed: isAnalyticsEnabled(),
      note: 'Firestore ও Firebase Storage কখনো initialize করা হয় না (PART 3A.6)।',
    },
    docs: {
      setup: 'docs/FIREBASE_SETUP.md',
      production: 'docs/PRODUCTION_CONFIGURATION.md',
    },
  };

  const statusCode = check.config && check.rtdb?.reachable ? 200 : 503;
  return NextResponse.json(payload, {
    status: statusCode,
    headers: { 'Cache-Control': 'no-store' },
  });
}
