// FILE: src/app/api/projects/[projectId]/countries/route.ts
// The countries of a study, edited from the Project Detail page.
// Only the country list changes: client links already set for a country are kept,
// and the Survey Link tab stays the place to set per-country links.
export const runtime = "edge";
export const preferredRegion = "auto";

import { NextResponse } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { authenticatedUser, isSameOriginRequest } from "@/lib/auth/request";
import { normCountry, planCountryChange } from "@/lib/survey-routing";

function newId(): string {
  const r = (globalThis.crypto?.randomUUID?.() ?? `${Date.now()}${Math.random()}`).replace(/[^a-z0-9]/gi, "");
  return `c${r.slice(0, 24)}`;
}

function bad(msg: string, code = 400) {
  return NextResponse.json({ error: msg }, { status: code });
}

async function loadProject(projectKey: string) {
  const prisma = getPrisma();
  return prisma.project.findFirst({
    where: { OR: [{ id: projectKey }, { code: projectKey }] },
    select: {
      id: true,
      countryCode: true,
      countryLinkMode: true,
      surveyLinkType: true,
      surveyLiveUrl: true,
      countries: { select: { countryCode: true, surveyLiveUrl: true }, orderBy: { createdAt: "asc" } },
    },
  });
}

type Loaded = NonNullable<Awaited<ReturnType<typeof loadProject>>>;

function view(p: Loaded) {
  const primary = normCountry(p.countryCode);
  const plan = planCountryChange(primary, [], p.countries.map((c) => c.countryCode));
  const perCountry = plan.multiCountry && p.countryLinkMode === "PER_COUNTRY";
  const linkOf = new Map(p.countries.map((c) => [normCountry(c.countryCode) || "", c.surveyLiveUrl || ""] as [string, string]));
  // single-link, link-per-country studies send a country with no link of its own to the base link;
  // with no base link either, that country still needs a link on the Survey Link tab
  const needsLink =
    perCountry && (p.surveyLinkType || "SINGLE").toUpperCase() !== "MULTI" && !p.surveyLiveUrl
      ? plan.countries.filter((c) => !linkOf.get(c))
      : [];
  return {
    primaryCountry: primary,
    countries: plan.countries,
    linkType: (p.surveyLinkType || "SINGLE").toUpperCase() === "MULTI" ? "MULTI" : "SINGLE",
    countryLinkMode: perCountry ? "PER_COUNTRY" : "SHARED",
    needsLink,
  };
}

// GET /api/projects/:projectIdOrCode/countries
export async function GET(req: Request, ctx: { params: Promise<{ projectId: string }> }) {
  if (!(await authenticatedUser(req))) return bad("Unauthorized", 401);
  const { projectId } = await ctx.params;
  const p = await loadProject(projectId);
  if (!p) return bad("Not found", 404);
  return NextResponse.json(view(p));
}

// PUT /api/projects/:projectIdOrCode/countries   Body: { countries: ["US","IN",...] } (the full list)
export async function PUT(req: Request, ctx: { params: Promise<{ projectId: string }> }) {
  if (!isSameOriginRequest(req)) return bad("Forbidden origin", 403);
  if (!(await authenticatedUser(req))) return bad("Unauthorized", 401);
  const prisma = getPrisma();
  const { projectId } = await ctx.params;
  const p = await loadProject(projectId);
  if (!p) return bad("Not found", 404);

  const body = await req.json().catch(() => ({} as any));
  if (!Array.isArray(body?.countries)) return bad("countries must be a list of country codes");
  const bogus = body.countries.filter((c: unknown) => !normCountry(c));
  if (bogus.length) return bad(`Not a country code: ${String(bogus[0]).slice(0, 10)}`);

  const plan = planCountryChange(p.countryCode, p.countries.map((c) => c.countryCode), body.countries);
  try {
    if (plan.remove.length) {
      await prisma.projectCountry.deleteMany({
        where: { projectId: p.id, countryCode: { in: plan.remove } },
      });
    }
    // one plain INSERT ... ON CONFLICT DO NOTHING: no transaction (the Neon HTTP
    // driver can't run one, and Prisma's createMany / empty-update upsert need it)
    if (plan.add.length) {
      const ids = plan.add.map(() => newId());
      await prisma.$executeRaw`
        INSERT INTO "ProjectCountry" ("id","projectId","countryCode","createdAt")
        SELECT u.id, ${p.id}, u.code, now() + (u.n * interval '1 millisecond')
        FROM unnest(${ids}::text[], ${plan.add}::text[]) WITH ORDINALITY AS u(id, code, n)
        ON CONFLICT ("projectId","countryCode") DO NOTHING`;
    }
    if (!plan.multiCountry && p.countryLinkMode !== "SHARED") {
      await prisma.project.update({ where: { id: p.id }, data: { countryLinkMode: "SHARED" } });
    }
  } catch (e) {
    console.error("countries update failed", e);
    return bad("Update failed");
  }
  const fresh = await loadProject(p.id);
  return NextResponse.json(fresh ? view(fresh) : { error: "Not found" });
}
