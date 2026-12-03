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
import { authenticatedUser, isSameOriginRequest } from "@/lib/auth/request";
import { buildSupplierUrl } from "@/lib/supplier-url";
import { notifyVendors, regularFeedVendorIds } from "@/lib/vendor-api/events";
import { loadVendorCpiSettings, vendorCpi } from "@/lib/vendor-api/cpi";

async function load(prisma: ReturnType<typeof getPrisma>, projectId: string) {
  return prisma.project.findFirst({
    where: { OR: [{ id: projectId }, { code: projectId }] },
    select: {
      id: true, code: true, name: true, status: true, projectType: true, sampleSize: true, clickQuota: true,
      projectCpi: true, vendorCpiOverride: true, vendorApiEnabled: true, apiSurveySelection: { select: { id: true } },
    },
  });
}

export async function GET(req: Request, ctx: { params: Promise<{ projectId: string }> }) {
  if (!(await authenticatedUser(req))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const prisma = getPrisma();
  const { projectId } = await ctx.params;
  const p = await load(prisma, projectId);
  if (!p) return NextResponse.json({ error: "Project not found" }, { status: 404 });
  const vendorIds = await regularFeedVendorIds(prisma);
  return NextResponse.json({
    enabled: p.vendorApiEnabled,
    vendorCpiOverride: p.vendorCpiOverride == null ? null : Number(p.vendorCpiOverride),
    isApiProject: !!p.apiSurveySelection,
    vendors: vendorIds.length,
  });
}

export async function POST(req: Request, ctx: { params: Promise<{ projectId: string }> }) {
  const actor = await authenticatedUser(req);
  if (!actor) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (actor.role !== "admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  if (!isSameOriginRequest(req)) return NextResponse.json({ error: "Forbidden origin" }, { status: 403 });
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
              return vendorCpi(Number(p.projectCpi) || 0, rule, settings, p.vendorCpiOverride).cpi.toFixed(2);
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

// PUT { vendorCpiOverride: number | null }  fixed CPI for API vendors on this project
export async function PUT(req: Request, ctx: { params: Promise<{ projectId: string }> }) {
  const actor = await authenticatedUser(req);
  if (!actor) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (actor.role !== "admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  if (!isSameOriginRequest(req)) return NextResponse.json({ error: "Forbidden origin" }, { status: 403 });
  try {
    const prisma = getPrisma();
    const { projectId } = await ctx.params;
    const b = await req.json().catch(() => ({} as any));
    const raw = b?.vendorCpiOverride;
    const value = raw === null || raw === undefined || String(raw).trim() === "" ? null : Number(raw);
    if (value != null && (!Number.isFinite(value) || value < 0 || value > 10000)) {
      return NextResponse.json({ error: "Enter a CPI of 0 or more, or leave it blank" }, { status: 400 });
    }

    const p = await load(prisma, projectId);
    if (!p) return NextResponse.json({ error: "Project not found" }, { status: 404 });

    await prisma.project.update({
      where: { id: p.id },
      data: { vendorCpiOverride: value == null ? null : value.toFixed(2) },
    });

    // keep each API vendor's mapping CPI on this project in step
    const [settings, rules] = await Promise.all([
      loadVendorCpiSettings(prisma),
      prisma.vendorApiAccess.findMany({ where: { enabled: true } }),
    ]);
    let updated = 0;
    for (const r of rules) {
      const cpi = vendorCpi(
        Number(p.projectCpi) || 0,
        {
          cpiMode: r.cpiMode,
          payoutPct: r.payoutPct == null ? null : Number(r.payoutPct),
          shownClientCpiPct: Number(r.shownClientCpiPct),
        },
        settings,
        value
      ).cpi;
      const map = await prisma.projectSupplierMap.findUnique({
        where: { projectId_supplierId: { projectId: p.id, supplierId: r.supplierId } },
        select: { id: true },
      });
      if (map) {
        await prisma.projectSupplierMap.update({ where: { id: map.id }, data: { cpi: cpi.toFixed(2) } });
        updated += 1;
      }
    }

    return NextResponse.json({ ok: true, vendorCpiOverride: value, mappingsUpdated: updated });
  } catch (err: any) {
    return NextResponse.json({ error: "Failed to save", detail: String(err?.message ?? err) }, { status: 500 });
  }
}
