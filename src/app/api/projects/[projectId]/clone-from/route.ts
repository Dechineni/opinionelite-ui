// FILE: src/app/api/projects/[projectId]/clone-from/route.ts
// POST /api/projects/:newProjectId/clone-from
// Body: { sourceId, surveyLinks?, prescreen?, quotas?, suppliers? }
// Called by the New Project form right after it creates a clone.
export const runtime = "edge";

import { NextResponse } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { authenticatedUser, isSameOriginRequest } from "@/lib/auth/request";
import { cloneProjectSetup } from "@/lib/project-clone";

export async function POST(req: Request, ctx: { params: Promise<{ projectId: string }> }) {
  if (!isSameOriginRequest(req)) return NextResponse.json({ error: "Forbidden origin" }, { status: 403 });
  if (!(await authenticatedUser(req))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const prisma = getPrisma();
  const { projectId } = await ctx.params;
  const b = await req.json().catch(() => ({} as any));
  const sourceKey = String(b?.sourceId || "").trim();
  if (!sourceKey) return NextResponse.json({ error: "sourceId required" }, { status: 400 });

  const [to, from] = await Promise.all([
    prisma.project.findFirst({ where: { OR: [{ id: projectId }, { code: projectId }] }, select: { id: true } }),
    prisma.project.findFirst({ where: { OR: [{ id: sourceKey }, { code: sourceKey }] }, select: { id: true } }),
  ]);
  if (!to || !from) return NextResponse.json({ error: "Project not found" }, { status: 404 });
  if (to.id === from.id) return NextResponse.json({ error: "A project cannot be cloned onto itself" }, { status: 400 });

  try {
    const copied = await cloneProjectSetup(prisma, {
      fromId: from.id,
      toId: to.id,
      origin: new URL(req.url).origin,
      parts: {
        surveyLinks: b.surveyLinks !== false,
        prescreen: b.prescreen !== false,
        quotas: b.quotas !== false,
        suppliers: b.suppliers !== false,
      },
    });
    return NextResponse.json({ ok: true, copied });
  } catch (e: any) {
    return NextResponse.json({ error: "Copy failed", detail: String(e?.message ?? e) }, { status: 500 });
  }
}
