// GET /api/v1/vendor/security-groups
// Live projects that exclude each other: a respondent (or IP) that entered one
// project of a group is refused by the others. Group IDs are masked and stable.
export const runtime = "edge";
export const preferredRegion = "auto";

import { withVendor } from "@/lib/vendor-api/http";
import { regularProjects } from "@/lib/vendor-api/feed";

export async function GET(req: Request) {
  return withVendor(req, async (vendor, prisma, origin) => {
    const projects = await regularProjects(prisma, vendor, origin);
    const groups = new Map<string, string[]>();
    for (const p of projects) if (p.securityGroup) groups.set(p.securityGroup, [...(groups.get(p.securityGroup) || []), p.projectId]);
    return {
      rule: "A respondent ID or IP that entered one project of a group is refused by the other projects of that group.",
      groups: [...groups.entries()].map(([securityGroup, projectIds]) => ({ securityGroup, projectIds: projectIds.sort() })),
    };
  });
}
