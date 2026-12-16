// GET /api/v1/vendor/projects/{projectId}/blocked-ips
// IPs (SHA-256 hex) that this project will refuse: IPs that already used up the
// project's "one entry per IP", and IPs that entered another project of its
// security group. Empty when the project has neither rule.
export const runtime = "edge";
export const preferredRegion = "auto";

import { NextResponse } from "next/server";
import { withVendor } from "@/lib/vendor-api/http";
import { regularProjects } from "@/lib/vendor-api/feed";

export async function GET(req: Request, ctx: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await ctx.params;
  return withVendor(req, async (vendor, prisma, origin) => {
    const code = String(projectId || "").trim();
    const [p] = await regularProjects(prisma, vendor, origin, { projectCode: code, includeHidden: true });
    if (!p) return NextResponse.json({ error: "Project not found" }, { status: 404 });
    const proj = await prisma.project.findUnique({
      where: { code },
      select: { id: true, uniqueIp: true, uniqueIpDepth: true, groupId: true },
    });
    if (!proj) return NextResponse.json({ error: "Project not found" }, { status: 404 });
    const depth = Math.max(1, proj.uniqueIpDepth || 1);
    const rows = await prisma.$queryRaw<Array<{ ipHash: string; why: string }>>`
      SELECT e."ipHash", 'DUPLICATE_IP' AS why FROM "SupplierEntry" e
      WHERE ${proj.uniqueIp} AND e."projectId" = ${proj.id} AND e."ipHash" IS NOT NULL
      GROUP BY e."ipHash" HAVING count(*) >= ${depth}
      UNION
      SELECT DISTINCT e."ipHash", 'SECURITY_GROUP' AS why FROM "SupplierEntry" e JOIN "Project" q ON q.id = e."projectId"
      WHERE ${proj.groupId}::text IS NOT NULL AND q."groupId" = ${proj.groupId} AND q.id <> ${proj.id} AND e."ipHash" IS NOT NULL
      LIMIT 50000`;
    return {
      projectId: p.projectId,
      uniqueIp: proj.uniqueIp,
      securityGroup: p.securityGroup ?? null,
      count: rows.length,
      blocked: rows.map((r) => ({ ipHash: r.ipHash, reason: r.why })),
    };
  });
}
