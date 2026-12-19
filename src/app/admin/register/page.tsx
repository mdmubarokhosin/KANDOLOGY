'use client';

import { FormEvent, useState } from 'react';
import Link from 'next/link';
import {
  registerFirstAdmin,
  AdminAuthError,
} from '@/lib/firebase/auth';

export default function AdminRegisterPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [setupToken, setSetupToken] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (password !== confirm) {
      setError('দুটি পাসওয়ার্ড মিলছে না।');
      return;
    }
    if (password.length < 6) {
      setError('পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।');
      return;
    }

    setBusy(true);
    try {
      const mode = await registerFirstAdmin(email, password, setupToken);
      setSuccess(
        mode === 'admin-sdk'
          ? 'প্রথম admin তৈরি হয়েছে (server-side, Admin SDK দিয়ে)। এখন লগইন করুন।'
          : 'প্রথম admin রেজিস্ট্রেশন সফল! অ্যাকাউন্ট তৈরি এবং RTDB-তে admins রেকর্ড লেখা হয়েছে। এখন লগইন করুন।'
      );
      setEmail('');
      setPassword('');
      setConfirm('');
      setSetupToken('');
    } catch (err) {
      const aErr = err as AdminAuthError;
      setError(aErr.message ?? 'রেজিস্ট্রেশন ব্যর্থ হয়েছে।');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <header className="site">
        <div className="container">
          <div className="brand">
            <Link href="/" className="link">← MadrasahBD</Link>
            <small>প্রথম Admin রেজিস্ট্রেশন</small>
          </div>
          <nav>
            <Link href="/admin/login" className="link">লগইন</Link>
          </nav>
        </div>
      </header>

      <main className="container">
        <h1>প্রথম Admin রেজিস্ট্রেশন</h1>

        <div className="info-box">
          <strong>কীভাবে কাজ করে:</strong>
          <ul className="small">
            <li>শুধুমাত্র <strong>প্রথম বার</strong> এই পেজ ব্যবহার করা যায় — একবার admin হয়ে গেলে RTDB rules নতুন admin যোগ করা বন্ধ করে দেয়।</li>
            <li><strong>Admin Setup Token</strong> লাগবে — এটি server-এর <code>ADMIN_SETUP_TOKEN</code> env variable-এ থাকে (development: <code>.env.development</code>; production: <code>.env.production</code> বা platform settings)।</li>
            <li>Admin SDK service-account সেট থাকলে সম্পূর্ণ রেজিস্ট্রেশন server-ই সম্পন্ন করে; নইলে client Firebase Auth SDK দিয়ে হয় এবং rules নিরাপত্তা দেয়।</li>
          </ul>
        </div>

        {success && (
          <div className="info-box">
            ✅ {success}{' '}
            <Link href="/admin/login" className="link">লগইন পেজে যান →</Link>
          </div>
        )}
        {error && (
          <div className="error-box">
            <strong>ব্যর্থ:</strong> {error}
            {error.includes('Setup Token') && (
              <p className="small muted">
                Token-টি server admin আপনাকে দেবেন। ফাইল: <code>.env.development</code> → <code>ADMIN_SETUP_TOKEN=...</code>
              </p>
            )}
            {error.includes('permission') || error.includes('বন্ধ') ? (
              <p className="small muted">
                এর অর্থ প্রথম admin ইতিমধ্যে আছে। <Link href="/admin/login" className="link">লগইন করুন</Link>।
              </p>
            ) : null}
          </div>
        )}

        <form className="stack" onSubmit={onSubmit}>
          <div>
            <label htmlFor="email">Admin-এর ইমেইল</label>
            <input
              id="email"
              type="email"
              autoComplete="username"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@example.com"
            />
          </div>
          <div>
            <label htmlFor="password">পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর)</label>
            <input
              id="password"
              type="password"
              autoComplete="new-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
            />
          </div>
          <div>
            <label htmlFor="confirm">পাসওয়ার্ড আবার দিন</label>
            <input
              id="confirm"
              type="password"
              autoComplete="new-password"
              required
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              placeholder="••••••••"
            />
          </div>
          <div>
            <label htmlFor="token">Admin Setup Token</label>
            <input
              id="token"
              type="password"
              required
              value={setupToken}
              onChange={(e) => setSetupToken(e.target.value)}
              placeholder="server-এর ADMIN_SETUP_TOKEN মান"
            />
          </div>
          <button type="submit" disabled={busy}>
            {busy ? 'রেজিস্ট্রেশন চলছে…' : 'প্রথম Admin তৈরি করুন'}
          </button>
        </form>

        <p className="small muted" style={{ marginTop: '1.5rem' }}>
          এই প্রবাহের বিস্তারিত ব্যাখ্যা ও Firebase Console সেটআপ: <code>docs/FIREBASE_SETUP.md</code>।
        </p>
      </main>
    </>
  );
}
