// GET /api/v1/vendor/projects/{projectId}
// One project, including when it is paused or closed (so vendors can stop it).
export const runtime = "edge";
export const preferredRegion = "auto";

import { NextResponse } from "next/server";
import { withVendor } from "@/lib/vendor-api/http";
import { regularProjects, routerProjects } from "@/lib/vendor-api/feed";

export async function GET(req: Request, ctx: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await ctx.params;
  return withVendor(req, async (vendor, prisma, origin) => {
    const code = String(projectId || "").trim();
    const opts = { projectCode: code, includeHidden: true };
    const [regular, router] = await Promise.all([
      regularProjects(prisma, vendor, origin, opts),
      routerProjects(prisma, vendor, origin, opts),
    ]);
    const project = regular[0] ?? router[0];
    if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404 });
    return { project };
  });
}
