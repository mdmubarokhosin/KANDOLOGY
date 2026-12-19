/**
 * Type declarations for the vendored (zero-dependency) Profess0rPay Node.js SDK.
 * SDK source: integrations/profess0rpay/nodejs/profess0rpay.js (CommonJS, module.exports)
 */

export interface Profess0rPayCreatePaymentParams {
  full_name?: string;
  email_address?: string;
  mobile_number?: string;
  amount: number;
  currency?: string; // ডিফল্ট BDT
  return_url?: string;
  webhook_url?: string;
  metadata?: Record<string, unknown>;
}

export interface Profess0rPayResult {
  ok: boolean;
  statusCode: number;
  data: Record<string, unknown> | null;
  error?: string;
  pp_id?: string;
  pp_url?: string;
}

export interface Profess0rPayWebhookResult {
  ok: boolean;
  completed: boolean;
  data?: Record<string, unknown>;
  error?: string;
}

export declare class Profess0rPayClient {
  constructor(baseUrl: string, apiKey: string);
  createPayment(params: Profess0rPayCreatePaymentParams): Promise<Profess0rPayResult>;
  verifyPayment(ppId: string): Promise<Profess0rPayResult>;
  verifyWebhook(body: unknown): Promise<Profess0rPayWebhookResult>;
}
