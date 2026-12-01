// FILE: src/app/router/page.tsx
// Public router page: /router?l=ENG-US&s=<supplier key>&rid=<respondent id>[&test=1]
"use client";
export const runtime = "edge";
export const dynamic = "force-dynamic";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { isEmployedLabel } from "@/lib/api-module/router";

type Q = {
  slot: number;
  slotKey: string;
  text: string;
  controlType: "number" | "single" | "multi";
  options: Array<{ id: string; label: string }>;
  shownTo: "all" | "employed";
};

type Answers = Record<string, string | string[] | number>;

function RouterInner() {
  const sp = useSearchParams();
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [questions, setQuestions] = useState<Q[]>([]);
  const [answers, setAnswers] = useState<Answers>({});
  const [index, setIndex] = useState(0);
  const [value, setValue] = useState<string | string[]>("");
  const [message, setMessage] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<any>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const qs = new URLSearchParams();
    for (const k of ["l", "s", "rid", "id", "uid", "test"]) {
      const v = sp.get(k);
      if (v) qs.set(k, v);
    }
    fetch(`/api/router/start?${qs.toString()}`, { cache: "no-store" })
      .then(async (r) => {
        const j = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(j?.error || "This link is not working.");
        setSessionId(j.sessionId);
        setQuestions(j.questions || []);
      })
      .catch((e) => setMessage(String(e.message || e)));
  }, [sp]);

  const employed = useMemo(() => {
    const q = questions.find((x) => x.slotKey === "employment");
    const a = answers.employment;
    if (!q || a == null) return null;
    const ids = Array.isArray(a) ? a : [String(a)];
    return ids.some((id) => isEmployedLabel(q.options.find((o) => o.id === id)?.label || ""));
  }, [questions, answers]);

  // employed-only questions are skipped unless the person said they work
  const visible = useMemo(
    () => questions.filter((q) => q.shownTo === "all" || employed === true),
    [questions, employed]
  );
  const q = visible[index];
  const progress = visible.length ? Math.round((index / visible.length) * 100) : 0;

  useEffect(() => {
    if (!q) return;
    const prev = answers[q.slotKey];
    setValue(q.controlType === "multi" ? (Array.isArray(prev) ? prev : []) : prev != null ? String(prev) : "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q?.slotKey]);

  const finish = async (all: Answers) => {
    setBusy(true);
    try {
      const r = await fetch("/api/router/route", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId, answers: all }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j?.error || "Something went wrong.");
      if (j.test) {
        setTestResult(j.result);
        return;
      }
      if (j.redirectUrl) {
        window.location.href = j.redirectUrl;
        return;
      }
      setMessage("Thank you. There is no survey for you right now.");
    } catch (e: any) {
      setMessage(String(e.message || e));
    } finally {
      setBusy(false);
    }
  };

  const next = () => {
    if (!q) return;
    let v: string | string[] | number = value;
    if (q.controlType === "number") {
      const n = Number(value);
      if (!Number.isFinite(n) || n < 10 || n > 110) {
        setMessage("Please enter a valid age.");
        return;
      }
      v = Math.round(n);
    } else if (q.controlType === "multi" ? (value as string[]).length === 0 : !value) {
      setMessage("Please choose an answer.");
      return;
    }
    setMessage(null);
    const all = { ...answers, [q.slotKey]: v };
    setAnswers(all);

    // recompute which questions remain after this answer (employment decides the rest)
    const emp =
      q.slotKey === "employment"
        ? (Array.isArray(v) ? v : [String(v)]).some((id) => isEmployedLabel(q.options.find((o) => o.id === id)?.label || ""))
        : employed;
    const remaining = questions.filter((x) => x.shownTo === "all" || emp === true);
    if (index + 1 >= remaining.length) finish(all);
    else setIndex(index + 1);
  };

  if (testResult) {
    return (
      <Card>
        <h1 className="mb-2 text-lg font-semibold">Test only – nobody was sent anywhere</h1>
        {testResult.project ? (
          <p className="text-sm">
            This respondent would go to <b>{testResult.project}</b> ({String(testResult.matchLevel).replace("_", " & ").toLowerCase()} match, CPI US$
            {Number(testResult.cpi).toFixed(2)}) out of {testResult.candidates} live surveys.
          </p>
        ) : (
          <p className="text-sm">No survey matches ({testResult.candidates} live surveys checked).</p>
        )}
      </Card>
    );
  }

  if (!sessionId || !q) {
    return <Card>{message ? <p className="text-sm text-slate-700">{message}</p> : <p className="text-sm text-slate-500">Loading…</p>}</Card>;
  }

  return (
    <div className="mx-auto max-w-xl px-4 pt-6">
      <div className="mb-5 h-1.5 w-full rounded bg-slate-200" aria-hidden>
        <div className="h-1.5 rounded bg-indigo-700 transition-all" style={{ width: `${progress}%` }} />
      </div>
      <form
        className="rounded-2xl bg-white p-6 shadow-sm"
        onSubmit={(e) => {
          e.preventDefault();
          next();
        }}
      >
        <h1 className="mb-4 text-lg font-semibold text-slate-900">{q.text}</h1>

        {q.controlType === "number" ? (
          <input
            type="number"
            inputMode="numeric"
            autoFocus
            aria-label={q.text}
            className="w-full rounded-lg border-2 border-indigo-700 px-3 py-2"
            value={value as string}
            onChange={(e) => setValue(e.target.value)}
          />
        ) : (
          <div className="space-y-2">
            {q.options.map((o) => {
              const checked = q.controlType === "multi" ? (value as string[]).includes(o.id) : value === o.id;
              return (
                <label key={o.id} className={`flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-2 ${checked ? "border-indigo-700 bg-indigo-50" : ""}`}>
                  <input
                    type={q.controlType === "multi" ? "checkbox" : "radio"}
                    name={q.slotKey}
                    checked={checked}
                    onChange={() => {
                      if (q.controlType === "multi") {
                        const cur = value as string[];
                        setValue(cur.includes(o.id) ? cur.filter((x) => x !== o.id) : [...cur, o.id]);
                      } else setValue(o.id);
                    }}
                  />
                  <span className="text-sm">{o.label}</span>
                </label>
              );
            })}
          </div>
        )}

        {message ? <p className="mt-3 text-sm text-red-600">{message}</p> : null}

        <button type="submit" disabled={busy} className="mt-5 w-full rounded-lg bg-indigo-800 px-4 py-3 font-semibold text-white hover:bg-indigo-900 disabled:opacity-60">
          {busy ? "Please wait…" : "Next →"}
        </button>
      </form>
    </div>
  );
}

function Card({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-xl px-4 pt-10">
      <div className="rounded-2xl bg-white p-6 shadow-sm">{children}</div>
    </div>
  );
}

export default function RouterPage() {
  return (
    <Suspense fallback={null}>
      <RouterInner />
    </Suspense>
  );
}
