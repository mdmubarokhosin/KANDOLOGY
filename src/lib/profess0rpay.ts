/**
 * MadrasahBD — Profess0rPay payment gateway client (SERVER ONLY)
 * ===============================================================
 *
 * ⚠️ নিরাপত্তা নিয়ম (PART 3A.6):
 *   - PROFESS0RPAY_API_KEY ও PROFESS0RPAY_WEBHOOK_SIGNING_SECRET কখনো
 *     frontend bundle, public repository, ZIP বা RTDB plaintext-এ যাবে না।
 *     তাই এই মডিউলে `import 'server-only'` আছে — client component থেকে
 *     import করলে বিল্ড ব্যর্থ হবে।
 *   - মানগুলো server env থেকে আসে (.env.development / .env.production)।
 *
 * SDK: integrations/profess0rpay/nodejs/profess0rpay.js (zero-dependency, Node 18+)
 */

import 'server-only';
import { Profess0rPayClient } from '../../integrations/profess0rpay/nodejs/profess0rpay.js';

export { Profess0rPayClient } from '../../integrations/profess0rpay/nodejs/profess0rpay.js';
export type {
  Profess0rPayCreatePaymentParams,
  Profess0rPayResult,
  Profess0rPayWebhookResult,
} from '../../integrations/profess0rpay/nodejs/profess0rpay.d';

export class Profess0rPayConfigError extends Error {
  missing: string[];
  constructor(message: string, missing: string[]) {
    super(message);
    this.name = 'Profess0rPayConfigError';
    this.missing = missing;
  }
}

let cachedClient: Profess0rPayClient | null = null;

/** Profess0rPay client singleton (server) — credentials না থাকলে স্পষ্ট error। */
export function getProfess0rPayClient(): Profess0rPayClient {
  if (cachedClient) return cachedClient;

  const baseUrl = (process.env.PROFESS0RPAY_BASE_URL ?? '').trim();
  const apiKey = (process.env.PROFESS0RPAY_API_KEY ?? '').trim();

  const missing: string[] = [];
  if (!baseUrl) missing.push('PROFESS0RPAY_BASE_URL');
  if (!apiKey) missing.push('PROFESS0RPAY_API_KEY');
  if (missing.length > 0) {
    throw new Profess0rPayConfigError(
      `Profess0rPay configuration পাওয়া যায়নি। অনুপস্থিত: ${missing.join(', ')} — ` +
        'এগুলো শুধু server env-এ থাকবে (frontend-এ কখনো নয়)।',
      missing
    );
  }

  cachedClient = new Profess0rPayClient(baseUrl, apiKey);
  return cachedClient;
}

/**
 * Webhook double-verification (Profess0rPay README নিয়ম):
 * প্রাপ্ত webhook body-কে কখনো সরাসরি বিশ্বাস করবেন না — verifyWebhook() দিয়ে
 * gateway-তে verify-payment API কল করে অবস্থা নিশ্চিত করার পরই order paid হবে।
 */
export function verifyProfess0rPayWebhook(body: unknown) {
  return getProfess0rPayClient().verifyWebhook(body);
}
