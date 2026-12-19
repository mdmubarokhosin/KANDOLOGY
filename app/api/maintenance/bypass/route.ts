import { NextResponse, type NextRequest } from "next/server";
import crypto from "node:crypto";
import { computeBypassToken, BYPASS_COOKIE_NAME, BYPASS_COOKIE_MAX_AGE } from "@/lib/maintenance";

export const dynamic = "force-dynamic";

/**
 * Owner maintenance bypass.
 *
 * GET/POST /api/maintenance/bypass?secret=MAINTENANCE_BYPASS_SECRET
 * (or header: x-maintenance-secret)
 *
 * - The secret lives ONLY in the server environment — never in JSON,
 *   never in client code.
 * - On success sets a signed, HttpOnly cookie that middleware accepts
 *   for MAINTENANCE_BYPASS_COOKIE hours, then redirects to the homepage.
 * - Without a configured secret this endpoint is disabled entirely.
 * - DELETE clears the bypass cookie.
 */
function compareSecrets(presented: string, secret: string | undefined): boolean {
  if (!secret || !secret.trim()) return false;
  const a = crypto.createHash("sha256").update(secret.trim()).digest();
  const b = crypto.createHash("sha256").update(presented.trim()).digest();
  return crypto.timingSafeEqual(a, b);
}

function handle(request: NextRequest, method: "GET" | "POST") {
  const secret = process.env.MAINTENANCE_BYPASS_SECRET;
  if (!secret || !secret.trim()) {
    return NextResponse.json(
      { error: "Maintenance bypass is not configured. Set MAINTENANCE_BYPASS_SECRET in the server environment." },
      { status: 501 },
    );
  }

  const presented =
    request.nextUrl.searchParams.get("secret") ??
    request.headers.get("x-maintenance-secret") ??
    undefined;

  if (!presented || !compareSecrets(presented, secret)) {
    return NextResponse.json({ error: "Invalid maintenance bypass secret." }, { status: 401 });
  }

  const token = computeBypassToken(secret);
  const response =
    method === "GET"
      ? NextResponse.redirect(new URL("/", request.nextUrl.origin))
      : NextResponse.json({ ok: true, bypass: true });

  response.cookies.set({
    name: BYPASS_COOKIE_NAME,
    value: token ?? "",
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: BYPASS_COOKIE_MAX_AGE,
  });
  return response;
}

export async function GET(request: NextRequest) {
  return handle(request, "GET");
}

export async function POST(request: NextRequest) {
  return handle(request, "POST");
}

export async function DELETE() {
  const response = NextResponse.json({ ok: true, bypass: false });
  response.cookies.delete(BYPASS_COOKIE_NAME);
  return response;
}
