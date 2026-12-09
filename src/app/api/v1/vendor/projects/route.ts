// GET /api/v1/vendor/projects?type=regular|router[&limit=500&offset=0]
// Live projects for the calling vendor. Header: X-Api-Key: <key>
// All of them by default; limit/offset page through a long list (total says how many).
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
    const all = [...regular, ...router];
    const sp = new URL(req.url).searchParams;
    const offset = Math.max(0, Math.floor(Number(sp.get("offset")) || 0));
    const limitRaw = Math.floor(Number(sp.get("limit")) || 0);
    const projects = limitRaw > 0 ? all.slice(offset, offset + limitRaw) : all.slice(offset);
    const next = offset + projects.length;
    return {
      vendor: vendor.supplierName,
      total: all.length,
      count: projects.length,
      offset,
      nextOffset: next < all.length ? next : null,
      generatedAt: new Date().toISOString(),
      projects,
    };
  });
}
