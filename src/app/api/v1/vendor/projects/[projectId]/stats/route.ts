// GET /api/v1/vendor/projects/{projectId}/stats
// Live counts for one project: all suppliers, and this vendor's own traffic.
export const runtime = "edge";
export const preferredRegion = "auto";

import { NextResponse } from "next/server";
import { withVendor } from "@/lib/vendor-api/http";
import { regularProjects, routerProjects } from "@/lib/vendor-api/feed";

type Row = { mine: boolean; outcome: string | null; n: bigint | number };

function summarize(rows: Row[], mine: boolean | null) {
  const pick = rows.filter((r) => mine === null || r.mine === mine);
  const count = (o: string | null) => pick.filter((r) => r.outcome === o).reduce((a, r) => a + Number(r.n), 0);
  const entrants = pick.reduce((a, r) => a + Number(r.n), 0);
  const completes = count("COMPLETE");
  return {
    entrants,
    completes,
    terminates: count("TERMINATE"),
    overQuota: count("OVER_QUOTA"),
    qualityTerms: count("QUALITY_TERM"),
    surveyClosed: count("SURVEY_CLOSE"),
    noOutcomeYet: count(null),
    conversionPct: entrants ? Math.round((completes / entrants) * 1000) / 10 : 0,
  };
}

export async function GET(req: Request, ctx: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await ctx.params;
  return withVendor(req, async (vendor, prisma, origin) => {
    const code = String(projectId || "").trim();
    const opts = { projectCode: code, includeHidden: true };
    const [regular, router] = await Promise.all([
      regularProjects(prisma, vendor, origin, opts),
      routerProjects(prisma, vendor, origin, opts),
    ]);
    const p = regular[0] ?? router[0];
    if (!p) return NextResponse.json({ error: "Project not found" }, { status: 404 });
    const proj = await prisma.project.findUnique({ where: { code }, select: { id: true } });
    const rows = proj
      ? await prisma.$queryRaw<Row[]>`
          SELECT ("supplierCode" = ${vendor.supplierCode}) AS mine, "finalOutcome" AS outcome, count(*) AS n
          FROM "SupplierEntry" WHERE "projectId" = ${proj.id} GROUP BY 1, 2`
      : [];
    return {
      projectId: p.projectId,
      status: p.status,
      expected: { ir: p.ir, loi: p.loi },
      nRequired: p.nRequired,
      all: summarize(rows, null),
      yours: summarize(rows, true),
      generatedAt: new Date().toISOString(),
    };
  });
}
