// FILE: src/app/api/api-module/recon/route.ts
//
// POST { ids: string[], clientId? }
// Reconcile API surveys from the IDs the client approved (same rules as PanelIQ):
//   - each ID is matched to its survey and supplier (our pid or the respondent ID)
//   - matched completes are APPROVED
//   - per survey, completes up to the client's latest approved one that are
//     not in the list are REJECTED; newer completes stay pending
//   - surveys can still be live

export const runtime = "edge";
export const preferredRegion = "auto";

import { NextResponse } from "next/server";
import { isSameOriginRequest } from "@/lib/auth/request";
import { getPrisma } from "@/lib/prisma";
import { canUseApiModule } from "@/lib/api-module/auth";
import { notifyVendors } from "@/lib/vendor-api/events";

const MAX_IDS = 20000;

export async function POST(req: Request) {
  if (!isSameOriginRequest(req)) return NextResponse.json({ error: "Forbidden origin" }, { status: 403 });
  if (!(await canUseApiModule(req))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const prisma = getPrisma();
    const b = await req.json().catch(() => ({} as any));
    const clientId = String(b?.clientId || "").trim();
    // "api" (default): client API projects only; "all": regular projects too
    const scope = b?.scope === "all" ? "all" : "api";
    const ids: string[] = Array.from(
      new Set<string>(
        (Array.isArray(b?.ids) ? b.ids : String(b?.ids || "").split(/[\s,;]+/))
          .map((x: unknown) => String(x ?? "").trim())
          .filter(Boolean)
      )
    );

    if (ids.length === 0) return NextResponse.json({ error: "Paste at least one ID" }, { status: 400 });
    if (ids.length > MAX_IDS) {
      return NextResponse.json({ error: `Up to ${MAX_IDS} IDs at a time` }, { status: 400 });
    }

    const projectFilter = {
      ...(scope === "api" ? { apiSurveySelection: { isNot: null } } : {}),
      ...(clientId ? { clientId } : {}),
    };

    // IDs can be our pid (SurveyRedirect id) ...
    const redirects = await prisma.surveyRedirect.findMany({
      where: { id: { in: ids }, project: projectFilter },
      select: { id: true, projectId: true, externalId: true },
    });
    const pidKeys = new Set(redirects.map((r) => `${r.projectId}|${r.externalId}`));

    // ... or the respondent ID
    const externalIds = Array.from(
      new Set([...ids, ...redirects.map((r) => r.externalId || "").filter(Boolean)])
    );

    const entries = await prisma.supplierEntry.findMany({
      where: {
        finalOutcome: "COMPLETE",
        externalId: { in: externalIds },
        project: projectFilter,
      },
      select: {
        id: true, projectId: true, externalId: true, supplierCode: true, finalOutcomeAt: true,
        project: { select: { code: true } },
      },
    });

    const idSet = new Set(ids);
    const approved = entries.filter(
      (e) => idSet.has(e.externalId) || pidKeys.has(`${e.projectId}|${e.externalId}`)
    );

    const matchedIds = new Set<string>();
    for (const e of approved) {
      if (idSet.has(e.externalId)) matchedIds.add(e.externalId);
    }
    for (const r of redirects) {
      if (approved.some((e) => e.projectId === r.projectId && e.externalId === r.externalId)) {
        matchedIds.add(r.id);
      }
    }
    const unmatched = ids.filter((x) => !matchedIds.has(x));

    const now = new Date();
    const approvedIds = approved.map((e) => e.id);
    let approvedCount = 0;
    let rejectedCount = 0;

    if (approvedIds.length > 0) {
      approvedCount = await prisma.$executeRaw`UPDATE "SupplierEntry" SET "reconStatus" = 'APPROVED', "reconciledAt" = ${now} WHERE "id" = ANY(${approvedIds}::text[])`;

      // latest approved complete per survey
      const latest = new Map<string, Date>();
      for (const e of approved) {
        const t = e.finalOutcomeAt;
        if (!t) continue;
        const prev = latest.get(e.projectId);
        if (!prev || t > prev) latest.set(e.projectId, t);
      }
      const projectIds = Array.from(latest.keys());
      const cutoffs = projectIds.map((p) => latest.get(p)!.toISOString());

      if (projectIds.length > 0) {
        rejectedCount = await prisma.$executeRaw`
          UPDATE "SupplierEntry" AS se
          SET "reconStatus" = 'REJECTED', "reconciledAt" = ${now}
          FROM (SELECT unnest(${projectIds}::text[]) AS pid, unnest(${cutoffs}::timestamp[]) AS cutoff) AS v
          WHERE se."projectId" = v.pid
            AND se."finalOutcome" = 'COMPLETE'
            AND se."finalOutcomeAt" <= v.cutoff
            AND se."reconStatus" IS NULL
            AND NOT (se."id" = ANY(${approvedIds}::text[]))`;
      }
    }

    const byProject = new Map<string, { code: string; approved: number }>();
    for (const e of approved) {
      const row = byProject.get(e.projectId) ?? { code: e.project.code, approved: 0 };
      row.approved += 1;
      byProject.set(e.projectId, row);
    }

    // tell API vendors which of their respondents were approved / rejected
    if (approvedCount > 0 || rejectedCount > 0) {
      try {
        const projectIds = Array.from(new Set(approved.map((e) => e.projectId)));
        const judged = await prisma.supplierEntry.findMany({
          where: { projectId: { in: projectIds }, reconciledAt: now },
          select: { supplierCode: true, externalId: true, reconStatus: true, projectCode: true },
        });
        const codes = Array.from(new Set(judged.map((j) => j.supplierCode)));
        const vendors = await prisma.supplier.findMany({
          where: { code: { in: codes } },
          select: { id: true, code: true },
        });
        for (const v of vendors) {
          const mine = judged.filter((j) => j.supplierCode === v.code);
          await notifyVendors(prisma, {
            supplierIds: [v.id],
            type: "reconciliation.completed",
            data: {
              approved: mine.filter((j) => j.reconStatus === "APPROVED").map((j) => ({ respondentId: j.externalId, projectId: j.projectCode })),
              rejected: mine.filter((j) => j.reconStatus === "REJECTED").map((j) => ({ respondentId: j.externalId, projectId: j.projectCode })),
            },
          });
        }
      } catch (e) {
        console.error("[recon] vendor notification failed:", e);
      }
    }

    return NextResponse.json({
      received: ids.length,
      matched: matchedIds.size,
      approved: approvedCount,
      rejected: rejectedCount,
      unmatched: unmatched.slice(0, 200),
      unmatchedCount: unmatched.length,
      surveys: Array.from(byProject.values()).sort((a, b) => a.code.localeCompare(b.code)),
    });
  } catch (err: any) {
    return NextResponse.json({ error: "Reconciliation failed", detail: String(err?.message ?? err) }, { status: 500 });
  }
}
