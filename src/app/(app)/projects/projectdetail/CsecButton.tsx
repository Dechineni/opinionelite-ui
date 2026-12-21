"use client";
// FILE: src/app/(app)/projects/projectdetail/CsecButton.tsx
// CSEC button in Project filters: adds the study country's CSEC questions to the
// pre-screener; the respondent's class goes to the client link as CSEC=<code>.
import React, { useEffect, useState } from "react";

type CountryStatus = {
  country: string;
  name: string;
  supported: boolean;
  reason: string | null;
  added: boolean;
  questions: number;
  classes: { code: string; label: string }[];
};

export default function CsecButton({ projectId }: { projectId: string }) {
  const [enabled, setEnabled] = useState(false);
  const [countries, setCountries] = useState<CountryStatus[]>([]);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  /** CSEC classes that terminate, "<country>:<code>" */
  const [terminate, setTerminate] = useState<string[]>([]);
  const [savedTerminate, setSavedTerminate] = useState<string[]>([]);
  const url = `/api/projects/${encodeURIComponent(projectId)}/csec`;

  const load = async () => {
    try {
      const r = await fetch(url, { cache: "no-store" });
      const j = await r.json();
      setEnabled(!!j?.enabled);
      setCountries(Array.isArray(j?.countries) ? j.countries : []);
      const t = Array.isArray(j?.terminate) ? j.terminate.map(String) : [];
      setTerminate(t);
      setSavedTerminate(t);
    } catch {
      /* keep last state */
    }
  };
  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId]);

  const act = async (method: "POST" | "DELETE") => {
    if (method === "DELETE" && !window.confirm("Remove the CSEC questions from the pre-screener? CSEC will no longer be added to the client link.")) return;
    setBusy(true);
    setMsg(null);
    try {
      const r = await fetch(url, { method });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j?.error || "Something went wrong.");
      setEnabled(!!j.enabled);
      if (Array.isArray(j.countries)) setCountries(j.countries);
      setMsg({
        ok: true,
        text:
          method === "POST"
            ? `CSEC is on. ${j.added ? `${j.added} question(s) added to the pre-screener` : "The questions were already there"}${j.replaced ? ` (${j.replaced} older question(s) replaced)` : ""}; Prescreen is switched on. Respondents' class is added to the client link as CSEC=<code>.`
            : `CSEC removed (${j.removed} question(s)).`,
      });
    } catch (e: any) {
      setMsg({ ok: false, text: e?.message || "Something went wrong." });
    } finally {
      setBusy(false);
    }
  };

  const saveTerminate = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const r = await fetch(url, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ terminate }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j?.error || "Could not save.");
      const t = Array.isArray(j.terminate) ? j.terminate.map(String) : [];
      setTerminate(t);
      setSavedTerminate(t);
      setMsg({
        ok: true,
        text: t.length
          ? "Saved. Respondents in the unticked classes are terminated at the pre-screener."
          : "Saved. All classes are allowed.",
      });
    } catch (e: any) {
      setMsg({ ok: false, text: e?.message || "Could not save." });
    } finally {
      setBusy(false);
    }
  };
  const terminateChanged = [...terminate].sort().join() !== [...savedTerminate].sort().join();
  const toggleTerminate = (key: string) =>
    setTerminate((t) => (t.includes(key) ? t.filter((x) => x !== key) : [...t, key]));

  const supported = countries.filter((c) => c.supported);
  const unsupported = countries.filter((c) => !c.supported);

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setMsg(null);
          setOpen(true);
        }}
        className={[
          "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium",
          enabled ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50",
        ].join(" ")}
        title="Socio-economic class (CSEC) on the client link"
      >
        {enabled ? "✓" : "+"} CSEC
      </button>

      {open && (
        <div className="fixed inset-0 z-[180] flex items-center justify-center bg-black/40 p-4">
          <div className="flex max-h-[90vh] w-[min(640px,95vw)] flex-col overflow-hidden rounded-xl bg-white shadow-2xl">
            <div className="flex items-center justify-between bg-slate-800 px-5 py-3 text-white">
              <div className="text-base font-semibold">CSEC (socio-economic class)</div>
              <button onClick={() => setOpen(false)} className="rounded px-2 py-1 text-xl leading-none hover:bg-white/10">
                ×
              </button>
            </div>
            <div className="space-y-4 overflow-auto p-5 text-sm text-slate-700">
              <p>
                Adds the SEC classification questions for this study&apos;s country to the pre-screener. From each respondent&apos;s
                answers the tool works out their class and adds it to the client link as <b>CSEC=&lt;code&gt;</b>. Ticked
                classes are <b>allowed</b>; untick a class you don&apos;t want in this study and its respondents are terminated at
                the pre-screener. Allowed respondents continue with their CSEC code.
              </p>

              {supported.map((c) => (
                <div key={c.country} className="rounded-lg border border-slate-200 p-3">
                  <div className="mb-1 flex items-center justify-between">
                    <div className="font-medium text-slate-900">
                      {c.name} <span className="text-xs text-slate-500">({c.country})</span>
                    </div>
                    <span className={`text-xs ${c.added ? "text-emerald-700" : "text-slate-500"}`}>
                      {c.added ? "Questions on the pre-screener" : `${c.questions} question(s) to add`}
                    </span>
                  </div>
                  <table className="mt-1 w-full text-xs">
                    <thead>
                      <tr className="text-left text-slate-500">
                        <th className="py-1 font-medium">Class</th>
                        <th className="py-1 font-medium">Sent as</th>
                        <th className="py-1 text-center font-medium">Allow</th>
                      </tr>
                    </thead>
                    <tbody>
                      {c.classes.map((k) => {
                        const key = `${c.country}:${k.code}`;
                        const blocked = terminate.includes(key);
                        return (
                          <tr key={k.code} className={`border-t border-slate-100 ${blocked ? "bg-rose-50 text-rose-800" : ""}`}>
                            <td className="py-1">
                              {k.label}
                              {blocked && <span className="ml-2 text-[11px] font-medium text-rose-700">terminated</span>}
                            </td>
                            <td className="py-1 font-mono text-slate-600">CSEC={k.code}</td>
                            <td className="py-1 text-center">
                              <input
                                type="checkbox"
                                aria-label={`Allow ${k.label}`}
                                checked={!blocked}
                                onChange={() => toggleTerminate(key)}
                                disabled={busy}
                              />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                  {c.classes.every((k) => terminate.includes(`${c.country}:${k.code}`)) && (
                    <div className="mt-2 rounded bg-rose-50 px-2 py-1 text-xs text-rose-700">
                      Every class is unticked: all respondents from {c.name} will be terminated.
                    </div>
                  )}
                </div>
              ))}

              {unsupported.map((c) => (
                <div key={c.country} className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                  <b>{c.name}</b>: no CSEC. {c.reason}
                </div>
              ))}

              {msg && (
                <div className={`rounded-md px-3 py-2 text-xs ${msg.ok ? "bg-emerald-50 text-emerald-800" : "bg-rose-50 text-rose-700"}`}>
                  {msg.text}
                </div>
              )}
            </div>
            <div className="flex items-center justify-between border-t border-slate-200 px-5 py-3">
              <button
                onClick={() => act("DELETE")}
                disabled={busy || !enabled}
                className="rounded-md px-3 py-2 text-xs font-medium text-rose-700 hover:bg-rose-50 disabled:opacity-40"
              >
                Remove CSEC
              </button>
              <div className="flex gap-2">
              <button
                onClick={saveTerminate}
                disabled={busy || !terminateChanged}
                className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
              >
                Save
              </button>
              <button
                onClick={() => act("POST")}
                disabled={busy || supported.length === 0 || supported.every((c) => c.added)}
                className="rounded-md bg-teal-600 px-4 py-2 text-sm font-medium text-white hover:bg-teal-700 disabled:opacity-40"
              >
                {busy ? "Working…" : enabled ? "Add missing questions" : "Add CSEC to pre-screener"}
              </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
