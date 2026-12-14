
 // OE-SEC-01: Revoke the server-side session before clearing cookies.
export const runtime = "edge";
export const preferredRegion = "auto";

import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { revokeInternalSession } from "@/lib/auth/internal-session";
import { isSameOriginRequest } from "@/lib/auth/request";

export async function POST(req: Request) {
  // Reject requests from untrusted origins.
  if (!isSameOriginRequest(req)) {
    return NextResponse.json(
      { error: "Forbidden origin" },
      { status: 403 }
    );
  }

  // Retrieve the current authenticated session token.
  const jar = await cookies();
  const token = jar.get("OE_AUTH")?.value;

  try {
    // Revoke the session in Neon before clearing browser cookies.
    await revokeInternalSession(token);
  } catch {
    // Fail closed if server-side session revocation fails.
    return NextResponse.json(
      { error: "Logout temporarily unavailable" },
      { status: 503 }
    );
  }

  // Clear authentication and legacy identity cookies.
  const res = NextResponse.json({ ok: true });

  for (const name of ["OE_AUTH", "OE_ROLE", "OE_NAME", "OE_EMAIL"]) {
    res.cookies.set(name, "", {
      path: "/",
      maxAge: 0,
    });
  }

  // Prevent caching of authentication responses.
  res.headers.set("Cache-Control", "no-store");

  return res;
}
