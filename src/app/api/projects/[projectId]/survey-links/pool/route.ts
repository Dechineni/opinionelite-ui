// FILE: src/app/api/projects/[projectId]/survey-links/pool/route.ts
// Multi-link projects: add client links to the pool, or remove the unused ones.
//   POST   { text: "one link per line", countryCode?: "US" }  -> { added, skipped, duplicates, alreadyThere }
//   DELETE ?country=US  (or no country = links for any country) -> { removed }
export const runtime = "edge";

import { NextResponse } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { authenticatedUser, isSameOriginRequest } from "@/lib/auth/request";
import { normCountry, parseLinkList } from "@/lib/survey-routing";

const CHUNK = 500;

function newId(): string {
  const r = (globalThis.crypto?.randomUUID?.() ?? `${Date.now()}${Math.random()}`).replace(/[^a-z0-9]/gi, "");
  return `c${r.slice(0, 24)}`;
}

async function resolve(projectKey: string) {
  const prisma = getPrisma();
  return prisma.project.findFirst({ where: { OR: [{ id: projectKey }, { code: projectKey }] }, select: { id: true } });
}

export async function POST(req: Request, ctx: { params: Promise<{ projectId: string }> }) {
  if (!isSameOriginRequest(req)) return NextResponse.json({ error: "Forbidden origin" }, { status: 403 });
  if (!(await authenticatedUser(req))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const prisma = getPrisma();
  const { projectId } = await ctx.params;
  const p = await resolve(projectId);
  if (!p) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await req.json().catch(() => ({} as any));
  const country = body?.countryCode ? normCountry(body.countryCode) : null;
  if (body?.countryCode && !country) return NextResponse.json({ error: "Unknown country" }, { status: 400 });
  const { links, skipped, duplicates } = parseLinkList(String(body?.text ?? ""));
  if (links.length > 50000) return NextResponse.json({ error: "Up to 50,000 links at a time" }, { status: 400 });

  // links already in this project's pool are not added twice
  const existing = new Set<string>();
  for (let i = 0; i < links.length; i += CHUNK) {
    const rows = await prisma.projectSurveyLink.findMany({
      where: { projectId: p.id, url: { in: links.slice(i, i + CHUNK) } },
      select: { url: true },
    });
    rows.forEach((r) => existing.add(r.url));
  }
  const fresh = links.filter((u) => !existing.has(u));

  let added = 0;
  for (let i = 0; i < fresh.length; i += CHUNK) {
    const part = fresh.slice(i, i + CHUNK);
    added += Number(
      await prisma.$executeRaw`
        INSERT INTO "ProjectSurveyLink" ("id","projectId","countryCode","url","createdAt")
        SELECT u.id, ${p.id}, ${country}, u.url, now() + (u.n * interval '1 microsecond')
        FROM unnest(${part.map(() => newId())}::text[], ${part}::text[], ${part.map((_, k) => i + k)}::int[]) AS u(id, url, n)`
    );
  }
  return NextResponse.json({ added, skipped, duplicates, alreadyThere: existing.size });
}

export async function DELETE(req: Request, ctx: { params: Promise<{ projectId: string }> }) {
  if (!isSameOriginRequest(req)) return NextResponse.json({ error: "Forbidden origin" }, { status: 403 });
  if (!(await authenticatedUser(req))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const prisma = getPrisma();
  const { projectId } = await ctx.params;
  const p = await resolve(projectId);
  if (!p) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const raw = new URL(req.url).searchParams.get("country");
  const country = raw ? normCountry(raw) : null;
  if (raw && !country) return NextResponse.json({ error: "Unknown country" }, { status: 400 });
  // only links nobody has received yet; used links stay as the record of who got which link
  const r = await prisma.projectSurveyLink.deleteMany({
    where: { projectId: p.id, claimedAt: null, countryCode: country },
  });
  return NextResponse.json({ removed: r.count });
}
