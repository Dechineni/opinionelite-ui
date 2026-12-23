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
import { loadVendorCpiSettings, routerVendorCpi, vendorCpi } from "./cpi";
import { vendorNRequired } from "./mappings";
import { maskedClientId, maskedGroupId } from "./client-id";
import { ageRanges, isAgeKey, isoCountry, questionKey, type AgeRange } from "./targeting";
import { CSEC_COUNTRIES } from "@/lib/csec";

export type VendorTargeting = {
  /** stable key of the question, e.g. AGE, STANDARD_INDUSTRY_HR; also the p_<key> name for answers on the entry link */
  questionKey: string;
  question: string;
  /** qualifying answers, as shown to respondents */
  answers: string[];
  /** the same answers as codes, for the entry link (regular projects) */
  answerCodes?: string[];
  /** age questions: each answer as numbers; max null = and over */
  ranges?: AgeRange[];
  /** "ZIPCODE": answers are the qualifying ZIP / postal codes; a respondent with any other ZIP is terminated */
  answerType?: "ZIPCODE";
};

export type VendorQuota = {
  name: string;
  /** one condition today; a nested quota lists more than one */
  conditions: Array<{ questionKey: string; question: string | null; answers: string[] }>;
  /** kept for older integrations: the first condition's question */
  question: string | null;
  target: number;
  completes: number;
  remaining: number;
};

export type VendorProject = {
  projectId: string;
  type: "REGULAR" | "ROUTER";
  name: string;
  projectType: string;
  status: "LIVE" | "PAUSED" | "CLOSED";
  country: string;
  /** every study country (multi-country studies); the first is the main one */
  countries?: string[];
  language: string;
  /** a stable, masked ID of the buyer (client) behind the project */
  clientId: string;
  ir: number;
  loi: number;
  /** what the vendor is paid per complete */
  cpi: number | null;
  /** only for vendors set to see a (reduced) client CPI */
  clientCpi?: number;
  currency: string;
  nRequired: number;
  completes: number;
  /** starts across all suppliers */
  entrants: number;
  devices: { desktop: boolean; mobile: boolean; tablet: boolean };
  surveyLink: string | null;
  targeting: VendorTargeting[];
  /** open quotas only; a quota that is full is removed */
  quotas: VendorQuota[];
  b2b?: boolean;
  /** regular projects in a security group exclude each other: a respondent (or IP) that entered one is refused by the others */
  securityGroup?: string | null;
  /** true when the project allows one entry per IP */
  uniqueIp?: boolean;
  updatedAt: string;
};

const STATUS: Record<string, VendorProject["status"]> = {
  ACTIVE: "LIVE",
  INACTIVE: "PAUSED",
  PAUSED: "PAUSED",
  BID: "PAUSED",
  BOOKED: "PAUSED",
  CLOSED: "CLOSED",
  INVOICED: "CLOSED",
};

const languageOf = (code: string) => {
  const c = String(code || "").toLowerCase();
  if (c.startsWith("en")) return "en";
  if (c.startsWith("po") || c === "pt") return "pt";
  if (c.startsWith("spa") || c === "es") return "es";
  if (c.startsWith("fr")) return "fr";
  if (c.startsWith("de") || c.startsWith("ger")) return "de";
  return c.slice(0, 2) || "en";
};

/** Masked, stable client ID: never the client's name or our database id. */
async function maskedClientIds(ids: Array<string | null | undefined>): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  for (const id of new Set(ids.filter(Boolean) as string[])) out.set(id, await maskedClientId(id));
  return out;
}

async function entrantsBy(prisma: PrismaClient, ids: string[]): Promise<Map<string, number>> {
  if (ids.length === 0) return new Map();
  const rows = await prisma.supplierEntry.groupBy({
    by: ["projectId"],
    where: { projectId: { in: ids } },
    _count: { _all: true },
  });
  return new Map(rows.map((r) => [r.projectId, r._count._all]));
}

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
      id: true, code: true, name: true, projectType: true, status: true, countryCode: true, languageCode: true, clientId: true,
      ir: true, loi: true, sampleSize: true, projectCpi: true, vendorCpiOverride: true, currency: true, mobile: true, tablet: true,
      desktop: true, preScreen: true, quotasEnabled: true, vendorApiEnabled: true, updatedAt: true, vendorApiChangedAt: true,
      groupId: true, uniqueIp: true, csecTerminate: true,
      countries: { select: { countryCode: true } },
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
        id: true, projectId: true, title: true, question: true, controlType: true, textMinLength: true, textMaxLength: true,
        textType: true,
        options: { select: { label: true, value: true, enabled: true, validate: true }, orderBy: { sortOrder: "asc" } },
      },
    }),
    prisma.projectQuota.findMany({
      where: { projectId: { in: ids }, status: "Open" },
      orderBy: { sortOrder: "asc" },
      select: { projectId: true, prescreenQuestionId: true, quotaName: true, prescreenQuestionTitle: true, targetCompletes: true, completes: true },
    }),
    prisma.supplierEntry.groupBy({
      by: ["projectId", "supplierCode"],
      where: { projectId: { in: ids }, finalOutcome: "COMPLETE" },
      _count: { _all: true },
    }),
  ]);

  const mapBy = new Map(maps.map((m) => [m.projectId, m]));
  // completes per project (all suppliers) and this vendor's own completes
  const doneBy = new Map<string, number>();
  const vendorDoneBy = new Map<string, number>();
  for (const c of completes) {
    doneBy.set(c.projectId, (doneBy.get(c.projectId) ?? 0) + c._count._all);
    if (c.supplierCode === vendor.supplierCode) vendorDoneBy.set(c.projectId, c._count._all);
  }
  const [clientIds, startsBy] = await Promise.all([
    maskedClientIds(projects.map((p) => p.clientId)),
    entrantsBy(prisma, ids),
  ]);
  const groupIds = new Map<string, string>();
  for (const g of new Set(projects.map((p) => p.groupId).filter(Boolean) as string[])) {
    groupIds.set(g, (await maskedGroupId(g)) as string);
  }
  const questionById = new Map(questions.map((q) => [q.id, q]));

  return projects.map((p) => {
    const map = mapBy.get(p.id);
    const visible = p.vendorApiEnabled && p.status === "ACTIVE";
    const targeting: VendorTargeting[] = p.preScreen
      ? questions
          .filter((q) => q.projectId === p.id)
          .map((q): VendorTargeting => {
            const key = questionKey(q.title || q.question);
            if (q.controlType === "TEXT" && q.textType === "ZIPCODE") {
              // a ZIP code list: only these ZIPs qualify (no list = any ZIP, so no targeting)
              const zips = q.options.filter((o) => o.enabled && o.validate);
              return {
                questionKey: key,
                question: q.question || q.title,
                answerType: "ZIPCODE" as const,
                answers: zips.map((o) => o.label),
                answerCodes: zips.map((o) => o.value || o.label),
              };
            }
            if (q.controlType === "TEXT") {
              // a typed-in number with limits, e.g. age 18 to 65
              const min = q.textMinLength ?? 0;
              const max = q.textMaxLength ?? 0;
              // only an age question's limits are a range; other text limits are lengths
              if ((!min && !max) || !isAgeKey(key)) return { questionKey: key, question: q.question || q.title, answers: [] };
              const label = max ? `${min}-${max}` : `${min}+`;
              return {
                questionKey: key,
                question: q.question || q.title,
                answers: [label],
                ranges: [{ min, max: max || null }],
              };
            }
            const qualifying = q.options.filter((o) => o.enabled && o.validate);
            const labels = qualifying.map((o) => o.label);
            const ranges = isAgeKey(key) ? ageRanges(labels) : undefined;
            return {
              questionKey: key,
              question: q.question || q.title,
              answers: labels,
              answerCodes: qualifying.map((o) => o.value || o.label),
              ...(ranges ? { ranges } : {}),
            };
          })
          .filter((t) => t.answers.length > 0)
      : [];
    // CSEC: the class is worked out from the CSEC questions; classes switched off are terminated
    const csecOff = (p.csecTerminate || []).map(String).filter(Boolean);
    if (p.preScreen && csecOff.length) {
      const ccs = [p.countryCode, ...(p.countries || []).map((c) => c.countryCode)].map((c) => String(c || "").toUpperCase());
      const classes = new Map<string, string>();
      for (const cc of ccs) for (const k of CSEC_COUNTRIES[cc]?.classes || []) if (!classes.has(k.code)) classes.set(k.code, k.label);
      const ok = [...classes.entries()].filter(([code]) => !csecOff.includes(code));
      if (ok.length)
        targeting.push({
          questionKey: "CSEC",
          question: "Socio-economic class (CSEC), worked out from the CSEC questions; other classes are terminated",
          answers: ok.map(([, label]) => label),
          answerCodes: ok.map(([code]) => code),
        });
    }
    const done = doneBy.get(p.id) ?? 0;
    return {
      projectId: p.code,
      type: "REGULAR" as const,
      name: p.name,
      projectType: p.projectType,
      status: !p.vendorApiEnabled ? ("CLOSED" as const) : STATUS[p.status] ?? "PAUSED",
      country: isoCountry(p.countryCode),
      countries: [...new Set([p.countryCode, ...(p.countries || []).map((c) => c.countryCode)].filter(Boolean).map((c) => isoCountry(c)))],
      language: languageOf(p.languageCode),
      clientId: clientIds.get(p.clientId) ?? "CL-UNKNOWN",
      securityGroup: p.groupId ? groupIds.get(p.groupId) ?? null : null,
      uniqueIp: !!p.uniqueIp,
      ir: p.ir,
      loi: p.loi,
      // per project, from this project's client CPI and the vendor's rule;
      // the real client CPI is never sent
      ...(() => {
        const v = vendorCpi(Number(p.projectCpi) || 0, vendor, settings, p.vendorCpiOverride);
        return v.shownClientCpi != null ? { cpi: v.cpi, clientCpi: v.shownClientCpi } : { cpi: v.cpi };
      })(),
      currency: p.currency || "USD",
      nRequired: vendorNRequired({
        sampleSize: p.sampleSize,
        projectCompletes: done,
        vendorQuota: map?.quota,
        vendorCompletes: vendorDoneBy.get(p.id) ?? 0,
      }),
      completes: done,
      entrants: startsBy.get(p.id) ?? 0,
      devices: { desktop: p.desktop, mobile: p.mobile, tablet: p.tablet },
      surveyLink: visible
        ? buildSupplierUrl({ uiBase: origin, projectCode: p.code, supplierCode: vendor.supplierCode, projectType: p.projectType })
        : null,
      targeting,
      quotas: p.quotasEnabled
        ? quotas
            .filter((q) => q.projectId === p.id && q.targetCompletes - q.completes > 0)
            .map((q): VendorQuota => {
              const pq = q.prescreenQuestionId ? questionById.get(q.prescreenQuestionId) : undefined;
              const title = pq?.title || q.prescreenQuestionTitle || "";
              return {
                name: q.quotaName,
                conditions: [
                  { questionKey: questionKey(title), question: pq?.question || q.prescreenQuestionTitle, answers: [q.quotaName] },
                ],
                question: q.prescreenQuestionTitle,
                target: q.targetCompletes,
                completes: q.completes,
                remaining: q.targetCompletes - q.completes,
              };
            })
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
    // every router (Toluna) study; a country has a few thousand at most
    take: 10000,
    select: {
      countryCode: true, isLive: true, isB2B: true, targetingJson: true, updatedAt: true,
      project: {
        select: {
          id: true, code: true, status: true, ir: true, loi: true, sampleSize: true, projectCpi: true, clientId: true,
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
  const [clientIds, startsBy] = await Promise.all([
    maskedClientIds(routable.map((r) => r.project!.clientId)),
    entrantsBy(prisma, ids),
  ]);

  return routable.map((r) => {
    const p = r.project!;
    const locale = TOLUNA_LOCALES[r.countryCode] || `ENG-${r.countryCode}`;
    const live = r.isLive && p.status === "ACTIVE";
    const done = doneBy.get(p.id) ?? 0;
    const targeting = safeJson<Array<{ label: string; value: string }>>(r.targetingJson, []).map((t): VendorTargeting => {
      const key = questionKey(t.label);
      const answers = String(t.value).split(/,\s*/).filter(Boolean);
      const ranges = isAgeKey(key) ? ageRanges(answers) : undefined;
      return { questionKey: key, question: t.label, answers, ...(ranges ? { ranges } : {}) };
    });
    return {
      projectId: p.code,
      type: "ROUTER" as const,
      // masked: never the client's name, survey ID or survey title
      name: `Survey ${p.code}`,
      projectType: "Router",
      status: live ? ("LIVE" as const) : r.isLive ? STATUS[p.status] ?? "PAUSED" : ("CLOSED" as const),
      country: isoCountry(r.countryCode),
      language: ({ POR: "pt", SPA: "es", FRA: "fr", DEU: "de" } as Record<string, string>)[locale.slice(0, 3).toUpperCase()] ?? "en",
      clientId: clientIds.get(p.clientId) ?? "CL-UNKNOWN",
      ir: p.ir,
      loi: p.loi,
      ...(() => {
        // Toluna studies: full client CPI shown, vendor paid its router payout (default 50%)
        const v = routerVendorCpi(Number(p.projectCpi) || 0, rs, p.vendorCpiOverride);
        return { cpi: v.cpi, clientCpi: v.shownClientCpi };
      })(),
      currency: "USD",
      nRequired: Math.max(0, p.sampleSize - done),
      completes: done,
      entrants: startsBy.get(p.id) ?? 0,
      devices: { desktop: p.desktop, mobile: p.mobile, tablet: p.tablet },
      // one router link per country (the router picks the survey),
      // or, for vendors that skip the router, the study's own link
      surveyLink: !live
        ? null
        : vendor.routerDirectLinks
          ? buildSupplierUrl({ uiBase: origin, projectCode: p.code, supplierCode: vendor.supplierCode, projectType: "Router" })
          : `${origin}/router?l=${locale}&s=${rs.linkKey}&rid=[identifier]`,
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
