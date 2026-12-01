// FILE: src/app/(app)/api-module/ApiClientFilter.tsx
"use client";

import React, { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

export type ApiClientItem = {
  id: string;
  code: string;
  name: string;
  providerType: string | null;
  countries: string[];
};

/** Loads the API clients once (used by the filter and the sync button). */
export function useApiClients() {
  const [clients, setClients] = useState<ApiClientItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const ctrl = new AbortController();
    fetch("/api/api-module/clients", { cache: "no-store", signal: ctrl.signal })
      .then(async (r) => {
        const j = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(j?.detail || j?.error || `HTTP ${r.status}`);
        setClients(Array.isArray(j.items) ? j.items : []);
      })
      .catch((e) => {
        if (e?.name !== "AbortError") setError(String(e?.message || e));
      })
      .finally(() => setLoading(false));
    return () => ctrl.abort();
  }, []);

  return { clients, loading, error };
}

/** The selected client lives in the URL (?clientId=) so every API page shares it. */
export function useSelectedClientId(): [string, (id: string) => void] {
  const sp = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const clientId = sp.get("clientId") || "";

  const setClientId = (id: string) => {
    const next = new URLSearchParams(sp.toString());
    if (id) next.set("clientId", id);
    else next.delete("clientId");
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname);
  };

  return [clientId, setClientId];
}

export default function ApiClientFilter({
  clients,
  loading,
  value,
  onChange,
  right,
}: {
  clients: ApiClientItem[];
  loading: boolean;
  value: string;
  onChange: (id: string) => void;
  right?: React.ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-center gap-3 rounded-xl border bg-white px-4 py-3 shadow-sm">
      <label htmlFor="api-client" className="text-sm font-semibold text-slate-700">
        Client
      </label>
      <select
        id="api-client"
        className="min-w-[240px] rounded-lg border px-3 py-2 text-sm"
        value={value}
        disabled={loading}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="">All API clients</option>
        {clients.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
            {c.countries.length ? ` (${c.countries.join(", ")})` : ""}
          </option>
        ))}
      </select>
      <div className="ml-auto flex items-center gap-2">{right}</div>
    </div>
  );
}
