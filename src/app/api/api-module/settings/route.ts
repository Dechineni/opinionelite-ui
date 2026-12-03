// FILE: src/app/api/api-module/settings/route.ts
// GET ?key=ratecard  /  PUT { key: "ratecard", value }

export const runtime = "edge";
export const preferredRegion = "auto";

import { NextResponse } from "next/server";
import { isSameOriginRequest } from "@/lib/auth/request";
import { getPrisma } from "@/lib/prisma";
import { isLoggedIn } from "@/lib/api-module/auth";
import { DEFAULT_RATE_CARD, type RateCard } from "@/lib/api-module/ratecard";
import { DEFAULT_VENDOR_CPI } from "@/lib/vendor-api/cpi";

const ALLOWED = new Set(["ratecard", "vendor_cpi"]);
const DEFAULTS: Record<string, unknown> = { ratecard: DEFAULT_RATE_CARD, vendor_cpi: DEFAULT_VENDOR_CPI };

function validRateCard(v: any): v is RateCard {
  return (
    v &&
    typeof v === "object" &&
    Array.isArray(v.irBands) &&
    Array.isArray(v.loiBands) &&
    Array.isArray(v.regions) &&
    v.grids &&
    typeof v.grids === "object" &&
    v.countryRegion &&
    typeof v.countryRegion === "object"
  );
}

export async function GET(req: Request) {
  if (!(await isLoggedIn(req))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const key = (new URL(req.url).searchParams.get("key") || "").trim();
    if (!ALLOWED.has(key)) return NextResponse.json({ error: "Unknown setting" }, { status: 400 });
    const row = await getPrisma().apiSetting.findUnique({ where: { key } });
    const value = row ? JSON.parse(row.valueJson) : DEFAULTS[key];
    return NextResponse.json({ key, value, isDefault: !row, updatedAt: row?.updatedAt ?? null });
  } catch (err: any) {
    return NextResponse.json({ error: "Failed to load setting", detail: String(err?.message ?? err) }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  if (!isSameOriginRequest(req)) return NextResponse.json({ error: "Forbidden origin" }, { status: 403 });
  if (!(await isLoggedIn(req))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const b = await req.json().catch(() => ({} as any));
    const key = String(b?.key || "");
    if (!ALLOWED.has(key)) return NextResponse.json({ error: "Unknown setting" }, { status: 400 });
    if (key === "vendor_cpi") {
      const pct = Number(b?.value?.defaultPayoutPct);
      if (!Number.isFinite(pct) || pct < 0 || pct > 100) {
        return NextResponse.json({ error: "Percentage must be between 0 and 100" }, { status: 400 });
      }
      b.value = { defaultPayoutPct: pct };
    }
    if (key === "ratecard" && !validRateCard(b.value)) {
      return NextResponse.json({ error: "Rate card is not in the expected format" }, { status: 400 });
    }
    const valueJson = JSON.stringify(b.value);
    await getPrisma().apiSetting.upsert({
      where: { key },
      create: { key, valueJson },
      update: { valueJson },
    });
    return NextResponse.json({ ok: true });
  } catch (err: any) {
    return NextResponse.json({ error: "Failed to save setting", detail: String(err?.message ?? err) }, { status: 500 });
  }
}
