// FILE: src/app/api/api-module/reports/route.ts
//
// GET ?report=client|vendorRecon|vendorInvoice&from=YYYY-MM-DD&to=YYYY-MM-DD&clientId=&vendor=<supplier code>
// API surveys only, by the date each complete came back (UTC days).

export const runtime = "edge";
export const preferredRegion = "auto";

import { NextResponse } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { isLoggedIn } from "@/lib/api-module/auth";
import { vendorPayout } from "@/lib/api-module/router-db";
import { loadVendorCpiSettings, routerVendorCpi, vendorCpi } from "@/lib/vendor-api/cpi";
import { COUNTRIES } from "@/data/countries";

const COUNTRY = new Map(COUNTRIES.map((c) => [c.code.toUpperCase(), c.name]));
const r2 = (n: number) => Math.round(n * 100) / 100;
const day = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : "");

function parseDay(v: string | null, endOfDay: boolean): Date | null {
  if (!v || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return null;
  return new Date(`${v}T${endOfDay ? "23:59:59.999" : "00:00:00.000"}Z`);
}

export async function GET(req: Request) {
  if (!(await isLoggedIn(req))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const prisma = getPrisma();
    const sp = new URL(req.url).searchParams;
    const report = sp.get("report") || "client";
    const from = parseDay(sp.get("from"), false);
    const to = parseDay(sp.get("to"), true);
    const clientId = (sp.get("clientId") || "").trim();
    const vendor = (sp.get("vendor") || "").trim();
    if (!from || !to) return NextResponse.json({ error: "Choose the dates" }, { status: 400 });

    const completes = await prisma.supplierEntry.findMany({
      where: {
        finalOutcome: "COMPLETE",
        finalOutcomeAt: { gte: from, lte: to },
        ...(vendor ? { supplierCode: vendor } : {}),
        project: {
          apiSurveySelection: { isNot: null },
          ...(clientId ? { clientId } : {}),
        },
      },
      orderBy: { finalOutcomeAt: "asc" },
      take: 50000,
      select: {
        id: true,
        projectId: true,
        supplierCode: true,
        externalId: true,
        finalOutcomeAt: true,
        reconStatus: true,
        project: {
          select: {
            code: true,
            name: true,
            projectCpi: true,
            vendorCpiOverride: true,
            countryCode: true,
            client: { select: { name: true } },
            apiSurveySelection: { select: { surveyCode: true } },
          },
        },
      },
    });

    const supplierCodes = Array.from(new Set(completes.map((c) => c.supplierCode)));
    const suppliers = await prisma.supplier.findMany({
      where: { code: { in: supplierCodes } },
      select: { id: true, code: true, name: true },
    });
    const vendorName = new Map(suppliers.map((s) => [s.code, s.name]));
    const status = (s: string | null) => (s === "APPROVED" ? "Approved" : s === "REJECTED" ? "Rejected" : "Pending");

    // ------------------------------------------------------------ client invoicing
    if (report === "client") {
      const byProject = new Map<string, any>();
      for (const c of completes) {
        const p = c.project;
        const row =
          byProject.get(c.projectId) ??
          {
            client: p.client?.name ?? "",
            projectId: p.code,
            clientProjectId: p.apiSurveySelection?.surveyCode ?? "",
            project: p.name,
            country: COUNTRY.get(p.countryCode) ?? p.countryCode,
            firstComplete: day(c.finalOutcomeAt),
            lastComplete: day(c.finalOutcomeAt),
            cpi: Number(p.projectCpi) || 0,
            billable: 0,
            approved: 0,
            rejected: 0,
            pending: 0,
            amount: 0,
          };
        row.lastComplete = day(c.finalOutcomeAt);
        if (c.reconStatus === "APPROVED") row.approved += 1;
        else if (c.reconStatus === "REJECTED") row.rejected += 1;
        else row.pending += 1;
        byProject.set(c.projectId, row);
      }
      const detail = Array.from(byProject.values()).map((r) => {
        r.billable = r.approved + r.pending;
        r.amount = r2(r.cpi * r.billable);
        return r;
      });
      detail.sort((a, b) => a.client.localeCompare(b.client) || a.projectId.localeCompare(b.projectId));

      const byClient = new Map<string, any>();
      for (const r of detail) {
        const s =
          byClient.get(r.client) ??
          { client: r.client, projects: 0, billable: 0, approved: 0, rejected: 0, pending: 0, amount: 0 };
        s.projects += 1;
        s.billable += r.billable;
        s.approved += r.approved;
        s.rejected += r.rejected;
        s.pending += r.pending;
        s.amount = r2(s.amount + r.amount);
        byClient.set(r.client, s);
      }
      return NextResponse.json({ report, summary: Array.from(byClient.values()), detail, truncated: completes.length >= 50000 });
    }

    // ------------------------------------------------------------ vendor reconciliation
    if (report === "vendorRecon") {
      const projectIds = Array.from(new Set(completes.map((c) => c.projectId)));
      const redirects = projectIds.length
        ? await prisma.surveyRedirect.findMany({
            where: { projectId: { in: projectIds }, result: "COMPLETE" },
            select: { id: true, projectId: true, externalId: true },
          })
        : [];
      const pidBy = new Map(redirects.map((r) => [`${r.projectId}|${r.externalId}`, r.id]));

      const detail = completes.map((c) => ({
        completeDate: day(c.finalOutcomeAt),
        vendor: vendorName.get(c.supplierCode) ?? c.supplierCode,
        vendorRespondentId: c.externalId,
        ourId: pidBy.get(`${c.projectId}|${c.externalId}`) ?? "",
        projectId: c.project.code,
        clientProjectId: c.project.apiSurveySelection?.surveyCode ?? "",
        client: c.project.client?.name ?? "",
        country: COUNTRY.get(c.project.countryCode) ?? c.project.countryCode,
        result: status(c.reconStatus),
      }));

      const byVendor = new Map<string, any>();
      for (const d of detail) {
        const s = byVendor.get(d.vendor) ?? { vendor: d.vendor, sent: 0, approved: 0, rejected: 0, pending: 0, approvalPct: 0 };
        s.sent += 1;
        if (d.result === "Approved") s.approved += 1;
        else if (d.result === "Rejected") s.rejected += 1;
        else s.pending += 1;
        byVendor.set(d.vendor, s);
      }
      const summary = Array.from(byVendor.values()).map((s) => ({
        ...s,
        approvalPct: s.approved + s.rejected > 0 ? Math.round((s.approved / (s.approved + s.rejected)) * 1000) / 10 : null,
      }));
      return NextResponse.json({ report, summary, detail, truncated: completes.length >= 50000 });
    }

    // ------------------------------------------------------------ vendor invoicing
    const projectIds = Array.from(new Set(completes.map((c) => c.projectId)));
    const supplierIdByCode = new Map(suppliers.map((s) => [s.code, s.id]));
    const [cpiSettings, vendorRules, routerSuppliers, maps] = await Promise.all([
      loadVendorCpiSettings(prisma),
      prisma.vendorApiAccess.findMany({ where: { supplierId: { in: suppliers.map((s) => s.id) } } }),
      prisma.routerSupplier.findMany({ where: { supplierId: { in: suppliers.map((s) => s.id) } } }),
      projectIds.length
        ? prisma.projectSupplierMap.findMany({
            where: { projectId: { in: projectIds } },
            select: { projectId: true, supplierId: true, cpi: true },
          })
        : Promise.resolve([] as Array<{ projectId: string; supplierId: string; cpi: unknown }>),
    ]);
    const rsBySupplier = new Map(routerSuppliers.map((r) => [r.supplierId, r]));
    const ruleBySupplier = new Map(vendorRules.map((r) => [r.supplierId, r]));
    const mapCpi = new Map(maps.map((m) => [`${m.projectId}|${m.supplierId}`, Number(m.cpi) || 0]));

    const byVendorProject = new Map<string, any>();
    for (const c of completes) {
      if (c.reconStatus === "REJECTED") continue;
      const vName = vendorName.get(c.supplierCode) ?? c.supplierCode;
      const sid = supplierIdByCode.get(c.supplierCode) ?? "";
      const clientCpi = Number(c.project.projectCpi) || 0;
      // API vendors: router payout on Toluna studies, else their CPI rule; then router payout; then the project mapping CPI
      const apiRule = ruleBySupplier.get(sid);
      const isRouterStudy = !!c.project.apiSurveySelection;
      const rate = apiRule && isRouterStudy
        ? routerVendorCpi(clientCpi, rsBySupplier.get(sid), c.project.vendorCpiOverride).cpi || null
        : apiRule
        ? vendorCpi(
            clientCpi,
            {
              cpiMode: apiRule.cpiMode,
              payoutPct: apiRule.payoutPct == null ? null : Number(apiRule.payoutPct),
              shownClientCpiPct: Number(apiRule.shownClientCpiPct),
            },
            cpiSettings,
            c.project.vendorCpiOverride
          ).cpi || null
        : vendorPayout(rsBySupplier.get(sid), clientCpi) ?? (mapCpi.get(`${c.projectId}|${sid}`) || null);

      const key = `${vName}|${c.projectId}`;
      const row =
        byVendorProject.get(key) ??
        {
          vendor: vName,
          country: COUNTRY.get(c.project.countryCode) ?? c.project.countryCode,
          projectId: c.project.code,
          project: c.project.apiSurveySelection?.surveyCode || c.project.name,
          billable: 0,
          amount: 0,
          noRate: 0,
          avgVendorCpi: 0,
        };
      row.billable += 1;
      if (rate == null) row.noRate += 1;
      else row.amount = r2(row.amount + rate);
      byVendorProject.set(key, row);
    }
    const detail = Array.from(byVendorProject.values()).map((r) => ({
      ...r,
      avgVendorCpi: r.billable - r.noRate > 0 ? r2(r.amount / (r.billable - r.noRate)) : 0,
    }));
    detail.sort((a, b) => a.vendor.localeCompare(b.vendor) || a.country.localeCompare(b.country));

    const byVendor = new Map<string, any>();
    for (const r of detail) {
      const s = byVendor.get(r.vendor) ?? { vendor: r.vendor, billable: 0, countries: new Set<string>(), amount: 0, noRate: 0 };
      s.billable += r.billable;
      s.countries.add(r.country);
      s.amount = r2(s.amount + r.amount);
      s.noRate += r.noRate;
      byVendor.set(r.vendor, s);
    }
    const summary = Array.from(byVendor.values()).map((s) => ({
      vendor: s.vendor,
      billable: s.billable,
      countries: s.countries.size,
      amount: s.amount,
      avgCpi: s.billable - s.noRate > 0 ? r2(s.amount / (s.billable - s.noRate)) : 0,
      noRate: s.noRate,
    }));
    return NextResponse.json({ report: "vendorInvoice", summary, detail, truncated: completes.length >= 50000 });
  } catch (err: any) {
    return NextResponse.json({ error: "Failed to run report", detail: String(err?.message ?? err) }, { status: 500 });
  }
}
