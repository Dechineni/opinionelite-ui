// FILE: src/app/(app)/client/ClientUrlHashingPanel.tsx
// "Secure URLs (hashing)" on the Edit Client page (e.g. MarketVision).
"use client";

import React, { useEffect, useState } from "react";

type State = { client: string; enabled: boolean; secret: string };

export default function ClientUrlHashingPanel({ clientId }: { clientId: string }) {
  const api = `/api/client/${encodeURIComponent(clientId)}/url-hashing`;
  const [state, setState] = useState<State | null>(null);
  const [enabled, setEnabled] = useState(false);
  const [secret, setSecret] = useState("");
  const [show, setShow] = useState(false);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (!clientId) return;
    fetch(api, { cache: "no-store" })
      .then((r) => r.json())
      .then((j) => {
        if (j?.error) throw new Error(j.error);
        setState(j);
        setEnabled(!!j.enabled);
        setSecret(j.secret || "");
      })
      .catch((e) => setMsg({ ok: false, text: e?.message || "Could not load the hashing setting." }));
  }, [api, clientId]);

  async function save(body: Record<string, unknown>, done: string) {
    setSaving(true);
    setMsg(null);
    try {
      const r = await fetch(api, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || j?.error) throw new Error(j?.error || "Save failed");
      setState(j);
      setEnabled(!!j.enabled);
      setSecret(j.secret || "");
      setMsg({ ok: true, text: done });
    } catch (e: any) {
      setMsg({ ok: false, text: e?.message || "Save failed" });
    } finally {
      setSaving(false);
    }
  }

  function generate() {
    if (state?.secret && !window.confirm("Make a new secret? The client must switch to the new one at the same time, or their links will stop working.")) return;
    setShow(true);
    save({ enabled, generate: true }, "New secret made and saved. Send it to the client.");
  }

  const dirty = !!state && (enabled !== state.enabled || secret.trim() !== state.secret);

  return (
    <section className="mt-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="mb-1 flex items-center justify-between gap-3">
        <h3 className="text-base font-semibold text-slate-900">Secure URLs (hashing)</h3>
        {state && (
          <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${state.enabled ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>
            {state.enabled ? "On" : "Off"}
          </span>
        )}
      </div>
      <p className="mb-4 text-sm text-slate-600">
        For clients that require signed links, such as MarketVision. When on, every survey link we send a respondent to
        gets a <code className="rounded bg-slate-100 px-1">signature</code> (HMAC-SHA256 of the whole link with the shared secret),
        and the client&apos;s redirects back to us must carry a valid <code className="rounded bg-slate-100 px-1">signature</code>.
        A redirect with a missing or wrong signature is counted as a Quality Term, not as the status it claims.
      </p>

      {!state ? (
        <div className="text-sm text-slate-500">{msg?.text || "Loading…"}</div>
      ) : (
        <div className="space-y-4">
          <label className="flex items-center gap-2 text-sm text-slate-800">
            <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} disabled={saving} />
            Sign survey links and check the client&apos;s redirects for this client
          </label>

          <div>
            <div className="mb-1 text-sm font-medium text-slate-700">Shared secret</div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type={show ? "text" : "password"}
                value={secret}
                onChange={(e) => setSecret(e.target.value)}
                placeholder="Paste the client's secret, or make one"
                autoComplete="off"
                spellCheck={false}
                className="min-w-[320px] flex-1 rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                disabled={saving}
              />
              <button type="button" onClick={() => setShow((v) => !v)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm hover:bg-slate-50">
                {show ? "Hide" : "Show"}
              </button>
              <button
                type="button"
                onClick={() => secret && navigator.clipboard?.writeText(secret).then(() => setMsg({ ok: true, text: "Secret copied." }))}
                disabled={!secret}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm hover:bg-slate-50 disabled:opacity-50"
              >
                Copy
              </button>
              <button type="button" onClick={generate} disabled={saving} className="rounded-lg border border-emerald-600 px-3 py-2 text-sm text-emerald-700 hover:bg-emerald-50 disabled:opacity-50">
                Make a new secret
              </button>
            </div>
            <p className="mt-1 text-xs text-slate-500">Both sides must use exactly the same secret. Keep it private: share it with the client only.</p>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => save({ enabled, secret }, enabled ? "Saved. Hashing is on for this client's projects." : "Saved. Hashing is off.")}
              disabled={saving || !dirty}
              className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              {saving ? "Saving…" : "Save hashing setting"}
            </button>
            {msg && <span className={`text-sm ${msg.ok ? "text-emerald-700" : "text-red-600"}`}>{msg.text}</span>}
          </div>
          <p className="text-xs text-slate-500">Changes reach live respondents within about 5 minutes.</p>
        </div>
      )}
    </section>
  );
}
