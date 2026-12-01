// FILE: src/app/api/api-module/dashboard/route.ts
//
// GET ?clientId=   (optional)
// Tiles for today, live surveys by country, router performance by supplier,
// and the live API survey list — the same layout as PanelIQ.
// "Today" = the current UTC day.

export const runtime = "edge";
export const preferredRegion = "auto";

import { NextResponse } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { canUseApiModule } from "@/lib/api-module/auth";
import { API_CLIENT_SELECT, clientCountries } from "@/lib/api-module/sync";
import { MIN_ROUTER_CPI, TOLUNA_LOCALES } from "@/lib/api-module/router";
import { safeJson } from "@/lib/api-module/router-db";

type Life = { entrants: number; completes: number; terms: number; oq: number; quality: number; drop: number };
const emptyLife = (): Life => ({ entrants: 0, completes: 0, terms: 0, oq: 0, quality: 0, drop: 0 });

function addOutcome(l: Life, outcome: string | null, n: number) {
  l.entrants += n;
  switch (String(outcome || "").toUpperCase()) {
    case "COMPLETE": l.completes += n; break;
    case "TERMINATE": l.terms += n; break;
    case "OVER_QUOTA":
    case "OVERQUOTA": l.oq += n; break;
    case "QUALITY_TERM": l.quality += n; break;
    case "DROP_OUT":
    case "SURVEY_CLOSE": l.drop += n; break;
  }
}

const localeOf = (cc: string) => TOLUNA_LOCALES[cc] || `ENG-${cc}`;

export async function GET(req: Request) {
  if (!(await canUseApiModule(req))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const prisma = getPrisma();
    const clientId = (new URL(req.url).searchParams.get("clientId") || "").trim();
    const todayStart = new Date(new Date().toISOString().slice(0, 10) + "T00:00:00.000Z");

    const clients = await prisma.client.findMany({
      where: { providerType: { not: null }, ...(clientId ? { id: clientId } : {}) },
      select: API_CLIENT_SELECT,
    });
    const clientIds = clients.map((c) => c.id);
    const clientName = new Map(clients.map((c) => [c.id, c.name]));

    const live = await prisma.apiSurveySelection.findMany({
      where: { clientId: { in: clientIds }, isLive: true, project: { status: "ACTIVE" } },
      select: {
        clientId: true,
        countryCode: true,
        surveyCode: true,
        isB2B: true,
        targetingJson: true,
        mobileAllowed: true,
        tabletAllowed: true,
        desktopAllowed: true,
        project: {
          select: {
            id: true, code: true, projectCpi: true, ir: true, loi: true, sampleSize: true,
            mobile: true, tablet: true, desktop: true,
          },
        },
      },
    });
    const liveIds = live.map((s) => s.project!.id);

    const [allTime, today, routerToday] = await Promise.all([
      liveIds.length
        ? prisma.supplierEntry.groupBy({
            by: ["projectId", "finalOutcome"],
            where: { projectId: { in: liveIds } },
            _count: { _all: true },
          })
        : Promise.resolve([] as any[]),
      prisma.supplierEntry.groupBy({
        by: ["projectId", "supplierCode", "finalOutcome"],
        where: {
          finalOutcomeAt: { gte: todayStart },
          project: { apiSurveySelection: { is: { clientId: { in: clientIds } } } },
        },
        _count: { _all: true },
      }),
      prisma.routerSession.groupBy({
        by: ["supplierCode", "status", "matchLevel"],
        where: { createdAt: { gte: todayStart }, isTest: false },
        _count: { _all: true },
      }),
    ]);

    // ---- per project lifecycle (all time, live surveys)
    const lifeByProject = new Map<string, Life>();
    for (const g of allTime as Array<{ projectId: string; finalOutcome: string | null; _count: { _all: number } }>) {
      const l = lifeByProject.get(g.projectId) ?? emptyLife();
      addOutcome(l, g.finalOutcome, g._count._all);
      lifeByProject.set(g.projectId, l);
    }

    // ---- today tiles (+ revenue = client CPI x completes)
    const todayProjectIds = Array.from(new Set(today.map((g) => g.projectId)));
    const cpiRows = todayProjectIds.length
      ? await prisma.project.findMany({ where: { id: { in: todayProjectIds } }, select: { id: true, projectCpi: true } })
      : [];
    const cpiBy = new Map(cpiRows.map((p) => [p.id, Number(p.projectCpi) || 0]));
    const todayLife = emptyLife();
    const supplierToday = new Map<string, Life>();
    let revenueToday = 0;
    for (const g of today) {
      addOutcome(todayLife, g.finalOutcome, g._count._all);
      const s = supplierToday.get(g.supplierCode) ?? emptyLife();
      addOutcome(s, g.finalOutcome, g._count._all);
      supplierToday.set(g.supplierCode, s);
      if (g.finalOutcome === "COMPLETE") revenueToday += (cpiBy.get(g.projectId) || 0) * g._count._all;
    }

    // ---- live surveys by country
    type CountryRow = {
      countryCode: string; locale: string; liveSurveys: number; b2b: number; routable: number;
      completesNeeded: number; cpiSum: number; maxCpi: number; life: Life;
    };
    const countries = new Map<string, CountryRow>();
    const ensure = (cc: string) => {
      let r = countries.get(cc);
      if (!r) {
        r = { countryCode: cc, locale: localeOf(cc), liveSurveys: 0, b2b: 0, routable: 0, completesNeeded: 0, cpiSum: 0, maxCpi: 0, life: emptyLife() };
        countries.set(cc, r);
      }
      return r;
    };
    for (const c of clients) for (const cc of clientCountries(c)) ensure(cc);

    const surveys = live.map((s) => {
      const p = s.project!;
      const cpi = Number(p.projectCpi) || 0;
      const life = lifeByProject.get(p.id) ?? emptyLife();
      const r = ensure(s.countryCode);
      r.liveSurveys += 1;
      if (s.isB2B) r.b2b += 1;
      if (cpi >= MIN_ROUTER_CPI) r.routable += 1;
      r.completesNeeded += Math.max(0, p.sampleSize - life.completes);
      r.cpiSum += cpi;
      r.maxCpi = Math.max(r.maxCpi, cpi);
      for (const k of Object.keys(life) as Array<keyof Life>) r.life[k] += life[k];

      const targeting = safeJson<Array<{ label: string; value: string }>>(s.targetingJson, []);
      return {
        projectId: p.id,
        code: p.code,
        clientSurveyId: s.surveyCode,
        client: clientName.get(s.clientId) ?? "",
        locale: localeOf(s.countryCode),
        cpi,
        routed: cpi >= MIN_ROUTER_CPI,
        ir: p.ir,
        loi: p.loi,
        needed: p.sampleSize,
        done: life.completes,
        entrants: life.entrants,
        terms: life.terms,
        oq: life.oq,
        quality: life.quality,
        b2b: s.isB2B,
        // the project's own device settings are what the router uses
        devices: [p.desktop && "Desktop", p.mobile && "Mobile", p.tablet && "Tablet"].filter(Boolean).join(", ") || "None",
        targeting: targeting.map((t) => `${t.label}: ${t.value}`).join(" · "),
      };
    });
    surveys.sort((a, b) => b.cpi - a.cpi);

    const countryRows = Array.from(countries.values())
      .map((r) => ({
        countryCode: r.countryCode,
        locale: r.locale,
        liveSurveys: r.liveSurveys,
        b2b: r.b2b,
        routable: r.routable,
        completesNeeded: r.completesNeeded,
        entrants: r.life.entrants,
        completes: r.life.completes,
        terms: r.life.terms,
        oq: r.life.oq,
        quality: r.life.quality,
        avgCpi: r.liveSurveys ? Math.round((r.cpiSum / r.liveSurveys) * 100) / 100 : 0,
        maxCpi: r.maxCpi,
      }))
      .sort((a, b) => b.liveSurveys - a.liveSurveys || a.countryCode.localeCompare(b.countryCode));

    // ---- router performance by supplier (today)
    const perf = new Map<string, any>();
    const ensurePerf = (code: string) => {
      let r = perf.get(code);
      if (!r) {
        r = { supplierCode: code, entries: 0, inProgress: 0, noMatch: 0, sent: 0, ageGender: 0, ageOnly: 0, closest: 0 };
        perf.set(code, r);
      }
      return r;
    };
    for (const g of routerToday) {
      const r = ensurePerf(g.supplierCode);
      const n = g._count._all;
      r.entries += n;
      if (g.status === "PRESCREEN") r.inProgress += n;
      if (g.status === "NO_MATCH") r.noMatch += n;
      if (g.status === "ROUTED") {
        r.sent += n;
        if (g.matchLevel === "AGE_GENDER") r.ageGender += n;
        if (g.matchLevel === "AGE") r.ageOnly += n;
        if (g.matchLevel === "CLOSEST") r.closest += n;
      }
    }
    const perfCodes = Array.from(perf.keys());
    const vendorRows = perfCodes.length
      ? await prisma.supplier.findMany({ where: { code: { in: perfCodes } }, select: { code: true, name: true } })
      : [];
    const vendorName = new Map(vendorRows.map((v) => [v.code, v.name]));
    const routerPerformance = Array.from(perf.values())
      .map((r) => {
        const l = supplierToday.get(r.supplierCode) ?? emptyLife();
        return {
          ...r,
          supplier: vendorName.get(r.supplierCode) ?? r.supplierCode,
          completes: l.completes,
          terms: l.terms,
          oq: l.oq,
          quality: l.quality,
          conversion: r.entries ? Math.round((l.completes / r.entries) * 1000) / 10 : 0,
        };
      })
      .sort((a, b) => b.entries - a.entries);

    return NextResponse.json({
      tiles: {
        liveSurveys: live.length,
        countriesLive: countryRows.filter((c) => c.liveSurveys > 0).length,
        routerEntriesToday: routerToday.reduce((n, g) => n + g._count._all, 0),
        completesToday: todayLife.completes,
        termsToday: todayLife.terms,
        overQuotaToday: todayLife.oq,
        qualityTermsToday: todayLife.quality,
        revenueToday: Math.round(revenueToday * 100) / 100,
      },
      countries: countryRows,
      routerPerformance,
      surveys,
      minRouterCpi: MIN_ROUTER_CPI,
    });
  } catch (err: any) {
    return NextResponse.json({ error: "Failed to load API dashboard", detail: String(err?.message ?? err) }, { status: 500 });
  }
}
