// GET /api/v1/vendor/blocked-ips
// System block list: IPs refused on every project. IPs are given as SHA-256 hex
// of the IP text (see the docs); the IPs themselves are never shared.
export const runtime = "edge";
export const preferredRegion = "auto";

import { withVendor } from "@/lib/vendor-api/http";

export async function GET(req: Request) {
  return withVendor(req, async (_vendor, prisma) => {
    const rows = await prisma.blockedIp.findMany({
      where: { blockedUntil: { gt: new Date() } },
      orderBy: { updatedAt: "desc" },
      take: 50000,
      select: { ipHash: true, reason: true, blockedUntil: true },
    });
    return {
      hash: "SHA-256 hex of the IP as text (IPv4 dotted; IPv6 lower case as sent; ::ffff:a.b.c.d counts as a.b.c.d)",
      count: rows.length,
      blocked: rows.map((r) => ({ ipHash: r.ipHash, reason: r.reason, blockedUntil: r.blockedUntil.toISOString() })),
    };
  });
}
