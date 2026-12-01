// GET /api/v1/vendor/changes?since=2026-12-01T10:00:00Z
// Projects that changed since a time (published, updated, paused, closed).
// Status PAUSED/CLOSED means: stop sending traffic. Up to 7 days back.
export const runtime = "edge";
export const preferredRegion = "auto";

import { NextResponse } from "next/server";
import { parseSince, withVendor } from "@/lib/vendor-api/http";
import { regularProjects, routerProjects } from "@/lib/vendor-api/feed";

export async function GET(req: Request) {
  return withVendor(req, async (vendor, prisma, origin) => {
    const since = parseSince(new URL(req.url).searchParams.get("since"));
    if (!since) return NextResponse.json({ error: "Pass since as an ISO date-time" }, { status: 400 });
    const opts = { since, includeHidden: true };
    const [regular, router] = await Promise.all([
      regularProjects(prisma, vendor, origin, opts),
      routerProjects(prisma, vendor, origin, opts),
    ]);
    const changes = [...regular, ...router].sort((a, b) => a.updatedAt.localeCompare(b.updatedAt));
    return { since: since.toISOString(), until: new Date().toISOString(), count: changes.length, changes };
  });
}
