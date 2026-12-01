// FILE: src/lib/vendor-api/feed.ts
//
// What a vendor sees.
//   REGULAR projects: projects switched on for vendors (project page → "Send to
//     API vendors"), with their own survey link, CPI, pre-screener targeting
//     and open quotas.
//   ROUTER projects: live client API surveys, MASKED — no client name, client
//     survey ID or client survey name — entered through the country router
//     link. A respondent can use the router link again; they are sent to a
//     survey they have not tried yet.

import type { PrismaClient } from "@prisma/client";
import { buildSupplierUrl } from "@/lib/supplier-url";
import { MIN_ROUTER_CPI, TOLUNA_LOCALES } from "@/lib/api-module/router";
import { safeJson } from "@/lib/api-module/router-db";
import type { VendorContext } from "./keys";
import { loadVendorCpiSettings, vendorCpi } from "./cpi";

export type VendorProject = {
  projectId: string;
  type: "REGULAR" | "ROUTER";
  name: string;
  projectType: string;
  status: "LIVE" | "PAUSED" | "CLOSED";
  country: string;
  language: string;
  ir: number;
  loi: number;
  /** what the vendor is paid per complete */
  cpi: number | null;
  /** only for vendors set to see a (reduced) client CPI */
  clientCpi?: number;
  currency: string;
  nRequired: number;
  completes: number;
  devices: { desktop: boolean; mobile: boolean; tablet: boolean };
  surveyLink: string | null;
  targeting: Array<{ question: string; answers: string[] }>;
  quotas: Array<{ name: string; question: string | null; target: number; completes: number; remaining: number }>;
  b2b?: boolean;
  updatedAt: string;
};

const STATUS: Record<string, VendorProject["status"]> = {
  ACTIVE: "LIVE",
  INACTIVE: "PAUSED",
  BID: "PAUSED",
  CLOSED: "CLOSED",
  INVOICED: "CLOSED",
};

const languageOf = (code: string) => {
  const c = String(code || "").toLowerCase();
  if (c.startsWith("en")) return "en";
  if (c.startsWith("po") || c === "pt") return "pt";
  return c.slice(0, 2) || "en";
};

// ------------------------------------------------------------------ regular

export async function regularProjects(
  prisma: PrismaClient,
  vendor: VendorContext,
  origin: string,
  opts: { projectCode?: string; since?: Date; includeHidden?: boolean } = {}
): Promise<VendorProject[]> {
  if (!vendor.regularEnabled) return [];

  const projects = await prisma.project.findMany({
    where: {
      AND: [
        { apiSurveySelection: { is: null } },
        opts.projectCode ? { code: opts.projectCode } : {},
        opts.includeHidden
          ? { OR: [{ vendorApiEnabled: true }, { vendorApiChangedAt: { not: null } }] }
          : { vendorApiEnabled: true, status: "ACTIVE" as const },
        opts.since
          ? { OR: [{ updatedAt: { gt: opts.since } }, { vendorApiChangedAt: { gt: opts.since } }] }
          : {},
      ],
    },
    orderBy: { updatedAt: "desc" },
    take: 500,
    select: {
      id: true, code: true, name: true, projectType: true, status: true, countryCode: true, languageCode: true,
      ir: true, loi: true, sampleSize: true, projectCpi: true, vendorCpiOverride: true, currency: true, mobile: true, tablet: true,
      desktop: true, preScreen: true, quotasEnabled: true, vendorApiEnabled: true, updatedAt: true, vendorApiChangedAt: true,
    },
  });
  if (projects.length === 0) return [];
  const ids = projects.map((p) => p.id);

  const [settings, maps, questions, quotas, completes] = await Promise.all([
    loadVendorCpiSettings(prisma),
    prisma.projectSupplierMap.findMany({
      where: { projectId: { in: ids }, supplierId: vendor.supplierId },
      select: { projectId: true, quota: true, allowTraffic: true },
    }),
    prisma.prescreenQuestion.findMany({
      where: { projectId: { in: ids } },
      orderBy: { sortOrder: "asc" },
      select: {
        projectId: true, title: true, question: true, controlType: true,
        options: { select: { label: true, enabled: true, validate: true }, orderBy: { sortOrder: "asc" } },
      },
    }),
    prisma.projectQuota.findMany({
      where: { projectId: { in: ids }, status: "Open" },
      orderBy: { sortOrder: "asc" },
      select: { projectId: true, quotaName: true, prescreenQuestionTitle: true, targetCompletes: true, completes: true },
    }),
    prisma.supplierEntry.groupBy({
      by: ["projectId"],
      where: { projectId: { in: ids }, finalOutcome: "COMPLETE" },
      _count: { _all: true },
    }),
  ]);

  const mapBy = new Map(maps.map((m) => [m.projectId, m]));
  const doneBy = new Map(completes.map((c) => [c.projectId, c._count._all]));

  return projects.map((p) => {
    const map = mapBy.get(p.id);
    const visible = p.vendorApiEnabled && p.status === "ACTIVE";
    const targeting = p.preScreen
      ? questions
          .filter((q) => q.projectId === p.id)
          .map((q) => {
            const qualifying = q.options.filter((o) => o.enabled && o.validate).map((o) => o.label);
            return { question: q.question || q.title, answers: qualifying };
          })
          .filter((t) => t.answers.length > 0)
      : [];
    const done = doneBy.get(p.id) ?? 0;
    return {
      projectId: p.code,
      type: "REGULAR" as const,
      name: p.name,
      projectType: p.projectType,
      status: !p.vendorApiEnabled ? ("CLOSED" as const) : STATUS[p.status] ?? "PAUSED",
      country: p.countryCode,
      language: languageOf(p.languageCode),
      ir: p.ir,
      loi: p.loi,
      // per project, from this project's client CPI and the vendor's rule;
      // the real client CPI is never sent
      ...(() => {
        const v = vendorCpi(Number(p.projectCpi) || 0, vendor, settings, p.vendorCpiOverride);
        return v.shownClientCpi != null ? { cpi: v.cpi, clientCpi: v.shownClientCpi } : { cpi: v.cpi };
      })(),
      currency: p.currency || "USD",
      nRequired: Math.max(0, (map?.quota ?? p.sampleSize) - done),
      completes: done,
      devices: { desktop: p.desktop, mobile: p.mobile, tablet: p.tablet },
      surveyLink: visible
        ? buildSupplierUrl({ uiBase: origin, projectCode: p.code, supplierCode: vendor.supplierCode, projectType: p.projectType })
        : null,
      targeting,
      quotas: p.quotasEnabled
        ? quotas
            .filter((q) => q.projectId === p.id)
            .map((q) => ({
              name: q.quotaName,
              question: q.prescreenQuestionTitle,
              target: q.targetCompletes,
              completes: q.completes,
              remaining: Math.max(0, q.targetCompletes - q.completes),
            }))
        : [],
      updatedAt: (p.vendorApiChangedAt && p.vendorApiChangedAt > p.updatedAt ? p.vendorApiChangedAt : p.updatedAt).toISOString(),
    };
  });
}

// ------------------------------------------------------------------ router (masked)

export async function routerProjects(
  prisma: PrismaClient,
  vendor: VendorContext,
  origin: string,
  opts: { projectCode?: string; since?: Date; includeHidden?: boolean } = {}
): Promise<VendorProject[]> {
  if (!vendor.routerEnabled) return [];

  const rs = await prisma.routerSupplier.findUnique({ where: { supplierId: vendor.supplierId } });
  if (!rs || !rs.enabled) return [];

  const rows = await prisma.apiSurveySelection.findMany({
    where: {
      projectId: { not: null },
      ...(opts.projectCode ? { project: { code: opts.projectCode } } : {}),
      ...(opts.includeHidden ? {} : { isLive: true, project: { status: "ACTIVE" } }),
      ...(opts.since ? { updatedAt: { gt: opts.since } } : {}),
    },
    orderBy: { updatedAt: "desc" },
    take: 1000,
    select: {
      countryCode: true, isLive: true, isB2B: true, targetingJson: true, updatedAt: true,
      project: {
        select: {
          id: true, code: true, status: true, ir: true, loi: true, sampleSize: true, projectCpi: true,
          vendorCpiOverride: true, mobile: true, tablet: true, desktop: true,
        },
      },
    },
  });

  const settings = await loadVendorCpiSettings(prisma);
  const routable = rows.filter((r) => r.project && Number(r.project.projectCpi) >= MIN_ROUTER_CPI);
  const ids = routable.map((r) => r.project!.id);
  const completes = ids.length
    ? await prisma.supplierEntry.groupBy({
        by: ["projectId"],
        where: { projectId: { in: ids }, finalOutcome: "COMPLETE" },
        _count: { _all: true },
      })
    : [];
  const doneBy = new Map(completes.map((c) => [c.projectId, c._count._all]));

  return routable.map((r) => {
    const p = r.project!;
    const locale = TOLUNA_LOCALES[r.countryCode] || `ENG-${r.countryCode}`;
    const live = r.isLive && p.status === "ACTIVE";
    const done = doneBy.get(p.id) ?? 0;
    const targeting = safeJson<Array<{ label: string; value: string }>>(r.targetingJson, []).map((t) => ({
      question: t.label,
      answers: String(t.value).split(/,\s*/).filter(Boolean),
    }));
    return {
      projectId: p.code,
      type: "ROUTER" as const,
      // masked: never the client's name, survey ID or survey title
      name: `Survey ${p.code}`,
      projectType: "Router",
      status: live ? ("LIVE" as const) : r.isLive ? STATUS[p.status] ?? "PAUSED" : ("CLOSED" as const),
      country: r.countryCode,
      language: locale.slice(0, 3).toLowerCase() === "por" ? "pt" : "en",
      ir: p.ir,
      loi: p.loi,
      ...(() => {
        const v = vendorCpi(Number(p.projectCpi) || 0, vendor, settings, p.vendorCpiOverride);
        return v.shownClientCpi != null ? { cpi: v.cpi, clientCpi: v.shownClientCpi } : { cpi: v.cpi };
      })(),
      currency: "USD",
      nRequired: Math.max(0, p.sampleSize - done),
      completes: done,
      devices: { desktop: p.desktop, mobile: p.mobile, tablet: p.tablet },
      // one router link per country; the router picks the survey
      surveyLink: live ? `${origin}/router?l=${locale}&s=${rs.linkKey}&rid=[identifier]` : null,
      targeting,
      quotas: [],
      b2b: r.isB2B,
      updatedAt: r.updatedAt.toISOString(),
    };
  });
}

export async function routerLinks(prisma: PrismaClient, vendor: VendorContext, origin: string) {
  if (!vendor.routerEnabled) return [];
  const rs = await prisma.routerSupplier.findUnique({ where: { supplierId: vendor.supplierId } });
  if (!rs || !rs.enabled) return [];
  const live = await prisma.apiSurveySelection.groupBy({
    by: ["countryCode"],
    where: { isLive: true, project: { status: "ACTIVE" } },
    _count: { _all: true },
  });
  const liveBy = new Map(live.map((g) => [g.countryCode, g._count._all]));
  // only countries that have live surveys right now
  return Object.entries(TOLUNA_LOCALES).filter(([cc]) => (liveBy.get(cc) ?? 0) > 0).map(([cc, locale]) => ({
    country: cc,
    locale,
    liveSurveys: liveBy.get(cc) ?? 0,
    link: `${origin}/router?l=${locale}&s=${rs.linkKey}&rid=[identifier]`,
  }));
}
