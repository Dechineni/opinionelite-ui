// FILE: src/lib/vendor-api/mappings.ts
// Make sure every API vendor has a supplier mapping (CPI, quota, entry link) on
// every regular project that is switched on for API vendors. Used when a project
// is switched on AND when a vendor's API access is switched on, so a vendor added
// later still appears on projects that were already shared.
//
// One INSERT ... ON CONFLICT DO NOTHING per batch: existing mappings (and any
// changes made to them by hand) are never touched.

import { buildSupplierUrl } from "@/lib/supplier-url";
import { loadVendorCpiSettings, vendorCpi } from "./cpi";

const CHUNK = 500;

function newId(): string {
  const r = (globalThis.crypto?.randomUUID?.() ?? `${Date.now()}${Math.random()}`).replace(/[^a-z0-9]/gi, "");
  return `c${r.slice(0, 24)}`;
}

export type MappingRow = {
  projectId: string;
  supplierId: string;
  quota: number;
  clickQuota: number;
  cpi: string;
  supplierUrl: string;
};

/** Rows to create: every (project, vendor) pair that has no mapping yet. Pure, for tests. */
export function plannedMappings(args: {
  projects: {
    id: string;
    code: string;
    projectType: string | null;
    sampleSize: number;
    clickQuota: number;
    projectCpi: unknown;
    vendorCpiOverride: unknown;
  }[];
  vendors: { id: string; code: string }[];
  rules: { supplierId: string; cpiMode: string; payoutPct: unknown; shownClientCpiPct: unknown }[];
  existing: { projectId: string; supplierId: string }[];
  settings: { defaultPayoutPct: number };
  origin: string;
}): MappingRow[] {
  const has = new Set(args.existing.map((e) => `${e.projectId}|${e.supplierId}`));
  const ruleBy = new Map(args.rules.map((r) => [r.supplierId, r]));
  const out: MappingRow[] = [];
  for (const p of args.projects) {
    for (const v of args.vendors) {
      if (has.has(`${p.id}|${v.id}`)) continue;
      const r = ruleBy.get(v.id);
      const rule = {
        cpiMode: r?.cpiMode ?? "STANDARD",
        payoutPct: r?.payoutPct == null ? null : Number(r.payoutPct),
        shownClientCpiPct: Number(r?.shownClientCpiPct ?? 50),
      };
      out.push({
        projectId: p.id,
        supplierId: v.id,
        quota: p.sampleSize,
        clickQuota: p.clickQuota,
        // the vendor's own CPI from its rule (never the client CPI itself)
        cpi: vendorCpi(Number(p.projectCpi) || 0, rule as any, args.settings, p.vendorCpiOverride as any).cpi.toFixed(2),
        supplierUrl: buildSupplierUrl({
          uiBase: args.origin,
          projectCode: p.code,
          supplierCode: v.code,
          projectType: p.projectType || "Adhocs",
        }),
      });
    }
  }
  return out;
}

/**
 * Create the missing mappings. Pass projectIds to limit to some projects (a project
 * just switched on), supplierIds to limit to some vendors (a vendor just switched on).
 * Returns how many mappings were added. Never touches existing mappings.
 */
export async function ensureVendorMappings(
  prisma: any,
  args: { origin: string; projectIds?: string[]; supplierIds?: string[] }
): Promise<number> {
  // vendors that receive regular projects
  const access = await prisma.vendorApiAccess.findMany({
    where: {
      enabled: true,
      regularEnabled: true,
      ...(args.supplierIds ? { supplierId: { in: args.supplierIds } } : {}),
    },
    select: { supplierId: true, cpiMode: true, payoutPct: true, shownClientCpiPct: true },
  });
  if (!access.length) return 0;
  const vendorIds = access.map((a: any) => a.supplierId);

  // regular projects switched on for API vendors (client API projects go through the router)
  const projects = await prisma.project.findMany({
    where: {
      vendorApiEnabled: true,
      apiSurveySelection: { is: null },
      ...(args.projectIds ? { id: { in: args.projectIds } } : {}),
    },
    select: {
      id: true, code: true, projectType: true, sampleSize: true, clickQuota: true,
      projectCpi: true, vendorCpiOverride: true,
    },
  });
  if (!projects.length) return 0;

  const [settings, vendors, existing] = await Promise.all([
    loadVendorCpiSettings(prisma),
    prisma.supplier.findMany({ where: { id: { in: vendorIds } }, select: { id: true, code: true } }),
    prisma.projectSupplierMap.findMany({
      where: { projectId: { in: projects.map((p: any) => p.id) }, supplierId: { in: vendorIds } },
      select: { projectId: true, supplierId: true },
    }),
  ]);

  const rows = plannedMappings({ projects, vendors, rules: access, existing, settings, origin: args.origin });
  let added = 0;
  for (let i = 0; i < rows.length; i += CHUNK) {
    const part = rows.slice(i, i + CHUNK);
    added += Number(
      await prisma.$executeRaw`
        INSERT INTO "ProjectSupplierMap"
          ("id","projectId","supplierId","quota","clickQuota","cpi","redirectionType","allowTraffic","testLinkEnabled","createdAt","updatedAt","supplierUrl")
        SELECT u.id, u.pid, u.sid, u.quota, u.click, u.cpi, 'STATIC_REDIRECT'::"SupplierRedirectionType", true, false, now(), now(), u.url
        FROM unnest(${part.map(() => newId())}::text[], ${part.map((r) => r.projectId)}::text[],
                    ${part.map((r) => r.supplierId)}::text[], ${part.map((r) => r.quota)}::int[],
                    ${part.map((r) => r.clickQuota)}::int[], ${part.map((r) => r.cpi)}::numeric[],
                    ${part.map((r) => r.supplierUrl)}::text[])
          AS u(id, pid, sid, quota, click, cpi, url)
        ON CONFLICT ("projectId","supplierId") DO NOTHING`
    );
  }
  return added;
}

/**
 * A project's sample size changed (e.g. soft launch of 100 -> full launch of 25000).
 * API vendor mappings were created with the sample size of that moment as their
 * quota; those still equal to the old sample size follow the new one. A quota
 * someone set by hand to anything else is left alone.
 */
export async function syncVendorQuotas(
  prisma: { $executeRaw: (q: TemplateStringsArray, ...v: unknown[]) => Promise<number> },
  projectId: string,
  oldSampleSize: number | null | undefined,
  newSampleSize: number | null | undefined,
): Promise<number> {
  if (oldSampleSize == null || newSampleSize == null) return 0;
  const from = Number(oldSampleSize);
  const to = Number(newSampleSize);
  if (!Number.isFinite(from) || !Number.isFinite(to) || from === to || to < 0) return 0;
  return prisma.$executeRaw`
    UPDATE "ProjectSupplierMap" SET "quota" = ${to}, "updatedAt" = now()
    WHERE "projectId" = ${projectId} AND "quota" = ${from}
      AND "supplierId" IN (SELECT "supplierId" FROM "VendorApiAccess")`;
}

/**
 * Sample still needed, as an API vendor sees it: what the project still needs,
 * and never more than what is left of the vendor's own quota (counted with the
 * vendor's own completes). Pure, for tests.
 */
export function vendorNRequired(args: {
  sampleSize: number;
  projectCompletes: number;
  vendorQuota?: number | null;
  vendorCompletes?: number;
}): number {
  const projectLeft = Math.max(0, (Number(args.sampleSize) || 0) - (args.projectCompletes || 0));
  if (args.vendorQuota == null) return projectLeft;
  const vendorLeft = Math.max(0, Number(args.vendorQuota) - (args.vendorCompletes || 0));
  return Math.min(projectLeft, vendorLeft);
}
