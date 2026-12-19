#!/usr/bin/env node
/**
 * Devtools utility — Firebase Auth test-user cleanup.
 * Usage: npx tsx scripts/cleanup-test-user.mjs <email> <password>
 * Signs in with the given credentials and deletes the account via the REST API.
 * (Verification run ব্যর্থ হলে বা মাঝপথে বন্ধ হলে leftover test user মুছতে ব্যবহৃত হয়।)
 */

import fs from 'node:fs';

const email = process.argv[2] ?? '';
const password = process.argv[3] ?? '';
if (!email || !password) {
  console.error('ব্যবহার: npx tsx scripts/cleanup-test-user.mjs <email> <password>');
  process.exit(2);
}

const envFile = fs.readFileSync(new URL('../.env.development', import.meta.url), 'utf8');
const apiKey = (/NEXT_PUBLIC_FIREBASE_API_KEY=(.+)/.exec(envFile)?.[1] ?? '').trim();
if (!apiKey) {
  console.error('.env.development-এ NEXT_PUBLIC_FIREBASE_API_KEY নেই');
  process.exit(2);
}

async function post(action, body) {
  const res = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:${action}?key=${apiKey}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return { status: res.status, body: await res.json().catch(() => ({})) };
}

const signIn = await post('signInWithPassword', { email, password, returnSecureToken: true });
if (signIn.status !== 200) {
  console.error(`sign-in ব্যর্থ: HTTP ${signIn.status} ${signIn.body?.error?.message ?? ''}`);
  process.exit(1);
}
const del = await post('delete', { idToken: signIn.body.idToken });
if (del.status === 200) {
  console.log(`✅ মুছে ফেলা হয়েছে: ${email} (uid: ${signIn.body.localId})`);
} else {
  console.error(`delete ব্যর্থ: HTTP ${del.status} ${del.body?.error?.message ?? ''}`);
  process.exit(1);
}
