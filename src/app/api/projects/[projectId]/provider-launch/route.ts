// FILE: src/app/api/projects/[projectId]/provider-launch/route.ts

export const runtime = "edge";
export const preferredRegion = "auto";

import { NextResponse } from "next/server";
import { classifyProviderError, exitSource, exitUrl, recordExit, type ExitStatus } from "@/lib/respondent-exit";
import { getPrisma } from "@/lib/prisma";
import {
  ensureTolunaMember,
  generateTolunaInvite,
  type TolunaClientConfig,
} from "@/lib/providers/toluna";
import { validateDrakoAccess, requiresDrakoProtection } from "@/lib/drako/validation";

function isValidDateOnly(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function normalizeGender(value: string): "Male" | "Female" | null {
  const v = String(value || "").trim().toLowerCase();
  if (v === "male") return "Male";
  if (v === "female") return "Female";
  return null;
}

function id20(): string {
  const abc =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  const bytes = new Uint8Array(20);

  if (
    typeof globalThis !== "undefined" &&
    (globalThis as any).crypto &&
    typeof (globalThis as any).crypto.getRandomValues === "function"
  ) {
    (globalThis as any).crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }

  let s = "";
  for (let i = 0; i < bytes.length; i++) s += abc[bytes[i] % abc.length];
  return s;
}

export async function GET(
  req: Request,
  ctx: { params: Promise<{ projectId: string }> }
) {
  // set once the project is known: lets failures send the respondent back to the supplier
  let exitCtx: { projectId: string; projectKey: string; supplierId: string; externalId: string; recid: string } | null =
    null;
  const prismaForExit = getPrisma();
  const exitTo = async (status: ExitStatus, source: string) => {
    const c = exitCtx;
    if (!c) return null;
    await recordExit(prismaForExit, {
      projectId: c.projectId,
      supplierCode: c.supplierId,
      externalId: c.externalId,
      status,
      source,
    });
    return NextResponse.redirect(
      exitUrl(new URL(req.url).origin, {
        status,
        projectKey: c.projectKey,
        supplierId: c.supplierId,
        externalId: c.externalId,
        recid: c.recid,
      }),
      302
    );
  };


  try {
    const prisma = getPrisma();
    const { projectId } = await ctx.params;

    const url = new URL(req.url);
    const supplierId = (url.searchParams.get("supplierId") || "").trim();
    const externalId = (url.searchParams.get("id") || "").trim();
    const requiresProtection = await requiresDrakoProtection(prisma, supplierId, externalId);

    if (requiresProtection) {
      const validation =
        await validateDrakoAccess(
          prisma,
          projectId,
          supplierId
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

    const recid = (url.searchParams.get("recid") || "").trim();
    const birthDateFromQuery = (url.searchParams.get("birthDate") || "").trim();
    const genderFromQuery = (url.searchParams.get("gender") || "").trim();

    const project = await prisma.project.findFirst({
      where: { OR: [{ id: projectId }, { code: projectId }] },
      select: {
        id: true,
        code: true,
        countryCode: true,
        apiSurveySelection: {
          select: {
            id: true,
            quotaId: true,
            providerType: true,
          },
        },
        client: {
          select: {
            id: true,
            code: true,
            name: true,
            providerType: true,
            apiUrl: true,
            apiKey: true,
            memberApiUrl: true,
            refDataUrl: true,
            partnerAuthKey: true,
            partnerGuid: true,
            panelGuidEnUs: true,
            panelGuidEnGb: true,
            panelGuidEnCa: true,
            panelGuidEnIn: true,
            panelGuidPtBr: true,
        panelGuidsJson: true,
          },
        },
      },
    });

    if (!project) {
      return NextResponse.json({ error: "Project not found." }, { status: 404 });
    }

    if (supplierId && externalId) {
      exitCtx = { projectId: project.id, projectKey: project.code || project.id, supplierId, externalId, recid };
    }

    if (!project.apiSurveySelection?.id || !project.client?.providerType) {
      const out = await exitTo("CLOSE", "PROVIDER_REJECT: project has no client survey link");
      if (out) return out;
      return NextResponse.json(
        { error: "This project is not provider-backed." },
        { status: 400 }
      );
    }

    const providerType = String(
      project.apiSurveySelection.providerType || project.client.providerType || ""
    )
      .trim()
      .toLowerCase();

    if (providerType !== "toluna") {
      return NextResponse.json(
        {
          error: `Provider launch is not implemented for ${
            providerType || "unknown provider"
          }.`,
        },
        { status: 400 }
      );
    }

    if (!externalId) {
      return NextResponse.json(
        { error: "Respondent identifier is required." },
        { status: 400 }
      );
    }

    let birthDate = isValidDateOnly(birthDateFromQuery) ? birthDateFromQuery : "";
    let gender = normalizeGender(genderFromQuery);

    if (!birthDate || !gender) {
      const saved = await prisma.respondentLaunchProfile.findFirst({
        where: {
          projectId: project.id,
          supplierId: supplierId || null,
          externalId,
        },
        select: {
          birthDate: true,
          gender: true,
        },
      });

      if (saved) {
        if (!birthDate && saved.birthDate) {
          const yyyy = saved.birthDate.getUTCFullYear();
          const mm = String(saved.birthDate.getUTCMonth() + 1).padStart(2, "0");
          const dd = String(saved.birthDate.getUTCDate()).padStart(2, "0");
          birthDate = `${yyyy}-${mm}-${dd}`;
        }
        if (!gender && saved.gender) {
          gender = normalizeGender(saved.gender);
        }
      }
    }

    if (!birthDate || !gender) {
      return NextResponse.json(
        { error: "Respondent profile is incomplete for provider launch." },
        { status: 400 }
      );
    }

    const countryCode = String(project.countryCode || "").trim().toUpperCase();
    if (!countryCode) {
      const out = await exitTo("CLOSE", "PROVIDER_REJECT: project country missing");
      if (out) return out;
      return NextResponse.json(
        { error: "Project countryCode is missing." },
        { status: 400 }
      );
    }

    const quotaId = String(project.apiSurveySelection.quotaId || "").trim();
    if (!quotaId) {
      const out = await exitTo("CLOSE", "PROVIDER_REJECT: client quota id missing");
      if (out) return out;
      return NextResponse.json(
        { error: "Toluna quotaId is missing on ApiSurveySelection." },
        { status: 400 }
      );
    }

    const client = {
      id: project.client.id,
      code: project.client.code,
      name: project.client.name,
      apiUrl: project.client.apiUrl,
      apiKey: project.client.apiKey,
      memberApiUrl: project.client.memberApiUrl,
      refDataUrl: project.client.refDataUrl,
      partnerAuthKey: project.client.partnerAuthKey,
      partnerGuid: project.client.partnerGuid,
      panelGuidEnUs: project.client.panelGuidEnUs,
      panelGuidEnGb: project.client.panelGuidEnGb,
      panelGuidEnCa: project.client.panelGuidEnCa,
      panelGuidEnIn: project.client.panelGuidEnIn,
      panelGuidPtBr: project.client.panelGuidPtBr,
      panelGuidsJson: project.client.panelGuidsJson,
    } satisfies TolunaClientConfig;

    // Router respondents: pass their router answers to the client profile too,
    // so the client does not have to ask them again.
    let extraAnswers: Array<{ QuestionID: number; AnswerID: number }> = [];
    try {
      const routed = await prisma.routerSession.findFirst({
        where: {
          projectId: project.id,
          supplierCode: supplierId,
          rid: externalId,
          status: "ROUTED",
        },
        orderBy: { createdAt: "desc" },
        select: { answersJson: true },
      });
      const provider = routed?.answersJson
        ? (JSON.parse(routed.answersJson)?.__provider as Record<string, string[]> | undefined)
        : undefined;
      if (provider) {
        extraAnswers = Object.entries(provider).flatMap(([qid, ids]) =>
          (Array.isArray(ids) ? ids : []).map((aid) => ({
            QuestionID: Number(qid),
            AnswerID: Number(aid),
          }))
        );
      }
    } catch (e) {
      console.error("router answers lookup failed:", e);
    }

    await ensureTolunaMember({
      client,
      extraAnswers,
      profile: {
        memberCode: externalId,
        birthDate,
        gender,
        countryCode,
      },
    });

    const invite = await generateTolunaInvite({
      client,
      countryCode,
      memberCode: externalId,
      quotaId,
    });

    let redirectRow = await prisma.surveyRedirect.findFirst({
      where: {
        projectId: project.id,
        supplierId: supplierId || null,
        externalId,
        result: null,
      },
      orderBy: { createdAt: "desc" },
      select: { id: true },
    });

    const destination = invite.inviteUrl;

    if (redirectRow) {
      await prisma.surveyRedirect.update({
        where: { id: redirectRow.id },
        data: {
          destination,
        },
      });
    } else {
      redirectRow = await prisma.surveyRedirect.create({
        data: {
          id: id20(),
          projectId: project.id,
          supplierId: supplierId || null,
          externalId,
          destination,
          ...(recid?.trim() ? { recid } : {})
        },
        select: { id: true },
      });
    }

    return NextResponse.redirect(invite.inviteUrl, 302);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Unknown provider-launch error";
    console.error("provider-launch error:", err);
    // client rejected the respondent (not qualified, quota full, closed…) or the
    // call failed: record it and send them back to the supplier, never a raw error
    const out = await exitTo(classifyProviderError(message), exitSource("PROVIDER_REJECT", message));
    if (out) return out;
    return NextResponse.json({ error: message }, { status: 500 });
  }
}