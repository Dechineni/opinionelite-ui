"use client";
export const runtime = "edge";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { matchChoice, matchChoices, readPiped } from "@/lib/piping";
import { questionKey } from "@/lib/vendor-api/targeting";
import { postalCodeError } from "@/lib/postal-code";

export const dynamic = "force-dynamic";

type ControlType = "TEXT" | "RADIO" | "DROPDOWN" | "CHECKBOX";
type TextType = "EMAIL" | "CONTACTNO" | "ZIPCODE" | "CUSTOM";

type PrescreenOption = { id: string; label: string; value: string };
type PrescreenQuestion = {
  id: string;
  title: string;
  question: string;
  controlType: ControlType;
  textMinLength?: number | null;
  textMaxLength?: number | null;
  textType?: TextType | null;
  options?: PrescreenOption[];
  /** grid question (e.g. CSEC possessions): options are rows, answer is one "row=column" per row */
  grid?: { columns: { value: string; label: string }[] };
};

/** every row of a grid question answered? */
function gridComplete(q: PrescreenQuestion, v: unknown): boolean {
  if (!Array.isArray(v)) return false;
  const rows = new Set((v as string[]).map((x) => String(x).split("=")[0]));
  return (q.options || []).every((o) => rows.has(o.value));
}

function PrescreenInner() {
  const params = useSearchParams();

  const projectId = params.get("projectId") || "";
  const rid = params.get("identifier") || params.get("id") || "";
  const supplierId = params.get("supplierId") || "";
  const nextUrl = params.get("next") || "";
  const recid = params.get("recid") || "";
  // study country, when the link carries it: picks that country's postal-code format
  const country = params.get("country") || "";

  const [loading, setLoading] = useState(true);
  const [questions, setQuestions] = useState<PrescreenQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, any>>({});
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  // questions answered by p_<questionKey> on the entry link: filled in and not shown
  const [piped, setPiped] = useState<Set<string>>(new Set());
  const autoSubmitted = useRef(false);

  useEffect(() => {
    if (!projectId || !rid) {
      setError("Missing project or identifier.");
      setLoading(false);
    }
  }, [projectId, rid]);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      if (!projectId || !rid) return;
      setLoading(true);
      setError(null);
      try {
        const qs = new URLSearchParams();
        if (supplierId) qs.set("supplierId", supplierId);
        // the study country on the link picks the country's questions (e.g. CSEC)
        if (country) qs.set("country", country);
        const url = `/api/projects/${encodeURIComponent(
          projectId
        )}/prescreen/${encodeURIComponent(rid)}/pending${qs.toString() ? `?${qs.toString()}` : ""}`;

        const res = await fetch(url, { cache: "no-store" });
        if (!res.ok) throw new Error(await res.text());
        const json = await res.json();
        const items: PrescreenQuestion[] = Array.isArray(json?.items)
          ? json.items
          : Array.isArray(json)
          ? json
          : [];

        if (!cancelled) {
          const given = readPiped(new URLSearchParams(params.toString()));
          const prefill: Record<string, any> = {};
          const done = new Set<string>();
          if (given.size > 0) {
            for (const q of items) {
              const raw = given.get(questionKey(q.title)) ?? given.get(questionKey(q.question));
              if (!raw || q.grid) continue;
              const opts = (q.options || []).map((o) => ({ code: o.value || o.label, label: o.label }));
              if (q.controlType === "TEXT") {
                // same length rule the page applies to typed answers
                const min = q.textMinLength ?? 0;
                const max = q.textMaxLength ?? 0;
                const zipBad = q.textType === "ZIPCODE" && postalCodeError(raw, country) != null;
                if (!zipBad && !(min && raw.length < min) && !(max && max > 0 && raw.length > max)) prefill[q.id] = raw;
              } else if (q.controlType === "CHECKBOX") {
                const codes = matchChoices(opts, raw);
                if (codes) prefill[q.id] = codes;
              } else {
                const code = matchChoice(opts, raw);
                if (code != null) prefill[q.id] = code;
              }
              if (prefill[q.id] != null) done.add(q.id);
            }
          }
          setAnswers(prefill);
          setPiped(done);
          setQuestions(items);
        }
      } catch (e: any) {
        if (!cancelled) setError(e?.message || "Failed to load prescreen.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [projectId, rid, supplierId]);

  const canSubmit = useMemo(() => {
    if (questions.length === 0) return true;
    return questions.every((q) => {
      const v = answers[q.id];

      if (q.controlType === "TEXT") {
        if (typeof v !== "string" || !v.trim()) return false;
        const min = q.textMinLength ?? 0;
        const max = q.textMaxLength ?? 0;
        if (min && v.length < min) return false;
        if (max && max > 0 && v.length > max) return false;
        if (q.textType === "ZIPCODE" && postalCodeError(v, country)) return false;
        return true;
      }

      if (q.grid) return gridComplete(q, v);

      if (q.controlType === "CHECKBOX") {
        return Array.isArray(v) && v.length > 0;
      }

      return typeof v === "string" && v.length > 0;
    });
  }, [questions, answers]);

  function validateMissing(): string[] {
    const miss: string[] = [];
    for (const q of questions) {
      const v = answers[q.id];
      if (q.controlType === "TEXT") {
        const s = (v ?? "").toString().trim();
        const min = q.textMinLength ?? 0;
        const max = q.textMaxLength ?? 0;
        if (!s || (min && s.length < min) || (max && max > 0 && s.length > max)) {
          miss.push(q.question);
        } else if (q.textType === "ZIPCODE" && postalCodeError(s, country)) {
          miss.push(q.question);
        }
      } else if (q.grid) {
        if (!gridComplete(q, v)) miss.push(q.question);
      } else if (q.controlType === "CHECKBOX") {
        if (!Array.isArray(v) || v.length === 0) miss.push(q.question);
      } else {
        if (!v) miss.push(q.question);
      }
    }
    return miss;
  }

function destinationAfterPrescreen(): string {
if (nextUrl && nextUrl.startsWith("/api/projects/") && !nextUrl.includes("://")) {
  return new URL(nextUrl, window.location.origin).toString();
}

  const u = new URL(
    `/api/projects/${encodeURIComponent(projectId)}/launch`,
    window.location.origin
  );

  if (supplierId) u.searchParams.set("supplierId", supplierId);
  u.searchParams.set("id", rid);

  // IF RECID
  if(recid) u.searchParams.set("recid", recid);

  // the respondent's country from the entry link
  if (country) u.searchParams.set("country", country);

  // IMPORTANT FLOW FLAGS (must match launch logic)
  u.searchParams.set("stage", "prescreen");
  u.searchParams.set("fromPrescreen", "1");

  return u.toString();
}

  function terminateDestination(): string {
  const u = new URL("/Thanks/Return", window.location.origin);

  u.searchParams.set("status", "TERMINATE");
  u.searchParams.set("projectId", projectId);
  u.searchParams.set("id", rid);
  u.searchParams.set("stage", "prescreen");
  u.searchParams.set("reason", "prescreen_failed");

  if (supplierId) {
    u.searchParams.set("supplierId", supplierId);
  }

  if (recid) {
    u.searchParams.set("recid", recid);
  }

  return u.toString();
}

  function overQuotaDestination(): string {
    const u = new URL("/Thanks/Return", window.location.origin);

    u.searchParams.set("status", "OVER_QUOTA");
    u.searchParams.set("projectId", projectId);
    u.searchParams.set("id", rid);
    u.searchParams.set("stage", "prescreen");
    u.searchParams.set("reason", "quota_closed");

    if (supplierId) {
      u.searchParams.set("supplierId", supplierId);
    }

    if (recid) {
      u.searchParams.set("recid", recid);
    }

    return u.toString();
  }

  function buildAnswersPayload() {
    const flat = questions.map((q) => {
      const v = answers[q.id];
      return {
        questionId: q.id,
        value: q.controlType === "CHECKBOX" ? (Array.isArray(v) ? v : []) : String(v ?? ""),
      };
    });
    return {
      url: `/api/projects/${encodeURIComponent(
        projectId
      )}/prescreen/${encodeURIComponent(rid)}/answers`,
      body: { supplierId: supplierId || null, answers: flat, recid : recid },
    };
  }

  async function submitCore() {
    if (!projectId || !rid || submitting) return;

    const missing = validateMissing();
    if (missing.length > 0) {
      setError("Please answer all required prescreen questions correctly.");
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const { url, body } = buildAnswersPayload();

      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      const json = await res.json().catch(() => null);

      if (!res.ok) {
        throw new Error(json?.error || "Failed to submit prescreen answers.");
      }

      const pass = Boolean(json?.pass);

 if (pass) {
const launchUrl = new URL(
  `/api/projects/${encodeURIComponent(projectId)}/launch`,
  window.location.origin
);

if (supplierId) launchUrl.searchParams.set("supplierId", supplierId);
launchUrl.searchParams.set("id", rid);

if (recid) launchUrl.searchParams.set("recid", recid);
if (country) launchUrl.searchParams.set("country", country);

// IMPORTANT FLOW FLAGS
launchUrl.searchParams.set("stage", "prescreen");
launchUrl.searchParams.set("fromPrescreen", "1");

window.location.assign(launchUrl.toString());
} else if (json?.overQuota) {
  if (json?.redirectUrl) {
    window.location.assign(json.redirectUrl);
  } else {
    window.location.assign(overQuotaDestination());
  }
} else {
  window.location.assign(terminateDestination());
}
    } catch (e: any) {
      setError(e?.message || "Failed to submit prescreen.");
      setSubmitting(false);
    }
  }

  // every question was answered on the entry link: submit without showing the page
  useEffect(() => {
    if (loading || autoSubmitted.current || questions.length === 0) return;
    if (questions.every((q) => piped.has(q.id))) {
      autoSubmitted.current = true;
      submitCore();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, questions, piped]);

  useEffect(() => {
    if (!loading && questions.length === 0 && projectId && rid) {
      const dest = destinationAfterPrescreen();
      window.location.assign(dest);
    }
  }, [loading, questions.length, projectId, rid]);

  if (loading) return <div className="p-6 text-sm text-slate-600">Loading prescreen…</div>;
  if (error) return <div className="p-6 text-sm text-rose-600">{error}</div>;
  if (!questions.length) return null;
  if (questions.every((q) => piped.has(q.id))) {
    return <div className="p-6 text-sm text-slate-600">Loading…</div>;
  }

  return (
    <div className="max-w-3xl p-6 mx-auto">
      <h1 className="mb-4 text-xl font-semibold text-slate-800">Prescreen</h1>

      <form onSubmit={(e) => e.preventDefault()} noValidate className="space-y-6">
        {questions.filter((q) => !piped.has(q.id)).map((q, idx) => (
          <div key={q.id} className="rounded-lg border border-slate-200 p-4">
            <div className="mb-3 text-sm text-slate-600">
              {idx + 1}. {q.question}
            </div>

            {q.controlType === "TEXT" && (
              <>
                <input
                  type="text"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  value={answers[q.id] ?? ""}
                  onChange={(e) => setAnswers((a) => ({ ...a, [q.id]: e.target.value }))}
                  {...(q.textType === "ZIPCODE"
                    ? { autoComplete: "postal-code", maxLength: 10, placeholder: "ZIP / postal code" }
                    : {})}
                />
                {q.textType === "ZIPCODE" && String(answers[q.id] ?? "").trim().length >= 3 && postalCodeError(String(answers[q.id]), country) ? (
                  <div className="mt-1 text-xs text-red-600">{postalCodeError(String(answers[q.id]), country)}</div>
                ) : null}
              </>
            )}

            {q.controlType === "RADIO" && (
              <div className="space-y-2">
                {(q.options || []).map((o) => (
                  <label key={o.id} className="flex items-center gap-2 text-sm">
                    <input
                      type="radio"
                      name={q.id}
                      value={o.value}
                      checked={answers[q.id] === o.value}
                      onChange={(e) => setAnswers((a) => ({ ...a, [q.id]: e.target.value }))}
                    />
                    {o.label}
                  </label>
                ))}
              </div>
            )}

            {q.controlType === "DROPDOWN" && (
              <select
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                value={answers[q.id] ?? ""}
                onChange={(e) => setAnswers((a) => ({ ...a, [q.id]: e.target.value }))}
              >
                <option value="">-- Select --</option>
                {(q.options || []).map((o) => (
                  <option key={o.id} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            )}

            {q.grid && (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr>
                      <th />
                      {q.grid.columns.map((c) => (
                        <th key={c.value} className="px-2 py-1 text-center text-xs font-medium text-slate-600">
                          {c.label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {(q.options || []).map((o, ri) => {
                      const arr: string[] = Array.isArray(answers[q.id]) ? answers[q.id] : [];
                      const cur = arr.find((x) => x.split("=")[0] === o.value)?.split("=")[1];
                      return (
                        <tr key={o.id} className={ri % 2 ? "bg-white" : "bg-slate-50"}>
                          <td className="px-2 py-2 text-slate-800">{o.label}</td>
                          {q.grid!.columns.map((c) => (
                            <td key={c.value} className="px-2 py-2 text-center">
                              <input
                                type="radio"
                                aria-label={`${o.label}: ${c.label}`}
                                name={`${q.id}_${o.value}`}
                                checked={cur === c.value}
                                onChange={() =>
                                  setAnswers((a) => {
                                    const prev = Array.isArray(a[q.id]) ? (a[q.id] as string[]) : [];
                                    return {
                                      ...a,
                                      [q.id]: [...prev.filter((x) => x.split("=")[0] !== o.value), `${o.value}=${c.value}`],
                                    };
                                  })
                                }
                              />
                            </td>
                          ))}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {q.controlType === "CHECKBOX" && !q.grid && (
              <div className="space-y-2">
                {(q.options || []).map((o) => {
                  const arr: string[] = Array.isArray(answers[q.id]) ? answers[q.id] : [];
                  const checked = arr.includes(o.value);
                  return (
                    <label key={o.id} className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => {
                          setAnswers((a) => {
                            const prev = Array.isArray(a[q.id]) ? (a[q.id] as string[]) : [];
                            return {
                              ...a,
                              [q.id]: e.target.checked
                                ? [...prev, o.value]
                                : prev.filter((v) => v !== o.value),
                            };
                          });
                        }}
                      />
                      {o.label}
                    </label>
                  );
                })}
              </div>
            )}
          </div>
        ))}

        {error && (
          <div className="rounded bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</div>
        )}

        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => void submitCore()}
            disabled={!canSubmit || submitting}
            className="rounded-md bg-emerald-600 px-5 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
            data-testid="prescreen-continue"
          >
            {submitting ? "Submitting…" : "Continue"}
          </button>
        </div>
      </form>
    </div>
  );
}

export default function PrescreenPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-slate-600">Loading…</div>}>
      <PrescreenInner />
    </Suspense>
  );
}