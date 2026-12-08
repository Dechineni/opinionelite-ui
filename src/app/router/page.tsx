// FILE: src/app/router/page.tsx
// Public router page: /router?l=ENG-US&s=<supplier key>&rid=<respondent id>[&test=1]
"use client";
export const runtime = "edge";
export const dynamic = "force-dynamic";

import React, { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { isEmployedLabel } from "@/lib/api-module/router";
import { matchChoice, matchChoices, pipedAge, readPiped } from "@/lib/piping";
import { questionKey } from "@/lib/vendor-api/targeting";

type Q = {
  slot: number;
  slotKey: string;
  text: string;
  controlType: "number" | "single" | "multi";
  options: Array<{ id: string; label: string }>;
  shownTo: "all" | "employed";
};

type Answers = Record<string, string | string[] | number>;

/** Respondent-facing text, by the language part of the router locale (ENG-US -> ENG). */
const TEXT = {
  ENG: { age: "What is your age?", next: "Next →", wait: "Please wait…", loading: "Loading…", badAge: "Please enter a valid age.", choose: "Please choose an answer.", none: "Thank you. There is no survey for you right now.", broken: "This link is not working.", error: "Something went wrong." },
  POR: { age: "Qual é a sua idade?", next: "Próximo →", wait: "Aguarde…", loading: "Carregando…", badAge: "Informe uma idade válida.", choose: "Escolha uma resposta.", none: "Obrigado. No momento não há pesquisa para você.", broken: "Este link não está funcionando.", error: "Algo deu errado." },
  SPA: { age: "¿Cuál es tu edad?", next: "Siguiente →", wait: "Espera un momento…", loading: "Cargando…", badAge: "Introduce una edad válida.", choose: "Elige una respuesta.", none: "Gracias. En este momento no hay ninguna encuesta para ti.", broken: "Este enlace no funciona.", error: "Algo salió mal." },
  FRA: { age: "Quel est votre âge ?", next: "Suivant →", wait: "Veuillez patienter…", loading: "Chargement…", badAge: "Veuillez saisir un âge valide.", choose: "Veuillez choisir une réponse.", none: "Merci. Aucune enquête ne vous correspond pour le moment.", broken: "Ce lien ne fonctionne pas.", error: "Une erreur s'est produite." },
  DEU: { age: "Wie alt sind Sie?", next: "Weiter →", wait: "Bitte warten…", loading: "Wird geladen…", badAge: "Bitte geben Sie ein gültiges Alter ein.", choose: "Bitte wählen Sie eine Antwort.", none: "Vielen Dank. Derzeit gibt es keine Umfrage für Sie.", broken: "Dieser Link funktioniert nicht.", error: "Etwas ist schiefgelaufen." },
} as const;
type Lang = keyof typeof TEXT;

function RouterInner() {
  const sp = useSearchParams();
  const lang = (String(sp.get("l") || "").toUpperCase().slice(0, 3) as Lang);
  const T = TEXT[lang] || TEXT.ENG;
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [questions, setQuestions] = useState<Q[]>([]);
  const [answers, setAnswers] = useState<Answers>({});
  const [index, setIndex] = useState(0);
  const [value, setValue] = useState<string | string[]>("");
  const [message, setMessage] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  // answered on the link (p_age=34&p_gender=Female …): filled in and not asked
  const [piped, setPiped] = useState<Set<string>>(new Set());
  const autoDone = useRef(false);

  useEffect(() => {
    const qs = new URLSearchParams();
    for (const k of ["l", "s", "rid", "id", "uid", "test"]) {
      const v = sp.get(k);
      if (v) qs.set(k, v);
    }
    fetch(`/api/router/start?${qs.toString()}`, { cache: "no-store" })
      .then(async (r) => {
        const j = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(j?.error || T.broken);
        const qs: Q[] = j.questions || [];
        const given = readPiped(new URLSearchParams(sp.toString()));
        const prefill: Answers = {};
        const done = new Set<string>();
        for (const q of qs) {
          const raw = given.get(questionKey(q.slotKey));
          if (!raw) continue;
          const opts = q.options.map((o) => ({ code: o.id, label: o.label }));
          const v =
            q.controlType === "number" ? pipedAge(raw) : q.controlType === "multi" ? matchChoices(opts, raw) : matchChoice(opts, raw);
          if (v != null) {
            prefill[q.slotKey] = v;
            done.add(q.slotKey);
          }
        }
        setAnswers(prefill);
        setPiped(done);
        setSessionId(j.sessionId);
        setQuestions(qs);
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
    () => questions.filter((q) => (q.shownTo === "all" || employed === true) && !piped.has(q.slotKey)),
    [questions, employed, piped]
  );
  const q0 = visible[index];
  const q = q0 && q0.slotKey === "age" ? { ...q0, text: T.age } : q0;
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
      if (!r.ok) throw new Error(j?.error || T.error);
      if (j.test) {
        setTestResult(j.result);
        return;
      }
      if (j.redirectUrl) {
        window.location.href = j.redirectUrl;
        return;
      }
      setMessage(T.none);
    } catch (e: any) {
      setMessage(String(e.message || e));
    } finally {
      setBusy(false);
    }
  };

  // everything was answered on the link: route straight away
  useEffect(() => {
    if (!sessionId || questions.length === 0 || autoDone.current) return;
    if (visible.length === 0) {
      autoDone.current = true;
      finish(answers);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId, questions, visible.length]);

  const next = () => {
    if (!q) return;
    let v: string | string[] | number = value;
    if (q.controlType === "number") {
      const n = Number(value);
      if (!Number.isFinite(n) || n < 10 || n > 110) {
        setMessage(T.badAge);
        return;
      }
      v = Math.round(n);
    } else if (q.controlType === "multi" ? (value as string[]).length === 0 : !value) {
      setMessage(T.choose);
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
    const remaining = questions.filter((x) => (x.shownTo === "all" || emp === true) && !piped.has(x.slotKey));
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
    return <Card>{message ? <p className="text-sm text-slate-700">{message}</p> : <p className="text-sm text-slate-500">{T.loading}</p>}</Card>;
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
          {busy ? T.wait : T.next}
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
