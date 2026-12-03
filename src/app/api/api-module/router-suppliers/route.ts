// FILE: src/app/api/api-module/router-suppliers/route.ts
//
// GET   router suppliers, the vendor list (for "Add supplier") and the
//       country/language list with live flags (for "Country router links")
// POST  { id?, supplierId, payoutType, payoutValue, useVendorRedirects, ...urls }
// PATCH { id, enabled }

export const runtime = "edge";
export const preferredRegion = "auto";

import { NextResponse } from "next/server";
import { isSameOriginRequest } from "@/lib/auth/request";
import { getPrisma } from "@/lib/prisma";
import { isLoggedIn } from "@/lib/api-module/auth";
import { TOLUNA_LOCALES, randomKey } from "@/lib/api-module/router";

const clean = (v: unknown) => {
  const s = String(v ?? "").trim();
  return s ? s : null;
};

export async function GET(req: Request) {
  if (!(await isLoggedIn(req))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const prisma = getPrisma();
    const [rows, vendors, live, questions] = await Promise.all([
      prisma.routerSupplier.findMany({ orderBy: { createdAt: "asc" } }),
      prisma.supplier.findMany({
        orderBy: { name: "asc" },
        select: {
          id: true,
          code: true,
          name: true,
          completeUrl: true,
          terminateUrl: true,
          overQuotaUrl: true,
          qualityTermUrl: true,
        },
      }),
      prisma.apiSurveySelection.groupBy({
        by: ["countryCode"],
        where: { isLive: true, project: { status: "ACTIVE" } },
        _count: { _all: true },
      }),
      prisma.routerQuestion.groupBy({
        by: ["locale"],
        where: { available: true },
        _count: { _all: true },
      }),
    ]);

    const vendorById = new Map(vendors.map((v) => [v.id, v]));
    const liveBy = new Map(live.map((g) => [g.countryCode, g._count._all]));
    const questionsBy = new Map(questions.map((g) => [g.locale, g._count._all]));

    const items = rows.map((r) => {
      const v = vendorById.get(r.supplierId);
      const links = r.useVendorRedirects
        ? {
            completeUrl: v?.completeUrl ?? null,
            terminateUrl: v?.terminateUrl ?? null,
            overQuotaUrl: v?.overQuotaUrl ?? null,
            qualityTermUrl: v?.qualityTermUrl ?? null,
            securityTermUrl: null,
          }
        : r;
      return {
        id: r.id,
        supplierId: r.supplierId,
        supplierCode: v?.code ?? "",
        supplierName: v?.name ?? "(vendor removed)",
        linkKey: r.linkKey,
        payoutType: r.payoutType,
        payoutValue: Number(r.payoutValue),
        useVendorRedirects: r.useVendorRedirects,
        completeUrl: links.completeUrl,
        terminateUrl: links.terminateUrl,
        overQuotaUrl: links.overQuotaUrl,
        qualityTermUrl: links.qualityTermUrl,
        securityTermUrl: links.securityTermUrl,
        enabled: r.enabled,
      };
    });

    const locales = Object.entries(TOLUNA_LOCALES).map(([cc, locale]) => ({
      locale,
      countryCode: cc,
      liveSurveys: liveBy.get(cc) ?? 0,
      routerQuestions: questionsBy.get(locale) ?? 0,
    }));

    return NextResponse.json({ items, vendors, locales, origin: new URL(req.url).origin });
  } catch (err: any) {
    return NextResponse.json({ error: "Failed to load router suppliers", detail: String(err?.message ?? err) }, { status: 500 });
  }
}

export async function POST(req: Request) {
  if (!isSameOriginRequest(req)) return NextResponse.json({ error: "Forbidden origin" }, { status: 403 });
  if (!(await isLoggedIn(req))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const prisma = getPrisma();
    const b = await req.json().catch(() => ({} as any));
    const supplierId = String(b?.supplierId || "").trim();
    if (!supplierId) return NextResponse.json({ error: "Choose a supplier" }, { status: 400 });

    const vendor = await prisma.supplier.findUnique({ where: { id: supplierId }, select: { id: true } });
    if (!vendor) return NextResponse.json({ error: "Supplier not found" }, { status: 404 });

    const payoutType = b.payoutType === "PERCENT" ? "PERCENT" : "FIXED";
    const payoutValue = Math.max(0, Number(b.payoutValue) || 0);
    if (payoutType === "PERCENT" && payoutValue > 100) {
      return NextResponse.json({ error: "Percent payout cannot be over 100" }, { status: 400 });
    }

    const useVendorRedirects = b.useVendorRedirects !== false;
    const urls = {
      completeUrl: clean(b.completeUrl),
      terminateUrl: clean(b.terminateUrl),
      overQuotaUrl: clean(b.overQuotaUrl),
      qualityTermUrl: clean(b.qualityTermUrl),
      securityTermUrl: clean(b.securityTermUrl),
    };
    if (!useVendorRedirects && (!urls.completeUrl || !urls.terminateUrl || !urls.overQuotaUrl || !urls.qualityTermUrl)) {
      return NextResponse.json(
        { error: "Complete, terminate, over quota and quality terminate links are required" },
        { status: 400 }
      );
    }

    const data = {
      payoutType,
      payoutValue: payoutValue.toFixed(2),
      useVendorRedirects,
      ...(useVendorRedirects
        ? { completeUrl: null, terminateUrl: null, overQuotaUrl: null, qualityTermUrl: null, securityTermUrl: null }
        : urls),
    };

    const saved = b.id
      ? await prisma.routerSupplier.update({ where: { id: String(b.id) }, data })
      : await prisma.routerSupplier.upsert({
          where: { supplierId },
          create: { ...data, supplierId, linkKey: randomKey(8) },
          update: data,
        });

    return NextResponse.json({ ok: true, id: saved.id });
  } catch (err: any) {
    return NextResponse.json({ error: "Failed to save router supplier", detail: String(err?.message ?? err) }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  if (!isSameOriginRequest(req)) return NextResponse.json({ error: "Forbidden origin" }, { status: 403 });
  if (!(await isLoggedIn(req))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const b = await req.json().catch(() => ({} as any));
    await getPrisma().routerSupplier.update({
      where: { id: String(b?.id || "") },
      data: { enabled: !!b?.enabled },
    });
    return NextResponse.json({ ok: true });
  } catch (err: any) {
    return NextResponse.json({ error: "Failed to update router supplier", detail: String(err?.message ?? err) }, { status: 500 });
  }
}
