import { NextResponse } from "next/server";
import { getContent } from "@/lib/content";
import { isMaintenanceActive } from "@/lib/maintenance";

export const dynamic = "force-dynamic";

/** Lightweight health endpoint — stays reachable during maintenance. */
export async function GET() {
  const content = getContent();
  return NextResponse.json({
    ok: true,
    site: content?.site.name ?? "KANDOLOGY",
    maintenance: isMaintenanceActive(content?.maintenance),
    time: new Date().toISOString(),
  });
}
