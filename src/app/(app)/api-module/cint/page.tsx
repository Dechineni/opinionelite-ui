// FILE: src/app/(app)/api-module/cint/page.tsx
"use client";
export const runtime = "edge";

import React, { useCallback, useEffect, useState } from "react";
import ApiShell, { api, ui } from "../ApiShell";

type Settings = {
  clientId: string;
  accountId: string;
  businessUnitId: string;
  projectManagerId: string;
  securityClientId: string;
  supplierCode: string;
  currency: string;
  validateOnEntry: boolean;
  hasClientSecret: boolean;
  hasS2sApiKey: boolean;
};
type LogRow = { rid: string; outcome: string | null; s2s: number | null; httpStatus: number | null; ok: boolean; note?: string; at: string };
type Resp = {
  settings: Settings;
  missing: { api: string[]; s2s: string[] };
  supplier: { code: string; name: string } | null;
  log: LogRow[];
  returnLinks: Record<string, string>;
};

const FIELDS: { key: keyof Settings | "clientSecret" | "s2sApiKey"; label: string; secret?: boolean; hint?: string }[] = [
  { key: "clientId", label: "Client ID" },
  { key: "clientSecret", label: "Client secret", secret: true },
  { key: "accountId", label: "Account ID" },
  { key: "businessUnitId", label: "Business unit ID" },
  { key: "projectManagerId", label: "Project manager ID" },
  { key: "currency", label: "Business unit currency", hint: "e.g. USD, GBP, EUR (CPI currency on Cint)" },
  { key: "s2sApiKey", label: "S2S API key", secret: true, hint: "for reporting outcomes (Complete / Term / OQ / Quality)" },
  { key: "securityClientId", label: "Security client ID", hint: "set on each target group so S2S applies" },
];

const S2S_NAME: Record<number, string> = { 5: "Complete", 2: "Screenout", 3: "Quota full", 4: "Quality" };

function CintSettings() {
  const [data, setData] = useState<Resp | null>(null);
  const [form, setForm] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const load = useCallback(async () => {
    try {
      const j = await api<Resp>("/api/cint/settings");
      setData(j);
      const f: Record<string, string> = {};
      for (const fld of FIELDS) f[fld.key] = fld.secret ? "" : String((j.settings as any)[fld.key] ?? "");
      setForm(f);
    } catch (e: any) {
      setMsg({ ok: false, text: e?.message || "Could not load Cint settings." });
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const run = async (fn: () => Promise<string>) => {
    setBusy(true);
    setMsg(null);
    try {
      setMsg({ ok: true, text: await fn() });
      await load();
    } catch (e: any) {
      setMsg({ ok: false, text: e?.message || "Something went wrong." });
    } finally {
      setBusy(false);
    }
  };

  const save = () =>
    run(async () => {
      await api("/api/cint/settings", { method: "PUT", body: JSON.stringify(form) });
      return "Saved.";
    });
  const test = () =>
    run(async () => {
      const j = await api<any>("/api/cint/settings", { method: "POST", body: JSON.stringify({ action: "test" }) });
      const names = (j.units || []).map((u: any) => `${u.name || u.id}${u.currency ? ` (${u.currency})` : ""}`).join(", ");
      return `Connected to Cint.${j.businessUnitFound ? " Your business unit was found." : " Note: the business unit ID wasn't in the account's list."} Business units: ${names || "none returned"}`;
    });
  const [users, setUsers] = useState<{ id: string; name: string; email: string }[] | null>(null);
  const findUsers = () =>
    run(async () => {
      const j = await api<any>("/api/cint/settings", { method: "POST", body: JSON.stringify({ action: "users" }) });
      setUsers(j.users || []);
      return `${(j.users || []).length} user(s) on your Cint account. Click one to use it as the project manager.`;
    });
  const setupSupplier = () =>
    run(async () => {
      const j = await api<any>("/api/cint/settings", { method: "POST", body: JSON.stringify({ action: "setup-supplier" }) });
      return `Cint supplier ${j.supplierCode} is set up. Its exit links report every outcome to Cint.`;
    });

  if (!data) return <div className={ui.card}>{msg ? <span className="text-rose-700">{msg.text}</span> : "Loading…"}</div>;

  const s = data.settings;
  return (
    <div className="space-y-5">
      <section className={ui.card}>
        <h2 className={ui.h2}>Cint Exchange (buy sample)</h2>
        <p className="mb-4 text-sm text-slate-600">
          Enter the values from your Cint API Starter Kit. Secrets are stored on the server and never shown again; leave a secret box
          empty to keep the saved one. Projects then get a <b>Cint</b> panel to check feasibility, launch and close target groups, and every
          Cint respondent&apos;s outcome is reported to Cint server-to-server.
        </p>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {FIELDS.map((f) => (
            <label key={f.key} className="block text-sm">
              <span className="mb-1 block font-medium text-slate-700">
                {f.label}
                {f.secret && (
                  <span className={`ml-2 text-xs ${(f.key === "clientSecret" ? s.hasClientSecret : s.hasS2sApiKey) ? "text-emerald-700" : "text-amber-700"}`}>
                    {(f.key === "clientSecret" ? s.hasClientSecret : s.hasS2sApiKey) ? "saved" : "not set"}
                  </span>
                )}
              </span>
              <input
                type={f.secret ? "password" : "text"}
                autoComplete="off"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                placeholder={f.secret ? "••••••••  (leave empty to keep)" : ""}
                value={form[f.key] ?? ""}
                onChange={(e) => setForm((x) => ({ ...x, [f.key]: e.target.value }))}
                disabled={busy}
              />
              {f.hint && <span className="mt-1 block text-xs text-slate-500">{f.hint}</span>}
            </label>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <button onClick={save} disabled={busy} className="rounded-md bg-teal-600 px-4 py-2 text-sm font-medium text-white hover:bg-teal-700 disabled:opacity-40">
            Save
          </button>
          <button onClick={test} disabled={busy} className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40">
            Test connection
          </button>
          <button onClick={findUsers} disabled={busy} className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40">
            Find project manager ID
          </button>
          <button onClick={setupSupplier} disabled={busy} className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40">
            {data.supplier ? `Update Cint supplier (${data.supplier.code})` : "Set up Cint supplier"}
          </button>
        </div>
        {users && users.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {users.map((u) => (
              <button
                key={u.id}
                type="button"
                onClick={() => setForm((x) => ({ ...x, projectManagerId: u.id }))}
                className={`rounded border px-2 py-1 text-xs ${form.projectManagerId === u.id ? "border-teal-600 bg-teal-50 text-teal-800" : "border-slate-300 text-slate-700 hover:bg-slate-50"}`}
              >
                {u.name || u.email || u.id} <span className="font-mono text-slate-400">{u.id}</span>
              </button>
            ))}
          </div>
        )}
        {msg && <div className={`mt-3 rounded-md px-3 py-2 text-sm ${msg.ok ? "bg-emerald-50 text-emerald-800" : "bg-rose-50 text-rose-700"}`}>{msg.text}</div>}
        {(data.missing.api.length > 0 || data.missing.s2s.length > 0) && (
          <div className="mt-3 rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-800">
            Still needed: {[...data.missing.api, ...data.missing.s2s].join(", ")}
          </div>
        )}
      </section>

      <section className={ui.card}>
        <h2 className={ui.h2}>Cint supplier exit links</h2>
        <p className="mb-2 text-sm text-slate-600">
          The Cint supplier&apos;s five exit links point here. Each reports the respondent&apos;s outcome to Cint (Complete 5, Screenout 2, Quota
          full 3, Quality 4) and then sends them back to Cint. Only the outcome Opinion Elite recorded counts, so a Complete can&apos;t be faked
          from a link.
        </p>
        <div className="space-y-1 font-mono text-xs text-slate-600">
          {Object.entries(data.returnLinks).map(([k, v]) => (
            <div key={k}>
              <span className="inline-block w-32 text-slate-500">{k}</span>
              {v}
            </div>
          ))}
        </div>
      </section>

      <section className={ui.card}>
        <h2 className={ui.h2}>Outcomes reported to Cint (latest 100)</h2>
        {data.log.length === 0 ? (
          <div className="text-sm text-slate-500">None yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className={ui.table}>
              <thead className={ui.thead}>
                <tr>
                  <th className={ui.th}>Time</th>
                  <th className={ui.th}>RID</th>
                  <th className={ui.th}>Outcome</th>
                  <th className={ui.th}>Sent as</th>
                  <th className={ui.th}>Cint reply</th>
                  <th className={ui.th}>Note</th>
                </tr>
              </thead>
              <tbody>
                {data.log.map((l, i) => (
                  <tr key={i} className="border-t">
                    <td className={ui.td}>{new Date(l.at).toLocaleString()}</td>
                    <td className={`${ui.td} font-mono text-xs`}>{l.rid}</td>
                    <td className={ui.td}>{l.outcome || "—"}</td>
                    <td className={ui.td}>{l.s2s != null ? `${l.s2s} ${S2S_NAME[l.s2s] || ""}` : "—"}</td>
                    <td className={`${ui.td} ${l.ok ? "text-emerald-700" : "text-rose-700"}`}>{l.httpStatus ?? "—"}</td>
                    <td className={`${ui.td} max-w-xs truncate text-xs text-slate-500`}>{l.note || ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

export default function ApiCintPage() {
  return <ApiShell tab="cint">{() => <CintSettings />}</ApiShell>;
}
