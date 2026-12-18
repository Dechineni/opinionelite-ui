// FILE: src/app/api/projects/[projectId]/survey-links/route.ts
// Client survey links of a project: link type (single link, or a unique link per
// respondent), the study's countries, and whether the client gave one link for all
// countries or one per country.
export const runtime = "edge";
export const preferredRegion = "auto";

import { NextResponse } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { authenticatedUser, isSameOriginRequest } from "@/lib/auth/request";
import { normCountry, studyCountries } from "@/lib/survey-routing";
import { RECONTACT_1 } from "@/lib/recontact-links";

/* ------------------------- small helpers ------------------------- */
function normType(v: unknown): "SINGLE" | "MULTI" {
  const s = String(v ?? "single").trim().toUpperCase();
  return s === "MULTI" ? "MULTI" : "SINGLE";
}

function normMode(v: unknown): "SHARED" | "PER_COUNTRY" {
  return String(v ?? "").trim().toUpperCase() === "PER_COUNTRY" ? "PER_COUNTRY" : "SHARED";
}

function isHttpUrl(v: string): boolean {
  try {
    const u = new URL(v);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

async function resolveProjectId(projectKey: string) {
  const prisma = getPrisma();
  const p = await prisma.project.findFirst({
    where: { OR: [{ id: projectKey }, { code: projectKey }] },
    select: { id: true },
  });
  return p?.id ?? null;
}

function bad(msg: string, code = 400) {
  return NextResponse.json({ error: msg }, { status: code });
}

/** Everything the Survey Link tab shows. */
async function loadState(projId: string) {
  const prisma = getPrisma();
  const p = await prisma.project.findUnique({
    where: { id: projId },
    select: {
      projectType: true,
      surveyLinkType: true,
      surveyLiveUrl: true,
      surveyTestUrl: true,
      countryCode: true,
      countryLinkMode: true,
      countries: {
        select: { countryCode: true, surveyLiveUrl: true, surveyTestUrl: true },
        orderBy: { createdAt: "asc" },
      },
    },
  });
  if (!p) return null;

  // unique-link pool: total / used per country (null = any country)
  const pool = await prisma.$queryRaw<{ country: string | null; total: number; used: number }[]>`
    SELECT "countryCode" AS country, count(*)::int AS total, count("claimedAt")::int AS used
    FROM "ProjectSurveyLink" WHERE "projectId" = ${projId}
    GROUP BY "countryCode" ORDER BY "countryCode" NULLS FIRST`;

  const all = studyCountries(p.countryCode, p.countries);
  const byCode = new Map<string, { surveyLiveUrl: string | null; surveyTestUrl: string | null }>();
  for (const c of p.countries) {
    const code = normCountry(c.countryCode);
    if (code) byCode.set(code, { surveyLiveUrl: c.surveyLiveUrl, surveyTestUrl: c.surveyTestUrl });
  }
  const isRecontact1 = p.projectType === RECONTACT_1;
  return {
    projectType: p.projectType,
    // Recontact-1 uses each respondent's own link: no Single/Multi choice
    type: isRecontact1 ? "single" : (p.surveyLinkType || "SINGLE").toLowerCase(),
    liveUrl: p.surveyLiveUrl || "",
    testUrl: p.surveyTestUrl || "",
    primaryCountry: normCountry(p.countryCode),
    countryLinkMode: p.countryLinkMode === "PER_COUNTRY" ? "PER_COUNTRY" : "SHARED",
    countries: all.map((code) => ({
      countryCode: code,
      primary: code === normCountry(p.countryCode),
      liveUrl: byCode.get(code)?.surveyLiveUrl || "",
      testUrl: byCode.get(code)?.surveyTestUrl || "",
    })),
    pool: pool.map((r) => ({
      country: r.country,
      total: Number(r.total),
      used: Number(r.used),
      left: Number(r.total) - Number(r.used),
    })),
  };
}

/* ------------------------------ GET ------------------------------ */
// GET /api/projects/:projectIdOrCode/survey-links
export async function GET(req: Request, ctx: { params: Promise<{ projectId: string }> }) {
  if (!(await authenticatedUser(req))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { projectId: projectKey } = await ctx.params;
  const projId = await resolveProjectId(projectKey);
  if (!projId) return bad("Not found", 404);
  const state = await loadState(projId);
  if (!state) return bad("Not found", 404);
  return NextResponse.json(state);
}

/* ------------------------------ PUT ------------------------------ */
// PUT /api/projects/:projectIdOrCode/survey-links
// Body: { type: "single"|"multi", liveUrl, testUrl?, countryLinkMode?: "SHARED"|"PER_COUNTRY",
//         countries?: [{ countryCode, liveUrl?, testUrl? }] }   (countries = the study's full list)
export async function PUT(req: Request, ctx: { params: Promise<{ projectId: string }> }) {
  if (!isSameOriginRequest(req)) return NextResponse.json({ error: "Forbidden origin" }, { status: 403 });
  if (!(await authenticatedUser(req))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const prisma = getPrisma();
  const { projectId: projectKey } = await ctx.params;
  const projId = await resolveProjectId(projectKey);
  if (!projId) return bad("Not found", 404);

  const body = await req.json().catch(() => ({} as any));
  let type = normType(body?.type);
  const liveUrl = typeof body?.liveUrl === "string" ? body.liveUrl.trim() : "";
  const testUrl = typeof body?.testUrl === "string" ? body.testUrl.trim() : "";
  const mode = normMode(body?.countryLinkMode);

  const current = await prisma.project.findUnique({ where: { id: projId }, select: { countryCode: true, projectType: true } });
  if (!current) return bad("Not found", 404);
  // Recontact-1: respondents get their own links from the respondent list, so the
  // link type is always SINGLE and a project-level live link is optional
  const isRecontact1 = current.projectType === RECONTACT_1;
  if (isRecontact1) type = "SINGLE";
  const primary = normCountry(current.countryCode);

  // the study's countries (the project's own country is always one of them)
  const wanted: { countryCode: string; liveUrl: string; testUrl: string }[] = [];
  if (Array.isArray(body?.countries)) {
    for (const c of body.countries) {
      const code = normCountry(c?.countryCode);
      if (!code || wanted.some((w) => w.countryCode === code)) continue;
      wanted.push({
        countryCode: code,
        liveUrl: typeof c?.liveUrl === "string" ? c.liveUrl.trim() : "",
        testUrl: typeof c?.testUrl === "string" ? c.testUrl.trim() : "",
      });
    }
  }
  if (primary && !wanted.some((w) => w.countryCode === primary)) {
    wanted.unshift({ countryCode: primary, liveUrl: "", testUrl: "" });
  }
  const multiCountry = wanted.length > 1;
  const perCountry = multiCountry && mode === "PER_COUNTRY";

  // validation: every link that is given must be http(s); a single-link project needs a link to send people to
  for (const u of [liveUrl, testUrl, ...wanted.flatMap((w) => [w.liveUrl, w.testUrl])]) {
    if (u && !isHttpUrl(u)) return bad(`Not a valid link: ${u.slice(0, 80)}`);
  }
  if (type === "SINGLE" && !isRecontact1) {
    if (perCountry) {
      const missing = wanted.filter((w) => !w.liveUrl && !liveUrl).map((w) => w.countryCode);
      if (missing.length) return bad(`Live link required for: ${missing.join(", ")}`);
    } else if (!liveUrl) {
      return bad("Live URL required");
    }
  }

  try {
    await prisma.project.update({
      where: { id: projId },
      data: {
        surveyLinkType: type,
        surveyLiveUrl: liveUrl,
        surveyTestUrl: testUrl,
        countryLinkMode: multiCountry ? mode : "SHARED",
      },
    });

    // countries: keep the list exactly as sent (a single-country study keeps no rows)
    const keep = multiCountry ? wanted.map((w) => w.countryCode) : [];
    await prisma.projectCountry.deleteMany({
      where: { projectId: projId, ...(keep.length ? { countryCode: { notIn: keep } } : {}) },
    });
    for (const w of multiCountry ? wanted : []) {
      await prisma.projectCountry.upsert({
        where: { projectId_countryCode: { projectId: projId, countryCode: w.countryCode } },
        create: {
          projectId: projId,
          countryCode: w.countryCode,
          surveyLiveUrl: perCountry ? w.liveUrl || null : null,
          surveyTestUrl: perCountry ? w.testUrl || null : null,
        },
        update: {
          surveyLiveUrl: perCountry ? w.liveUrl || null : null,
          surveyTestUrl: perCountry ? w.testUrl || null : null,
        },
      });
    }

    return NextResponse.json(await loadState(projId));
  } catch (e: any) {
    if (e?.code === "P2025") return bad("Not found", 404);
    return bad("Update failed", 400);
  }
}
