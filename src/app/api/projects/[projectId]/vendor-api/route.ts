// FILE: src/app/api/projects/[projectId]/vendor-api/route.ts
//
// GET            { enabled, vendors }
// POST {enabled} switch "Send to API vendors" on/off for a regular project.
// On: the project is mapped to every API vendor (their own CPI/quota can then
// be edited on the Supplier tab) and they are notified. Off: removed from their
// list and they are notified to stop.

export const runtime = "edge";
export const preferredRegion = "auto";

import { NextResponse } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { isLoggedIn } from "@/lib/api-module/auth";
import { buildSupplierUrl } from "@/lib/supplier-url";
import { notifyVendors, regularFeedVendorIds } from "@/lib/vendor-api/events";
import { loadVendorCpiSettings, vendorCpi } from "@/lib/vendor-api/cpi";

async function load(prisma: ReturnType<typeof getPrisma>, projectId: string) {
  return prisma.project.findFirst({
    where: { OR: [{ id: projectId }, { code: projectId }] },
    select: {
      id: true, code: true, name: true, status: true, projectType: true, sampleSize: true, clickQuota: true,
      projectCpi: true, vendorApiEnabled: true, apiSurveySelection: { select: { id: true } },
    },
  });
}

export async function GET(req: Request, ctx: { params: Promise<{ projectId: string }> }) {
  if (!isLoggedIn(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const prisma = getPrisma();
  const { projectId } = await ctx.params;
  const p = await load(prisma, projectId);
  if (!p) return NextResponse.json({ error: "Project not found" }, { status: 404 });
  const vendorIds = await regularFeedVendorIds(prisma);
  return NextResponse.json({
    enabled: p.vendorApiEnabled,
    isApiProject: !!p.apiSurveySelection,
    vendors: vendorIds.length,
  });
}

export async function POST(req: Request, ctx: { params: Promise<{ projectId: string }> }) {
  if (!isLoggedIn(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const prisma = getPrisma();
    const { projectId } = await ctx.params;
    const b = await req.json().catch(() => ({} as any));
    const enabled = !!b?.enabled;

    const p = await load(prisma, projectId);
    if (!p) return NextResponse.json({ error: "Project not found" }, { status: 404 });
    if (p.apiSurveySelection) {
      return NextResponse.json(
        { error: "Client API projects reach vendors through the router, not this switch." },
        { status: 400 }
      );
    }

    const now = new Date();
    await prisma.project.update({
      where: { id: p.id },
      data: { vendorApiEnabled: enabled, vendorApiChangedAt: now },
    });

    const vendorIds = await regularFeedVendorIds(prisma);

    if (enabled && vendorIds.length > 0) {
      // give each API vendor a mapping (CPI, quota, link) if it has none yet
      const [settings, rules, existing, vendors] = await Promise.all([
        loadVendorCpiSettings(prisma),
        prisma.vendorApiAccess.findMany({ where: { supplierId: { in: vendorIds } } }),
        prisma.projectSupplierMap.findMany({
          where: { projectId: p.id, supplierId: { in: vendorIds } },
          select: { supplierId: true },
        }),
        prisma.supplier.findMany({ where: { id: { in: vendorIds } }, select: { id: true, code: true } }),
      ]);
      const has = new Set(existing.map((e) => e.supplierId));
      const ruleBy = new Map(rules.map((r) => [r.supplierId, r]));
      const origin = new URL(req.url).origin;
      for (const v of vendors.filter((x) => !has.has(x.id))) {
        await prisma.projectSupplierMap.create({
          data: {
            projectId: p.id,
            supplierId: v.id,
            quota: p.sampleSize,
            clickQuota: p.clickQuota,
            // vendor CPI from its rule (never the client CPI itself)
            cpi: (() => {
              const r = ruleBy.get(v.id);
              const rule = {
                cpiMode: r?.cpiMode ?? "STANDARD",
                payoutPct: r?.payoutPct == null ? null : Number(r.payoutPct),
                shownClientCpiPct: Number(r?.shownClientCpiPct ?? 50),
              };
              return vendorCpi(Number(p.projectCpi) || 0, rule, settings).cpi.toFixed(2);
            })(),
            redirectionType: "STATIC_REDIRECT",
            allowTraffic: true,
            supplierUrl: buildSupplierUrl({ uiBase: origin, projectCode: p.code, supplierCode: v.code, projectType: p.projectType }),
          },
        });
      }
    }

    await notifyVendors(prisma, {
      supplierIds: vendorIds,
      type: enabled ? "project.published" : "project.unpublished",
      projectCode: p.code,
      data: { status: enabled && p.status === "ACTIVE" ? "LIVE" : "CLOSED" },
    });

    return NextResponse.json({ ok: true, enabled, vendors: vendorIds.length });
  } catch (err: any) {
    return NextResponse.json({ error: "Failed to update", detail: String(err?.message ?? err) }, { status: 500 });
  }
}
