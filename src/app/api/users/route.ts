// OE-SEC-01: role authorization from a verified DB session, not OE_ROLE.
export const runtime = "edge";
export const preferredRegion = "auto";
import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { isSameOriginRequest } from "@/lib/auth/request";

async function ensureAdmin() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (session.user.role !== "admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  return null;
}

export async function GET() {
  const forbid = await ensureAdmin();
  if (forbid) return forbid;
  // Placeholder implementation retained until user management is developed.
  return NextResponse.json([]);
}

export async function POST(req: Request) {
  const forbid = await ensureAdmin();
  if (forbid) return forbid;
  if (!isSameOriginRequest(req)) return NextResponse.json({ error: "Forbidden origin" }, { status: 403 });
  const body = await req.json();
  void body;
  // Placeholder implementation retained until user management is developed.
  return NextResponse.json({ ok: true }, { status: 201 });
}
