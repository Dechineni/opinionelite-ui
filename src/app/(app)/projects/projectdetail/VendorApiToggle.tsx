"use client";

import { useState } from "react";

/** "Send to API vendors" on/off switch for a regular project. */
export default function VendorApiToggle({
  projectId,
  initialEnabled,
  initialOverride,
  isApiProject = false,
}: {
  projectId: string;
  initialEnabled: boolean;
  initialOverride: number | null;
  isApiProject?: boolean;
}) {
  const [enabled, setEnabled] = useState(initialEnabled);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [override, setOverride] = useState<string>(initialOverride == null ? "" : initialOverride.toFixed(2));
  const [saved, setSaved] = useState<string>(initialOverride == null ? "" : initialOverride.toFixed(2));

  async function saveOverride() {
    setBusy(true);
    setNote(null);
    try {
      const res = await fetch(`/api/projects/${encodeURIComponent(projectId)}/vendor-api`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ vendorCpiOverride: override.trim() === "" ? null : Number(override) }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j?.error || "Save failed");
      const v = j.vendorCpiOverride == null ? "" : Number(j.vendorCpiOverride).toFixed(2);
      setOverride(v);
      setSaved(v);
      setNote(v ? `API vendors get US$${v} on this project` : "API vendors get their % of the client CPI");
    } catch (e: any) {
      setNote(String(e?.message || e));
    } finally {
      setBusy(false);
    }
  }

  async function toggle() {
    const next = !enabled;
    setBusy(true);
    setNote(null);
    try {
      const res = await fetch(`/api/projects/${encodeURIComponent(projectId)}/vendor-api`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled: next }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j?.error || "Update failed");
      setEnabled(next);
      setNote(
        next
          ? `Shared with ${j.vendors} API vendor${j.vendors === 1 ? "" : "s"}`
          : "Removed from API vendors' lists"
      );
    } catch (e: any) {
      setNote(String(e?.message || e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mb-3 flex flex-wrap items-center justify-end gap-2 text-sm">
      {note ? <span className="text-slate-500">{note}</span> : null}
      <label className="flex items-center gap-1 text-slate-700" title="Fixed CPI for API vendors on this project. Blank = each vendor's % of the client CPI.">
        <span className="font-medium">Vendor CPI</span>
        <span className="text-slate-500">US$</span>
        <input
          type="number"
          min={0}
          step="0.01"
          placeholder="% rule"
          aria-label="Vendor CPI override for this project"
          className="w-20 rounded-md border px-2 py-1 text-sm"
          value={override}
          onChange={(e) => setOverride(e.target.value)}
        />
      </label>
      {override !== saved ? (
        <button type="button" disabled={busy} onClick={saveOverride} className="rounded-md border px-2 py-1 text-xs font-medium hover:bg-slate-50 disabled:opacity-50">
          Save
        </button>
      ) : null}
      {!isApiProject ? (
        <>
          <span className="ml-2 font-medium text-slate-700">Send to API vendors</span>
          <button
            type="button"
            role="switch"
            aria-checked={enabled}
            aria-label="Send to API vendors"
            disabled={busy}
            onClick={toggle}
            className={`relative h-6 w-11 rounded-full transition-colors disabled:opacity-50 ${enabled ? "bg-emerald-600" : "bg-slate-300"}`}
          >
            <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${enabled ? "left-[22px]" : "left-0.5"}`} />
          </button>
          <span className={`w-7 font-semibold ${enabled ? "text-emerald-700" : "text-slate-500"}`}>{enabled ? "On" : "Off"}</span>
        </>
      ) : null}
    </div>
  );
}
