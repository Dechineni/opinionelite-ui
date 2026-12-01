"use client";

import { useState } from "react";

/** "Send to API vendors" on/off switch for a regular project. */
export default function VendorApiToggle({
  projectId,
  initialEnabled,
}: {
  projectId: string;
  initialEnabled: boolean;
}) {
  const [enabled, setEnabled] = useState(initialEnabled);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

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
    <div className="mb-3 flex items-center justify-end gap-2 text-sm">
      {note ? <span className="text-slate-500">{note}</span> : null}
      <span className="font-medium text-slate-700">Send to API vendors</span>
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
    </div>
  );
}
