// FILE: src/app/(app)/projects/projectdetail/RecontactLinksPanel.tsx
// "Recontact-1": upload the client's survey link for each respondent ID.
"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Upload, Search, Trash2, Download } from "lucide-react";
import { parseRecontactRows, type ParsedRecontact } from "@/lib/recontact-links";
import { readXlsxFirstSheet } from "@/lib/xlsx-lite";

type Item = { recid: string; url: string; firstUsedAt: string | null; sessionId: string | null; result: string | null };
type Warnings = {
  turnedAway: { reason: string; count: number }[];
  suppliersMissingRecid: string[];
  notBackAfter2h: number;
};
type Data = { total: number; used: number; completed: number; items: Item[]; warnings?: Warnings };

const REASON_TEXT: Record<string, string> = {
  NOT_IN_RECONTACT_LIST: "respondent ID not on your list",
  NO_RECONTACT_ID: "no respondent ID (recid) in the supplier link",
  RECONTACT_ALREADY_DONE: "already completed before",
  NO_UNIQUE_LINK_LEFT: "unique-link pool empty",
  COUNTRY_NOT_IN_STUDY: "country not in the study",
  NO_COUNTRY: "country not detected",
  NO_SURVEY_LINK: "no client link",
  DUPLICATE_IP: "same IP already entered",
  BLOCKED_IP: "blocked IP",
  SECURITY_GROUP: "security group",
  PRESCREEN_FAIL: "did not qualify on pre-screen",
};

const RESULT_LABEL: Record<string, string> = {
  COMPLETE: "Complete", TERMINATE: "Terminate", OVERQUOTA: "Over quota", QUALITYTERM: "Quality term", CLOSE: "Closed",
};

export default function RecontactLinksPanel({ projectId }: { projectId: string }) {
  const api = `/api/projects/${encodeURIComponent(projectId)}/recontact-links`;
  const [data, setData] = useState<Data | null>(null);
  const [q, setQ] = useState("");
  const [parsed, setParsed] = useState<ParsedRecontact | null>(null);
  const [fileName, setFileName] = useState("");
  const [paste, setPaste] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const load = useCallback(async () => {
    try {
      const r = await fetch(`${api}?q=${encodeURIComponent(q)}`, { cache: "no-store" });
      const j = await r.json();
      if (!r.ok || j?.error) throw new Error(j?.error || "Could not load");
      setData(j);
    } catch (e: any) {
      setMsg({ ok: false, text: e?.message || "Could not load the respondent links." });
    }
  }, [api, q]);

  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);

  async function onFile(f: File | null) {
    setMsg(null);
    setParsed(null);
    if (!f) return;
    setFileName(f.name);
    try {
      const rows = /\.xlsx$/i.test(f.name)
        ? parseRecontactRows(await readXlsxFirstSheet(await f.arrayBuffer()))
        : parseRecontactRows(await f.text());
      setParsed(rows);
      if (!rows.rows.length) setMsg({ ok: false, text: "No rows found. Each row needs a respondent ID and a link starting with http." });
    } catch (e: any) {
      setMsg({ ok: false, text: `Could not read ${f.name}: ${e?.message || e}. Save it as .xlsx or .csv and try again.` });
    }
  }

  function onPaste(text: string) {
    setPaste(text);
    setFileName("");
    setParsed(text.trim() ? parseRecontactRows(text) : null);
  }

  async function upload() {
    if (!parsed?.rows.length) return;
    setBusy(true);
    setMsg(null);
    try {
      const r = await fetch(api, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ rows: parsed.rows }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || j?.error) throw new Error(j?.error || "Upload failed");
      setMsg({ ok: true, text: `Added ${j.added}, updated ${j.updated}${j.invalid ? `, ${j.invalid} invalid skipped` : ""}.` });
      setParsed(null);
      setPaste("");
      setFileName("");
      await load();
    } catch (e: any) {
      setMsg({ ok: false, text: e?.message || "Upload failed" });
    } finally {
      setBusy(false);
    }
  }

  async function remove(query: string, confirmText: string) {
    if (!window.confirm(confirmText)) return;
    setBusy(true);
    try {
      const r = await fetch(`${api}?${query}`, { method: "DELETE" });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || j?.error) throw new Error(j?.error || "Remove failed");
      setMsg({ ok: true, text: `Removed ${j.removed}.` });
      await load();
    } catch (e: any) {
      setMsg({ ok: false, text: e?.message || "Remove failed" });
    } finally {
      setBusy(false);
    }
  }

  function downloadCsv() {
    if (!data) return;
    const esc = (v: string | null) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const lines = ["respondent_id,link,used_at,session_id,result", ...data.items.map((i) => [i.recid, i.url, i.firstUsedAt, i.sessionId, i.result].map(esc).join(","))];
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([lines.join("\n")], { type: "text/csv" }));
    a.download = `recontact-links-${projectId}.csv`;
    a.click();
  }

  return (
    <section className="mt-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-1 flex items-center justify-between gap-3">
        <h3 className="text-base font-semibold text-slate-900">Respondent links (Recontact-1)</h3>
        {data && (
          <div className="flex gap-2 text-xs">
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-slate-700">Uploaded {data.total}</span>
            <span className="rounded-full bg-sky-50 px-2.5 py-0.5 text-sky-700">Used {data.used}</span>
            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-emerald-700">Completed {data.completed}</span>
          </div>
        )}
      </div>
      <p className="mb-4 text-sm text-slate-600">
        Upload the client&apos;s link for each respondent ID (Excel .xlsx, .csv, or paste two columns from Excel). The
        supplier sends their session ID as <code className="rounded bg-slate-100 px-1">id</code> and your respondent ID as{" "}
        <code className="rounded bg-slate-100 px-1">recid</code>; each respondent goes to their own link, and the supplier
        gets their session ID back on return. Respondent IDs not on the list go back to the supplier as closed.
        The Single / Multi link setting above is not used for Recontact-1 projects.
      </p>

      {data?.warnings &&
        (data.warnings.turnedAway.length > 0 || data.warnings.suppliersMissingRecid.length > 0 || data.warnings.notBackAfter2h > 0) && (
          <div className="mb-4 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">
            <div className="mb-1 font-semibold">Check before sending more sample</div>
            <ul className="list-disc space-y-0.5 pl-5">
              {data.warnings.suppliersMissingRecid.length > 0 && (
                <li>
                  Supplier link without <code>recid=</code>: {data.warnings.suppliersMissingRecid.join(", ")}. Re-save the supplier on
                  Supplier Mapping so its link carries the respondent ID.
                </li>
              )}
              {data.warnings.turnedAway.map((t) => (
                <li key={t.reason}>
                  {t.count} respondent{t.count === 1 ? "" : "s"} turned away: {REASON_TEXT[t.reason] || t.reason}
                </li>
              ))}
              {data.warnings.notBackAfter2h > 0 && (
                <li>
                  {data.warnings.notBackAfter2h} respondent{data.warnings.notBackAfter2h === 1 ? "" : "s"} sent to the client over 2 hours ago
                  with no result back yet. If the client shows completes, check the client&apos;s return link.
                </li>
              )}
            </ul>
          </div>
        )}

      <div className="grid gap-3 md:grid-cols-2">
        <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-slate-300 p-4 text-sm text-slate-600 hover:bg-slate-50">
          <Upload className="h-5 w-5 text-emerald-600" />
          <span>{fileName ? fileName : "Choose a file (.xlsx or .csv)"}</span>
          <input type="file" accept=".xlsx,.csv,.txt,.tsv" className="hidden" onChange={(e) => onFile(e.target.files?.[0] ?? null)} disabled={busy} />
        </label>
        <textarea
          value={paste}
          onChange={(e) => onPaste(e.target.value)}
          placeholder={"Or paste here (respondent ID, link):\nR-1001\thttps://client.example/s?id=abc\nR-1002\thttps://client.example/s?id=def"}
          className="h-[104px] w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
          disabled={busy}
        />
      </div>

      {parsed && (
        <div className="mt-3 flex flex-wrap items-center gap-3 rounded-lg bg-slate-50 px-3 py-2 text-sm">
          <span>
            Ready: <b>{parsed.rows.length}</b> respondent{parsed.rows.length === 1 ? "" : "s"}
            {parsed.duplicates ? `, ${parsed.duplicates} repeated ID${parsed.duplicates === 1 ? "" : "s"} (last link kept)` : ""}
            {parsed.skipped ? `, ${parsed.skipped} row${parsed.skipped === 1 ? "" : "s"} skipped (no ID or no link)` : ""}
          </span>
          {parsed.rows[0] && <span className="truncate text-xs text-slate-500">e.g. {parsed.rows[0].recid} → {parsed.rows[0].url}</span>}
          <button
            type="button"
            onClick={upload}
            disabled={busy || !parsed.rows.length}
            className="ml-auto rounded-lg bg-emerald-600 px-4 py-1.5 font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
          >
            {busy ? "Uploading…" : "Upload"}
          </button>
        </div>
      )}
      {msg && <div className={`mt-2 text-sm ${msg.ok ? "text-emerald-700" : "text-red-600"}`}>{msg.text}</div>}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a respondent ID" className="rounded-lg border border-slate-300 py-2 pl-8 pr-3 text-sm" />
        </div>
        <button type="button" onClick={downloadCsv} disabled={!data?.items.length} className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-2 text-sm hover:bg-slate-50 disabled:opacity-50">
          <Download className="h-4 w-4" /> Download shown
        </button>
        <button
          type="button"
          onClick={() => remove("unused=1", "Remove every respondent link nobody has used yet?")}
          disabled={busy || !data || data.total === data.used}
          className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-3 py-2 text-sm text-red-700 hover:bg-red-50 disabled:opacity-50"
        >
          <Trash2 className="h-4 w-4" /> Remove unused
        </button>
      </div>

      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-left text-xs uppercase text-slate-500">
              <th className="py-2 pr-3">Respondent ID</th>
              <th className="py-2 pr-3">Client link</th>
              <th className="py-2 pr-3">Session ID</th>
              <th className="py-2 pr-3">Result</th>
              <th className="py-2"></th>
            </tr>
          </thead>
          <tbody>
            {(data?.items || []).map((i) => (
              <tr key={i.recid} className="border-b border-slate-100">
                <td className="py-1.5 pr-3 font-mono text-xs">{i.recid}</td>
                <td className="max-w-[360px] truncate py-1.5 pr-3 text-xs text-slate-600" title={i.url}>{i.url}</td>
                <td className="py-1.5 pr-3 font-mono text-xs">{i.sessionId || "—"}</td>
                <td className="py-1.5 pr-3 text-xs">{i.result ? RESULT_LABEL[i.result] || i.result : i.firstUsedAt ? "In survey" : "Not used"}</td>
                <td className="py-1.5 text-right">
                  <button
                    type="button"
                    onClick={() => remove(`recid=${encodeURIComponent(i.recid)}`, `Remove respondent ${i.recid}?`)}
                    className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-red-600"
                    aria-label={`Remove ${i.recid}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </td>
              </tr>
            ))}
            {data && data.items.length === 0 && (
              <tr>
                <td colSpan={5} className="py-4 text-center text-sm text-slate-500">{q ? "No respondent ID matches." : "No respondent links yet."}</td>
              </tr>
            )}
          </tbody>
        </table>
        {data && data.total > data.items.length && !q && (
          <p className="mt-2 text-xs text-slate-500">Showing the first {data.items.length} of {data.total}. Search to find others.</p>
        )}
      </div>
    </section>
  );
}
