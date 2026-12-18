// FILE: src/app/api/projects/[projectId]/prescreen/question/[questionId]/zipcodes/route.ts
// Qualifying ZIP / postal codes of a ZIPCODE text question.
//   GET    -> { count, codes }
//   PUT    { codes: string[] | text: string, mode?: "replace" | "add" } -> { count, added, skipped }
//   DELETE -> clears the list (every ZIP then qualifies)
// Stored as the question's options (enabled + validate). A respondent whose ZIP is
// not in the list is terminated; the list is sent to API vendors as targeting.
export const runtime = "edge";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { insertOptions } from "@/lib/prescreen-options";
import { compactZip, parseZipList } from "@/lib/zipcodes";

const H = { "Cache-Control": "no-store, max-age=0" };
const MAX_CODES = 50000;

type Ctx = { params: Promise<{ projectId: string; questionId: string }> };

async function load(projectId: string, questionId: string) {
  const prisma = getPrisma();
  const q = await prisma.prescreenQuestion.findFirst({
    where: { id: questionId, project: { OR: [{ id: projectId }, { code: projectId }] } },
    select: { id: true, projectId: true, controlType: true, textType: true, project: { select: { countryCode: true } } },
  });
  return { prisma, q };
}

async function listCodes(prisma: any, questionId: string): Promise<string[]> {
  const rows: { label: string }[] = await prisma.$queryRaw`
    SELECT "label" FROM "PrescreenOption" WHERE "questionId" = ${questionId} ORDER BY "sortOrder", "label"`;
  return rows.map((r) => r.label);
}

async function touchProject(prisma: any, projectId: string) {
  // so the vendor feed (changes since ...) picks up the new targeting
  await prisma.$executeRaw`UPDATE "Project" SET "updatedAt" = now() WHERE "id" = ${projectId}`;
}

export async function GET(_req: Request, ctx: Ctx) {
  const { projectId, questionId } = await ctx.params;
  const { prisma, q } = await load(projectId, questionId);
  if (!q) return NextResponse.json({ error: "Question not found" }, { status: 404, headers: H });
  const codes = await listCodes(prisma, q.id);
  return NextResponse.json({ count: codes.length, codes }, { headers: H });
}

export async function PUT(req: Request, ctx: Ctx) {
  const { projectId, questionId } = await ctx.params;
  const { prisma, q } = await load(projectId, questionId);
  if (!q) return NextResponse.json({ error: "Question not found" }, { status: 404, headers: H });
  if (q.controlType !== "TEXT" || q.textType !== "ZIPCODE") {
    return NextResponse.json({ error: "Only a text question of type ZipCode can have a ZIP code list." }, { status: 400, headers: H });
  }

  const b: any = await req.json().catch(() => ({}));
  const mode = b?.mode === "add" ? "add" : "replace";
  const input = Array.isArray(b?.codes) ? (b.codes as unknown[]).map((c) => String(c ?? "")) : String(b?.text ?? "");
  const { codes, skipped } = parseZipList(input as any, q.project?.countryCode);
  if (codes.length === 0) {
    return NextResponse.json({ error: "No ZIP / postal codes found in what was sent.", skipped: skipped.slice(0, 20) }, { status: 400, headers: H });
  }

  let existing: string[] = [];
  if (mode === "replace") {
    await prisma.$executeRaw`DELETE FROM "PrescreenOption" WHERE "questionId" = ${q.id}`;
  } else {
    existing = await listCodes(prisma, q.id);
  }
  const have = new Set(existing.map(compactZip));
  const fresh = codes.filter((c) => !have.has(compactZip(c)));
  if (existing.length + fresh.length > MAX_CODES) {
    return NextResponse.json({ error: `A list can hold at most ${MAX_CODES.toLocaleString()} codes.` }, { status: 400, headers: H });
  }
  const start = existing.length;
  await insertOptions(
    prisma as any,
    q.id,
    fresh.map((c, i) => ({ label: c, value: compactZip(c), sortOrder: start + i, enabled: true, validate: true, quota: 0 }))
  );
  await touchProject(prisma, q.projectId);

  return NextResponse.json(
    { ok: true, count: existing.length + fresh.length, added: fresh.length, skipped: skipped.slice(0, 50), skippedCount: skipped.length },
    { headers: H }
  );
}

export async function DELETE(_req: Request, ctx: Ctx) {
  const { projectId, questionId } = await ctx.params;
  const { prisma, q } = await load(projectId, questionId);
  if (!q) return NextResponse.json({ error: "Question not found" }, { status: 404, headers: H });
  await prisma.$executeRaw`DELETE FROM "PrescreenOption" WHERE "questionId" = ${q.id}`;
  await touchProject(prisma, q.projectId);
  return NextResponse.json({ ok: true, count: 0 }, { headers: H });
}
