// FILE: src/app/(app)/api-module/dashboard/page.tsx
"use client";
export const runtime = "edge";

import React, { useEffect, useState } from "react";
import { COUNTRIES } from "@/data/countries";
import ApiShell, { Tile, api, fmt, money, ui } from "../ApiShell";

const COUNTRY = new Map(COUNTRIES.map((c) => [c.code.toUpperCase(), c.name]));

type Dash = {
  tiles: {
    liveSurveys: number; countriesLive: number; routerEntriesToday: number; completesToday: number;
    termsToday: number; overQuotaToday: number; qualityTermsToday: number; revenueToday: number;
  };
  countries: Array<{
    countryCode: string; locale: string; liveSurveys: number; b2b: number; routable: number; completesNeeded: number;
    entrants: number; completes: number; terms: number; oq: number; quality: number; avgCpi: number; maxCpi: number;
  }>;
  routerPerformance: Array<{
    supplier: string; entries: number; inProgress: number; noMatch: number; sent: number; ageGender: number;
    ageOnly: number; closest: number; completes: number; terms: number; oq: number; quality: number; conversion: number;
  }>;
  surveys: Array<{
    projectId: string; code: string; clientSurveyId: string; client: string; locale: string; cpi: number; routed: boolean;
    ir: number; loi: number; needed: number; done: number; entrants: number; terms: number; oq: number; quality: number;
    b2b: boolean; devices: string; targeting: string;
  }>;
  minRouterCpi: number;
};

function Dashboard({ clientId }: { clientId: string }) {
  const [data, setData] = useState<Dash | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    setError(null);
    api<Dash>(`/api/api-module/dashboard${clientId ? `?clientId=${encodeURIComponent(clientId)}` : ""}`)
      .then(setData)
      .catch((e) => setError(String(e.message || e)))
      .finally(() => setLoading(false));
  }, [clientId]);

  if (loading && !data) return <p className={ui.muted}>Loading…</p>;
  if (error) return <p className="text-sm text-red-600">{error}</p>;
  if (!data) return null;
  const t = data.tiles;
  const keep = clientId ? `clientId=${encodeURIComponent(clientId)}&` : "";

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-8">
        <Tile value={fmt(t.liveSurveys)} label="Live API surveys" />
        <Tile value={fmt(t.countriesLive)} label="Countries live" />
        <Tile value={fmt(t.routerEntriesToday)} label="Router entries today" />
        <Tile value={fmt(t.completesToday)} label="Completes today" />
        <Tile value={fmt(t.termsToday)} label="Terms today" />
        <Tile value={fmt(t.overQuotaToday)} label="Over quota today" />
        <Tile value={fmt(t.qualityTermsToday)} label="Quality terms today" />
        <Tile value={money(t.revenueToday)} label="Revenue today" />
      </div>

      <section className={ui.card}>
        <h2 className={ui.h2}>Live surveys by country</h2>
        <div className="overflow-x-auto">
          <table className={ui.table}>
            <thead className={ui.thead}>
              <tr>
                <th className={ui.th}>Country</th>
                <th className={ui.th}>Languages</th>
                <th className={ui.num}>Live surveys</th>
                <th className={ui.num}>B2B</th>
                <th className={ui.num}>Routable (CPI ≥ {money(data.minRouterCpi)})</th>
                <th className={ui.num}>Completes still needed</th>
                <th className={ui.num}>Entrants</th>
                <th className={ui.num}>Completes</th>
                <th className={ui.num}>Terms</th>
                <th className={ui.num}>OQ</th>
                <th className={ui.num}>Quality terms</th>
                <th className={ui.num}>Avg CPI</th>
                <th className={ui.num}>Max CPI</th>
                <th className={ui.th}></th>
              </tr>
            </thead>
            <tbody>
              {data.countries.length === 0 ? (
                <tr><td colSpan={14} className="px-3 py-6 text-center text-slate-500">No API countries yet. Add a client connection first.</td></tr>
              ) : (
                data.countries.map((c) => (
                  <tr key={c.countryCode} className="border-t">
                    <td className={ui.td}>
                      <span className="font-semibold text-slate-900">{COUNTRY.get(c.countryCode) ?? c.countryCode}</span>{" "}
                      <span className="text-xs text-slate-500">{c.countryCode}</span>
                    </td>
                    <td className={ui.td}>{c.locale}</td>
                    <td className={`${ui.num} font-semibold`}>{fmt(c.liveSurveys)}</td>
                    <td className={ui.num}>{fmt(c.b2b)}</td>
                    <td className={ui.num}>{fmt(c.routable)}</td>
                    <td className={ui.num}>{fmt(c.completesNeeded)}</td>
                    <td className={ui.num}>{fmt(c.entrants)}</td>
                    <td className={`${ui.num} font-semibold`}>{fmt(c.completes)}</td>
                    <td className={ui.num}>{fmt(c.terms)}</td>
                    <td className={ui.num}>{fmt(c.oq)}</td>
                    <td className={ui.num}>{fmt(c.quality)}</td>
                    <td className={ui.num}>{money(c.avgCpi)}</td>
                    <td className={ui.num}>{money(c.maxCpi)}</td>
                    <td className={ui.td}>
                      <a className="text-emerald-700 hover:underline" href={`/api-module/router?${keep}locale=${c.locale}`}>Router links</a>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className={ui.card}>
        <h2 className={ui.h2}>Router performance by supplier</h2>
        <p className="mb-2 text-xs text-slate-500">Today. Fallbacks: a survey where only age &amp; gender (or only age) matched, or the closest match.</p>
        <div className="overflow-x-auto">
          <table className={ui.table}>
            <thead className={ui.thead}>
              <tr>
                <th className={ui.th}>Supplier</th>
                <th className={ui.num}>Entries today</th>
                <th className={ui.num}>In progress</th>
                <th className={ui.num}>No matching survey</th>
                <th className={ui.num}>Sent to a survey</th>
                <th className={ui.num}>Age &amp; gender fallback</th>
                <th className={ui.num}>Age-only fallback</th>
                <th className={ui.num}>Closest match</th>
                <th className={ui.num}>Completes</th>
                <th className={ui.num}>Terms</th>
                <th className={ui.num}>OQ</th>
                <th className={ui.num}>Quality</th>
                <th className={ui.num}>Conversion</th>
              </tr>
            </thead>
            <tbody>
              {data.routerPerformance.length === 0 ? (
                <tr><td colSpan={13} className="px-3 py-6 text-center text-slate-500">No router traffic today.</td></tr>
              ) : (
                data.routerPerformance.map((r) => (
                  <tr key={r.supplier} className="border-t">
                    <td className={`${ui.td} font-semibold`}>{r.supplier}</td>
                    <td className={ui.num}>{fmt(r.entries)}</td>
                    <td className={ui.num}>{fmt(r.inProgress)}</td>
                    <td className={ui.num}>{fmt(r.noMatch)}</td>
                    <td className={ui.num}>{fmt(r.sent)}</td>
                    <td className={ui.num}>{fmt(r.ageGender)}</td>
                    <td className={ui.num}>{fmt(r.ageOnly)}</td>
                    <td className={ui.num}>{fmt(r.closest)}</td>
                    <td className={`${ui.num} font-semibold`}>{fmt(r.completes)}</td>
                    <td className={ui.num}>{fmt(r.terms)}</td>
                    <td className={ui.num}>{fmt(r.oq)}</td>
                    <td className={ui.num}>{fmt(r.quality)}</td>
                    <td className={ui.num}>{r.conversion}%</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className={ui.card}>
        <h2 className={ui.h2}>Live API surveys</h2>
        <div className="overflow-x-auto">
          <table className={ui.table}>
            <thead className={ui.thead}>
              <tr>
                <th className={ui.th}>ID</th>
                <th className={ui.th}>Survey</th>
                <th className={ui.th}>Client</th>
                <th className={ui.th}>Country</th>
                <th className={ui.num}>CPI</th>
                <th className={ui.num}>IR</th>
                <th className={ui.num}>LOI</th>
                <th className={ui.num}>Needed / done</th>
                <th className={ui.num}>Entrants</th>
                <th className={ui.num}>Terms</th>
                <th className={ui.num}>OQ</th>
                <th className={ui.num}>Quality terms</th>
                <th className={ui.th}>Devices</th>
                <th className={ui.th}>Targeting (pre-screener)</th>
              </tr>
            </thead>
            <tbody>
              {data.surveys.length === 0 ? (
                <tr><td colSpan={14} className="px-3 py-6 text-center text-slate-500">No live API surveys.</td></tr>
              ) : (
                data.surveys.map((s) => (
                  <tr key={s.projectId} className="border-t align-top">
                    <td className={ui.td}>
                      <a className="font-mono text-emerald-700 hover:underline" href={`/projects/projectdetail?id=${encodeURIComponent(s.projectId)}`}>{s.code}</a>
                    </td>
                    <td className={ui.td}>
                      <div className="font-semibold">
                        {s.clientSurveyId}
                        {!s.routed ? <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">not routed</span> : null}
                        {s.b2b ? <span className="ml-2 rounded bg-indigo-100 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700">B2B</span> : null}
                      </div>
                      <div className="text-xs text-slate-500">client ID {s.clientSurveyId}</div>
                    </td>
                    <td className={ui.td}>{s.client}</td>
                    <td className={ui.td}>{s.locale}</td>
                    <td className={ui.num}>{money(s.cpi)}</td>
                    <td className={ui.num}>{s.ir}%</td>
                    <td className={ui.num}>{s.loi}</td>
                    <td className={ui.num}>{fmt(s.needed)} / <b>{fmt(s.done)}</b></td>
                    <td className={ui.num}>{fmt(s.entrants)}</td>
                    <td className={ui.num}>{fmt(s.terms)}</td>
                    <td className={ui.num}>{fmt(s.oq)}</td>
                    <td className={ui.num}>{fmt(s.quality)}</td>
                    <td className={ui.td}>{s.devices}</td>
                    <td className="max-w-[420px] px-3 py-2 text-xs text-slate-600">{s.targeting || "None"}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

export default function ApiDashboardPage() {
  return <ApiShell tab="dashboard">{({ clientId }) => <Dashboard clientId={clientId} />}</ApiShell>;
}
