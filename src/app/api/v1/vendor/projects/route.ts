// GET /api/v1/vendor/projects?type=regular|router
// Live projects for the calling vendor. Header: X-Api-Key: <key>
export const runtime = "edge";
export const preferredRegion = "auto";

import { withVendor } from "@/lib/vendor-api/http";
import { regularProjects, routerProjects } from "@/lib/vendor-api/feed";

export async function GET(req: Request) {
  return withVendor(req, async (vendor, prisma, origin) => {
    const type = (new URL(req.url).searchParams.get("type") || "").toLowerCase();
    const [regular, router] = await Promise.all([
      type === "router" ? Promise.resolve([]) : regularProjects(prisma, vendor, origin),
      type === "regular" ? Promise.resolve([]) : routerProjects(prisma, vendor, origin),
    ]);
    const projects = [...regular, ...router];
    return { vendor: vendor.supplierName, count: projects.length, generatedAt: new Date().toISOString(), projects };
  });
}
