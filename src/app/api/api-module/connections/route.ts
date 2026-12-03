// FILE: src/app/api/api-module/connections/route.ts
//
// GET              list client connections (+ API clients for the add form)
// GET ?jobs=1      sync jobs that are due (used by the scheduled job)
// POST {action:"save", ...}   create / update a connection
// POST {action:"test", id}    check the client API answers (survey count per country)

export const runtime = "edge";
export const preferredRegion = "auto";

import { NextResponse } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { canUseApiModule, hasSyncSecret, isLoggedIn } from "@/lib/api-module/auth";
import { isSameOriginRequest } from "@/lib/auth/request";
import { API_CLIENT_SELECT, clientCountries } from "@/lib/api-module/sync";
import { fetchTolunaQuotas } from "@/lib/providers/toluna";

export async function GET(req: Request) {
  const jobsRequest = new URL(req.url).searchParams.get("jobs") === "1";
  if (!(await canUseApiModule(req)) && !(jobsRequest && (await hasSyncSecret(req)))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const prisma = getPrisma();
    const url = new URL(req.url);
    const [connections, clients] = await Promise.all([
      prisma.apiConnection.findMany({ orderBy: { createdAt: "asc" } }),
      prisma.client.findMany({
        where: { providerType: { not: null } },
        orderBy: { name: "asc" },
        select: API_CLIENT_SELECT,
      }),
    ]);
    const clientById = new Map(clients.map((c) => [c.id, c]));

    if (url.searchParams.get("jobs") === "1") {
      const now = Date.now();
      const force = url.searchParams.get("force") === "1";
      const jobs = connections
        .filter((c) => c.enabled && clientById.has(c.clientId))
        .filter(
          (c) =>
            force ||
            !c.lastSyncAt ||
            now - c.lastSyncAt.getTime() >= Math.max(1, c.everyMinutes) * 60_000 - 30_000
        )
        .flatMap((c) =>
          clientCountries(clientById.get(c.clientId)!).map((cc) => ({
            connectionId: c.id,
            clientId: c.clientId,
            name: clientById.get(c.clientId)!.name,
            countryCode: cc,
          }))
        );
      return NextResponse.json({ jobs });
    }

    if (!(await isLoggedIn(req))) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const counts = await prisma.apiSurveySelection.groupBy({
      by: ["clientId", "isLive"],
      where: { projectId: { not: null } },
      _count: { _all: true },
    });

    const items = connections.map((c) => {
      const client = clientById.get(c.clientId);
      const total = counts
        .filter((g) => g.clientId === c.clientId)
        .reduce((n, g) => n + g._count._all, 0);
      const live = counts
        .filter((g) => g.clientId === c.clientId && g.isLive)
        .reduce((n, g) => n + g._count._all, 0);
      return {
        id: c.id,
        clientId: c.clientId,
        clientName: client?.name ?? "(client removed)",
        name: c.name,
        type: c.type,
        baseUrl: client?.apiUrl ?? "",
        supplierId: client?.partnerGuid ?? "",
        tokenMasked: client?.apiKey ? `${client.apiKey.slice(0, 4)}…${client.apiKey.slice(-4)}` : "",
        countries: client ? clientCountries(client) : [],
        everyMinutes: c.everyMinutes,
        autoLaunch: c.autoLaunch,
        pauseMissing: c.pauseMissing,
        enabled: c.enabled,
        projects: total,
        liveProjects: live,
        lastSyncAt: c.lastSyncAt,
        lastSyncStatus: c.lastSyncStatus,
        lastSyncSummary: c.lastSyncSummary,
        lastSyncError: c.lastSyncError,
      };
    });

    const origin = url.origin;
    return NextResponse.json({
      items,
      clients: clients.map((c) => ({
        id: c.id,
        name: c.name,
        providerType: c.providerType,
        countries: clientCountries(c),
      })),
      // links to give the client as supplier end links (Toluna notify endpoints)
      clientRedirects: [
        { label: "Complete", url: `${origin}/Thanks/Index?auth=c&pid=[ID]` },
        { label: "Terminate", url: `${origin}/Thanks/Index?auth=t&pid=[ID]` },
        { label: "Over quota", url: `${origin}/Thanks/Index?auth=q&pid=[ID]` },
        { label: "Quality terminate", url: `${origin}/Thanks/Index?auth=f&pid=[ID]` },
        { label: "Survey closed", url: `${origin}/Thanks/Index?auth=sc&pid=[ID]` },
      ],
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: "Failed to load connections", detail: String(err?.message ?? err) },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  if (!isSameOriginRequest(req)) return NextResponse.json({ error: "Forbidden origin" }, { status: 403 });
  if (!(await isLoggedIn(req))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const prisma = getPrisma();
    const b = await req.json().catch(() => ({} as any));
    const action = String(b?.action || "save");

    if (action === "test") {
      const conn = await prisma.apiConnection.findUnique({ where: { id: String(b.id || "") } });
      if (!conn) return NextResponse.json({ error: "Connection not found" }, { status: 404 });
      const client = await prisma.client.findUnique({
        where: { id: conn.clientId },
        select: API_CLIENT_SELECT,
      });
      if (!client) return NextResponse.json({ error: "Client not found" }, { status: 404 });

      const results = [];
      for (const cc of clientCountries(client)) {
        try {
          const json = await fetchTolunaQuotas({ client, countryCode: cc });
          results.push({ countryCode: cc, ok: true, surveys: Array.isArray(json.Surveys) ? json.Surveys.length : 0 });
        } catch (e: any) {
          results.push({ countryCode: cc, ok: false, error: String(e?.message || e).slice(0, 300) });
        }
      }
      if (results.length === 0) {
        return NextResponse.json({
          results,
          error: "This client has no Toluna panel GUIDs set up (edit the client to add them).",
        });
      }
      return NextResponse.json({ results });
    }

    // ---- save
    const clientId = String(b.clientId || "").trim();
    const name = String(b.name || "").trim() || "Toluna";
    if (!clientId) return NextResponse.json({ error: "Choose a client" }, { status: 400 });

    const client = await prisma.client.findUnique({
      where: { id: clientId },
      select: { id: true, providerType: true },
    });
    if (!client || String(client.providerType || "").toLowerCase() !== "toluna") {
      return NextResponse.json(
        { error: "The client must have Toluna set as its Integration Provider." },
        { status: 400 }
      );
    }

    const data = {
      name,
      everyMinutes: Math.min(1440, Math.max(5, Math.round(Number(b.everyMinutes) || 10))),
      autoLaunch: b.autoLaunch !== false,
      pauseMissing: b.pauseMissing !== false,
      enabled: b.enabled !== false,
    };

    const saved = b.id
      ? await prisma.apiConnection.update({ where: { id: String(b.id) }, data })
      : await prisma.apiConnection.upsert({
          where: { clientId_type: { clientId, type: "toluna" } },
          create: { ...data, clientId, type: "toluna" },
          update: data,
        });

    return NextResponse.json({ ok: true, id: saved.id });
  } catch (err: any) {
    return NextResponse.json(
      { error: "Failed to save connection", detail: String(err?.message ?? err) },
      { status: 500 }
    );
  }
}
