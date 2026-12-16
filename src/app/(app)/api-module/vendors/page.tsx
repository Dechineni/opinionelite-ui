// FILE: src/app/(app)/api-module/vendors/page.tsx
"use client";
export const runtime = "edge";

import React, { useCallback, useEffect, useState } from "react";
import ApiShell, { Modal, Toggle, api, ui } from "../ApiShell";

type Vendor = {
  supplierId: string; code: string; name: string; apiVendor: boolean; hasKey: boolean; keyPrefix: string | null;
  enabled: boolean; regularEnabled: boolean; routerEnabled: boolean; routerDirectLinks?: boolean; routerSupplier: "on" | "off" | "none";
  cpiMode: "STANDARD" | "SHARED"; payoutPct: number | null; shownClientCpiPct: number;
  webhookUrl: string; postbackUrl?: string; hasWebhookSecret: boolean; lastUsedAt: string | null;
};
type Ev = { id: string; vendor: string; type: string; projectCode: string | null; status: string; error: string | null; createdAt: string };
type Resp = { vendors: Vendor[]; publishedRegularProjects: number; origin: string; events: Ev[] };

const ENDPOINTS: Array<[string, string]> = [
  ["GET /api/v1/vendor/projects", "Live projects for you: regular projects (own survey link) and client surveys through the router (one link per country). Add ?type=regular or ?type=router."],
  ["GET /api/v1/vendor/projects/{projectId}", "One project, also when paused or closed."],
  ["GET /api/v1/vendor/changes?since={ISO time}", "Projects published, updated, paused or closed since a time (up to 7 days). PAUSED or CLOSED = stop sending."],
  ["GET /api/v1/vendor/reconciliation?since={ISO time}", "Your respondents' final status after reconciliation: APPROVED or REJECTED."],
  ["GET /api/v1/vendor/router-links", "Router link for each country. The same respondent can re-enter; they go to a survey they have not tried."],
];

function Vendors() {
  const [data, setData] = useState<Resp | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [edit, setEdit] = useState<Vendor | null>(null);
  const [newKey, setNewKey] = useState<{ vendor: string; apiKey: string; webhookSecret: string } | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [defaultPct, setDefaultPct] = useState<string>("30");
  const [pctMsg, setPctMsg] = useState<string | null>(null);

  useEffect(() => {
    api<{ value: { defaultPayoutPct: number } }>("/api/api-module/settings?key=vendor_cpi")
      .then((j) => setDefaultPct(String(j.value.defaultPayoutPct)))
      .catch(() => undefined);
  }, []);

  const saveDefault = async () => {
    try {
      await api("/api/api-module/settings", { method: "PUT", body: JSON.stringify({ key: "vendor_cpi", value: { defaultPayoutPct: Number(defaultPct) } }) });
      setPctMsg("Saved");
    } catch (e: any) {
      setPctMsg(String(e.message || e));
    }
  };

  const ruleText = (v: Vendor) => {
    const pct = v.payoutPct ?? Number(defaultPct);
    return v.cpiMode === "SHARED"
      ? `Sees ${v.shownClientCpiPct}% of client CPI; gets ${pct}% of that`
      : `Gets ${pct}% of client CPI${v.payoutPct == null ? " (default)" : ""}; client CPI hidden`;
  };

  const load = useCallback(() => {
    api<Resp>("/api/api-module/vendor-api").then(setData).catch((e) => setError(String(e.message || e)));
  }, []);
  useEffect(() => { load(); }, [load]);

  const createKey = async (v: Vendor) => {
    if (v.hasKey && !window.confirm(`Replace ${v.name}'s API key? Their current key stops working immediately.`)) return;
    try {
      const j = await api<{ apiKey: string; webhookSecret: string; projectsAdded?: number }>("/api/api-module/vendor-api", {
        method: "POST",
        body: JSON.stringify({ action: "createKey", supplierId: v.supplierId }),
      });
      setNewKey({ vendor: v.name, apiKey: j.apiKey, webhookSecret: j.webhookSecret });
      setInfo(j.projectsAdded ? `Added ${v.name} to ${j.projectsAdded} project${j.projectsAdded === 1 ? "" : "s"} already shared with API vendors.` : null);
      load();
    } catch (e: any) {
      setError(String(e.message || e));
    }
  };

  const save = async () => {
    if (!edit) return;
    try {
      const j = await api<{ projectsAdded?: number }>("/api/api-module/vendor-api", { method: "POST", body: JSON.stringify({ action: "save", ...edit }) });
      setInfo(j?.projectsAdded ? `Added ${edit.name} to ${j.projectsAdded} project${j.projectsAdded === 1 ? "" : "s"} already shared with API vendors.` : null);
      setEdit(null);
      load();
    } catch (e: any) {
      setError(String(e.message || e));
    }
  };

  const vendors = (data?.vendors ?? []).filter((v) => showAll || v.hasKey || v.apiVendor);

  return (
    <div className="space-y-5">
      <section className={ui.card}>
        <div className="mb-2 flex flex-wrap items-center gap-3">
          <h2 className="text-base font-semibold text-slate-900">Vendor API</h2>
          <span className="text-sm text-slate-500">{data?.publishedRegularProjects ?? 0} regular projects switched on for vendors</span>
          <label className="ml-auto flex items-center gap-2 text-sm text-slate-600">
            <input type="checkbox" className="h-4 w-4 accent-emerald-600" checked={showAll} onChange={(e) => setShowAll(e.target.checked)} />
            Show all vendors
          </label>
        </div>
        <p className="mb-3 text-sm text-slate-600">
          Vendors read your projects with their own API key. <b>Regular projects</b> appear when you switch on
          &quot;Send to API vendors&quot; on the project page; pausing or closing the project removes it from their list.
          <b> Client API projects</b> are shown masked (no client name or IDs) and are entered through the router link,
          which needs the vendor on the Router &amp; supplier links tab.
        </p>
        <div className="mb-3 flex flex-wrap items-center gap-2 rounded-lg bg-slate-50 p-3 text-sm">
          <span className="font-medium text-slate-700">Default vendor CPI</span>
          <input type="number" min={0} max={100} step="0.5" className={`${ui.input} w-24`} value={defaultPct} onChange={(e) => setDefaultPct(e.target.value)} aria-label="Default vendor CPI percent" />
          <span className="text-slate-600">% of each project&apos;s client CPI (vendors never see the client CPI unless set to share it)</span>
          <button type="button" className={ui.btn} onClick={saveDefault}>Save</button>
          {pctMsg ? <span className="text-slate-500">{pctMsg}</span> : null}
        </div>
        {error ? <p className="mb-2 text-sm text-red-600">{error}</p> : null}
        {info ? <p className="mb-2 text-sm text-emerald-700">{info}</p> : null}
        <div className="overflow-x-auto">
          <table className={ui.table}>
            <thead className={ui.thead}>
              <tr>
                <th className={ui.th}>Vendor</th>
                <th className={ui.th}>CPI rule</th>
                <th className={ui.th}>API key</th>
                <th className={ui.th}>Access</th>
                <th className={ui.th}>Regular projects</th>
                <th className={ui.th}>Client projects (router)</th>
                <th className={ui.th}>Webhook</th>
                <th className={ui.th}>Last call</th>
                <th className={ui.th}></th>
              </tr>
            </thead>
            <tbody>
              {vendors.length === 0 ? (
                <tr><td colSpan={9} className="px-3 py-6 text-center text-slate-500">No API vendors yet. Tick &quot;Show all vendors&quot; and create a key.</td></tr>
              ) : (
                vendors.map((v) => (
                  <tr key={v.supplierId} className="border-t">
                    <td className={ui.td}><span className="font-semibold">{v.name}</span> <span className="text-xs text-slate-500">{v.code}</span></td>
                    <td className="max-w-[240px] px-3 py-2 text-xs text-slate-700">{v.hasKey ? ruleText(v) : "–"}</td>
                    <td className={`${ui.td} font-mono text-xs`}>{v.keyPrefix ? `${v.keyPrefix}…` : "–"}</td>
                    <td className={ui.td}>{v.hasKey ? (v.enabled ? "On" : "Off") : "–"}</td>
                    <td className={ui.td}>{v.hasKey ? (v.regularEnabled ? "Yes" : "No") : "–"}</td>
                    <td className={ui.td}>
                      {v.hasKey ? (v.routerEnabled ? (v.routerSupplier === "on" ? "Yes" : <span className="text-amber-700">Add to router first</span>) : "No") : "–"}
                    </td>
                    <td className="max-w-[220px] truncate px-3 py-2 text-xs">{v.webhookUrl || "–"}</td>
                    <td className={`${ui.td} text-xs`}>{v.lastUsedAt ? new Date(v.lastUsedAt).toLocaleString() : "Never"}</td>
                    <td className={ui.td}>
                      <div className="flex gap-1">
                        <button type="button" className={ui.btn} onClick={() => createKey(v)}>{v.hasKey ? "New key" : "Create key"}</button>
                        {v.hasKey ? <button type="button" className={ui.btn} onClick={() => setEdit(v)}>Settings</button> : null}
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
        <h2 className={ui.h2}>API reference for vendors</h2>
        <p className="mb-3 text-sm text-slate-600">
          Base URL <code className="rounded bg-slate-100 px-1">{data?.origin}</code>. Send the key in the header
          <code className="mx-1 rounded bg-slate-100 px-1">X-Api-Key</code>. Each project has: projectId, type (REGULAR or ROUTER),
          name, projectType, status (LIVE, PAUSED, CLOSED), country, language, IR, LOI, CPI (what you are paid; vendors set to
          share also get clientCpi), nRequired,
          devices, surveyLink, targeting (from the pre-screener), open quotas.
        </p>
        <div className="overflow-x-auto">
        <table className={ui.table}>
          <tbody>
            {ENDPOINTS.map(([ep, what]) => (
              <tr key={ep} className="border-t align-top">
                <td className="whitespace-nowrap px-3 py-2 font-mono text-xs">{ep}</td>
                <td className="px-3 py-2 text-sm text-slate-700">{what}</td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
        <p className="mt-3 text-sm text-slate-600">
          Webhooks (optional): we POST JSON events <code className="rounded bg-slate-100 px-1">project.published</code>,{" "}
          <code className="rounded bg-slate-100 px-1">project.paused</code>, <code className="rounded bg-slate-100 px-1">project.resumed</code>,{" "}
          <code className="rounded bg-slate-100 px-1">project.closed</code>, <code className="rounded bg-slate-100 px-1">project.unpublished</code>,{" "}
          <code className="rounded bg-slate-100 px-1">reconciliation.completed</code>, signed in the header
          <code className="mx-1 rounded bg-slate-100 px-1">X-OE-Signature: sha256=&lt;HMAC of the body with your webhook secret&gt;</code>.
        </p>
      </section>

      <section className={ui.card}>
        <h2 className={ui.h2}>Recent notifications to vendors</h2>
        <div className="overflow-x-auto">
          <table className={ui.table}>
            <thead className={ui.thead}>
              <tr>
                <th className={ui.th}>Time</th>
                <th className={ui.th}>Vendor</th>
                <th className={ui.th}>Event</th>
                <th className={ui.th}>Project</th>
                <th className={ui.th}>Delivery</th>
              </tr>
            </thead>
            <tbody>
              {(data?.events ?? []).length === 0 ? (
                <tr><td colSpan={5} className="px-3 py-6 text-center text-slate-500">Nothing sent yet.</td></tr>
              ) : (
                data!.events.map((e) => (
                  <tr key={e.id} className="border-t">
                    <td className={`${ui.td} text-xs`}>{new Date(e.createdAt).toLocaleString()}</td>
                    <td className={ui.td}>{e.vendor}</td>
                    <td className={`${ui.td} font-mono text-xs`}>{e.type}</td>
                    <td className={ui.td}>{e.projectCode || "–"}</td>
                    <td className={ui.td} title={e.error || ""}>
                      {e.status === "NO_WEBHOOK" ? "In their changes feed (no webhook)" : e.status === "SENT" ? "Sent" : e.status === "FAILED" ? <span className="text-red-600">Failed</span> : e.status}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {newKey ? (
        <Modal title={`API key for ${newKey.vendor}`} onClose={() => setNewKey(null)} footer={<button type="button" className={ui.btnPrimary} onClick={() => setNewKey(null)}>Done</button>}>
          <p className="mb-3 text-sm text-amber-800">Copy these now and send them to the vendor securely. The key is not shown again.</p>
          <label className="mb-3 block text-sm">
            <span className="mb-1 block font-medium text-slate-700">API key</span>
            <input readOnly className={`${ui.input} w-full font-mono text-xs`} value={newKey.apiKey} onFocus={(e) => e.target.select()} />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block font-medium text-slate-700">Webhook secret (to check our signatures)</span>
            <input readOnly className={`${ui.input} w-full font-mono text-xs`} value={newKey.webhookSecret} onFocus={(e) => e.target.select()} />
          </label>
        </Modal>
      ) : null}

      {edit ? (
        <Modal
          title={`Vendor API settings – ${edit.name}`}
          onClose={() => setEdit(null)}
          footer={<><button type="button" className={ui.btn} onClick={() => setEdit(null)}>Cancel</button><button type="button" className={ui.btnPrimary} onClick={save}>Save</button></>}
        >
          <div className="space-y-3">
            <Toggle checked={edit.enabled} onChange={(v) => setEdit({ ...edit, enabled: v })} label="API access on" />
            <Toggle checked={edit.regularEnabled} onChange={(v) => setEdit({ ...edit, regularEnabled: v })} label="Show regular projects switched on for vendors" />
            <Toggle checked={edit.routerEnabled} onChange={(v) => setEdit({ ...edit, routerEnabled: v })} label="Show client API projects (masked, through the router)" />
            {edit.routerEnabled ? (
              <Toggle checked={!!edit.routerDirectLinks} onChange={(v) => setEdit({ ...edit, routerDirectLinks: v })} label="Skip the router: give each client API study its own link" />
            ) : null}
            <div className="rounded-lg border p-3">
              <div className="mb-2 text-sm font-semibold text-slate-800">CPI for this vendor (per project, from each project&apos;s client CPI)</div>
              <label className="mb-2 block text-sm">
                <span className="mb-1 block font-medium text-slate-700">What the vendor sees</span>
                <select className={`${ui.input} w-full`} value={edit.cpiMode} onChange={(e) => setEdit({ ...edit, cpiMode: e.target.value as Vendor["cpiMode"] })}>
                  <option value="STANDARD">Only their CPI (client CPI hidden)</option>
                  <option value="SHARED">A reduced client CPI, and their CPI as a % of it</option>
                </select>
              </label>
              {edit.cpiMode === "SHARED" ? (
                <label className="mb-2 block text-sm">
                  <span className="mb-1 block font-medium text-slate-700">Client CPI shown to the vendor (% of the real client CPI)</span>
                  <input type="number" min={0} max={100} step="0.5" className={`${ui.input} w-32`} value={edit.shownClientCpiPct} onChange={(e) => setEdit({ ...edit, shownClientCpiPct: Number(e.target.value) })} />
                </label>
              ) : null}
              <label className="block text-sm">
                <span className="mb-1 block font-medium text-slate-700">
                  Vendor CPI (% of {edit.cpiMode === "SHARED" ? "the shown client CPI" : "the client CPI"}) – leave blank for the default {defaultPct}%
                </span>
                <input type="number" min={0} max={100} step="0.5" className={`${ui.input} w-32`} value={edit.payoutPct ?? ""} placeholder={defaultPct} onChange={(e) => setEdit({ ...edit, payoutPct: e.target.value === "" ? null : Number(e.target.value) })} />
              </label>
              <p className="mt-2 text-xs text-slate-500">
                Example with a US$4.00 client CPI:{" "}
                {edit.cpiMode === "SHARED"
                  ? `vendor sees US$${((4 * edit.shownClientCpiPct) / 100).toFixed(2)} client CPI and gets US$${(((4 * edit.shownClientCpiPct) / 100) * (edit.payoutPct ?? Number(defaultPct)) / 100).toFixed(2)}`
                  : `vendor gets US$${((4 * (edit.payoutPct ?? Number(defaultPct))) / 100).toFixed(2)} and never sees the client CPI`}
                .
              </p>
            </div>
            <label className="block text-sm">
              <span className="mb-1 block font-medium text-slate-700">Webhook URL (optional, https)</span>
              <input className={`${ui.input} w-full`} placeholder="https://vendor.com/opinion-elite/webhook" value={edit.webhookUrl} onChange={(e) => setEdit({ ...edit, webhookUrl: e.target.value })} />
            </label>
            <label className="block text-sm">
              <span className="mb-1 block font-medium text-slate-700">S2S postback URL (optional)</span>
              <input
                className={`${ui.input} w-full font-mono text-xs`}
                placeholder="https://vendor.com/pb?uid=[identifier]&status=[status]&reason=[reason]&pid=[project_id]&cpi=[cpi]"
                value={edit.postbackUrl ?? ""}
                onChange={(e) => setEdit({ ...edit, postbackUrl: e.target.value })}
              />
              <span className="mt-1 block text-xs text-slate-500">
                We call this URL from our server on every outcome, signed with &hash= (their secret). Must contain [identifier].
              </span>
            </label>
          </div>
        </Modal>
      ) : null}
    </div>
  );
}

export default function ApiVendorsPage() {
  return <ApiShell tab="vendors">{() => <Vendors />}</ApiShell>;
}
