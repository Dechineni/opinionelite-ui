// FILE: src/app/(app)/api-module/ratecard/page.tsx
"use client";
export const runtime = "edge";

import React, { useEffect, useMemo, useState } from "react";
import { COUNTRIES } from "@/data/countries";
import ApiShell, { Toggle, api, money, ui } from "../ApiShell";
import { rateCardPrice, type RateCard } from "@/lib/api-module/ratecard";

const PRICE_ON_REQUEST = "";

const bandLabel = (b: [number, number], unit: string) => `${b[0]} - ${b[1]}${unit}`;

/** Excel layout (download template / upload): one sheet per region, IR bands down, LOI bands across. */
async function exportTemplate(card: RateCard) {
  const mod: any = await import("xlsx-js-style");
  const XLSX: any = mod.default ?? mod;
  const wb = XLSX.utils.book_new();
  for (const region of card.regions) {
    const rows: (string | number)[][] = [["IR \\ LOI", ...card.loiBands.map((b) => bandLabel(b, " min"))]];
    card.irBands.forEach((b, i) => rows.push([bandLabel(b, "%"), ...(card.grids[region]?.[i] ?? [])]));
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), region.replace(/[\\/?*[\]:]/g, "-").slice(0, 31));
  }
  const map = Object.entries(card.countryRegion).map(([cc, r]) => [cc, r]);
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([["Country", "Region"], ...map]), "Countries");
  XLSX.writeFile(wb, "rate-card.xlsx");
}

async function importExcel(file: File, base: RateCard): Promise<RateCard> {
  const mod: any = await import("xlsx-js-style");
  const XLSX: any = mod.default ?? mod;
  const wb = XLSX.read(await file.arrayBuffer(), { type: "array" });
  const grids: Record<string, number[][]> = {};
  const regions: string[] = [];
  let countryRegion = base.countryRegion;

  for (const name of wb.SheetNames as string[]) {
    const rows: any[][] = XLSX.utils.sheet_to_json(wb.Sheets[name], { header: 1, raw: true });
    if (name.toLowerCase() === "countries") {
      countryRegion = {};
      for (const r of rows.slice(1)) {
        const cc = String(r[0] ?? "").trim().toUpperCase();
        const region = String(r[1] ?? "").trim();
        if (/^[A-Z]{2}$/.test(cc) && region) countryRegion[cc] = region;
      }
      continue;
    }
    const grid = rows
      .slice(1, 1 + base.irBands.length)
      .map((r) => r.slice(1, 1 + base.loiBands.length).map((v: unknown) => Number(String(v ?? "").replace(/[^0-9.]/g, "")) || 0));
    if (grid.length === base.irBands.length) {
      // sheet names had "/" replaced; map back to an existing region name when possible
      const region = base.regions.find((r) => r.replace(/[\\/?*[\]:]/g, "-") === name) ?? name;
      grids[region] = grid;
      regions.push(region);
    }
  }
  if (regions.length === 0) throw new Error("No region sheets found. Use Download template to see the layout.");
  return { ...base, regions, grids, countryRegion, name: file.name.replace(/\.xlsx?$/i, ""), loadedAt: new Date().toISOString().slice(0, 10) };
}

function RateCardTab() {
  const [card, setCard] = useState<RateCard | null>(null);
  const [isDefault, setIsDefault] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [check, setCheck] = useState({ countryCode: "US", ir: 30, loi: 15, b2b: false });
  const [price, setPrice] = useState<string | null>(null);

  useEffect(() => {
    api<{ value: RateCard; isDefault: boolean }>("/api/api-module/settings?key=ratecard")
      .then((j) => { setCard(j.value); setIsDefault(j.isDefault); })
      .catch((e) => setMsg(String(e.message || e)));
  }, []);

  const save = async (next: RateCard, note: string) => {
    try {
      await api("/api/api-module/settings", { method: "PUT", body: JSON.stringify({ key: "ratecard", value: next }) });
      setCard(next);
      setIsDefault(false);
      setMsg(note);
    } catch (e: any) {
      setMsg(String(e.message || e));
    }
  };

  const countries = useMemo(() => [...COUNTRIES].sort((a, b) => a.name.localeCompare(b.name)), []);

  if (!card) return <p className={ui.muted}>{msg || "Loading…"}</p>;

  return (
    <div className="space-y-5">
      <section className={ui.card}>
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 className="text-base font-semibold text-slate-900">Rate card ({card.name})</h2>
          <span className="text-xs text-slate-500">loaded {card.loadedAt}{isDefault ? " · starting copy from PanelIQ, not saved yet" : ""}</span>
          <div className="ml-auto flex gap-2">
            <button type="button" className={ui.btn} onClick={() => exportTemplate(card)}>Download template</button>
            <label className={`${ui.btn} cursor-pointer`}>
              Upload new rate card (Excel)
              <input type="file" accept=".xlsx,.xls" className="hidden" onChange={async (e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (!f) return;
                try { await save(await importExcel(f, card), `Loaded ${f.name}`); } catch (err: any) { setMsg(String(err.message || err)); }
              }} />
            </label>
          </div>
        </div>
        <p className="mb-3 text-sm text-slate-600">
          CPI by region × IR × LOI. Use it to check a client&apos;s price. With the floor on, API surveys priced below the rate
          card are flagged.
        </p>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-5">
          <label className="text-sm"><span className="mb-1 block font-medium text-slate-700">Currency</span>
            <input className={`${ui.input} w-full`} value={card.currency} onChange={(e) => setCard({ ...card, currency: e.target.value })} />
          </label>
          <label className="text-sm"><span className="mb-1 block font-medium text-slate-700">Valid until</span>
            <input type="date" className={`${ui.input} w-full`} value={card.validUntil} onChange={(e) => setCard({ ...card, validUntil: e.target.value })} />
          </label>
          <label className="text-sm"><span className="mb-1 block font-medium text-slate-700">B2B / niche premium %</span>
            <input type="number" className={`${ui.input} w-full`} value={card.b2bPremiumPct} onChange={(e) => setCard({ ...card, b2bPremiumPct: Number(e.target.value) })} />
          </label>
          <div className="flex items-end"><Toggle checked={card.enforceFloor} onChange={(v) => setCard({ ...card, enforceFloor: v })} label="Flag API surveys priced below the rate card" /></div>
          <div className="flex items-end"><button type="button" className={ui.btnPrimary} onClick={() => save(card, "Settings saved")}>Save settings</button></div>
        </div>
        {msg ? <p className="mt-2 text-sm text-slate-700">{msg}</p> : null}
      </section>

      <section className={ui.card}>
        <h2 className={ui.h2}>Price check</h2>
        <div className="flex flex-wrap items-end gap-2">
          <select className={ui.input} value={check.countryCode} onChange={(e) => setCheck({ ...check, countryCode: e.target.value })} aria-label="Country">
            {countries.map((c) => (
              <option key={c.code} value={c.code}>{c.name} ({c.code}){card.countryRegion[c.code] ? ` – ${card.countryRegion[c.code]}` : ""}</option>
            ))}
          </select>
          <label className="text-sm">IR %<input type="number" className={`${ui.input} ml-1 w-20`} value={check.ir} onChange={(e) => setCheck({ ...check, ir: Number(e.target.value) })} /></label>
          <label className="text-sm">LOI<input type="number" className={`${ui.input} ml-1 w-20`} value={check.loi} onChange={(e) => setCheck({ ...check, loi: Number(e.target.value) })} /></label>
          <Toggle checked={check.b2b} onChange={(v) => setCheck({ ...check, b2b: v })} label="B2B" />
          <button type="button" className={ui.btn} onClick={() => {
            const p = rateCardPrice(card, check);
            setPrice(p ? `${p.region}: ${money(p.cpi)}` : "Price on request (no region for this country)");
          }}>Get price</button>
          {price ? <span className="text-sm font-semibold text-slate-900">{price}</span> : null}
        </div>
      </section>

      {card.regions.map((region) => (
        <section key={region} className={ui.card}>
          <h2 className={ui.h2}>
            {region} <span className="text-xs font-normal text-slate-500">– countries: {Object.entries(card.countryRegion).filter(([, r]) => r === region).map(([c]) => c).sort().join(", ")}</span>
          </h2>
          <div className="overflow-x-auto">
            <table className={ui.table}>
              <thead className={ui.thead}>
                <tr>
                  <th className={ui.th}>IR \ LOI</th>
                  {card.loiBands.map((b) => <th key={b.join("-")} className={ui.num}>{bandLabel(b, " min")}</th>)}
                </tr>
              </thead>
              <tbody>
                {card.irBands.map((b, i) => (
                  <tr key={b.join("-")} className="border-t">
                    <td className={`${ui.td} font-medium`}>{bandLabel(b, "%")}</td>
                    {card.loiBands.map((_, j) => (
                      <td key={j} className="px-1 py-1 text-right">
                        <input
                          aria-label={`${region} IR ${bandLabel(b, "%")} LOI column ${j + 1}`}
                          className="w-20 rounded border px-2 py-1 text-right text-sm tabular-nums"
                          value={card.grids[region]?.[i]?.[j] ?? ""}
                          onChange={(e) => {
                            const grids = { ...card.grids, [region]: card.grids[region].map((row) => [...row]) };
                            grids[region][i][j] = Number(e.target.value) || 0;
                            setCard({ ...card, grids });
                          }}
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ))}

      <section className={ui.card}>
        <div className="mb-3 flex items-center">
          <h2 className="text-base font-semibold text-slate-900">Countries → region</h2>
          <button type="button" className={`${ui.btnPrimary} ml-auto`} onClick={() => save(card, "Prices and mapping saved")}>Save prices &amp; mapping</button>
        </div>
        <p className="mb-3 text-sm text-slate-600">Countries set to &quot;price on request&quot; get no automatic price.</p>
        <div className="grid grid-cols-1 gap-x-6 gap-y-1 sm:grid-cols-2 lg:grid-cols-3">
          {countries.map((c) => (
            <label key={c.code} className="flex items-center gap-2 text-sm">
              <span className="w-48 truncate">{c.name} <span className="text-xs text-slate-500">{c.code}</span></span>
              <select className="rounded border px-2 py-1 text-sm" value={card.countryRegion[c.code] ?? PRICE_ON_REQUEST} onChange={(e) => {
                const countryRegion = { ...card.countryRegion };
                if (e.target.value) countryRegion[c.code] = e.target.value; else delete countryRegion[c.code];
                setCard({ ...card, countryRegion });
              }}>
                <option value={PRICE_ON_REQUEST}>price on request</option>
                {card.regions.map((r) => <option key={r} value={r}>{r}</option>)}
              </select>
            </label>
          ))}
        </div>
      </section>
    </div>
  );
}

export default function ApiRateCardPage() {
  return <ApiShell tab="ratecard">{() => <RateCardTab />}</ApiShell>;
}
