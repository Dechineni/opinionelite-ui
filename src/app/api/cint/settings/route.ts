// FILE: src/app/api/cint/settings/route.ts
// Cint Demand API settings (API → Cint tab).
//   GET                      -> settings without secrets, what's missing, recent outcome reports
//   PUT  { ...settings }     -> save (empty secret fields keep the saved secret)
//   POST { action: "test" }            -> sign in to Cint and read the account's business units
//   POST { action: "setup-supplier" }  -> create / update the "Cint" supplier whose exit links report to Cint
//   POST { action: "locales" }         -> Cint locales (cached for a day)
//   POST { action: "users" }           -> users on the Cint account (project manager ID)
export const runtime = "edge";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { isLoggedIn } from "@/lib/api-module/auth";
import { isSameOriginRequest } from "@/lib/auth/request";
import {
  EMPTY_CONFIG,
  SECRET_FIELDS,
  cintApi,
  cintExitLinks,
  cintErrorText,
  loadCintConfig,
  maskConfig,
  missingSettings,
  readS2sLog,
  readSetting,
  saveCintConfig,
  writeSetting,
  type CintConfig,
} from "@/lib/cint";

const H = { "Cache-Control": "no-store, max-age=0" };

function publicOrigin(req: Request): string {
  return (
    (process.env.APP_PUBLIC_BASE_URL || "").trim() ||
    (process.env.NEXT_PUBLIC_UI_ORIGIN || "").trim() ||
    new URL(req.url).origin
  ).replace(/\/+$/, "");
}

export async function GET(req: Request) {
  if (!(await isLoggedIn(req))) return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: H });
  const prisma = getPrisma();
  const cfg = await loadCintConfig(prisma);
  const log = await readS2sLog(prisma);
  let supplier: { code: string; name: string } | null = null;
  if (cfg.supplierCode) {
    supplier = await prisma.supplier.findUnique({ where: { code: cfg.supplierCode }, select: { code: true, name: true } }).catch(() => null);
  }
  return NextResponse.json(
    { settings: maskConfig(cfg), missing: missingSettings(cfg), supplier, log: log.slice(0, 100), returnLinks: cintExitLinks(publicOrigin(req)) },
    { headers: H }
  );
}

export async function PUT(req: Request) {
  if (!isSameOriginRequest(req)) return NextResponse.json({ error: "Forbidden origin" }, { status: 403, headers: H });
  if (!(await isLoggedIn(req))) return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: H });
  const prisma = getPrisma();
  const b: any = await req.json().catch(() => ({}));
  const cur = await loadCintConfig(prisma);
  const next: CintConfig = { ...cur };
  for (const k of Object.keys(EMPTY_CONFIG) as (keyof CintConfig)[]) {
    if (!(k in b)) continue;
    if (k === "validateOnEntry") {
      next.validateOnEntry = !!b.validateOnEntry;
      continue;
    }
    const v = String(b[k] ?? "").trim();
    // a secret left empty keeps the saved one
    if ((SECRET_FIELDS as readonly string[]).includes(k) && !v) continue;
    (next as any)[k] = k === "currency" ? v.toUpperCase() || "USD" : v;
  }
  await saveCintConfig(prisma, next);
  return NextResponse.json({ ok: true, settings: maskConfig(next), missing: missingSettings(next) }, { headers: H });
}

export async function POST(req: Request) {
  if (!isSameOriginRequest(req)) return NextResponse.json({ error: "Forbidden origin" }, { status: 403, headers: H });
  if (!(await isLoggedIn(req))) return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: H });
  const prisma = getPrisma();
  const b: any = await req.json().catch(() => ({}));
  const cfg = await loadCintConfig(prisma);

  try {
    if (b?.action === "test") {
      if (!cfg.clientId || !cfg.clientSecret) return NextResponse.json({ error: "Enter the client ID and client secret first." }, { status: 400, headers: H });
      const r = await cintApi(prisma, cfg, "GET", `/accounts/${encodeURIComponent(cfg.accountId)}/business-units`);
      if (r.status >= 400) return NextResponse.json({ ok: false, error: cintErrorText(r.body, r.status) }, { status: 200, headers: H });
      const list: any[] = Array.isArray(r.body) ? r.body : Array.isArray(r.body?.data) ? r.body.data : Array.isArray(r.body?.business_units) ? r.body.business_units : [];
      const units = list.map((u: any) => ({ id: String(u?.id ?? u?.business_unit_id ?? ""), name: String(u?.name ?? ""), currency: u?.currency_code ?? u?.currency ?? null }));
      const found = units.some((u) => u.id === cfg.businessUnitId);
      return NextResponse.json({ ok: true, units, businessUnitFound: found }, { headers: H });
    }

    if (b?.action === "users") {
      const r = await cintApi(prisma, cfg, "GET", `/accounts/${encodeURIComponent(cfg.accountId)}/users`);
      if (r.status >= 400) return NextResponse.json({ ok: false, error: cintErrorText(r.body, r.status) }, { status: 200, headers: H });
      const list: any[] = Array.isArray(r.body) ? r.body : Array.isArray(r.body?.data) ? r.body.data : Array.isArray(r.body?.users) ? r.body.users : [];
      const users = list.map((u: any) => ({
        id: String(u?.id ?? u?.user_id ?? ""),
        name: [u?.first_name, u?.last_name].filter(Boolean).join(" ") || String(u?.name ?? ""),
        email: String(u?.email ?? ""),
      }));
      return NextResponse.json({ ok: true, users }, { headers: H });
    }

    if (b?.action === "locales") {
      const cached = await readSetting<{ at: number; list: any[] }>(prisma, "cint_locales");
      if (cached && Date.now() - cached.at < 24 * 3600 * 1000 && cached.list?.length) return NextResponse.json({ locales: cached.list }, { headers: H });
      const r = await cintApi(prisma, cfg, "GET", "/locales");
      if (r.status >= 400) return NextResponse.json({ error: cintErrorText(r.body, r.status) }, { status: 502, headers: H });
      // the list may sit at the top level or under a key (data / locales / items / results)
      const pickArray = (b: any): any[] => {
        if (Array.isArray(b)) return b;
        if (b && typeof b === "object") for (const k of ["data", "locales", "items", "results"]) if (Array.isArray(b[k])) return b[k];
        if (b && typeof b === "object") for (const v of Object.values(b)) if (Array.isArray(v)) return v as any[];
        return [];
      };
      const raw: any[] = pickArray(r.body);
      // Cint: [{ country: { code, name }, languages: [{ code, name, is_preferred }] }] -> "<lang>_<country>"
      const list: { code: string; name: string; country: string | null }[] = [];
      for (const l of raw) {
        const cc = String(l?.country?.code ?? l?.country_code ?? "").toLowerCase();
        const cname = String(l?.country?.name ?? "");
        if (Array.isArray(l?.languages) && cc) {
          for (const lang of l.languages) {
            const lc = String(lang?.code ?? "").toLowerCase();
            if (lc) list.push({ code: `${lc}_${cc}`, name: `${cname} - ${lang?.name ?? lc}`, country: cc.toUpperCase() });
          }
        } else {
          const code = String(l?.code ?? l?.locale ?? "");
          if (code) list.push({ code, name: String(l?.name ?? code), country: cc ? cc.toUpperCase() : null });
        }
      }
      list.sort((a, b) => a.name.localeCompare(b.name));
      if (!list.length) {
        // unexpected shape: show a sample so it can be mapped
        return NextResponse.json({ locales: [], sample: JSON.stringify(r.body).slice(0, 600) }, { headers: H });
      }
      await writeSetting(prisma, "cint_locales", { at: Date.now(), list });
      return NextResponse.json({ locales: list }, { headers: H });
    }

    if (b?.action === "setup-supplier") {
      const links = cintExitLinks(publicOrigin(req));
      let code = cfg.supplierCode;
      const existing = code ? await prisma.supplier.findUnique({ where: { code }, select: { id: true } }) : null;
      if (existing) {
        await prisma.supplier.update({ where: { id: existing.id }, data: { ...links } });
      } else {
        const created = await prisma.supplier.create({
          data: {
            name: "Cint",
            website: "https://www.cint.com",
            countryCode: "US",
            allowedCountries: [],
            about: "Cint Exchange (Demand API). Exit links report each outcome to Cint server-to-server.",
            ...links,
          },
          select: { code: true },
        });
        code = created.code;
        await saveCintConfig(prisma, { ...cfg, supplierCode: code });
      }
      return NextResponse.json({ ok: true, supplierCode: code, links }, { headers: H });
    }

    return NextResponse.json({ error: "Unknown action" }, { status: 400, headers: H });
  } catch (e: any) {
    return NextResponse.json({ ok: false, error: String(e?.message || e) }, { status: 200, headers: H });
  }
}
