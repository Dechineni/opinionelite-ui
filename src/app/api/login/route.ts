// OE-SEC-01: existing environment-configured credentials; verified DB sessions.
export const runtime = "edge";
export const preferredRegion = "auto";

import { NextResponse } from "next/server";
import { createInternalSession, INTERNAL_SESSION_TTL_SECONDS } from "@/lib/auth/internal-session";
import { isSameOriginRequest } from "@/lib/auth/request";

type DemoUser = {
  email?: string;
  pass?: string;
  role: "admin" | "manager";
  name: string;
};

function getDemoUsers(): DemoUser[] {
  return [
    { email: process.env.DEMO_ADMIN_EMAIL, pass: process.env.DEMO_ADMIN_PASS, role: "admin", name: "Admin Demo" },
    { email: process.env.DEMO_MANAGER_EMAIL, pass: process.env.DEMO_MANAGER_PASS, role: "manager", name: "Manager Demo" },
  ].filter((u) => !!u.email && !!u.pass) as DemoUser[];
}

export async function POST(req: Request) {
  if (!isSameOriginRequest(req)) {
    return NextResponse.json({ error: "Forbidden origin" }, { status: 403 });
  }
  let input: unknown;
  try { input = await req.json(); } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  if (!input || typeof input !== "object") {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  const body = input as Record<string, unknown>;
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  const match = getDemoUsers().find(
    (u) => u.email?.toLowerCase() === email && u.pass === password
  );
  if (!match || !match.email) {
    return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });
  }

  let token: string;
  try {
    token = await createInternalSession({ email: match.email, name: match.name, role: match.role });
  } catch {
    // No insecure fallback if Neon cannot store the session.
    return NextResponse.json({ error: "Login temporarily unavailable" }, { status: 503 });
  }

  const isSecure = new URL(req.url).protocol === "https:";
  const res = NextResponse.json({ ok: true, role: match.role });
  res.cookies.set("OE_AUTH", token, {
    path: "/", httpOnly: true, sameSite: "lax", secure: isSecure,
    maxAge: INTERNAL_SESSION_TTL_SECONDS,
  });
  // Remove legacy identity/role cookies; verified session is the source of truth.
  for (const name of ["OE_ROLE", "OE_NAME", "OE_EMAIL"]) {
    res.cookies.set(name, "", { path: "/", maxAge: 0 });
  }
  res.headers.set("Cache-Control", "no-store");
  return res;
}
