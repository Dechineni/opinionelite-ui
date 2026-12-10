// FILE: src/app/api/projects/[projectId]/activity/route.ts
// GET ?unit=hour|day|week&tz=Asia/Kolkata
// Entrants (first entry) and outcomes (finalOutcomeAt) per hour, day or week,
// plus overall totals for the tiles on the Project Detail page.
export const runtime = "edge";

import { NextResponse } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { ACTIVITY_SPAN, bucketKeys, fillGrid, normTz, normUnit, type ActivityRow } from "@/lib/project-activity";

export async function GET(req: Request, ctx: { params: Promise<{ projectId: string }> }) {
  const prisma = getPrisma();
  const { projectId: key } = await ctx.params;
  const sp = new URL(req.url).searchParams;
  const unit = normUnit(sp.get("unit"));
  const tz = normTz(sp.get("tz"));

  const project = await prisma.project.findFirst({
    where: { OR: [{ id: key }, { code: key }] },
    select: { id: true, sampleSize: true },
  });
  if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404 });

  // a little wider than the window; buckets outside it are dropped by fillGrid
  const spanMs = { hour: 3600000, day: 86400000, week: 7 * 86400000 }[unit] * (ACTIVITY_SPAN[unit] + 2);
  const since = new Date(Date.now() - spanMs);

  // timestamps are stored as UTC without zone: convert to the viewer's zone, then bucket
  const rows = await prisma.$queryRaw<ActivityRow[]>`
    SELECT to_char(date_trunc(${unit}, ("firstEnteredAt" AT TIME ZONE 'UTC') AT TIME ZONE ${tz}), 'YYYY-MM-DD"T"HH24') AS bucket,
           'ENTRANT' AS series, count(*)::int AS n
    FROM "SupplierEntry"
    WHERE "projectId" = ${project.id} AND "firstEnteredAt" >= ${since}
    GROUP BY 1
    UNION ALL
    SELECT to_char(date_trunc(${unit}, ("finalOutcomeAt" AT TIME ZONE 'UTC') AT TIME ZONE ${tz}), 'YYYY-MM-DD"T"HH24') AS bucket,
           upper("finalOutcome") AS series, count(*)::int AS n
    FROM "SupplierEntry"
    WHERE "projectId" = ${project.id} AND "finalOutcome" IS NOT NULL AND "finalOutcomeAt" >= ${since}
    GROUP BY 1, 2`;

  const totalsRows = await prisma.$queryRaw<{ series: string; n: number }[]>`
    SELECT coalesce(upper("finalOutcome"), 'IN_PROGRESS') AS series, count(*)::int AS n
    FROM "SupplierEntry" WHERE "projectId" = ${project.id}
    GROUP BY 1`;
  const totals: Record<string, number> = { ENTRANT: 0 };
  for (const r of totalsRows) {
    totals[r.series] = Number(r.n);
    totals.ENTRANT += Number(r.n);
  }

  const keys = bucketKeys(unit, tz);
  return NextResponse.json(
    { unit, tz, sampleSize: project.sampleSize, totals, buckets: fillGrid(keys, rows) },
    { headers: { "Cache-Control": "no-store" } }
  );
}
