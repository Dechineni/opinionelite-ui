// FILE: src/lib/vendor-api/http.ts
import { NextResponse } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { authVendor, type VendorContext } from "./keys";

/** Runs a vendor API handler with key auth and JSON errors. */
export async function withVendor(
  req: Request,
  handler: (vendor: VendorContext, prisma: ReturnType<typeof getPrisma>, origin: string) => Promise<unknown>
) {
  try {
    const prisma = getPrisma();
    const vendor = await authVendor(prisma, req);
    if (!vendor) {
      return NextResponse.json(
        { error: "Invalid or missing API key. Send it in the X-Api-Key header." },
        { status: 401 }
      );
    }
    const body = await handler(vendor, prisma, new URL(req.url).origin);
    if (body instanceof Response) return body;
    return NextResponse.json(body, { headers: { "Cache-Control": "no-store" } });
  } catch (err: any) {
    console.error("[vendor-api] error:", err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}

/** `since` as a date, no further back than `maxDays` (7 by default). */
export function parseSince(v: string | null, maxDays = 7): Date | null {
  if (!v) return null;
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return null;
  const min = new Date(Date.now() - maxDays * 24 * 60 * 60 * 1000);
  return d < min ? min : d;
}
