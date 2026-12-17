"use client";
export const runtime = 'edge';

import { managerOptions } from "@/lib/project-managers";
import React, { useMemo, useState, useEffect } from "react";
import { COUNTRIES, getLanguagesForCountry } from "@/data/countries";
import { useClientsLite } from "@/hooks/useClientsLite";
import { useRouter, useSearchParams } from "next/navigation";

/* ---------- small helpers ---------- */
const toNum = (v: string) =>
  v === "" || v === undefined || v === null ? undefined : Number(v);
const toISO = (v: string) => (v ? new Date(v).toISOString() : undefined);

/* ---------- success dialog ---------- */
function SuccessDialog({
  open,
  onClose,
  message = "Project Created Successfully",
}: {
  open: boolean;
  onClose: () => void;
  message?: string;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/40">
      <div className="w-[420px] max-w-[90vw] rounded-xl bg-white p-6 shadow-2xl">
        <p className="text-center text-lg font-semibold text-slate-800">
          {message}
        </p>
        <div className="mt-6 flex justify-center">
          <button
            onClick={onClose}
            className="min-w-[90px] rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-400"
          >
            OK
          </button>
        </div>
      </div>
    </div>
  );
}

type ApiSurveySelection = {
  id: string;
  clientId: string;
  providerType: string;
  countryCode: string;
  surveyCode: string;
  quotaId: string;
  surveyName: string;
  quota: string | null;
  loi: string | null;
  ir: string | null;
  cpi: string | null;
  liveUrl: string | null;
  testUrl: string | null;
  targetingJson: string | null;
  rawSurveyJson: string | null;
  projectId: string | null;
};

export default function SingleProject() {
  const { clients, loading: clientsLoading, error: clientsError } =
    useClientsLite();

  const router = useRouter();
  const searchParams = useSearchParams();
  const selectionId = (searchParams.get("selectionId") || "").trim();
  // Clone: the form opens pre-filled from this project; every field stays editable
  const cloneFrom = (searchParams.get("cloneFrom") || "").trim();
  const [cloneSource, setCloneSource] = useState<{ code: string; name: string } | null>(null);
  const [cloneParts, setCloneParts] = useState({ surveyLinks: true, prescreen: true, quotas: true, suppliers: true });
  const [cloneNote, setCloneNote] = useState<string | null>(null);

  const [createdId, setCreatedId] = useState<string | null>(null);
  const [loadingSelection, setLoadingSelection] = useState(false);

  const [form, setForm] = useState({
    clientId: "",
    projectName: "",
    managerEmail: "",
    category: "",
    projectType: "Adhocs",
    description: "",

    country: "",
    language: "",
    currency: "USD",

    loi: "",
    ir: "",
    sampleSize: "",
    clickQuota: "",

    projectCpi: "",
    supplierCpi: "",

    startDate: "",
    endDate: "",

    preScreen: false,
    exclude: false,
    geoLocation: false,
    dynamicThanks: false,
    uniqueIp: false,
    uniqueIpDepth: "",
    tSign: false,
    speeder: false,
    speederDepth: "",

    sentryProjectId: "",
    sentryTemplateId: "",
    sentryLiveUrl: "",
    sentryTestUrl: "",
    sentryReportingUrl: "",
    sentryProjectStatus: "",
    sentryHashingEnabled: false,
    sentryVerisoulEnabled: false,
    sentryVerisoulTermFake: false,
    sentryVerisoulTermSuspicious: false,


    mobile: true,
    tablet: false,
    desktop: false,
    sentryEnabled: false,
    quotasEnabled: false,

  });

  const update = (k: keyof typeof form, v: any) =>
    setForm((s) => ({ ...s, [k]: v }));

  const LANGUAGE_OPTS = useMemo(
    () => getLanguagesForCountry(form.country),
    [form.country]
  );

  useEffect(() => {
    if (!form.language) return;
    const stillValid = LANGUAGE_OPTS.some((l) => l.code === form.language);
    if (!stillValid) update("language", "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.country, LANGUAGE_OPTS.length]);

  useEffect(() => {
    let alive = true;

    if (!selectionId) return;

    (async () => {
      setLoadingSelection(true);
      try {
        const res = await fetch(`/api/api-survey-selection/${selectionId}`);
        if (!res.ok) throw new Error(`Failed to load selection (${res.status})`);
        const sel: ApiSurveySelection = await res.json();

        if (!alive) return;

        const today = new Date();
        const after7 = new Date();
        after7.setDate(today.getDate() + 7);

        const yyyyMmDd = (d: Date) => d.toISOString().slice(0, 10);

        setForm((prev) => ({
          ...prev,
          clientId: sel.clientId || prev.clientId,
          projectName: sel.surveyName || prev.projectName,
          country: sel.countryCode || prev.country,
          loi: sel.loi || prev.loi,
          ir: sel.ir ? String(sel.ir).replace("%", "") : prev.ir,
          sampleSize: sel.quota || prev.sampleSize,
          projectCpi: sel.cpi || prev.projectCpi,
          supplierCpi: sel.cpi || prev.supplierCpi,
          category: prev.category || "API Survey",
          description:
            prev.description ||
            `Provider: ${sel.providerType}\nSurveyCode: ${sel.surveyCode}\nQuotaId: ${sel.quotaId}`,
          startDate: prev.startDate || yyyyMmDd(today),
          endDate: prev.endDate || yyyyMmDd(after7),
        }));
      } catch (e) {
        console.error(e);
      } finally {
        if (alive) setLoadingSelection(false);
      }
    })();

    return () => {
      alive = false;
    };
  }, [selectionId]);

  useEffect(() => {
    if (!cloneFrom) return;
    let alive = true;
    (async () => {
      try {
        const res = await fetch(`/api/projects/${encodeURIComponent(cloneFrom)}`);
        if (!res.ok) throw new Error(`Could not load the project to clone (${res.status})`);
        const p = await res.json();
        if (!alive) return;
        const day = (v: any) => (v ? String(v).slice(0, 10) : "");
        setCloneSource({ code: p.code ?? "", name: p.name ?? "" });
        setForm((prev) => ({
          ...prev,
          clientId: p.clientId ?? "",
          projectName: p.name ? `${p.name} (copy)` : "",
          managerEmail: p.managerEmail ?? "",
          category: p.category ?? "",
          projectType: p.projectType ?? "Adhocs",
          description: p.description ?? "",
          country: p.countryCode ?? "",
          language: p.languageCode ?? "",
          currency: p.currency ?? "USD",
          loi: String(p.loi ?? ""),
          ir: String(p.ir ?? ""),
          sampleSize: String(p.sampleSize ?? ""),
          clickQuota: p.clickQuota != null ? String(p.clickQuota) : "",
          projectCpi: p.projectCpi != null ? String(p.projectCpi) : "",
          supplierCpi: p.supplierCpi != null ? String(p.supplierCpi) : "",
          startDate: day(p.startDate),
          endDate: day(p.endDate),
          preScreen: !!p.preScreen,
          exclude: !!p.exclude,
          geoLocation: !!p.geoLocation,
          dynamicThanks: !!p.dynamicThanksUrl,
          uniqueIp: !!p.uniqueIp,
          uniqueIpDepth: p.uniqueIpDepth != null ? String(p.uniqueIpDepth) : "",
          tSign: !!p.tSign,
          speeder: !!p.speeder,
          speederDepth: p.speederDepth != null ? String(p.speederDepth) : "",
          // a clone gets its own Sentry project when saved: only the settings are copied
          sentryEnabled: !!p.sentryEnabled,
          sentryTemplateId: p.sentryTemplateId ?? "",
          sentryHashingEnabled: !!p.sentryHashingEnabled,
          sentryVerisoulEnabled: !!p.sentryVerisoulEnabled,
          sentryVerisoulTermFake: !!p.sentryVerisoulTermFake,
          sentryVerisoulTermSuspicious: !!p.sentryVerisoulTermSuspicious,
          quotasEnabled: !!p.quotasEnabled,
          mobile: !!p.mobile,
          tablet: !!p.tablet,
          desktop: !!p.desktop,
        }));
      } catch (e: any) {
        if (alive) setErr(e?.message || "Could not load the project to clone");
      }
    })();
    return () => {
      alive = false;
    };
  }, [cloneFrom]);

  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [successOpen, setSuccessOpen] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErr(null);
    try {
      const body = {
        clientId: form.clientId,

        name: form.projectName,
        manager: form.managerEmail,
        category: form.category,
        projectType: form.projectType,
        description: form.description || null,

        country: form.country,
        language: form.language,
        currency: form.currency || "USD",

        loi: toNum(form.loi),
        ir: toNum(form.ir),
        sampleSize: toNum(form.sampleSize),
        clickQuota: toNum(form.clickQuota),

        projectCpi: form.projectCpi === "" ? undefined : form.projectCpi,
        supplierCpi: form.supplierCpi === "" ? null : form.supplierCpi,

        startDate: toISO(form.startDate),
        endDate: toISO(form.endDate),

        preScreen: form.preScreen,
        sentryEnabled: form.sentryEnabled,
        quotasEnabled: form.quotasEnabled,
        exclude: form.exclude,
        geoLocation: form.geoLocation,
        dynamicThanks: form.dynamicThanks,
        dynamicThanksUrl: form.dynamicThanks,
        uniqueIp: form.uniqueIp,
        uniqueIpDepth: form.uniqueIpDepth === "" ? null : Number(form.uniqueIpDepth),
        tSign: form.tSign,
        speeder: form.speeder,
        speederDepth: form.speederDepth === "" ? null : Number(form.speederDepth),

        sentryProjectId: form.sentryEnabled ? form.sentryProjectId : null,
        sentryTemplateId: form.sentryEnabled ? form.sentryTemplateId : null,
        sentryLiveUrl: form.sentryEnabled ? form.sentryLiveUrl : null,
        sentryTestUrl: form.sentryEnabled ? form.sentryTestUrl : null,
        sentryReportingUrl: form.sentryEnabled ? form.sentryReportingUrl : null,
        sentryProjectStatus: form.sentryEnabled ? form.sentryProjectStatus : null,
        sentryHashingEnabled: form.sentryHashingEnabled,
        sentryVerisoulEnabled: form.sentryVerisoulEnabled,
        sentryVerisoulTermFake: form.sentryVerisoulTermFake,
        sentryVerisoulTermSuspicious: form.sentryVerisoulTermSuspicious,


        mobile: form.mobile,
        tablet: form.tablet,
        desktop: form.desktop,
      };

      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error(await res.text());
      const created = await res.json();
      setCreatedId(created.id);

      if (cloneFrom && created?.id) {
        const c = await fetch(`/api/projects/${encodeURIComponent(created.id)}/clone-from`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sourceId: cloneFrom, ...cloneParts }),
        });
        const cj = await c.json().catch(() => null);
        if (!c.ok) {
          setCloneNote(`Project created, but copying from ${cloneSource?.code || "the original"} failed: ${cj?.detail || cj?.error || c.status}`);
        } else {
          const k = cj?.copied || {};
          setCloneNote(
            `Copied from ${cloneSource?.code || "the original"}: ${[
              k.surveyLinks ? "survey links" : "",
              k.countries ? `${k.countries} countries` : "",
              k.questions ? `${k.questions} prescreen questions` : "",
              k.quotas ? `${k.quotas} quotas` : "",
              k.suppliers ? `${k.suppliers} suppliers` : "",
            ].filter(Boolean).join(", ") || "nothing extra"}.`
          );
        }
      }

      if (selectionId && created?.id) {
        await fetch(`/api/api-survey-selection/${selectionId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            projectId: created.id,
          }),
        });
      }

      setSuccessOpen(true);
    } catch (e: any) {
      setErr(e?.message || "Save failed");
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <form onSubmit={onSubmit} noValidate className="space-y-6">
        <h1 className="text-xl font-semibold">
          {cloneFrom ? `Clone of ${cloneSource?.code || "project"}` : "Single Project"}
        </h1>

        {cloneFrom ? (
          <div className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
            <div>
              {cloneSource
                ? `Pre-filled from ${cloneSource.code} – ${cloneSource.name}. Change anything before saving; a new project code is given on save.`
                : "Loading the project to clone…"}
            </div>
            <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1">
              <span className="font-medium">Also copy:</span>
              {(
                [
                  ["surveyLinks", "Client survey links & countries"],
                  ["prescreen", "Prescreen questions"],
                  ["quotas", "Quotas"],
                  ["suppliers", "Supplier mappings"],
                ] as const
              ).map(([k, label]) => (
                <label key={k} className="inline-flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    className="h-4 w-4 accent-emerald-600"
                    checked={cloneParts[k]}
                    onChange={(e) => setCloneParts((s) => ({ ...s, [k]: e.target.checked }))}
                  />
                  {label}
                </label>
              ))}
            </div>
            <div className="mt-1 text-xs text-emerald-800/80">
              Respondents, counts and unused unique client links are never copied. Quotas based on a prescreen question need the prescreen copied too.
            </div>
          </div>
        ) : null}

        {selectionId && (
          <div className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
            {loadingSelection
              ? "Loading API Survey selection..."
              : "Form prefilled from API Survey selection. You can still edit the values before submitting."}
          </div>
        )}

        <div className="grid grid-cols-12 gap-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="col-span-12 md:col-span-6 xl:col-span-4">
            <label className="mb-1 block text-xs font-medium">Client*</label>
            <select
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              value={form.clientId}
              onChange={(e) => update("clientId", e.target.value)}
              required
            >
              <option value="">
                {clientsLoading ? "Loading..." : "-- Select Client --"}
              </option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            {clientsError && (
              <p className="mt-1 text-xs text-rose-600">{clientsError}</p>
            )}
          </div>

          <div className="col-span-12 md:col-span-6 xl:col-span-4">
            <label className="mb-1 block text-xs font-medium">
              Project Name*
            </label>
            <input
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              value={form.projectName}
              onChange={(e) => update("projectName", e.target.value)}
              required
            />
          </div>

          <div className="col-span-12 md:col-span-6 xl:col-span-4">
            <label className="mb-1 block text-xs font-medium">
              Project Manager*
            </label>
            <select
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              value={form.managerEmail}
              onChange={(e) => update("managerEmail", e.target.value)}
              required
            >
              <option value="">Select project manager</option>
              {managerOptions(form.managerEmail).map((n) => (
                <option key={n} value={n}>{n}</option>
              ))}
            </select>
          </div>

          <div className="col-span-12 md:col-span-6 xl:col-span-4">
            <label className="mb-1 block text-xs font-medium">
              Project Country*
            </label>
            <select
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              value={form.country}
              onChange={(e) => update("country", e.target.value)}
              required
            >
              <option value="">-- Select --</option>
              {COUNTRIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="col-span-12 md:col-span-6 xl:col-span-4">
            <label className="mb-1 block text-xs font-medium">
              Project Language*
            </label>
            <select
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              value={form.language}
              onChange={(e) => update("language", e.target.value)}
              required
              disabled={!form.country}
            >
              <option value="">
                {form.country ? "-- Select Language --" : "Select country first"}
              </option>
              {LANGUAGE_OPTS.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.name}
                </option>
              ))}
            </select>
          </div>

          <div className="col-span-12 md:col-span-6 xl:col-span-4">
            <label className="mb-1 block text-xs font-medium">
              Project Type*
            </label>
            <select
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              value={form.projectType}
              onChange={(e) => update("projectType", e.target.value)}
              required
            >
              <option value="Adhocs">Adhocs</option>
              <option value="Recontact">Recontact</option>
              <option value="Recontact-1">Recontact-1 (link per respondent)</option>
            </select>
          </div>

          <div className="col-span-12 md:col-span-6 xl:col-span-4">
            <label className="mb-1 block text-xs font-medium">Currency*</label>
            <input
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              value={form.currency}
              onChange={(e) => update("currency", e.target.value)}
            />
          </div>

          <div className="col-span-12 md:col-span-4">
            <label className="mb-1 block text-xs font-medium">
              LOI (minutes)*
            </label>
            <input
              type="number"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              value={form.loi}
              onChange={(e) => update("loi", e.target.value)}
              required
            />
          </div>
          <div className="col-span-12 md:col-span-4">
            <label className="mb-1 block text-xs font-medium">IR %*</label>
            <input
              type="number"
              step="0.01"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              value={form.ir}
              onChange={(e) => update("ir", e.target.value)}
              required
            />
          </div>
          <div className="col-span-12 md:col-span-4">
            <label className="mb-1 block text-xs font-medium">
              Sample Size*
            </label>
            <input
              type="number"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              value={form.sampleSize}
              onChange={(e) => update("sampleSize", e.target.value)}
              required
            />
          </div>

          <div className="col-span-12 md:col-span-6">
            <label className="mb-1 block text-xs font-medium">Project CPI*</label>
            <input
              type="number"
              step="0.01"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              value={form.projectCpi}
              onChange={(e) => update("projectCpi", e.target.value)}
              required
            />
          </div>
          <div className="col-span-12 md:col-span-6">
            <label className="mb-1 block text-xs font-medium">Supplier CPI</label>
            <input
              type="number"
              step="0.01"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              value={form.supplierCpi}
              onChange={(e) => update("supplierCpi", e.target.value)}
            />
          </div>

          <div className="col-span-12 md:col-span-6">
            <label className="mb-1 block text-xs font-medium">Start Date*</label>
            <input
              type="date"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              value={form.startDate}
              onChange={(e) => update("startDate", e.target.value)}
              required
            />
          </div>
          <div className="col-span-12 md:col-span-6">
            <label className="mb-1 block text-xs font-medium">End Date*</label>
            <input
              type="date"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              value={form.endDate}
              onChange={(e) => update("endDate", e.target.value)}
              required
            />
          </div>

          <div className="col-span-12 grid grid-cols-2 gap-3 md:grid-cols-4">
            {(
              [
                "preScreen",
                "sentryEnabled",
                "quotasEnabled",
                "exclude",
                "geoLocation",
                "dynamicThanks",
                "uniqueIp",
                "tSign",
                "speeder",
                "mobile",
                "tablet",
                "desktop",
              ] as const
            ).map((k) => (
              <label key={k} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={(form as any)[k]}
                  onChange={(e) => update(k, e.target.checked)}
                />
                <span>
  {k === "sentryEnabled" ? "Sentry" 
  : k === "quotasEnabled" ? "Quotas"
  : k}
</span>
              </label>
            ))}
          </div>

          <div className="col-span-12 md:col-span-6">
            <label className="mb-1 block text-xs font-medium">Unique IP depth</label>
            <input
              type="number"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              value={form.uniqueIpDepth}
              onChange={(e) => update("uniqueIpDepth", e.target.value)}
            />
          </div>
          <div className="col-span-12 md:col-span-6">
            <label className="mb-1 block text-xs font-medium">Speeder depth</label>
            <input
              type="number"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              value={form.speederDepth}
              onChange={(e) => update("speederDepth", e.target.value)}
            />
          </div>

          {form.sentryEnabled && (
  <>
    <div className="col-span-12">
      <h3 className="text-sm font-semibold text-slate-700 mt-4">
        Sentry Configuration
      </h3>
    </div>

    <div className="col-span-12 md:col-span-6">
      <label className="mb-1 block text-xs font-medium">Sentry Project ID</label>
      <input
        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
        value={form.sentryProjectId}
        onChange={(e) => update("sentryProjectId", e.target.value)}
      />
    </div>

    <div className="col-span-12 md:col-span-6">
      <label className="mb-1 block text-xs font-medium">Sentry Template ID</label>
      <input
        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
        value={form.sentryTemplateId}
        onChange={(e) => update("sentryTemplateId", e.target.value)}
      />
    </div>

    <div className="col-span-12 md:col-span-6">
      <label className="mb-1 block text-xs font-medium">Sentry Live URL</label>
      <input
        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
        value={form.sentryLiveUrl}
        onChange={(e) => update("sentryLiveUrl", e.target.value)}
      />
    </div>

    <div className="col-span-12 md:col-span-6">
      <label className="mb-1 block text-xs font-medium">Sentry Test URL</label>
      <input
        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
        value={form.sentryTestUrl}
        onChange={(e) => update("sentryTestUrl", e.target.value)}
      />
    </div>

    <div className="col-span-12 md:col-span-6">
      <label className="mb-1 block text-xs font-medium">Sentry Reporting URL</label>
      <input
        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
        value={form.sentryReportingUrl}
        onChange={(e) => update("sentryReportingUrl", e.target.value)}
      />
    </div>

    <div className="col-span-12 md:col-span-6">
      <label className="mb-1 block text-xs font-medium">Sentry Project Status</label>
      <input
        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
        value={form.sentryProjectStatus}
        onChange={(e) => update("sentryProjectStatus", e.target.value)}
      />
    </div>

    <div className="col-span-12 md:col-span-6">
  <label className="mb-1 block text-xs font-medium">Sentry Hashing Enabled</label>
  <input
  type="checkbox"
  checked={form.sentryHashingEnabled}
  onChange={(e) => update("sentryHashingEnabled", e.target.checked)}
/>
</div>

    <div className="col-span-12 md:col-span-6">
  <label className="mb-1 block text-xs font-medium">Enable Verisoul</label>
  <input
  type="checkbox"
  checked={form.sentryVerisoulEnabled}
  onChange={(e) => update("sentryVerisoulEnabled", e.target.checked)}
/>
</div>

<div className="col-span-12 md:col-span-6">
  <label className="mb-1 block text-xs font-medium">Terminate Fake</label>
  <input
  type="checkbox"
    checked={form.sentryVerisoulTermFake}
    onChange={(e) => update("sentryVerisoulTermFake", e.target.checked)}
/>
</div>
    
<div className="col-span-12 md:col-span-6">
  <label className="mb-1 block text-xs font-medium">Terminate Suspicious</label>
  <input
  type="checkbox"
    checked={form.sentryVerisoulTermSuspicious}
    onChange={(e) => update("sentryVerisoulTermSuspicious", e.target.checked)}
  />
</div>
  </>
)}
        </div>

        {err && (
  <div className="rounded-md bg-rose-50 px-3 py-2 text-rose-700">
    {err}
  </div>
)}

<div className="flex justify-end gap-3">
  <button
    type="button"
    onClick={() => history.back()}
    className="rounded-lg border border-slate-300 bg-white px-5 py-2 text-sm"
    disabled={saving}
  >
    Cancel
  </button>
  <button
    type="submit"
    className="rounded-lg bg-emerald-600 px-5 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-60"
    disabled={saving}
  >
    {saving ? "Saving..." : "Submit"}
  </button>
</div>

</form>

<SuccessDialog
        open={successOpen}
        onClose={() => {
          setSuccessOpen(false);
          if (createdId) {
            const from =
              selectionId && selectionId.trim() !== ""
                ? "apiprojectlist"
                : "projectlist";

            router.push(
              `/projects/projectdetail?id=${createdId}&from=${encodeURIComponent(from)}`
            );
          }
        }}
        message={cloneNote ? `Project Created Successfully. ${cloneNote}` : "Project Created Successfully"}
      />
    </>
  );
}