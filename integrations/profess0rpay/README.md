# Profess0rPay Official PHP & Node.js SDK (v2.0.0)

Zero-dependency clients for integrating custom PHP, Laravel, Next.js, Express, or Telegram Bot apps with your self-hosted Profess0rPay v2.0 gateway.

## Included
- `php/Profess0rPay.php` — Drop-in PHP 7.4+ / 8.x client
- `php/example-checkout.php` — Redirect checkout example
- `php/example-webhook.php` — Double-verified webhook receiver example
- `nodejs/profess0rpay.js` — Drop-in Node.js 18+ client (built-in `fetch`)
- `nodejs/example-express.js` — Express checkout + webhook example

## Setup Checklist
1. Create a Brand API Key in **Profess0rPay → Brand Settings → API Keys** with `Create Payment` and `Verify Payment` permissions.
2. Whitelist your site domain in **Profess0rPay → Domains**.
3. Always double-verify incoming webhooks via `verifyWebhook()` before marking orders paid.
