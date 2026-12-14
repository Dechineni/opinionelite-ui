// FILE: src/lib/project-activity.ts
// Time buckets for the project activity chart (hour / day / week).

export type ActivityUnit = "hour" | "day" | "week";

export const ACTIVITY_SERIES = [
  { key: "ENTRANT", label: "Entrants" },
  { key: "COMPLETE", label: "Complete" },
  { key: "TERMINATE", label: "Terminate" },
  { key: "OVER_QUOTA", label: "Over Quota" },
  { key: "QUALITY_TERM", label: "Quality Term" },
  { key: "DROP_OUT", label: "Drop Out" },
  { key: "SURVEY_CLOSE", label: "Survey Close" },
] as const;

export type SeriesKey = (typeof ACTIVITY_SERIES)[number]["key"];

/** How many buckets each view shows, ending at the current bucket. */
export const ACTIVITY_SPAN: Record<ActivityUnit, number> = { hour: 48, day: 30, week: 12 };

export function normUnit(v: string | null | undefined): ActivityUnit {
  return v === "hour" || v === "week" ? v : "day";
}

/** IANA zone names only (they go into SQL as a bound parameter, but keep them tidy). */
export function normTz(v: string | null | undefined): string {
  const s = String(v ?? "").trim();
  return /^[A-Za-z_]+(\/[A-Za-z0-9_+\-]+){0,2}$/.test(s) || s === "UTC" ? s || "UTC" : "UTC";
}

const pad = (n: number) => String(n).padStart(2, "0");

/** Wall-clock parts of `d` in time zone `tz`. */
function wall(d: Date, tz: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23",
  }).formatToParts(d);
  const g = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  return { y: g("year"), m: g("month"), d: g("day"), h: g("hour") % 24 };
}

/** Bucket key in the same shape SQL returns: YYYY-MM-DDTHH. */
export function bucketKey(y: number, m: number, d: number, h: number) {
  return `${y}-${pad(m)}-${pad(d)}T${pad(h)}`;
}

/**
 * The bucket keys to show, oldest first, ending with the bucket that holds `now`.
 * Weeks start on Monday (Postgres date_trunc('week')).
 */
export function bucketKeys(unit: ActivityUnit, tz: string, now = new Date()): string[] {
  const w = wall(now, tz);
  // walk on a UTC calendar using the wall-clock fields (no DST drift in keys)
  let cur = Date.UTC(w.y, w.m - 1, w.d, unit === "hour" ? w.h : 0);
  if (unit === "week") {
    const dow = (new Date(cur).getUTCDay() + 6) % 7; // Monday = 0
    cur -= dow * 86400000;
  }
  const step = unit === "hour" ? 3600000 : unit === "day" ? 86400000 : 7 * 86400000;
  const out: string[] = [];
  for (let i = ACTIVITY_SPAN[unit] - 1; i >= 0; i--) {
    const t = new Date(cur - i * step);
    out.push(bucketKey(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate(), unit === "hour" ? t.getUTCHours() : 0));
  }
  return out;
}

/** Short axis label for a bucket key. */
export function bucketLabel(key: string, unit: ActivityUnit): string {
  const [date, hh] = key.split("T");
  const [, m, d] = date.split("-").map(Number);
  const mon = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][m - 1];
  if (unit === "hour") return `${d} ${mon} ${hh}:00`;
  if (unit === "week") return `Wk of ${d} ${mon}`;
  return `${d} ${mon}`;
}

export type ActivityRow = { bucket: string; series: string; n: number };

/** Fill a zeroed grid of buckets x series from SQL rows. */
export function fillGrid(keys: string[], rows: ActivityRow[]) {
  const idx = new Map(keys.map((k, i) => [k, i]));
  const grid = keys.map((k) => {
    const o: Record<string, number | string> = { bucket: k };
    for (const s of ACTIVITY_SERIES) o[s.key] = 0;
    return o;
  });
  for (const r of rows) {
    const i = idx.get(r.bucket);
    if (i === undefined) continue;
    const k = String(r.series).toUpperCase();
    if (!ACTIVITY_SERIES.some((s) => s.key === k)) continue;
    grid[i][k] = Number(grid[i][k]) + Number(r.n);
  }
  return grid;
}
