/**
 * MadrasahBD — Firebase Admin SDK (SERVER ONLY)
 * ==============================================
 *
 * ⚠️ এই ফাইল শুধুমাত্র server-এ চলবে (`import 'server-only'` — client component
 *    থেকে import করলে build ব্যর্থ হবে)। Service-account private key কখনোই
 *    frontend bundle-এ যাবে না।
 *
 * নিয়ম (PART 3A):
 *   - Web API key দিয়ে Admin SDK চলে না — আলাদা service-account credentials
 *     লাগবেই। যেহেতু সেটি এখনো দেওয়া হয়নি, এই মডিউল credentials ছাড়া কখনো
 *     কোনো key "অনুমান করে" বসায় না; না থাকলে স্পষ্ট FirebaseAdminConfigError।
 *   - Configuration validation-এর pure লজিক: admin-config.ts (tests সেটি import করে)।
 *   - Production-এ এই credentials ".env.production" বা secret-manager-এ থাকবে।
 *     নির্দেশনা: docs/PRODUCTION_CONFIGURATION.md
 */

import 'server-only';
import { cert, getApp, getApps, initializeApp, type App } from 'firebase-admin/app';
import { getAuth, type Auth as AdminAuth } from 'firebase-admin/auth';
import { getDatabase, type Database as AdminDatabase } from 'firebase-admin/database';
import { readFirebaseAdminConfig } from './admin-config';

// Configuration validation + status helpers পুনর্ব্যবহার (server context থেকে)
export {
  FirebaseAdminConfigError,
  readFirebaseAdminConfig,
  isFirebaseAdminConfigured,
  getFirebaseAdminStatusSummary,
  ADMIN_HINT,
} from './admin-config';
export type { FirebaseAdminConfig } from './admin-config';

let cachedAdminApp: App | null = null;
const ADMIN_APP_NAME = 'madrasahbd-admin-sdk';

/**
 * Admin SDK App singleton (server)। Credentials না থাকলে স্পষ্ট error।
 * Duplicate initialization হয় না (getApps চেক + cache)।
 */
export function getFirebaseAdminApp(): App {
  if (cachedAdminApp) return cachedAdminApp;
  const existing = getApps().find((a) => a.name === ADMIN_APP_NAME);
  if (existing) {
    cachedAdminApp = existing;
    return cachedAdminApp;
  }
  const cfg = readFirebaseAdminConfig(process.env as Record<string, string | undefined>);
  const credential = cert({
    projectId: cfg.projectId,
    clientEmail: cfg.clientEmail!,
    privateKey: cfg.privateKey!,
  });
  cachedAdminApp = initializeApp({ credential, databaseURL: cfg.databaseURL }, ADMIN_APP_NAME);
  return cachedAdminApp;
}

/** Admin Authentication service (server)। */
export function getFirebaseAdminAuth(): AdminAuth {
  return getAuth(getFirebaseAdminApp());
}

/** Admin Realtime Database service (server)। */
export function getFirebaseAdminDatabase(): AdminDatabase {
  return getDatabase(getFirebaseAdminApp());
}
