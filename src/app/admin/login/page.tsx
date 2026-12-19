'use client';

import { FormEvent, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { adminSignIn, AdminAuthError } from '@/lib/firebase/auth';

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setErrorCode(null);
    try {
      await adminSignIn(email, password);
      router.push('/admin/dashboard');
    } catch (err) {
      const aErr = err as AdminAuthError;
      setErrorCode(aErr.code ?? 'ERROR');
      setError(aErr.message ?? 'লগইন ব্যর্থ হয়েছে।');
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
            <small>Admin লগইন</small>
          </div>
          <nav>
            <Link href="/firebase-status" className="link">সংযোগ পরীক্ষা</Link>
          </nav>
        </div>
      </header>

      <main className="container">
        <h1>Admin লগইন</h1>
        <p className="muted">
          প্রথম admin এখনো রেজিস্টার হয়নি?{' '}
          <Link href="/admin/register" className="link">প্রথম Admin রেজিস্ট্রেশন করুন</Link> (Admin Setup Token লাগবে)।
        </p>

        {error && (
          <div className="error-box">
            <strong>লগইন ব্যর্থ:</strong> {error}
            {errorCode === 'NOT_ADMIN' && (
              <p className="small muted">শুধুমাত্র RTDB-র <code>admins/&lt;uid&gt;</code>-এ নাম থাকা অ্যাকাউন্ট admin হিসেবে প্রবেশ করতে পারে।</p>
            )}
          </div>
        )}

        <form className="stack" onSubmit={onSubmit}>
          <div>
            <label htmlFor="email">ইমেইল</label>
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
            <label htmlFor="password">পাসওয়ার্ড</label>
            <input
              id="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
            />
          </div>
          <button type="submit" disabled={busy}>
            {busy ? 'লগইন হচ্ছে…' : 'লগইন করুন'}
          </button>
        </form>

        <p className="small muted" style={{ marginTop: '1.5rem' }}>
          নিরাপত্তা: প্রকৃত authorization নিশ্চিত হয় Firebase Authentication, RTDB Security Rules ও (service-account
          সেট থাকলে) backend Admin SDK token verification দিয়ে। সাধারণ ব্যবহারকারীর অ্যাকাউন্ট admin record না
          থাকলে এখানে প্রবেশ করতে পারবে না।
        </p>
      </main>
    </>
  );
}
