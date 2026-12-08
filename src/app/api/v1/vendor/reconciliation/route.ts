// GET /api/v1/vendor/reconciliation?since=2026-12-01T00:00:00Z
// Final status of this vendor's completes after the client's reconciliation:
// APPROVED (pay) or REJECTED. Respondent IDs are the vendor's own IDs.
// `since` filters on reconciledAt and may go back 35 days (router rejections
// can come up to 30 days after a complete). A complete that changes status
// (REJECTED -> APPROVED) gets a new reconciledAt and is listed again.
export const runtime = "edge";
export const preferredRegion = "auto";

import { NextResponse } from "next/server";
import { parseSince, withVendor } from "@/lib/vendor-api/http";

export async function GET(req: Request) {
  return withVendor(req, async (vendor, prisma) => {
    const sp = new URL(req.url).searchParams;
    const since = parseSince(sp.get("since"), 35);
    if (!since) return NextResponse.json({ error: "Pass since as an ISO date-time" }, { status: 400 });

    const rows = await prisma.supplierEntry.findMany({
      where: { supplierCode: vendor.supplierCode, reconStatus: { not: null }, reconciledAt: { gt: since } },
      orderBy: { reconciledAt: "asc" },
      take: 20000,
      select: { externalId: true, projectCode: true, reconStatus: true, reconciledAt: true, finalOutcomeAt: true },
    });

    return {
      since: since.toISOString(),
      count: rows.length,
      respondents: rows.map((r) => ({
        respondentId: r.externalId,
        projectId: r.projectCode,
        status: r.reconStatus,
        completedAt: r.finalOutcomeAt?.toISOString() ?? null,
        reconciledAt: r.reconciledAt?.toISOString() ?? null,
        /** reason codes are not recorded yet */
        reason: null,
      })),
    };
  });
}
