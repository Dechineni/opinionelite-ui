// FILE: src/app/(app)/api-module/reports/page.tsx
"use client";
export const runtime = "edge";

import React, { useEffect, useMemo, useState } from "react";
import ApiShell, { api, fmt, ui } from "../ApiShell";

type ReportKey = "client" | "vendorRecon" | "vendorInvoice";
type Col = { key: string; label: string; num?: boolean; money?: boolean };

const REPORTS: Record<ReportKey, { label: string; summaryTitle: string; summary: Col[]; detail: Col[] }> = {
  client: {
    label: "Client invoicing report",
    summaryTitle: "Client invoicing – summary",
    summary: [
      { key: "client", label: "Client" },
      { key: "projects", label: "Projects", num: true },
      { key: "billable", label: "Billable completes", num: true },
      { key: "approved", label: "Approved", num: true },
      { key: "rejected", label: "Rejected (quality)", num: true },
      { key: "pending", label: "Pending recon", num: true },
      { key: "amount", label: "Amount ($)", money: true },
    ],
    detail: [
      { key: "client", label: "Client" },
      { key: "projectId", label: "Project ID" },
      { key: "clientProjectId", label: "Client project ID" },
      { key: "project", label: "Project" },
      { key: "country", label: "Country" },
      { key: "firstComplete", label: "First complete" },
      { key: "lastComplete", label: "Last complete" },
      { key: "cpi", label: "CPI ($)", money: true },
      { key: "billable", label: "Billable completes", num: true },
      { key: "approved", label: "Approved", num: true },
      { key: "rejected", label: "Rejected", num: true },
      { key: "pending", label: "Pending", num: true },
      { key: "amount", label: "Amount ($)", money: true },
    ],
  },
  vendorRecon: {
    label: "Vendor reconciliation report",
    summaryTitle: "Vendor reconciliation – summary",
    summary: [
      { key: "vendor", label: "Vendor" },
      { key: "sent", label: "Completes sent", num: true },
      { key: "approved", label: "Approved", num: true },
      { key: "rejected", label: "Rejected", num: true },
      { key: "pending", label: "Pending", num: true },
      { key: "approvalPct", label: "Approval %", num: true },
    ],
    detail: [
      { key: "completeDate", label: "Complete date" },
      { key: "vendor", label: "Vendor" },
      { key: "vendorRespondentId", label: "Vendor respondent ID" },
      { key: "ourId", label: "Our ID" },
      { key: "projectId", label: "Project ID" },
      { key: "clientProjectId", label: "Client project ID" },
      { key: "client", label: "Client" },
      { key: "country", label: "Country" },
      { key: "result", label: "Result" },
    ],
  },
  vendorInvoice: {
    label: "Vendor invoicing report",
    summaryTitle: "Vendor invoicing – summary",
    summary: [
      { key: "vendor", label: "Vendor" },
      { key: "billable", label: "Billable completes", num: true },
      { key: "countries", label: "Countries", num: true },
      { key: "amount", label: "Amount ($)", money: true },
      { key: "avgCpi", label: "Avg CPI ($)", money: true },
      { key: "noRate", label: "Completes with no rate", num: true },
    ],
    detail: [
      { key: "vendor", label: "Vendor" },
      { key: "country", label: "Country" },
      { key: "projectId", label: "Project ID" },
      { key: "project", label: "Project" },
      { key: "billable", label: "Billable completes", num: true },
      { key: "avgVendorCpi", label: "Avg vendor CPI ($)", money: true },
      { key: "amount", label: "Amount ($)", money: true },
    ],
  },
};

type Range = "month" | "today" | "week" | "quarter" | "year" | "custom";

function rangeDates(range: Range, from: string, to: string): [string, string] {
  const d = new Date();
  const iso = (x: Date) => x.toISOString().slice(0, 10);
  const today = iso(d);
  const y = d.getUTCFullYear();
  const m = d.getUTCMonth();
  switch (range) {
    case "today": return [today, today];
    case "week": {
      const day = (d.getUTCDay() + 6) % 7; // Monday start
      return [iso(new Date(Date.UTC(y, m, d.getUTCDate() - day))), today];
    }
    case "quarter": return [iso(new Date(Date.UTC(y, m - (m % 3), 1))), today];
    case "year": return [`${y}-01-01`, today];
    case "custom": return [from, to];
    default: return [iso(new Date(Date.UTC(y, m, 1))), today];
  }
}

const cell = (c: Col, v: any) => {
  if (v == null || v === "") return "";
  if (c.money) return Number(v).toFixed(2);
  if (c.key === "approvalPct") return `${v}%`;
  if (c.num) return fmt(Number(v));
  return String(v);
};

function Table({ cols, rows }: { cols: Col[]; rows: any[] }) {
  return (
    <div className="overflow-x-auto">
      <table className={ui.table}>
        <thead className={ui.thead}>
          <tr>{cols.map((c) => <th key={c.key} className={c.num || c.money ? ui.num : ui.th}>{c.label}</th>)}</tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr><td colSpan={cols.length} className="px-3 py-6 text-center text-slate-500">No completes in this period.</td></tr>
          ) : (
            rows.map((r, i) => (
              <tr key={i} className="border-t">
                {cols.map((c) => <td key={c.key} className={c.num || c.money ? ui.num : ui.td}>{cell(c, r[c.key])}</td>)}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

function Reports({ clientId }: { clientId: string }) {
  const [report, setReport] = useState<ReportKey>("client");
  const [vendor, setVendor] = useState("");
  const [range, setRange] = useState<Range>("month");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [vendors, setVendors] = useState<Array<{ code: string; name: string }>>([]);
  const [data, setData] = useState<{ report: ReportKey; summary: any[]; detail: any[]; truncated: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/supplier/lite", { cache: "no-store" })
      .then((r) => r.json())
      .then((j) => {
        const items = Array.isArray(j) ? j : Array.isArray(j?.items) ? j.items : [];
        setVendors(items.map((v: any) => ({ code: String(v.code), name: String(v.name) })).filter((v: any) => v.code));
      })
      .catch(() => undefined);
  }, []);

  const run = async () => {
    const [f, t] = rangeDates(range, from, to);
    if (!f || !t) { setError("Choose the dates"); return; }
    setBusy(true);
    setError(null);
    try {
      const qs = new URLSearchParams({ report, from: f, to: t });
      if (clientId) qs.set("clientId", clientId);
      if (vendor) qs.set("vendor", vendor);
      setData(await api(`/api/api-module/reports?${qs.toString()}`));
    } catch (e: any) {
      setError(String(e.message || e));
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => { setData(null); }, [report, clientId]);

  const def = REPORTS[data?.report ?? report];

  const download = async () => {
    if (!data) return;
    const mod: any = await import("xlsx-js-style");
    const XLSX: any = mod.default ?? mod;
    const sheet = (cols: Col[], rows: any[]) =>
      XLSX.utils.aoa_to_sheet([cols.map((c) => c.label), ...rows.map((r) => cols.map((c) => (c.num || c.money ? Number(r[c.key] ?? 0) : r[c.key] ?? "")))]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, sheet(def.summary, data.summary), "Summary");
    XLSX.utils.book_append_sheet(wb, sheet(def.detail, data.detail), "Detail");
    const [f, t] = rangeDates(range, from, to);
    XLSX.writeFile(wb, `${def.label.replace(/\s+/g, "-").toLowerCase()}-${f}-to-${t}.xlsx`);
  };

  const totalsNote = useMemo(() => (data?.truncated ? "Showing the first 50,000 completes – narrow the dates." : ""), [data]);

  return (
    <div className="space-y-5">
      <section className={`${ui.card} flex flex-wrap items-end gap-3`}>
        <label className="text-sm"><span className="mb-1 block font-medium text-slate-700">Report</span>
          <select className={ui.input} value={report} onChange={(e) => setReport(e.target.value as ReportKey)}>
            {(Object.keys(REPORTS) as ReportKey[]).map((k) => <option key={k} value={k}>{REPORTS[k].label}</option>)}
          </select>
        </label>
        <label className="text-sm"><span className="mb-1 block font-medium text-slate-700">Vendor</span>
          <select className={ui.input} value={vendor} onChange={(e) => setVendor(e.target.value)}>
            <option value="">All vendors</option>
            {vendors.map((v) => <option key={v.code} value={v.code}>{v.name}</option>)}
          </select>
        </label>
        <label className="text-sm"><span className="mb-1 block font-medium text-slate-700">Time</span>
          <select className={ui.input} value={range} onChange={(e) => setRange(e.target.value as Range)}>
            <option value="month">This month</option>
            <option value="today">Today</option>
            <option value="week">This week</option>
            <option value="quarter">This quarter</option>
            <option value="year">This year</option>
            <option value="custom">Custom dates</option>
          </select>
        </label>
        {range === "custom" ? (
          <>
            <label className="text-sm"><span className="mb-1 block font-medium text-slate-700">From (complete date)</span>
              <input type="date" className={ui.input} value={from} onChange={(e) => setFrom(e.target.value)} />
            </label>
            <label className="text-sm"><span className="mb-1 block font-medium text-slate-700">To</span>
              <input type="date" className={ui.input} value={to} onChange={(e) => setTo(e.target.value)} />
            </label>
          </>
        ) : null}
        <button type="button" className={ui.btnPrimary} disabled={busy} onClick={run}>{busy ? "Running…" : "Run report"}</button>
        <p className="w-full text-xs text-slate-500">API surveys only, by the date each complete came back (UTC). The client filter at the top applies.</p>
      </section>

      {error ? <p className="text-sm text-red-600">{error}</p> : null}

      {data ? (
        <>
          <section className={ui.card}>
            <div className="mb-3 flex items-center">
              <h2 className="text-base font-semibold text-slate-900">{def.summaryTitle}</h2>
              <button type="button" className={`${ui.btn} ml-auto`} onClick={download}>Download Excel (summary + detail)</button>
            </div>
            {totalsNote ? <p className="mb-2 text-sm text-amber-700">{totalsNote}</p> : null}
            <Table cols={def.summary} rows={data.summary} />
          </section>
          <section className={ui.card}>
            <h2 className={ui.h2}>Detail ({fmt(data.detail.length)} rows)</h2>
            <Table cols={def.detail} rows={data.detail} />
          </section>
        </>
      ) : null}
    </div>
  );
}

export default function ApiReportsPage() {
  return <ApiShell tab="reports">{({ clientId }) => <Reports clientId={clientId} />}</ApiShell>;
}
