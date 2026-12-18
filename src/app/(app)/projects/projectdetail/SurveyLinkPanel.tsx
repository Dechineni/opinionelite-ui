// src/app/(app)/projects/projectdetail/SurveyLinkPanel.tsx
"use client";
export const runtime = "edge";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ExternalLink, Copy, RotateCcw, Edit3, Save, Plus, X, Trash2, Upload } from "lucide-react";
import { COUNTRIES } from "@/data/countries";

type Props = { projectId: string };

type CountryRow = { countryCode: string; primary?: boolean; liveUrl: string; testUrl: string };
type PoolRow = { country: string | null; total: number; used: number; left: number };
type State = {
  projectType?: string | null;
  type: "single" | "multi";
  liveUrl: string;
  testUrl: string;
  primaryCountry: string | null;
  countryLinkMode: "SHARED" | "PER_COUNTRY";
  countries: CountryRow[];
  pool: PoolRow[];
};

const EMPTY: State = {
  type: "single",
  liveUrl: "",
  testUrl: "",
  primaryCountry: null,
  countryLinkMode: "SHARED",
  countries: [],
  pool: [],
};

const countryName = (code: string | null) =>
  code ? COUNTRIES.find((c) => c.code === code)?.name || code : "Any country";

const Label = ({ children }: { children: React.ReactNode }) => (
  <div className="mb-1 text-sm font-semibold text-slate-800">{children}</div>
);
const Input = (props: React.InputHTMLAttributes<HTMLInputElement>) => (
  <input
    {...props}
    className={[
      "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none",
      "focus:ring-2 focus:ring-emerald-500/30",
      props.className || "",
    ].join(" ")}
  />
);
const Card = ({ title, right, children }: { title: string; right?: React.ReactNode; children: React.ReactNode }) => (
  <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
    <div className="mb-4 flex flex-wrap items-center gap-3">
      <div className="text-lg font-semibold text-slate-800">{title}</div>
      <div className="ml-auto flex items-center gap-2">{right}</div>
    </div>
    {children}
  </section>
);

export default function SurveyLinkPanel({ projectId }: Props) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [data, setData] = useState<State>(EMPTY);
  const [form, setForm] = useState<State>(EMPTY);
  const isRecontact1 = data.projectType === "Recontact-1";
  const [editMode, setEditMode] = useState(false);
  const [addCountry, setAddCountry] = useState("");

  const load = useCallback(async () => {
    const r = await fetch(`/api/projects/${projectId}/survey-links`, { cache: "no-store" });
    if (!r.ok) throw new Error((await r.json().catch(() => null))?.error || "Failed to load survey links");
    const d = (await r.json()) as State;
    setData(d);
    return d;
  }, [projectId]);

  useEffect(() => {
    (async () => {
      setLoading(true);
      setErr(null);
      try {
        const d = await load();
        setForm(d);
        const configured = d.type === "multi" || !!d.liveUrl || d.countries.some((c) => c.liveUrl);
        setEditMode(!configured);
      } catch (e: any) {
        setErr(e?.message || "Failed to load survey links");
      } finally {
        setLoading(false);
      }
    })();
  }, [load]);

  const multiCountry = form.countries.length > 1;
  const perCountry = multiCountry && form.countryLinkMode === "PER_COUNTRY";

  const canSave = useMemo(() => {
    if (form.type === "multi") return true;
    if (perCountry) return form.countries.every((c) => c.liveUrl.trim() || form.liveUrl.trim());
    return form.liveUrl.trim().length > 0;
  }, [form, perCountry]);

  const onSave = async () => {
    if (!canSave) return;
    setSaving(true);
    setErr(null);
    try {
      const r = await fetch(`/api/projects/${projectId}/survey-links`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (!r.ok) throw new Error((await r.json().catch(() => null))?.error || "Save failed");
      const d = (await r.json()) as State;
      setData(d);
      setForm(d);
      setEditMode(false);
    } catch (e: any) {
      setErr(e?.message || "Save failed");
    } finally {
      setSaving(false);
    }
  };

  const setCountry = (code: string, patch: Partial<CountryRow>) =>
    setForm((s) => ({ ...s, countries: s.countries.map((c) => (c.countryCode === code ? { ...c, ...patch } : c)) }));

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {}
  };

  if (loading) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="text-sm text-slate-600">Loading…</div>
      </div>
    );
  }

  const view = editMode ? form : data;
  const viewMulti = view.countries.length > 1;
  const viewPerCountry = viewMulti && view.countryLinkMode === "PER_COUNTRY";

  return (
    <div className="space-y-4">
      <Card
        title="Client survey links"
        right={
          editMode ? (
            <button
              onClick={() => {
                setForm(data);
                setEditMode(false);
              }}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm hover:bg-slate-50"
            >
              <RotateCcw size={16} /> Cancel
            </button>
          ) : (
            <>
              {data.testUrl && (
                <a
                  // opens through our route so the link is signed when the client requires it
                  href={`/api/projects/${encodeURIComponent(projectId)}/survey-test`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 rounded-lg border border-emerald-600 px-3 py-2 text-sm font-medium text-emerald-700 hover:bg-emerald-50"
                >
                  Test Survey <ExternalLink size={16} />
                </a>
              )}
              <button
                onClick={() => {
                  setForm(data);
                  setEditMode(true);
                }}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm hover:bg-slate-50"
              >
                <Edit3 size={16} /> Edit
              </button>
            </>
          )
        }
      >
        {/* Link type (not for Recontact-1: each respondent has their own link) */}
        {isRecontact1 ? (
          <div className="mb-5 rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-sm text-sky-800">
            Recontact-1 project: each respondent goes to their own client link from <b>Respondent links</b> below.
            The live link here is optional and not used for respondents.
          </div>
        ) : (
          <>
        <div className="mb-5 grid gap-2 sm:grid-cols-2">
          {(
            [
              ["single", "Single link", "Every respondent goes to the same client link."],
              ["multi", "Multi link", "The client gave a list of unique links: each respondent gets the next unused one."],
            ] as const
          ).map(([v, title, hint]) => (
            <label
              key={v}
              className={`flex cursor-pointer gap-3 rounded-lg border p-3 text-sm ${
                view.type === v ? "border-emerald-500 bg-emerald-50/50" : "border-slate-200"
              } ${editMode ? "" : "pointer-events-none"}`}
            >
              <input type="radio" checked={view.type === v} onChange={() => setForm((s) => ({ ...s, type: v }))} disabled={!editMode} />
              <span>
                <span className="font-medium text-slate-900">{title}</span>
                <span className="block text-xs text-slate-500">{hint}</span>
              </span>
            </label>
          ))}
        </div>
          </>
        )}

        {/* Countries */}
        <div className="mb-5">
          <Label>Countries in this study</Label>
          <div className="flex flex-wrap items-center gap-2">
            {view.countries.length === 0 ? <span className="text-sm text-slate-400">Set the project country first</span> : null}
            {view.countries.map((c) => (
              <span key={c.countryCode} className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-sm">
                <span className="font-mono text-xs text-slate-500">{c.countryCode}</span>
                {countryName(c.countryCode)}
                {c.primary ? <span className="text-xs text-slate-400">(project country)</span> : null}
                {editMode && !c.primary ? (
                  <button
                    type="button"
                    aria-label={`Remove ${c.countryCode}`}
                    onClick={() => setForm((s) => ({ ...s, countries: s.countries.filter((x) => x.countryCode !== c.countryCode) }))}
                    className="text-slate-400 hover:text-red-600"
                  >
                    <X size={14} />
                  </button>
                ) : null}
              </span>
            ))}
            {editMode && view.countries.length > 0 ? (
              <span className="inline-flex items-center gap-1">
                <select
                  value={addCountry}
                  onChange={(e) => setAddCountry(e.target.value)}
                  className="rounded-lg border border-slate-300 px-2 py-1.5 text-sm"
                >
                  <option value="">Add a country…</option>
                  {COUNTRIES.filter((c) => !form.countries.some((x) => x.countryCode === c.code)).map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={!addCountry}
                  onClick={() => {
                    setForm((s) => ({ ...s, countries: [...s.countries, { countryCode: addCountry, liveUrl: "", testUrl: "" }] }));
                    setAddCountry("");
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2 py-1.5 text-sm hover:bg-slate-50 disabled:opacity-50"
                >
                  <Plus size={14} /> Add
                </button>
              </span>
            ) : null}
          </div>
          {viewMulti ? (
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {(
                [
                  ["SHARED", "One client link for all countries"],
                  ["PER_COUNTRY", "A client link per country"],
                ] as const
              ).map(([v, title]) => (
                <label key={v} className={`flex items-center gap-2 text-sm ${editMode ? "" : "pointer-events-none"}`}>
                  <input
                    type="radio"
                    checked={view.countryLinkMode === v}
                    onChange={() => setForm((s) => ({ ...s, countryLinkMode: v }))}
                    disabled={!editMode}
                  />
                  {title}
                </label>
              ))}
              <p className="text-xs text-slate-500 sm:col-span-2">
                Respondents from a country not in this list go back to their supplier as &quot;survey closed&quot;. The country comes from a
                per-country supplier link, or is detected from the respondent&apos;s internet connection.
              </p>
            </div>
          ) : null}
        </div>

        {/* Links */}
        {editMode ? (
          <div className="grid gap-5">
            {!perCountry ? (
              <>
                {form.type === "single" ? (
                  <div>
                    <Label>{isRecontact1 ? "Live (not used)" : "Live*"}</Label>
                    <Input placeholder="https://…" inputMode="url" value={form.liveUrl} onChange={(e) => setForm((s) => ({ ...s, liveUrl: e.target.value }))} />
                    <div className="mt-1 text-xs text-slate-500">Link eg. https://opinion-elite.com/entry?rid=[identifier]</div>
                  </div>
                ) : null}
                <div>
                  <Label>Test</Label>
                  <Input placeholder="https://…" inputMode="url" value={form.testUrl} onChange={(e) => setForm((s) => ({ ...s, testUrl: e.target.value }))} />
                </div>
              </>
            ) : (
              form.countries.map((c) => (
                <div key={c.countryCode} className="rounded-lg border border-slate-200 p-3">
                  <div className="mb-2 text-sm font-semibold text-slate-800">
                    {countryName(c.countryCode)} <span className="font-mono text-xs text-slate-500">{c.countryCode}</span>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {form.type === "single" ? (
                      <div>
                        <Label>{isRecontact1 ? "Live (not used)" : "Live*"}</Label>
                        <Input placeholder="https://…" value={c.liveUrl} onChange={(e) => setCountry(c.countryCode, { liveUrl: e.target.value })} />
                      </div>
                    ) : null}
                    <div>
                      <Label>Test</Label>
                      <Input placeholder="https://…" value={c.testUrl} onChange={(e) => setCountry(c.countryCode, { testUrl: e.target.value })} />
                    </div>
                  </div>
                </div>
              ))
            )}
            {form.type === "multi" ? (
              <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
                Save first, then add the client&apos;s unique links below{perCountry ? " for each country" : ""}.
              </p>
            ) : null}
          </div>
        ) : (
          <div>
            {!viewPerCountry ? (
              <>
                {view.type === "single" ? <Row label={isRecontact1 ? "Live (not used)" : "Live*"} url={view.liveUrl} onCopy={() => copy(view.liveUrl)} /> : null}
                <Row label="Test" url={view.testUrl} onCopy={() => copy(view.testUrl)} />
              </>
            ) : (
              view.countries.map((c) => (
                <div key={c.countryCode} className="mt-4 border-t border-slate-100 pt-3">
                  <div className="text-sm font-semibold text-slate-800">
                    {countryName(c.countryCode)} <span className="font-mono text-xs text-slate-500">{c.countryCode}</span>
                  </div>
                  {view.type === "single" ? <Row label={isRecontact1 ? "Live (not used)" : "Live*"} url={c.liveUrl || view.liveUrl} onCopy={() => copy(c.liveUrl || view.liveUrl)} /> : null}
                  <Row label="Test" url={c.testUrl} onCopy={() => copy(c.testUrl)} />
                </div>
              ))
            )}
          </div>
        )}

        {err && <div className="mt-4 rounded-md bg-rose-50 px-3 py-2 text-sm text-rose-700">{err}</div>}

        {editMode ? (
          <div className="mt-6 flex justify-end">
            <button
              onClick={onSave}
              disabled={!canSave || saving}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-60"
            >
              <Save size={16} />
              {saving ? "Saving…" : "Save"}
            </button>
          </div>
        ) : null}
      </Card>

      {!editMode && data.type === "multi" ? (
        <LinkPool projectId={projectId} state={data} onChanged={() => load().catch(() => {})} />
      ) : null}
    </div>
  );
}

/* --------------------------- unique link pool --------------------------- */
function LinkPool({ projectId, state, onChanged }: { projectId: string; state: State; onChanged: () => void }) {
  const perCountry = state.countries.length > 1 && state.countryLinkMode === "PER_COUNTRY";
  const [text, setText] = useState("");
  const [country, setCountry] = useState<string>(perCountry ? state.countries[0]?.countryCode || "" : "");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const lines = text.split(/\r?\n/).filter((l) => l.trim()).length;

  const rows: PoolRow[] = perCountry
    ? state.countries.map(
        (c) => state.pool.find((p) => p.country === c.countryCode) || { country: c.countryCode, total: 0, used: 0, left: 0 }
      )
    : [state.pool.find((p) => p.country === null) || { country: null, total: 0, used: 0, left: 0 }];

  const add = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const r = await fetch(`/api/projects/${projectId}/survey-links/pool`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, countryCode: perCountry ? country : null }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j?.error || "Upload failed");
      const extra = [
        j.alreadyThere ? `${j.alreadyThere} already in the list` : "",
        j.duplicates ? `${j.duplicates} repeated` : "",
        j.skipped ? `${j.skipped} not a link` : "",
      ].filter(Boolean);
      setMsg(`Added ${j.added} link${j.added === 1 ? "" : "s"}${extra.length ? ` (skipped: ${extra.join(", ")})` : ""}.`);
      setText("");
      onChanged();
    } catch (e: any) {
      setMsg(e?.message || "Upload failed");
    } finally {
      setBusy(false);
    }
  };

  const removeUnused = async (c: string | null) => {
    if (!window.confirm(`Remove all unused links${c ? ` for ${countryName(c)}` : ""}? Links already given to respondents are kept.`)) return;
    const r = await fetch(`/api/projects/${projectId}/survey-links/pool${c ? `?country=${c}` : ""}`, { method: "DELETE" });
    const j = await r.json().catch(() => ({}));
    setMsg(r.ok ? `Removed ${j.removed ?? 0} unused links.` : j?.error || "Failed");
    onChanged();
  };

  const onFile = async (f: File | null) => {
    if (!f) return;
    setText(await f.text());
  };

  return (
    <Card title="Unique client links">
      <div className="overflow-auto rounded-lg border border-slate-200">
        <table className="min-w-full text-sm">
          <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-3 py-2 text-left">Country</th>
              <th className="px-3 py-2 text-right">Uploaded</th>
              <th className="px-3 py-2 text-right">Used</th>
              <th className="px-3 py-2 text-right">Left</th>
              <th className="px-3 py-2" />
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.country ?? "any"} className="border-t border-slate-100">
                <td className="px-3 py-2">{perCountry ? countryName(r.country) : "All respondents"}</td>
                <td className="px-3 py-2 text-right tabular-nums">{r.total.toLocaleString()}</td>
                <td className="px-3 py-2 text-right tabular-nums">{r.used.toLocaleString()}</td>
                <td className={`px-3 py-2 text-right font-medium tabular-nums ${r.left === 0 ? "text-red-600" : r.left < 50 ? "text-amber-600" : "text-slate-900"}`}>
                  {r.left.toLocaleString()}
                </td>
                <td className="px-3 py-2 text-right">
                  {r.total > r.used ? (
                    <button type="button" onClick={() => removeUnused(r.country)} className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-red-600">
                      <Trash2 size={13} /> Remove unused
                    </button>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-slate-500">
        When a list runs out, new respondents go back to their supplier as &quot;survey closed&quot;. A respondent who re-enters gets the same link again.
      </p>

      <div className="mt-5">
        <Label>Add links (one per line)</Label>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={6}
          placeholder={"https://client.example/s/abc123\nhttps://client.example/s/abc124"}
          className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs outline-none focus:ring-2 focus:ring-emerald-500/30"
        />
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-300 px-3 py-2 text-sm hover:bg-slate-50">
            <Upload size={14} /> Load from file (.txt / .csv)
            <input type="file" accept=".txt,.csv,text/plain,text/csv" className="hidden" onChange={(e) => onFile(e.target.files?.[0] ?? null)} />
          </label>
          {perCountry ? (
            <select value={country} onChange={(e) => setCountry(e.target.value)} className="rounded-lg border border-slate-300 px-2 py-2 text-sm">
              {state.countries.map((c) => (
                <option key={c.countryCode} value={c.countryCode}>
                  For {countryName(c.countryCode)}
                </option>
              ))}
            </select>
          ) : null}
          <span className="text-xs text-slate-500">{lines ? `${lines.toLocaleString()} lines` : ""}</span>
          <button
            type="button"
            onClick={add}
            disabled={busy || !lines || (perCountry && !country)}
            className="ml-auto inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-60"
          >
            <Plus size={16} /> {busy ? "Adding…" : "Add links"}
          </button>
        </div>
        {msg ? <div className="mt-2 text-sm text-slate-700">{msg}</div> : null}
      </div>
    </Card>
  );
}

function Row({ label, url, onCopy }: { label: string; url: string; onCopy: () => void }) {
  return (
    <div className="mt-4 grid grid-cols-[64px_1fr] items-start gap-4">
      <div className="pt-1 text-sm font-semibold text-slate-800">{label}</div>
      <div className="text-[15px] leading-6 text-slate-800">
        {url ? (
          <div className="flex items-start gap-2">
            <a href={url} target="_blank" rel="noreferrer" className="break-all underline decoration-slate-300 underline-offset-4 hover:decoration-slate-500">
              {url}
            </a>
            <button onClick={onCopy} className="mt-0.5 inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-1 text-xs hover:bg-slate-50" title="Copy link">
              <Copy size={14} /> Copy
            </button>
          </div>
        ) : (
          <span className="text-slate-400">—</span>
        )}
      </div>
    </div>
  );
}
