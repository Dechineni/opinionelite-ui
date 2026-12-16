// FILE: src/app/Thanks/Return/route.ts
//
// Sends a respondent back to their supplier when they leave BEFORE the client
// survey: failed the pre-screener, their quota was full, failed the fraud
// check, or the project was closed when they arrived.
//
//   /Thanks/Return?status=TERMINATE|OVER_QUOTA|QUALITY_TERM|CLOSE
//                 &projectId=<code or id>&supplierId=<code>&id=<respondent id>[&recid=…]
//
// It only redirects; the outcome is recorded where it happens. With no
// supplier URL for that outcome the respondent sees our Thanks page, as before.
export const runtime = "edge";
export const preferredRegion = "auto";

import { NextResponse } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { isDrakoSupplier } from "@/lib/drako/server";
import { isReservedDrakoId } from "@/lib/drako/validation";
import { fillIdentifier, vendorRedirect, type RedirectOutcome } from "@/lib/vendor-api/redirects";

const OUTCOME: Record<string, RedirectOutcome> = {
  TERMINATE: "TERMINATE",
  OVER_QUOTA: "OVERQUOTA",
  OVERQUOTA: "OVERQUOTA",
  QUALITY_TERM: "QUALITYTERM",
  QUALITYTERM: "QUALITYTERM",
  CLOSE: "CLOSE",
  CLOSED: "CLOSE",
  SURVEY_CLOSE: "CLOSE",
};

export async function GET(req: Request) {
  const url = new URL(req.url);
  const statusRaw = (url.searchParams.get("status") || "TERMINATE").trim().toUpperCase();
  const outcome = OUTCOME[statusRaw] ?? "TERMINATE";
  const projectId = (url.searchParams.get("projectId") || "").trim();
  const supplierKey = (url.searchParams.get("supplierId") || "").trim();
  const externalId = (url.searchParams.get("id") || "").trim();

  const thanks = new URL("/Thanks", url.origin);
  thanks.searchParams.set("status", statusRaw);

  // DRAKO traffic always stays on our internal Thanks page. The reserved
  // respondent ID also protects this path if a supplier key is missing or changed.
  if (isDrakoSupplier(supplierKey) || isReservedDrakoId(externalId)) {
    return NextResponse.redirect(thanks.toString(), 302);
  }

  try {
    if (supplierKey && externalId) {
      const prisma = getPrisma();
      const supplier = await prisma.supplier.findFirst({
        where: { OR: [{ id: supplierKey }, { code: supplierKey }] },
        select: {
          id: true,
          code: true,
          terminateUrl: true,
          overQuotaUrl: true,
          qualityTermUrl: true,
          surveyCloseUrl: true,
        },
      });

      const tpl =
        outcome === "TERMINATE"
          ? supplier?.terminateUrl
          : outcome === "OVERQUOTA"
            ? supplier?.overQuotaUrl
            : outcome === "QUALITYTERM"
              ? supplier?.qualityTermUrl
              : supplier?.surveyCloseUrl;

      // A supplier may be supplied by database ID rather than by code.
      if (supplier && tpl && !isDrakoSupplier(supplier.code)) {
        const next = await vendorRedirect(prisma, {
          url: fillIdentifier(tpl, externalId),
          supplier: supplier.id,
          projectId: projectId || null,
          outcome,
          identifier: externalId,
        });
        thanks.searchParams.set("next", next);
      }
    }
  } catch (err) {
    console.error("[thanks/return] supplier redirect lookup failed:", err);
  }

  return NextResponse.redirect(thanks.toString(), 302);
}
