'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { getFirebaseApp, isAnalyticsEnabled } from '@/lib/firebase/client';
import { getFirebaseClientConfig, getFirebaseConfigWarnings, FirebaseConfigError } from '@/lib/firebase/config';
import { probeRtdb, probeFirebaseAuth, type RtdbProbeResult, type AuthProbeResult } from '@/lib/firebase/database';

type CheckState = {
  configError: string | null;
  configMissing: string[];
  hint: string;
  projectId: string | null;
  databaseURL: string | null;
  authDomain: string | null;
  measurementId: string | null;
  analyticsEnabled: boolean;
  appInit: 'pending' | 'ok' | 'fail';
  appsCount: number | null;
  warnings: string[];
  rtdb: RtdbProbeResult | null;
  auth: AuthProbeResult | null;
  running: boolean;
  ranAt: string | null;
};

const initial: CheckState = {
  configError: null,
  configMissing: [],
  hint: '',
  projectId: null,
  databaseURL: null,
  authDomain: null,
  measurementId: null,
  analyticsEnabled: false,
  appInit: 'pending',
  appsCount: null,
  warnings: [],
  rtdb: null,
  auth: null,
  running: false,
  ranAt: null,
};

export default function FirebaseStatusPage() {
  const [state, setState] = useState<CheckState>(initial);

  const run = useCallback(async () => {
    setState((s) => ({ ...s, running: true }));
    const next: CheckState = { ...initial, running: true };

    try {
      const config = getFirebaseClientConfig();
      next.projectId = config.projectId;
      next.databaseURL = config.databaseURL;
      next.authDomain = config.authDomain;
      next.measurementId = config.measurementId;
      next.warnings = getFirebaseConfigWarnings(config);
      next.analyticsEnabled = isAnalyticsEnabled();

      // Singleton initialization test — দুইবার ডাকলেও একই app (duplicate init হয় না)
      const app1 = getFirebaseApp();
      const app2 = getFirebaseApp();
      const { getApps } = await import('firebase/app');
      next.appInit = app1 === app2 && getApps().length === 1 ? 'ok' : 'fail';
      next.appsCount = getApps().length;

      const [rtdb, auth] = await Promise.all([
        probeRtdb(config.databaseURL),
        probeFirebaseAuth(config.apiKey),
      ]);
      next.rtdb = rtdb;
      next.auth = auth;
    } catch (e) {
      const err = e as FirebaseConfigError & { missing?: string[]; hint?: string; message?: string };
      next.configError = `[${err.code ?? 'CONFIG_ERROR'}] ${err.message}`;
      next.configMissing = err.missing ?? [];
      next.hint = err.hint ?? '';
    }

    next.running = false;
    next.ranAt = new Date().toLocaleTimeString('bn-BD');
    setState(next);
  }, []);

  useEffect(() => {
    void run();
  }, [run]);

  const badge = (kind: 'ok' | 'warn' | 'err' | 'info', text: string) => (
    <span className={`badge ${kind}`}>{text}</span>
  );

  return (
    <>
      <header className="site">
        <div className="container">
          <div className="brand">
            <Link href="/" className="link">← MadrasahBD</Link>
            <small>Firebase সংযোগ পরীক্ষা</small>
          </div>
          <nav>
            <a href="/api/health" className="link">/api/health</a>
          </nav>
        </div>
      </header>

      <main className="container">
        <h1>Firebase Connection Test</h1>
        <p className="muted small">
          এই পেজ ব্রাউজার থেকে অ্যাপের প্রকৃত configuration দিয়ে পরীক্ষা চালায়।
          {state.ranAt && <> সর্বশেষ পরীক্ষা: {state.ranAt}</>}
        </p>
        <p>
          <button onClick={() => void run()} disabled={state.running}>
            {state.running ? 'পরীক্ষা চলছে…' : 'পুনরায় পরীক্ষা করুন'}
          </button>
        </p>

        {state.configError && (
          <div className="error-box">
            <strong>Configuration error:</strong>
            <p>
              <code>{state.configError}</code>
            </p>
            {state.configMissing.length > 0 && (
              <p>
                অনুপস্থিত: {state.configMissing.map((m) => <code key={m} style={{ marginRight: '0.4rem' }}>{m}</code>)}
              </p>
            )}
            <p className="small">{state.hint}</p>
            <p className="small muted">
              সমাধান: <code>docs/FIREBASE_SETUP.md</code> অনুসরণ করে env ফাইলে configuration বসান, তারপর
              অ্যাপ rebuild/restart করুন।
            </p>
          </div>
        )}

        {state.projectId && (
          <div className="info-box">
            <strong>অ্যাপ বর্তমানে যে Firebase project-এ যুক্ত:</strong>
            <dl className="kv" style={{ marginTop: '0.5rem' }}>
              <dt>Project ID</dt>
              <dd><code>{state.projectId}</code></dd>
              <dt>Auth Domain</dt>
              <dd><code>{state.authDomain}</code></dd>
              <dt>RTDB URL</dt>
              <dd><code>{state.databaseURL}</code></dd>
              <dt>Measurement ID</dt>
              <dd>{state.measurementId ?? '— (Analytics বন্ধ)'}</dd>
            </dl>
            <p className="small muted">
              এটি Firebase Console (Project settings) থেকে মিলিয়ে নিন — এইভাবেই নিশ্চিত হবেন যে অ্যাপ সঠিক
              project ব্যবহার করছে।
            </p>
          </div>
        )}

        <div className="grid" style={{ marginTop: '1rem' }}>
          <div className="card">
            <h3>১. Configuration load</h3>
            {state.configError ? badge('err', 'ব্যর্থ') : badge('ok', 'সফল')}
          </div>
          <div className="card">
            <h3>২. Client initialization (singleton)</h3>
            {state.appInit === 'ok'
              ? badge('ok', `সফল — মোট app: ${state.appsCount} টি`)
              : state.appInit === 'fail'
                ? badge('err', 'duplicate initialization!')
                : badge('info', 'চলছে…')}
          </div>
          <div className="card">
            <h3>৩. Authentication service</h3>
            {state.auth
              ? state.auth.reachable
                ? badge('ok', 'পৌঁছানো যাচ্ছে')
                : badge('err', state.auth.code)
              : badge('info', 'চলছে…')}
            {state.auth && <p className="small">{state.auth.message}</p>}
          </div>
          <div className="card">
            <h3>৪. Realtime Database</h3>
            {state.rtdb
              ? state.rtdb.reachable
                ? badge('ok', `পৌঁছানো যাচ্ছে (HTTP ${state.rtdb.httpStatus ?? '—'})`)
                : badge('err', state.rtdb.code)
              : badge('info', 'চলছে…')}
            {state.rtdb && <p className="small">{state.rtdb.message}</p>}
          </div>
        </div>

        {state.warnings.length > 0 && (
          <div className="error-box">
            <strong>সতর্কবাণী:</strong>
            <ul>
              {state.warnings.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          </div>
        )}

        <h2>পরীক্ষার ব্যাখ্যা</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>ফলাফল</th>
                <th>অর্থ</th>
                <th>করণীয়</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><code>OK</code></td>
                <td>RTDB পৌঁছানো যাচ্ছে; unauthenticated read অনুমোদিত</td>
                <td>database.rules.json deploy আছে কি না দেখুন (নিরাপত্তা)</td>
              </tr>
              <tr>
                <td><code>RTDB_REACHABLE_AUTH_REQUIRED</code></td>
                <td>RTDB ঠিক আছে; rules-এ auth লাগবে</td>
                <td>স্বাভাবিক — সাইন-ইন বা Admin SDK দিয়ে ডেটা ব্যবহার করুন</td>
              </tr>
              <tr>
                <td><code>INVALID_RTDB_URL</code></td>
                <td>URL ভুল / region ভুল / DB তৈরি হয়নি</td>
                <td>Firebase Console → Realtime Database থেকে সঠিক URL নিন</td>
              </tr>
              <tr>
                <td><code>PROJECT_MISMATCH</code></td>
                <td>databaseURL ও projectId ভিন্ন project-এর মনে হচ্ছে</td>
                <td>উভয় মান একই project থেকে কপি করুন</td>
              </tr>
              <tr>
                <td><code>AUTH_REACHABLE</code></td>
                <td>Authentication service চলছে, API key গ্রহণযোগ্য</td>
                <td>Email/Password enable আছে কি না Console-এ দেখুন</td>
              </tr>
              <tr>
                <td><code>API_KEY_INVALID</code></td>
                <td>API key ভুল</td>
                <td>NEXT_PUBLIC_FIREBASE_API_KEY হুবহু কপি করুন</td>
              </tr>
            </tbody>
          </table>
        </div>
      </main>
    </>
  );
}
