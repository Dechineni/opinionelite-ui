"use client";
// FILE: src/app/(app)/projects/projectdetail/ProjectActivityChart.tsx
// Status tiles + entrants/outcomes over time (hour / day / week) for Project Detail.

import React, { useEffect, useMemo, useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ACTIVITY_SERIES, bucketLabel, type ActivityUnit } from "@/lib/project-activity";

// categorical slots 1-7 in fixed order (validated: adjacent CVD ΔE ≥ 11.8, normal ≥ 20.5)
const COLORS: Record<string, string> = {
  ENTRANT: "#257de0",
  COMPLETE: "#f47230",
  TERMINATE: "#00b894",
  OVER_QUOTA: "#f2a600",
  QUALITY_TERM: "#ee7fac",
  DROP_OUT: "#008a17",
  SURVEY_CLOSE: "#6a4ce2",
};

const UNITS: { key: ActivityUnit; label: string; hint: string }[] = [
  { key: "hour", label: "Hourly", hint: "last 48 hours" },
  { key: "day", label: "Daily", hint: "last 30 days" },
  { key: "week", label: "Weekly", hint: "last 12 weeks" },
];

type Data = {
  unit: ActivityUnit;
  sampleSize: number;
  totals: Record<string, number>;
  buckets: Record<string, number | string>[];
};

const nf = new Intl.NumberFormat();

export default function ProjectActivityChart({ projectId }: { projectId: string }) {
  const [unit, setUnit] = useState<ActivityUnit>("day");
  const [view, setView] = useState<"chart" | "table">("chart");
  const [hidden, setHidden] = useState<Set<string>>(new Set(["QUALITY_TERM", "DROP_OUT", "SURVEY_CLOSE"]));
  const [data, setData] = useState<Data | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const ctl = new AbortController();
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
    setLoading(true);
    setError("");
    fetch(`/api/projects/${encodeURIComponent(projectId)}/activity?unit=${unit}&tz=${encodeURIComponent(tz)}`, {
      cache: "no-store",
      signal: ctl.signal,
    })
      .then(async (r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((j: Data) => setData(j))
      .catch((e) => {
        if (e?.name !== "AbortError") setError("Could not load activity.");
      })
      .finally(() => setLoading(false));
    return () => ctl.abort();
  }, [projectId, unit]);

  const rows = useMemo(
    () => (data?.buckets ?? []).map((b) => ({ ...b, label: bucketLabel(String(b.bucket), unit) })),
    [data, unit]
  );
  const windowTotals = useMemo(() => {
    const t: Record<string, number> = {};
    for (const s of ACTIVITY_SERIES) t[s.key] = rows.reduce((a, r) => a + Number((r as any)[s.key] || 0), 0);
    return t;
  }, [rows]);
  const empty = !loading && rows.every((r) => ACTIVITY_SERIES.every((s) => !Number((r as any)[s.key])));

  const totals = data?.totals ?? {};
  const complete = totals.COMPLETE ?? 0;
  const sample = data?.sampleSize ?? 0;
  const pct = sample > 0 ? Math.min(100, Math.round((complete / sample) * 100)) : 0;
  const entrants = totals.ENTRANT ?? 0;
  const conv = entrants > 0 ? ((complete / entrants) * 100).toFixed(1) : "0.0";

  const toggle = (k: string) =>
    setHidden((prev) => {
      const n = new Set(prev);
      if (n.has(k)) n.delete(k);
      else n.add(k);
      return n;
    });

  return (
    <section className="space-y-4">
      {/* Headline tiles */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-8">
        <div className="col-span-2 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-xs font-medium uppercase tracking-wide text-slate-500">Completes vs sample</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-3xl font-semibold tabular-nums text-slate-900">{nf.format(complete)}</span>
            <span className="text-sm text-slate-500">/ {nf.format(sample)}</span>
            <span className="ml-auto text-sm font-medium tabular-nums text-slate-700">{pct}%</span>
          </div>
          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100">
            <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${pct}%` }} />
          </div>
          <div className="mt-2 text-xs text-slate-500">Conversion {conv}% of entrants</div>
        </div>
        {[
          ["ENTRANT", "Entrants"],
          ["IN_PROGRESS", "In Progress"],
          ["TERMINATE", "Terminate"],
          ["OVER_QUOTA", "Over Quota"],
          ["QUALITY_TERM", "Quality Term"],
          ["DROP_OUT", "Drop Out"],
        ].map(([k, label]) => (
          <div key={k} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-slate-500">
              {COLORS[k] ? <span className="h-2 w-2 rounded-full" style={{ background: COLORS[k] }} /> : null}
              {label}
            </div>
            <div className="mt-1 text-2xl font-semibold tabular-nums text-slate-900">
              {loading && !data ? "–" : nf.format(totals[k] ?? 0)}
            </div>
          </div>
        ))}
      </div>

      {/* Chart card */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <h3 className="text-base font-semibold text-slate-900">Activity by status</h3>
            <p className="text-xs text-slate-500">
              Entrants by first entry time; outcomes by the time they were recorded ·{" "}
              {UNITS.find((u) => u.key === unit)?.hint}
            </p>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <div className="inline-flex rounded-lg bg-slate-100 p-1" role="tablist" aria-label="Time grouping">
              {UNITS.map((u) => (
                <button
                  key={u.key}
                  type="button"
                  role="tab"
                  aria-selected={unit === u.key}
                  onClick={() => setUnit(u.key)}
                  className={`rounded-md px-3 py-1.5 text-sm font-medium transition ${
                    unit === u.key ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {u.label}
                </button>
              ))}
            </div>
            <div className="inline-flex rounded-lg bg-slate-100 p-1" aria-label="View">
              {(["chart", "table"] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setView(v)}
                  className={`rounded-md px-3 py-1.5 text-sm font-medium capitalize transition ${
                    view === v ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {v}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Legend: click to show/hide a status (colour stays with the status) */}
        <div className="mt-4 flex flex-wrap gap-2">
          {ACTIVITY_SERIES.map((s) => {
            const off = hidden.has(s.key);
            return (
              <button
                key={s.key}
                type="button"
                onClick={() => toggle(s.key)}
                aria-pressed={!off}
                className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium transition ${
                  off ? "border-slate-200 bg-white text-slate-400" : "border-slate-300 bg-slate-50 text-slate-800"
                }`}
              >
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ background: off ? "transparent" : COLORS[s.key], boxShadow: `inset 0 0 0 2px ${COLORS[s.key]}` }}
                />
                {s.label}
                <span className="tabular-nums text-slate-500">{nf.format(windowTotals[s.key] ?? 0)}</span>
              </button>
            );
          })}
        </div>

        <div className="mt-4">
          {error ? (
            <div className="flex h-72 items-center justify-center text-sm text-red-600">{error}</div>
          ) : loading && !data ? (
            <div className="h-72 animate-pulse rounded-lg bg-slate-50" />
          ) : view === "table" ? (
            <div className="max-h-80 overflow-auto rounded-lg border border-slate-200">
              <table className="min-w-full text-sm">
                <thead className="sticky top-0 bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-3 py-2 text-left font-medium">{unit === "hour" ? "Hour" : unit === "week" ? "Week" : "Day"}</th>
                    {ACTIVITY_SERIES.map((s) => (
                      <th key={s.key} className="px-3 py-2 text-right font-medium">{s.label}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {[...rows].reverse().map((r: any) => (
                    <tr key={r.bucket} className="border-t border-slate-100">
                      <td className="whitespace-nowrap px-3 py-1.5 text-slate-700">{r.label}</td>
                      {ACTIVITY_SERIES.map((s) => (
                        <td key={s.key} className="px-3 py-1.5 text-right tabular-nums text-slate-800">
                          {nf.format(r[s.key] ?? 0)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className={`relative h-72 ${loading ? "opacity-60" : ""}`}>
              {empty ? (
                <div className="absolute inset-0 z-10 flex items-center justify-center">
                  <span className="rounded-md bg-white/90 px-3 py-1.5 text-sm text-slate-500">
                    No activity in this period
                  </span>
                </div>
              ) : null}
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={rows} margin={{ top: 8, right: 16, bottom: 0, left: -8 }}>
                  <CartesianGrid stroke="#eef0f3" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: "#64748b" }}
                    tickLine={false}
                    axisLine={{ stroke: "#e2e8f0" }}
                    minTickGap={24}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 11, fill: "#64748b" }}
                    tickLine={false}
                    axisLine={false}
                    width={44}
                  />
                  <Tooltip content={<ChartTip />} cursor={{ stroke: "#94a3b8", strokeDasharray: "3 3" }} />
                  {ACTIVITY_SERIES.filter((s) => !hidden.has(s.key)).map((s) => (
                    <Line
                      key={s.key}
                      type="monotone"
                      dataKey={s.key}
                      name={s.label}
                      stroke={COLORS[s.key]}
                      strokeWidth={2}
                      dot={false}
                      activeDot={{ r: 4, stroke: "#fff", strokeWidth: 2 }}
                      isAnimationActive={false}
                    />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

function ChartTip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-lg">
      <div className="mb-1 font-semibold text-slate-900">{label}</div>
      {payload.map((p: any) => (
        <div key={p.dataKey} className="flex items-center gap-2 py-0.5">
          <span className="h-2 w-2 rounded-full" style={{ background: p.color }} />
          <span className="text-slate-600">{p.name}</span>
          <span className="ml-auto pl-4 font-medium tabular-nums text-slate-900">{nf.format(p.value)}</span>
        </div>
      ))}
    </div>
  );
}
