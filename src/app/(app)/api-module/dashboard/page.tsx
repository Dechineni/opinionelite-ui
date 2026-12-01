// FILE: src/app/(app)/api-module/dashboard/page.tsx
"use client";
export const runtime = "edge";

import React, { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { COUNTRIES } from "@/data/countries";
import ApiClientFilter, {
  useApiClients,
  useSelectedClientId,
} from "../ApiClientFilter";

type CountryRow = {
  countryCode: string;
  liveSurveys: number;
  b2b: number;
  routable: number;
  completesNeeded: number;
  maxCpi: number;
  avgCpi: number;
  lastSyncAt: string | null;
  lastSyncStatus: string | null;
  lastSyncError: string | null;
};

type DashboardResp = {
  countries: CountryRow[];
  totals: { liveSurveys: number; b2b: number; routable: number; completesNeeded: number };
  liveCountries: number;
  minRouterCpi: number;
};

const COUNTRY_NAME = new Map(COUNTRIES.map((c) => [c.code.toUpperCase(), c.name]));
const countryName = (cc: string) => COUNTRY_NAME.get(cc) || cc;
const money = (n: number) => `$${n.toFixed(2)}`;

function Stat({ label, value, hint }: { label: string; value: React.ReactNode; hint?: string }) {
  return (
    <div className="rounded-xl border bg-white p-4 shadow-sm">
      <div className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</div>
      <div className="mt-1 text-2xl font-semibold text-slate-900">{value}</div>
      {hint ? <div className="mt-1 text-xs text-slate-500">{hint}</div> : null}
    </div>
  );
}

function ApiDashboardInner() {
  const { clients, loading: clientsLoading, error: clientsError } = useApiClients();
  const [clientId, setClientId] = useSelectedClientId();

  const [data, setData] = useState<DashboardResp | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [syncLog, setSyncLog] = useState<string[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const r = await fetch(
        `/api/api-module/dashboard${clientId ? `?clientId=${encodeURIComponent(clientId)}` : ""}`,
        { cache: "no-store" }
      );
      const j = await r.json();
      if (!r.ok) throw new Error(j?.detail || j?.error || `HTTP ${r.status}`);
      setData(j);
    } catch (e: any) {
      setError(String(e?.message || e));
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [clientId]);

  useEffect(() => {
    load();
  }, [load]);

  const jobs = useMemo(() => {
    const list = clientId ? clients.filter((c) => c.id === clientId) : clients;
    return list.flatMap((c) =>
      c.countries.map((cc) => ({ clientId: c.id, clientName: c.name, countryCode: cc }))
    );
  }, [clients, clientId]);

  // Pull the latest surveys from the client API now (the scheduled job does
  // the same thing automatically).
  const syncNow = async () => {
    if (syncing || jobs.length === 0) return;
    setSyncing(true);
    setSyncLog([]);
    const log = (line: string) => setSyncLog((prev) => [...prev, line]);

    for (const job of jobs) {
      let runId: string | null = null;
      let created = 0;
      let updated = 0;
      let closed = 0;
      let seen = 0;
      try {
        for (let i = 0; i < 50; i++) {
          const r: Response = await fetch("/api/api-module/sync", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ clientId: job.clientId, countryCode: job.countryCode, runId }),
          });
          const j: any = await r.json().catch(() => ({}));
          if (j?.error) throw new Error(j.detail || j.error);
          runId = j.runId;
          created += j.created || 0;
          updated += j.updated || 0;
          closed += j.closed || 0;
          seen = j.surveysSeen || seen;
          if (j.done) break;
        }
        log(
          `${job.clientName} · ${job.countryCode}: ${seen} live surveys — ${created} new, ${updated} updated, ${closed} closed`
        );
      } catch (e: any) {
        log(`${job.clientName} · ${job.countryCode}: failed — ${String(e?.message || e)}`);
      }
    }

    setSyncing(false);
    load();
  };

  const countries = data?.countries ?? [];

  return (
    <div className="p-6">
      <h1 className="mb-4 text-xl font-semibold text-slate-900">API Dashboard</h1>

      <ApiClientFilter
        clients={clients}
        loading={clientsLoading}
        value={clientId}
        onChange={setClientId}
        right={
          <button
            type="button"
            onClick={syncNow}
            disabled={syncing || jobs.length === 0}
            className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
            title="Fetch the latest surveys from the client API and launch new ones"
          >
            {syncing ? "Syncing…" : "Sync surveys now"}
          </button>
        }
      />

      {clientsError ? (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {clientsError}
        </div>
      ) : null}

      {syncLog.length > 0 ? (
        <div className="mb-5 rounded-xl border bg-white p-4 text-sm shadow-sm">
          <div className="mb-2 font-semibold text-slate-700">Sync results</div>
          <ul className="space-y-1 text-slate-700">
            {syncLog.map((l, i) => (
              <li key={i}>{l}</li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="mb-5 grid grid-cols-2 gap-4 md:grid-cols-4">
        <Stat label="Countries live" value={data?.liveCountries ?? "—"} />
        <Stat label="Live surveys" value={data?.totals.liveSurveys ?? "—"} />
        <Stat label="B2B surveys" value={data?.totals.b2b ?? "—"} />
        <Stat
          label="Router eligible"
          value={data?.totals.routable ?? "—"}
          hint={`CPI ${money(data?.minRouterCpi ?? 0.5)} or more`}
        />
      </div>

      <div className="overflow-x-auto rounded-xl border bg-white shadow-sm">
        <table className="min-w-full text-sm">
          <thead className="bg-slate-800 text-left text-white">
            <tr>
              <th className="px-4 py-3">Country</th>
              <th className="px-4 py-3 text-right">Live surveys</th>
              <th className="px-4 py-3 text-right">B2B</th>
              <th className="px-4 py-3 text-right">Router eligible</th>
              <th className="px-4 py-3 text-right">Completes needed</th>
              <th className="px-4 py-3 text-right">Avg CPI</th>
              <th className="px-4 py-3 text-right">Max CPI</th>
              <th className="px-4 py-3">Last sync</th>
              <th className="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={9} className="px-4 py-6 text-center text-slate-500">
                  Loading…
                </td>
              </tr>
            ) : error ? (
              <tr>
                <td colSpan={9} className="px-4 py-6 text-center text-red-600">
                  {error}
                </td>
              </tr>
            ) : countries.length === 0 ? (
              <tr>
                <td colSpan={9} className="px-4 py-6 text-center text-slate-500">
                  No API countries set up for this client yet.
                </td>
              </tr>
            ) : (
              countries.map((r) => (
                <tr key={r.countryCode} className="border-t">
                  <td className="px-4 py-3 font-medium text-slate-900">
                    {countryName(r.countryCode)}{" "}
                    <span className="text-xs text-slate-500">({r.countryCode})</span>
                  </td>
                  <td className="px-4 py-3 text-right font-semibold">{r.liveSurveys}</td>
                  <td className="px-4 py-3 text-right">{r.b2b}</td>
                  <td className="px-4 py-3 text-right">{r.routable}</td>
                  <td className="px-4 py-3 text-right">{r.completesNeeded}</td>
                  <td className="px-4 py-3 text-right">{money(r.avgCpi)}</td>
                  <td className="px-4 py-3 text-right">{money(r.maxCpi)}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    {r.lastSyncAt ? new Date(r.lastSyncAt).toLocaleString() : "Never"}
                    {r.lastSyncStatus === "FAILED" ? (
                      <span className="ml-1 text-red-600" title={r.lastSyncError || ""}>
                        (failed)
                      </span>
                    ) : null}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <a
                      className="text-emerald-700 hover:underline"
                      href={`/api-module/projects?${new URLSearchParams({
                        ...(clientId ? { clientId } : {}),
                        countryCode: r.countryCode,
                      }).toString()}`}
                    >
                      View surveys
                    </a>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function ApiDashboardPage() {
  return (
    <Suspense fallback={null}>
      <ApiDashboardInner />
    </Suspense>
  );
}
