// FILE: src/app/api/api-module/projects/route.ts
//
// GET ?clientId=&q=&status=&countryCode=&page=&pageSize=
// API projects list (PanelIQ layout). q matches project name, our ID or client ID.

export const runtime = "edge";
export const preferredRegion = "auto";

import { NextResponse } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { isLoggedIn } from "@/lib/api-module/auth";
import { TOLUNA_LOCALES } from "@/lib/api-module/router";
import { COUNTRIES } from "@/data/countries";

const COUNTRY = new Map(COUNTRIES.map((c) => [c.code.toUpperCase(), c.name]));
const STATUSES = new Set(["ACTIVE", "INACTIVE", "CLOSED", "INVOICED", "BID", "BOOKED", "PAUSED"]);

export async function GET(req: Request) {
  if (!(await isLoggedIn(req))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const prisma = getPrisma();
    const sp = new URL(req.url).searchParams;
    const clientId = (sp.get("clientId") || "").trim();
    const q = (sp.get("q") || "").trim();
    const status = (sp.get("status") || "").trim().toUpperCase();
    const countryCode = (sp.get("countryCode") || "").trim().toUpperCase();
    const page = Math.max(1, parseInt(sp.get("page") || "1", 10) || 1);
    const pageSize = Math.min(200, Math.max(10, parseInt(sp.get("pageSize") || "50", 10) || 50));

    const base: any = {
      projectId: { not: null },
      ...(clientId ? { clientId } : {}),
      ...(STATUSES.has(status) ? { project: { status } } : {}),
      ...(q
        ? {
            OR: [
              { surveyCode: { contains: q, mode: "insensitive" } },
              { surveyName: { contains: q, mode: "insensitive" } },
              { project: { code: { contains: q, mode: "insensitive" } } },
              { project: { name: { contains: q, mode: "insensitive" } } },
            ],
          }
        : {}),
    };
    const where = { ...base, ...(countryCode ? { countryCode } : {}) };

    const [rows, total, byCountry] = await Promise.all([
      prisma.apiSurveySelection.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: {
          surveyCode: true,
          surveyName: true,
          countryCode: true,
          isB2B: true,
          isLive: true,
          client: { select: { name: true } },
          project: {
            select: {
              id: true, code: true, name: true, status: true, projectCpi: true,
              ir: true, loi: true, sampleSize: true, createdAt: true,
            },
          },
        },
      }),
      prisma.apiSurveySelection.count({ where }),
      prisma.apiSurveySelection.groupBy({ by: ["countryCode"], where: base, _count: { _all: true } }),
    ]);

    const ids = rows.map((r) => r.project!.id);
    const life = ids.length
      ? await prisma.supplierEntry.groupBy({
          by: ["projectId", "finalOutcome"],
          where: { projectId: { in: ids } },
          _count: { _all: true },
        })
      : [];
    const lifeBy = new Map<string, Record<string, number>>();
    for (const g of life) {
      const m = lifeBy.get(g.projectId) ?? {};
      m[String(g.finalOutcome ?? "NONE")] = (m[String(g.finalOutcome ?? "NONE")] || 0) + g._count._all;
      lifeBy.set(g.projectId, m);
    }

    const items = rows.map((r) => {
      const p = r.project!;
      const m = lifeBy.get(p.id) ?? {};
      const entrants = Object.values(m).reduce((a, b) => a + b, 0);
      const completes = m.COMPLETE || 0;
      const terms = m.TERMINATE || 0;
      const oq = (m.OVER_QUOTA || 0) + (m.OVERQUOTA || 0);
      const quality = m.QUALITY_TERM || 0;
      const drops = entrants - completes - terms - oq - quality;
      return {
        id: p.id,
        code: p.code,
        clientSurveyId: r.surveyCode,
        name: p.name,
        client: r.client?.name ?? "",
        locale: TOLUNA_LOCALES[r.countryCode] || `ENG-${r.countryCode}`,
        status: p.status,
        cpi: Number(p.projectCpi) || 0,
        ir: p.ir,
        loi: p.loi,
        needed: p.sampleSize,
        achieved: completes,
        entrants,
        terms,
        oq,
        quality,
        dropRate: entrants ? Math.round((drops / entrants) * 1000) / 10 : 0,
        createdAt: p.createdAt,
        b2b: r.isB2B,
        isLive: r.isLive,
      };
    });

    const countries = byCountry
      .map((g) => ({ countryCode: g.countryCode, name: COUNTRY.get(g.countryCode) ?? g.countryCode, count: g._count._all }))
      .sort((a, b) => a.name.localeCompare(b.name));

    return NextResponse.json({
      items,
      total,
      page,
      pageSize,
      countries,
      allCount: countries.reduce((n, c) => n + c.count, 0),
    });
  } catch (err: any) {
    return NextResponse.json({ error: "Failed to load API projects", detail: String(err?.message ?? err) }, { status: 500 });
  }
}
