// FILE: src/app/api/api-module/router-questions/route.ts
//
// GET ?locale=ENG-US              the 13 router questions for a country
// GET ?locale=ENG-US&catalog=1    every Toluna question for that country (to pick another)
// POST { locale }                 rebuild from Toluna's question list
// PATCH { locale, slotKey, providerQuestionId|null }  pin a slot to a Toluna question, then rebuild

export const runtime = "edge";
export const preferredRegion = "auto";

import { NextResponse } from "next/server";
import { isSameOriginRequest } from "@/lib/auth/request";
import type { PrismaClient } from "@prisma/client";
import { getPrisma } from "@/lib/prisma";
import { isLoggedIn } from "@/lib/api-module/auth";
import { API_CLIENT_SELECT, clientCountries } from "@/lib/api-module/sync";
import { ROUTER_SLOTS, buildRouterQuestions, localeToCountry, type SlotKey } from "@/lib/api-module/router";
import { safeJson } from "@/lib/api-module/router-db";
import { fetchTolunaReferenceRows } from "@/lib/providers/toluna";

async function tolunaClientFor(prisma: PrismaClient, countryCode: string) {
  const clients = await prisma.client.findMany({
    where: { providerType: { not: null }, refDataUrl: { not: null }, partnerAuthKey: { not: null } },
    select: API_CLIENT_SELECT,
  });
  return clients.find((c) => clientCountries(c).includes(countryCode)) ?? null;
}

const overridesKey = (locale: string) => `router_overrides_${locale}`;

async function rebuild(prisma: PrismaClient, locale: string) {
  const countryCode = localeToCountry(locale);
  const client = await tolunaClientFor(prisma, countryCode);
  if (!client) {
    throw new Error(
      `No Toluna client is set up for ${countryCode} with reference data (Ref Data URL + Partner Auth Key).`
    );
  }
  const rows = await fetchTolunaReferenceRows({ client, countryCode });
  if (!rows || rows.length === 0) throw new Error("Toluna returned no questions for this country.");

  const ov = await prisma.apiSetting.findUnique({ where: { key: overridesKey(locale) } });
  const overrides = safeJson<Partial<Record<SlotKey, string>>>(ov?.valueJson, {});
  const built = buildRouterQuestions(rows, overrides);

  for (const q of built) {
    const data = {
      countryCode,
      slotKey: q.slotKey,
      providerQuestionId: q.providerQuestionId,
      providerName: q.providerName,
      questionText: q.questionText,
      controlType: q.controlType,
      optionsJson: JSON.stringify(q.options),
      shownTo: q.shownTo,
      available: q.available,
    };
    await prisma.routerQuestion.upsert({
      where: { locale_slot: { locale, slot: q.slot } },
      create: { ...data, locale, slot: q.slot },
      update: data,
    });
  }
  return built.filter((q) => q.available).length;
}

export async function GET(req: Request) {
  if (!(await isLoggedIn(req))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const prisma = getPrisma();
    const url = new URL(req.url);
    const locale = (url.searchParams.get("locale") || "").trim().toUpperCase();
    const countryCode = localeToCountry(locale);
    if (!countryCode) return NextResponse.json({ error: "Choose a country" }, { status: 400 });

    if (url.searchParams.get("catalog") === "1") {
      const client = await tolunaClientFor(prisma, countryCode);
      if (!client) return NextResponse.json({ items: [] });
      const rows = (await fetchTolunaReferenceRows({ client, countryCode })) || [];
      const items = rows
        .filter((r) => r.TranslatedQuestion?.QuestionID != null && (r.TranslatedAnswers?.length ?? 0) > 0)
        .map((r) => ({
          id: String(r.TranslatedQuestion!.QuestionID),
          name: r.InternalName || "",
          text: r.TranslatedQuestion?.DisplayNameTranslation || "",
          answers: r.TranslatedAnswers?.length ?? 0,
        }))
        .sort((a, b) => a.name.localeCompare(b.name));
      return NextResponse.json({ items });
    }

    const rows = await prisma.routerQuestion.findMany({ where: { locale }, orderBy: { slot: "asc" } });
    const bySlot = new Map(rows.map((r) => [r.slot, r]));
    const items = ROUTER_SLOTS.map((def) => {
      const r = bySlot.get(def.slot);
      const options = safeJson<Array<{ id: string; label: string }>>(r?.optionsJson, []);
      return {
        slot: def.slot,
        slotKey: def.key,
        label: def.label,
        shownTo: def.shownTo,
        available: !!r?.available,
        providerQuestionId: r?.providerQuestionId ?? null,
        providerName: r?.providerName ?? null,
        questionText: r?.questionText ?? null,
        controlType: r?.controlType ?? null,
        answers: r?.controlType === "number" ? "number" : String(options.length),
      };
    });
    return NextResponse.json({ items, built: rows.length > 0 });
  } catch (err: any) {
    return NextResponse.json({ error: "Failed to load router questions", detail: String(err?.message ?? err) }, { status: 500 });
  }
}

export async function POST(req: Request) {
  if (!isSameOriginRequest(req)) return NextResponse.json({ error: "Forbidden origin" }, { status: 403 });
  if (!(await isLoggedIn(req))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const b = await req.json().catch(() => ({} as any));
    const locale = String(b?.locale || "").trim().toUpperCase();
    if (!localeToCountry(locale)) return NextResponse.json({ error: "Choose a country" }, { status: 400 });
    const available = await rebuild(getPrisma(), locale);
    return NextResponse.json({ ok: true, available });
  } catch (err: any) {
    return NextResponse.json({ error: String(err?.message ?? err) }, { status: 502 });
  }
}

export async function PATCH(req: Request) {
  if (!isSameOriginRequest(req)) return NextResponse.json({ error: "Forbidden origin" }, { status: 403 });
  if (!(await isLoggedIn(req))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const prisma = getPrisma();
    const b = await req.json().catch(() => ({} as any));
    const locale = String(b?.locale || "").trim().toUpperCase();
    const slotKey = String(b?.slotKey || "") as SlotKey;
    if (!localeToCountry(locale) || !ROUTER_SLOTS.some((s) => s.key === slotKey) || slotKey === "age") {
      return NextResponse.json({ error: "Invalid question" }, { status: 400 });
    }
    const key = overridesKey(locale);
    const row = await prisma.apiSetting.findUnique({ where: { key } });
    const overrides = safeJson<Record<string, string>>(row?.valueJson, {});
    const qid = String(b?.providerQuestionId ?? "").trim();
    if (qid) overrides[slotKey] = qid;
    else delete overrides[slotKey];
    const valueJson = JSON.stringify(overrides);
    await prisma.apiSetting.upsert({ where: { key }, create: { key, valueJson }, update: { valueJson } });
    const available = await rebuild(prisma, locale);
    return NextResponse.json({ ok: true, available });
  } catch (err: any) {
    return NextResponse.json({ error: String(err?.message ?? err) }, { status: 502 });
  }
}
