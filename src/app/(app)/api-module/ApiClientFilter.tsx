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

/** Loads the API clients once. */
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

/** URL query helpers: the client and other filters live in the URL. */
export function useQueryParam(name: string): [string, (v: string) => void] {
  const sp = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const value = sp.get(name) || "";
  const set = (v: string) => {
    const next = new URLSearchParams(sp.toString());
    if (v) next.set(name, v);
    else next.delete(name);
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname);
  };
  return [value, set];
}

export function useSelectedClientId(): [string, (id: string) => void] {
  return useQueryParam("clientId");
}
