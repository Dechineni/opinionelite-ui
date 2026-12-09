"use client"

import React, { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw, Plus, Info, Search, Trash2, Grip, MoreVertical, GripVertical } from "lucide-react";

/* ------------------------------ confirm dialog ----------------------------- */
function ConfirmDialog({
  open,
  message = "Do you want to Delete?",
  yesText = "Yes",
  noText = "No",
  onYes,
  onNo,
}: {
  open: boolean;
  message?: string;
  yesText?: string;
  noText?: string;
  onYes: () => void | Promise<void>;
  onNo: () => void;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[210] flex items-center justify-center bg-black/30 p-4">
      <div className="w-[min(420px,92vw)] rounded-xl bg-white p-6 text-center shadow-2xl">
        <div className="mb-6 text-xl font-semibold text-slate-900">
          {message}
        </div>
        <div className="flex items-center justify-center gap-3">
          <button
            onClick={onYes}
            className="min-w-[88px] rounded-md bg-teal-600 px-4 py-2 text-sm font-medium text-white hover:bg-teal-700"
          >
            {yesText}
          </button>
          <button
            onClick={onNo}
            className="min-w-[88px] rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium hover:bg-slate-50"
          >
            {noText}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------ success dialog ----------------------------- */
function SuccessDialog({
  open,
  onClose,
  message = "Created Successfully!",
}: {
  open: boolean;
  onClose: () => void;
  message?: string;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/30 p-4">
      <div className="w-[min(360px,92vw)] rounded-xl bg-white p-6 text-center shadow-2xl">
        <div className="mb-5 text-lg font-semibold text-slate-900">
          {message}
        </div>
        <button
          onClick={onClose}
          className="rounded-md bg-teal-600 px-6 py-2 text-sm font-medium text-white hover:bg-teal-700"
        >
          OK
        </button>
      </div>
    </div>
  );
}

/* ---------------------------- validation dialog --------------------------- */
function ValidationDialog({
    open,
    message,
    onClose,
}: {
    open: boolean;
    message: string;
    onClose: () => void;
}) {
    if (!open) return null;

    return (
        <div className="fixed inset-0 z-[220] flex items-center justify-center bg-black/30 p-4">
            <div className="w-[min(420px,92vw)] rounded-xl bg-white p-6 text-center shadow-2xl">
                <div className="mb-5 text-base font-medium text-slate-900">
                    {message}
                </div>

                <button
                    onClick={onClose}
                    className="rounded-md bg-teal-600 px-6 py-2 text-sm font-medium text-white hover:bg-teal-700"
                >
                    OK
                </button>
            </div>
        </div>
    );
}

type Pagination = {
    page: number;
    pageSize: number;
    totalItems: number;
    totalPages: number;
    totalProjectQuotas: number;
};

type QuotaRow = {
    id: string;
    quotaName: string;
    status: string;
    targetCompletes: number;
    quotaPercent: number;
    totalAccesses: number;
    prescreenClicks: number;
    completes: number;
    terminates: number;
    overQuotas: number;
    oeOverQuotas: number;
};

type QuotaQuery = { page: number; pageSize: number; search: string; status: string };

export default function QuotasPanel({ projectId }: { projectId: string }) {
    // A project change must discard page, selection, edits and pending reads.
    return <ProjectQuotas key={projectId} projectId={projectId} />;
}

function ProjectQuotas({ projectId }: { projectId: string }) {
    const [activeTab, setActiveTab] = useState("quotas");
    const [query, setQuery] = useState<QuotaQuery>({ page: 1, pageSize: 10, search: "", status: "ALL" });
    const [searchInput, setSearchInput] = useState("");
    const [refreshVersion, setRefreshVersion] = useState(0);
    const [quotas, setQuotas] = useState<QuotaRow[]>([]);
    const [pagination, setPagination] = useState<Pagination>({ page: 1, pageSize: 10, totalItems: 0, totalPages: 0, totalProjectQuotas: 0 });
    const [loadedKey, setLoadedKey] = useState("");
    const [loadError, setLoadError] = useState("");
    const [mutating, setMutating] = useState(false);
    const mutationLock = useRef(false);
    const requestSequence = useRef(0);
    const [summary, setSummary] = useState({ totalTargetCompletes: 0, totalCompletes: 0, percentage: 0 });
    const router = useRouter();
    const [selectedQuotaIds, setSelectedQuotaIds] = useState<string[]>([]);
    const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
    const [successMessage, setSuccessMessage] = useState("");
    const [successOpen, setSuccessOpen] = useState(false);
    const [validationMessage, setValidationMessage] = useState("");
    const [validationOpen, setValidationOpen] = useState(false);

    const queryString = new URLSearchParams({
        page: String(query.page), pageSize: String(query.pageSize),
        search: query.search, status: query.status,
    }).toString();
    const requestKey = `${queryString}:${refreshVersion}`;
    const searchPending = searchInput.trim() !== query.search;
    const loading = searchPending || loadedKey !== requestKey;
    const canAct = !loading && !loadError && !mutating;

    useEffect(() => {
        if (!searchPending) return;
        const timer = window.setTimeout(() => {
            setLoadedKey("");
            setConfirmDeleteOpen(false);
            setQuery(prev => ({ ...prev, search: searchInput.trim(), page: 1 }));
        }, 350);
        return () => window.clearTimeout(timer);
    }, [searchInput, searchPending]);

    useEffect(() => {
        const controller = new AbortController();
        const sequence = ++requestSequence.current;
        setSelectedQuotaIds([]);
        setLoadError("");
        const isCurrent = () => !controller.signal.aborted && sequence === requestSequence.current;
        async function load() {
            try {
                const response = await fetch(`/api/projects/${encodeURIComponent(projectId)}/quotas?${queryString}`, {
                    cache: "no-store", signal: controller.signal,
                });
                const data = await response.json();
                if (!response.ok) throw new Error(data?.details || data?.error || "Failed to load quotas");
                if (!Array.isArray(data?.items) || !data?.pagination || !data?.summary) {
                    throw new Error("Invalid paginated quota response");
                }
                if (!isCurrent()) return;
                setQuotas(data.items);
                setPagination(data.pagination);
                setSummary(data.summary);
            } catch (error) {
                if (!isCurrent()) return;
                setQuotas([]);
                setLoadError(error instanceof Error ? error.message : "Failed to load quotas");
            } finally {
                if (isCurrent()) setLoadedKey(requestKey);
            }
        }
        void load();
        return () => controller.abort();
    }, [projectId, queryString, requestKey]);

    const changeQuery = (changes: Partial<QuotaQuery>) => {
        if (mutationLock.current) return;
        setSelectedQuotaIds([]);
        const next = { ...query, ...changes, search: searchInput.trim() };
        if (JSON.stringify(next) === JSON.stringify(query)) return;
        setConfirmDeleteOpen(false);
        setLoadedKey("");
        setQuery(next);
    };

    const reload = () => {
        setSelectedQuotaIds([]);
        setConfirmDeleteOpen(false);
        setLoadedKey("");
        // Respect the actual server page after a clamped response.
        if (!loading && !loadError) setQuery(prev => ({ ...prev, page: pagination.page }));
        setRefreshVersion(prev => prev + 1);
    };

    const toggleQuotaSelection = (quotaId: string) => {
        if (!canAct || mutationLock.current) return;
        setSelectedQuotaIds(prev => prev.includes(quotaId)
            ? prev.filter(id => id !== quotaId) : [...prev, quotaId]);
    };

    const deleteSelectedQuotas = async () => {
        if (!canAct || mutationLock.current) return;
        const visibleIds = new Set(quotas.map(quota => quota.id));
        const quotaIds = selectedQuotaIds.filter(id => visibleIds.has(id));
        if (!quotaIds.length) { setConfirmDeleteOpen(false); return; }
        mutationLock.current = true;
        setMutating(true);
        try {
            const response = await fetch(`/api/projects/${encodeURIComponent(projectId)}/quotas`, {
                method: "DELETE", headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ quotaIds }),
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data?.message || data?.error || "Failed to delete selected quotas");
            setSuccessMessage("Selected quotas deleted successfully.");
            setSuccessOpen(true);
        } catch (error) {
            window.alert(error instanceof Error ? error.message : "Failed to delete selected quotas");
        } finally {
            setConfirmDeleteOpen(false);
            reload();
            mutationLock.current = false;
            setMutating(false);
        }
    };

    const updateTargetCompletes = async (quotaId: string, value: number) => {
        if (!canAct || mutationLock.current) return;
        mutationLock.current = true;
        setMutating(true);
        try {
            const response = await fetch(`/api/projects/${encodeURIComponent(projectId)}/quotas/${encodeURIComponent(quotaId)}`, {
                method: "PATCH", headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ targetCompletes: value }),
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data?.message || data?.error || "Failed to update target completes");
        } catch (error) {
            window.alert(error instanceof Error ? error.message : "Failed to update target completes");
        } finally {
            // Refresh even after failure: a server write may already have committed.
            reload();
            mutationLock.current = false;
            setMutating(false);
        }
    };

    const firstRow = pagination.totalItems === 0 ? 0 : (pagination.page - 1) * pagination.pageSize + 1;
    const lastRow = pagination.totalItems === 0 ? 0 : firstRow + quotas.length - 1;
    const pageNumbers = Array.from({ length: Math.min(5, pagination.totalPages) }, (_, i) =>
        Math.max(1, Math.min(pagination.page - 2, pagination.totalPages - 4)) + i);

    return(
        <div className="quotas-main-container rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
           
           {/* Quotas Heading Section */}
            <div className="quotas-heading-container flex items-center justify-between">
                <div>
                    <h1 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                        Project Quotas <Info size={16} />
                    </h1>
                    <p className="mt-1 text-sm text-gray-500">
                        Create and manage quotas for your project
                    </p>
                </div>

                <div className="flex items-center gap-3">
                    <button
                        type="button"
                        onClick={() => { if (!mutationLock.current) reload(); }}
                        disabled={loading || mutating}
                        className="flex items-center justify-center gap-1.5 w-[100px] h-[35px] rounded-md border border-gray-300 bg-white text-sm font-medium cursor-pointer"
                    >
                        <RefreshCw size={15} />
                        Refresh
                    </button>

                    <button
                        type="button"
                        disabled={mutating}
                        onClick={() => { if (!mutationLock.current) router.push(`/projects/projectdetail?id=${projectId}&tab=prescreen`); }}
                        className="flex items-center gap-1.5 h-[35px] px-4 rounded-md bg-blue-600 text-white text-sm font-medium cursor-pointer"
                    >
                        <Plus size={16} />
                        Add Quota
                    </button>
                </div>
            </div>
           
            {/* Quotas Count Section */}
            <div className="quotas-count-container flex rounded-xl border border-slate-200 bg-white p-3 shadow-sm mt-3 w-full">

                <div className="flex-1 border-r border-slate-300 mr-3">
                    <h1 className="font-medium text-gray-500 text-sm">Total Quota Count</h1>
                    <h1 className="font-bold text-black mt-1.5 text-xl">{summary.totalTargetCompletes.toLocaleString()}</h1>
                    <h1 className="font-medium text-gray-500 text-sm mt-1.5">{summary.totalTargetCompletes > 0 ? "100.00%" : "0.00%"}</h1>
                </div>
                <div className="flex-1">
                    <h1 className="font-medium text-gray-500 text-sm">Total Completes</h1>
                    <h1 className="font-bold text-black mt-1.5 text-xl">{summary.totalCompletes.toLocaleString()}</h1>
                    <h1 className="font-medium text-gray-500 text-sm mt-1.5">{Number(summary.percentage ?? 0).toFixed(2)}%</h1>
                </div>
                
            </div>
            
            {/* Quotas Button Section */}
            <div className="quotas-buttons-container w-full mt-5">
                <div className="flex gap-2">
                    <button
                        onClick={() => setActiveTab("quotas")}
                        className={`px-4 py-2 ${
                            activeTab === "quotas"
                                ? "text-blue-600 border-b-2 border-blue-600 font-medium"
                                : "text-gray-500"
                        }`}
                    >
                        Quotas
                    </button>
                </div>
                <hr className="border border-gray-200 mt-[-1]"/>
            </div>
            
            {/* Quotas Filters Section */}
            <div className="quotas-filters-container mt-2 p-3 flex w-full">
                <div className="flex items-center gap-3 w-full">
                    <div className="flex items-center h-[35px] w-[220px] rounded-md border border-gray-300 px-3 gap-2">
                        <Search size={16} className="text-gray-500" />
                        <input
                            type="text"
                            className="flex-1 text-sm outline-none"
                            placeholder="Search quotas..."
                            aria-label="Search quotas"
                            maxLength={200}
                            value={searchInput}
                            disabled={mutating}
                            onChange={(e) => {
                                if (mutationLock.current) return;
                                setSelectedQuotaIds([]);
                                setConfirmDeleteOpen(false);
                                setSearchInput(e.target.value);
                            }}
                        />
                    </div>

                    <select
                        value={query.status}
                        aria-label="Quota status"
                        disabled={mutating}
                        onChange={(e) => changeQuery({ status: e.target.value, page: 1 })}
                        className="flex items-center h-[35px] w-[120px] rounded-md border border-gray-300 px-3">
                        <option value="ALL" className="text-sm">All Status</option>
                        <option value="Open" className="text-sm">Open</option>
                        <option value="Close" className="text-sm">Close</option>
                    </select>

                    <div className="ml-5 flex gap-1.5">
                        <button
                            type="button"
                            disabled={!canAct || selectedQuotaIds.length === 0}
                            onClick={() => {
                                if (canAct && !mutationLock.current && selectedQuotaIds.length > 0) {
                                    setConfirmDeleteOpen(true);
                                }
                            }}
                            className={`flex items-center gap-1 h-[35px] px-3 rounded-md border text-sm font-medium
                                ${
                                    selectedQuotaIds.length === 0
                                        ? "cursor-not-allowed opacity-50 text-gray-400"
                                        : "cursor-pointer text-red-500 border-red-300 bg-red-50"  
                                }`}
                        >
                            <Trash2 size={14} />
                            Delete
                        </button>
                    </div>

                    <button
                        type="button"
                        className="ml-auto flex items-center gap-1 h-[35px] px-3 rounded-md bg-white text-blue-500 border text-sm font-medium cursor-pointer"
                    >
                        <Grip size={14} />
                        Save Order
                    </button>
                </div>
            </div>

            {/* Quotas Table Section */}
            <div className="quotas-filters-container">
                <div className="mt-4 overflow-x-auto rounded-lg border border-slate-100">
                    <table className="w-full text-sm border-collapse">
                        <thead className="bg-gray-50 border-b border-gray-200">
                            <tr className="text-left text-gray-700">
                                <th className="px-3 py-3">
                                    <input type="checkbox"
                                        aria-label="Select all quotas on this page"
                                         disabled={!canAct || quotas.length === 0}
                                         checked={canAct && quotas.length > 0 && quotas.every(quota => selectedQuotaIds.includes(quota.id))}
                                        onChange={(e) => {
                                            if (!canAct || mutationLock.current) return;
                                            if (e.target.checked) {
                                                setSelectedQuotaIds(quotas.map((quota) => quota.id));
                                            } else {
                                                setSelectedQuotaIds([]);
                                            }
                                        }}
                                    />
                                </th>
                                <th className="px-2 py-3"></th>
                                <th className="px-3 py-3">#</th>
                                <th className="px-3 py-3">Quota Name</th>
                                <th className="px-3 py-3">Status</th>
                                <th className="px-3 py-3">Target Completes</th>
                                <th className="px-3 py-3">Quota %</th>
                                <th className="px-3 py-3">Total Accesses</th>
                                <th className="px-3 py-3">Presc. Clicks</th>
                                <th className="px-3 py-3">Completes</th>
                                <th className="px-3 py-3">Terminates</th>
                                <th className="px-3 py-3">Over Quotas</th>
                                <th className="px-3 py-3">OE Over Quotas</th>
                                <th className="px-3 py-3 text-center">Actions</th>
                            </tr>
                        </thead>

                        <tbody>
                            {loading ? (
                                <tr>
                                    <td colSpan={14} className="text-center py-4">
                                        Loading quotas...
                                    </td>
                                </tr>
                            ) : loadError ? (
                                <tr><td colSpan={14} role="alert" className="text-center py-4 text-red-600">{loadError} — use Refresh to retry.</td></tr>
                            ) : quotas.length === 0 ? (
                                <tr>
                                    <td colSpan={14} className="text-center py-4">
                                        {pagination.totalProjectQuotas === 0
                                            ? "No quotas synced yet. Use the Sync action from the Prescreen tab to create quotas from mapped options."
                                            : "No quotas match your search or status filter."}
                                    </td>
                                </tr>
                            ) : (
                                 quotas.map((quota, index) => (
                                    <tr
                                        key={quota.id}
                                        className="border-b border-gray-200"
                                    >
                                         <td className="px-3 py-4">
                                             <input type="checkbox"
                                                 aria-label={`Select ${quota.quotaName}`}
                                                 disabled={!canAct}
                                                 checked={selectedQuotaIds.includes(quota.id)}
                                                 onChange={() =>
                                                     toggleQuotaSelection(quota.id)
                                                 } />
                                         </td>
                                    <td className="px-2 py-4">
                                        <GripVertical
                                            size={16}
                                            className="text-gray-400 cursor-move"
                                        />
                                    </td>

                                    <td className="px-3 py-4">{firstRow + index}</td>

                                    <td className="px-3 py-4">
                                        <span className="font-medium text-blue-600 cursor-pointer">
                                            {quota.quotaName}
                                        </span>
                                    </td>

                                    <td className="px-3 py-4">
                                        <span
                                            className={`px-3 py-1 rounded-md text-xs font-medium ${quota.status === "Open"
                                                    ? "bg-green-100 text-green-700"
                                                    : "bg-red-100 text-red-700"
                                                }`}
                                        >
                                            {quota.status}
                                        </span>
                                    </td>

                                    <td className="px-3 py-4">
                                        <input
                                            type="number"
                                            min={0}
                                            step={1}
                                            aria-label={`Target completes for ${quota.quotaName}`}
                                            disabled={!canAct}
                                            defaultValue={quota.targetCompletes ?? 0}
                                            onBlur={(e) => {
                                                const previous = quota.targetCompletes ?? 0;
                                                const raw = e.target.value.trim();
                                                const value = Number(raw);
                                                if (!raw || !Number.isInteger(value) || value < 0 || value > 2147483647) {
                                                    e.target.value = String(previous);
                                                    setValidationMessage("Target Completes must be a non-negative whole number within the supported range.");
                                                    setValidationOpen(true);
                                                    return;
                                                }
                                                if (value === previous) {
                                                    e.target.value = String(previous);
                                                    return;
                                                }
                                                if (!canAct || mutationLock.current) {
                                                    e.target.value = String(previous);
                                                    return;
                                                }
                                                if (value < quota.completes) {
                                                    setValidationMessage(`Target Completes cannot be less than the current Completes (${quota.completes})`);
                                                    setValidationOpen(true);
                                                    e.target.value = String(quota.targetCompletes ?? 0);
                                                    return;
                                                }
                                                updateTargetCompletes(quota.id, value);
                                            }}
                                            className="w-24 rounded border border-slate-300 px-2 py-1 text-sm"
                                        />
                                    </td>

                                    <td className="px-3 py-4">
                                        {Number(quota.quotaPercent ?? 0).toFixed(2)}%
                                    </td>

                                    <td className="px-3 py-4">
                                        {quota.totalAccesses.toLocaleString()}
                                    </td>

                                    <td className="px-3 py-4">
                                        {quota.prescreenClicks?.toLocaleString()}
                                    </td>

                                    <td className="px-3 py-4">
                                        <span className="text-blue-600 font-semibold cursor-pointer">
                                            {quota.completes}
                                        </span>
                                    </td>

                                    <td className="px-3 py-4">
                                        {quota.terminates}
                                    </td>

                                    <td
                                        className={`px-3 py-4 font-medium ${quota.overQuotas > 0
                                                ? "text-red-500"
                                                : "text-gray-700"
                                            }`}
                                    >
                                        {quota.overQuotas}
                                    </td>

                                    <td
                                        className={`px-3 py-4 font-medium ${quota.oeOverQuotas > 0
                                                ? "text-red-500"
                                                : "text-gray-700"
                                            }`}
                                    >
                                        {quota.oeOverQuotas}
                                    </td>

                                    <td className="px-3 py-4 text-center">
                                        <button>
                                            <MoreVertical
                                                size={18}
                                                className="text-gray-500"
                                            />
                                        </button>
                                    </td>
                                </tr>
                            )))}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Pagination Section */}
            <div className="flex flex-wrap items-center justify-between gap-2 border border-t-0 border-slate-200 rounded-b-lg px-4 py-3 text-sm bg-white">
                <div className="text-gray-500" aria-live="polite">
                    {loading ? "Loading quotas..." : loadError ? "Quota results unavailable" :
                        `Showing ${firstRow} to ${lastRow} of ${pagination.totalItems} quotas`}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    <button aria-label="Previous page" type="button"
                        disabled={!canAct || pagination.page <= 1}
                        onClick={() => changeQuery({ page: pagination.page - 1 })}
                        className="w-8 h-8 border rounded disabled:opacity-40">‹</button>
                    {!loading && !loadError && pageNumbers.map(page => (
                        <button key={page} type="button" aria-label={`Page ${page}`}
                            aria-current={pagination.page === page ? "page" : undefined}
                            disabled={!canAct || pagination.page === page}
                            onClick={() => changeQuery({ page })}
                            className={`min-w-8 h-8 px-1 border rounded ${pagination.page === page ? "bg-blue-50 border-blue-600 text-blue-600 font-medium" : "disabled:opacity-40"}`}>
                            {page}
                        </button>
                    ))}
                    <button aria-label="Next page" type="button"
                        disabled={!canAct || pagination.page >= pagination.totalPages}
                        onClick={() => changeQuery({ page: pagination.page + 1 })}
                        className="w-8 h-8 border rounded disabled:opacity-40">›</button>
                    <select aria-label="Quotas per page" value={query.pageSize} disabled={mutating}
                        onChange={e => changeQuery({ pageSize: Number(e.target.value), page: 1 })}
                        className="h-8 border rounded px-2">
                        {[10, 25, 50].map(size => <option key={size} value={size}>{size} / page</option>)}
                    </select>
                </div>
            </div>
            <ConfirmDialog
                open={confirmDeleteOpen}
                message="Do you want to Delete?"
                yesText="Yes"
                noText="No"
                onYes={deleteSelectedQuotas}
                onNo={() => setConfirmDeleteOpen(false)}
            />
            <SuccessDialog
                open={successOpen}
                onClose={() => setSuccessOpen(false)}
                message={successMessage}
            />
            <ValidationDialog
                open={validationOpen}
                onClose={() => setValidationOpen(false)}
                message={validationMessage}
            />
        </div>
    )
};
