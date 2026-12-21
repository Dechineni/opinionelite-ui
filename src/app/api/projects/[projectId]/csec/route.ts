// FILE: src/app/api/projects/[projectId]/csec/route.ts
// CSEC button on the project detail page.
//   GET    -> which of the study's countries have CSEC and whether its questions are on the pre-screener
//   POST   -> adds the CSEC questions of each study country to the pre-screener (and turns Prescreen on)
//   PUT    { terminate: ["IN:7", "IN:8"] } -> CSEC classes that terminate at the pre-screener
//   DELETE -> removes all CSEC questions
// The respondent's answers become CSEC=<code> on the client link (see survey-live).
export const runtime = "edge";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { insertOptions } from "@/lib/prescreen-options";
import {
  CSEC_COUNTRIES,
  CSEC_NOT_SUPPORTED,
  CSEC_TITLE_PREFIX,
  csecTitle,
  normCsecCountry,
  parseCsecTitle,
  useLocalText,
} from "@/lib/csec";

const H = { "Cache-Control": "no-store, max-age=0" };
type Ctx = { params: Promise<{ projectId: string }> };

async function load(projectId: string) {
  const prisma = getPrisma();
  const project = await prisma.project.findFirst({
    where: { OR: [{ id: projectId }, { code: projectId }] },
    select: {
      id: true,
      countryCode: true,
      languageCode: true,
      csecTerminate: true,
      countries: { select: { countryCode: true } },
    },
  });
  return { prisma, project };
}

function studyCountries(p: { countryCode: string | null; countries: { countryCode: string }[] }): string[] {
  const out: string[] = [];
  for (const c of [p.countryCode, ...p.countries.map((x) => x.countryCode)]) {
    const n = normCsecCountry(c);
    if (n && !out.includes(n)) out.push(n);
  }
  return out;
}

async function csecQuestions(prisma: any, projectId: string): Promise<{ id: string; title: string }[]> {
  return prisma.$queryRaw`
    SELECT "id", "title" FROM "PrescreenQuestion"
    WHERE "projectId" = ${projectId} AND "title" LIKE ${CSEC_TITLE_PREFIX + "%"}`;
}

function status(countries: string[], existing: { title: string }[]) {
  const titles = new Set(existing.map((q) => q.title));
  return countries.map((cc) => {
    const c = CSEC_COUNTRIES[cc];
    const added = !!c && c.questions.every((q) => titles.has(csecTitle(cc, q.key)));
    return {
      country: cc,
      name: c?.name || cc,
      supported: !!c,
      reason: c ? null : CSEC_NOT_SUPPORTED[cc] || "No CSEC classification in the sheet for this country",
      added,
      questions: c ? c.questions.length : 0,
      classes: c ? c.classes : [],
    };
  });
}

export async function GET(_req: Request, ctx: Ctx) {
  const { projectId } = await ctx.params;
  const { prisma, project } = await load(projectId);
  if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404, headers: H });
  const existing = await csecQuestions(prisma, project.id);
  const countries = status(studyCountries(project), existing);
  return NextResponse.json({ enabled: existing.length > 0, countries, terminate: project.csecTerminate }, { headers: H });
}

export async function PUT(req: Request, ctx: Ctx) {
  const { projectId } = await ctx.params;
  const { prisma, project } = await load(projectId);
  if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404, headers: H });
  const b: any = await req.json().catch(() => ({}));
  const list = Array.isArray(b?.terminate) ? (b.terminate as unknown[]).map((x) => String(x).trim().toUpperCase()) : null;
  if (!list) return NextResponse.json({ error: "Send terminate: [\"IN:8\", ...]" }, { status: 400, headers: H });
  // keep only real classes of real CSEC countries
  const clean = [...new Set(list)].filter((v) => {
    const m = /^([A-Z]{2}):(\d+)$/.exec(v);
    return !!m && !!CSEC_COUNTRIES[m[1]]?.classes.some((k) => k.code === m[2]);
  });
  await prisma.$executeRaw`UPDATE "Project" SET "csecTerminate" = ${clean}::text[], "updatedAt" = now() WHERE "id" = ${project.id}`;
  return NextResponse.json({ ok: true, terminate: clean }, { headers: H });
}

export async function POST(_req: Request, ctx: Ctx) {
  const { projectId } = await ctx.params;
  const { prisma, project } = await load(projectId);
  if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404, headers: H });

  const countries = studyCountries(project);
  const supported = countries.filter((cc) => CSEC_COUNTRIES[cc]);
  if (supported.length === 0) {
    return NextResponse.json(
      { error: "None of this study's countries has a CSEC classification in the sheet.", countries: status(countries, []) },
      { status: 400, headers: H }
    );
  }

  let existing = await csecQuestions(prisma, project.id);
  // older versions of a country's questions (e.g. Brazil's possessions one per item) are replaced
  const stale = existing.filter((q) => !parseCsecTitle(q.title)).map((q) => q.id);
  if (stale.length) {
    await prisma.$executeRaw`DELETE FROM "PrescreenOption" WHERE "questionId" = ANY(${stale}::text[])`;
    await prisma.$executeRaw`DELETE FROM "PrescreenQuestion" WHERE "id" = ANY(${stale}::text[])`;
    existing = existing.filter((q) => !stale.includes(q.id));
  }
  const have = new Set(existing.map((q) => q.title));
  const agg = await prisma.prescreenQuestion.aggregate({ where: { projectId: project.id }, _max: { sortOrder: true } });
  let sort = (agg._max.sortOrder ?? 0) + 1;
  let added = 0;

  for (const cc of supported) {
    const country = CSEC_COUNTRIES[cc];
    const local = useLocalText(country, project.languageCode);
    for (const q of country.questions) {
      const title = csecTitle(cc, q.key);
      if (have.has(title)) continue;
      const created = await prisma.prescreenQuestion.create({
        data: {
          projectId: project.id,
          title,
          question: (local && q.local) || q.en,
          // a grid is stored as a multi-answer question: one "row=column" answer per row
          controlType: q.type === "GRID" ? "CHECKBOX" : q.type,
          sortOrder: sort++,
        },
        select: { id: true },
      });
      // no answer is "qualifying": CSEC questions never terminate anyone, they only collect the class
      await insertOptions(
        prisma as any,
        created.id,
        q.options.map((o, i) => ({
          label: (local && o.local) || o.en,
          value: o.value,
          sortOrder: i,
          enabled: true,
          validate: false,
          quota: 0,
        }))
      );
      added++;
    }
  }
  // the questions only show when Prescreen is on
  await prisma.$executeRaw`UPDATE "Project" SET "preScreen" = true, "updatedAt" = now() WHERE "id" = ${project.id}`;

  const after = await csecQuestions(prisma, project.id);
  return NextResponse.json({ ok: true, added, replaced: stale.length, enabled: true, countries: status(countries, after) }, { headers: H });
}

export async function DELETE(_req: Request, ctx: Ctx) {
  const { projectId } = await ctx.params;
  const { prisma, project } = await load(projectId);
  if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404, headers: H });
  const existing = await csecQuestions(prisma, project.id);
  const ids = existing.map((q) => q.id);
  if (ids.length) {
    await prisma.$executeRaw`DELETE FROM "PrescreenOption" WHERE "questionId" = ANY(${ids}::text[])`;
    await prisma.$executeRaw`DELETE FROM "PrescreenQuestion" WHERE "id" = ANY(${ids}::text[])`;
  }
  await prisma.$executeRaw`UPDATE "Project" SET "csecTerminate" = ARRAY[]::text[] WHERE "id" = ${project.id}`;
  return NextResponse.json({ ok: true, removed: ids.length, enabled: false, countries: status(studyCountries(project), []) }, { headers: H });
}
