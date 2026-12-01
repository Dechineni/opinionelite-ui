// FILE: src/app/(app)/api-module/projects/page.tsx
"use client";
export const runtime = "edge";

import React, { useCallback, useEffect, useState } from "react";
import ApiShell, { api, fmt, money, ui } from "../ApiShell";
import { useQueryParam } from "../ApiClientFilter";

type Row = {
  id: string; code: string; clientSurveyId: string; name: string; client: string; locale: string; status: string;
  cpi: number; ir: number; loi: number; needed: number; achieved: number; entrants: number; terms: number; oq: number;
  quality: number; dropRate: number; createdAt: string; b2b: boolean; isLive: boolean;
};
type Resp = { items: Row[]; total: number; page: number; pageSize: number; countries: Array<{ countryCode: string; name: string; count: number }>; allCount: number };

const STATUS_LABEL: Record<string, string> = { BID: "Bid", ACTIVE: "Live", INACTIVE: "Paused", CLOSED: "Closed", INVOICED: "Invoiced" };
const STATUS_STYLE: Record<string, string> = {
  ACTIVE: "bg-emerald-50 text-emerald-700",
  INACTIVE: "bg-amber-50 text-amber-700",
  CLOSED: "bg-slate-100 text-slate-600",
  INVOICED: "bg-indigo-50 text-indigo-700",
  BID: "bg-sky-50 text-sky-700",
};

function Projects({ clientId }: { clientId: string }) {
  const [q, setQ] = useQueryParam("q");
  const [status, setStatus] = useQueryParam("status");
  const [country, setCountry] = useQueryParam("countryCode");
  const [qInput, setQInput] = useState(q);
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Resp | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [menu, setMenu] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const effectiveStatus = status || "ACTIVE";

  const load = useCallback(() => {
    setLoading(true);
    const qs = new URLSearchParams({ page: String(page), pageSize: "50" });
    if (clientId) qs.set("clientId", clientId);
    if (q) qs.set("q", q);
    if (effectiveStatus !== "ALL") qs.set("status", effectiveStatus);
    if (country) qs.set("countryCode", country);
    api<Resp>(`/api/api-module/projects?${qs.toString()}`)
      .then((d) => { setData(d); setError(null); })
      .catch((e) => setError(String(e.message || e)))
      .finally(() => setLoading(false));
  }, [clientId, q, effectiveStatus, country, page]);

  useEffect(() => { load(); }, [load]);

  const setProjectStatus = async (ids: string[], next: string) => {
    for (const id of ids) {
      await fetch(`/projects/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: next }),
      });
    }
    setMenu(null);
    setSelected(new Set());
    load();
  };

  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;
  const allOnPage = data?.items.length ? data.items.every((r) => selected.has(r.id)) : false;

  return (
    <div className="space-y-4">
      <form
        className={`${ui.card} flex flex-wrap items-center gap-2`}
        onSubmit={(e) => { e.preventDefault(); setPage(1); setQ(qInput.trim()); }}
      >
        <input className={`${ui.input} min-w-[260px]`} placeholder="Project name, our ID or client ID" value={qInput} onChange={(e) => setQInput(e.target.value)} />
        <select className={ui.input} value={effectiveStatus} onChange={(e) => { setPage(1); setStatus(e.target.value === "ACTIVE" ? "" : e.target.value); }} aria-label="Status">
          <option value="ALL">All statuses</option>
          <option value="BID">Bid</option>
          <option value="ACTIVE">Live</option>
          <option value="INACTIVE">Paused</option>
          <option value="CLOSED">Closed</option>
          <option value="INVOICED">Invoiced</option>
        </select>
        <select className={ui.input} value={country} onChange={(e) => { setPage(1); setCountry(e.target.value); }} aria-label="Country">
          <option value="">All countries ({fmt(data?.allCount ?? 0)})</option>
          {(data?.countries ?? []).map((c) => (
            <option key={c.countryCode} value={c.countryCode}>{c.name} ({fmt(c.count)})</option>
          ))}
        </select>
        <button className={ui.btn} type="submit">Search</button>
        {selected.size > 0 ? (
          <div className="flex items-center gap-1">
            <span className="text-sm text-slate-600">{selected.size} selected:</span>
            {(["ACTIVE", "INACTIVE", "CLOSED", "INVOICED"] as const).map((s) => (
              <button key={s} type="button" className={ui.btn} onClick={() => setProjectStatus(Array.from(selected), s)}>
                {s === "ACTIVE" ? "Set Live" : STATUS_LABEL[s]}
              </button>
            ))}
          </div>
        ) : null}
        <span className="ml-auto text-sm text-slate-500">{fmt(data?.total ?? 0)} API projects</span>
      </form>

      {error ? <p className="text-sm text-red-600">{error}</p> : null}

      <div className="overflow-x-auto rounded-xl border bg-white shadow-sm">
        <table className={ui.table}>
          <thead className={ui.thead}>
            <tr>
              <th className={ui.th}>
                <input type="checkbox" aria-label="Select all" checked={allOnPage} onChange={(e) => {
                  const next = new Set(selected);
                  (data?.items ?? []).forEach((r) => (e.target.checked ? next.add(r.id) : next.delete(r.id)));
                  setSelected(next);
                }} />
              </th>
              <th className={ui.th}>ID</th>
              <th className={ui.th}>Project</th>
              <th className={ui.th}>Client</th>
              <th className={ui.th}>Country</th>
              <th className={ui.th}>Status</th>
              <th className={ui.num}>CPI</th>
              <th className={ui.num}>IR</th>
              <th className={ui.num}>LOI</th>
              <th className={ui.num}>Needed / achieved</th>
              <th className={ui.num}>Entrants</th>
              <th className={ui.num}>Terms</th>
              <th className={ui.num}>OQ</th>
              <th className={ui.num}>Quality terms</th>
              <th className={ui.num}>Drop rate</th>
              <th className={ui.th}>Created</th>
              <th className={ui.th}></th>
            </tr>
          </thead>
          <tbody>
            {loading && !data ? (
              <tr><td colSpan={17} className="px-3 py-6 text-center text-slate-500">Loading…</td></tr>
            ) : (data?.items ?? []).length === 0 ? (
              <tr><td colSpan={17} className="px-3 py-6 text-center text-slate-500">No API projects match.</td></tr>
            ) : (
              data!.items.map((r) => (
                <tr key={r.id} className="border-t">
                  <td className={ui.td}>
                    <input type="checkbox" aria-label={`Select ${r.code}`} checked={selected.has(r.id)} onChange={(e) => {
                      const next = new Set(selected);
                      if (e.target.checked) next.add(r.id); else next.delete(r.id);
                      setSelected(next);
                    }} />
                  </td>
                  <td className={`${ui.td} font-mono`}>{r.code}</td>
                  <td className={ui.td}>
                    <div className="font-semibold">
                      {r.clientSurveyId}
                      {r.b2b ? <span className="ml-2 rounded bg-indigo-100 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700">B2B</span> : null}
                      {!r.isLive ? <span className="ml-2 rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">closed by client</span> : null}
                    </div>
                    <div className="text-xs text-slate-500">client ID {r.clientSurveyId}</div>
                  </td>
                  <td className={ui.td}>{r.client}</td>
                  <td className={ui.td}>{r.locale}</td>
                  <td className={ui.td}>
                    <span className={`rounded px-2 py-0.5 text-xs font-semibold ${STATUS_STYLE[r.status] || ""}`}>{STATUS_LABEL[r.status] || r.status}</span>
                  </td>
                  <td className={ui.num}>{money(r.cpi)}</td>
                  <td className={ui.num}>{r.ir}%</td>
                  <td className={ui.num}>{r.loi}</td>
                  <td className={ui.num}>{fmt(r.needed)} / <b>{fmt(r.achieved)}</b></td>
                  <td className={ui.num}>{fmt(r.entrants)}</td>
                  <td className={ui.num}>{fmt(r.terms)}</td>
                  <td className={ui.num}>{fmt(r.oq)}</td>
                  <td className={ui.num}>{fmt(r.quality)}</td>
                  <td className={ui.num}>{r.dropRate}%</td>
                  <td className={ui.td}>{String(r.createdAt).slice(0, 10)}</td>
                  <td className={`${ui.td} relative`}>
                    <button type="button" aria-label={`Actions for ${r.code}`} className="rounded px-2 py-1 hover:bg-slate-100" onClick={() => setMenu(menu === r.id ? null : r.id)}>⋯</button>
                    {menu === r.id ? (
                      <div className="absolute right-2 z-20 mt-1 w-44 rounded-lg border bg-white py-1 text-sm shadow-lg">
                        <a className="block px-3 py-2 hover:bg-slate-50" href={`/projects/projectdetail?id=${encodeURIComponent(r.id)}`}>Open</a>
                        <button type="button" className="block w-full px-3 py-2 text-left hover:bg-slate-50" onClick={() => setProjectStatus([r.id], "ACTIVE")}>Set Live</button>
                        <button type="button" className="block w-full px-3 py-2 text-left hover:bg-slate-50" onClick={() => setProjectStatus([r.id], "INACTIVE")}>Paused</button>
                        <button type="button" className="block w-full px-3 py-2 text-left hover:bg-slate-50" onClick={() => setProjectStatus([r.id], "CLOSED")}>Closed</button>
                        <button type="button" className="block w-full px-3 py-2 text-left hover:bg-slate-50" onClick={() => setProjectStatus([r.id], "INVOICED")}>Invoiced</button>
                      </div>
                    ) : null}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {pages > 1 ? (
        <div className="flex items-center justify-end gap-2 text-sm">
          <button className={ui.btn} disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
          <span>Page {page} of {pages}</span>
          <button className={ui.btn} disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</button>
        </div>
      ) : null}
    </div>
  );
}

export default function ApiProjectsPage() {
  return <ApiShell tab="projects">{({ clientId }) => <Projects clientId={clientId} />}</ApiShell>;
}
