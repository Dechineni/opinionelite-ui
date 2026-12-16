export const runtime = "edge";
export const preferredRegion = "auto";

import { NextResponse } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { isUsableExternalId } from "@/lib/identifiers";
import { normCountry, respondentCountry } from "@/lib/survey-routing";
import { ipHash, requestIp } from "@/lib/respondent-security";
import { validateDrakoAccess, requiresDrakoProtection } from "@/lib/drako/validation";

export async function POST(
  req: Request,
  ctx: { params: Promise<{ projectId: string }> }
) {
  try {
    const prisma = getPrisma();
    const { projectId } = await ctx.params;

    const body = await req.json().catch(() => ({}));

    const supplierCode = String(body?.supplierId || "").trim();
    const externalId = String(body?.externalId || body?.id || "").trim();
    const recid = String(body?.recid || "").trim();
    // respondent's country: per-country supplier link (&country=XX) first, else detected from IP
    const countryCode = respondentCountry({ param: body?.country, ip: req.headers.get("cf-ipcountry") });
    const entryIpHash = await ipHash(requestIp(req));

    if (!projectId || !supplierCode || !externalId) {
      return NextResponse.json(
        {
          error: "Missing projectId, supplierId, or externalId",
        },
        { status: 400 }
      );
    }

    if (!isUsableExternalId(externalId)) {
      return NextResponse.json({ error: "Invalid externalId" }, { status: 400 });
    }

    const project = await prisma.project.findFirst({
      where: {
        OR: [{ id: projectId }, { code: projectId }],
      },
      select: {
        id: true,
        code: true,
      },
    });

    if (!project) {
      return NextResponse.json(
        { error: "Project not found" },
        { status: 404 }
      );
    }

    const requiresProtection = await requiresDrakoProtection(prisma, supplierCode, externalId);

    if (requiresProtection) {
      const validation = await validateDrakoAccess(
        prisma,
        projectId,
        supplierCode
      );

      if (!validation.valid) {
        return NextResponse.json(
          {
            error:
              "This survey is currently unavailable.",
          },
          {
            status: validation.status,
          }
        );
      }
    }

    const entry = await prisma.supplierEntry.upsert({
      where: {
        projectId_supplierCode_externalId: {
          projectId: project.id,
          supplierCode,
          externalId,
        },
      },

      create: {
        projectId: project.id,
        projectCode: project.code,
        supplierCode,
        externalId,
        currentStage: "ENTERED",
        entryCount: 1,
        recid,
        countryCode,
        // hashed IP for unique-IP / security-group checks and vendor lists (IP itself not stored)
        ipHash: entryIpHash,
      },

      update: {
        projectCode: project.code,
        lastEnteredAt: new Date(),
        entryCount: {
          increment: 1,
        },
        ...(recid?.trim() ? { recid } : {}),
        // a per-country link names the country explicitly: keep it up to date
        ...(normCountry(body?.country) ? { countryCode: normCountry(body?.country) } : {}),
      },

      select: {
        id: true,
        projectCode: true,
        supplierCode: true,
        externalId: true,
        firstEnteredAt: true,
        lastEnteredAt: true,
        entryCount: true,
        currentStage: true,
        recid : true
      },
    });

    return NextResponse.json({
      ok: true,
      entry,
    });
  } catch (error) {
    console.error("Failed to track supplier entry:", error);

    return NextResponse.json(
      {
        error: "Failed to track supplier entry",
      },
      { status: 500 }
    );
  }
}