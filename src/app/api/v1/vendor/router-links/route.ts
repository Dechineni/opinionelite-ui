// GET /api/v1/vendor/router-links
// One router link per country. Replace [identifier] with your respondent ID.
// The same respondent can use the link again: the router sends them to a
// survey they have not tried yet.
export const runtime = "edge";
export const preferredRegion = "auto";

import { withVendor } from "@/lib/vendor-api/http";
import { routerLinks } from "@/lib/vendor-api/feed";

export async function GET(req: Request) {
  return withVendor(req, async (vendor, prisma, origin) => ({ links: await routerLinks(prisma, vendor, origin) }));
}
