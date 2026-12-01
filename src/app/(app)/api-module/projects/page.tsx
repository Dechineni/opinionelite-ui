// FILE: src/app/(app)/api-module/projects/page.tsx
"use client";
export const runtime = "edge";

import React, { Suspense } from "react";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import ApiProjectList from "../../projects/ApiProjectList";
import ApiClientFilter, { useApiClients, useSelectedClientId } from "../ApiClientFilter";

function ApiProjectsInner() {
  const { clients, loading } = useApiClients();
  const [clientId, setClientId] = useSelectedClientId();
  const sp = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const countryCode = (sp.get("countryCode") || "").toUpperCase();

  const countries = Array.from(
    new Set(
      (clientId ? clients.filter((c) => c.id === clientId) : clients).flatMap((c) => c.countries)
    )
  ).sort();

  const setCountry = (cc: string) => {
    const next = new URLSearchParams(sp.toString());
    if (cc) next.set("countryCode", cc);
    else next.delete("countryCode");
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname);
  };

  return (
    <div className="p-6">
      <h1 className="mb-4 text-xl font-semibold text-slate-900">API Projects</h1>
      <ApiClientFilter
        clients={clients}
        loading={loading}
        value={clientId}
        onChange={setClientId}
        right={
          <select
            aria-label="Country"
            className="rounded-lg border px-3 py-2 text-sm"
            value={countryCode}
            onChange={(e) => setCountry(e.target.value)}
          >
            <option value="">All countries</option>
            {countries.map((cc) => (
              <option key={cc} value={cc}>
                {cc}
              </option>
            ))}
          </select>
        }
      />
      <ApiProjectList clientId={clientId} countryCode={countryCode} />
    </div>
  );
}

export default function ApiProjectsPage() {
  return (
    <Suspense fallback={null}>
      <ApiProjectsInner />
    </Suspense>
  );
}
