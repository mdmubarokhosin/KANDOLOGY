import { NextResponse, type NextRequest } from "next/server";

export const dynamic = "force-dynamic";

/**
 * Contact form endpoint.
 * - Without CONTACT_WEBHOOK_URL configured it returns 501 and the UI
 *   honestly reports that delivery is not configured yet.
 * - With a webhook configured it forwards the submission as JSON POST.
 * - Spam protection: honeypot field + per-IP in-memory rate limit
 *   (5 submissions per hour per IP; per process instance).
 */

/* Simple in-memory rate limiter — adequate for a single-instance Node host. */
const hits = new Map<string, number[]>();
const RATE_WINDOW_MS = 60 * 60 * 1000;
const RATE_MAX = 5;

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < RATE_WINDOW_MS);
  if (recent.length >= RATE_MAX) {
    hits.set(ip, recent);
    return true;
  }
  recent.push(now);
  hits.set(ip, recent);
  return false;
}

export async function POST(request: NextRequest) {
  const webhook = process.env.CONTACT_WEBHOOK_URL?.trim();

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (isRateLimited(ip)) {
    return NextResponse.json({ error: "Too many submissions. Please try again later." }, { status: 429 });
  }

  let body: { name?: unknown; email?: unknown; subject?: unknown; message?: unknown; website?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  // Honeypot: any bot that fills the hidden field is silently "accepted".
  const honeypot = typeof body.website === "string" ? body.website.trim() : "";
  if (honeypot) {
    return NextResponse.json({ ok: true }, { status: 200 });
  }

  const name = typeof body.name === "string" ? body.name.trim().slice(0, 120) : "";
  const email = typeof body.email === "string" ? body.email.trim().slice(0, 200) : "";
  const subject = typeof body.subject === "string" ? body.subject.trim().slice(0, 200) : "";
  const message = typeof body.message === "string" ? body.message.trim().slice(0, 5000) : "";

  if (!name || !email || !message) {
    return NextResponse.json({ error: "name, email and message are required." }, { status: 400 });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: "Invalid email address." }, { status: 400 });
  }

  if (!webhook) {
    return NextResponse.json(
      { configured: false, error: "Contact delivery is not configured (CONTACT_WEBHOOK_URL missing)." },
      { status: 501 },
    );
  }

  // Hardening: the webhook must be HTTPS — the URL is admin-configured via env,
  // but this guards against plaintext delivery and accidental internal targets.
  if (!/^https:\/\//i.test(webhook)) {
    console.error("[kandology] CONTACT_WEBHOOK_URL must be an https:// URL");
    return NextResponse.json({ error: "Delivery is misconfigured (webhook must use https)." }, { status: 500 });
  }

  try {
    const res = await fetch(webhook, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, email, subject, message, source: "kandology-contact-form", at: new Date().toISOString() }),
    });
    if (!res.ok) {
      console.error(`[kandology] contact webhook responded ${res.status}`);
      return NextResponse.json({ error: "Delivery failed." }, { status: 502 });
    }
    return NextResponse.json({ configured: true, ok: true });
  } catch (err) {
    console.error(`[kandology] contact webhook error: ${err instanceof Error ? err.message : String(err)}`);
    return NextResponse.json({ error: "Delivery failed." }, { status: 502 });
  }
}
