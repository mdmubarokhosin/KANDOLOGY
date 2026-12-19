/**
 * Profess0rPay Official Node.js SDK (v2.0.0)
 * Zero dependencies — works with Node.js 18+ (built-in fetch).
 */

class Profess0rPayClient {
  constructor(baseUrl, apiKey) {
    let url = String(baseUrl || '').trim().replace(/\/+$/, '');
    if (url && !/^https?:\/\//i.test(url)) {
      const isLocal = /^localhost|^127\.|^10\.|^192\.168\./i.test(url);
      url = (isLocal ? 'http://' : 'https://') + url;
    }
    this.baseUrl = url;
    this.apiKey = String(apiKey || '').trim();
  }

  async _post(path, payload) {
    let res;
    try {
      res = await fetch(`${this.baseUrl}${path}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
          'Authorization': `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify(payload),
      });
    } catch (err) {
      return {
        ok: false,
        statusCode: 0,
        data: null,
        error: (err && err.message) ? `Network error: ${err.message}` : 'Network request failed',
      };
    }

    let data = null;
    try {
      data = await res.json();
    } catch (_) {
      data = null;
    }

    if (res.ok && data) {
      return { ok: true, statusCode: res.status, data };
    }
    const error = (data && (data.error?.message || data.message)) || `HTTP ${res.status}`;
    return { ok: false, statusCode: res.status, data, error };
  }

  async createPayment(params) {
    const payload = {
      full_name: params.full_name || 'Customer',
      email_address: params.email_address || 'customer@example.com',
      mobile_number: params.mobile_number || '00000000000',
      amount: Number(Number(params.amount || 0).toFixed(2)),
      currency: String(params.currency || 'BDT').toUpperCase(),
      return_url: params.return_url || '',
      webhook_url: params.webhook_url || '',
      metadata: params.metadata || {},
    };

    const res = await this._post('/api/create-payment', payload);
    if (res.ok && res.data?.pp_url) {
      return { ...res, pp_id: res.data.pp_id || '', pp_url: res.data.pp_url };
    }
    return { ...res, ok: false };
  }

  async verifyPayment(ppId) {
    const clean = String(ppId || '').trim();
    if (!/^[A-Za-z0-9_\-]{1,64}$/.test(clean)) {
      return { ok: false, statusCode: 400, error: 'Invalid pp_id' };
    }
    return this._post('/api/verify-payment', { pp_id: clean });
  }

  async verifyWebhook(body) {
    let parsed = null;
    if (typeof body === 'string') {
      try {
        parsed = JSON.parse(body || '{}');
      } catch (_) {
        return { ok: false, completed: false, error: 'Malformed webhook JSON' };
      }
    } else if (body && typeof body === 'object' && !Array.isArray(body)) {
      parsed = body;
    }

    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ok: false, completed: false, error: 'Invalid webhook payload' };
    }

    const ppId = String(parsed.pp_id || '').trim();
    if (!ppId) {
      return { ok: false, completed: false, error: 'Missing pp_id in webhook body' };
    }
    const verify = await this.verifyPayment(ppId);
    if (!verify.ok) {
      return { ok: false, completed: false, error: verify.error || 'Verification failed' };
    }
    return {
      ok: true,
      completed: String(verify.data?.status || '').toLowerCase() === 'completed',
      data: verify.data,
    };
  }
}

module.exports = { Profess0rPayClient };
