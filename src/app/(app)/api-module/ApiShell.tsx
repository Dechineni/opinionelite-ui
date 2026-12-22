// FILE: src/app/(app)/api-module/ApiShell.tsx
"use client";

import React, { Suspense } from "react";
import { useApiClients, useSelectedClientId, type ApiClientItem } from "./ApiClientFilter";

export const API_TABS = [
  { key: "dashboard", label: "Dashboard" },
  { key: "projects", label: "API projects" },
  { key: "connections", label: "Client connections" },
  { key: "ratecard", label: "Rate card" },
  { key: "router", label: "Router & supplier links" },
  { key: "recon", label: "Reconciliation" },
  { key: "reports", label: "API reports" },
  { key: "vendors", label: "Vendor API" },
  { key: "cint", label: "Cint" },
] as const;

export type ApiTabKey = (typeof API_TABS)[number]["key"];

export type ApiTabProps = {
  clientId: string;
  clients: ApiClientItem[];
};

function ShellInner({
  tab,
  children,
}: {
  tab: ApiTabKey;
  children: (p: ApiTabProps) => React.ReactNode;
}) {
  const { clients, loading, error } = useApiClients();
  const [clientId, setClientId] = useSelectedClientId();
  const keep = clientId ? `?clientId=${encodeURIComponent(clientId)}` : "";

  return (
    <div className="p-6">
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-semibold text-slate-900">API</h1>
        <span className="text-sm text-slate-500">Client API projects, router and reports</span>
        <div className="ml-auto flex items-center gap-2">
          <label htmlFor="api-client" className="text-sm text-slate-600">
            Client
          </label>
          <select
            id="api-client"
            className="min-w-[220px] rounded-lg border bg-white px-3 py-2 text-sm"
            value={clientId}
            disabled={loading}
            onChange={(e) => setClientId(e.target.value)}
          >
            <option value="">All clients</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <nav className="mb-5 flex flex-wrap gap-1 border-b" aria-label="API sections">
        {API_TABS.map((t) => (
          <a
            key={t.key}
            href={`/api-module/${t.key}${keep}`}
            className={[
              "-mb-px border-b-2 px-3 py-2 text-sm font-medium",
              t.key === tab
                ? "border-emerald-600 text-emerald-700"
                : "border-transparent text-slate-600 hover:text-slate-900",
            ].join(" ")}
          >
            {t.label}
          </a>
        ))}
      </nav>

      {error ? (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>
      ) : null}

      {children({ clientId, clients })}
    </div>
  );
}

export default function ApiShell(props: {
  tab: ApiTabKey;
  children: (p: ApiTabProps) => React.ReactNode;
}) {
  return (
    <Suspense fallback={null}>
      <ShellInner {...props} />
    </Suspense>
  );
}

// ------------------------------------------------------------------ small UI kit

export const ui = {
  card: "rounded-xl border bg-white p-4 shadow-sm",
  h2: "mb-3 text-base font-semibold text-slate-900",
  table: "min-w-full text-sm",
  thead: "bg-slate-50 text-left text-[11px] font-semibold uppercase tracking-wide text-slate-500",
  th: "px-3 py-2 whitespace-nowrap",
  td: "px-3 py-2 whitespace-nowrap",
  num: "px-3 py-2 text-right tabular-nums whitespace-nowrap",
  input: "rounded-lg border px-3 py-2 text-sm",
  btn: "rounded-lg border bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50",
  btnPrimary:
    "rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50",
  muted: "text-sm text-slate-500",
};

export const money = (n: number | null | undefined, digits = 2) =>
  n == null || !Number.isFinite(Number(n)) ? "–" : `US$${Number(n).toFixed(digits)}`;

export const fmt = (n: number | null | undefined) =>
  n == null ? "–" : Number(n).toLocaleString("en-US");

export function Tile({ value, label }: { value: React.ReactNode; label: string }) {
  return (
    <div className="rounded-xl border bg-white px-4 py-3 shadow-sm">
      <div className="text-xl font-semibold text-slate-900">{value}</div>
      <div className="text-xs text-slate-500">{label}</div>
    </div>
  );
}

export function Modal({
  title,
  onClose,
  children,
  footer,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/40 p-6" role="dialog" aria-modal="true">
      <div className="w-full max-w-4xl rounded-2xl bg-white shadow-xl">
        <div className="flex items-center border-b px-5 py-4">
          <h3 className="text-lg font-semibold text-slate-900">{title}</h3>
          <button type="button" aria-label="Close" className="ml-auto rounded p-1 text-slate-500 hover:bg-slate-100" onClick={onClose}>
            ✕
          </button>
        </div>
        <div className="max-h-[70vh] overflow-y-auto px-5 py-4">{children}</div>
        {footer ? <div className="flex justify-end gap-2 border-t px-5 py-3">{footer}</div> : null}
      </div>
    </div>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
}) {
  return (
    <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
      <input type="checkbox" className="h-4 w-4 accent-emerald-600" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  );
}

/** fetch JSON and throw a readable error */
export async function api<T = any>(url: string, init?: RequestInit): Promise<T> {
  const r = await fetch(url, { cache: "no-store", ...init, headers: { "Content-Type": "application/json", ...(init?.headers || {}) } });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || (j && j.error && !j.results)) throw new Error(j?.detail ? `${j.error}: ${j.detail}` : j?.error || `HTTP ${r.status}`);
  return j as T;
}
