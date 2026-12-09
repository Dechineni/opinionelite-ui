export const runtime = "edge";
export const preferredRegion = "auto";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { patchOptions, syncOptions } from "@/lib/prescreen-options";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, max-age=0",
  Pragma: "no-cache",
};

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ projectId: string; questionId: string }> }
) {
  const prisma = getPrisma();
  const { questionId } = await ctx.params;

  try {
    const question = await prisma.prescreenQuestion.findUnique({
      where: { id: questionId },
      include: { options: { orderBy: { sortOrder: "asc" } } },
    });

    if (!question) {
      return NextResponse.json(
        { error: "Question not found" },
        { status: 404, headers: NO_STORE_HEADERS }
      );
    }

    return NextResponse.json(question, { headers: NO_STORE_HEADERS });
  } catch (e: any) {
    return NextResponse.json(
      { error: "Failed to load question", detail: String(e?.message || e) },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }
}

export async function PATCH(
  req: Request,
  ctx: { params: Promise<{ projectId: string; questionId: string }> }
) {
  const prisma = getPrisma();
  const { questionId } = await ctx.params;
  const b = await req.json();

  const baseData: any = {};
  if (b.title !== undefined) baseData.title = String(b.title);
  if (b.question !== undefined) baseData.question = String(b.question);
  if (b.controlType !== undefined) baseData.controlType = b.controlType;
  if (b.sortOrder !== undefined) baseData.sortOrder = Number(b.sortOrder);
  if (b.text) {
    baseData.textMinLength = b.text.minLength ?? null;
    baseData.textMaxLength = b.text.maxLength ?? null;
    baseData.textType = b.text.textType ?? null;
  }

  try {
    if (Object.keys(baseData).length > 0) {
      await prisma.prescreenQuestion.update({
        where: { id: questionId },
        data: baseData,
      });
    }

    if (Array.isArray(b.options)) {
      const looksLikePatch =
        b.options.length > 0 &&
        typeof b.options[0] === "object" &&
        "optionId" in b.options[0];

      if (looksLikePatch) {
        await patchOptions(prisma as any, questionId, b.options);
      } else {
        // keep ids of options with the same label; insert new; delete removed
        await syncOptions(prisma as any, questionId, b.options);
      }
    }

    const updated = await prisma.prescreenQuestion.findUnique({
      where: { id: questionId },
      include: { options: { orderBy: { sortOrder: "asc" } } },
    });

    return NextResponse.json(updated, { headers: NO_STORE_HEADERS });
  } catch (e: any) {
    return NextResponse.json(
      { error: "Update failed", detail: String(e?.message || e) },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }
}

export async function DELETE(
  _req: Request,
  ctx: { params: Promise<{ projectId: string; questionId: string }> }
) {
  const prisma = getPrisma();
  const { questionId } = await ctx.params;

  try {
    await prisma.prescreenOption.deleteMany({ where: { questionId } });
    await prisma.prescreenQuestion.delete({ where: { id: questionId } });

    return NextResponse.json({ ok: true }, { headers: NO_STORE_HEADERS });
  } catch (e: any) {
    return NextResponse.json(
      { error: "Delete failed", detail: String(e?.message || e) },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }
}
