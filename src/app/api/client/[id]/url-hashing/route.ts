// FILE: src/app/api/client/[id]/url-hashing/route.ts
// Secure URLs (hashing) setting of one client: on/off and the shared secret.
// Kept apart from the client form so a normal client edit never touches the secret.
export const runtime = "edge";
export const preferredRegion = "auto";

import { NextResponse } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { authenticatedUser, isSameOriginRequest } from "@/lib/auth/request";
import { newHashSecret } from "@/lib/url-signing";

const SELECT = { id: true, name: true, urlHashEnabled: true, urlHashSecret: true } as const;

function bad(msg: string, code = 400) {
  return NextResponse.json({ error: msg }, { status: code });
}

function view(c: { name: string; urlHashEnabled: boolean; urlHashSecret: string | null }) {
  return { client: c.name, enabled: c.urlHashEnabled, secret: c.urlHashSecret || "" };
}

// GET /api/client/:id/url-hashing
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!(await authenticatedUser(req))) return bad("Unauthorized", 401);
  const { id } = await ctx.params;
  const c = await getPrisma().client.findFirst({ where: { OR: [{ id }, { code: id }] }, select: SELECT });
  if (!c) return bad("Not found", 404);
  return NextResponse.json(view(c));
}

// PUT /api/client/:id/url-hashing   Body: { enabled: boolean, secret?: string, generate?: boolean }
export async function PUT(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!isSameOriginRequest(req)) return bad("Forbidden origin", 403);
  if (!(await authenticatedUser(req))) return bad("Unauthorized", 401);
  const prisma = getPrisma();
  const { id } = await ctx.params;
  const c = await prisma.client.findFirst({ where: { OR: [{ id }, { code: id }] }, select: SELECT });
  if (!c) return bad("Not found", 404);

  const b = await req.json().catch(() => ({} as any));
  let secret = c.urlHashSecret || "";
  if (b?.generate === true) secret = newHashSecret();
  else if (typeof b?.secret === "string") secret = b.secret.trim();
  if (secret && (secret.length < 16 || secret.length > 200 || /\s/.test(secret))) {
    return bad("The secret must be 16 to 200 characters with no spaces.");
  }
  const enabled = b?.enabled === true;
  if (enabled && !secret) return bad("Set or generate a secret before switching hashing on.");

  const updated = await prisma.client.update({
    where: { id: c.id },
    data: { urlHashEnabled: enabled, urlHashSecret: secret || null },
    select: SELECT,
  });
  return NextResponse.json(view(updated));
}
