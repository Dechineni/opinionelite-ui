// FILE: src/app/api/api-module/vendor-api/route.ts
//
// GET   vendors with their Vendor API access, + recent notifications
// POST  { action: "createKey", supplierId }            -> new key (shown once)
//       { action: "save", supplierId, enabled, regularEnabled, routerEnabled, webhookUrl }

export const runtime = "edge";
export const preferredRegion = "auto";

import { validPostbackTemplate } from "@/lib/vendor-api/postback";
import { ensureVendorMappings } from "@/lib/vendor-api/mappings";
import { NextResponse } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { isLoggedIn } from "@/lib/api-module/auth";
import { authenticatedUser, isSameOriginRequest } from "@/lib/auth/request";
import { newApiKey, newSecret, sha256Hex } from "@/lib/vendor-api/keys";

export async function GET(req: Request) {
  if (!(await isLoggedIn(req))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const prisma = getPrisma();
    const [suppliers, access, routerSuppliers, published, events] = await Promise.all([
      prisma.supplier.findMany({ orderBy: { name: "asc" }, select: { id: true, code: true, name: true, api: true } }),
      prisma.vendorApiAccess.findMany(),
      prisma.routerSupplier.findMany({ select: { supplierId: true, enabled: true } }),
      prisma.project.count({ where: { vendorApiEnabled: true, status: "ACTIVE" } }),
      prisma.vendorEvent.findMany({ orderBy: { createdAt: "desc" }, take: 30 }),
    ]);
    const accessBy = new Map(access.map((a) => [a.supplierId, a]));
    const routerBy = new Map(routerSuppliers.map((r) => [r.supplierId, r.enabled]));
    const nameBy = new Map(suppliers.map((s) => [s.id, s.name]));

    const vendors = suppliers.map((s) => {
      const a = accessBy.get(s.id);
      return {
        supplierId: s.id,
        code: s.code,
        name: s.name,
        apiVendor: s.api,
        hasKey: !!a,
        keyPrefix: a?.keyPrefix ?? null,
        enabled: a?.enabled ?? false,
        regularEnabled: a?.regularEnabled ?? true,
        routerEnabled: a?.routerEnabled ?? true,
        routerDirectLinks: a?.routerDirectLinks ?? false,
        routerSupplier: routerBy.has(s.id) ? (routerBy.get(s.id) ? "on" : "off") : "none",
        cpiMode: a?.cpiMode ?? "STANDARD",
        payoutPct: a?.payoutPct == null ? null : Number(a.payoutPct),
        shownClientCpiPct: a ? Number(a.shownClientCpiPct) : 50,
        webhookUrl: a?.webhookUrl ?? "",
        postbackUrl: a?.postbackUrl ?? "",
        hasWebhookSecret: !!a?.webhookSecret,
        lastUsedAt: a?.lastUsedAt ?? null,
      };
    });

    return NextResponse.json({
      vendors,
      publishedRegularProjects: published,
      origin: new URL(req.url).origin,
      events: events.map((e) => ({
        id: e.id,
        vendor: nameBy.get(e.supplierId) ?? e.supplierId,
        type: e.type,
        projectCode: e.projectCode,
        status: e.status,
        error: e.error,
        createdAt: e.createdAt,
      })),
    });
  } catch (err: any) {
    return NextResponse.json({ error: "Failed to load vendor API", detail: String(err?.message ?? err) }, { status: 500 });
  }
}

export async function POST(req: Request) {
  if (!isSameOriginRequest(req)) return NextResponse.json({ error: "Forbidden origin" }, { status: 403 });
  const actor = await authenticatedUser(req);
  if (!actor) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (actor.role !== "admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  try {
    const prisma = getPrisma();
    const b = await req.json().catch(() => ({} as any));
    // OE-SEC-01: Reject unsupported Vendor API actions.
  if (b?.action !== "createKey" && b?.action !== "save") {
    return NextResponse.json(
      { error: "Invalid action" },
      { status: 400 }
    );
  }
    const supplierId = String(b?.supplierId || "").trim();
    const supplier = await prisma.supplier.findUnique({ where: { id: supplierId }, select: { id: true } });
    if (!supplier) return NextResponse.json({ error: "Vendor not found" }, { status: 404 });

    if (b.action === "createKey") {
      const key = newApiKey();
      const keyHash = await sha256Hex(key);
      const keyPrefix = key.slice(0, 10);
      const existing = await prisma.vendorApiAccess.findUnique({ where: { supplierId } });
      const webhookSecret = existing?.webhookSecret || newSecret();
      if (existing) {
        await prisma.vendorApiAccess.update({ where: { supplierId }, data: { keyHash, keyPrefix, enabled: true } });
      } else {
        await prisma.vendorApiAccess.create({ data: { supplierId, keyHash, keyPrefix, webhookSecret } });
      }
      // mark the vendor as an API vendor in the vendor list
      await prisma.supplier.update({ where: { id: supplierId }, data: { api: true } });
      // access is now on: add the vendor to projects already shared with API vendors
      const projectsAdded = await ensureVendorMappings(prisma, { origin: new URL(req.url).origin, supplierIds: [supplierId] });
      return NextResponse.json({ ok: true, apiKey: key, webhookSecret, replaced: !!existing, projectsAdded });
    }

    const access = await prisma.vendorApiAccess.findUnique({ where: { supplierId } });
    if (!access) return NextResponse.json({ error: "Create an API key for this vendor first" }, { status: 400 });

    const webhookUrl = String(b.webhookUrl ?? "").trim();
    if (webhookUrl && !/^https:\/\//i.test(webhookUrl)) {
      return NextResponse.json({ error: "Webhook URL must start with https://" }, { status: 400 });
    }
    const postbackRaw = String(b.postbackUrl ?? "").trim();
    const postbackUrl = postbackRaw ? validPostbackTemplate(postbackRaw) : null;
    if (postbackRaw && !postbackUrl) {
      return NextResponse.json(
        { error: "Postback URL must be an http(s) URL containing [identifier] (other placeholders: [status], [reason], [project_id], [cpi], [client_id])" },
        { status: 400 }
      );
    }
    const pct = (v: unknown) => {
      if (v === null || v === undefined || String(v).trim() === "") return null;
      const n = Number(v);
      if (!Number.isFinite(n) || n < 0 || n > 100) throw new Error("Percentages must be between 0 and 100");
      return n;
    };
    let payoutPct: number | null;
    let shownPct: number | null;
    try {
      payoutPct = pct(b.payoutPct);
      shownPct = pct(b.shownClientCpiPct);
    } catch (e: any) {
      return NextResponse.json({ error: String(e.message) }, { status: 400 });
    }
    await prisma.vendorApiAccess.update({
      where: { supplierId },
      data: {
        cpiMode: b.cpiMode === "SHARED" ? "SHARED" : "STANDARD",
        payoutPct: payoutPct == null ? null : payoutPct.toFixed(2),
        shownClientCpiPct: (shownPct ?? 50).toFixed(2),
        enabled: b.enabled !== false,
        regularEnabled: b.regularEnabled !== false,
        routerEnabled: b.routerEnabled !== false,
        routerDirectLinks: b.routerDirectLinks === true,
        webhookUrl: webhookUrl || null,
        postbackUrl,
      },
    });
    // access on for regular projects: add the vendor to projects already shared with API vendors
    let projectsAdded = 0;
    if (b.enabled !== false && b.regularEnabled !== false) {
      projectsAdded = await ensureVendorMappings(prisma, { origin: new URL(req.url).origin, supplierIds: [supplierId] });
    }
    return NextResponse.json({ ok: true, projectsAdded });
  } catch (err: any) {
    return NextResponse.json({ error: "Failed to save vendor API settings", detail: String(err?.message ?? err) }, { status: 500 });
  }
}
