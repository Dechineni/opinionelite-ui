// FILE: src/lib/vendor-api/eligibility.ts
// POST /api/v1/vendor/eligibility: can this respondent enter this project now?
// The pure checks live here so they can be tested; the route adds the database ones.

import type { VendorProject, VendorTargeting } from "./feed";
import { zipInList, zipSet } from "../zipcodes";

export type EligibilityReason = { code: string; detail?: string };

const norm = (v: unknown) => String(v ?? "").trim().toLowerCase();

/** Answers keyed by questionKey (any case); a value may be a list or "a|b". */
export function normalizeAnswers(raw: unknown): Map<string, string[]> {
  const out = new Map<string, string[]>();
  if (!raw || typeof raw !== "object") return out;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    const list = (Array.isArray(v) ? v : String(v ?? "").split("|")).map(norm).filter(Boolean);
    if (list.length) out.set(k.trim().toUpperCase(), list);
  }
  return out;
}

/** Does one targeting rule accept the given answers? undefined when not answered. */
export function targetingMatch(t: VendorTargeting, given: string[] | undefined): boolean | undefined {
  if (!given || given.length === 0) return undefined;
  if (t.ranges && t.ranges.length) {
    const ages = given.map(Number).filter((n) => Number.isFinite(n));
    if (ages.length) {
      return ages.some((a) => t.ranges!.some((r) => a >= r.min && (r.max == null || a <= r.max)));
    }
  }
  if (t.answerType === "ZIPCODE") {
    const zips = zipSet([...t.answers, ...(t.answerCodes || [])].map((value) => ({ value })));
    return given.some((g) => zipInList(g, zips));
  }
  const ok = new Set([...t.answers, ...(t.answerCodes || [])].map(norm));
  return given.some((g) => ok.has(g));
}

/** Checks that need only the project as the feed shows it, plus the vendor's answers and country. */
export function projectChecks(
  p: VendorProject,
  a: { answers: Map<string, string[]>; country?: string | null; studyCountries?: string[] }
): EligibilityReason[] {
  const reasons: EligibilityReason[] = [];
  if (p.status !== "LIVE" || !p.surveyLink) reasons.push({ code: "PROJECT_CLOSED", detail: `status ${p.status}` });
  if (p.nRequired <= 0) reasons.push({ code: "QUOTA_FULL", detail: "the project needs no more completes" });
  const country = norm(a.country).toUpperCase();
  const allowed = (a.studyCountries && a.studyCountries.length ? a.studyCountries : [p.country]).map((c) => c.toUpperCase());
  if (country && !allowed.includes(country === "UK" ? "GB" : country)) {
    reasons.push({ code: "COUNTRY_NOT_IN_STUDY", detail: `study countries: ${allowed.join(", ")}` });
  }
  for (const t of p.targeting) {
    const m = targetingMatch(t, a.answers.get(t.questionKey.toUpperCase()));
    if (m === false) reasons.push({ code: "PRESCREEN_NOT_QUALIFIED", detail: t.questionKey });
  }
  return reasons;
}
