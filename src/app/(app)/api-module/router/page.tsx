// FILE: src/app/(app)/api-module/router/page.tsx
"use client";
export const runtime = "edge";

import React, { useCallback, useEffect, useState } from "react";
import { COUNTRIES } from "@/data/countries";
import ApiShell, { Modal, api, money, ui } from "../ApiShell";
import { useQueryParam } from "../ApiClientFilter";

const COUNTRY = new Map(COUNTRIES.map((c) => [c.code.toUpperCase(), c.name]));

type RS = {
  id: string; supplierId: string; supplierCode: string; supplierName: string; linkKey: string; payoutType: string;
  payoutValue: number; useVendorRedirects: boolean; completeUrl: string | null; terminateUrl: string | null;
  overQuotaUrl: string | null; qualityTermUrl: string | null; securityTermUrl: string | null; enabled: boolean;
};
type Vendor = { id: string; code: string; name: string; completeUrl: string | null; terminateUrl: string | null; overQuotaUrl: string | null; qualityTermUrl: string | null };
type Locale = { locale: string; countryCode: string; liveSurveys: number; routerQuestions: number };
type Resp = { items: RS[]; vendors: Vendor[]; locales: Locale[]; origin: string };
type Q = {
  slot: number; slotKey: string; label: string; shownTo: string; available: boolean; providerQuestionId: string | null;
  providerName: string | null; questionText: string | null; controlType: string | null; answers: string;
};

type Form = {
  id?: string; supplierId: string; payoutType: string; payoutValue: number; useVendorRedirects: boolean;
  completeUrl: string; terminateUrl: string; overQuotaUrl: string; qualityTermUrl: string; securityTermUrl: string;
};

const routerLink = (origin: string, locale: string, key: string) => `${origin}/router?l=${locale}&s=${key}&rid=[identifier]`;

function RouterTab() {
  const [data, setData] = useState<Resp | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState<Form | null>(null);
  const [locale, setLocale] = useQueryParam("locale");
  const [questions, setQuestions] = useState<Q[] | null>(null);
  const [qMsg, setQMsg] = useState<string | null>(null);
  const [rebuilding, setRebuilding] = useState(false);
  const [catalog, setCatalog] = useState<Array<{ id: string; name: string; text: string; answers: number }> | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  const load = useCallback(() => {
    api<Resp>("/api/api-module/router-suppliers").then(setData).catch((e) => setError(String(e.message || e)));
  }, []);
  useEffect(() => { load(); }, [load]);

  const current = locale || data?.locales.find((l) => l.liveSurveys > 0)?.locale || data?.locales[0]?.locale || "";

  const loadQuestions = useCallback(() => {
    if (!current) return;
    setQuestions(null);
    api<{ items: Q[] }>(`/api/api-module/router-questions?locale=${current}`)
      .then((j) => setQuestions(j.items))
      .catch((e) => setQMsg(String(e.message || e)));
  }, [current]);
  useEffect(() => { loadQuestions(); setCatalog(null); setEditing(null); }, [loadQuestions]);

  const save = async () => {
    if (!form) return;
    try {
      await api("/api/api-module/router-suppliers", { method: "POST", body: JSON.stringify(form) });
      setForm(null);
      load();
    } catch (e: any) {
      setError(String(e.message || e));
    }
  };

  const toggle = async (r: RS) => {
    await api("/api/api-module/router-suppliers", { method: "PATCH", body: JSON.stringify({ id: r.id, enabled: !r.enabled }) }).catch(() => undefined);
    load();
  };

  const rebuild = async () => {
    setRebuilding(true);
    setQMsg(null);
    try {
      const j = await api<{ available: number }>("/api/api-module/router-questions", { method: "POST", body: JSON.stringify({ locale: current }) });
      setQMsg(`Rebuilt from Toluna: ${j.available} of 13 questions available.`);
      loadQuestions();
      load();
    } catch (e: any) {
      setQMsg(String(e.message || e));
    } finally {
      setRebuilding(false);
    }
  };

  const pin = async (slotKey: string, providerQuestionId: string) => {
    setRebuilding(true);
    try {
      await api("/api/api-module/router-questions", { method: "PATCH", body: JSON.stringify({ locale: current, slotKey, providerQuestionId }) });
      setEditing(null);
      loadQuestions();
    } catch (e: any) {
      setQMsg(String(e.message || e));
    } finally {
      setRebuilding(false);
    }
  };

  const openEdit = async (slotKey: string) => {
    setEditing(slotKey);
    if (!catalog) {
      api<{ items: any[] }>(`/api/api-module/router-questions?locale=${current}&catalog=1`)
        .then((j) => setCatalog(j.items))
        .catch((e) => setQMsg(String(e.message || e)));
    }
  };

  const downloadAll = () => {
    if (!data) return;
    const lines = ["Supplier\tCountry / language\tRouter link"];
    for (const l of data.locales.filter((x) => x.liveSurveys > 0)) {
      for (const r of data.items.filter((x) => x.enabled)) lines.push(`${r.supplierName}\t${l.locale}\t${routerLink(data.origin, l.locale, r.linkKey)}`);
    }
    const blob = new Blob([lines.join("\n")], { type: "text/tab-separated-values" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "router-links.tsv";
    a.click();
  };

  const copy = (text: string, key: string) => {
    navigator.clipboard?.writeText(text);
    setCopied(key);
    setTimeout(() => setCopied(null), 1500);
  };

  const vendorFor = (id: string) => data?.vendors.find((v) => v.id === id);

  return (
    <div className="space-y-5">
      <section className={ui.card}>
        <div className="mb-2 flex items-center">
          <h2 className="text-base font-semibold text-slate-900">Router suppliers</h2>
          <button type="button" className={`${ui.btnPrimary} ml-auto`} onClick={() => setForm({ supplierId: "", payoutType: "FIXED", payoutValue: 0, useVendorRedirects: true, completeUrl: "", terminateUrl: "", overQuotaUrl: "", qualityTermUrl: "", securityTermUrl: "" })}>
            + Add supplier
          </button>
        </div>
        <p className="mb-3 text-sm text-slate-600">
          Suppliers send traffic to the router. Each respondent answers the router pre-screener once, then goes to a live API
          survey they qualify for (never below US$0.50). Order: 1) full match; 2) if none, a survey where only age &amp; gender
          match; 3) if none, a survey where only age matches; 4) if still none, the closest-matching survey. Within each step
          the traffic is <b>spread evenly</b>: the qualifying survey that has had the fewest respondents in the last 24 hours goes
          first, so every survey gets sample. In fallbacks the client&apos;s own screener judges the rest. When they finish, they go
          back to the supplier with their own ID.
        </p>
        {error ? <p className="mb-2 text-sm text-red-600">{error}</p> : null}
        <div className="overflow-x-auto">
          <table className={ui.table}>
            <thead className={ui.thead}>
              <tr>
                <th className={ui.th}>Supplier</th>
                <th className={ui.th}>Payout</th>
                <th className={ui.th}>Redirects</th>
                <th className={ui.th}>Status</th>
                <th className={ui.th}></th>
              </tr>
            </thead>
            <tbody>
              {(data?.items ?? []).length === 0 ? (
                <tr><td colSpan={5} className="px-3 py-6 text-center text-slate-500">No router suppliers yet.</td></tr>
              ) : (
                data!.items.map((r) => (
                  <tr key={r.id} className="border-t">
                    <td className={`${ui.td} font-semibold`}>{r.supplierName} <span className="text-xs font-normal text-slate-500">{r.supplierCode}</span></td>
                    <td className={ui.td}>{r.payoutType === "PERCENT" ? `${r.payoutValue}% of client CPI` : `${money(r.payoutValue)} per complete`}</td>
                    <td className={ui.td}>
                      <div className="flex gap-1">
                        {([["Complete", r.completeUrl], ["Terminate", r.terminateUrl], ["Over", r.overQuotaUrl], ["Quality", r.qualityTermUrl], ["Security", r.securityTermUrl]] as const).map(([label, url]) => (
                          <span key={label} title={url || "not set"} className={`rounded px-2 py-0.5 text-xs font-medium ${url ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>{label}</span>
                        ))}
                      </div>
                    </td>
                    <td className={ui.td}>
                      <span className={`rounded px-2 py-0.5 text-xs font-semibold ${r.enabled ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>{r.enabled ? "On" : "Off"}</span>
                    </td>
                    <td className={ui.td}>
                      <div className="flex gap-1">
                        <button type="button" className={ui.btn} onClick={() => setForm({
                          id: r.id, supplierId: r.supplierId, payoutType: r.payoutType, payoutValue: r.payoutValue, useVendorRedirects: r.useVendorRedirects,
                          completeUrl: r.useVendorRedirects ? "" : r.completeUrl || "", terminateUrl: r.useVendorRedirects ? "" : r.terminateUrl || "",
                          overQuotaUrl: r.useVendorRedirects ? "" : r.overQuotaUrl || "", qualityTermUrl: r.useVendorRedirects ? "" : r.qualityTermUrl || "",
                          securityTermUrl: r.useVendorRedirects ? "" : r.securityTermUrl || "",
                        })}>Edit</button>
                        <button type="button" className={ui.btn} onClick={() => toggle(r)}>{r.enabled ? "Switch off" : "Switch on"}</button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className={ui.card}>
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <h2 className="text-base font-semibold text-slate-900">Country router links</h2>
          <label className="ml-auto text-sm text-slate-600">Country / language{" "}
            <select className={`${ui.input} ml-1`} value={current} onChange={(e) => setLocale(e.target.value)}>
              {(data?.locales ?? []).map((l) => (
                <option key={l.locale} value={l.locale}>
                  {COUNTRY.get(l.countryCode) ?? l.countryCode} ({l.locale}){l.liveSurveys > 0 ? " ● live" : ""}
                </option>
              ))}
            </select>
          </label>
          <button type="button" className={ui.btn} onClick={downloadAll}>Download all live-country links</button>
        </div>
        <p className="mb-3 text-sm text-slate-600">
          Share these with each supplier. The supplier replaces <b>[identifier]</b> with their respondent ID. Add <b>&amp;test=1</b> to
          test without counting (it shows which survey the respondent would get, and sends nobody).
        </p>
        <div className="space-y-2">
          {(data?.items ?? []).filter((r) => r.enabled).map((r) => {
            const link = routerLink(data!.origin, current, r.linkKey);
            return (
              <div key={r.id}>
                <div className="mb-1 text-sm font-medium text-slate-700">{r.supplierName}</div>
                <div className="flex items-center gap-2">
                  <input readOnly className={`${ui.input} flex-1 font-mono text-xs`} value={link} aria-label={`${r.supplierName} router link`} />
                  <button type="button" className={ui.btn} onClick={() => copy(link, r.id)}>{copied === r.id ? "Copied" : "Copy"}</button>
                  <a className={ui.btn} target="_blank" rel="noreferrer" href={link.replace("[identifier]", `TEST${Date.now()}`) + "&test=1"}>Test</a>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className={ui.card}>
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <h2 className="text-base font-semibold text-slate-900">Router pre-screener</h2>
          <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">{current}</span>
          <button type="button" className={`${ui.btn} ml-auto`} disabled={rebuilding || !current} onClick={rebuild}>
            {rebuilding ? "Working…" : "Rebuild from Toluna"}
          </button>
        </div>
        <p className="mb-3 text-sm text-slate-600">
          Built from Toluna&apos;s own question list for this country, so answers match Toluna&apos;s targeting exactly. Job title,
          industry, revenue, department and decision maker are only asked to people who are employed.
        </p>
        {qMsg ? <p className="mb-2 text-sm text-slate-700">{qMsg}</p> : null}
        <div className="overflow-x-auto">
          <table className={ui.table}>
            <thead className={ui.thead}>
              <tr>
                <th className={ui.th}>#</th>
                <th className={ui.th}>Router question</th>
                <th className={ui.th}>Toluna question used</th>
                <th className={ui.th}>Question text</th>
                <th className={ui.th}>Answers</th>
                <th className={ui.th}>Shown to</th>
                <th className={ui.th}></th>
              </tr>
            </thead>
            <tbody>
              {!questions ? (
                <tr><td colSpan={7} className="px-3 py-6 text-center text-slate-500">Loading…</td></tr>
              ) : (
                questions.map((q) => (
                  <tr key={q.slot} className="border-t align-top">
                    <td className={ui.td}>{q.slot}</td>
                    <td className={`${ui.td} font-medium`}>{q.label}</td>
                    <td className={ui.td}>
                      {editing === q.slotKey ? (
                        <select
                          className="max-w-[260px] rounded border px-2 py-1 text-sm"
                          defaultValue={q.providerQuestionId ?? ""}
                          onChange={(e) => pin(q.slotKey, e.target.value)}
                          disabled={!catalog || rebuilding}
                          aria-label={`Toluna question for ${q.label}`}
                        >
                          <option value="">{catalog ? "Automatic" : "Loading Toluna questions…"}</option>
                          {(catalog ?? []).map((c) => (
                            <option key={c.id} value={c.id}>{c.name || c.text} ({c.id})</option>
                          ))}
                        </select>
                      ) : q.available ? (
                        <span>{q.providerName || "–"} <span className="text-xs text-slate-500">({q.providerQuestionId})</span></span>
                      ) : (
                        <span className="text-slate-500">{questions.some((x) => x.available) ? "not available in this country" : "not built yet"}</span>
                      )}
                    </td>
                    <td className="max-w-[420px] px-3 py-2">{q.questionText || "–"}</td>
                    <td className={ui.td}>{q.available ? q.answers : "–"}</td>
                    <td className={ui.td}>{q.shownTo === "employed" ? "Employed only" : "Everyone"}</td>
                    <td className={ui.td}>
                      {q.slotKey !== "age" && questions.some((x) => x.available) ? (
                        <button type="button" className="text-xs text-emerald-700 hover:underline" onClick={() => (editing === q.slotKey ? setEditing(null) : openEdit(q.slotKey))}>
                          {editing === q.slotKey ? "Cancel" : "Change"}
                        </button>
                      ) : null}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {form ? (
        <Modal
          title={form.id ? "Edit router supplier" : "Add router supplier"}
          onClose={() => setForm(null)}
          footer={
            <>
              <button type="button" className={ui.btn} onClick={() => setForm(null)}>Cancel</button>
              <button type="button" className={ui.btnPrimary} disabled={!form.supplierId} onClick={save}>Save</button>
            </>
          }
        >
          <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
            <label className="text-sm md:col-span-2">
              <span className="mb-1 block font-medium text-slate-700">Supplier</span>
              <select className={`${ui.input} w-full`} value={form.supplierId} disabled={!!form.id} onChange={(e) => setForm({ ...form, supplierId: e.target.value })}>
                <option value="">Select…</option>
                {(data?.vendors ?? []).map((v) => <option key={v.id} value={v.id}>{v.name} ({v.code})</option>)}
              </select>
            </label>
            <label className="text-sm">
              <span className="mb-1 block font-medium text-slate-700">Payout type</span>
              <select className={`${ui.input} w-full`} value={form.payoutType} onChange={(e) => setForm({ ...form, payoutType: e.target.value })}>
                <option value="FIXED">Fixed $ per complete</option>
                <option value="PERCENT">% of client CPI</option>
              </select>
            </label>
            <label className="text-sm">
              <span className="mb-1 block font-medium text-slate-700">Payout value</span>
              <input type="number" min={0} step="0.01" className={`${ui.input} w-full`} value={form.payoutValue} onChange={(e) => setForm({ ...form, payoutValue: Number(e.target.value) })} />
            </label>
          </div>

          <div className="mt-4 flex items-center">
            <span className="text-sm font-medium text-slate-700">Redirects</span>
            <div className="ml-auto inline-flex overflow-hidden rounded-lg border">
              <button type="button" className={`px-3 py-1.5 text-sm ${form.useVendorRedirects ? "bg-emerald-600 text-white" : "bg-white"}`} onClick={() => setForm({ ...form, useVendorRedirects: true })}>Vendor list redirects</button>
              <button type="button" className={`px-3 py-1.5 text-sm ${!form.useVendorRedirects ? "bg-emerald-600 text-white" : "bg-white"}`} onClick={() => setForm({ ...form, useVendorRedirects: false })}>Enter manually</button>
            </div>
          </div>

          <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
            {([
              ["completeUrl", "Complete", "https://vendor.com/complete?rid=[identifier]"],
              ["terminateUrl", "Terminate", "https://vendor.com/terminate?rid=[identifier]"],
              ["overQuotaUrl", "Over quota", "https://vendor.com/overquota?rid=[identifier]"],
              ["qualityTermUrl", "Quality terminate", "https://vendor.com/quality?rid=[identifier]"],
              ["securityTermUrl", "Security terminate (optional – quality link used if empty)", "https://vendor.com/security?rid=[identifier]"],
            ] as const).map(([key, label, example]) => {
              const vendor = vendorFor(form.supplierId) as any;
              const vendorValue = key === "securityTermUrl" ? "" : vendor?.[key] ?? "";
              return (
                <label key={key} className="text-sm">
                  <span className="mb-1 block font-medium text-slate-700">{label}</span>
                  <input
                    className={`${ui.input} w-full font-mono text-xs`}
                    placeholder={example}
                    disabled={form.useVendorRedirects}
                    value={form.useVendorRedirects ? vendorValue : (form as any)[key]}
                    onChange={(e) => setForm({ ...form, [key]: e.target.value } as Form)}
                  />
                  <span className="text-xs text-slate-500">Example: <b>{example}</b></span>
                </label>
              );
            })}
          </div>
        </Modal>
      ) : null}
    </div>
  );
}

export default function ApiRouterPage() {
  return <ApiShell tab="router">{() => <RouterTab />}</ApiShell>;
}
