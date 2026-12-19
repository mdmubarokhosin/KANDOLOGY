/**
 * MadrasahBD — Firebase Admin SDK configuration validation (pure logic)
 * ======================================================================
 *
 * ⚠️ ব্যবহার-নিয়ম: প্রকৃত Admin SDK initialization শুধু `admin.ts` (server-only)
 *    থেকে হবে। এই ফাইলে শুধু configuration পড়া/যাচাই করার pure লজিক আছে —
 *    যেন verification script ও tests এটি import করে প্রকৃত কোড পরীক্ষা করতে
 *    পারে (কোনো credentials এখানে বানানো হয় না)।
 *
 * সমর্থিত configuration (যেকোনো একটি):
 *   (ক) env ত্রয়ী: FIREBASE_ADMIN_PROJECT_ID + FIREBASE_ADMIN_CLIENT_EMAIL +
 *       FIREBASE_ADMIN_PRIVATE_KEY   (প্রস্তাবিত)
 *   (খ) service-account JSON ফাইল: FIREBASE_SERVICE_ACCOUNT_PATH=/abs/path.json
 *       (অথবা GOOGLE_APPLICATION_CREDENTIALS)
 *
 * ধাপে ধাপে নির্দেশনা: docs/FIREBASE_SETUP.md (সেকশন ৬) ও
 * docs/PRODUCTION_CONFIGURATION.md
 */

import { readFileSync } from 'node:fs';

export type FirebaseAdminConfigErrorCode = 'ADMIN_MISSING_CONFIG' | 'ADMIN_INVALID_CONFIG';

export class FirebaseAdminConfigError extends Error {
  code: FirebaseAdminConfigErrorCode;
  missing: string[];
  hint: string;

  constructor(code: FirebaseAdminConfigErrorCode, message: string, missing: string[], hint: string) {
    super(message);
    this.name = 'FirebaseAdminConfigError';
    this.code = code;
    this.missing = missing;
    this.hint = hint;
  }
}

export interface FirebaseAdminConfig {
  projectId: string;
  clientEmail: string | null;
  /** \\n স্বাভাবিক করা (env var-এ multiline key এক লাইনে \n escape হয়ে থাকে)। */
  privateKey: string | null;
  /** RTDB URL — FIREBASE_ADMIN_DATABASE_URL, নইলে NEXT_PUBLIC_FIREBASE_DATABASE_URL থেকে। */
  databaseURL: string;
  /** কোন পদ্ধতি ব্যবহার হলো — diagnostics-এর জন্য। */
  source: 'env-credentials' | 'service-account-file';
}

export const ADMIN_HINT =
  'Firebase Console → Project settings → Service accounts → Generate new private key → JSON ফাইলটি ' +
  'নিরাপদ জায়গায় রাখুন (কখনো git/ZIP/frontend-এ দেবেন না)। বিকল্প: FIREBASE_SERVICE_ACCOUNT_PATH। ' +
  'ধাপে ধাপে নির্দেশনা: docs/FIREBASE_SETUP.md (সেকশন ৬) ও docs/PRODUCTION_CONFIGURATION.md';

export type EnvLike = Record<string, string | undefined>;

function isEmpty(v: string | undefined | null): boolean {
  return v === undefined || v === null || String(v).trim() === '';
}

/**
 * Environment থেকে Admin SDK configuration পড়ে (credentials বানায় না!)।
 * না থাকলে FirebaseAdminConfigError — কোনো placeholder/fake key কখনো বসে না।
 */
export function readFirebaseAdminConfig(env: EnvLike): FirebaseAdminConfig {
  const serviceAccountPath = (env.FIREBASE_SERVICE_ACCOUNT_PATH ?? '').trim();

  if (serviceAccountPath !== '') {
    // (খ) Service-account JSON ফাইল পদ্ধতি
    let raw: string;
    let json: { project_id?: string; client_email?: string; private_key?: string };
    try {
      raw = readFileSync(serviceAccountPath, 'utf8');
    } catch (e) {
      throw new FirebaseAdminConfigError(
        'ADMIN_INVALID_CONFIG',
        `Service-account file পড়া যায়নি: ${serviceAccountPath} (${(e as Error).message})`,
        [serviceAccountPath],
        ADMIN_HINT
      );
    }
    try {
      json = JSON.parse(raw);
    } catch {
      throw new FirebaseAdminConfigError(
        'ADMIN_INVALID_CONFIG',
        `Service-account file বৈধ JSON নয়: ${serviceAccountPath}`,
        [serviceAccountPath],
        ADMIN_HINT
      );
    }
    if (!json.project_id || !json.client_email || !json.private_key) {
      throw new FirebaseAdminConfigError(
        'ADMIN_INVALID_CONFIG',
        `Service-account file-এ project_id / client_email / private_key নেই: ${serviceAccountPath}`,
        [serviceAccountPath],
        ADMIN_HINT
      );
    }
    const databaseURL = (env.FIREBASE_ADMIN_DATABASE_URL ?? env.NEXT_PUBLIC_FIREBASE_DATABASE_URL ?? '').trim();
    if (isEmpty(databaseURL)) {
      throw new FirebaseAdminConfigError(
        'ADMIN_MISSING_CONFIG',
        'FIREBASE_ADMIN_DATABASE_URL (অথবা NEXT_PUBLIC_FIREBASE_DATABASE_URL) খালি — Admin SDK-র RTDB সংযোগের জন্য দরকার।',
        ['FIREBASE_ADMIN_DATABASE_URL'],
        ADMIN_HINT
      );
    }
    return {
      projectId: String(json.project_id),
      clientEmail: String(json.client_email),
      privateKey: String(json.private_key).replace(/\\n/g, '\n'),
      databaseURL,
      source: 'service-account-file',
    };
  }

  // (ক) env ত্রয়ী পদ্ধতি
  const missing: string[] = [];
  if (isEmpty(env.FIREBASE_ADMIN_PROJECT_ID)) missing.push('FIREBASE_ADMIN_PROJECT_ID');
  if (isEmpty(env.FIREBASE_ADMIN_CLIENT_EMAIL)) missing.push('FIREBASE_ADMIN_CLIENT_EMAIL');
  if (isEmpty(env.FIREBASE_ADMIN_PRIVATE_KEY)) missing.push('FIREBASE_ADMIN_PRIVATE_KEY');

  if (missing.length > 0) {
    throw new FirebaseAdminConfigError(
      'ADMIN_MISSING_CONFIG',
      'Firebase Admin SDK credentials পাওয়া যায়নি। অনুপস্থিত: ' + missing.join(', ') +
        '। (নোট: Firebase Web API key দিয়ে Admin SDK চলে না — এটি প্রত্যাশিত।)',
      missing,
      ADMIN_HINT
    );
  }

  const projectId = String(env.FIREBASE_ADMIN_PROJECT_ID).trim();
  const clientEmail = String(env.FIREBASE_ADMIN_CLIENT_EMAIL).trim();
  const privateKey = String(env.FIREBASE_ADMIN_PRIVATE_KEY).replace(/\\n/g, '\n').trim();

  if (!/^firebase-adminsdk-.*@.*\.iam\.gserviceaccount\.com$/i.test(clientEmail)) {
    throw new FirebaseAdminConfigError(
      'ADMIN_INVALID_CONFIG',
      `FIREBASE_ADMIN_CLIENT_EMAIL গঠন ঠিক নয় (firebase-adminsdk-...@PROJECT.iam.gserviceaccount.com হওয়া উচিত): "${clientEmail}"`,
      ['FIREBASE_ADMIN_CLIENT_EMAIL'],
      ADMIN_HINT
    );
  }
  if (!privateKey.includes('BEGIN PRIVATE KEY')) {
    throw new FirebaseAdminConfigError(
      'ADMIN_INVALID_CONFIG',
      'FIREBASE_ADMIN_PRIVATE_KEY বৈধ PK মনে হচ্ছে না ("-----BEGIN PRIVATE KEY-----" থাকা চাই)। ' +
        'ফাইলের key-টি হুবহু (header সহ) env-এ বসান; newline গুলো \\n হিসেবে।',
      ['FIREBASE_ADMIN_PRIVATE_KEY'],
      ADMIN_HINT
    );
  }

  const databaseURL = (env.FIREBASE_ADMIN_DATABASE_URL ?? env.NEXT_PUBLIC_FIREBASE_DATABASE_URL ?? '').trim();
  if (isEmpty(databaseURL)) {
    throw new FirebaseAdminConfigError(
      'ADMIN_MISSING_CONFIG',
      'FIREBASE_ADMIN_DATABASE_URL (অথবা NEXT_PUBLIC_FIREBASE_DATABASE_URL) খালি — Admin SDK-র RTDB সংযোগের জন্য দরকার।',
      ['FIREBASE_ADMIN_DATABASE_URL'],
      ADMIN_HINT
    );
  }

  return { projectId, clientEmail, privateKey, databaseURL, source: 'env-credentials' };
}

/** Admin SDK configured কি না — throw না করে true/false (health endpoint ব্যবহার করে)। */
export function isFirebaseAdminConfigured(env: EnvLike = process.env as EnvLike): boolean {
  const hasFile = !isEmpty(env.FIREBASE_SERVICE_ACCOUNT_PATH ?? '');
  const hasTriple =
    !isEmpty(env.FIREBASE_ADMIN_PROJECT_ID) &&
    !isEmpty(env.FIREBASE_ADMIN_CLIENT_EMAIL) &&
    !isEmpty(env.FIREBASE_ADMIN_PRIVATE_KEY);
  if (!hasFile && !hasTriple) return false;
  try {
    readFirebaseAdminConfig(env);
    return true;
  } catch {
    return false;
  }
}

/** Admin configuration-এর সারাংশ (সিক্রেট ছাড়া — health/diagnostics-এ ব্যবহার)। */
export function getFirebaseAdminStatusSummary(
  env: EnvLike = process.env as EnvLike
): {
  configured: boolean;
  source: string | null;
  projectId: string | null;
  clientEmailMasked: string | null;
  error: string | null;
} {
  try {
    const cfg = readFirebaseAdminConfig(env);
    const masked = cfg.clientEmail ? cfg.clientEmail.replace(/^(.{6}).*(@.*)$/, '$1…$2') : null;
    return { configured: true, source: cfg.source, projectId: cfg.projectId, clientEmailMasked: masked, error: null };
  } catch (e) {
    return { configured: false, source: null, projectId: null, clientEmailMasked: null, error: (e as Error).message };
  }
}
