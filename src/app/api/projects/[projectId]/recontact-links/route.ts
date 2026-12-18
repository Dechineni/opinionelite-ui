// FILE: src/app/api/projects/[projectId]/recontact-links/route.ts
// "Recontact-1" link list of a project: respondent ID -> client survey link.
//   GET    ?q=<respondent ID part>   counts + up to 200 rows (with each respondent's latest result)
//   POST   { rows: [{ recid, url }] } add; an ID already listed gets the new link
//   DELETE ?recid=<id> one row | ?unused=1 every row nobody has used yet
export const runtime = "edge";
export const preferredRegion = "auto";

import { NextResponse } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { authenticatedUser, isSameOriginRequest } from "@/lib/auth/request";
import { RECONTACT_1 } from "@/lib/recontact-links";

const MAX_ROWS = 50000;
const CHUNK = 2000;

function bad(msg: string, code = 400) {
  return NextResponse.json({ error: msg }, { status: code });
}

function newId(): string {
  const r = (globalThis.crypto?.randomUUID?.() ?? `${Date.now()}${Math.random()}`).replace(/[^a-z0-9]/gi, "");
  return `c${r.slice(0, 24)}`;
}

async function project(key: string) {
  return getPrisma().project.findFirst({
    where: { OR: [{ id: key }, { code: key }] },
    select: { id: true, code: true, projectType: true },
  });
}

export async function GET(req: Request, ctx: { params: Promise<{ projectId: string }> }) {
  if (!(await authenticatedUser(req))) return bad("Unauthorized", 401);
  const { projectId } = await ctx.params;
  const p = await project(projectId);
  if (!p) return bad("Not found", 404);
  const prisma = getPrisma();
  const q = (new URL(req.url).searchParams.get("q") || "").trim();
  const like = `%${q.replace(/[\\%_]/g, (m) => "\\" + m)}%`;

  const [counts] = await prisma.$queryRaw<Array<{ total: bigint; used: bigint; completed: bigint }>>`
    SELECT count(*) AS total,
           count(*) FILTER (WHERE l."firstUsedAt" IS NOT NULL) AS used,
           count(*) FILTER (WHERE EXISTS (
             SELECT 1 FROM "SurveyRedirect" r
             WHERE r."projectId" = l."projectId" AND r.recid = l.recid AND r.result = 'COMPLETE')) AS completed
    FROM "RecontactLink" l WHERE l."projectId" = ${p.id}`;

  const items = await prisma.$queryRaw<
    Array<{ recid: string; url: string; firstUsedAt: Date | null; lastExternalId: string | null; result: string | null }>
  >`
    SELECT l.recid, l.url, l."firstUsedAt", l."lastExternalId",
           (SELECT r.result::text FROM "SurveyRedirect" r
            WHERE r."projectId" = l."projectId" AND r.recid = l.recid
            ORDER BY r."createdAt" DESC LIMIT 1) AS result
    FROM "RecontactLink" l
    WHERE l."projectId" = ${p.id} AND (${q} = '' OR l.recid ILIKE ${like})
    ORDER BY l."createdAt", l.recid
    LIMIT 200`;

  // early warnings: people turned away, suppliers without recid, people who never came back
  const turnedAway = await prisma.$queryRaw<Array<{ reason: string; n: bigint }>>`
    SELECT "finalSource" AS reason, count(*) AS n FROM "SupplierEntry"
    WHERE "projectId" = ${p.id} AND "finalSource" IS NOT NULL AND "finalSource" <> 'SURVEY_CALLBACK'
      AND "finalOutcome" IN ('SURVEY_CLOSE', 'TERMINATE')
    GROUP BY 1 ORDER BY 2 DESC`;
  const missingRecid = await prisma.$queryRaw<Array<{ code: string }>>`
    SELECT s.code FROM "ProjectSupplierMap" m JOIN "Supplier" s ON s.id = m."supplierId"
    WHERE m."projectId" = ${p.id} AND coalesce(m."supplierUrl", '') NOT ILIKE '%recid=%'
    ORDER BY s.code`;
  const [notBack] = await prisma.$queryRaw<Array<{ n: bigint }>>`
    SELECT count(*) AS n FROM "SurveyRedirect"
    WHERE "projectId" = ${p.id} AND result IS NULL AND "createdAt" < now() - interval '2 hours'`;

  return NextResponse.json({
    projectType: p.projectType,
    warnings: {
      turnedAway: turnedAway.map((t) => ({ reason: t.reason, count: Number(t.n) })),
      suppliersMissingRecid: missingRecid.map((m) => m.code),
      notBackAfter2h: Number(notBack?.n ?? 0),
    },
    isRecontact1: p.projectType === RECONTACT_1,
    total: Number(counts?.total ?? 0),
    used: Number(counts?.used ?? 0),
    completed: Number(counts?.completed ?? 0),
    items: items.map((i) => ({
      recid: i.recid,
      url: i.url,
      firstUsedAt: i.firstUsedAt ? new Date(i.firstUsedAt).toISOString() : null,
      sessionId: i.lastExternalId,
      result: i.result,
    })),
  });
}

export async function POST(req: Request, ctx: { params: Promise<{ projectId: string }> }) {
  if (!isSameOriginRequest(req)) return bad("Forbidden origin", 403);
  if (!(await authenticatedUser(req))) return bad("Unauthorized", 401);
  const { projectId } = await ctx.params;
  const p = await project(projectId);
  if (!p) return bad("Not found", 404);
  if (p.projectType !== RECONTACT_1) return bad("Respondent links are only for Recontact-1 projects.");

  const b = await req.json().catch(() => null);
  const raw: unknown[] = Array.isArray(b?.rows) ? b.rows : [];
  if (!raw.length) return bad("No rows to add.");
  if (raw.length > MAX_ROWS) return bad(`At most ${MAX_ROWS} rows per upload.`);
  const byId = new Map<string, string>();
  let invalid = 0;
  for (const r of raw as Array<{ recid?: unknown; url?: unknown }>) {
    const recid = String(r?.recid ?? "").trim();
    const url = String(r?.url ?? "").trim();
    let ok = !!recid && recid.length <= 200 && url.length <= 4000;
    if (ok) {
      try {
        const u = new URL(url);
        ok = u.protocol === "https:" || u.protocol === "http:";
      } catch {
        ok = false;
      }
    }
    if (!ok) { invalid++; continue; }
    byId.set(recid, url);
  }
  const rows = [...byId.entries()];
  if (!rows.length) return bad("No valid rows (each row needs a respondent ID and an http(s) link).");

  const prisma = getPrisma();
  let added = 0;
  let updated = 0;
  for (let i = 0; i < rows.length; i += CHUNK) {
    const part = rows.slice(i, i + CHUNK);
    const res = await prisma.$queryRaw<Array<{ inserted: boolean }>>`
      INSERT INTO "RecontactLink" ("id", "projectId", "recid", "url", "createdAt")
      SELECT u.id, ${p.id}, u.recid, u.url, now() + (u.n * interval '1 millisecond')
      FROM unnest(${part.map(() => newId())}::text[], ${part.map((r) => r[0])}::text[], ${part.map((r) => r[1])}::text[])
        WITH ORDINALITY AS u(id, recid, url, n)
      ON CONFLICT ("projectId", "recid") DO UPDATE SET "url" = EXCLUDED."url"
      RETURNING (xmax = 0) AS inserted`;
    for (const r of res) r.inserted ? added++ : updated++;
  }
  return NextResponse.json({ added, updated, invalid });
}

export async function DELETE(req: Request, ctx: { params: Promise<{ projectId: string }> }) {
  if (!isSameOriginRequest(req)) return bad("Forbidden origin", 403);
  if (!(await authenticatedUser(req))) return bad("Unauthorized", 401);
  const { projectId } = await ctx.params;
  const p = await project(projectId);
  if (!p) return bad("Not found", 404);
  const sp = new URL(req.url).searchParams;
  const recid = (sp.get("recid") || "").trim();
  const prisma = getPrisma();
  if (recid) {
    const r = await prisma.recontactLink.deleteMany({ where: { projectId: p.id, recid } });
    return NextResponse.json({ removed: r.count });
  }
  if (sp.get("unused") === "1") {
    const r = await prisma.recontactLink.deleteMany({ where: { projectId: p.id, firstUsedAt: null } });
    return NextResponse.json({ removed: r.count });
  }
  return bad("Say which rows to remove (?recid= or ?unused=1).");
}
