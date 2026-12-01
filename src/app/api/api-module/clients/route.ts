// FILE: src/app/api/api-module/clients/route.ts
// API clients (clients with an integration provider) and the countries each
// one is set up for. Used by the API module client filter and the sync job.

export const runtime = "edge";
export const preferredRegion = "auto";

import { NextResponse } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { canUseApiModule } from "@/lib/api-module/auth";
import { API_CLIENT_SELECT, clientCountries } from "@/lib/api-module/sync";

export async function GET(req: Request) {
  if (!(await canUseApiModule(req))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const prisma = getPrisma();
    const clients = await prisma.client.findMany({
      where: { providerType: { not: null } },
      orderBy: { name: "asc" },
      select: API_CLIENT_SELECT,
    });

    // never send keys/GUIDs to the browser — only what the screens need
    const items = clients
      .filter((c) => String(c.providerType || "").trim() !== "")
      .map((c) => ({
        id: c.id,
        code: c.code,
        name: c.name,
        providerType: c.providerType,
        countries: clientCountries(c),
      }));

    return NextResponse.json({ items });
  } catch (err: any) {
    return NextResponse.json(
      { error: "Failed to load API clients", detail: String(err?.message ?? err) },
      { status: 500 }
    );
  }
}
