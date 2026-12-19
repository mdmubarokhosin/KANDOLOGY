/**
 * MadrasahBD — Firebase Client Configuration (CENTRALIZED, SINGLE SOURCE OF TRUTH)
 * ============================================================================
 *
 * নিয়ম (PART 3A অনুযায়ী):
 *   1. Firebase configuration শুধুমাত্র environment variables থেকে পড়া হয়।
 *      - Development  : `.env.development` (madrasahbd development project)
 *      - Production   : `.env.production` অথবা deployment platform-এর
 *                       secure environment-variable settings (customer-এর নিজস্ব project)
 *   2. সোর্স কোডে কোনো Firebase project-এর মান হার্ডকোড করা হয় না।
 *   3. NODE_ENV=production হলে configuration না থাকলে hard error — কখনোই
 *      development project-এ fallback হবে না (সাইলেন্ট fallback সম্পূর্ণ নিষিদ্ধ)।
 *   4. Firestore ও Firebase Storage কখনো initialize করা হয় না (এই ফাইলে
 *      storageBucket বা Firestore-সংক্রান্ত কোনো ফিল্ড নেই — এটি ইচ্ছাকৃত)।
 *   5. Analytics (measurementId) শুধু configuration-এ থাকতে পারে; চালু হবে শুধু
 *      NEXT_PUBLIC_FIREBASE_ANALYTICS_ENABLED=true হলে (client.ts দেখুন)।
 *
 * Configuration কোথায় পাবেন: docs/FIREBASE_SETUP.md
 * Production সেটআপ        : docs/PRODUCTION_CONFIGURATION.md
 */

/** Firebase Web (client) configuration — এই মানগুলো public হয় (client bundle-এ যায়)। */
export interface FirebaseClientConfig {
  apiKey: string;
  authDomain: string;
  databaseURL: string;
  projectId: string;
  messagingSenderId: string;
  appId: string;
  /** ঐচ্ছিক (Firebase JS SDK v7.20+); Analytics চালু না থাকলে শুধু নাম হিসেবে থাকে। */
  measurementId: string | null;
}

/** ব্যর্থতার ধরন: MISSING_CONFIG = variable নেই, INVALID_CONFIG = আছে কিন্তু ভুল। */
export type FirebaseConfigErrorCode = 'MISSING_CONFIG' | 'INVALID_CONFIG';

export class FirebaseConfigError extends Error {
  code: FirebaseConfigErrorCode;
  /** যেগুলো অনুপস্থিত বা ভুল — সেগুলোর তালিকা (UI/লগে দেখানোর জন্য)। */
  missing: string[];
  hint: string;

  constructor(code: FirebaseConfigErrorCode, message: string, missing: string[], hint: string) {
    super(message);
    this.name = 'FirebaseConfigError';
    this.code = code;
    this.missing = missing;
    this.hint = hint;
  }
}

export const FIREBASE_SETUP_DOC_PATH = 'docs/FIREBASE_SETUP.md';
export const PRODUCTION_CONFIG_DOC_PATH = 'docs/PRODUCTION_CONFIGURATION.md';

const CONFIG_HINT =
  'Firebase Console → Project settings → General → "Your apps" → SDK setup and configuration থেকে ' +
  'মানগুলো কপি করে সঠিক env ফাইলে বসান। ধাপে ধাপে নির্দেশনা: ' + FIREBASE_SETUP_DOC_PATH;

/** বাধ্যতামূলক client-side configuration variables (কোনোটির মান খালি হলে error)। */
export const REQUIRED_CLIENT_ENV_VARS = [
  'NEXT_PUBLIC_FIREBASE_API_KEY',
  'NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN',
  'NEXT_PUBLIC_FIREBASE_DATABASE_URL',
  'NEXT_PUBLIC_FIREBASE_PROJECT_ID',
  'NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID',
  'NEXT_PUBLIC_FIREBASE_APP_ID',
] as const;

/** ঐচ্ছিক variables। */
export const OPTIONAL_CLIENT_ENV_VARS = [
  'NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID',
  'NEXT_PUBLIC_FIREBASE_ANALYTICS_ENABLED',
] as const;

export type EnvLike = Record<string, string | undefined>;

function isEmpty(v: string | undefined | null): boolean {
  return v === undefined || v === null || String(v).trim() === '';
}

function isProductionEnv(env: EnvLike): boolean {
  return env.NODE_ENV === 'production';
}

/**
 * Environment থেকে Firebase client configuration সংগ্রহ ও যাচাই করে।
 *
 * - একটি মাত্র authoritative source: এই ফাংশনই একমাত্র জায়গা যেখানে env পড়া হয়।
 * - Configuration সম্পূর্ণ না থাকলে FirebaseConfigError (MISSING_CONFIG) —
 *   Production-এ কখনোই development project-এ fallback হয় না।
 * - ভুল shape (যেমন http:// দিয়ে শুরু হওয়া databaseURL) হলে INVALID_CONFIG।
 *
 * টেস্টেবল: env প্যারামিটার হিসেবে ইনজেক্ট করা যায় (process.env বাইরে থাকে)।
 */
export function readFirebaseClientConfig(env: EnvLike): FirebaseClientConfig {
  const missing: string[] = [];

  for (const name of REQUIRED_CLIENT_ENV_VARS) {
    if (isEmpty(env[name])) {
      missing.push(name);
    }
  }

  if (missing.length > 0) {
    const isProd = isProductionEnv(env);
    throw new FirebaseConfigError(
      'MISSING_CONFIG',
      (isProd
        ? 'Firebase configuration পাওয়া যায়নি (Production)। নিম্নলিখিত environment variables খালি: '
        : 'Firebase configuration পাওয়া যায়নি। নিম্নলিখিত environment variables খালি: ') +
        missing.join(', '),
      missing,
      isProd
        ? 'Customer-এর নিজস্ব Firebase configuration ".env.production" বা deployment platform-এর ' +
          'secure environment-variable settings-এ বসান। নির্দেশনা: ' + PRODUCTION_CONFIG_DOC_PATH +
          '। (নোট: Production-এ Development project-এর fallback ইচ্ছাকৃতভাবে নিষ্ক্রিয়।)'
        : 'Development-এর জন্য ".env.development" ফাইল তৈরি করে মানগুলো বসান। নির্দেশনা: ' + CONFIG_HINT
    );
  }

  const apiKey = String(env.NEXT_PUBLIC_FIREBASE_API_KEY).trim();
  const authDomain = String(env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN).trim();
  const databaseURL = String(env.NEXT_PUBLIC_FIREBASE_DATABASE_URL).trim();
  const projectId = String(env.NEXT_PUBLIC_FIREBASE_PROJECT_ID).trim();
  const messagingSenderId = String(env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID).trim();
  const appId = String(env.NEXT_PUBLIC_FIREBASE_APP_ID).trim();
  const measurementId = isEmpty(env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID)
    ? null
    : String(env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID).trim();

  // ---- Shape validation: ভুল RTDB URL / project id আগেই ধরা পড়বে ----
  const invalid: string[] = [];

  if (!/^https:\/\//i.test(databaseURL)) {
    invalid.push(
      `NEXT_PUBLIC_FIREBASE_DATABASE_URL (https:// দিয়ে শুরু হওয়া উচিত; বর্তমান মান "${databaseURL}")`
    );
  } else if (
    !/firebasedatabase\.app/i.test(databaseURL) &&
    !/firebaseio\.com/i.test(databaseURL)
  ) {
    invalid.push(
      `NEXT_PUBLIC_FIREBASE_DATABASE_URL (এটি Firebase Realtime Database URL মনে হচ্ছে না; '...firebasedatabase.app' অথবা '...firebaseio.com' হওয়া উচিত)`
    );
  }

  if (!/^[A-Za-z0-9:_\-]{1,60}$/.test(projectId)) {
    invalid.push(`NEXT_PUBLIC_FIREBASE_PROJECT_ID (অবৈধ গঠন: "${projectId}")`);
  }

  if (!authDomain.includes('.')) {
    invalid.push(`NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN (ডোমেইন মনে হচ্ছে না: "${authDomain}")`);
  }

  if (!/^1:\d+:web:[A-Za-z0-9_\-]+$/.test(appId)) {
    invalid.push(
      `NEXT_PUBLIC_FIREBASE_APP_ID ("1:<senderId>:web:<hash>" গঠনের হওয়া উচিত; বর্তমান মান "${appId}")`
    );
  }

  if (invalid.length > 0) {
    throw new FirebaseConfigError(
      'INVALID_CONFIG',
      'Firebase configuration-এ ভুল আছে: ' + invalid.join('; '),
      invalid,
      CONFIG_HINT
    );
  }

  return { apiKey, authDomain, databaseURL, projectId, messagingSenderId, appId, measurementId };
}

/**
 * ক্রস-ফিল্ড consistency পরীক্ষা — কোনো ভুল থাকলে সতর্কবাণী (fatal নয়,
 * কারণ customer ভিন্ন নামের RTDB instance ব্যবহার করতে পারে)।
 * /firebase-status পেজ ও /api/health এই সতর্কবাণীগুলো দেখায়।
 */
export function getFirebaseConfigWarnings(config: FirebaseClientConfig): string[] {
  const warnings: string[] = [];
  const url = config.databaseURL.toLowerCase();

  if (!url.includes(config.projectId.toLowerCase())) {
    warnings.push(
      `databaseURL-এ "${config.projectId}" পাওয়া যায়নি — databaseURL ও projectId ভিন্ন Firebase project-এর হতে পারে। ` +
        `উভয় মান একই project-এর কি না Firebase Console-এ মিলিয়ে নিন (docs/${'FIREBASE_SETUP.md'})।`
    );
  }

  const senderIdFromAppId = /^1:(\d+):web:/.exec(config.appId)?.[1];
  if (senderIdFromAppId && senderIdFromAppId !== config.messagingSenderId) {
    warnings.push(
      `APP_ID-এর senderId (${senderIdFromAppId}) ও MESSAGING_SENDER_ID (${config.messagingSenderId}) মিলছে না — দুটি ভিন্ন project থেকে কপি হয়ে থাকতে পারে।`
    );
  }

  return warnings;
}

/**
 * Client bundle-এর জন্য literal process.env রিডার।
 *
 * ⚠️ Next.js client bundle-এ `NEXT_PUBLIC_*` মান শুধু তখনই inline হয় যখন
 * `process.env.NEXT_PUBLIC_...` সরাসরি (literal) লেখা থাকে। লুপে `env[name]`
 * আকারে পড়লে ব্রাউজারে undefined হয়ে যাবে। তাই এখানে প্রতিটি variable
 * আলাদা লাইনে literal ভাবে পড়া হয় — এটি বাদ দেবেন না।
 */
export function readClientEnv(): EnvLike {
  return {
    NODE_ENV: process.env.NODE_ENV,
    NEXT_PUBLIC_FIREBASE_API_KEY: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
    NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
    NEXT_PUBLIC_FIREBASE_DATABASE_URL: process.env.NEXT_PUBLIC_FIREBASE_DATABASE_URL,
    NEXT_PUBLIC_FIREBASE_PROJECT_ID: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
    NEXT_PUBLIC_FIREBASE_APP_ID: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
    NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID: process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID,
    NEXT_PUBLIC_FIREBASE_ANALYTICS_ENABLED: process.env.NEXT_PUBLIC_FIREBASE_ANALYTICS_ENABLED,
  };
}

/** process.env থেকে configuration পড়ে (অ্যাপের সব জায়গা এটাই ব্যবহার করে)। */
export function getFirebaseClientConfig(): FirebaseClientConfig {
  // Server-এ পুরো process.env দেওয়া হয়; client-এ literal NEXT_PUBLIC রিডার।
  const env: EnvLike =
    typeof window === 'undefined'
      ? (process.env as EnvLike)
      : readClientEnv();
  return readFirebaseClientConfig(env);
}

/** Configuration সঠিকভাবে লোড হয় কি না — throw না করে true/false। */
export function isFirebaseConfigured(env: EnvLike = process.env as EnvLike): boolean {
  try {
    readFirebaseClientConfig(env);
    return true;
  } catch {
    return false;
  }
}

/**
 * প্রদত্ত configuration কোন ধরনের environment-এর জন্য ব্যবহার হচ্ছে সেই লেবেল
 * (UI/diagnostics-এ দেখানোর জন্য)। Development project-এর নাম এখানে হার্ডকোড
 * করা হয়নি — নামটি আসে env থেকেই।
 */
export function describeEnvironment(env: EnvLike = process.env as EnvLike): string {
  return env.NODE_ENV === 'production' ? 'production' : env.NODE_ENV === 'development' ? 'development' : (env.NODE_ENV ?? 'unknown');
}
