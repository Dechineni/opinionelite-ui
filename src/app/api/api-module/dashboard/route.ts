// FILE: src/app/api/api-module/dashboard/route.ts
//
// GET ?clientId=   (optional; all API clients when empty)
// Countries where client API surveys are live, and how many.

export const runtime = "edge";
export const preferredRegion = "auto";

import { NextResponse } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { canUseApiModule } from "@/lib/api-module/auth";
import { API_CLIENT_SELECT, MIN_ROUTER_CPI, clientCountries } from "@/lib/api-module/sync";

type CountryRow = {
  countryCode: string;
  liveSurveys: number;
  b2b: number;
  routable: number; // CPI >= $0.50, eligible for the router
  completesNeeded: number;
  maxCpi: number;
  avgCpi: number;
  lastSyncAt: string | null;
  lastSyncStatus: string | null;
  lastSyncError: string | null;
};

export async function GET(req: Request) {
  if (!canUseApiModule(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const prisma = getPrisma();
    const clientId = (new URL(req.url).searchParams.get("clientId") || "").trim();

    const clients = await prisma.client.findMany({
      where: {
        providerType: { not: null },
        ...(clientId ? { id: clientId } : {}),
      },
      select: API_CLIENT_SELECT,
    });
    const clientIds = clients.map((c) => c.id);

    const [live, runs] = await Promise.all([
      prisma.apiSurveySelection.findMany({
        where: {
          clientId: { in: clientIds },
          isLive: true,
          project: { status: "ACTIVE" },
        },
        select: { countryCode: true, isB2B: true, cpi: true, quota: true },
      }),
      prisma.apiSyncRun.findMany({
        where: { clientId: { in: clientIds } },
        orderBy: { startedAt: "desc" },
        take: 200,
        select: {
          countryCode: true,
          status: true,
          error: true,
          startedAt: true,
          finishedAt: true,
        },
      }),
    ]);

    const rows = new Map<string, CountryRow & { cpiSum: number }>();
    const ensure = (cc: string) => {
      let r = rows.get(cc);
      if (!r) {
        r = {
          countryCode: cc,
          liveSurveys: 0,
          b2b: 0,
          routable: 0,
          completesNeeded: 0,
          maxCpi: 0,
          avgCpi: 0,
          cpiSum: 0,
          lastSyncAt: null,
          lastSyncStatus: null,
          lastSyncError: null,
        };
        rows.set(cc, r);
      }
      return r;
    };

    // show every configured country, even with 0 live surveys
    for (const c of clients) for (const cc of clientCountries(c)) ensure(cc);

    for (const s of live) {
      const r = ensure(s.countryCode);
      const cpi = Number(s.cpi) || 0;
      r.liveSurveys += 1;
      if (s.isB2B) r.b2b += 1;
      if (cpi >= MIN_ROUTER_CPI) r.routable += 1;
      r.completesNeeded += Number(s.quota) || 0;
      r.maxCpi = Math.max(r.maxCpi, cpi);
      r.cpiSum += cpi;
    }

    for (const run of runs) {
      const r = rows.get(run.countryCode);
      if (r && !r.lastSyncAt) {
        r.lastSyncAt = (run.finishedAt ?? run.startedAt).toISOString();
        r.lastSyncStatus = run.status;
        r.lastSyncError = run.error;
      }
    }

    const countries: CountryRow[] = Array.from(rows.values())
      .map(({ cpiSum, ...r }) => ({
        ...r,
        avgCpi: r.liveSurveys ? Math.round((cpiSum / r.liveSurveys) * 100) / 100 : 0,
      }))
      .sort((a, b) => b.liveSurveys - a.liveSurveys || a.countryCode.localeCompare(b.countryCode));

    const totals = countries.reduce(
      (t, r) => ({
        liveSurveys: t.liveSurveys + r.liveSurveys,
        b2b: t.b2b + r.b2b,
        routable: t.routable + r.routable,
        completesNeeded: t.completesNeeded + r.completesNeeded,
      }),
      { liveSurveys: 0, b2b: 0, routable: 0, completesNeeded: 0 }
    );

    return NextResponse.json({
      countries,
      totals,
      liveCountries: countries.filter((c) => c.liveSurveys > 0).length,
      minRouterCpi: MIN_ROUTER_CPI,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: "Failed to load API dashboard", detail: String(err?.message ?? err) },
      { status: 500 }
    );
  }
}
