// FILE: src/app/(app)/projects/projectdetail/StudyCountriesPanel.tsx
// "Countries in this study" on the Project Detail tab: add or remove countries.
// Respondents from other countries go back to their supplier as "survey closed".
"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Plus, X, Globe, AlertTriangle } from "lucide-react";
import { COUNTRIES } from "@/data/countries";

type State = {
  primaryCountry: string | null;
  countries: string[];
  linkType: "SINGLE" | "MULTI";
  countryLinkMode: "SHARED" | "PER_COUNTRY";
  needsLink: string[];
};

const countryName = (code: string) => COUNTRIES.find((c) => c.code === code)?.name || code;

export default function StudyCountriesPanel({ projectId }: { projectId: string }) {
  const [state, setState] = useState<State | null>(null);
  const [pick, setPick] = useState("");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const api = `/api/projects/${encodeURIComponent(projectId)}/countries`;

  useEffect(() => {
    let live = true;
    fetch(api, { cache: "no-store" })
      .then((r) => r.json())
      .then((j) => live && !j?.error && setState(j))
      .catch(() => live && setMsg({ ok: false, text: "Could not load countries." }));
    return () => {
      live = false;
    };
  }, [api]);

  async function save(next: string[], done: string) {
    setSaving(true);
    setMsg(null);
    try {
      const r = await fetch(api, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ countries: next }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || j?.error) throw new Error(j?.error || "Save failed");
      setState(j);
      setPick("");
      setMsg({ ok: true, text: done });
    } catch (e: any) {
      setMsg({ ok: false, text: e?.message || "Save failed" });
    } finally {
      setSaving(false);
    }
  }

  function add() {
    if (!state || !pick || state.countries.includes(pick)) return;
    save([...state.countries, pick], `${countryName(pick)} added.`);
  }

  function remove(code: string) {
    if (!state) return;
    if (!window.confirm(`Remove ${countryName(code)} from this study? Respondents from ${countryName(code)} will be sent back as "survey closed".`)) return;
    save(state.countries.filter((c) => c !== code), `${countryName(code)} removed.`);
  }

  const multi = !!state && state.countries.length > 1;
  const surveyTab = `/projects/projectdetail?id=${encodeURIComponent(projectId)}&tab=survey`;

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h3 className="flex items-center gap-2 text-base font-semibold text-slate-900">
          <Globe className="h-4 w-4 text-emerald-600" /> Countries in this study
        </h3>
        {multi && (
          <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
            Multi-country · {state!.countries.length}
          </span>
        )}
      </div>

      {!state ? (
        <div className="text-sm text-slate-500">{msg?.text || "Loading…"}</div>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            {state.countries.map((c) => {
              const primary = c === state.primaryCountry;
              return (
                <span
                  key={c}
                  className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-sm text-slate-800"
                >
                  <span className="font-mono text-xs text-slate-500">{c}</span>
                  {countryName(c)}
                  {primary ? (
                    <span className="text-xs text-slate-400">(project country)</span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => remove(c)}
                      disabled={saving}
                      aria-label={`Remove ${c}`}
                      className="rounded-full p-0.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700 disabled:opacity-50"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </span>
              );
            })}

            <select
              value={pick}
              onChange={(e) => setPick(e.target.value)}
              disabled={saving}
              aria-label="Add a country"
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
            >
              <option value="">Add a country…</option>
              {COUNTRIES.filter((c) => !state.countries.includes(c.code)).map((c) => (
                <option key={c.code} value={c.code}>
                  {c.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={add}
              disabled={!pick || saving}
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              <Plus className="h-4 w-4" /> {saving ? "Saving…" : "Add"}
            </button>
          </div>

          <p className="mt-3 text-xs text-slate-500">
            {multi
              ? state.countryLinkMode === "PER_COUNTRY"
                ? "The client gave a link per country. "
                : "All countries use the same client link. "
              : "Add a country to run this study in more than one country. "}
            Respondents from a country not in this list go back to their supplier as &quot;survey closed&quot;.
            Suppliers get a link per country on the Supplier Mapping tab; client links are set on the{" "}
            <Link href={surveyTab} className="font-medium text-emerald-700 hover:underline" prefetch={false}>
              Survey Link tab
            </Link>
            .
          </p>

          {state.needsLink.length > 0 && (
            <div className="mt-3 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                No client link yet for {state.needsLink.map(countryName).join(", ")}. Add it on the{" "}
                <Link href={surveyTab} className="font-medium underline" prefetch={false}>
                  Survey Link tab
                </Link>{" "}
                before sending sample.
              </span>
            </div>
          )}
          {state.linkType === "MULTI" && multi && state.countryLinkMode === "PER_COUNTRY" && (
            <p className="mt-2 text-xs text-slate-500">
              This project uses unique client links: upload links for any new country on the Survey Link tab.
            </p>
          )}

          {msg && (
            <div className={`mt-2 text-sm ${msg.ok ? "text-emerald-700" : "text-red-600"}`}>{msg.text}</div>
          )}
        </>
      )}
    </section>
  );
}
