/**
 * MadrasahBD — Firebase Client Initialization (SINGLETON)
 * ========================================================
 *
 * নিয়ম (PART 3A):
 *   - Firebase initialization অ্যাপে একবারই হয়: getApps() চেক + মডিউল-লেভেল cache।
 *   - Firestore কখনো initialize করা হয় না।
 *   - Firebase Storage কখনো initialize করা হয় না (storageBucket কনফিগারেশনে না
 *     থাকলেও সমস্যা নেই, কারণ Storage ব্যবহার নিষিদ্ধ)।
 *   - Analytics initialize হয় শুধু যখন NEXT_PUBLIC_FIREBASE_ANALYTICS_ENABLED=true
 *     এবং measurementId আছে; তাও lazy ভাবে (dynamic import) — যাতে ডিফল্ট
 *     bundle-এ analytics কোডও না যায়।
 */

import { getApp, getApps, initializeApp, type FirebaseApp, type FirebaseOptions } from 'firebase/app';
import { getAuth, type Auth } from 'firebase/auth';
import { getDatabase, type Database } from 'firebase/database';
import { getFirebaseClientConfig, type FirebaseClientConfig } from './config';

let cachedApp: FirebaseApp | null = null;

/**
 * Firebase App singleton।
 * - প্রথম কলে initializeApp, পরে সব কল একই instance ফেরত দেয়।
 * - getApps() চেকের কারণে hot-reload/edge-case-এও duplicate initialization হয় না।
 */
export function getFirebaseApp(): FirebaseApp {
  if (cachedApp) {
    return cachedApp;
  }
  if (getApps().length > 0) {
    cachedApp = getApp();
    return cachedApp;
  }
  const config: FirebaseClientConfig = getFirebaseClientConfig();
  const options: FirebaseOptions = {
    apiKey: config.apiKey,
    authDomain: config.authDomain,
    databaseURL: config.databaseURL,
    projectId: config.projectId,
    messagingSenderId: config.messagingSenderId,
    appId: config.appId,
    // ইচ্ছাকৃত বাদ: storageBucket (Firebase Storage ব্যবহার নিষিদ্ধ),
    // Firestore কখনো initialize করা হয় না।
  };
  cachedApp = initializeApp(options);
  return cachedApp;
}

/** Firebase Authentication singleton (client)। */
export function getFirebaseAuth(): Auth {
  return getAuth(getFirebaseApp());
}

/** Firebase Realtime Database singleton (client)। */
export function getFirebaseDatabase(): Database {
  return getDatabase(getFirebaseApp());
}

/** Analytics ব্যবহারকারী স্পষ্টভাবে চালু করেছে কি না (env flag + measurementId)। */
export function isAnalyticsEnabled(): boolean {
  return (
    process.env.NEXT_PUBLIC_FIREBASE_ANALYTICS_ENABLED === 'true' &&
    !!process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID
  );
}

/**
 * Analytics instance — শুধু স্পষ্টভাবে চালু থাকলেই ফেরত দেয়; নইলে null।
 * Dynamic import ব্যবহার করা হয়েছে যেন analytics কোড ডিফল্ট bundle-এ না থাকে।
 * Browser-ই চালায়; SSR-এ null।
 */
export async function getFirebaseAnalytics(): Promise<unknown | null> {
  if (typeof window === 'undefined' || !isAnalyticsEnabled()) {
    return null;
  }
  const { getAnalytics, isSupported } = await import('firebase/analytics');
  if (!(await isSupported())) {
    return null;
  }
  return getAnalytics(getFirebaseApp());
}
