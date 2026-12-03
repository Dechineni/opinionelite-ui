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
import { isSameOriginRequest } from "@/lib/auth/request";
import {
  API_CLIENT_SELECT,
  clientCountries,
  syncClientCountry,
} from "@/lib/api-module/sync";

export async function POST(req: Request) {
  const scheduled = await hasSyncSecret(req);
  if (!(await canUseApiModule(req)) && !scheduled) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!scheduled && !isSameOriginRequest(req)) {
    return NextResponse.json({ error: "Forbidden origin" }, { status: 403 });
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

    const connection = await prisma.apiConnection.findUnique({
      where: { clientId_type: { clientId: client.id, type: "toluna" } },
    });
    if (connection && !connection.enabled && scheduled) {
      return NextResponse.json({ clientId, countryCode, done: true, skipped: "connection off" });
    }

    const result = await syncClientCountry({
      prisma,
      client,
      countryCode,
      runId,
      trigger: scheduled ? "scheduled" : "manual",
      autoLaunch: connection?.autoLaunch ?? true,
      pauseMissing: connection?.pauseMissing ?? true,
    });

    // remember the latest result on the connection (one line per country)
    if (connection && result.done) {
      const run = await prisma.apiSyncRun.findUnique({ where: { id: result.runId } });
      const prev = (() => {
        try {
          return JSON.parse(connection.lastSyncSummary || "{}") as Record<string, string>;
        } catch {
          return {} as Record<string, string>;
        }
      })();
      prev[countryCode] = result.error
        ? `failed: ${result.error.slice(0, 200)}`
        : `${result.surveysSeen} surveys in feed · ${run?.created ?? result.created} created · ${run?.updated ?? result.updated} updated · ${run?.closed ?? result.closed} paused`;
      await prisma.apiConnection.update({
        where: { id: connection.id },
        data: {
          lastSyncAt: new Date(),
          lastSyncStatus: result.error ? "FAILED" : "OK",
          lastSyncError: result.error ? result.error.slice(0, 1000) : null,
          lastSyncSummary: JSON.stringify(prev),
        },
      });
    }

    return NextResponse.json(result, { status: result.error ? 502 : 200 });
  } catch (err: any) {
    return NextResponse.json(
      { error: "API sync failed", detail: String(err?.message ?? err) },
      { status: 500 }
    );
  }
}
