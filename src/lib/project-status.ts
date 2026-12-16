// FILE: src/lib/project-status.ts
// The one list of project statuses. Only ACTIVE takes respondents; every other
// status sends arriving respondents back as "survey closed".

export const PROJECT_STATUSES = ["BID", "BOOKED", "ACTIVE", "PAUSED", "INACTIVE", "CLOSED", "INVOICED"] as const;
export type ProjectStatusValue = (typeof PROJECT_STATUSES)[number];

export const STATUS_LABEL: Record<ProjectStatusValue, string> = {
  BID: "Bid",
  BOOKED: "Booked",
  ACTIVE: "Active",
  PAUSED: "Paused",
  INACTIVE: "Inactive",
  CLOSED: "Closed",
  INVOICED: "Invoiced",
};

/** Tailwind classes for the status badge and its dot. */
export const STATUS_STYLE: Record<ProjectStatusValue, { badge: string; dot: string }> = {
  BID: { badge: "bg-sky-50 text-sky-700", dot: "bg-sky-500" },
  BOOKED: { badge: "bg-violet-50 text-violet-700", dot: "bg-violet-500" },
  ACTIVE: { badge: "bg-emerald-50 text-emerald-700", dot: "bg-emerald-500" },
  PAUSED: { badge: "bg-amber-50 text-amber-700", dot: "bg-amber-500" },
  INACTIVE: { badge: "bg-slate-100 text-slate-600", dot: "bg-slate-400" },
  CLOSED: { badge: "bg-red-50 text-red-700", dot: "bg-red-500" },
  INVOICED: { badge: "bg-indigo-50 text-indigo-700", dot: "bg-indigo-500" },
};

export function isProjectStatus(v: unknown): v is ProjectStatusValue {
  return typeof v === "string" && (PROJECT_STATUSES as readonly string[]).includes(v);
}

export function statusLabel(v: unknown): string {
  return isProjectStatus(v) ? STATUS_LABEL[v] : String(v ?? "");
}

/** What API vendors are told about a project in each status. */
export function vendorStatus(v: unknown): "LIVE" | "PAUSED" | "CLOSED" {
  if (v === "ACTIVE") return "LIVE";
  if (v === "CLOSED" || v === "INVOICED") return "CLOSED";
  return "PAUSED";
}
