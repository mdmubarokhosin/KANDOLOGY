'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { getFirebaseAuth, getFirebaseDatabase } from '@/lib/firebase/client';
import { adminSignOut, isAdminUser } from '@/lib/firebase/auth';
import { get, ref } from 'firebase/database';

type AdminRecord = { email?: string; role?: string; createdAt?: string } | null;

export default function AdminDashboardPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [adminRecord, setAdminRecord] = useState<AdminRecord>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'denied'>('loading');
  const [health, setHealth] = useState<Record<string, unknown> | null>(null);

  useEffect(() => {
    let cancelled = false;
    const unsub = onAuthStateChanged(getFirebaseAuth(), async (u) => {
      if (cancelled) return;
      if (!u) {
        setState('denied');
        setUser(null);
        setAdminRecord(null);
        return;
      }
      try {
        const admin = await isAdminUser(u.uid);
        if (!admin) {
          await adminSignOut();
          if (!cancelled) {
            setState('denied');
            setUser(null);
          }
          return;
        }
        const db = getFirebaseDatabase();
        const snap = await get(ref(db, `admins/${u.uid}`));
        if (cancelled) return;
        setUser(u);
        setAdminRecord(snap.exists() ? (snap.val() as AdminRecord) : null);
        setState('ready');
        // Backend status দেখাই (Admin SDK সেট থাকলে verified হবে)
        void fetch('/api/health')
          .then((r) => r.json())
          .then((j) => {
            if (!cancelled) setHealth(j);
          })
          .catch(() => undefined);
      } catch {
        if (!cancelled) setState('denied');
      }
    });
    return () => {
      cancelled = true;
      unsub();
    };
  }, [router]);

  if (state === 'loading') {
    return (
      <main className="container">
        <p className="muted">লোড হচ্ছে…</p>
      </main>
    );
  }

  if (state === 'denied' || !user) {
    return (
      <main className="container">
        <h1>Admin Dashboard</h1>
        <div className="error-box">
          প্রবেশাধিকার নেই। সাইন-ইন করা নেই অথবা এই অ্যাকাউন্ট admin নয়।{' '}
          <Link href="/admin/login" className="link">লগইন করুন</Link>
        </div>
      </main>
    );
  }

  return (
    <>
      <header className="site">
        <div className="container">
          <div className="brand">
            <Link href="/" className="link">← MadrasahBD</Link>
            <small>Admin Dashboard</small>
          </div>
          <nav>
            <button
              className="secondary"
              style={{ padding: '0.4rem 0.9rem', fontSize: '0.85rem' }}
              onClick={async () => {
                await adminSignOut();
                router.push('/admin/login');
              }}
            >
              লগআউট
            </button>
          </nav>
        </div>
      </header>

      <main className="container">
        <h1>স্বাগতম, Admin</h1>

        <div className="grid">
          <div className="card">
            <h3>আপনার অ্যাকাউন্ট</h3>
            <dl className="kv">
              <dt>UID</dt>
              <dd><code>{user.uid}</code></dd>
              <dt>ইমেইল</dt>
              <dd>{adminRecord?.email ?? user.email ?? '—'}</dd>
              <dt>ভূমিকা</dt>
              <dd>{adminRecord?.role ?? 'super-admin'}</dd>
              <dt>রেজিস্ট্রেশন</dt>
              <dd>{adminRecord?.createdAt ?? '—'}</dd>
            </dl>
          </div>

          <div className="card">
            <h3>Backend status (/api/health)</h3>
            {health ? (
              <dl className="kv">
                <dt>Firebase Project</dt>
                <dd><code>{String((health.firebaseClient as { projectId?: string })?.projectId ?? '—')}</code></dd>
                <dt>পরিবেশ</dt>
                <dd>{String(health.nodeEnv ?? '—')}</dd>
                <dt>Admin SDK</dt>
                <dd>
                  {(health.firebaseAdmin as { configured?: boolean })?.configured ? 'সেট আছে ✅' : 'service-account দেওয়া হয়নি ⚠️'}
                </dd>
                <dt>RTDB</dt>
                <dd>{String((health.connection as { realtimeDatabase?: { code?: string } })?.realtimeDatabase?.code ?? '—')}</dd>
              </dl>
            ) : (
              <p className="muted small">status লোড হচ্ছে…</p>
            )}
          </div>
        </div>

        <p className="small muted" style={{ marginTop: '1.5rem' }}>
          প্রথম admin রেজিস্ট্রেশন সম্পন্ন — এখন থেকে <Link href="/admin/register" className="link">register পেজ</Link> নতুন
          admin গ্রহণ করবে না (RTDB rules এটি নিশ্চিত করে)। নতুন admin যোগ করতে Admin SDK ব্যবহার করুন
          (docs/PRODUCTION_CONFIGURATION.md)।
        </p>
      </main>
    </>
  );
}
