"use client";
// FILE: src/app/(app)/projects/projectdetail/CintPanel.tsx
// Buy sample from Cint for this project: feasibility, draft target group, launch, close.
import React, { useEffect, useMemo, useState } from "react";

type Group = {
  id: string;
  name: string;
  locale: string;
  countryCode: string | null;
  completesGoal: number;
  cpi: number;
  currency: string;
  loi: number;
  ir: number;
  endAt: string;
  status: "DRAFT" | "LAUNCHING" | "LIVE" | "PAUSED" | "COMPLETED" | "FAILED";
  lastError?: string | null;
  test?: boolean;
  criteria?: string[];
  criteriaSkipped?: { name: string; why: string }[];
  updatedAt: string;
};
type Resp = {
  state: { cintProjectId: string | null; groups: Group[] };
  missing: { api: string[]; s2s: string[] };
  currency: string;
  defaults: { name: string; countries: string[]; languageCode: string; loi: number; ir: number; completesGoal: number; cpi: number | null; endAt: string };
  liveUrl: string | null;
};
type Locale = { code: string; name: string; country: string | null };

const STATUS_STYLE: Record<Group["status"], string> = {
  DRAFT: "bg-slate-100 text-slate-700",
  LAUNCHING: "bg-amber-100 text-amber-800",
  LIVE: "bg-emerald-100 text-emerald-800",
  PAUSED: "bg-amber-100 text-amber-800",
  COMPLETED: "bg-slate-200 text-slate-700",
  FAILED: "bg-rose-100 text-rose-800",
};

async function call(url: string, init?: RequestInit) {
  const r = await fetch(url, { cache: "no-store", ...init, headers: { "Content-Type": "application/json", ...(init?.headers || {}) } });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j?.ok === false || (j?.error && !j?.state)) throw new Error(j?.error || `HTTP ${r.status}`);
  return j;
}

export default function CintPanel({ projectId }: { projectId: string }) {
  const url = `/api/projects/${encodeURIComponent(projectId)}/cint`;
  const [data, setData] = useState<Resp | null>(null);
  const [locales, setLocales] = useState<Locale[]>([]);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [feas, setFeas] = useState<any>(null);
  const [f, setF] = useState({ locale: "", countryCode: "", completesGoal: "", cpi: "", loi: "", ir: "", endAt: "" });
  const [testSupplier, setTestSupplier] = useState(true);

  const load = async () => {
    try {
      const j: Resp = await call(url);
      setData(j);
      setF((x) =>
        x.completesGoal
          ? x
          : {
              ...x,
              countryCode: j.defaults.countries[0] || "",
              completesGoal: String(j.defaults.completesGoal || ""),
              cpi: j.defaults.cpi != null ? String(j.defaults.cpi) : "",
              loi: String(j.defaults.loi || ""),
              ir: String(j.defaults.ir || ""),
              endAt: j.defaults.endAt ? String(j.defaults.endAt).slice(0, 10) : "",
            }
      );
    } catch {
      /* panel stays hidden */
    }
  };
  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId]);

  const loadLocales = async () => {
    if (locales.length) return;
    try {
      const j = await call("/api/cint/settings", { method: "POST", body: JSON.stringify({ action: "locales" }) });
      setLocales(Array.isArray(j.locales) ? j.locales : []);
    } catch (e: any) {
      setMsg({ ok: false, text: `Could not load Cint locales: ${e?.message || e}` });
    }
  };

  const countryLocales = useMemo(() => {
    const cc = f.countryCode.toUpperCase();
    const inCountry = locales.filter((l) => (l.country || "").toUpperCase() === cc || l.code.toUpperCase().endsWith(`_${cc}`));
    return inCountry.length ? inCountry : locales;
  }, [locales, f.countryCode]);

  useEffect(() => {
    if (!f.locale && countryLocales.length) {
      // prefer the project's language, then English
      const lang = (data?.defaults.languageCode || "").toLowerCase();
      const pick = countryLocales.find((l) => l.code.toLowerCase().startsWith(lang)) || countryLocales.find((l) => l.code.toLowerCase().startsWith("eng")) || countryLocales[0];
      setF((x) => ({ ...x, locale: pick.code }));
    }
  }, [countryLocales, f.locale, data]);

  const act = async (label: string, body: any, ok: (j: any) => string) => {
    setBusy(label);
    setMsg(null);
    try {
      const j = await call(url, { method: "POST", body: JSON.stringify(body) });
      setMsg({ ok: true, text: ok(j) });
      if (j.state) setData((d) => (d ? { ...d, state: j.state } : d));
      return j;
    } catch (e: any) {
      setMsg({ ok: false, text: e?.message || "Something went wrong." });
      await load();
      return null;
    } finally {
      setBusy(null);
    }
  };

  if (!data) return null;
  const groups = data.state.groups;
  // feasibility works with just the sign-in; creating needs everything
  const notReady = data.missing.api.some((m) => !/project manager|supplier/i.test(m));
  const cantCreate = data.missing.api.length > 0;
  const formBody = { ...f, completesGoal: Number(f.completesGoal), loi: Number(f.loi), ir: Number(f.ir), endAt: f.endAt ? `${f.endAt}T23:00:00.000Z` : null };

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-center justify-between">
        <div className="font-semibold text-slate-900">Cint (buy sample)</div>
        <button
          type="button"
          onClick={() => {
            setOpen((o) => !o);
            loadLocales();
          }}
          className="rounded-md border border-slate-300 px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
        >
          {open ? "Hide" : groups.length ? `Target groups (${groups.length})` : "Set up Cint"}
        </button>
      </div>

      {open && (
        <div className="mt-3 space-y-4 text-sm">
          {notReady && (
            <div className="rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-800">
              Finish the Cint settings first (API → Cint): {data.missing.api.join(", ")}
            </div>
          )}
          {cantCreate && !notReady && (
            <div className="rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-800">
              Feasibility works now. To create target groups, add in API → Cint: {data.missing.api.join(", ")}
            </div>
          )}
          {data.missing.s2s.length > 0 && !notReady && (
            <div className="rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-800">
              No SHA-1 hash key yet: respondents go back to Cint unsigned. Add it in API → Cint.
            </div>
          )}

          {groups.length > 0 && (
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left text-slate-500">
                  <th className="py-1">Target group</th>
                  <th className="py-1">Locale</th>
                  <th className="py-1">Completes</th>
                  <th className="py-1">CPI</th>
                  <th className="py-1">Status</th>
                  <th className="py-1" />
                </tr>
              </thead>
              <tbody>
                {groups.map((g) => (
                  <tr key={g.id} className="border-t border-slate-100 align-top">
                    <td className="py-2">
                      <div className="font-medium text-slate-800">
                        {g.name}
                        {g.test && <span className="ml-2 rounded bg-violet-100 px-1.5 py-0.5 text-[10px] font-semibold text-violet-800">TEST (980)</span>}
                      </div>
                      <div className="font-mono text-[11px] text-slate-400">{g.id}</div>
                      {g.lastError && <div className="mt-1 text-rose-700">{g.lastError}</div>}
                      {g.criteria && (
                        <div className="mt-1 text-[11px] text-slate-500">
                          Sent to Cint: {g.criteria.length ? g.criteria.join(", ") : "age 18-99 only"}
                        </div>
                      )}
                      {g.criteriaSkipped && g.criteriaSkipped.filter((x) => !/no restriction|no list set/.test(x.why)).length > 0 && (
                        <div className="text-[11px] text-amber-700" title={g.criteriaSkipped.map((x) => `${x.name}: ${x.why}`).join("\n")}>
                          Our pre-screener only: {g.criteriaSkipped.filter((x) => !/no restriction|no list set/.test(x.why)).map((x) => x.name).join(", ")}
                        </div>
                      )}
                    </td>
                    <td className="py-2">{g.locale}</td>
                    <td className="py-2">{g.completesGoal}</td>
                    <td className="py-2">
                      {g.cpi.toFixed(2)} {g.currency}
                    </td>
                    <td className="py-2">
                      <span className={`rounded px-2 py-0.5 text-[11px] font-medium ${STATUS_STYLE[g.status]}`}>{g.status}</span>
                    </td>
                    <td className="space-x-1 py-2 text-right whitespace-nowrap">
                      {(g.status === "DRAFT" || g.status === "FAILED") && (
                        <button
                          disabled={!!busy}
                          onClick={() => {
                            if (
                              window.confirm(
                                g.test
                                  ? `Launch test target group "${g.name}"? Only Cint's test supplier (980) sends respondents.`
                                  : `Launch "${g.name}" on Cint? Cint starts sending real respondents (paid at ${g.cpi.toFixed(2)} ${g.currency} per complete).`
                              )
                            )
                              act("launch", { action: "launch", groupId: g.id }, (j) =>
                                j.group?.status === "LIVE" ? "Launched: live on Cint." : "Launch started on Cint. Click Refresh in a minute."
                              );
                          }}
                          className="rounded bg-teal-600 px-2 py-1 font-medium text-white hover:bg-teal-700 disabled:opacity-40"
                        >
                          Launch
                        </button>
                      )}
                      {(g.status === "LAUNCHING" || g.status === "LIVE" || g.status === "PAUSED") && (
                        <button
                          disabled={!!busy}
                          onClick={() => act("refresh", { action: "refresh", groupId: g.id }, (j) => `Status: ${j.group?.status}`)}
                          className="rounded border border-slate-300 px-2 py-1 text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                        >
                          Refresh
                        </button>
                      )}
                      {g.status === "LIVE" && (
                        <button
                          disabled={!!busy}
                          onClick={() => act("pause", { action: "pause", groupId: g.id }, () => "Paused on Cint.")}
                          className="rounded border border-amber-300 px-2 py-1 text-amber-800 hover:bg-amber-50 disabled:opacity-40"
                        >
                          Pause
                        </button>
                      )}
                      {g.status === "PAUSED" && (
                        <button
                          disabled={!!busy}
                          onClick={() => act("resume", { action: "resume", groupId: g.id }, () => "Resumed on Cint.")}
                          className="rounded border border-emerald-300 px-2 py-1 text-emerald-800 hover:bg-emerald-50 disabled:opacity-40"
                        >
                          Resume
                        </button>
                      )}
                      {(g.status === "LIVE" || g.status === "PAUSED") && (
                        <button
                          disabled={!!busy}
                          onClick={() => {
                            if (window.confirm(`Close "${g.name}" on Cint? Cint stops sending respondents.`))
                              act("close", { action: "close", groupId: g.id }, () => "Closed on Cint.");
                          }}
                          className="rounded border border-rose-300 px-2 py-1 text-rose-700 hover:bg-rose-50 disabled:opacity-40"
                        >
                          Close
                        </button>
                      )}
                      {(g.status === "FAILED" || g.status === "COMPLETED" || g.status === "DRAFT") && (
                        <button
                          disabled={!!busy}
                          title="Remove from this list (nothing changes on Cint)"
                          onClick={() => act("remove", { action: "remove", groupId: g.id }, () => "Removed from the list.")}
                          className="rounded border border-slate-200 px-2 py-1 text-slate-500 hover:bg-slate-50 disabled:opacity-40"
                        >
                          Remove
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {!notReady && (
            <div className="rounded-lg border border-slate-200 p-3">
              <div className="mb-2 font-medium text-slate-800">New target group</div>
              <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
                <label className="block text-xs">
                  <span className="text-slate-500">Country</span>
                  <select
                    className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5"
                    value={f.countryCode}
                    onChange={(e) => setF((x) => ({ ...x, countryCode: e.target.value, locale: "" }))}
                  >
                    {data.defaults.countries.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="col-span-1 block text-xs md:col-span-3">
                  <span className="text-slate-500">Cint locale</span>
                  <select className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5" value={f.locale} onChange={(e) => setF((x) => ({ ...x, locale: e.target.value }))}>
                    {!locales.length && <option value="">Loading…</option>}
                    {countryLocales.map((l) => (
                      <option key={l.code} value={l.code}>
                        {l.name} ({l.code})
                      </option>
                    ))}
                  </select>
                </label>
                {(
                  [
                    ["completesGoal", "Completes"],
                    ["loi", "LOI (min)"],
                    ["ir", "IR (%)"],
                  ] as const
                ).map(([k, label]) => (
                  <label key={k} className="block text-xs">
                    <span className="text-slate-500">{label}</span>
                    <input
                      type="number"
                      step="any"
                      min="0"
                      className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5"
                      value={f[k]}
                      onChange={(e) => setF((x) => ({ ...x, [k]: e.target.value }))}
                    />
                  </label>
                ))}
                <div className="block text-xs">
                  <span className="text-slate-500">CPI ({data.currency})</span>
                  <div
                    className="mt-1 w-full rounded border border-slate-200 bg-slate-50 px-2 py-1.5 text-slate-700"
                    title="Cint is paid the project's Supplier CPI (Project Detail). Change it there."
                  >
                    {data.defaults.cpi != null ? `${data.defaults.cpi.toFixed(2)} (Supplier CPI)` : "Set Supplier CPI"}
                  </div>
                </div>
                <label className="block text-xs">
                  <span className="text-slate-500">Field until</span>
                  <input type="date" className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5" value={f.endAt} onChange={(e) => setF((x) => ({ ...x, endAt: e.target.value }))} />
                </label>
              </div>
              <label className="mt-3 flex items-center gap-2 text-xs text-slate-700">
                <input type="checkbox" checked={testSupplier} onChange={(e) => setTestSupplier(e.target.checked)} />
                Test only: all traffic from Cint&apos;s test supplier (980), no real respondents
              </label>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  disabled={!!busy || !f.locale}
                  onClick={async () => {
                    setFeas(null);
                    const j = await act("feasibility", { action: "feasibility", ...formBody }, () => "Feasibility from Cint:");
                    if (j) setFeas(j);
                  }}
                  className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                >
                  {busy === "feasibility" ? "Checking…" : "Check feasibility & price"}
                </button>
                <button
                  disabled={!!busy || cantCreate || !f.locale || !(Number(data.defaults.cpi) > 0)}
                  title={cantCreate ? `Missing in API → Cint: ${data.missing.api.join(", ")}` : undefined}
                  onClick={() =>
                    act("create", { action: "create", ...formBody, test: testSupplier }, (j) =>
                      `${testSupplier ? "Test" : "Draft"} target group created on Cint (${j.group?.id}). Click Launch when ready.`
                    )
                  }
                  className="rounded-md bg-teal-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-teal-700 disabled:opacity-40"
                >
                  {busy === "create" ? "Creating…" : "Create draft on Cint"}
                </button>
              </div>
              {feas && (
                <div className="mt-2 rounded bg-slate-50 px-3 py-2 text-xs text-slate-700">
                  {feas.suggestedPrice && (
                    <div>
                      Suggested CPI: <b>{feas.suggestedPrice}</b>
                      {feas.priceRange ? ` (range ${feas.priceRange[0]} – ${feas.priceRange[1]})` : ""}
                    </div>
                  )}
                  {feas.completesRange && (
                    <div>
                      Completes Cint expects: <b>{feas.completesRange[0]} – {feas.completesRange[1]}</b>
                    </div>
                  )}
                  {!feas.suggestedPrice && !feas.completesRange && <div>Cint returned no estimate.</div>}
                </div>
              )}
              {data.liveUrl && <div className="mt-2 break-all font-mono text-[11px] text-slate-400">Cint sends respondents to: {data.liveUrl}</div>}
            </div>
          )}

          {msg && <div className={`rounded-md px-3 py-2 text-xs ${msg.ok ? "bg-emerald-50 text-emerald-800" : "bg-rose-50 text-rose-700"}`}>{msg.text}</div>}
        </div>
      )}
    </section>
  );
}
