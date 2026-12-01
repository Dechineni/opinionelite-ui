// FILE: src/app/(app)/api-module/connections/page.tsx
"use client";
export const runtime = "edge";

import React, { useCallback, useEffect, useState } from "react";
import ApiShell, { Modal, Toggle, api, fmt, ui } from "../ApiShell";

type Conn = {
  id: string; clientId: string; clientName: string; name: string; type: string; baseUrl: string; supplierId: string;
  tokenMasked: string; countries: string[]; everyMinutes: number; autoLaunch: boolean; pauseMissing: boolean;
  enabled: boolean; projects: number; liveProjects: number; lastSyncAt: string | null; lastSyncStatus: string | null;
  lastSyncSummary: string | null; lastSyncError: string | null;
};
type Resp = {
  items: Conn[];
  clients: Array<{ id: string; name: string; providerType: string | null; countries: string[] }>;
  clientRedirects: Array<{ label: string; url: string }>;
};
type Form = { id?: string; clientId: string; name: string; everyMinutes: number; autoLaunch: boolean; pauseMissing: boolean; enabled: boolean };

const emptyForm: Form = { clientId: "", name: "Toluna", everyMinutes: 10, autoLaunch: true, pauseMissing: true, enabled: true };

function summaryLines(raw: string | null): string[] {
  if (!raw) return [];
  try {
    return Object.entries(JSON.parse(raw) as Record<string, string>).map(([cc, line]) => `${cc}: ${line}`);
  } catch {
    return [raw];
  }
}

function Connections({ clientId }: { clientId: string }) {
  const [data, setData] = useState<Resp | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState<Form | null>(null);
  const [saving, setSaving] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string[]>>({});
  const [copied, setCopied] = useState<string | null>(null);

  const load = useCallback(() => {
    api<Resp>("/api/api-module/connections").then(setData).catch((e) => setError(String(e.message || e)));
  }, []);
  useEffect(() => { load(); }, [load]);

  const save = async () => {
    if (!form) return;
    setSaving(true);
    try {
      await api("/api/api-module/connections", { method: "POST", body: JSON.stringify({ action: "save", ...form }) });
      setForm(null);
      load();
    } catch (e: any) {
      alertError(e);
    } finally {
      setSaving(false);
    }
  };

  const alertError = (e: any) => setError(String(e?.message || e));

  const test = async (c: Conn) => {
    setBusy(c.id);
    try {
      const j = await api<{ results: Array<{ countryCode: string; ok: boolean; surveys?: number; error?: string }>; error?: string }>(
        "/api/api-module/connections",
        { method: "POST", body: JSON.stringify({ action: "test", id: c.id }) }
      );
      setNotes((n) => ({
        ...n,
        [c.id]: j.error
          ? [j.error]
          : j.results.map((r) => (r.ok ? `${r.countryCode}: OK — ${r.surveys} surveys in feed` : `${r.countryCode}: failed — ${r.error}`)),
      }));
    } catch (e: any) {
      setNotes((n) => ({ ...n, [c.id]: [String(e.message || e)] }));
    } finally {
      setBusy(null);
    }
  };

  const syncNow = async (c: Conn) => {
    setBusy(c.id);
    const lines: string[] = [];
    for (const cc of c.countries) {
      let runId: string | null = null;
      try {
        for (let i = 0; i < 60; i++) {
          const j: any = await api("/api/api-module/sync", {
            method: "POST",
            body: JSON.stringify({ clientId: c.clientId, countryCode: cc, runId }),
          });
          runId = j.runId;
          if (j.done) {
            lines.push(`${cc}: done — ${j.surveysSeen} surveys in feed`);
            break;
          }
        }
      } catch (e: any) {
        lines.push(`${cc}: failed — ${String(e.message || e)}`);
      }
    }
    setNotes((n) => ({ ...n, [c.id]: lines }));
    setBusy(null);
    load();
  };

  const items = (data?.items ?? []).filter((c) => !clientId || c.clientId === clientId);

  return (
    <div className="space-y-5">
      <section className={ui.card}>
        <div className="mb-2 flex items-center">
          <h2 className="text-base font-semibold text-slate-900">Client connections</h2>
          <button type="button" className={`${ui.btnPrimary} ml-auto`} onClick={() => setForm({ ...emptyForm, clientId })}>+ Add connection</button>
        </div>
        <p className="mb-3 text-sm text-slate-600">
          For clients that publish a supply API (Toluna), Opinion Elite acts as the supplier. It checks their live surveys on a
          schedule and creates, updates or pauses the matching API projects here. Their targeting becomes the pre-screener, with no quotas.
        </p>
        {error ? <p className="mb-2 text-sm text-red-600">{error}</p> : null}
        <div className="overflow-x-auto">
          <table className={ui.table}>
            <thead className={ui.thead}>
              <tr>
                <th className={ui.th}>Connection</th>
                <th className={ui.th}>Client</th>
                <th className={ui.th}>Partner GUID</th>
                <th className={ui.th}>API key</th>
                <th className={ui.th}>Every</th>
                <th className={ui.th}>Auto-launch</th>
                <th className={ui.num}>Projects (live)</th>
                <th className={ui.th}>Last sync</th>
                <th className={ui.th}></th>
              </tr>
            </thead>
            <tbody>
              {items.length === 0 ? (
                <tr><td colSpan={9} className="px-3 py-6 text-center text-slate-500">No connections yet. Add one for each Toluna client.</td></tr>
              ) : (
                items.map((c) => (
                  <tr key={c.id} className="border-t align-top">
                    <td className={ui.td}>
                      <div className="font-semibold">{c.name}{!c.enabled ? <span className="ml-2 text-xs font-normal text-slate-500">(off)</span> : null}</div>
                      <div className="text-xs text-slate-500">{c.type} · {c.baseUrl || "no API URL on client"} · {c.countries.join(", ") || "no countries"}</div>
                    </td>
                    <td className={ui.td}>{c.clientName}</td>
                    <td className={`${ui.td} font-mono text-xs`}>{c.supplierId || "–"}</td>
                    <td className={`${ui.td} font-mono text-xs`}>{c.tokenMasked || "not set"}</td>
                    <td className={ui.td}>{c.everyMinutes} min</td>
                    <td className={ui.td}>{c.autoLaunch ? "Yes" : "No"}</td>
                    <td className={ui.num}>{fmt(c.projects)} ({fmt(c.liveProjects)})</td>
                    <td className="px-3 py-2 text-xs">
                      <div>{c.lastSyncAt ? new Date(c.lastSyncAt).toLocaleString() : "Never"}</div>
                      {c.lastSyncStatus === "FAILED" ? <div className="text-red-600">Sync failed: {c.lastSyncError}</div> : null}
                      {summaryLines(c.lastSyncSummary).map((l) => <div key={l} className="text-slate-500">{l}</div>)}
                      {(notes[c.id] ?? []).map((l) => <div key={l} className="text-slate-700">{l}</div>)}
                    </td>
                    <td className={ui.td}>
                      <div className="flex gap-1">
                        <button type="button" className={ui.btn} disabled={busy === c.id} onClick={() => test(c)}>Test</button>
                        <button type="button" className={ui.btn} disabled={busy === c.id || !c.enabled} onClick={() => syncNow(c)}>
                          {busy === c.id ? "Working…" : "Sync now"}
                        </button>
                        <button type="button" className={ui.btn} onClick={() => setForm({ id: c.id, clientId: c.clientId, name: c.name, everyMinutes: c.everyMinutes, autoLaunch: c.autoLaunch, pauseMissing: c.pauseMissing, enabled: c.enabled })}>Edit</button>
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
        <h2 className={ui.h2}>Redirects to give the client</h2>
        <p className="mb-3 text-sm text-slate-600">
          Give these as your supplier end links. Put the client&apos;s respondent-ID placeholder where [ID] is.
        </p>
        <div className="space-y-2">
          {(data?.clientRedirects ?? []).map((r) => (
            <div key={r.label} className="flex items-center gap-2">
              <span className="w-36 text-sm font-medium text-slate-700">{r.label}</span>
              <input readOnly className={`${ui.input} flex-1 font-mono text-xs`} value={r.url} aria-label={`${r.label} link`} />
              <button type="button" className={ui.btn} onClick={() => { navigator.clipboard?.writeText(r.url); setCopied(r.label); setTimeout(() => setCopied(null), 1500); }}>
                {copied === r.label ? "Copied" : "Copy"}
              </button>
            </div>
          ))}
        </div>
      </section>

      {form ? (
        <Modal
          title={form.id ? "Edit client connection" : "Add client connection"}
          onClose={() => setForm(null)}
          footer={
            <>
              <button type="button" className={ui.btn} onClick={() => setForm(null)}>Cancel</button>
              <button type="button" className={ui.btnPrimary} disabled={saving || !form.clientId} onClick={save}>{saving ? "Saving…" : "Save"}</button>
            </>
          }
        >
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <label className="text-sm">
              <span className="mb-1 block font-medium text-slate-700">Client</span>
              <select className={`${ui.input} w-full`} value={form.clientId} disabled={!!form.id} onChange={(e) => setForm({ ...form, clientId: e.target.value })}>
                <option value="">Select…</option>
                {(data?.clients ?? []).filter((c) => String(c.providerType).toLowerCase() === "toluna").map((c) => (
                  <option key={c.id} value={c.id}>{c.name}{c.countries.length ? ` (${c.countries.join(", ")})` : ""}</option>
                ))}
              </select>
            </label>
            <label className="text-sm">
              <span className="mb-1 block font-medium text-slate-700">Name</span>
              <input className={`${ui.input} w-full`} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </label>
            <label className="text-sm">
              <span className="mb-1 block font-medium text-slate-700">Type</span>
              <select className={`${ui.input} w-full`} value="toluna" disabled><option value="toluna">Toluna supply API</option></select>
            </label>
            <label className="text-sm">
              <span className="mb-1 block font-medium text-slate-700">Check every (minutes)</span>
              <input type="number" min={5} className={`${ui.input} w-full`} value={form.everyMinutes} onChange={(e) => setForm({ ...form, everyMinutes: Number(e.target.value) })} />
            </label>
            <div className="flex flex-col justify-end gap-2 md:col-span-2">
              <Toggle checked={form.autoLaunch} onChange={(v) => setForm({ ...form, autoLaunch: v })} label="Launch live projects automatically" />
              <Toggle checked={form.pauseMissing} onChange={(v) => setForm({ ...form, pauseMissing: v })} label="Pause projects that disappear from their list" />
              <Toggle checked={form.enabled} onChange={(v) => setForm({ ...form, enabled: v })} label="Connection on" />
            </div>
          </div>
          <p className="mt-4 text-xs text-slate-500">
            The API URL, API key, partner GUID and panel GUIDs come from the client (Client → Edit). The countries this
            connection syncs are the ones with a panel GUID.
          </p>
        </Modal>
      ) : null}
    </div>
  );
}

export default function ApiConnectionsPage() {
  return <ApiShell tab="connections">{({ clientId }) => <Connections clientId={clientId} />}</ApiShell>;
}
