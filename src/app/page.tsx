export const dynamic = 'force-dynamic';

import Link from 'next/link';
import { describeEnvironment, getFirebaseClientConfig, getFirebaseConfigWarnings } from '@/lib/firebase/config';
import { checkFirebaseConnection } from '@/lib/firebase/database';
import { isFirebaseAdminConfigured, getFirebaseAdminStatusSummary } from '@/lib/firebase/admin';
import { isAnalyticsEnabled } from '@/lib/firebase/client';

function badge(ok: boolean | null, okText: string, badText: string) {
  if (ok === null) return <span className="badge info">…</span>;
  return ok ? <span className="badge ok">{okText}</span> : <span className="badge err">{badText}</span>;
}

export default async function HomePage() {
  let configError: string | null = null;
  let configHint = '';
  let configMissing: string[] = [];
  let check: Awaited<ReturnType<typeof checkFirebaseConnection>> | null = null;
  let envName = describeEnvironment();

  try {
    getFirebaseClientConfig();
    check = await checkFirebaseConnection();
  } catch (e) {
    const err = e as { code?: string; message?: string; missing?: string[]; hint?: string };
    configError = `[${err.code ?? 'CONFIG_ERROR'}] ${err.message ?? (e as Error).message}`;
    configHint = err.hint ?? '';
    configMissing = err.missing ?? [];
  }

  return (
    <>
      <header className="site">
        <div className="container">
          <div className="brand">
            MadrasahBD <small>Firebase Configuration Dashboard</small>
          </div>
          <nav>
            <Link href="/firebase-status">সংযোগ পরীক্ষা</Link>
            <Link href="/admin/login">Admin লগইন</Link>
            <Link href="/admin/register">প্রথম Admin রেজিস্ট্রেশন</Link>
          </nav>
        </div>
      </header>

      <main className="container">
        <h1>Firebase Configuration Status</h1>
        <p className="muted">
          পরিবেশ: <strong>{envName}</strong> — configuration শুধু environment variables থেকে আসে
          (development: <code>.env.development</code>, production: <code>.env.production</code> বা platform
          environment settings)। সোর্স কোডে কোনো project হার্ডকোড করা নেই।
        </p>

        {configError ? (
          <div className="error-box">
            <h2 style={{ marginTop: 0 }}>⚠️ Firebase configuration পাওয়া যায়নি</h2>
            <p>
              <code>{configError}</code>
            </p>
            {configMissing.length > 0 && (
              <p>
                অনুপস্থিত variables: {configMissing.map((m) => (
                  <code key={m} style={{ marginRight: '0.4rem' }}>
                    {m}
                  </code>
                ))}
              </p>
            )}
            <p>{configHint}</p>
            <p className="small muted">
              ধাপে ধাপে বাংলা নির্দেশনা: <code>docs/FIREBASE_SETUP.md</code> — Production সেটআপ:{' '}
              <code>docs/PRODUCTION_CONFIGURATION.md</code>
            </p>
          </div>
        ) : (
          check && (
            <>
              <div className="grid">
                <div className="card">
                  <h3>Firebase Project</h3>
                  {badge(check.config ? true : false, 'Configuration লোড হয়েছে', 'Configuration নেই')}
                  <dl className="kv">
                    <dt>Project ID</dt>
                    <dd>
                      <code>{check.config?.projectId}</code>
                    </dd>
                    <dt>Auth Domain</dt>
                    <dd>
                      <code>{check.config?.authDomain}</code>
                    </dd>
                    <dt>RTDB URL</dt>
                    <dd>
                      <code>{check.config?.databaseURL}</code>
                    </dd>
                    <dt>Measurement ID</dt>
                    <dd>{check.config?.measurementId ?? '—'}</dd>
                    <dt>Analytics</dt>
                    <dd>{isAnalyticsEnabled() ? 'চালু (স্পষ্ট flag)' : 'বন্ধ (ডিফল্ট)'}</dd>
                  </dl>
                </div>

                <div className="card">
                  <h3>Realtime Database</h3>
                  {badge(
                    check.rtdb ? check.rtdb.reachable : null,
                    'সংযোগ ঠিক আছে',
                    'সংযোগ ব্যর্থ'
                  )}
                  <p>
                    {check.rtdb?.message}
                    <br />
                    <span className="muted small">কোড: {check.rtdb?.code}</span>
                  </p>
                  <p className="small muted">{check.rtdb?.hint}</p>
                </div>

                <div className="card">
                  <h3>Firebase Authentication</h3>
                  {badge(check.auth ? check.auth.reachable : null, 'পৌঁছানো যাচ্ছে', 'পৌঁছানো যাচ্ছে না')}
                  <p>
                    {check.auth?.message}
                    <br />
                    <span className="muted small">কোড: {check.auth?.code}</span>
                  </p>
                  <p className="small muted">{check.auth?.hint}</p>
                </div>

                <div className="card">
                  <h3>Firebase Admin SDK (Backend)</h3>
                  {badge(
                    isFirebaseAdminConfigured(),
                    'Service-account সেট আছে',
                    'Credentials দেওয়া হয়নি'
                  )}
                  <p className="small">
                    {isFirebaseAdminConfigured() ? (
                      <>
                        সোর্স: {getFirebaseAdminStatusSummary().source} · project:{' '}
                        <code>{getFirebaseAdminStatusSummary().projectId}</code>
                      </>
                    ) : (
                      'Web API key দিয়ে Admin SDK চলে না — আলাদা service-account credentials লাগবে। কোনো key অনুমান করা হয় না; দিলেই backend RTDB access ও token verification চালু হবে।'
                    )}
                  </p>
                </div>
              </div>

              {check.warnings.length > 0 && (
                <div className="error-box">
                  <strong>Configuration সতর্কবাণী:</strong>
                  <ul>
                    {check.warnings.map((w) => (
                      <li key={w}>{w}</li>
                    ))}
                  </ul>
                </div>
              )}

              <h2>পরবর্তী ধাপ</h2>
              <ul>
                <li>
                  ব্রাউজার থেকে বিস্তারিত পরীক্ষা: <Link href="/firebase-status" className="link">/firebase-status</Link>
                </li>
                <li>
                  প্রথম admin রেজিস্ট্রেশন (Admin Setup Token লাগবে):{' '}
                  <Link href="/admin/register" className="link">/admin/register</Link>
                </li>
                <li>
                  Admin লগইন: <Link href="/admin/login" className="link">/admin/login</Link>
                </li>
                <li>
                  API status (JSON): <a className="link" href="/api/health">/api/health</a> · Backend RTDB পরীক্ষা:{' '}
                  <a className="link" href="/api/firebase/test">/api/firebase/test</a>
                </li>
              </ul>
            </>
          )
        )}

        <h2>নিরাপত্তা নীতি (PART 3A.6)</h2>
        <ul>
          <li>Firebase Web API key — public client configuration; প্রকৃত নিরাপত্তা আসে Authentication, RTDB Security Rules ও backend authorization থেকে।</li>
          <li>Firestore ও Firebase Storage কখনো initialize করা হয় না। Analytics শুধু স্পষ্টভাবে চালু করলে।</li>
          <li>Admin SDK private key, GitHub PAT, Profess0rPay API Key ও Webhook Signing Secret কখনো frontend bundle, public repository, ZIP বা RTDB plaintext-এ থাকবে না।</li>
          <li>Production build-এ development project-এর fallback সম্পূর্ণ নিষ্ক্রিয় — configuration না থাকলে স্পষ্ট error।</li>
        </ul>
      </main>
    </>
  );
}
