export const runtime = "edge";
import { NextResponse } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { eventForStatus, notifyVendors, regularFeedVendorIds } from "@/lib/vendor-api/events";

export async function PATCH(
  req: Request,
  context:{ params: Promise<{ projectId: string }> }
) {
  try {
    const prisma = getPrisma();
    const { projectId } = await context.params;
    const body = await req.json();

    const validStatuses = [
  "ACTIVE",
  "INACTIVE",
  "CLOSED",
  "INVOICED",
  "BID",
];

if (!validStatuses.includes(body.status)) {
  return NextResponse.json(
    { error: `Invalid status: ${body.status}` },
    { status: 400 }
  );
}


    const before = await prisma.project.findUnique({
      where: { id: projectId },
      select: { code: true, status: true, vendorApiEnabled: true },
    });

    await prisma.project.update({
      where: { id: projectId },
      data: { status: body.status },
    });

    // projects shared with API vendors: tell them to pause / resume / stop
    const event = before?.vendorApiEnabled ? eventForStatus(before.status, body.status) : null;
    if (before && event) {
      await notifyVendors(prisma, {
        supplierIds: await regularFeedVendorIds(prisma),
        type: event,
        projectCode: before.code,
        data: { status: body.status === "ACTIVE" ? "LIVE" : body.status === "INACTIVE" ? "PAUSED" : "CLOSED" },
      });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("STATUS UPDATE ERROR:", error);
    return NextResponse.json(
      { error: "Failed to update project status" },
      { status: 500 }
    );
  }
}
