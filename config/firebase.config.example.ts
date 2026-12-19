/**
 * config/firebase.config.example.ts — REFERENCE TEMPLATE (এই ফাইল import করা হয় না)
 * ==================================================================================
 *
 * এটি শুধু একটি নমুনা — দেখায় Firebase Web configuration-এর আকার কেমন হয় এবং
 * কোন Firebase Console মান কোন env variable-এ যায়।
 *
 * ⚠️ একমাত্র authoritative source হলো environment variables, যা পড়া হয়
 *    `src/lib/firebase/config.ts` থেকে। অ্যাপ কোনো .ts configuration ফাইল
 *    import করে না — যেন Development ও Production configuration কখনো
 *    সোর্স কোডে মিশে না যায় (PART 3A.2, 3A.4)।
 *
 * ব্যবহার:
 *   - মানগুলো Firebase Console → Project settings → General → "Your apps" →
 *     "SDK setup and configuration" থেকে কপি করুন।
 *   - প্রতিটি মান নিচের mapping অনুযায়ী env ফাইলে বসান:
 *
 *       firebaseConfig.apiKey            → NEXT_PUBLIC_FIREBASE_API_KEY
 *       firebaseConfig.authDomain        → NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN
 *       firebaseConfig.databaseURL       → NEXT_PUBLIC_FIREBASE_DATABASE_URL
 *       firebaseConfig.projectId         → NEXT_PUBLIC_FIREBASE_PROJECT_ID
 *       firebaseConfig.messagingSenderId → NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID
 *       firebaseConfig.appId             → NEXT_PUBLIC_FIREBASE_APP_ID
 *       firebaseConfig.measurementId     → NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID (ঐচ্ছিক)
 *
 *   - Development: .env.development  |  Production: .env.production বা platform env settings
 */

export const firebaseConfigExample = {
  apiKey: 'PASTE_YOUR_WEB_API_KEY_HERE', // Firebase Console → Project settings → General → Web API Key
  authDomain: 'YOUR_PROJECT_ID.firebaseapp.com',
  databaseURL: 'https://YOUR_PROJECT_ID-default-rtdb.ASIA_REGION.firebasedatabase.app',
  projectId: 'YOUR_PROJECT_ID',
  messagingSenderId: 'YOUR_SENDER_ID',
  appId: '1:YOUR_SENDER_ID:web:YOUR_APP_ID_HASH',
  // Firebase JS SDK v7.20.0+ — measurementId ঐচ্ছিক; Analytics চালু না করলে এটি শুধু তালিকায় থাকে।
  measurementId: 'G-XXXXXXXXXX',
} as const;

/**
 * মনে রাখুন:
 * - এই মানগুলো (Web API key সহ) client configuration — browser-এ যাওয়াই স্বাভাবিক।
 *   প্রকৃত নিরাপত্তা আসে Firebase Authentication, RTDB Security Rules ও backend
 *   authorization থেকে (PART 3A.6)।
 * - Firebase Admin SDK-র service-account private key এখানে কখনো বসাবেন না —
 *   সেটি শুধু server env (FIREBASE_ADMIN_*) বা service-account ফাইলে থাকবে।
 */
