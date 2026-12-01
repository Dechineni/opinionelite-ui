// FILE: src/app/(app)/api-module/recon/page.tsx
"use client";
export const runtime = "edge";

import React, { useState } from "react";
import ApiShell, { api, fmt, ui } from "../ApiShell";

type Result = {
  received: number; matched: number; approved: number; rejected: number;
  unmatched: string[]; unmatchedCount: number; surveys: Array<{ code: string; approved: number }>;
};

async function readFileIds(file: File): Promise<string[]> {
  if (/\.xlsx?$/i.test(file.name)) {
    const mod: any = await import("xlsx-js-style");
    const XLSX: any = mod.default ?? mod;
    const wb = XLSX.read(await file.arrayBuffer(), { type: "array" });
    const rows: any[][] = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: false });
    return rows.map((r) => String(r?.[0] ?? "").trim()).filter(Boolean);
  }
  return (await file.text()).split(/[\r\n,;\t]+/).map((s) => s.trim()).filter(Boolean);
}

function Recon({ clientId, clientName }: { clientId: string; clientName: string }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [allProjects, setAllProjects] = useState(false);

  const ids = text.split(/[\r\n,;\t ]+/).map((s) => s.trim()).filter(Boolean);

  const run = async () => {
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      setResult(await api<Result>("/api/api-module/recon", { method: "POST", body: JSON.stringify({ ids, clientId, scope: allProjects ? "all" : "api" }) }));
    } catch (e: any) {
      setError(String(e.message || e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <section className={ui.card}>
        <h2 className={ui.h2}>Reconcile API surveys</h2>
        <p className="mb-3 text-sm text-slate-600">
          Paste or upload the IDs the client approved (our ID or the respondent ID). Each one is matched to its survey and
          supplier. Surveys can still be live: only completes up to the client&apos;s latest approved one are judged, and newer
          completes stay pending. API vendors get the result in their reconciliation feed (and webhook). {clientId ? <>Lookup limited to <b>{clientName}</b>.</> : "Choose a client at the top to limit the lookup to one client."}
        </p>
        <textarea
          className={`${ui.input} h-56 w-full font-mono text-xs`}
          placeholder="One ID per line"
          value={text}
          onChange={(e) => setText(e.target.value)}
          aria-label="Approved IDs"
        />
        <div className="mt-2 flex items-center gap-2">
          <label className={`${ui.btn} cursor-pointer`}>
            Upload file
            <input type="file" accept=".txt,.csv,.xlsx,.xls" className="hidden" onChange={async (e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (f) setText((await readFileIds(f)).join("\n"));
            }} />
          </label>
          <span className="text-sm text-slate-600">{fmt(ids.length)} IDs</span>
          <label className="ml-3 flex items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" className="h-4 w-4 accent-emerald-600" checked={allProjects} onChange={(e) => setAllProjects(e.target.checked)} />
            Include regular projects (not only client API surveys)
          </label>
          <button type="button" className={`${ui.btnPrimary} ml-auto`} disabled={busy || ids.length === 0} onClick={run}>
            {busy ? "Reconciling…" : "Reconcile"}
          </button>
        </div>
        {error ? <p className="mt-2 text-sm text-red-600">{error}</p> : null}
      </section>

      {result ? (
        <section className={ui.card}>
          <h2 className={ui.h2}>Result</h2>
          <div className="mb-3 grid grid-cols-2 gap-3 md:grid-cols-4 text-sm">
            <div><div className="text-xl font-semibold">{fmt(result.received)}</div><div className="text-slate-500">IDs received</div></div>
            <div><div className="text-xl font-semibold">{fmt(result.approved)}</div><div className="text-slate-500">completes approved</div></div>
            <div><div className="text-xl font-semibold">{fmt(result.rejected)}</div><div className="text-slate-500">completes rejected (not in the list)</div></div>
            <div><div className="text-xl font-semibold">{fmt(result.unmatchedCount)}</div><div className="text-slate-500">IDs not found</div></div>
          </div>
          {result.surveys.length ? (
            <p className="mb-2 text-sm text-slate-700">Surveys: {result.surveys.map((s) => `${s.code} (${s.approved})`).join(", ")}</p>
          ) : null}
          {result.unmatched.length ? (
            <details className="text-sm">
              <summary className="cursor-pointer text-slate-700">IDs not found ({fmt(result.unmatchedCount)})</summary>
              <pre className="mt-2 max-h-60 overflow-auto rounded bg-slate-50 p-2 text-xs">{result.unmatched.join("\n")}</pre>
            </details>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}

export default function ApiReconPage() {
  return (
    <ApiShell tab="recon">
      {({ clientId, clients }) => <Recon clientId={clientId} clientName={clients.find((c) => c.id === clientId)?.name ?? ""} />}
    </ApiShell>
  );
}
