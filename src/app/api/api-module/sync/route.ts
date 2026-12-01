// FILE: src/app/api/api-module/sync/route.ts
//
// POST { clientId, countryCode, runId? }
// Syncs one client + country from the client API. Returns done:false when it
// needs another call to finish (pass back the runId). The "Sync now" button
// and the scheduled job both loop on this until done.

export const runtime = "edge";
export const preferredRegion = "auto";

import { NextResponse } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { canUseApiModule, hasSyncSecret } from "@/lib/api-module/auth";
import {
  API_CLIENT_SELECT,
  clientCountries,
  syncClientCountry,
} from "@/lib/api-module/sync";

export async function POST(req: Request) {
  if (!canUseApiModule(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const prisma = getPrisma();
    const body = await req.json().catch(() => ({} as any));

    const clientId = String(body?.clientId || "").trim();
    const countryCode = String(body?.countryCode || "").trim().toUpperCase();
    const runId = String(body?.runId || "").trim() || null;

    if (!clientId || !countryCode) {
      return NextResponse.json(
        { error: "clientId and countryCode are required" },
        { status: 400 }
      );
    }

    const client = await prisma.client.findUnique({
      where: { id: clientId },
      select: API_CLIENT_SELECT,
    });

    if (!client) {
      return NextResponse.json({ error: "Client not found" }, { status: 404 });
    }

    if (!clientCountries(client).includes(countryCode)) {
      return NextResponse.json(
        { error: `Client ${client.name} is not set up for ${countryCode}` },
        { status: 400 }
      );
    }

    const result = await syncClientCountry({
      prisma,
      client,
      countryCode,
      runId,
      trigger: hasSyncSecret(req) ? "scheduled" : "manual",
    });

    return NextResponse.json(result, { status: result.error ? 502 : 200 });
  } catch (err: any) {
    return NextResponse.json(
      { error: "API sync failed", detail: String(err?.message ?? err) },
      { status: 500 }
    );
  }
}
